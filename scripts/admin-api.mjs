// Trang quản trị chạy chung cổng 8787, mở ra internet qua Funnel.
// Đăng nhập bằng OTP 6 số gửi qua bot Telegram cho ADMIN_CHAT_ID.
// Toàn bộ bí mật ở RAM: session và mã OTP không ghi xuống đĩa (mã OTP tuyệt đối không).
import { randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MAX_REWARD_COST, applyCheerEdit, applyRewardEdit, applyBacklogEdit, backlogPush, pushNotice, activeCheers, eventPhase, eventPhaseFor, eventPhaseOpen, givePoints, logCards, logPoints, newData, promotionsOf, rewardLimit, activePromo, promoConflict, readState, runningPromotions, seedUser, writeState, EVENT_TYPES, isEventType, REGION_PIECES, regionOf, vnDayStart } from './local-state.mjs';
import { summarize } from './lesson-log.mjs';
import { chainOf, turnsLeft, MINIGAMES, scheduleLabel, scheduleOf as configSchedule } from './word-chain.mjs';
import { giftCards } from './mini-games.mjs';
import { setThemeKey, PREVIEW_USER, THEME_KEYS } from '../js/seasons.js';
import { levelFor, defaultMinStreak, rewardMinStreak, STREAK_GATE_MIN_COST } from '../js/levels.js';

// Cùng quy ước id user với app: số Telegram hoặc "u:<tên>".
const USER_RE = /^(\d{5,20}|u:[a-z0-9_]{3,20})$/;
// Vùng hợp lệ của từng loại event (dữ liệu vùng đất hiện chỉ có v1).
// Vùng mở được theo từng loại event. Thêm vùng mới: thêm id ở đây (UI tự hiện, không sửa trang).
const REGIONS_FOR_TYPE = { treasure_land: ['v1', 'v2', 'v3', 'v4', 'v5', 'v6'] };
// Tên hiển thị của từng vùng (admin chỉ là bản sao để đọc; nguồn thật là js/vung-data.js).
const REGION_NAMES = { v1: 'Đất Việt Huyền Ký', v2: 'Đá Nghìn Năm', v3: 'Đất Thép', v4: 'Mắt Biển', v5: 'Non Nước', v6: 'Thế Giới' };
// Vùng nào đã có dữ liệu địa danh: suy từ REGION_PIECES (id có tiền tố vN). Vùng đã liệt kê ở
// REGIONS_FOR_TYPE nhưng chưa có dữ liệu thì admin vẫn bấm được nhưng user chưa chơi được.
const regionHasData = (id) => Object.keys(REGION_PIECES).some((k) => (regionOf(k) || 'v1') === id);

const SESSION_MS = 12 * 3600_000;
const OTP_MS = 5 * 60_000;
const IP_WINDOW = 5 * 60_000;   // 3 lần sai / 5 phút
const IP_MAX = 3;
const IP_LOCK = 15 * 60_000;    // khoá 15 phút
const OTP_WINDOW = 3600_000;    // tối đa 10 lần lấy mã / giờ (toàn hệ thống)
const OTP_MAX = 10;
const LOG_MAX = 500;
const BACKUP_EVERY = [15, 30, 60, 180, 360, 720, 1440];

const SEC_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex, nofollow',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy':
    "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
};

const FILES = {
  '': ['index.html', 'text/html; charset=utf-8'],
  'admin.js': ['admin.js', 'application/javascript; charset=utf-8'],
  'admin.css': ['admin.css', 'text/css; charset=utf-8'],
  // Dùng lại đúng bảng màu/font/bo góc của app PWA thay vì chép ra bản thứ hai.
  'app.css': [join('..', 'css', 'style.css'), 'text/css; charset=utf-8'],
};

