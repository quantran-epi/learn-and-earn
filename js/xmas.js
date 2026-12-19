// Theme Giáng Sinh — cửa sổ thời gian (giờ VN) + cờ admin. Không import gì, chạy cả Node lẫn trình duyệt.
//
// Sếp đặt 2026-12-18 (Telegram 951667319): hiện theme trên app "cho đến sau giáng sinh 1 ngày"
// = hiện hết ngày 26/12 giờ VN, ẩn từ 00:00 ngày 27/12 giờ VN, sau đó tự về theme thường.
// Bắt đầu từ 01/12 (dương lịch VN): trước ngày đó (đồng hồ máy sai) cũng về theme thường.
// Cờ `xmasTheme` của admin: false = tắt ngay; thiếu/không phải true = theme thường (fail-safe).
export const XMAS_FROM = '2026-12-01';
export const XMAS_END = '2026-12-26';
// Bản cache cờ server trong localStorage để splash (hiện trước khi gọi mạng) biết theme.
// Script inline trong index.html đọc cùng khoá này (viết tay '1' / '0') trước khi vẽ splash.
export const XMAS_CACHE_KEY = 'xmas-theme:v1';

// Ngày VN (UTC+7, không đổi giờ mùa hè) = ngày UTC của (now + 7h). Cố tình không dùng
// toLocaleDateString(timeZone) vì WebView rất cũ có thể bỏ qua timeZone.
const vnDay = (now) => new Date(now + 7 * 3600 * 1000).toISOString().slice(0, 10);

export function xmasOn(now = Date.now(), flag) {
  if (flag !== true) return false;
  const day = vnDay(now);
  return day >= XMAS_FROM && day <= XMAS_END;
}

// Đọc/ghi cờ cache. Lỗi storage (private mode, bị khoá) = false / không làm gì: theme thường.
export function cachedXmasFlag() {
  try { return localStorage.getItem(XMAS_CACHE_KEY) === '1'; } catch { return false; }
}
export function cacheXmasFlag(flag) {
  try { localStorage.setItem(XMAS_CACHE_KEY, flag === true ? '1' : '0'); } catch { /* storage blocked */ }
}
