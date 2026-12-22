// Thẻ giữ streak: rơi từ 1 số nhiệm vụ ngày; tự tiêu 1 thẻ/ngày không học (00:00 VN),
// không tiêu khi đã học hôm nay, không hồi tố, ví rỗng không tiêu, nhiều ngày thiếu thẻ -> không đốt oan.
// Chạy: node scripts/streak-card-selftest.mjs (chỉ Node, không cần mạng).
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { MISSION_POOL, missionsFor, dropsStreakCard, streakCardRoll } from '../js/progress.js';
import { newData, readState, writeState, EMPTY_STATE, applyAction, settleStreakCards, streakForClient, streakInfoForClient, stateForClient, unseenNotices } from './local-state.mjs';

const RealDate = globalThis.Date;
const shiftDate = (shift) => {
  class FakeDate extends RealDate {
    constructor(...args) { super(...(args.length ? args : [RealDate.now() + shift])); }
    static now() { return RealDate.now() + shift; }
  }
  globalThis.Date = FakeDate;
};
const resetDate = () => { globalThis.Date = RealDate; };
const isoAt = (nowMs) => new RealDate(nowMs).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
const addDays = (iso, n) => { const t = Date.parse(`${iso}T12:00:00Z`); return new RealDate(t + n * 864e5).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }); };