const SID_RE = /^[0-9a-f]{64}$/;
const eq = (a, b) => {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
};
const cookieOf = (req, name) => {
  const raw = String(req.headers.cookie || '');
  for (const part of raw.split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return '';
};

// Tắt cờ test: bỏ dấu lần thưởng đủ mâm phát sinh khi test, không đụng điểm/vàng/món đã mua.
export function clearTestMark(state) {
  const tt = state && state.tet;
  if (tt && typeof tt === 'object') delete tt.rewardTest;
}

export function createAdmin({ data, save, send, readState, activePromo, adminDir, backup, presence, lessonLog }) {
  const sessions = new Map();  // sid -> { at, csrf }
  const ips = new Map();       // ip -> { n, first, until }
  let otp = null;              // { code, at } — chỉ một mã sống tại một thời điểm
  let otpHits = [];            // mốc thời gian các lần phát mã trong giờ qua
  data.admin ||= { log: [] };

  const log = (action, before, after, extra) => {
    data.admin.log.push({ at: Date.now(), action, before, after, ...extra });
    if (data.admin.log.length > LOG_MAX) data.admin.log = data.admin.log.slice(-LOG_MAX);
    save();
  };

  const headers = (res, extra) => res.writeHead(extra?.status || 200, { ...SEC_HEADERS, ...extra?.headers });
  const json = (res, body, status = 200) => {
    res.writeHead(status, { ...SEC_HEADERS, 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(body));
  };
  // Mọi phản hồi "chưa đăng nhập" đều là 404, cùng một câu — không lộ route có tồn tại.
  const denied = (res) => json(res, { ok: false, error: 'Không tìm thấy' }, 404);

  const sessionOf = (req) => {
    const sid = cookieOf(req, 'admin_sid');
    if (!SID_RE.test(sid)) return null;
    const s = sessions.get(sid);
    if (!s || Date.now() - s.at > SESSION_MS) { sessions.delete(sid); return null; }
    return { sid, ...s };
  };

  const ipState = (ip, now) => {
    const r = ips.get(ip) || { n: 0, first: 0, until: 0 };
    if (r.until > now) return r;
    if (now - r.first > IP_WINDOW) { r.n = 0; r.first = now; }
    ips.set(ip, r);
    return r;
  };
  const noteFail = (ip, why) => {
    const now = Date.now();
    const r = ipState(ip, now);
    if (!r.n) r.first = now;
    r.n++;
    if (r.n >= IP_MAX) { r.until = now + IP_LOCK; r.n = 0; r.first = 0; }
    data.admin.log.push({ at: now, action: 'login-fail', ip, why });
    if (data.admin.log.length > LOG_MAX) data.admin.log = data.admin.log.slice(-LOG_MAX);
    save();
  };

  function serveStatic(res, name) {
    const file = FILES[name];
    if (!file) return false;
    try {
      const buf = readFileSync(join(adminDir, file[0]));
      res.writeHead(200, { ...SEC_HEADERS, 'Content-Type': file[1] });
      res.end(buf);
    } catch { json(res, { ok: false, error: 'Không tìm thấy' }, 404); }
    return true;
  }

  function get(req, res, url) {
    if (url.pathname === '/robots.txt') {
      res.writeHead(200, { ...SEC_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('User-agent: *\nDisallow: /admin\n');
    }
    const name = url.pathname === '/admin' || url.pathname === '/admin/' ? '' : url.pathname.slice('/admin/'.length);
    if (!url.pathname.startsWith('/admin/api/')) {
      if (serveStatic(res, name)) return;
      return json(res, { ok: false, error: 'Không tìm thấy' }, 404);
    }
    const s = sessionOf(req);
    if (!s) return denied(res);
    const route = url.pathname.slice('/admin/api/'.length);
    if (route === 'me') return json(res, { ok: true, csrf: s.csrf });
    if (route === 'presence') {
      // Chỉ đọc file presence; không đụng data.json.
      const list = presence ? presence.snapshot() : [];
      const known = Object.keys(data.users || {});
      const seen = new Set(list.map((u) => u.userId));
      // User chưa từng ping lần nào vẫn phải hiện (offline, chưa có phiên).
      for (const id of known) if (!seen.has(id)) list.push({ userId: id, online: false, lastPingAt: 0, todayMinutes: 0, sessions: [] });
      return json(res, { ok: true, users: list, now: Date.now() });
    }
    if (route === 'lessons') {
      // Lịch sử làm bài user: file JSONL riêng, không đọc/ghi data.json.
      const userId = String(url.searchParams.get('user') || '').slice(0, 40);
      const limit = Math.min(300, Math.max(1, Number(url.searchParams.get('limit')) || 100));
      const entries = lessonLog ? lessonLog.recent({ userId, limit }) : [];
      return json(res, { ok: true, entries, summary: summarize(entries), userId, limit, now: Date.now() });
    }
    if (route === 'points') {
      const now = Date.now();
      // Sổ cái điểm: TỪNG lần số dư đổi, mới nhất trước. Dữ liệu là data.xpLog (một nguồn duy
      // nhất, cùng chỗ applyAction/điểm danh/admin cộng ghi). Dòng cũ chưa có `after` thì suy
      // ngược từ số dư hiện tại: mọi dòng đều ra đúng số dư, kể cả log trước khi thêm trường.
      const userId = String(url.searchParams.get('user') || '').trim().slice(0, 40);
      const days = Number(url.searchParams.get('days'));
      const limit = Math.min(500, Math.max(1, Number(url.searchParams.get('limit')) || 200));
      // Mốc lọc tính theo LỊCH GIỜ VIỆT NAM, không phải "now − N×24h".
      // BUG THẬT (2026-12-13): "Hôm nay" dùng now − 864e5 nên 22h ngày 13 vẫn lọt
      // 15h ngày 12 (0h VN = 17h UTC hôm trước, nên cửa sổ 24h lấn sang hôm qua).
      // N ngày gần nhất = từ 0h VN của ngày (hôm nay − (N−1)) tới giờ.
      const cutoff = Number.isFinite(days) && days > 0 ? vnDayStart(now - (days - 1) * 864e5) : 0;
      const log = Array.isArray(data.xpLog) ? data.xpLog : [];

      // Số dư hiện tại của từng user (dùng để lấp `after` cho dòng cũ).
      const balance = new Map();
      for (const [id, u] of Object.entries(data.users || {})) balance.set(id, Math.max(0, Math.round(Number(u?.xp) || 0)));
      // Khớp CHỨA, không phân biệt hoa thường: admin hay gõ "quan" thay vì "u:quantrandev".
      const needle = userId.toLowerCase();
      const match = (id) => !needle || String(id).toLowerCase().includes(needle);
      // Số dư chỉ có nghĩa khi chuỗi lọc khớp ĐÚNG MỘT user — gõ "quan" mà chỉ ra một người
      // thì vẫn hiện số dư của người đó; khớp nhiều người thì ẩn (gộp là sai).
      const matched = userId ? [...balance.keys()].filter((id) => id.toLowerCase().includes(needle)) : [];
      const exactId = matched.length === 1 ? matched[0] : null;

      // Đi ngược từ cuối. Dòng cũ (trước khi có sổ cái) không có `after` và không ghi lần tiêu
      // → KHÔNG suy ra số dư (sẽ ra số sai). Trả `after: null` và UI hiện "—"; số dư chỉ tin
      // được từ dòng mới trở đi.
      const rows = [];
      for (let i = log.length - 1; i >= 0; i--) {
        const e = log[i];
        if (!e || typeof e !== 'object' || !e.userId) continue;
        if (userId && !match(e.userId)) continue;
        const gained = Math.round(Number(e.gained) || 0);
        const known = e.after !== undefined && e.after !== null && Number.isFinite(Number(e.after));
        rows.push({ at: Number(e.at) || 0, userId: e.userId, type: String(e.type || ''), gained, after: known ? Math.round(Number(e.after)) : null, why: String(e.why || ''), legacy: !known });
        if (rows.length > 2000) break;    // chặn quét cả 20k dòng khi mở "tất cả"
      }
      const kept = cutoff ? rows.filter((r) => r.at >= cutoff) : rows;

      // Tổng hợp nhanh trên toàn bộ khoảng đang lọc (không chỉ trang hiện tại).
      const byType = {};
      let plus = 0;
      let minus = 0;
      for (const r of kept) {
        byType[r.type] = (byType[r.type] || 0) + r.gained;
        if (r.gained > 0) plus += r.gained; else minus += -r.gained;
      }
      return json(res, {
        ok: true, rows: kept.slice(0, limit), total: kept.length, plus, minus,
        balance: exactId ? balance.get(exactId) : null,
        byType, users: Object.keys(data.users || {}), userId, days: days || 0, now,
      });
    }
    if (route === 'orders') {
      // Mọi đơn quà, mới nhất trước — cùng dữ liệu bot /pending và /orders.
      const orders = [];
      for (const [id, u] of Object.entries(data.users || {})) {
        for (const r of (Array.isArray(u?.redemptions) ? u.redemptions : [])) {
          if (!r || typeof r !== 'object') continue;
          orders.push({ userId: id, rid: r.rid, name: r.name || '', icon: r.icon || '🎁', cost: Number(r.cost) || 0, at: Number(r.at) || 0, fulfilled: !!r.fulfilled, fulfilledAt: Number(r.fulfilledAt) || 0, sold: !!r.sold, refund: Number(r.refund) || 0, boxCost: Number(r.boxCost) || 0 });
        }
      }
      orders.sort((a, b) => b.at - a.at);
      return json(res, { ok: true, orders, now: Date.now() });
    }
    if (route === 'state') {
      // Ép dữ liệu bị sửa tay nhiều cờ theme về đúng 1 cờ (ưu tiên Tết > New Year > Noel > Sinh nhật).
      
      const now = Date.now();
      const rewards = (data.config.rewards || []).map((r) => ({ id: r.id, icon: r.icon, name: r.name, cost: r.cost, minDays: r.minDays || 0, tierOnly: !!r.tierOnly, limit: rewardLimit(r), limitRaw: Object.prototype.hasOwnProperty.call(r, 'limitPerUser') ? r.limitPerUser : Object.prototype.hasOwnProperty.call(r, 'stock') ? r.stock : '', minStreak: rewardMinStreak(r), minStreakDefault: defaultMinStreak(Number(r.originalCost ?? r.cost) || 0), minStreakOverride: r.minStreak !== undefined && r.minStreak !== null && r.minStreak !== '', streakGateMinCost: STREAK_GATE_MIN_COST }));
      const backlog = (data.config.rewardBacklog || []).map((r) => ({ id: r.id, icon: r.icon, name: r.name, cost: r.cost, addedAt: r.addedAt || 0, minDays: r.minDays || 0, tierOnly: !!r.tierOnly, minStreak: rewardMinStreak(r), minStreakDefault: defaultMinStreak(Number(r.cost) || 0), minStreakOverride: r.minStreak !== undefined && r.minStreak !== null && r.minStreak !== '', streakGateMinCost: STREAK_GATE_MIN_COST }));
      const users = Object.entries(data.users || {}).map(([id, u]) => {
        const st = u && typeof u === 'object' ? u : {};
        const orders = Array.isArray(st.redemptions) ? st.redemptions : [];
        const last = orders.length ? orders[orders.length - 1] : null;
        // events: loại nào user này đang bật (admin UI đọc để vẽ checkbox).
        const events = EVENT_TYPES.filter((t) => st.events && st.events[t.id] && st.events[t.id].on).map((t) => t.id);
        // Vùng đang mở của từng loại — admin thấy được từng user mở tới đâu.
        const regions = Object.fromEntries(events.map((t) => [t, Object.keys(st.events[t].data?.regions || {})]));
        const all = events.some((t) => st.events[t].data?.all === true);
        const test = all;   // giữ tên cũ cho chỗ khác; `all` là tên thật từ giờ
        // Loại event user này đang bật cờ test (state.events[type].data.test) — UI vẽ checkbox.
        const testTypes = events.filter((t) => st.events[t].data?.test === true);
        // Khung ngày RIÊNG của user (từng loại). Admin prefill modal push bằng cái này.
        const windows = Object.fromEntries(events
          .filter((t) => st.events[t].data?.window)
          .map((t) => [t, st.events[t].data.window]));
        return {
          id, xp: Number(st.xp) || 0, streak: Number(st.streak) || 0, activeDays: Number(st.activeDays) || 0,
          level: (() => { const l = levelFor(Number(st.activeDays) || 0, Number(st.streak) || 0); return { lv: l.lv, emoji: l.emoji, name: l.name }; })(),
          cards: Number(st.cards) || 0,
          events, regions, all, test, testTypes, windows,
          lastOrder: last ? { name: last.name || '', cost: last.cost || 0, at: last.at || 0, fulfilled: !!last.fulfilled } : null,
        };
      }).sort((a, b) => b.xp - a.xp);
      const eventTypes = EVENT_TYPES.map((t) => ({ ...t, users: users.filter((u) => u.events.includes(t.id)).length, regions: REGIONS_FOR_TYPE[t.id] || [] }));
      // Ma trận vùng × user cho tab Event: 1 dòng = 1 vùng, mỗi user một ô bật/tắt.
      const regions = (REGIONS_FOR_TYPE.treasure_land || []).map((id) => ({
        id, name: REGION_NAMES[id] || id, hasData: regionHasData(id),
        open: users.filter((u) => (u.regions.treasure_land || []).includes(id)).map((u) => u.id),
      }));
      const promotions = promotionsOf(data.config).map((p) => ({
        ...p,
        state: p.endsAt <= now ? 'expired' : 'running',
        rewardNames: p.scope === 'all' ? [] : p.ids.slice(0, 4).map((id) => (data.config.rewards || []).find((r) => r.id === id)?.name || id),
      })).sort((a, b) => b.endsAt - a.endsAt);
      return json(res, { ok: true, rewards, backlog, users, noticeLog: (data.config.noticeBroadcasts || []).map((x) => ({ id: String(x.id || ''), text: String(x.text || ''), at: Number(x.at) || 0, sent: Array.isArray(x.sent) ? x.sent.slice() : [] })), eventTypes, regions, rate: data.config.rate, cheers: activeCheers(data.config), promo: activePromo(data.config), promotions, xmasTheme: data.config.xmasTheme === true, themeOn: { xmas: data.config.xmasTheme === true, newyear: data.config.themeOn?.newyear === true, tet: data.config.themeOn?.tet === true, birthday: data.config.themeOn?.birthday === true }, themePreview: THEME_KEYS.includes(data.config.themePreview) ? data.config.themePreview : null, configV: data.config.configV, shopV: data.config.shopV, eventWindows: data.config.eventWindows || {}, backup: { everyMin: backup ? backup.everyMin() : 60, every: BACKUP_EVERY, last: data.config.lastBackup || null }, minigames: MINIGAMES.map((g) => ({ id: g.id, name: g.name, daily: g.daily, days: configSchedule(data.config, g.id) })), cardLog: (data.cardLog || []).slice(-200).reverse() });
    }
    return denied(res);
  }

  async function post(req, res, url, body) {
    const route = url.pathname.slice('/admin/api/'.length);
    const ip = String(req.headers['x-forwarded-for'] || '').split(',').at(-1)?.trim().replace(/^::ffff:/, '') || 'unknown';
    const now = Date.now();

    if (route === 'otp') {
      const r = ipState(ip, now);
      if (r.until > now) return json(res, { ok: false, error: 'Thử lại sau' }, 429);
      otpHits = otpHits.filter((t) => now - t < OTP_WINDOW);
      if (otpHits.length >= OTP_MAX) return json(res, { ok: false, error: 'Thử lại sau' }, 429);
      otpHits.push(now);
      const code = String(randomInt(0, 1e6)).padStart(6, '0');
      otp = { code, at: now };
      try {
        await send(`🔐 Mã đăng nhập trang quản trị: ${code}\nHết hạn sau 5 phút, dùng một lần. Không chia sẻ mã này.`);
      } catch {
        otp = null;
        return json(res, { ok: false, error: 'Không gửi được mã' }, 500);
      }
      return json(res, { ok: true });
    }

    if (route === 'login') {
      const r = ipState(ip, now);
      if (r.until > now) return json(res, { ok: false, error: 'Sai mã' }, 429);
      const code = String(body?.code ?? '').replace(/\D/g, '');
      const good = otp && now - otp.at <= OTP_MS && code.length === 6 && eq(code, otp.code);
      if (!good) { noteFail(ip, 'code'); return json(res, { ok: false, error: 'Sai mã' }, 401); }
      otp = null;                      // dùng một lần, xoá ngay
      const old = cookieOf(req, 'admin_sid');
      if (old) sessions.delete(old);   // không tái dùng id cũ (session fixation)
      const sid = randomBytes(32).toString('hex');
      const csrf = randomBytes(32).toString('hex');
      sessions.set(sid, { at: now, csrf });
      data.admin.log.push({ at: now, action: 'login', ip });
      if (data.admin.log.length > LOG_MAX) data.admin.log = data.admin.log.slice(-LOG_MAX);
      save();
      // Qua Funnel luôn có X-Forwarded-Proto: https -> cờ Secure. Truy cập thẳng 127.0.0.1
      // (chỉ từ máy này) thì không có cờ Secure, nếu không trình duyệt sẽ bỏ cookie.
      const secure = /^https$/i.test(String(req.headers['x-forwarded-proto'] || '')) || !!req.socket.encrypted;
      res.writeHead(200, {
        ...SEC_HEADERS,
        'Content-Type': 'application/json; charset=utf-8',
        'Set-Cookie': `admin_sid=${sid}; HttpOnly${secure ? '; Secure' : ''}; SameSite=Strict; Path=/; Max-Age=${SESSION_MS / 1000}`,
      });
      return res.end(JSON.stringify({ ok: true, csrf }));
    }

    // Từ đây trở xuống: bắt buộc đã đăng nhập + header CSRF khớp.
    const s = sessionOf(req);
    if (!s) return denied(res);
    const token = String(req.headers['x-admin-token'] || '');
    if (!token || !eq(token, s.csrf)) return denied(res);

    if (route === 'logout') {
      sessions.delete(s.sid);
      res.writeHead(200, { ...SEC_HEADERS, 'Content-Type': 'application/json; charset=utf-8', 'Set-Cookie': 'admin_sid=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0' });
      return res.end(JSON.stringify({ ok: true }));
    }

    if (route === 'reward') {
      const id = String(body?.id || '');
      const before = (data.config.rewards || []).find((x) => x.id === id);
      if (!before) return json(res, { ok: false, error: 'Quà không tồn tại' }, 400);
      const snap = { name: before.name, cost: before.cost, icon: before.icon, minStreak: rewardMinStreak(before) };
      try {
        data.config.rewardSrc ||= {};
        data.config.rewardSrc[id] = { ...snap };   // baseline: lần khởi động sau giữ chỉnh tay
        applyRewardEdit(data.config, id, String(body?.field || ''), body?.value);
      } catch (err) {
        return json(res, { ok: false, error: err.message }, 400);
      }
      data.config.configV = (Number(data.config.configV) || 0) + 1;
      data.config.shopV = (Number(data.config.shopV) || 1) + 1;   // nạp lại danh mục; KHÔNG báo "quà mới"
      data.config.rewards.sort((a, b) => (Number(a.cost) || 0) - (Number(b.cost) || 0));
      const after = (data.config.rewards || []).find((x) => x.id === id);
      log('reward-edit', snap, { name: after.name, cost: after.cost, icon: after.icon, minStreak: rewardMinStreak(after) }, { id, ip });
      return json(res, { ok: true, reward: { id, icon: after.icon, name: after.name, cost: after.cost, minStreak: rewardMinStreak(after), minStreakOverride: after.minStreak !== undefined && after.minStreak !== null && after.minStreak !== '' } });
    }

    if (route === 'promo') {
      const now2 = Date.now();
      const running = runningPromotions(data.config, now2);
      // Tắt: nêu id thì tắt đúng chương trình đó, không nêu thì tắt hết.
      if (body?.stop) {
        if (!running.length) return json(res, { ok: false, error: 'Không có chương trình nào đang chạy' }, 400);
        const target = String(body.promoId || '');
        const hit = target ? running.filter((p) => p.id === target) : running;
        if (target && !hit.length) return json(res, { ok: false, error: 'Không thấy chương trình' }, 400);
        const hitIds = new Set(hit.map((p) => p.id));
        data.config.promotions = promotionsOf(data.config).map((p) => (hitIds.has(p.id) ? { ...p, endsAt: now2, historyAt: now2 } : p));
        data.config.configV = (Number(data.config.configV) || 0) + 1;
        log('promo-stop', hit.map((p) => p.id), null, { ip });
        return json(res, { ok: true, stopped: [...hitIds] });
      }
      const percent = Math.round(Number(body?.percent));
      const hours = Number(body?.hours);
      if (!Number.isFinite(percent) || percent < 1 || percent > 90) return json(res, { ok: false, error: 'Mức giảm phải từ 1 đến 90%' }, 400);
      // Thời lượng tuỳ ý: tối thiểu 10 phút, tối đa 30 ngày. Trước đây chỉ cho 5 mốc cố định,
      // không đủ cho chương trình ngắn (vd. 2 giờ) hay dài bất kỳ.
      if (!Number.isFinite(hours) || hours < 1 / 6 || hours > 720) return json(res, { ok: false, error: 'Thời lượng phải từ 10 phút đến 30 ngày' }, 400);
      const have = new Set((data.config.rewards || []).map((r) => r.id));
      const ids = [...new Set((Array.isArray(body?.ids) ? body.ids : []).filter((x) => typeof x === 'string' && have.has(x)))];
      // scope tường minh; thiếu thì suy như trước (ids có phần tử = pick).
      const scope = body?.scope === 'all' ? 'all' : body?.scope === 'pick' ? 'pick' : (ids.length ? 'pick' : 'all');
      if (scope === 'pick' && !ids.length) return json(res, { ok: false, error: 'Chọn ít nhất một món, hoặc chọn toàn bộ quà' }, 400);
      const clash = promoConflict(data.config, { scope, ids }, now2);
      if (clash) return json(res, { ok: false, error: clash }, 400);
      const item = {
        id: `p${now2.toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`,
        percent, startsAt: now2, endsAt: now2 + hours * 3600000,
        ids: scope === 'all' ? [] : ids, scope, createdBy: String(req.headers['x-forwarded-for'] || '').split(',').at(-1)?.trim() || 'admin', historyAt: 0,
      };
      data.config.promotions = [...promotionsOf(data.config), item];
      data.config.configV = (Number(data.config.configV) || 0) + 1;
      log('promo-open', null, { id: item.id, percent, hours, scope, ids: item.ids }, { ip });
      return json(res, { ok: true, promotion: item });
    }

    if (route === 'promo-archive') {
      // Dọn chương trình đã hết hạn vào history (chỉ đánh dấu, không xoá — cần xem lại).
      const now3 = Date.now();
      let n = 0;
      data.config.promotions = promotionsOf(data.config).map((p) => {
        if (p.endsAt > now3 || p.historyAt) return p;
        n++; return { ...p, historyAt: now3 };
      });
      if (n) { data.config.configV = (Number(data.config.configV) || 0) + 1; log('promo-archive', null, { archived: n }, { ip }); }
      return json(res, { ok: true, archived: n });
    }

    if (route === 'delete') {
      const id = String(body?.id || '');
      const r = (data.config.rewards || []).find((x) => x.id === id);
      if (!r) return json(res, { ok: false, error: 'Quà không tồn tại' }, 400);
      // Hộp bí ẩn là cơ chế của app, không phải quà: xoá là hỏng luật quay.
      if (String(id).startsWith('mystery-box') || (data.config.rewards || []).some((x) => x.boxId === id)) {
        return json(res, { ok: false, error: 'Không xoá được hộp bí ẩn — đây là cơ chế của app' }, 400);
      }
      // Món đã có người đổi thì không xoá: lịch sử đơn của user phải còn đọc được.
      const owner = Object.keys(data.users || {}).find((uid) => {
        const st = readState(data, uid);
        return (st.rewards || []).includes(id) || (st.redemptions || []).some((o) => o && o.rewardId === id);
      });
      if (owner) return json(res, { ok: false, error: `Món này đã có người đổi (${owner}), không xoá được` }, 400);
      data.config.rewards = data.config.rewards.filter((x) => x.id !== id);
      delete (data.config.rewardSrc || {})[id];
      data.config.configV = (Number(data.config.configV) || 0) + 1;
      data.config.shopV = (Number(data.config.shopV) || 1) + 1;
      // Log phẳng đúng dạng {at, action:'delete', id, name, cost} để dễ truy vết.
      data.admin.log.push({ at: Date.now(), action: 'delete', id, name: r.name, cost: r.cost, ip });
      if (data.admin.log.length > LOG_MAX) data.admin.log = data.admin.log.slice(-LOG_MAX);
      save();
      return json(res, { ok: true });
    }

    if (route === 'backup') {
      if (body?.everyMin !== undefined) {
        if (!backup.setEveryMin(Number(body.everyMin))) return json(res, { ok: false, error: 'Tần suất không hợp lệ' }, 400);
        log('backup-every', null, { everyMin: backup.everyMin() }, { ip });
        return json(res, { ok: true, everyMin: backup.everyMin() });
      }
      if (body?.now) {
        const out = await backup.run({ force: true });
        log('backup-now', null, { ok: out.ok, size: data.config.lastBackup?.size, name: out.name }, { ip });
        if (!out.ok) return json(res, { ok: false, error: out.error || 'Backup lỗi' }, 400);
        return json(res, { ok: true, last: data.config.lastBackup });
      }
      return json(res, { ok: false, error: 'Thiếu tham số' }, 400);
    }

    if (route === 'reward-add') {
      // Thêm quà mới — cùng luật với bot /addreward: không trùng tên, giá 1–MAX_REWARD_COST.
      // Từ giờ quà mới nằm ở BACKLOG (config.rewardBacklog), KHÔNG vào danh mục live:
      // chưa bump configV/shopV, user không thấy tới khi admin bấm Push.
      data.config.rewardBacklog = Array.isArray(data.config.rewardBacklog) ? data.config.rewardBacklog : [];
      const icon = String(body?.icon || '').trim() || '🎁';
      const name = String(body?.name || '').trim().slice(0, 40);
      const cost = Math.round(Number(body?.cost));
      if (!name) return json(res, { ok: false, error: 'Tên quà không được để trống' }, 400);
      if (!Number.isFinite(cost) || cost < 1 || cost > MAX_REWARD_COST) return json(res, { ok: false, error: `Giá phải từ 1 đến ${MAX_REWARD_COST} ✦` }, 400);
      const dupOf = [...(data.config.rewards || []), ...data.config.rewardBacklog].find((r) => r && String(r.name).toLowerCase() === name.toLowerCase());
      if (dupOf) return json(res, { ok: false, error: `Đã có quà tên "${name}"${data.config.rewardBacklog.includes(dupOf) ? ' trong backlog' : ''}` }, 400);
      const base = `bot-${Date.now()}`;
      let n = 1, id = base;
      while (data.config.rewards.some((r) => r && r.id === id) || data.config.rewardBacklog.some((r) => r && r.id === id)) id = `${base}-${n++}`;
      const item = { id, icon, name, cost, addedAt: Date.now() };
      if (body?.minStreak !== undefined && body?.minStreak !== '' && body?.minStreak !== null) {
        const ms = Math.round(Number(body.minStreak));
        if (!Number.isFinite(ms) || ms < 0 || ms > 365) return json(res, { ok: false, error: 'Streak tối thiểu phải là số từ 0 đến 365' }, 400);
        item.minStreak = ms;
      }
      data.config.rewardBacklog.push(item);
      data.admin.log.push({ at: Date.now(), action: 'reward-add', id: item.id, name, cost, backlog: true, ip });
      if (data.admin.log.length > LOG_MAX) data.admin.log = data.admin.log.slice(-LOG_MAX);
      save();
      return json(res, { ok: true, reward: item, backlog: true });
    }

    if (route === 'backlog-push') {
      // Push quà từ backlog -> danh mục live + bump shopV + CHỈ đây mới bump shopNewV/shopNewIds (báo "quà mới").
      // Idempotent: push lại id đã live -> skipped, không bump shopV, không bắn noti lần 2.
      // all:true = push toàn bộ backlog hiện có.
      const backlogIds = (data.config.rewardBacklog || []).map((r) => r && r.id).filter(Boolean);
      let ids;
      if (body?.all === true) ids = backlogIds;
      else if (Array.isArray(body?.ids)) ids = body.ids.map(String);
      else if (body?.id != null) ids = [String(body.id)];
      else ids = [];
      if (!ids.length) return json(res, { ok: false, error: 'Chưa chọn quà nào để push' }, 400);
      let out;
      try { out = backlogPush(data.config, ids); }
      catch (err) { return json(res, { ok: false, error: err.message }, 400); }
      if (!out.moved.length && out.skipped.length === ids.length) return json(res, { ok: true, pushed: [], skipped: out.skipped, already: true, shopV: data.config.shopV });
      data.admin.log.push({ at: Date.now(), action: 'backlog-push', ids: out.moved.map((r) => r.id), names: out.moved.map((r) => r.name), skipped: out.skipped, shopV: data.config.shopV, ip });
      if (data.admin.log.length > LOG_MAX) data.admin.log = data.admin.log.slice(-LOG_MAX);
      save();
      return json(res, { ok: true, pushed: out.moved, skipped: out.skipped, shopV: data.config.shopV });
    }

    if (route === 'backlog-edit') {
      const id = String(body?.id || '');
      let after;
      try { after = applyBacklogEdit(data.config, 'edit', id, String(body?.field || ''), body?.value); }
      catch (err) { return json(res, { ok: false, error: err.message }, 400); }
      log('backlog-edit', null, { id, name: after.name, cost: after.cost, icon: after.icon, minStreak: after.minStreak ?? null }, { ip });
      return json(res, { ok: true, reward: { id, icon: after.icon, name: after.name, cost: after.cost, addedAt: after.addedAt || 0, minDays: after.minDays || 0, tierOnly: !!after.tierOnly, minStreak: rewardMinStreak(after), minStreakOverride: after.minStreak !== undefined && after.minStreak !== null && after.minStreak !== '' } });
    }

    if (route === 'backlog-delete') {
      const id = String(body?.id || '');
      let gone;
      try { gone = applyBacklogEdit(data.config, 'del', id); }
      catch (err) { return json(res, { ok: false, error: err.message }, 400); }
      log('backlog-delete', null, { id, name: gone.name, cost: gone.cost }, { ip });
      return json(res, { ok: true });
    }

    if (route === 'orders') {
      // Đánh dấu đơn đã gửi — cùng hành vi bot /done.
      const uid = String(body?.userId || '');
      const rid = String(body?.rid || '');
      if (!USER_RE.test(uid) || !rid) return json(res, { ok: false, error: 'Thiếu user hoặc mã đơn' }, 400);
      const st = readState(data, uid);
      const order = (st.redemptions || []).find((r) => r && r.rid === rid);
      if (!order) return json(res, { ok: false, error: 'Không thấy đơn này' }, 400);
      if (order.sold) return json(res, { ok: false, error: 'User đã bán lại đơn này — không gửi nữa' }, 400);
      if (order.fulfilled) return json(res, { ok: true, already: true });
      order.fulfilled = true;
      order.fulfilledAt = Date.now();
      writeState(data, uid, st);
      // Đơn nằm trong state user, không trong ping. Bump configV để app thấy ngay ở lần
      // ping kế tiếp (15s) và tự hydrate lại giỏ quà, thay vì đợi 5 phút.
      data.config.configV = (Number(data.config.configV) || 0) + 1;
      data.admin.log.push({ at: Date.now(), action: 'order-done', userId: uid, rid, ip });
      if (data.admin.log.length > LOG_MAX) data.admin.log = data.admin.log.slice(-LOG_MAX);
      save();
      return json(res, { ok: true });
    }

    if (route === 'give') {
      // Cộng/trừ điểm + tặng kèm lời nhắn — cùng hành vi bot /give, /gift.
      const uid = String(body?.userId || '');
      if (!USER_RE.test(uid)) return json(res, { ok: false, error: 'User không hợp lệ' }, 400);
      if (!data.users[uid]) return json(res, { ok: false, error: 'User chưa đăng nhập app lần nào' }, 400);
      const st = readState(data, uid);
      let out;
      try { out = givePoints(st, body?.amount, String(body?.note || '').trim().slice(0, 120)); }
      catch (err) { return json(res, { ok: false, error: err.message }, 400); }
      writeState(data, uid, st);
      logPoints(data, uid, 'admin', out.gained, out.after, String(body?.note || '').trim() || 'Admin cộng tay');
      data.admin.log.push({ at: Date.now(), action: 'give', userId: uid, amount: out.gained, note: String(body?.note || '').slice(0, 120), ip });
      if (data.admin.log.length > LOG_MAX) data.admin.log = data.admin.log.slice(-LOG_MAX);
      save();
      return json(res, { ok: true, gained: out.gained, xp: out.after, gift: out.gift });
    }

    if (route === 'minigame-schedule') {
      // Lịch mở minigame: lưu vào data.config.minigames[id].days (0 = CN … 6 = T7).
      // Server đọc lại mỗi lần gọi API nên có hiệu lực ngay, không phải restart.
      const id = String(body?.id || '');
      if (!MINIGAMES.some((g) => g.id === id)) return json(res, { ok: false, error: 'Minigame không hợp lệ' }, 400);
      const days = [...new Set((Array.isArray(body?.days) ? body.days : []).map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))];
      data.config.minigames = data.config.minigames && typeof data.config.minigames === 'object' ? data.config.minigames : {};
      data.config.minigames[id] = { ...(data.config.minigames[id] || {}), days };
      data.admin.log.push({ at: Date.now(), action: 'minigame-schedule', id, days, ip });
      if (data.admin.log.length > LOG_MAX) data.admin.log = data.admin.log.slice(-LOG_MAX);
      save();
      return json(res, { ok: true, id, days, schedule: scheduleLabel(days) });
    }

    if (route === 'gift-cards') {
      // Admin tặng thẻ bài: server cộng, ghi sổ thẻ, không tin số client gửi ngoài khoảng.
      const ids = [...new Set((Array.isArray(body?.userIds) ? body.userIds : []).map(String))].filter((u) => USER_RE.test(u) && data.users[u]);
      const n = Math.max(1, Math.min(20, Math.round(Number(body?.count) || 1)));
      if (!ids.length) return json(res, { ok: false, error: 'Chọn ít nhất một người nhận' }, 400);
      const sent = [];
      for (const uid of ids) {
        const st = readState(data, uid);
        giftCards(st, n);   // cộng thẻ + gộp thông báo "bạn được tặng" chưa đọc
        writeState(data, uid, st);
        logCards(data, uid, n, st.cards, 'Admin tặng thẻ');
        sent.push({ userId: uid, cards: st.cards });
      }
      data.admin.log.push({ at: Date.now(), action: 'gift-cards', n, userIds: ids, ip });
      if (data.admin.log.length > LOG_MAX) data.admin.log = data.admin.log.slice(-LOG_MAX);
      save();
      return json(res, { ok: true, sent });
    }
    if (route === 'minigame-notify') {
      // Gửi lời mời chơi minigame tới TỪNG user (per-user, fail-closed). KHÔNG đụng lịch
      // mở game: ngoài lịch server vẫn chặn 403, client tự đưa user về danh sách.
      const id = String(body?.id || '');
      if (!MINIGAMES.some((g) => g.id === id)) return json(res, { ok: false, error: 'Minigame không hợp lệ' }, 400);
      const ids = [...new Set((Array.isArray(body?.userIds) ? body.userIds : []).map(String))];
      if (!ids.length) return json(res, { ok: false, error: 'Chọn ít nhất một người nhận' }, 400);
      const stamp = Date.now();
      const sent = [];
      for (const uid of ids) {
        if (!USER_RE.test(uid) || !data.users[uid]) continue;
        const st = readState(data, uid);
        st.miniInvites = st.miniInvites && typeof st.miniInvites === 'object' ? st.miniInvites : {};
        st.miniInvites[id] = { at: stamp, seen: false };
        writeState(data, uid, st);
        sent.push(uid);
      }
      data.admin.log.push({ at: stamp, action: 'minigame-notify', id, userIds: sent, ip });
      if (data.admin.log.length > LOG_MAX) data.admin.log = data.admin.log.slice(-LOG_MAX);
      save();
      return json(res, { ok: true, id, sent: sent.length, userIds: sent });
    }

    // Nhận diện nội dung thông báo nhắc tới tên sự kiện → chỉ gửi cho user đã được push event đó.
    if (route === 'notice-broadcast') {
      // Gửi thông báo hệ thống tới nhiều user (hoặc tất cả): mỗi user 1 lần/user.
      // Sổ người đã nhận nằm ở config.noticeBroadcasts (id → sent[]), KHÔNG thêm field vào user.
      // Gửi lại cùng id + cùng nội dung = bù cho user chưa nhận, không lặp người đã nhận.
      // User đăng ký sau đó không nằm trong sent[] nên không bị dội thông báo cũ.
      const text = String(body?.text ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 300);
      if (!text) return json(res, { ok: false, error: 'Nội dung thông báo không được để trống' }, 400);
      const all = body?.all === true;
      const ids = [...new Set((Array.isArray(body?.userIds) ? body.userIds : []).map(String))];
      if (!all && !ids.length) return json(res, { ok: false, error: 'Chọn ít nhất một người nhận' }, 400);
      if (!all && ids.some((uid) => !USER_RE.test(uid))) return json(res, { ok: false, error: 'User không hợp lệ' }, 400);
      // Thông báo gắn sự kiện (body.event = loại event): CHỈ gửi tới user ĐÃ được admin push và
      // event đang mở (fail-closed). Chặn tái diễn gửi thông báo event tới user chưa push.
      const evType = body?.event == null ? '' : String(body.event);
      if (evType && !isEventType(evType)) return json(res, { ok: false, error: 'Loại event không hợp lệ' }, 400);
      let rawTargets = all ? Object.keys(data.users || {}) : ids.filter((uid) => data.users[uid]);
      if (evType) rawTargets = rawTargets.filter((uid) => {
        const st = readState(data, uid);
        return !!(st.events && st.events[evType] && st.events[evType].on) && eventPhaseOpen(eventPhaseFor(st, data.config, evType));
      });
      const targets = rawTargets;
      if (!targets.length) return json(res, { ok: false, error: evType ? 'Chưa có user nào được push sự kiện này' : 'Không có người nhận nào' }, 400);
      if (!Array.isArray(data.config.noticeBroadcasts)) data.config.noticeBroadcasts = [];
      const stamp = Date.now();
      let rec = null;
      if (body?.id) {
        rec = data.config.noticeBroadcasts.find((x) => x && x.id === String(body.id));
        if (rec && rec.text !== text) return json(res, { ok: false, error: 'Mã thông báo đã dùng cho nội dung khác' }, 409);
      }
      if (!rec) { rec = { id: `nb-${stamp.toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`, text, at: stamp, sent: [] }; data.config.noticeBroadcasts.push(rec); }
      if (!Array.isArray(rec.sent)) rec.sent = [];
      const sentNow = [];
      const skipped = [];
      for (const uid of targets) {
        if (rec.sent.includes(uid)) { skipped.push(uid); continue; }
        const st = readState(data, uid);
        pushNotice(st, text, stamp);
        writeState(data, uid, st);
        rec.sent.push(uid);
        sentNow.push(uid);
      }
      data.config.noticeBroadcasts = data.config.noticeBroadcasts.slice(-30);
      data.admin.log.push({ at: stamp, action: 'notice-broadcast', id: rec.id, sent: sentNow, skipped, ip });
      if (data.admin.log.length > LOG_MAX) data.admin.log = data.admin.log.slice(-LOG_MAX);
      save();
      return json(res, { ok: true, id: rec.id, text: rec.text, sent: sentNow.length, userIds: sentNow, skipped: skipped.length });
    }

    if (route === 'chain-give') {
      // Tặng lượt Nối từ. Cộng vào `bonus` của hôm nay (không đụng `used`), nên lượt
      // tặng chỉ dùng được trong ngày — sang ngày lượt tặng reset như lượt thường.
      const uid = String(body?.userId || '');
      if (!USER_RE.test(uid)) return json(res, { ok: false, error: 'User không hợp lệ' }, 400);
      if (!data.users[uid]) return json(res, { ok: false, error: 'User chưa đăng nhập app lần nào' }, 400);
      const amount = Math.round(Number(body?.amount));
      if (!Number.isFinite(amount) || amount < 1 || amount > 20) return json(res, { ok: false, error: 'Số lượt phải từ 1 đến 20' }, 400);
      const st = readState(data, uid);
      const c = chainOf(st);
      c.bonus += amount;
      writeState(data, uid, st);
      data.admin.log.push({ at: Date.now(), action: 'chain-give', userId: uid, amount, ip });
      if (data.admin.log.length > LOG_MAX) data.admin.log = data.admin.log.slice(-LOG_MAX);
      save();
      return json(res, { ok: true, bonus: c.bonus, turnsLeft: turnsLeft(st) });
    }

    if (route === 'event') {
      const type = String(body?.type || '');
      if (!isEventType(type)) return json(res, { ok: false, error: 'Loại event không hợp lệ' }, 400);
      const ids = Array.isArray(body?.userIds) ? body.userIds.map(String) : [String(body?.userId || '')];
      // PUSH: bật event + mọi vùng hiện có cho user, rồi xoá dấu "đã xem popup" để lần mở app
      // kế tiếp app hiện lại thông báo. Push khác bật/tắt ở chỗ có thông báo thật.
      if (body?.push === true) {
        // Ngoài khung ngày của CHÍNH user đó thì không push (khung là per-user).
        const stamp = Date.now();
        let changed = 0;
        const skipped = [];
        let skipPhase = '';
        for (const uid of ids) {
          if (!USER_RE.test(uid) || !data.users[uid]) continue;
          const st = readState(data, uid);
          const phase = eventPhaseFor(st, data.config, type);
          if (!eventPhaseOpen(phase)) { skipped.push(uid); skipPhase = skipPhase || phase; continue; }
          st.events = st.events && typeof st.events === 'object' ? st.events : {};
          const cur = st.events[type] && typeof st.events[type] === 'object' ? st.events[type] : { on: 0, data: {} };
          cur.on = cur.on || stamp;
          cur.data = cur.data && typeof cur.data === 'object' ? cur.data : {};
          // User test: một cờ "all" là đủ, tự áp cho vùng/event thêm sau này.
          if (body?.all === true) cur.data.all = true;
          else if (type === 'treasure_land') {
            cur.data.regions = cur.data.regions && typeof cur.data.regions === 'object' ? cur.data.regions : {};
            for (const rg of REGIONS_FOR_TYPE[type] || []) cur.data.regions[rg] = cur.data.regions[rg] || stamp;
          }
          st.events[type] = cur;
          // Push = báo lại: bỏ loại này khỏi danh sách "đã thấy" để popup hiện lại 1 lần.
          if (Array.isArray(st.eventSeen)) st.eventSeen = st.eventSeen.filter((x) => x !== type);
          writeState(data, uid, st);
          changed++;
        }
        if (!changed) {
          const why = skipPhase === 'upcoming' ? 'Sự kiện chưa tới ngày bắt đầu — kiểm tra lại khung ngày'
            : skipPhase === 'expired' ? 'Sự kiện đã hết hạn — kiểm tra lại khung ngày'
            : skipPhase ? 'Sự kiện ngoài khung ngày của user — kiểm tra lại khung ngày' : 'Không có user hợp lệ';
          return json(res, { ok: false, error: why }, 400);
        }
        data.config.configV = (Number(data.config.configV) || 0) + 1;
        data.admin.log.push({ at: stamp, action: 'event-push:' + type + (body?.all ? '/all' : ''), users: changed, ip });
        if (data.admin.log.length > LOG_MAX) data.admin.log = data.admin.log.slice(-LOG_MAX);
        save();
        return json(res, { ok: true, pushed: changed, type, all: body?.all === true, skipped });
      }
      // Chỉ đổi cờ "user test", không đụng vùng nào đang mở.
      if (body?.testOnly === true) {
        const on = body?.test === true;
        let changed = 0;
        for (const uid of ids) {
          if (!USER_RE.test(uid) || !data.users[uid]) continue;
          const st = readState(data, uid);
          const cur = st.events && st.events[type];
          if (!cur || !cur.on) return json(res, { ok: false, error: 'Mở ít nhất một vùng cho user này trước' }, 400);
          cur.data = cur.data && typeof cur.data === 'object' ? cur.data : {};
          if (on) cur.data.test = true;
          else {
            delete cur.data.test;
            // Tắt cờ test = bỏ dấu lần thưởng đủ mâm phát sinh khi test. Chỉ xoá cờ dấu,
            // KHÔNG đụng điểm/vàng/món đã mua.
            clearTestMark(st);
          }
          writeState(data, uid, st);
          changed++;
        }
        if (!changed) return json(res, { ok: false, error: 'Không có user hợp lệ' }, 400);
        save();
        return json(res, { ok: true, changed, test: on });
      }
      // Với "vùng đất": chọn vùng nào được mở. Mặc định v1. Danh sách vùng hợp lệ theo loại.
      const region = String(body?.region || 'v1');
      if (type === 'treasure_land' && !REGIONS_FOR_TYPE[type].includes(region)) {
        return json(res, { ok: false, error: 'Vùng không hợp lệ' }, 400);
      }
      const on = body?.on !== false;
      let changed = 0;
      for (const uid of ids) {
        if (!USER_RE.test(uid) || !data.users[uid]) continue;
        const st = readState(data, uid);
        st.events = st.events && typeof st.events === 'object' ? st.events : {};
        const cur = st.events[type] && typeof st.events[type] === 'object' ? st.events[type] : { on: 0, data: {} };
        cur.data = cur.data && typeof cur.data === 'object' ? cur.data : {};
        if (type === 'treasure_land') {
          cur.data.regions = cur.data.regions && typeof cur.data.regions === 'object' ? cur.data.regions : {};
          if (on) cur.data.regions[region] = cur.data.regions[region] || Date.now();
          else {
            delete cur.data.regions[region];
            // Tắt hết vùng của loại này = tắt loại event.
            if (!Object.keys(cur.data.regions).length) cur.on = 0;
          }
        }
        if (on) cur.on = cur.on || Date.now();
        // Cờ "user test": bỏ luật phải xong vùng trước. Chỉ đặt khi BẬT — tắt vùng không
        // âm thầm tước cờ của user vẫn còn vùng khác mở.
        if (on && body?.test === true) cur.data.test = true;
        else if (on && body?.test === false) delete cur.data.test;
        // Tắt hết vùng rồi thì không để lại vỏ rỗng: xoá hẳn loại event.
        if (cur.on) st.events[type] = cur;
        else delete st.events[type];
        writeState(data, uid, st);
        changed++;
      }
      if (!changed) return json(res, { ok: false, error: 'Không có user hợp lệ' }, 400);
      data.config.configV = (Number(data.config.configV) || 0) + 1;  // app thấy ngay ở lần ping kế tiếp
      data.admin.log.push({ at: Date.now(), action: (on ? 'event-on:' : 'event-off:') + type + (type === 'treasure_land' ? '/' + region : ''), users: changed, ip });
      if (data.admin.log.length > LOG_MAX) data.admin.log = data.admin.log.slice(-LOG_MAX);
      save();
      return json(res, { ok: true, changed, on, type, region });
    }

    if (route === 'event-window') {
      // Khung ngày của 1 loại event ('YYYY-MM-DD', giờ VN, endAt tính cả ngày).
      // Cả hai rỗng = bỏ khung (luôn mở như dữ liệu cũ).
      const type = String(body?.type || '');
      if (!isEventType(type)) return json(res, { ok: false, error: 'Loại event không hợp lệ' }, 400);
      const dayRe = /^\d{4}-\d{2}-\d{2}$/;
      const startAt = String(body?.startAt || '').trim();
      const endAt = String(body?.endAt || '').trim();
      if ((startAt && !dayRe.test(startAt)) || (endAt && !dayRe.test(endAt))) {
        return json(res, { ok: false, error: 'Ngày phải có dạng YYYY-MM-DD' }, 400);
      }
      if (startAt && endAt && endAt < startAt) return json(res, { ok: false, error: 'Ngày kết thúc phải sau ngày bắt đầu' }, 400);
      // Khung ngày RIÊNG TỪNG USER (sếp bắt bug 2026-12-11: 2 user push cùng loại
      // event với khung khác nhau thì người sau đè người trước). Không có userId =
      // ghi khung chung trong config (dữ liệu cũ / mặc định cho user chưa có khung).
      const uid = String(body?.userId || '');
      if (uid) {
        if (!USER_RE.test(uid) || !data.users[uid]) return json(res, { ok: false, error: 'User không hợp lệ' }, 400);
        const st = readState(data, uid);
        st.events = st.events && typeof st.events === 'object' ? st.events : {};
        // Admin lưu khung TRƯỚC rồi mới push (modal đặt khung → push). User chưa bật
        // loại này thì tạo vỏ {on:0} để gắn khung; applyAction vẫn chặn vì thiếu `.on`.
        const cur = st.events[type] && typeof st.events[type] === 'object' ? st.events[type] : { on: 0, data: {} };
        cur.data = cur.data && typeof cur.data === 'object' ? cur.data : {};
        if (!startAt && !endAt) delete cur.data.window;
        else cur.data.window = { startAt, endAt };
        // Không còn khung và cũng chưa bật → không để lại vỏ rỗng.
        if (cur.on || cur.data.window) st.events[type] = cur;
        else delete st.events[type];
        writeState(data, uid, st);
        data.config.configV = (Number(data.config.configV) || 0) + 1;
        data.admin.log.push({ at: Date.now(), action: 'event-window:' + type + '/' + uid, startAt, endAt, ip });
        if (data.admin.log.length > LOG_MAX) data.admin.log = data.admin.log.slice(-LOG_MAX);
        save();
        return json(res, { ok: true, type, userId: uid, window: cur.data.window || null });
      }
      data.config.eventWindows = data.config.eventWindows && typeof data.config.eventWindows === 'object' ? data.config.eventWindows : {};
      if (!startAt && !endAt) delete data.config.eventWindows[type];
      else data.config.eventWindows[type] = { startAt, endAt };
      data.config.configV = (Number(data.config.configV) || 0) + 1;  // app nạp lại khung ngay lần ping kế
      data.admin.log.push({ at: Date.now(), action: 'event-window:' + type, startAt, endAt, ip });
      if (data.admin.log.length > LOG_MAX) data.admin.log = data.admin.log.slice(-LOG_MAX);
      save();
      return json(res, { ok: true, type, window: data.config.eventWindows[type] || null });
    }

    if (route === 'event-remove') {
      // Gỡ HẲN loại event khỏi user: xoá key state.events[type]. applyAction thấy thiếu `.on`
      // là từ chối, nên không cần thêm cờ "đã gỡ". Dấu vết nằm ở data.admin.log.
      const type = String(body?.type || '');
      if (!isEventType(type)) return json(res, { ok: false, error: 'Loại event không hợp lệ' }, 400);
      const ids = Array.isArray(body?.userIds) ? body.userIds.map(String) : [String(body?.userId || '')];
      let changed = 0;
      for (const uid of ids) {
        if (!USER_RE.test(uid) || !data.users[uid]) continue;
        const st = readState(data, uid);
        if (!st.events || !(type in st.events)) continue;
        delete st.events[type];
        if (Array.isArray(st.eventSeen)) st.eventSeen = st.eventSeen.filter((x) => x !== type);
        writeState(data, uid, st);
        changed++;
      }
      if (!changed) return json(res, { ok: false, error: 'User chưa bật sự kiện này' }, 400);
      data.config.configV = (Number(data.config.configV) || 0) + 1;
      data.admin.log.push({ at: Date.now(), action: 'event-remove:' + type, users: changed, userIds: ids, ip });
      if (data.admin.log.length > LOG_MAX) data.admin.log = data.admin.log.slice(-LOG_MAX);
      save();
      return json(res, { ok: true, removed: changed, type });
    }

    if (route === 'cheer') {
      // Câu khích lệ: add | edit | del — dùng đúng applyCheerEdit mà bot gọi.
      try { applyCheerEdit(data.config, String(body?.op || ''), body?.index, String(body?.text || '')); }
      catch (err) { return json(res, { ok: false, error: err.message }, 400); }
      save();
      return json(res, { ok: true, cheers: activeCheers(data.config) });
    }

    if (route === 'xmas-theme') {
      // Tương thích cũ: bật Noel = tắt 3 theme kia; tắt Noel = không đụng theme khác đang bật.
      const on = body?.on === true || body?.on === 'true' || body?.on === 1 || body?.on === '1';
      const before = data.config.xmasTheme === true;
      if (on === before) return json(res, { ok: true, xmasTheme: on, unchanged: true });
      if (on) setThemeKey(data.config, 'xmas'); else data.config.xmasTheme = false;
      data.config.configV = (Number(data.config.configV) || 0) + 1;
      log('xmas-theme', { xmasTheme: before }, { xmasTheme: on }, { ip });
      return json(res, { ok: true, xmasTheme: on });
    }

    if (route === 'theme-on') {
      // Bật/tắt theme mùa — LOẠI TRỪ NHAU: chỉ đúng 1 theme bật tại một thời điểm.
      // key = xmas | newyear | tet | birthday; bật key -> tắt 3 theme còn lại; tắt key ->
      // không theme nào bật (theme thường). key: null = "Tắt theme" (tắt hết).
      // xmas ghi config.xmasTheme (tương thích cũ); còn lại ghi config.themeOn[key].
      const THEME_KEYS = ['xmas', 'newyear', 'tet', 'birthday'];
      const key = body?.key == null ? null : String(body.key);
      if (key !== null && !THEME_KEYS.includes(key)) return json(res, { ok: false, error: 'Theme không hợp lệ' }, 400);
      if (typeof data.config.themeOn !== 'object' || !data.config.themeOn) data.config.themeOn = {};
      const on = body?.on === true || body?.on === 'true' || body?.on === 1 || body?.on === '1';
      const flagsBefore = { xmas: data.config.xmasTheme === true, newyear: data.config.themeOn.newyear === true, tet: data.config.themeOn.tet === true, birthday: data.config.themeOn.birthday === true };
      const win = key === null || !on ? null : key;
      const changed = THEME_KEYS.some((k) => flagsBefore[k] !== (k === win));
      if (!changed) return json(res, { ok: true, themeOn: flagsBefore, xmasTheme: flagsBefore.xmas, unchanged: true });
      setThemeKey(data.config, win);
      data.config.configV = (Number(data.config.configV) || 0) + 1;
      log('theme-on', flagsBefore, { xmas: win === 'xmas', newyear: win === 'newyear', tet: win === 'tet', birthday: win === 'birthday' }, { ip, key, on });
      return json(res, { ok: true, xmasTheme: data.config.xmasTheme === true, themeOn: { xmas: data.config.xmasTheme === true, newyear: data.config.themeOn.newyear === true, tet: data.config.themeOn.tet === true, birthday: data.config.themeOn.birthday === true } });
    }

    if (route === 'theme-preview') {
      // Bật thử nghiệm theme cho ĐÚNG user u:quantrandev (xem được ngoài cửa sổ ngày).
      // key = xmas | newyear | tet | birthday; null = tắt. Không đụng cờ theme chung hay
      // dữ liệu user (chỉ config.themePreview).
      const key = body?.key == null ? null : String(body.key);
      if (key !== null && !THEME_KEYS.includes(key)) return json(res, { ok: false, error: 'Theme không hợp lệ' }, 400);
      const before = THEME_KEYS.includes(data.config.themePreview) ? data.config.themePreview : null;
      if (key === before) return json(res, { ok: true, themePreview: before, unchanged: true });
      if (key) data.config.themePreview = key; else delete data.config.themePreview;
      data.config.configV = (Number(data.config.configV) || 0) + 1;
      log('theme-preview', { themePreview: before }, { themePreview: key }, { ip, key, user: PREVIEW_USER });
      return json(res, { ok: true, themePreview: key });
    }

    if (route === 'rate') {
      const rate = Number(body?.rate);
      if (!Number.isFinite(rate) || rate < 0.1 || rate > 10) return json(res, { ok: false, error: 'Tỉ lệ phải từ 0.1 đến 10' }, 400);
      data.config.rate = rate;
      data.config.configV = (Number(data.config.configV) || 0) + 1;
      log('rate', null, { rate }, { ip });
      return json(res, { ok: true, rate });
    }

    if (route === 'shop-refresh') {
      // Làm mới danh mục quà cho mọi user: bump shopV + configV như bot /refreshshop.
      data.config.configV = (Number(data.config.configV) || 0) + 1;
      data.config.shopV = (Number(data.config.shopV) || 1) + 1;
      // Làm mới danh mục KHÔNG phải push quà mới: không đụng shopNewV/shopNewIds, không báo user.
      log('shop-refresh', null, { shopV: data.config.shopV }, { ip });
      return json(res, { ok: true, shopV: data.config.shopV });
    }

    if (route === 'seed') {
      // Seed user test: 1 giàu điểm chưa học · 2 gần đủ · 3 đủ hết (như bot /seed).
      const uid = String(body?.userId || '');
      const level = Number(body?.level) || 2;
      if (!USER_RE.test(uid)) return json(res, { ok: false, error: 'Dùng id dạng 123456789 hoặc u:ten' }, 400);
      if (![1, 2, 3].includes(level)) return json(res, { ok: false, error: 'Mức seed là 1, 2 hoặc 3' }, 400);
      if (data.users[uid] && !body?.force) return json(res, { ok: false, error: 'User đã có dữ liệu — xác nhận ghi đè', exists: true }, 400);
      const st = seedUser(data, uid, level);
      save();
      return json(res, { ok: true, userId: uid, xp: st.xp, streak: st.streak, lessons: Object.keys(st.progress || {}).length, cards: Object.keys(st.cardCopies || {}).length, orders: (st.redemptions || []).length });
    }

    if (route === 'reset') {
      // Chỉ đặt lại CẤU HÌNH (quà, tỉ lệ, khuyến mãi, câu khích lệ) như bot /reset.
      // Không đụng data.users: điểm và tiến trình của user phải còn.
      data.config = newData().config;
      save();
      return json(res, { ok: true });
    }

    return denied(res);
  }

  return { get, post };
}
