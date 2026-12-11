// Đếm ngược còn lại của khung sự kiện — chỉ để HIỂN THỊ.
// eventOpen/eventPhase bên server + client vẫn là nguồn quyết định; hàm này không dùng để chặn gì.
// endAt là ngày cuối TÍNH CẢ NGÀY (giờ VN) -> mốc hết hạn là 23:59:59 +07:00.
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

export function eventCountdown(config, type, now = Date.now()) {
  const w = config && typeof config === 'object' && config.eventWindows && typeof config.eventWindows === 'object'
    ? config.eventWindows[type]
    : null;
  const endAt = w && typeof w.endAt === 'string' && DAY_RE.test(w.endAt) ? w.endAt : '';
  if (!endAt) return null;
  const end = Date.parse(endAt + 'T23:59:59+07:00');
  if (!Number.isFinite(end)) return null;
  const ms = end - now;
  if (ms <= 0) return null;
  const mins = Math.floor(ms / 60000);
  if (mins < 1) return 'Còn dưới 1 phút';
  const d = Math.floor(mins / 1440);
  const h = Math.floor((mins % 1440) / 60);
  const m = mins % 60;
  if (d > 0) return h > 0 ? `Còn ${d} ngày ${h} giờ` : `Còn ${d} ngày`;
  if (h > 0) return `Còn ${h} giờ ${m} phút`;
  return `Còn ${m} phút`;
}
