// Gọi server cho 2 trang chơi riêng (docs/sponza-secret.html, docs/winter-12-nights.html).
// Chúng cùng origin với app nên đọc được kết nối app đã lưu (IndexedDB `len10-quest`/`auth:v1`),
// không phải nhét token vào URL. Chưa đăng ký thì trả null — trang vẫn chơi được, chỉ không ghi điểm.
import { get } from './db.js';
import { DEFAULT_ENDPOINT } from './store.js';

export async function eventSession() {
  try {
    const auth = await get('auth:v1');
    if (!auth || !auth.token) return null;
    return { endpoint: auth.endpoint || DEFAULT_ENDPOINT, token: auth.token, userId: String(auth.userId || '') };
  } catch { return null; }
}

// Gửi 1 request bất kỳ ('state' để nạp tiến trình, 'action' để chấm điểm).
// Trả {ok:true, data} hoặc {ok:false, error}; không ném ra để trang tự hiện "chưa lưu được".
export async function eventPost(session, type, payload) {
  if (!session) return { ok: false, error: 'Chưa đăng ký tài khoản' };
  const body = { type, token: session.token, ...(payload || {}) };
  if (type === 'action') {
    body.actionId = globalThis.crypto && globalThis.crypto.randomUUID
      ? globalThis.crypto.randomUUID()
      : `a-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
  try {
    const res = await fetch(session.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) return { ok: false, error: data.error || `HTTP ${res.status}` };
    return { ok: true, data };
  } catch {
    return { ok: false, error: 'Không kết nối được server' };
  }
}

export const eventAction = (session, action) => eventPost(session, 'action', { action });
export const eventState = (session) => eventPost(session, 'state');
