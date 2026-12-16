// Luật mở khoá 12 Đêm Giáng Sinh — DÙNG CHUNG client (docs/winter-12-nights.html) và
// server (scripts/local-state.mjs) để hai bên không lệch nhau.
//
// Sếp chốt 2026-12-16 (Telegram 951667213):
// - KHÔNG có luật "mỗi ngày 1 đêm" (đã bỏ).
// - Đêm CUỐI (đêm 12) CHỈ mở đúng đêm Giáng sinh: 24/12 giờ VN, từ 00:00:00 tới hết
//   23:59:59.999 ngày 24/12 (lịch VN, Asia/Ho_Chi_Minh). Trước 24/12 khoá dù đã xong 11 đêm;
//   sang 25/12 cũng khoá lại (chỉ đúng ngày 24/12).
// - Cờ test server (events.winter12.data.test === true) bỏ qua luật ngày để admin test,
//   đúng như server chấm điểm.
export const FINAL_NIGHT = 12;
export const CHRISTMAS_EVE_VN = '2026-12-24';

// Ngày lịch VN 'YYYY-MM-DD' của một thời điểm (ms hoặc Date). Mặc định bây giờ.
export function vnDateOf(now = Date.now()) {
  return new Date(now).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
}

// Đêm Giáng sinh (24/12 VN) đã tới chưa? true khi ngày VN của `now` đúng bằng 24/12.
export function christmasEveOpen(now = Date.now()) {
  return vnDateOf(now) === CHRISTMAS_EVE_VN;
}

export function testModeOn(state) {
  const ev = state && state.events && state.events.winter12;
  return !!(ev && ev.data && ev.data.test === true);
}

// Đêm n có mở để chơi không. `now` tuỳ chọn (ms) để test ranh giới ngày; mặc định Date.now().
export function nightUnlocked(state, n, now = Date.now()) {
  const done = (state && state.done) || {};
  const k = +n;
  if (!(k >= 1)) return false;
  if (done[k]) return true;
  if (testModeOn(state)) return true;
  for (let i = 1; i < k; i++) if (!done[i]) return false;
  if (k === FINAL_NIGHT && !christmasEveOpen(now)) return false;
  return true;
}

// Lý do khoá đêm cuối (để UI hiện thông báo rõ) — '' nếu không bị khoá vì ngày.
export function finalNightLockReason(state, n, now = Date.now()) {
  const k = +n;
  if (k !== FINAL_NIGHT) return '';
  const done = (state && state.done) || {};
  if (done[k] || testModeOn(state)) return '';
  for (let i = 1; i < k; i++) if (!done[i]) return '';
  return christmasEveOpen(now) ? '' : 'Mở vào đêm Giáng sinh 24/12';
}
