// Theme theo mùa (ngoài Giáng Sinh đã có ở js/xmas.js): Tết Dương lịch, Tết Nguyên đán VN,
// Happy Birthday. Cùng kiến trúc xmas: cửa sổ ngày VN (UTC+7) + cờ admin fail-safe (thiếu cờ =
// tắt). Giữ js/xmas.js nguyên vẹn để app/bản cài cũ và xmas-selftest không đổi.
//
// Cửa sổ ngày VN:
//  - Tết Dương lịch (New Year): 30/12 -> 02/01 hằng năm (đêm giao thừa + 2 ngày đầu năm).
//  - Tết Nguyên đán 2027 (Đinh Mùi): mùng 1 = 06/02/2027. Tháng Chạp 2026 chỉ có 29 ngày
//    (sóc 08/01/2027 03:26 VN, sóc kế 06/02/2027 22:56 VN) nên 28 Tết = 04/02, 29 Tết = 05/02
//    (không có 30 Tết), mùng 4 = 09/02. Cửa sổ: 28 Tết -> mùng 4 Tết = 04/02 -> 09/02/2027.
//  - Happy Birthday: NGÀY CỐ ĐỊNH 28/12 hằng năm (giờ VN, cả ngày 28/12; sếp chốt Telegram
//    951667330). Không chồng Noel (01–26/12) hay New Year (30/12–02/01).
// Chỉ 1 theme bật tại một thời điểm (cờ loại trừ nhau, server ép). Ưu tiên khi cờ lẫn nhiều true:
// Tết Nguyên đán > Tết Dương lịch > Noel (Giáng Sinh) > Sinh nhật.
export const NEWYEAR_FROM = '12-30';   // MM-DD
export const NEWYEAR_END = '01-02';
export const TET_FROM = '2027-02-04';
export const TET_END = '2027-02-09';
export const BIRTHDAY_FROM = '12-28';   // MM-DD: đúng ngày 28/12 hằng năm
export const BIRTHDAY_END = '12-28';

// Cùng khoá với script inline trong index.html: {"newyear":0|1,"tet":0|1,"birthday":0|1}.
// Giáng Sinh vẫn dùng khoá cũ 'xmas-theme:v1' trong js/xmas.js.
export const THEME_FLAGS_KEY = 'theme-flags:v1';

// Ngày VN (UTC+7, không đổi giờ mùa hè) = ngày UTC của (now + 7h). Cùng công thức với xmas.js
// và inline script (WebView rất cũ có thể bỏ qua timeZone của toLocaleDateString).
const vnDay = (now) => new Date(now + 7 * 3600 * 1000).toISOString().slice(0, 10);

export function newyearOn(now = Date.now(), flag) {
  if (flag !== true) return false;
  const md = vnDay(now).slice(5);
  return md >= NEWYEAR_FROM || md <= NEWYEAR_END;
}
export function tetOn(now = Date.now(), flag) {
  if (flag !== true) return false;
  const day = vnDay(now);
  return day >= TET_FROM && day <= TET_END;
}
export function birthdayOn(now = Date.now(), flag) {
  if (flag !== true) return false;
  const md = vnDay(now).slice(5);
  return md >= BIRTHDAY_FROM && md <= BIRTHDAY_END;
}

// Bật thử nghiệm (preview) cho ĐÚNG 1 user quantrandev (sếp 951667331/333): server chỉ trả
// config.themePreview khi session.user === PREVIEW_USER; mọi user khác không nhận, gọi API bị chặn.
export const PREVIEW_USER = 'u:quantrandev';
// Chỉ khi danh tính khớp PREVIEW_USER thì preview mới có tác dụng (kiểm ở cả server lẫn client).
export function previewOf(config, userId) {
  if (userId !== PREVIEW_USER) return null;
  const key = config && config.themePreview;
  return THEME_KEYS.includes(key) ? key : null;
}

// Thứ tự ưu tiên theme (sếp: Tết Nguyên đán > Tết Dương lịch > Noel > Happy Birthday).
// Dùng CHUNG cho server (ép chỉ 1 cờ theme bật) và client (chỉ áp 1 theme, không trộn CSS).
export const THEME_PRIORITY = ['tet', 'newyear', 'xmas', 'birthday'];
export const THEME_KEYS = ['xmas', 'newyear', 'tet', 'birthday'];

// Theme TỰ BẬT THEO NGÀY (sếp 2026-12-30): cửa sổ ngày quyết định, admin chỉ có 1 công tắc
// tổng (config.themeAuto, thiếu = bật). Tắt tổng -> không theme nào. Vẫn ghi 4 cờ cũ
// (config.themeOn + config.xmasTheme) khớp trạng thái để bản cài cũ đọc đúng.
export function themeAutoOn(config) {
  return !(config && config.themeAuto === false);
}
// Cờ theme: tự động = cả 4 true (cửa sổ ngày lo việc chọn), tắt tổng = cả 4 false.
export function themeFlagsOf(config) {
  const on = themeAutoOn(config);
  return { xmas: on, newyear: on, tet: on, birthday: on };
}
// Chọn đúng 1 theme thắng khi cờ dữ liệu có nhiều hơn 1 true (hoặc null = tắt hết).
export function soleTheme(flags) {
  const f = flags || {};
  for (const k of THEME_PRIORITY) if (f[k] === true) return k;
  return null;
}
// key: bất kỳ theme key nào (hoặc 'auto') = tự bật theo ngày; null = tắt tổng.
export function setThemeKey(config, key) {
  const win = key ? 'auto' : null;
  config.themeAuto = win === 'auto';
  const on = themeAutoOn(config);
  config.xmasTheme = on;
  const t = config.themeOn && typeof config.themeOn === 'object' ? config.themeOn : (config.themeOn = {});
  for (const k of ['newyear', 'tet', 'birthday']) t[k] = on;
  return win;
}

