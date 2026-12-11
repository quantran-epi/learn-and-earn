// Luật mở khoá 12 Đêm — một chỗ duy nhất, dùng chung cho trang chơi và test.
// Cờ test server (events.winter12.data.test === true) mở hết đêm, đúng như server
// chấm điểm (scripts/local-state.mjs bỏ kiểm tuần tự khi test === true).
export function testModeOn(state) {
  const ev = state && state.events && state.events.winter12;
  return !!(ev && ev.data && ev.data.test === true);
}

// Đêm n có mở không? Đã xong thì luôn "mở" (để hiện ✓, nút vẫn disabled riêng).
// Test mode: mở hết. Thường: tuần tự — đêm n mở khi mọi đêm 1..n-1 đã xong.
export function nightUnlocked(state, n) {
  const done = (state && state.done) || {};
  const k = +n;
  if (!(k >= 1)) return false;
  if (done[k]) return true;
  if (testModeOn(state)) return true;
  for (let i = 1; i < k; i++) if (!done[i]) return false;
  return true;
}
