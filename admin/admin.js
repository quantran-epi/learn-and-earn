// Trang quản trị: không framework, không build. Dữ liệu lấy từ /admin/api/*.
// CSRF: mọi POST gửi kèm header X-Admin-Token (server trả token sau khi đăng nhập).
(function () {
  'use strict';
  var csrf = '';
  var state = null;
  var filter = '';
  var editing = null;
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };

  var noteTimer = 0;
  function note(text, bad) {
    var el = $('note');
    el.textContent = text || '';
    el.className = 'msg' + (bad ? ' bad' : '');
    clearTimeout(noteTimer);
    if (text) noteTimer = setTimeout(function () { el.textContent = ''; }, 4000);
  }

  function api(path, body) {
    var opt = { method: body ? 'POST' : 'GET', credentials: 'same-origin', headers: {} };
    if (body) {
      opt.headers['Content-Type'] = 'application/json';
      opt.headers['X-Admin-Token'] = csrf;
      opt.body = JSON.stringify(body);
    }
    return fetch('/admin/api/' + path, opt).then(function (r) {
      return r.json().catch(function () { return { ok: false, error: 'Lỗi máy chủ' }; }).then(function (j) {
        return { status: r.status, body: j };
      });
    }, function () { return { status: 0, body: { ok: false, error: 'Mất kết nối' } }; });
  }

  // Safari cũ không có showModal/close trên <dialog>: lùi về thuộc tính open.
  function openDlg(d) { if (d.showModal) d.showModal(); else d.setAttribute('open', ''); }
  function closeDlg(d) { if (d.close) d.close(); else d.removeAttribute('open'); }

  function show(logged) {
    $('login').hidden = logged;
    $('panel').hidden = !logged;
    $('btn-out').hidden = !logged;
  }

  function fmtTime(ts) {
    if (!ts) return '—';
    return new Date(ts).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });
  }

  // ---------- Đăng nhập ----------
  $('btn-otp').onclick = function () {
    var b = this;
    b.disabled = true;
    $('msg').className = 'msg';
    $('msg').textContent = 'Đang gửi mã…';
    api('otp', {}).then(function (r) {
      b.disabled = false;
      if (r.body.ok) { $('msg').textContent = 'Đã gửi mã vào Telegram. Mã hết hạn sau 5 phút.'; $('code').focus(); }
      else {
        $('msg').className = 'msg bad';
        $('msg').textContent = 'Chưa gửi được. Thử lại sau ít phút.';
        b.disabled = true;
        setTimeout(function () { b.disabled = false; }, 60000);
      }
    });
  };

  $('f-login').onsubmit = function (e) {
    e.preventDefault();
    var code = $('code').value.replace(/\D/g, '');
    var b = this.querySelector('button[type=submit]');
    b.disabled = true;
    $('msg').className = 'msg';
    $('msg').textContent = '';
    api('login', { code: code }).then(function (r) {
      b.disabled = false;
      if (r.body.ok) { csrf = r.body.csrf; $('code').value = ''; enter(); }
      else { $('msg').className = 'msg bad'; $('msg').textContent = 'Sai mã'; }
    });
  };

  $('btn-out').onclick = function () {
    api('logout', {}).then(function () { csrf = ''; state = null; show(false); }, function () { csrf = ''; state = null; show(false); });
  };

  // ---------- Quà: danh sách gọn, bấm mở chi tiết ----------
  function visibleRewards() {
    var q = filter.trim().toLowerCase();
    if (!q) return state.rewards;
    return state.rewards.filter(function (r) {
      return r.name.toLowerCase().indexOf(q) >= 0 || String(r.cost).indexOf(q) >= 0 || r.id.indexOf(q) >= 0;
    });
  }

  function renderRewards() {
    var list = $('rw-list');
    var promo = state.promo;
    var items = visibleRewards();
    $('rw-sum').textContent = items.length === state.rewards.length
      ? state.rewards.length + ' món'
      : items.length + '/' + state.rewards.length + ' món khớp';
    var html = items.map(function (r) {
      var live = promo && (!promo.ids.length || promo.ids.indexOf(r.id) >= 0);
      var sub = r.minDays ? 'khoá ' + r.minDays + ' ngày' : '';
      if (r.tierOnly) sub += (sub ? ' · ' : '') + 'quà cao cấp';
      return '<li><button class="item' + (live ? ' live' : '') + '" data-id="' + esc(r.id) + '">'
        + '<span class="item-ico">' + esc(r.icon) + '</span>'
        + '<span class="item-main"><span class="item-name">' + esc(r.name) + '</span>'
        + (sub ? '<span class="item-sub">' + esc(sub) + '</span>' : '') + '</span>'
        + '<span class="item-cost">' + r.cost + '✦</span></button></li>';
    });
    list.innerHTML = html.join('') || '<li><p class="muted">Không có món nào khớp.</p></li>';
  }

  $('rw-list').onclick = function (e) {
    var btn = e.target.closest('button[data-id]');
    if (!btn) return;
    var r = state.rewards.find(function (x) { return x.id === btn.getAttribute('data-id'); });
    if (r) openReward(r);
  };

  $('rw-search').oninput = function () {
    filter = this.value;
    renderRewards();
  };

  function openReward(r) {
    editing = r;
    $('d-title').textContent = r.name;
    $('d-meta').textContent = r.id + (r.minDays ? ' · khoá ' + r.minDays + ' ngày' : '') + (r.tierOnly ? ' · quà cao cấp' : '');
    $('d-icon').value = r.icon;
    $('d-name').value = r.name;
    $('d-cost').value = r.cost;
    $('d-msg').className = 'msg';
    $('d-msg').textContent = '';
    openDlg($('d-reward'));
  }

  $('d-save').onclick = function () {
    if (!editing) return;
    var r = editing;
    var jobs = [];
    if ($('d-icon').value !== r.icon) jobs.push(['icon', $('d-icon').value]);
    if ($('d-name').value !== r.name) jobs.push(['name', $('d-name').value]);
    if (Number($('d-cost').value) !== r.cost) jobs.push(['cost', $('d-cost').value]);
    if (!jobs.length) { closeDlg($('d-reward')); return; }
    this.disabled = true;
    var self = this;
    var fail = null;
    var chain = Promise.resolve();
    jobs.forEach(function (job) {
      chain = chain.then(function () {
        if (fail) return;
        return api('reward', { id: r.id, field: job[0], value: job[1] }).then(function (res) {
          if (!res.body.ok) fail = res.body.error || 'Chưa lưu được';
        });
      });
    });
    chain.then(function () {
      self.disabled = false;
      if (fail) { $('d-msg').className = 'msg bad'; $('d-msg').textContent = fail; return; }
      closeDlg($('d-reward'));
      note('Đã lưu');
      load();
    });
  };

  $('d-del').onclick = function () {
    if (!editing) return;
    var r = editing;
    $('c-body').innerHTML = 'Xoá hẳn <b>' + esc(r.icon + ' ' + r.name) + '</b> khỏi cửa hàng?'
      + (r.tierOnly ? '<br><small>Đây là quà cao cấp / hộp đặc biệt.</small>' : '');
    openDlg($('d-confirm'));
  };

  $('c-no').onclick = function () { closeDlg($('d-confirm')); };

  $('c-yes').onclick = function () {
    if (!editing) return;
    var r = editing;
    this.disabled = true;
    var self = this;
    api('delete', { id: r.id }).then(function (res) {
      self.disabled = false;
      closeDlg($('d-confirm'));
      if (!res.body.ok) {
        $('d-msg').className = 'msg bad';
        $('d-msg').textContent = res.body.error || 'Chưa xoá được';
        return;
      }
      closeDlg($('d-reward'));
      note('Đã xoá ' + r.name);
      load();
    });
  };

  // ---------- Khuyến mãi ----------
  function renderPromo() {
    var p = state.promo;
    $('promo-now').textContent = p
      ? 'Đang giảm ' + p.percent + '% ' + (p.ids.length ? p.ids.length + ' món' : 'toàn bộ quà') + ' · hết hạn ' + fmtTime(p.endsAt)
      : 'Không có khuyến mãi nào đang chạy.';

    var box = $('p-pick');
    box.innerHTML = state.rewards.map(function (r) {
      var on = p && (!p.ids.length || p.ids.indexOf(r.id) >= 0);
      return '<label class="row"><input type="checkbox" value="' + esc(r.id) + '"' + (on ? ' checked' : '') + '> '
        + esc(r.icon + ' ' + r.name + ' · ' + r.cost + '✦') + '</label>';
    }).join('');
    box.hidden = document.querySelector('input[name=scope]:checked').value !== 'pick';
  }

  Array.prototype.forEach.call(document.querySelectorAll('input[name=scope]'), function (radio) {
    radio.onchange = function () { $('p-pick').hidden = this.value !== 'pick'; };
  });

  $('f-promo').onsubmit = function (e) {
    e.preventDefault();
    var scope = document.querySelector('input[name=scope]:checked').value;
    var ids = scope === 'pick'
      ? Array.prototype.map.call($('p-pick').querySelectorAll('input:checked'), function (cb) { return cb.value; })
      : [];
    if (scope === 'pick' && !ids.length) return note('Chọn ít nhất một món, hoặc chọn "Toàn bộ quà".', true);
    var btn = this.querySelector('button[type=submit]');
    btn.disabled = true;
    api('promo', { percent: Number($('p-percent').value), hours: Number($('p-hours').value), ids: ids }).then(function (res) {
      btn.disabled = false;
      if (!res.body.ok) return note(res.body.error || 'Chưa bật được', true);
      note('Đã bật khuyến mãi');
      load();
    });
  };

  $('p-stop').onclick = function () {
    api('promo', { stop: true }).then(function () { note('Đã tắt khuyến mãi'); load(); });
  };

  // ---------- Users ----------
  function renderUsers() {
    $('u-sum').textContent = state.users.length + ' user';
    $('u-list').innerHTML = state.users.map(function (u) {
      var last = u.lastOrder
        ? 'Đơn gần nhất: ' + esc(u.lastOrder.name || 'Quà') + ' · ' + u.lastOrder.cost + '✦ · ' + fmtTime(u.lastOrder.at) + (u.lastOrder.fulfilled ? ' · đã gửi' : ' · chờ gửi')
        : 'Chưa đổi quà';
      return '<li class="item item-static"><span class="item-main">'
        + '<span class="item-name">' + esc(u.id) + '</span>'
        + '<span class="item-sub">' + u.xp + '✦ · ' + u.streak + ' ngày streak · ' + u.activeDays + ' ngày active</span>'
        + '<span class="item-sub">' + last + '</span></span></li>';
    }).join('');
  }

  // ---------- Backup ----------
  var EVERY_LABEL = { 15: '15 phút', 30: '30 phút', 60: '1 giờ', 180: '3 giờ', 360: '6 giờ', 720: '12 giờ', 1440: '1 ngày' };
  function renderBackup() {
    var b = state.backup || {};
    var sel = $('b-every');
    sel.innerHTML = (b.every || []).map(function (m) {
      return '<option value="' + m + '"' + (m === b.everyMin ? ' selected' : '') + '>' + (EVERY_LABEL[m] || m + ' phút') + '</option>';
    }).join('');
    var last = b.last;
    $('b-last').textContent = !last
      ? 'Chưa có lần backup nào.'
      : (last.ok ? 'Lần gần nhất: ' + fmtTime(last.at) + ' · ' + Math.round((last.size || 0) / 1024) + 'KB' : 'Lần gần nhất lỗi: ' + (last.error || 'không rõ') + ' · ' + fmtTime(last.at));
  }

  $('b-every').onchange = function () {
    var v = Number(this.value);
    api('backup', { everyMin: v }).then(function (res) {
      if (!res.body.ok) return note(res.body.error || 'Chưa đổi được', true);
      note('Đã đổi tần suất backup');
      load();
    });
  };

  $('b-now').onclick = function () {
    var b = this;
    b.disabled = true;
    note('Đang gửi backup…');
    api('backup', { now: true }).then(function (res) {
      b.disabled = false;
      if (!res.body.ok) return note(res.body.error || 'Backup lỗi', true);
      note('Đã gửi backup');
      load();
    });
  };

  // ---------- Tab ----------
  Array.prototype.forEach.call(document.querySelectorAll('.tabs button'), function (b) {
    b.onclick = function () {
      Array.prototype.forEach.call(document.querySelectorAll('.tabs button'), function (x) { x.className = x === b ? 'on' : ''; });
      ['rewards', 'promo', 'users', 'backup'].forEach(function (t) { $('tab-' + t).hidden = t !== b.dataset.tab; });
    };
  });

  function load() {
    return api('state').then(function (r) {
      if (!r.body.ok) return show(false);
      state = r.body;
      renderRewards();
      renderPromo();
      renderUsers();
      renderBackup();
    });
  }

  function enter() {
    show(true);
    load();
  }

  // Đổ bóng dưới topbar khi đã cuộn, để tách khỏi danh sách trôi bên dưới.
  var onScroll = function () { document.body.classList.toggle('page-scrolled', window.scrollY > 8); };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  show(false);
  api('me').then(function (r) {
    if (r.body.ok) { csrf = r.body.csrf; enter(); }
  });
})();
