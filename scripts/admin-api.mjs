// Trang quản trị chạy chung cổng 8787, mở ra internet qua Funnel.
// Đăng nhập bằng OTP 6 số gửi qua bot Telegram cho ADMIN_CHAT_ID.
// Toàn bộ bí mật ở RAM: session và mã OTP không ghi xuống đĩa (mã OTP tuyệt đối không).
import { randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { applyRewardEdit, promotionsOf, activePromo, promoConflict, runningPromotions } from './local-state.mjs';
import { summarize } from './lesson-log.mjs';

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
    if (route === 'state') {
      const now = Date.now();
      const rewards = (data.config.rewards || []).map((r) => ({ id: r.id, icon: r.icon, name: r.name, cost: r.cost, minDays: r.minDays || 0, tierOnly: !!r.tierOnly }));
      const users = Object.entries(data.users || {}).map(([id, u]) => {
        const st = u && typeof u === 'object' ? u : {};
        const orders = Array.isArray(st.redemptions) ? st.redemptions : [];
        const last = orders.length ? orders[orders.length - 1] : null;
        return {
          id, xp: Number(st.xp) || 0, streak: Number(st.streak) || 0, activeDays: Number(st.activeDays) || 0,
          lastOrder: last ? { name: last.name || '', cost: last.cost || 0, at: last.at || 0, fulfilled: !!last.fulfilled } : null,
        };
      }).sort((a, b) => b.xp - a.xp);
      const promotions = promotionsOf(data.config).map((p) => ({
        ...p,
        state: p.endsAt <= now ? 'expired' : 'running',
        rewardNames: p.scope === 'all' ? [] : p.ids.slice(0, 4).map((id) => (data.config.rewards || []).find((r) => r.id === id)?.name || id),
      })).sort((a, b) => b.endsAt - a.endsAt);
      return json(res, { ok: true, rewards, users, rate: data.config.rate, promo: activePromo(data.config), promotions, configV: data.config.configV, shopV: data.config.shopV, backup: { everyMin: backup ? backup.everyMin() : 60, every: BACKUP_EVERY, last: data.config.lastBackup || null } });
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
      const snap = { name: before.name, cost: before.cost, icon: before.icon };
      try {
        data.config.rewardSrc ||= {};
        data.config.rewardSrc[id] = { ...snap };   // baseline: lần khởi động sau giữ chỉnh tay
        applyRewardEdit(data.config, id, String(body?.field || ''), body?.value);
      } catch (err) {
        return json(res, { ok: false, error: err.message }, 400);
      }
      data.config.configV = (Number(data.config.configV) || 0) + 1;
      data.config.shopV = (Number(data.config.shopV) || 1) + 1;
      data.config.shopNewIds = [...(data.config.shopNewIds || []), id].slice(-40);
      data.config.rewards.sort((a, b) => (Number(a.cost) || 0) - (Number(b.cost) || 0));
      const after = (data.config.rewards || []).find((x) => x.id === id);
      log('reward-edit', snap, { name: after.name, cost: after.cost, icon: after.icon }, { id, ip });
      return json(res, { ok: true, reward: { id, icon: after.icon, name: after.name, cost: after.cost } });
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

    return denied(res);
  }

  return { get, post };
}