// Chỉ 1 theme tại một thời điểm; nếu cờ lẫn nhiều true (cache cũ) vẫn chọn theo ưu tiên trên
// để không bao giờ trộn 2 theme. Giáng Sinh dùng đúng cửa sổ 01–26/12/2026 của js/xmas.js.
// preview (chỉ quantrandev) thắng cửa sổ ngày: xem thử theme ngoài ngày cũng được.
export function activeSeason(now, flags, xmasOnFn, preview) {
  if (THEME_KEYS.includes(preview)) return preview;
  const f = flags || {};
  if (tetOn(now, f.tet)) return 'tet';
  if (newyearOn(now, f.newyear)) return 'newyear';
  if (typeof xmasOnFn === 'function' && xmasOnFn(now, f.xmas)) return 'xmas';
  if (birthdayOn(now, f.birthday)) return 'birthday';
  return null;
}

// Năm "sắp tới" của đêm giao thừa: 30–31/12 -> năm sau, 01–02/01 -> năm nay.
export function newYearYear(now = Date.now()) {
  const day = vnDay(now);
  const year = Number(day.slice(0, 4));
  return day.slice(5) >= '12-30' ? year + 1 : year;
}

// Đếm ngược tới giao thừa dương lịch (00:00 ngày 01/01 giờ VN = 17:00 UTC ngày 31/12).
// Chỉ dùng cho theme Tết Dương lịch. Trả chuỗi ngắn hiển thị trong hero.
export function newYearCountdown(now = Date.now()) {
  const day = vnDay(now);
  const md = day.slice(5);
  const year = Number(day.slice(0, 4));
  if (md <= NEWYEAR_END) return 'Đã bước sang năm ' + year + ' — chúc năm mới rực rỡ!';
  const target = Date.UTC(year + 1, 0, 1) - 7 * 3600 * 1000;
  const left = Math.max(0, target - now);
  const s = Math.floor(left / 1000);
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const p2 = (n) => (n < 10 ? '0' : '') + n;
  const clock = p2(h) + ':' + p2(m) + ':' + p2(sec);
  return 'Còn ' + (d > 0 ? d + ' ngày ' : '') + clock + ' tới năm ' + (year + 1);
}

// Đọc/ghi cache cờ 3 theme mới cho splash (localStorage). Lỗi storage = tất cả false.
export function cachedThemeFlags() {
  try {
    const raw = JSON.parse(localStorage.getItem(THEME_FLAGS_KEY) || '{}') || {};
    return { newyear: raw.newyear === 1, tet: raw.tet === 1, birthday: raw.birthday === 1 };
  } catch { return { newyear: false, tet: false, birthday: false }; }
}
export function cacheThemeFlags(flags) {
  const f = flags || {};
  try {
    localStorage.setItem(THEME_FLAGS_KEY, JSON.stringify({
      newyear: f.newyear === true ? 1 : 0,
      tet: f.tet === true ? 1 : 0,
      birthday: f.birthday === true ? 1 : 0,
    }));
  } catch { /* storage blocked */ }
}

// Preview cho splash (localStorage 'theme-preview:v1' + chủ cache 'theme-preview-owner:v1', chỉ ghi
// khi ĐÚNG quantrandev đang đăng nhập; máy khác đăng nhập user khác thì cache bị xoá).
export const PREVIEW_KEY = 'theme-preview:v1';
export const PREVIEW_OWNER_KEY = 'theme-preview-owner:v1';
export function cachedPreview(userId) {
  if (userId !== PREVIEW_USER) return null;
  try {
    if (localStorage.getItem(PREVIEW_OWNER_KEY) !== userId) return null;
    const v = localStorage.getItem(PREVIEW_KEY);
    return THEME_KEYS.includes(v) ? v : null;
  } catch { return null; }
}
export function cachePreview(key, userId) {
  try {
    if (THEME_KEYS.includes(key) && userId === PREVIEW_USER) {
      localStorage.setItem(PREVIEW_KEY, key);
      localStorage.setItem(PREVIEW_OWNER_KEY, userId);
    } else if (userId === PREVIEW_USER || localStorage.getItem(PREVIEW_OWNER_KEY) === userId) {
      // Chỉ quantrandev (tắt preview) hoặc đúng chủ cache (vừa đăng nhập user khác) mới xoá.
      localStorage.removeItem(PREVIEW_KEY);
      localStorage.removeItem(PREVIEW_OWNER_KEY);
    }
  } catch { /* storage blocked */ }
}
