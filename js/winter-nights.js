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
//
// Sếp chốt 2026-12-17 (Telegram 951667297/298/300): u:zouk_ chơi đêm 12 trước khi khoá
// bằng client cũ. Không bắt chơi lại:
// - Từ giờ bấm đêm 12 → báo đã hoàn thành đêm 12 rồi, chặn chơi lại (cả trước 21:00 24/12).
// - Đến đúng 21:00:00 ngày 24/12 VN: server tự cộng +300, ghi done[12], gửi 1 thông báo
//   chúc mừng Giáng sinh. Trước đó chưa cộng, chưa gửi.
// - Cơ chế chỉ chạy cho user có state.winter12.creditNight12.pending === true.
export const FINAL_NIGHT = 12;
export const CHRISTMAS_EVE_VN = '2026-12-24';
export const CHRISTMAS_CREDIT_AT = '2026-12-24T21:00:00+07:00';
export const CHRISTMAS_CREDIT_AT_MS = Date.parse(CHRISTMAS_CREDIT_AT);
export const WINTER12_CREDIT_POINTS = 300;

// Chữ gửi user (sếp duyệt). Đổi ở đây là đổi cả thông báo server lẫn lỗi.
// 951667300: câu chặn chơi lại đêm 12 (sếp chốt sẵn).
export const FINAL_NIGHT_DONE_TEXT = 'Bạn đã hoàn thành đêm 12 rồi';
// 951667297/301: thông báo chúc mừng Giáng sinh lúc 21:00 24/12 — sếp duyệt PA A nguyên văn.
// Nếu câu chữ rỗng: vẫn cộng +300 + done[12] đúng 21:00, notice chờ (noticePending) tới khi
// có chữ thì server gửi bù đúng 1 lần.
export let CHRISTMAS_CREDIT_NOTICE = '🎄 Chúc mừng Giáng sinh! Bạn đã hoàn thành 12 Đêm Giáng Sinh và nhận +300 điểm. Chúc bạn một Giáng sinh ấm áp, nhiều niềm vui và học giỏi nhé!';
export function setChristmasCreditNotice(t) { CHRISTMAS_CREDIT_NOTICE = String(t || ''); }
// Chữ cũ của server (giữ nguyên tới khi sếp duyệt câu mới): ngoài 24/12 bị từ chối.
export const FINAL_NIGHT_REJECT_TEXT = 'Đêm cuối chỉ mở vào đêm Giáng sinh 24/12 (giờ Việt Nam) — hẹn bạn quay lại nhé';

// Ngày lịch VN 'YYYY-MM-DD' của một thời điểm (ms hoặc Date). Mặc định bây giờ.
export function vnDateOf(now = Date.now()) {
  return new Date(now).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
}

// Đêm Giáng sinh (24/12 VN) đã tới chưa? true khi ngày VN của `now` đúng bằng 24/12.
export function christmasEveOpen(now = Date.now()) {
  return vnDateOf(now) === CHRISTMAS_EVE_VN;
}

// Đã tới 21:00:00 ngày 24/12 VN chưa (mốc cộng điểm + chúc mừng cho credit đêm 12)?
export function christmasCreditOpen(now = Date.now()) {
  return now >= CHRISTMAS_CREDIT_AT_MS;
}
export const christmasCreditAtMs = () => CHRISTMAS_CREDIT_AT_MS;

export function testModeOn(state) {
  const ev = state && state.events && state.events.winter12;
  return !!(ev && ev.data && ev.data.test === true);
}

// User có credit đêm 12 đang chờ (chơi trước bằng client cũ, chưa tới mốc cộng).
// Nhận cả state server (winter12.creditNight12) lẫn state client đã ghép phẳng (creditNight12).
export function creditPending(state) {
  const c = state && ((state.winter12 && state.winter12.creditNight12) || state.creditNight12);
  return !!(c && c.pending === true);
}

// Đêm 12 coi như đã hoàn thành: server đã ghi done[12] thật HOẶC đang chờ credit.
export function finalNightClaimed(state) {
  const done = (state && state.done) || {};
  return !!done[FINAL_NIGHT] || creditPending(state);
}

// Đêm n có mở để chơi không. `now` tuỳ chọn (ms) để test ranh giới ngày; mặc định Date.now().
export function nightUnlocked(state, n, now = Date.now()) {
  const done = (state && state.done) || {};
  const k = +n;
  if (!(k >= 1)) return false;
  if (done[k]) return true;
  if (k === FINAL_NIGHT && creditPending(state)) return true;   // đã hoàn thành (chờ cộng) — chỉ để hiện ✓, chặn chơi lại ở server/client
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
  if (done[k] || creditPending(state) || testModeOn(state)) return '';
  for (let i = 1; i < k; i++) if (!done[i]) return '';
  return christmasEveOpen(now) ? '' : 'Mở vào đêm Giáng sinh 24/12';
}
