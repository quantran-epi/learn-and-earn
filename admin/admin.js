// Trang quản trị: không framework, không build. Toàn bộ dữ liệu lấy từ /admin/api/*.
// CSRF: mọi POST gửi kèm header X-Admin-Token (server trả token sau khi đăng nhập).
(function () {
  'use strict';
  var csrf = '';
  var state = null;
  var $ = function (id) { return document.getElementById(id); };
  var msgTimer = 0;

  function note(text, bad) {
    var el = $('note');
    el.textContent = text || '';
    el.className = 'msg' + (bad ? ' bad' : '');
    clearTimeout(msgTimer);
    if (text) msgTimer = setTimeout(function () { el.textContent = ''; }, 4000);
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
    });
  }

  function show(logged) {
    $('login').hidden = logged;
    $('panel').hidden = !logged;
  }

  function fmtTime(ts) {
    if (!ts) return '—';
    return new Date(ts).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });
  }

  // ---------- Đăng nhập ----------
  $('btn-otp').onclick = function () {
    var b = this;
    b.disabled = true;
    $('msg').textContent = 'Đang gửi mã…';
    api('otp', {}).then(function (r) {
      b.disabled = false;
      if (r.body.ok) $('msg').textContent = 'Đã gửi mã vào Telegram. Mã hết hạn sau 5 phút.';
      else { $('msg').textContent = 'Chưa gửi được. Thử lại sau ít phút.'; b.disabled = true; setTimeout(function () { b.disabled = false; }, 60000); }
    });
  };

  $('f-login').onsubmit = function (e) {
    e.preventDefault();
    var code = $('code').value.replace(/\D/g, '');
    var b = this.querySelector('button');
    b.disabled = true;
    $('msg').textContent = '';
    api('login', { code: code }).then(function (r) {
      b.disabled = false;
      if (r.body.ok) { csrf = r.body.csrf; $('code').value = ''; enter(); }
      else $('msg').textContent = 'Sai mã';
    });
  };

  $('btn-out').onclick = function () {
    api('logout', {}).finally(function () { csrf = ''; state = null; show(false); });
  };

  // ---------- Quà ----------
  function renderRewards() {
    var list = $('rw-list');
    list.innerHTML = '';
    var promo = state.promo;
    $('rw-sum').textContent = state.rewards.length + ' món · tỉ lệ ' + state.rate + '✦' + (promo ? ' · đang giảm ' + promo.percent + '%' : '');
    state.rewards.forEach(function (r) {
      var li = document.createElement('li');
      var live = promo && (!promo.ids.length || promo.ids.indexOf(r.id) >= 0);
      li.className = 'item' + (live ? ' live' : '');

      var head = document.createElement('div');
      head.className = 'item-head';
      head.textContent = r.icon + ' ' + r.name;
      var meta = document.createElement('small');
      meta.textContent = r.id + (r.minDays ? ' · khoá ' + r.minDays + ' ngày' : '') + (r.tierOnly ? ' · quà cao cấp' : '');
      head.appendChild(meta);

      var field = document.createElement('div');
      field.className = 'item-edit';
      var cost = document.createElement('input');
      cost.type = 'number'; cost.min = '1'; cost.max = '50000'; cost.step = '50';
      cost.value = r.cost; cost.setAttribute('aria-label', 'Giá của ' + r.name);
      var saveBtn = document.createElement('button');
      saveBtn.textContent = 'Lưu giá';
      saveBtn.className = 'primary sm';
      saveBtn.onclick = function () { saveField(r, 'cost', cost.value, saveBtn); };

      var icon = document.createElement('input');
      icon.value = r.icon; icon.maxLength = 4; icon.className = 'icon';
      icon.setAttribute('aria-label', 'Icon của ' + r.name);
      var iconBtn = document.createElement('button');
      iconBtn.textContent = 'Lưu icon';
      iconBtn.className = 'ghost sm';
      iconBtn.onclick = function () { saveField(r, 'icon', icon.value, iconBtn); };

      var name = document.createElement('input');
      name.value = r.name; name.maxLength = 40; name.className = 'grow';
      name.setAttribute('aria-label', 'Tên của ' + r.name);
      var nameBtn = document.createElement('button');
      nameBtn.textContent = 'Lưu tên';
      nameBtn.className = 'ghost sm';
      nameBtn.onclick = function () { saveField(r, 'name', name.value, nameBtn); };

      field.appendChild(cost); field.appendChild(saveBtn);
      field.appendChild(icon); field.appendChild(iconBtn);
      field.appendChild(name); field.appendChild(nameBtn);

      li.appendChild(head); li.appendChild(field);
      list.appendChild(li);
    });
  }

  function saveField(r, fieldName, value, btn) {
    btn.disabled = true;
    api('reward', { id: r.id, field: fieldName, value: value }).then(function (res) {
      btn.disabled = false;
      if (!res.body.ok) return note(res.body.error || 'Chưa lưu được', true);
      note('Đã lưu ' + (res.body.reward.icon + ' ' + res.body.reward.name) + ' — ' + res.body.reward.cost + '✦');
      load();
    });
  }

  // ---------- Khuyến mãi ----------
  function renderPromo() {
    var p = state.promo;
    $('promo-now').textContent = p
      ? 'Đang giảm ' + p.percent + '% ' + (p.ids.length ? p.ids.length + ' món' : 'toàn bộ quà') + ' · hết hạn ' + fmtTime(p.endsAt)
      : 'Không có khuyến mãi nào đang chạy.';

    var box = $('p-pick');
    box.innerHTML = '';
    state.rewards.forEach(function (r) {
      var lb = document.createElement('label');
      lb.className = 'row';
      var cb = document.createElement('input');
      cb.type = 'checkbox'; cb.value = r.id;
      if (p && (!p.ids.length || p.ids.indexOf(r.id) >= 0)) cb.checked = true;
      lb.appendChild(cb);
      lb.appendChild(document.createTextNode(' ' + r.icon + ' ' + r.name + ' · ' + r.cost + '✦'));
      box.appendChild(lb);
    });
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
    var body = { percent: Number($('p-percent').value), hours: Number($('p-hours').value), ids: ids };
    this.querySelector('.primary').disabled = true;
    var form = this;
    api('promo', body).then(function (res) {
      form.querySelector('.primary').disabled = false;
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
    var list = $('u-list');
    list.innerHTML = '';
    $('u-sum').textContent = state.users.length + ' user';
    state.users.forEach(function (u) {
      var li = document.createElement('li');
      li.className = 'item';
      var head = document.createElement('div');
      head.className = 'item-head';
      head.textContent = u.id;
      var meta = document.createElement('small');
      meta.textContent = u.xp + '✦ · ' + u.streak + ' ngày streak · ' + u.activeDays + ' ngày active';
      var last = document.createElement('small');
      last.className = 'last';
      last.textContent = u.lastOrder
        ? 'Đơn gần nhất: ' + (u.lastOrder.name || 'Quà') + ' · ' + u.lastOrder.cost + '✦ · ' + fmtTime(u.lastOrder.at) + (u.lastOrder.fulfilled ? ' · đã gửi' : ' · chờ gửi')
        : 'Chưa đổi quà';
      head.appendChild(meta);
      li.appendChild(head);
      li.appendChild(last);
      list.appendChild(li);
    });
  }

  // ---------- Tab ----------
  Array.prototype.forEach.call(document.querySelectorAll('.tabs button'), function (b) {
    b.onclick = function () {
      Array.prototype.forEach.call(document.querySelectorAll('.tabs button'), function (x) { x.className = x === b ? 'on' : ''; });
      ['rewards', 'promo', 'users'].forEach(function (t) { $('tab-' + t).hidden = t !== b.dataset.tab; });
    };
  });

  function render() {
    renderRewards();
    renderPromo();
    renderUsers();
  }

  function load() {
    return api('state').then(function (r) {
      if (!r.body.ok) return show(false);
      state = r.body;
      render();
    });
  }

  function enter() {
    show(true);
    load();
  }

  // Vào trang: đã có session hợp lệ thì vào thẳng, chưa thì hiện form đăng nhập.
  document.addEventListener('DOMContentLoaded', function () {
    api('me').then(function (r) {
      if (r.body.ok) { csrf = r.body.csrf; enter(); }
    });
  });
})();
