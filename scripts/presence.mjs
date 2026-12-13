// Presence + phiên sử dụng, tách khỏi data.json để không làm chậm write dữ liệu nghiệp vụ.
// Ghi đĩa gộp tối đa 30 giây/lần (ping của app là 15s), và luôn khi tắt server.
import { readFileSync, writeFileSync, renameSync, existsSync } from 'node:fs';

const FLUSH_MS = 30_000;
const SESSION_GAP_MS = 60_000;   // quá 60s không ping -> phiên kết thúc (suy ra, không cần event close)
const KEEP_MS = 30 * 864e5;

export function createPresence(file) {
  let state = { lastSeen: {}, sessions: [], flushedAt: 0 };
  try {
    if (existsSync(file)) {
      const raw = JSON.parse(readFileSync(file, 'utf8'));
      if (raw && typeof raw === 'object') state = { lastSeen: raw.lastSeen || {}, sessions: Array.isArray(raw.sessions) ? raw.sessions.filter((x) => x && typeof x === 'object') : [], flushedAt: raw.flushedAt || 0 };
    }
  } catch { /* file hỏng: bắt đầu lại, mất presence không ảnh hưởng điểm */ }

  let dirty = false;
  let timer = null;

  function flush() {
    if (!dirty) return;
    // Dọn phiên quá 30 ngày ở mỗi lần ghi.
    const cutoff = Date.now() - KEEP_MS;
    state.sessions = state.sessions.filter((s) => (s.lastPingAt || s.startAt || 0) > cutoff);
    state.flushedAt = Date.now();
    const tmp = `${file}.tmp`;
    try {
      writeFileSync(tmp, JSON.stringify(state));
      renameSync(tmp, file);
      dirty = false;
    } catch { /* đĩa lỗi: giữ dirty để lần sau thử lại */ }
  }

  if (typeof setInterval === 'function') timer = setInterval(flush, FLUSH_MS).unref();

  // Mỗi lần user ping. Chỉ sửa RAM; đĩa do flush() lo.
  // Trả về true nếu vừa MỞ phiên mới (im quá SESSION_GAP_MS), false nếu chỉ nối phiên đang
  // có — local-server dùng cờ này để báo admin đúng 1 lần/phiên, không báo mỗi ping 15s.
  function touch(userId, now = Date.now()) {
    if (!userId) return false;
    state.lastSeen[userId] = now;
    const open = state.sessions.find((s) => s.userId === userId && now - (s.lastPingAt || 0) <= SESSION_GAP_MS);
    const fresh = !open;
    if (open) open.lastPingAt = now;
    else state.sessions.push({ userId, startAt: now, lastPingAt: now, endAt: 0 });
    // Đóng các phiên đã im quá lâu (endAt suy ra từ lần ping cuối).
    for (const s of state.sessions) if (s.userId === userId && !s.endAt && now - s.lastPingAt > SESSION_GAP_MS) s.endAt = s.lastPingAt;
    dirty = true;
    return fresh;
  }

  // Online = ping trong 60 giây qua.
  function snapshot(now = Date.now()) {
    const users = Object.keys(state.lastSeen).map((userId) => {
      const lastPingAt = state.lastSeen[userId] || 0;
      const mine = state.sessions.filter((s) => s.userId === userId).sort((a, b) => b.lastPingAt - a.lastPingAt);
      const last = mine[0] || null;
      const todayStart = new Date(now).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
      let todayMs = 0;
      for (const s of mine) {
        const day = new Date(s.startAt).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
        if (day !== todayStart) continue;
        todayMs += Math.max(0, (s.endAt || s.lastPingAt) - s.startAt);
      }
      return {
        userId, online: now - lastPingAt < SESSION_GAP_MS, lastPingAt,
        todayMinutes: Math.round(todayMs / 60000),
        sessions: mine.slice(0, 20).map((s) => ({ startAt: s.startAt, endAt: s.endAt || s.lastPingAt, open: !s.endAt })),
      };
    }).sort((a, b) => b.lastPingAt - a.lastPingAt);
    return users;
  }

  return { touch, snapshot, flush, stop: () => { clearInterval(timer); flush(); } };
}
