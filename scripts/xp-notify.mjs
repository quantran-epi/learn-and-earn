// Báo Telegram mỗi lần u:zouk_ ĐƯỢC CỘNG ĐIỂM (sếp 2026-12-13).
// Chỉ 1 user, chỉ delta > 0 (tiêu điểm/không đổi thì im).
// Gộp trong cửa sổ WINDOW_MS: 1 action cộng nhiều nguồn (bài + thưởng) → 1 tin;
// nhiều action liên tiếp → tin gộp, không mất dữ liệu, không spam từng lượt.
// Fail-closed: lỗi gửi Telegram bị nuốt, không ảnh hưởng request của user.
export const NOTIFY_USER = 'u:zouk_';   // đổi đây nếu sếp muốn user khác

const WINDOW_MS = 5000;

const TYPE_LABEL = {
  complete: 'Luyện bài', exam: 'Thử thách', boss: 'Boss chương', visit: 'Điểm danh',
  mission: 'Nhiệm vụ', event: 'Event', puzzle: 'Đố vui', game: 'Mini game', lixi: 'Bao lì xì',
  chain: 'Nối từ', algebra: 'Đại số',
};

// send(text) → Promise. now() → ms. Trả về { add(entry), flush(), pending() } để test được.
export function createXpNotifier({ send, now = Date.now, user = NOTIFY_USER, windowMs = WINDOW_MS, label = TYPE_LABEL }) {
  let buf = null;   // { delta, total, parts: [], at }
  let timer = null;

  const flush = () => {
    if (timer) { clearTimeout(timer); timer = null; }
    if (!buf) return null;
    const b = buf;
    buf = null;
    const what = b.parts.length ? b.parts.join(' + ') : 'Cộng điểm';
    const when = new Date(b.at).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
    const text = `➕ ${what} · +${b.delta} ✦ · tổng ${b.total} ✦ · ${user}\n${when}`;
    try {
      Promise.resolve(send(text)).catch(() => {});
    } catch { /* fail-closed */ }
    return text;
  };

  // entry: { delta, total, type, stepId? } — server tự so sánh xp trước/sau nên delta là thật.
  const add = (entry) => {
    try {
      if (!entry || entry.userId && entry.userId !== user) return false;
      const delta = Math.round(Number(entry.delta) || 0);
      if (delta <= 0) return false;                       // tiêu điểm / không đổi → không báo
      const part = (label[entry.type] || entry.type || 'Cộng điểm') + (entry.stepId ? ` ${entry.stepId}` : '');
      if (buf) {
        buf.delta += delta;
        buf.total = Math.round(Number(entry.total) || buf.total);
        if (!buf.parts.includes(part)) buf.parts.push(part);
      } else {
        buf = { delta, total: Math.round(Number(entry.total) || 0), parts: [part], at: now() };
      }
      if (!timer && typeof setTimeout === 'function') {
        timer = setTimeout(() => { timer = null; flush(); }, windowMs);
        if (timer && typeof timer.unref === 'function') timer.unref();
      }
      return true;
    } catch { return false; }
  };

  return { add, flush, pending: () => (buf ? { ...buf } : null) };
}
