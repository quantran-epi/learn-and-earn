// Entry của bundle cho WebView cũ — KHÔNG nạp bởi trình duyệt hiện đại.
// index.html đặt <script nomodule src="./js/app.legacy.js">; trình duyệt hiểu `nomodule`
// sẽ bỏ qua file này. Xem scripts/build-legacy.mjs.
import './polyfills.js';
import '../../js/app.js';
