// Polyfill tối thiểu cho WebView cũ (Chrome 57–82): chỉ những hàm app THẬT SỰ dùng
// mà máy cũ thiếu. Không kéo core-js: 20 dòng thay vì 100KB.
// Chạy trước app.js vì esbuild giữ thứ tự import.
if (!Array.prototype.at) {
  // ponytail: chỉ số âm + số dương, đủ cho app; không mô phỏng generic/ArrayLike.
  Object.defineProperty(Array.prototype, 'at', {
    value: function at(i) { i = Math.trunc(i) || 0; return this[i < 0 ? this.length + i : i]; },
    writable: true, configurable: true,
  });
}
if (!Array.prototype.flat) {
  Object.defineProperty(Array.prototype, 'flat', {
    value: function flat(d) { return function f(a, depth) { return a.reduce(function (out, v) { return out.concat(depth > 0 && Array.isArray(v) ? f(v, depth - 1) : v); }, []); }(this, d === undefined ? 1 : Math.trunc(d) || 0); },
    writable: true, configurable: true,
  });
}
if (!String.prototype.padStart) {
  String.prototype.padStart = function padStart(len, pad) {
    var s = String(this); pad = pad === undefined ? ' ' : String(pad);
    while (s.length < len) s = pad + s;
    return s.slice(-len);
  };
}
// Object.entries/values: Chrome 54. Bundle nhắm chrome51 nên vẫn phải có.
if (!Object.entries) {
  Object.entries = function entries(o) {
    var out = [];
    for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) out.push([k, o[k]]);
    return out;
  };
}
if (!Object.values) {
  Object.values = function values(o) {
    var out = [];
    for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) out.push(o[k]);
    return out;
  };
}
// randomUUID thiếu ở Chrome < 92; app đã optional-chain nên chỉ cần cho nhánh legacy.
if (typeof crypto !== 'undefined' && crypto && !crypto.randomUUID) {
  crypto.randomUUID = function randomUUID() {
    var b = new Uint8Array(16);
    crypto.getRandomValues(b);
    b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    var h = Array.prototype.map.call(b, function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
    return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
  };
}
