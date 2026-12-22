// Chặn bôi đen / copy câu hỏi / mở DevTools / lưu trang — IM LẶNG (không toast, không alert).
// Rào cản phía client: người rành vẫn xem được nguồn qua curl/tab ẩn, không tuyệt đối.
// Không chặn ô nhập (input/textarea/contenteditable) để user còn nhập được.
(function () {
  'use strict';
  var d = document;

  function isField(el) {
    if (!el || el.nodeType !== 1) return false;
    var t = (el.tagName || '').toUpperCase();
    return t === 'INPUT' || t === 'TEXTAREA' || t === 'SELECT' || el.isContentEditable === true;
  }
  function targetField(e) {
    var t = e.target;
    if (isField(t)) return true;
    var a = d.activeElement;
    return isField(a);
  }
  function kill(e) { e.preventDefault(); return false; }

  // Chuột phải (menu copy), bôi đen, copy/cut, kéo ảnh. Trong ô nhập thì để yên.
  d.addEventListener('contextmenu', function (e) { if (!targetField(e)) kill(e); }, true);
  d.addEventListener('selectstart', function (e) { if (!targetField(e)) kill(e); }, true);
  d.addEventListener('copy', function (e) { if (!targetField(e)) kill(e); }, true);
  d.addEventListener('cut', function (e) { if (!targetField(e)) kill(e); }, true);
  d.addEventListener('dragstart', kill, true);

  // F12 · Ctrl/Cmd+Shift+C/I/J · Ctrl/Cmd+U (xem nguồn) · Ctrl/Cmd+S (lưu trang) · Ctrl/Cmd+P (in).
  // Chặn cả khi đang ở ô nhập. Ctrl+Shift+C/I/J bắt cả mã phím (một số bàn phím Mac gửi key khác).
  d.addEventListener('keydown', function (e) {
    var k = (e.key || '').toLowerCase();
    var mod = e.ctrlKey || e.metaKey;
    var code = e.keyCode || e.which;
    if (e.key === 'F12' || code === 123) return kill(e);
    if (mod && e.shiftKey && (k === 'c' || k === 'i' || k === 'j' || k === 'k' || code === 67 || code === 73 || code === 74)) return kill(e);
    if (mod && !e.shiftKey && e.altKey && (k === 'i' || k === 'j' || k === 'c')) return kill(e);
    if (mod && !e.shiftKey && (k === 'u' || k === 's' || code === 85 || code === 83)) return kill(e);
    if (mod && k === 'p') return kill(e);
  }, true);
})();
