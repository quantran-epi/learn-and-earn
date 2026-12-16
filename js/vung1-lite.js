/* Vùng 1 — bản 2D cho máy không chạy được WebGL (WebView cũ, tắt WebGL, chặn CDN).
   Script thường, ES5: máy cũ nạp được, bundle legacy không dính tới file này.
   Dùng chung dữ liệu js/vung-data.js (mọi vùng), dùng server action 'region' như bản 3D. */
(function () {
  'use strict';

  var STORY = 30, PAINT = 20;

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }

  window.mountVung1Lite = function (root, hooks) {
    hooks = hooks || {};
    var award = typeof hooks.award === 'function' ? hooks.award : function () { return { then: function () {} }; };
    var onBack = typeof hooks.back === 'function' ? hooks.back : function () {};
    var askAI = typeof hooks.askAI === 'function' ? hooks.askAI : null;
    // Vùng do hooks.region chọn; VUNG1_DATA là bản cũ (vùng 1) để không vỡ máy đã cache.
    var regionId = hooks.region || 'v1';
    var region = (window.VUNG_REGIONS && window.VUNG_REGIONS[regionId]) || null;
    var data = region ? region.landmarks : (window.VUNG1_DATA || []);
    var regionName = (region && region.name) || 'Đất Việt Huyền Ký';
    var POOL = window.VUNG1_POOL || {};
    var pickIds = window.VUNG1_PICK || function (ids, n) { return ids.slice(0, n); };
    var PASS = 0.7;   // cùng ngưỡng với server + bản 3D
    var saved = hooks.regions || {};
    var cur = null;      // { L, s } — s giữ cả bộ câu của lượt: {i, qs, ans, tries}
    var box = document.createElement('div');
    box.className = 'v1-lite';
    root.appendChild(box);

    // Bộ câu theo seed userId|địa danh|số lần thử — khớp scripts/vung1-pool.mjs.
    function setFor(L, tries) {
      var pool = POOL[L.id];
      if (!pool) return L.qs;
      return pickIds(pool.qs, pool.pieces, (hooks.uid || 'anon') + '|' + L.id + '|' + tries);
    }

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
        '<h2>' + esc(regionName) + '</h2><p class="muted">Máy này chạy bản nhẹ: bản đồ 3D cần trình duyệt mới hơn.</p></div>' +
        '<p class="muted">Đã ghép ' + doneCount() + '/' + data.length + ' bức tranh · phần thưởng cuối vùng là bí mật</p>';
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
      var tries = Number((hooks.tries || {})[id]) || 0;
      cur = { L: L, s: { i: 0, qs: [], ans: {}, tries: tries, story: s.story, assembled: s.assembled } };
      if (s.story || s.assembled) { story(); return; }
      confirmStart();
    }

    // Hỏi trước khi vào: không bắt user vào rồi mới biết phải chơi.
    function confirmStart() {
      var L = cur.L;
      box.innerHTML = '<div class="lite-head"><button class="btn ghost" id="v1l-back" type="button">← Danh sách</button>' +
        '<h2>' + esc(L.name) + '</h2></div>' +
        '<div class="card"><p>Bạn có muốn thử thách địa danh này không? Cần đúng <b>' +
        Math.ceil(L.pieces * PASS) + '/' + L.pieces + '</b> câu để mở bí mật.</p></div>' +
        '<button class="btn" type="button" id="v1l-yes">Thử thách</button>' +
        '<button class="btn ghost" type="button" id="v1l-no">Để sau</button>';
      document.getElementById('v1l-back').onclick = list;
      document.getElementById('v1l-yes').onclick = startRound;
      document.getElementById('v1l-no').onclick = list;
    }

    // Lượt chơi mới: rút bộ câu theo số lần đã trượt, xoá đáp án cũ.
    function startRound() {
      cur.s.qs = setFor(cur.L, cur.s.tries);
      cur.s.ans = {};
      cur.s.trace = { startedAt: Date.now(), shown: {}, answered: {} };
      cur.s.i = 0;
      quest();
    }

    function quest() {
      var L = cur.L, q = cur.s.qs[cur.s.i], n = cur.s.qs.length;
      if (cur.s.trace && cur.s.trace.shown[q.id] == null) cur.s.trace.shown[q.id] = Date.now();
      var html = '<div class="lite-head"><button class="btn ghost" id="v1l-back" type="button">← Danh sách</button>' +
        '<h2>' + esc(L.name) + '</h2><p class="muted">' + esc(L.subIcon) + ' ' + esc(L.subLabel) + ' · câu ' + (cur.s.i + 1) + '/' + n +
        ' · cần đúng ' + Math.ceil(n * PASS) + '</p></div>' +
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
      var fb = document.createElement('div');
      fb.className = 'lite-fb';
      wrap.appendChild(fb);
      box._fb = fb;
    }

    // Chốt đáp án: hiện đúng/sai + đáp án + giải thích + Hỏi AI, rồi mới sang câu sau.
    function answer(k, btn) {
      var q = cur.s.qs[cur.s.i];
      if (cur.s.ans[q.id] !== undefined) return;
      cur.s.ans[q.id] = k;
      if (cur.s.trace) { if (cur.s.trace.shown[q.id] == null) cur.s.trace.shown[q.id] = Date.now(); if (cur.s.trace.answered[q.id] == null) cur.s.trace.answered[q.id] = Date.now(); }
      var ok = k === q.i;
      var btns = box.querySelectorAll('.lite-opt');
      for (var i = 0; i < btns.length; i++) btns[i].disabled = true;
      btn.className = 'btn ghost lite-opt ' + (ok ? 'is-good' : 'is-bad');
      if (!ok && btns[q.i]) btns[q.i].className = 'btn ghost lite-opt is-good';
      box._fb.innerHTML = '<p class="lite-verdict' + (ok ? '' : ' no') + '">' + (ok ? '✓ Đúng rồi!' : '✗ Chưa đúng') + '</p>' +
        '<p>Đáp án: <b>' + esc(q.a[q.i]) + '</b> — ' + esc(q.why) + '</p>';
      var last = cur.s.i >= cur.s.qs.length - 1;
      if (askAI) {
        var ai = document.createElement('button');
        ai.className = 'btn ghost';
        ai.type = 'button';
        ai.textContent = '🤖 Hỏi AI';
        ai.onclick = function () { askAI({ q: q.q, options: q.a, answer: q.i, why: q.why, subject: cur.L.sub }); };
        box._fb.appendChild(ai);
      }
      var next = document.createElement('button');
      next.className = 'btn';
      next.type = 'button';
      next.textContent = last ? 'Xem kết quả →' : 'Câu tiếp →';
      next.onclick = function () { cur.s.i++; if (cur.s.i >= cur.s.qs.length) finish(); else quest(); };
      box._fb.appendChild(next);
    }

    // Hết bộ: server chấm cả lượt; đạt → mở truyện, trượt → báo và cho chơi lại bộ mới.
    function finish() {
      var L = cur.L, s = cur.s;
      var times = {}, tr = s.trace;
      if (tr) for (var tq in tr.answered) if (Object.prototype.hasOwnProperty.call(tr.answered, tq)) times[tq] = { shownAt: tr.shown[tq] || null, answeredAt: tr.answered[tq] };
      award('story', L.id, s.ans, { times: times, startedAt: tr && tr.startedAt, source: 'api:vung-lite' }).then(function (out) {
        out = out || {};
        var total = Number(out.total) || s.qs.length, correct = Number(out.correct) || 0;
        if (out.passed || Number(out.gained) > 0) { s.story = true; story(); return; }
        // Server đã tăng lượt; client cũ từng tự tăng thêm nên chấp nhận cả 2 phía.
        s.tries = out.tries === undefined ? s.tries + 1 : Number(out.tries) || 0;
        box.innerHTML = '<div class="lite-head"><button class="btn ghost" id="v1l-back" type="button">← Danh sách</button>' +
          '<h2>' + esc(L.name) + '</h2></div>' +
          '<div class="card lite-story"><p>Bạn đúng <b>' + correct + '/' + total + '</b> câu, cần <b>' + Math.ceil(total * PASS) +
          '</b> mới mở được bí mật. Lần sau bộ câu sẽ khác — cố lên nhé!</p></div>' +
          '<button class="btn" type="button" id="v1l-again">Chơi lại</button>';
        document.getElementById('v1l-back').onclick = list;
        document.getElementById('v1l-again').onclick = startRound;
      }, function (err) {
        if (box._fb) box._fb.innerHTML = '<p>Không lưu được kết quả: ' + esc((err && err.message) || 'lỗi mạng') + '</p>';
      });
    }

    function story() {
      var L = cur.L;
      cur.s.story = true;
      var html = '<div class="lite-head"><button class="btn ghost" id="v1l-back" type="button">← Danh sách</button>' +
        '<h2>' + esc(L.name) + '</h2></div>' +
        '<div class="card lite-story">' + L.secret +
        (L.src ? '<div class="muted lite-src">Nguồn: ' + esc(L.src) + '</div>' : '') + '</div>' +
        '<div class="card">' + (cur.s.assembled ? 'Quà đã nhận.' : L.treasure.txt) + '</div>';
      box.innerHTML = html;
      document.getElementById('v1l-back').onclick = list;
      var go = document.createElement('button');
      go.className = 'btn';
      go.type = 'button';
      go.textContent = cur.s.assembled ? 'Đã ghép tranh' : 'Ghép bức tranh (' + L.pieces + '/' + L.pieces + ')';
      go.disabled = !!cur.s.assembled;
      go.onclick = paint;
      box.appendChild(go);
    }

    function paint() {
      var L = cur.L;
      cur.s.assembled = true;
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
