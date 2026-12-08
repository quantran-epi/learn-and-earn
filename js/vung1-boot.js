// Cầu nối giữa app (js/app.js) và bản đồ vùng đất (js/vung1.js).
// Chỉ trình duyệt hiểu ES module mới chạy file này — WebView cũ bỏ qua thẻ, không lỗi.
// app.js ghi window.__vung1Hooks (kèm hooks.region) rồi chèn <script type="module"> trỏ vào đây.
// Tách file vì scripts/build-legacy.mjs chặn `import(` trong bundle legacy: app.js
// không được tự gọi import() động.
import './vung-data.js';
import { mountVung1 } from './vung1.js';

const hooks = window.__vung1Hooks || {};
const root = document.getElementById('vung1-root');
if (root) {
  if (window.__vung1Handle) {
    // Đã dựng rồi (three.js renderer không gắn 2 lần lên 1 canvas) — chỉ bật lại vòng vẽ.
    window.__vung1Handle.start();
  } else {
    window.__vung1Handle = mountVung1(root, hooks);
  }
  window.__vung1Ready = true;
}
