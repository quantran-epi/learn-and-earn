// Cầu nối giữa app (js/app.js) và bản đồ vùng đất (js/vung1.js).
// Chỉ trình duyệt hiểu ES module mới chạy file này — WebView cũ bỏ qua thẻ, không lỗi.
// app.js ghi window.__vung1Hooks (kèm hooks.region) rồi chèn <script type="module"> trỏ vào đây.
// Tách file vì scripts/build-legacy.mjs chặn `import(` trong bundle legacy: app.js
// không được tự gọi import() động.
// QUAN TRỌNG: thẻ module chỉ thực thi MỘT lần cho mỗi URL trong một document. Vì vậy file này
// để lại window.__vung1Mount cho app gọi lại khi đổi vùng — chèn lại đúng thẻ này lần hai
// sẽ không chạy gì cả (đó là bug "vào vùng B chỉ thấy nền").
import './vung-data.js';
import { mountVung1 } from './vung1.js';

function mount(root, hooks) {
  // Đã dựng rồi (three.js renderer không gắn 2 lần lên 1 canvas) — chỉ bật lại vòng vẽ.
  if (window.__vung1Handle) { window.__vung1Handle.start(); return; }
  window.__vung1Handle = mountVung1(root, hooks || {});
  window.__vung1Ready = true;
}
window.__vung1Mount = mount;

const root = document.getElementById('vung1-root');
if (root) mount(root, window.__vung1Hooks);
