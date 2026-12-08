/* Vùng 1 — bản 2D cho máy không chạy được WebGL (WebView cũ, tắt WebGL, chặn CDN).
   Script thường, ES5: máy cũ nạp được, bundle legacy không dính tới file này.
   Dùng chung dữ liệu js/vung1-data.js, dùng server action 'region' như bản 3D. */
(function () {
  'use strict';

  var STORY = 30, PAINT = 20;

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }

  window.mountVung1Lite = function (root, hooks) {
    hooks = hooks || {};
    var award = typeof hooks.award === 'function' ? hooks.award : function () { return { then: function () {} }; };
    var onBack = typeof hooks.back === 'function' ? hooks.back : function () {};
    var data = window.VUNG1_DATA || [];
    var saved = hooks.regions || {};
    var cur = null;      // { L, i, solved, story, assembled }
    var box = document.createElement('div');
    box.className = 'v1-lite';
    root.appendChild(box);

    function st(id) {
      var r = saved[id] || {};
      return { solved: r.story ? piecesOf(id) : 0, story: !!r.story, assembled: !!r.painting };
    }
    function piecesOf(id) {
      for (var k = 0; k < data.length; k++) if (data[k].id === id) return data[k].pieces;
      return 0;
    }
    function doneCount() {
      var n = 0;
      for (var k = 0; k < data.length; k++) if (st(data[k].id).assembled) n++;
      return n;
    }

    function list() {
      cur = null;
      var html = '<div class="lite-head"><button class="btn ghost" id="v1l-back" type="button">← Quay lại</button>' +
        '<h2>Đất Việt Huyền Ký</h2><p class="muted">Máy này chạy bản nhẹ: bản đồ 3D cần trình duyệt mới hơn.</p></div>' +
        '<p class="muted">Đã ghép ' + doneCount() + '/' + data.length + ' bức tranh · tối đa 300 điểm/vùng</p>';
      for (var k = 0; k < data.length; k++) {
        var L = data[k], s = st(L.id);
        html += '<button class="card lite-row" type="button" data-l="' + L.id + '">' +
          '<b>' + esc(L.name) + '</b><small class="muted">' + esc(L.style) + ' · ' + esc(L.subLabel) + ' · ' +
          s.solved + '/' + L.pieces + ' mảnh' + (s.assembled ? ' · 🏆 đã ghép tranh' : '') + '</small></button>';
      }
      box.innerHTML = html;
      document.getElementById('v1l-back').onclick = function () { onBack(); };
      var rows = box.querySelectorAll('[data-l]');
      for (var i = 0; i < rows.length; i++) rows[i].onclick = function () { open(this.getAttribute('data-l')); };
    }

    function find(id) {
      for (var k = 0; k < data.length; k++) if (data[k].id === id) return data[k];
      return null;
    }

    function open(id) {
      var L = find(id);
      if (!L) return;
      var s = st(id);
      cur = { L: L, i: s.solved, solved: s.solved, story: s.story, assembled: s.assembled };
      if (s.story) { story(); return; }
      quest();
    }

    function quest() {
      var L = cur.L, q = L.qs[cur.i];
      var html = '<div class="lite-head"><button class="btn ghost" id="v1l-back" type="button">← Danh sách</button>' +
        '<h2>' + esc(L.name) + '</h2><p class="muted">' + esc(L.subIcon) + ' ' + esc(L.subLabel) + ' · câu ' + (cur.i + 1) + '/' + L.pieces + '</p></div>' +
        '<div class="card"><p>' + esc(q.q) + '</p></div>';
      box.innerHTML = html;
      document.getElementById('v1l-back').onclick = list;
      var wrap = box.querySelector('.card');
      for (var k = 0; k < q.a.length; k++) {
        (function (k) {
          var b = document.createElement('button');
          b.className = 'btn ghost lite-opt';
          b.type = 'button';
          b.textContent = q.a[k];
          b.onclick = function () { answer(k, b); };
          wrap.appendChild(b);
        })(k);
      }
      var fb = document.createElement('p');
      fb.className = 'muted';
      wrap.appendChild(fb);
      box._fb = fb;
    }

    function answer(k, btn) {
      var L = cur.L, q = L.qs[cur.i];
      var btns = box.querySelectorAll('.lite-opt');
      for (var i = 0; i < btns.length; i++) btns[i].disabled = true;
      if (k !== q.i) {
        btn.className = 'btn ghost lite-opt is-bad';
        btns[q.i].className = 'btn ghost lite-opt is-good';
        box._fb.innerHTML = '✗ Chưa đúng. ' + esc(q.why);
        setTimeout(function () { if (cur) quest(); }, 1700);
        return;
      }
      btn.className = 'btn ghost lite-opt is-good';
      cur.solved++; cur.i++;
      box._fb.innerHTML = '✓ Đúng. Mảnh ghép ' + cur.solved + '/' + L.pieces + ' — ' + esc(q.why);
      setTimeout(function () {
        if (!cur) return;
        if (cur.solved >= L.pieces) story(); else quest();
      }, 1200);
    }

    function story() {
      var L = cur.L;
      var first = !cur.story;
      cur.story = true;
      var html = '<div class="lite-head"><button class="btn ghost" id="v1l-back" type="button">← Danh sách</button>' +
        '<h2>' + esc(L.name) + '</h2></div>' +
        '<div class="card lite-story">' + L.secret +
        (L.src ? '<div class="muted lite-src">Nguồn: ' + esc(L.src) + '</div>' : '') + '</div>' +
        '<div class="card">' + (cur.assembled ? 'Quà đã nhận.' : L.treasure.txt) + '</div>';
      box.innerHTML = html;
      document.getElementById('v1l-back').onclick = list;
      var go = document.createElement('button');
      go.className = 'btn';
      go.type = 'button';
      go.textContent = cur.assembled ? 'Đã ghép tranh' : 'Ghép bức tranh (' + L.pieces + '/' + L.pieces + ')';
      go.disabled = !!cur.assembled;
      go.onclick = paint;
      box.appendChild(go);
      if (first) award('story', L.id);
    }

    function paint() {
      var L = cur.L;
      cur.assembled = true;
      box.innerHTML = '<div class="lite-head"><button class="btn ghost" id="v1l-back" type="button">← Danh sách</button>' +
        '<h2>' + esc(L.name) + '</h2><p class="muted">BỨC TRANH BÍ ẨN</p></div>' +
        '<div class="card lite-story">' + (L.paintingNote || '') + '</div>' +
        '<div class="card">+ ' + PAINT + ' điểm · Quà đặc biệt: ' + esc(L.reward || 'quà trong shop') + '</div>' +
        '<button class="btn" type="button" id="v1l-take">Nhận quà đặc biệt</button>';
      document.getElementById('v1l-back').onclick = list;
      document.getElementById('v1l-take').onclick = function () {
        this.disabled = true;
        this.textContent = 'Đã nhận ✓';
        award('painting', L.id);
      };
    }

    list();
    return {
      start: function () {},
      stop: function () {},
      back: function () { onBack(); }
    };
  };
})();