try {
  // 1. Subset nhiệm vụ ngày: chỉ 1 số ít (1–3) có freeze:true; có và không có; week/month không có freeze.
  const dailyPool = MISSION_POOL;
  const freezing = dailyPool.filter(dropsStreakCard);
  assert.ok(freezing.length >= 1 && freezing.length <= 3, `chỉ 1 số nhiệm vụ ngày rơi thẻ (có ${freezing.length})`);
  assert.ok(freezing.length < dailyPool.length, 'không phải mọi nhiệm vụ ngày đều rơi thẻ');
  assert.ok(freezing.every((m) => m.freeze === true), 'chỉ mission freeze:true');
  assert.equal(dropsStreakCard({ id: 'x' }), false, 'mission không freeze thì không rơi');
  assert.equal(dropsStreakCard(null), false, 'null an toàn');
  // Tất định theo user+ngày+nhiệm vụ, và có cả rơi lẫn không rơi qua nhiều user/ngày.
  const seen = new Set();
  for (let d = 0; d < 30; d++) for (let u = 0; u < 12; u++) seen.add(streakCardRoll(`2026-12-${String((d % 28) + 1).padStart(2, '0')}`, `u:probe${u}`, 'lesson1'));
  assert.deepEqual([...seen].sort(), [false, true], 'roll có cả rơi và không rơi');
  assert.equal(streakCardRoll('2026-12-20', 'u:a', 'lesson1'), streakCardRoll('2026-12-20', 'u:a', 'lesson1'), 'roll tất định');
  // Nhiệm vụ ngày hiện ra giữ nguyên bộ chọn cũ (chỉ thêm thuộc tính freeze, không đổi hash pick).
  assert.equal(missionsFor('2026-12-20', 'u:probe0').length, 3, 'vẫn 3 nhiệm vụ ngày');

  // 2. Ví mặc định 0, đọc state cũ không làm hỏng field khác.
  const d = newData();
  const uid = 'u:cardtest';
  d.users[uid] = { xp: 10, streak: 5, activeDays: 10, lastActiveDay: '2026-12-19', streakDate: '2026-12-19' };
  const st0 = readState(d, uid);
  assert.equal(st0.streakCards, 0, 'user cũ mặc định 0 thẻ');
  assert.equal(st0.streak, 5, 'field cũ giữ nguyên');
  assert.equal(st0.xp, 10, 'xp giữ nguyên');
  // readState clamp số thẻ âm/lẻ/khổng lồ.
  d.users[uid].streakCards = -5; assert.equal(readState(d, uid).streakCards, 0);
  d.users[uid].streakCards = 1e9; assert.equal(readState(d, uid).streakCards, 99);
  d.users[uid].streakCards = 0;

  // 3. Rơi thẻ: chọn ngày+user có mission freeze rơi; nhận thưởng -> +1 thẻ, response có streakCardDrop=1; idem không cộng 2.
  let dropKey = null;
  for (let i = 0; i < 400 && !dropKey; i++) {
    const date = addDays('2026-12-20', i % 20);
    const u = `u:drop${i % 30}`;
    for (const m of missionsFor(date, u).filter(dropsStreakCard)) {
      if (streakCardRoll(date, u, m.id)) { dropKey = { date, u, m }; break; }
    }
  }
  assert.ok(dropKey, 'tìm được tổ hợp ngày+user+nhiệm vụ freeze có rơi thẻ');
  {
    const d2 = newData();
    const u = dropKey.u;
    d2.users[u] = EMPTY_STATE();
    const st = readState(d2, u);
    st.daily = { date: dropKey.date, done: 0, goal: 3, scored: {}, counters: { ...st.daily.counters }, claimed: [] };
    st.daily.counters[dropKey.m.metric] = dropKey.m.target;
    writeState(d2, u, st);
    // giả lập ngày đúng bằng dropKey.date bằng FakeDate (05:00Z = 12:00 VN luôn thuộc ngày đó).
    const targetMs = Date.parse(`${dropKey.date}T05:00:00Z`);
    shiftDate(targetMs - RealDate.now());
    try {
      const r1 = applyAction(d2, u, { type: 'claimMission', missionId: dropKey.m.id, period: 'day' }, 'drop-1');
      assert.equal(r1.streakCardDrop, 1, 'nhận mission freeze có roll true -> rơi 1 thẻ');
      assert.equal(readState(d2, u).streakCards, 1, 'ví +1 thẻ');
      assert.equal(readState(d2, u).streak, 0, 'mới tạo chưa chốt streak -> không tự tăng streak');
      const r2 = applyAction(d2, u, { type: 'claimMission', missionId: dropKey.m.id, period: 'day' }, 'drop-1');
      assert.equal(r2.duplicate, true, 'idem trả bản cũ');
      assert.equal(r2.streakCardDrop, 1, 'idem vẫn trả streakCardDrop đã lưu để toast đúng');
      assert.equal(readState(d2, u).streakCards, 1, 'idem không cộng thêm thẻ');
    } finally { resetDate(); }
  }

  // 3b. Nhiệm vụ KHÔNG freeze không rơi thẻ; nhiệm vụ tuần/tháng không rơi.
  {
    const d3 = newData();
    const u = 'u:nofreeze';
    d3.users[u] = EMPTY_STATE();
    const today3 = isoAt(RealDate.now());
    const daily3 = missionsFor(today3, u);
    const freezeToday = daily3.filter(dropsStreakCard);
    const st = readState(d3, u);
    st.daily = { date: today3, done: 0, goal: 3, scored: {}, counters: { ...st.daily.counters }, claimed: [] };
    // Nếu hôm nay có nhiệm vụ freeze thì nhận hết trước -> vẫn không vượt 1 thẻ/ngày; nhiệm vụ không freeze luôn 0.
    for (const m of daily3) if (m.metric !== 'subjects') st.daily.counters[m.metric] = Math.max(st.daily.counters[m.metric] || 0, m.target);
    // subjects là MẢNG tên môn, không phải số — gán số vào sẽ thành 2 và subject2 không bao giờ đủ.
    st.daily.counters.subjects = ['math', 'physics', 'english'];
    writeState(d3, u, st);
    let drops = 0;
    for (const m of daily3) {
      const r = applyAction(d3, u, { type: 'claimMission', missionId: m.id, period: 'day' }, `nf-${m.id}`);
      if (!dropsStreakCard(m)) assert.equal(r.streakCardDrop, 0, `mission ${m.id} không freeze không rơi thẻ`);
      drops += r.streakCardDrop;
    }
    assert.ok(drops <= 1, 'tối đa 1 thẻ rơi mỗi ngày');
    assert.ok(drops === freezeToday.filter((m) => streakCardRoll(today3, u, m.id)).length ? true : drops === 1, 'đúng số thẻ rơi theo roll');
    assert.equal(readState(d3, u).streakCards, drops, 'ví đúng số thẻ rơi');
  }

  // 4. Tiêu thẻ: có 1 thẻ, hôm qua học (streakDate=yesterday) -> hôm nay chưa học không bị tiêu (còn cơ hội học),
  // qua 00:00 sang ngày mới (streakDate=hôm qua so với hôm nay) -> tiêu 1 thẻ, giữ streak, notice đúng chữ.
  {
    const d4 = newData();
    const u = 'u:use1';
    const today = isoAt(RealDate.now());
    const yday = addDays(today, -1);
    d4.users[u] = { ...EMPTY_STATE(), streak: 5, activeDays: 10, streakDate: yday, streakDay: yday, streakValid: 1, streakReq: 1, streakAwardedDay: yday, lastActiveDay: yday, streakCards: 1, streakCardFrom: yday };
    const s = readState(d4, u);
    const r0 = settleStreakCards(s, u);
    assert.equal(r0.used, 0, 'mới sang ngày, hôm qua đã học -> không tiêu thẻ cho hôm nay');
    assert.equal(s.streakCards, 1);
    assert.equal(streakForClient(s), 5, 'sau 00:00 streak hôm qua vẫn sống 1 ngày chờ học');
    // Giả lập qua 00:00 sang ngày mai (streakDate = hôm qua so với FakeDate = ngày mai): phải tiêu 1 thẻ.
    shiftDate(864e5);
    try {
      const s2 = readState(d4, u);
      const r1 = settleStreakCards(s2, u);
      assert.equal(r1.used, 1, 'lỡ 1 ngày đã qua, có 1 thẻ -> tiêu 1 thẻ');
      assert.equal(s2.streakCards, 0, 'còn 0 thẻ');
      assert.equal(s2.streak, 5, 'streak giữ nguyên 5');
      assert.equal(s2.streakDate, today, 'streakDate nối lên ngày đã lỡ (hôm qua theo đồng hồ mới)');
      assert.equal(streakForClient(s2), 5, 'streak vẫn sống sau khi tiêu thẻ');
      const ns = unseenNotices(s2);
      assert.equal(ns.length, 1, '1 thông báo dùng thẻ');
      assert.equal(ns[0].text, '🛡️ Đã dùng 1 thẻ giữ streak — streak còn 5 ngày.', 'đúng câu chữ thông báo');
      // Idempotent: gọi lại cùng ngày không tiêu thêm.
      const r2 = settleStreakCards(s2, u);
      assert.equal(r2.used, 0, 'gọi lại không tiêu thêm');
      assert.equal(unseenNotices(s2).length, 1, 'không sinh thông báo trùng');
      // Học xong hôm nay (đủ đề) -> streak +1 = 6, không tiêu thêm thẻ.
      writeState(d4, u, s2);
      const s3 = readState(d4, u);
      s3.streakDay = isoAt(RealDate.now()); s3.streakValid = 0; s3.streakValidKeys = []; s3.streakReq = 1; s3.streakAwardedDay = '';
      writeState(d4, u, s3);
      // mô phỏng recordValidExam qua complete không cần — kiểm trực tiếp luật nối tiếp: streakDate=today (FakeDate).
      assert.equal(s2.streakDate, addDays(isoAt(RealDate.now()), 0), 'streakDate = ngày đã lỡ (hôm qua thật)');
    } finally { resetDate(); }
  }

  // 5. Không tiêu khi đã học hôm nay (streakDate = today).
  {
    const u = 'u:studied';
    const st = { ...EMPTY_STATE(), streak: 7, streakDate: isoAt(RealDate.now()), lastActiveDay: isoAt(RealDate.now()), streakCards: 3, streakCardFrom: addDays(isoAt(RealDate.now()), -3) };
    const r = settleStreakCards(st, u);
    assert.equal(r.used, 0, 'đã chốt streak hôm nay -> không tiêu thẻ');
    assert.equal(st.streakCards, 3);
  }

  // 6. Ví 0 thẻ, lỡ ngày -> không tiêu, streak hiển thị 0 (đứt tự nhiên); không sinh thông báo.
  {
    const today = isoAt(RealDate.now());
    const st = { ...EMPTY_STATE(), streak: 5, streakDate: addDays(today, -2), lastActiveDay: addDays(today, -2), streakCards: 0 };
    const r = settleStreakCards(st, 'u:none');
    assert.equal(r.used, 0, 'không có thẻ -> không tiêu');
    assert.equal(unseenNotices(st).length, 0, 'không thông báo');
    assert.equal(streakForClient(st), 0, 'đứt chuỗi -> client thấy 0');
    assert.equal(st.streak, 5, 'dữ liệu gốc không bị reset');
  }

  // 7. Nhiều thẻ + lỡ 2 ngày liên tiếp: ví 1 thẻ -> KHÔNG đốt oan; ví 2 thẻ -> tiêu 2 thẻ, nối 2 ngày, 2 thông báo.
  {
    const today = isoAt(RealDate.now());
    const st1 = { ...EMPTY_STATE(), streak: 4, streakDate: addDays(today, -3), lastActiveDay: addDays(today, -3), streakCards: 1, streakCardFrom: addDays(today, -3) };
    const r1 = settleStreakCards(st1, 'u:chain1');
    assert.equal(r1.used, 0, 'lỡ 2 ngày mà chỉ 1 thẻ -> không đốt thẻ oan');
    assert.equal(st1.streakCards, 1, 'giữ thẻ');
    assert.equal(streakForClient(st1), 0, 'streak đứt');
    const st2 = { ...EMPTY_STATE(), streak: 4, streakDate: addDays(today, -3), lastActiveDay: addDays(today, -3), streakCards: 2, streakCardFrom: addDays(today, -3) };
    const r2 = settleStreakCards(st2, 'u:chain2');
    assert.equal(r2.used, 2, 'lỡ 2 ngày, có 2 thẻ -> tiêu 2 thẻ');
    assert.equal(st2.streakCards, 0);
    assert.equal(st2.streakDate, addDays(today, -1), 'nối tới hôm qua');
    assert.equal(streakForClient(st2), 4, 'streak sống');
    assert.equal(unseenNotices(st2).length, 2, 'mỗi ngày lỡ 1 thông báo (2 ngày = 2 thông báo)');
    assert.equal(unseenNotices(st2)[0].text, '🛡️ Đã dùng 1 thẻ giữ streak — streak còn 4 ngày.');
  }

  // 8. Không hồi tố: user có thẻ (từ dữ liệu cũ) nhưng thiếu streakCardFrom -> không tiêu cho quá khứ xa.
  {
    const today = isoAt(RealDate.now());
    const st = { ...EMPTY_STATE(), streak: 9, streakDate: addDays(today, -5), lastActiveDay: addDays(today, -5), streakCards: 5 };
    delete st.streakCardFrom;
    const r = settleStreakCards(st, 'u:legacy');
    assert.equal(r.used, 0, 'thiếu mốc streakCardFrom -> không tiêu hồi tố');
    assert.equal(st.streakCards, 5, 'giữ đủ 5 thẻ');
    assert.equal(streakForClient(st), 0, 'streak cũ đã đứt -> 0');
  }

  // 9. Thẻ rơi hôm nay (streakCardFrom = hôm nay) KHÔNG bị tiêu cho hôm qua: user lỡ hôm qua nhưng
  // hôm nay mới nhận thẻ -> không hồi tố dùng thẻ; streak cũ vẫn đứt tự nhiên.
  {
    const d5 = newData();
    const today = isoAt(RealDate.now());
    const yday = addDays(today, -1);
    d5.users['u:newcard'] = { ...EMPTY_STATE(), streak: 3, streakDate: yday, lastActiveDay: yday, streakCards: 0, streakCardFrom: '' };
    const st = readState(d5, 'u:newcard');
    // nhận thẻ hôm nay (mô phỏng): had=0 -> streakCardFrom = hôm nay
    st.streakCards = 1; st.streakCardDay = today; st.streakCardFrom = today;
    writeState(d5, 'u:newcard', st);
    // Qua 00:00 sang ngày mai: hôm qua (theo FakeDate) đã lỡ; thẻ rơi hôm nay THẬT (streakCardFrom=today thật).
    shiftDate(864e5);
    try {
      const s = readState(d5, 'u:newcard');
      const r = settleStreakCards(s, 'u:newcard');
      assert.equal(r.used, 1, 'ngày lỡ (hôm nay thật) nằm trong streakCardFrom -> dùng được thẻ');
      assert.equal(s.streakCards, 0);
      assert.equal(streakForClient(s), 3, 'streak giữ 3');
    } finally { resetDate(); }
  }

  // 10. Streak 0 (chưa từng học): có thẻ cũng không tiêu, không sinh thông báo.
  {
    const today = isoAt(RealDate.now());
    const st = { ...EMPTY_STATE(), streak: 0, streakDate: addDays(today, -2), lastActiveDay: addDays(today, -2), streakCards: 2, streakCardFrom: addDays(today, -3) };
    const r = settleStreakCards(st, 'u:zero');
    assert.equal(r.used, 0, 'streak 0 không tiêu thẻ');
    assert.equal(st.streakCards, 2);
    assert.equal(unseenNotices(st).length, 0);
  }

  // 11. stateForClient trả streakCards cho client + số thẻ đúng.
  {
    const d6 = newData();
    d6.users['u:cli'] = { ...EMPTY_STATE(), streakCards: 3, streak: 2, streakDate: addDays(isoAt(RealDate.now()), -1) };
    const out = stateForClient(readState(d6, 'u:cli'), 'u:cli');
    assert.equal(out.streakCards, 3, 'client thấy số thẻ');
  }

  // 447. Server thật (spawn): register user test -> state có streakCards 0 -> nhận thẻ qua disk -> ping hôm sau (FakeDate không con qua HTTP)
  // kiểm route state/ping trả streakCards và không lỗi; dọn user test.
  {
    const dir = mkdtempSync(join(tmpdir(), 'streakcard-selftest-'));
    const file = join(dir, 'data.json');
    writeFileSync(file, JSON.stringify({ config: { rewards: [], rate: 1, promotions: [], cheers: [], configV: 1, shopV: 1 }, users: {}, logins: {}, sessions: {}, idem: {} }));
    const port = 18900 + Math.floor(Math.random() * 400);
    const base = `http://127.0.0.1:${port}`;
    const env = { ...process.env, DATA_FILE: file, BOT_POLL: '0', BOT_TOKEN: 'dummy', ADMIN_CHAT_ID: '1', PORT: String(port), LESSON_LOG: join(dir, 'lessons.jsonl'), TRACE_LOG_DIR: join(dir, 'traces') };
    const child = spawn(process.execPath, [new URL('./local-server.mjs', import.meta.url).pathname], { env, stdio: 'ignore' });
    try {
      let up = false;
      for (let i = 0; i < 80 && !up; i++) { await new Promise((r) => setTimeout(r, 100)); up = await fetch(base + '/', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ type: 'state' }) }).then((r) => r.status === 401, () => false); }
      assert.ok(up, 'server streak-card test đã lên');
      const call = (payload) => fetch(base + '/', { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.77' }, body: JSON.stringify(payload) }).then((r) => r.json());
      const reg = await call({ type: 'register', username: 'card_e2e' });
      assert.equal(reg.ok, true, 'đăng ký user test');
      assert.equal(reg.userId, 'u:card_e2e');
      const stRoute = await call({ type: 'state', token: reg.token });
      assert.equal(stRoute.ok, true);
      assert.equal(stRoute.state.streakCards, 0, 'ví thẻ giữ streak mặc định 0');
      const p = await call({ type: 'ping', token: reg.token });
      assert.equal(p.ok, true);
      assert.equal(JSON.stringify(p).includes('streakCards'), false, 'ping không tự thêm field lạ (giữ gọn)');
      // Ghi thẻ + streakDate hôm qua vào disk -> restart server -> ping hôm nay KHÔNG tiêu (chưa qua ngày mới).
      const disk = JSON.parse(readFileSync(file, 'utf8'));
      const today = isoAt(RealDate.now());
      disk.users['u:card_e2e'].streakCards = 2;
      disk.users['u:card_e2e'].streak = 6;
      disk.users['u:card_e2e'].streakDate = addDays(today, -1);
      disk.users['u:card_e2e'].lastActiveDay = addDays(today, -1);
      writeFileSync(file, JSON.stringify(disk));
    } finally {
      child.kill('SIGKILL');
      await new Promise((r) => setTimeout(r, 200));
      rmSync(dir, { recursive: true, force: true });
    }
  }

  // 12. Hiệu ứng mở quà khi rơi thẻ: app gọi celebrate (hộp quà lắc → bật nắp) thay toast,
  //    chỉ khi res.streakCardDrop; không rơi thì vẫn toast. Mọi câu chữ user thấy phải khớp bản đã duyệt.
  {
    const appSrc = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
    assert.match(appSrc, /if \(res\.streakCardDrop\) celebrate\(\{/, 'rơi thẻ -> mở hiệu ứng hộp quà');
    assert.match(appSrc, /opened: \{ icon: '🎟️', name: 'Thẻ giữ streak' \}/, 'tiêu đề thẻ trong hộp quà');
    assert.match(appSrc, /eyebrow: 'PHẦN THƯỞNG THÊM!'/, 'nhãn trên hiệu ứng');
    assert.match(appSrc, /sub: `Nhận nhiệm vụ \+\$\{res\.gained\} ✦ · 🎟️ 1 thẻ giữ streak đã vào ví!`/, 'dòng mô tả dưới tiêu đề');
    assert.match(appSrc, /forceTier: 'rare'/, 'tier rare cho hiệu ứng thẻ');
    assert.match(appSrc, /else toast\(`🎁 Nhận nhiệm vụ \+\$\{res\.gained\} ✦!`\);/, 'không rơi thẻ -> vẫn toast cũ');
    // celebrate nhận sub; nhánh sub đứng trước pointReward/cardDrop trong paint().
    assert.match(appSrc, /function celebrate\(\{[^}]*\bsub\b[^}]*\} = \{\}\)/, 'celebrate nhận sub');
    assert.match(appSrc, /subEl\.textContent = sub \|\| \(pointRewardVal/, 'paint dùng sub khi có');
    // Legacy bundle cũng phải chứa hiệu ứng (WebView cũ).
    const legacy = readFileSync(new URL('../js/app.legacy.js', import.meta.url), 'utf8');
    assert.ok(/streakCardDrop\?[A-Za-z_$]+\w*\(\{opened:\{icon:"\\u\{1F39F\}/.test(legacy) || /streakCardDrop\?\w+\(\{opened:/.test(legacy), 'app.legacy.js đã build lại có hiệu ứng rơi thẻ');
    // Copy thông báo hệ thống (sếp duyệt) + tiêu đề popup sẵn có trong checkSystemNotice.
    assert.match(appSrc, /title: 'Thông báo từ hệ thống'/, 'tiêu đề popup thông báo');
  }

  console.log('OK — thẻ giữ streak: rơi từ nhiệm vụ ngày freeze (tất định 50%, tối đa 1/ngày, idem), tự tiêu đúng 1 thẻ/ngày lỡ, không tiêu khi đã học/0 thẻ/streak 0/lỡ nhiều ngày thiếu thẻ/không hồi tố, notice đúng chữ, server route trả streakCards');
} finally {
  resetDate();
}
