// Trang quản trị: không framework, không build. Dữ liệu lấy từ /admin/api/*.
// CSRF: mọi POST gửi kèm header X-Admin-Token (server trả token sau khi đăng nhập).
(function () {
  'use strict';
  var csrf = '';
  var state = null;
  var filter = '';
  var editing = null;
  var presence = null;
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
      if (r.minStreak > 0) sub += (sub ? ' · ' : '') + 'streak ' + r.minStreak + ' ngày';
      if (r.limit != null) sub += (sub ? ' · ' : '') + 'tối đa ' + r.limit + '/người';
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

  // ---------- Hàng chờ quà (backlog): quà mới chưa live ----------
  var blEditing = null;
  var blDelArmed = false;
  var blTimer = 0;
  function renderBacklog() {
    var bl = state.backlog || [];
    $('bl-count').textContent = bl.length ? 'Hàng chờ quà · ' + bl.length + ' món' : 'Hàng chờ quà · trống';
    var badge = $('bl-badge');
    badge.textContent = bl.length ? String(bl.length) : '';
    badge.hidden = !bl.length;
    $('bl-push-all').hidden = !bl.length;
    $('bl-list').innerHTML = bl.map(function (r) {
      var sub = 'thêm ' + fmtTime(r.addedAt);
      if (r.minDays) sub += ' · khoá ' + r.minDays + ' ngày';
      if (r.tierOnly) sub += ' · quà cao cấp';
      if (r.minStreakOverride) sub += ' · streak ' + r.minStreak + ' ngày';
      return '<li class="bl-row">'
        + '<button class="item item-static" data-edit="' + esc(r.id) + '">'
        + '<span class="item-ico">' + esc(r.icon) + '</span>'
        + '<span class="item-main"><span class="item-name">' + esc(r.name) + '</span>'
        + '<span class="item-sub">' + esc(sub) + '</span></span>'
        + '<span class="item-cost">' + r.cost + '✦</span></button>'
        + '<button class="btn btn-sm" type="button" data-push="' + esc(r.id) + '">Push</button></li>';
    }).join('') || '<li><p class="muted sm">Hàng chờ trống.</p></li>';
  }

  $('bl-list').onclick = function (e) {
    var push = e.target.closest('[data-push]');
    if (push) {
      var id = push.getAttribute('data-push');
      push.disabled = true;
      api('backlog-push', { id: id }).then(function (res) {
        push.disabled = false;
        if (!res.body.ok) { note(res.body.error || 'Chưa push được', true); return; }
        note('Đã push ' + res.body.pushed.length + ' quà — đã báo "quà mới" cho user hiện hữu');
        load();
      });
      return;
    }
    var ed = e.target.closest('[data-edit]');
    if (!ed) return;
    var r = (state.backlog || []).find(function (x) { return x.id === ed.getAttribute('data-edit'); });
    if (r) openBacklog(r);
  };

  $('bl-push-all').onclick = function () {
    var n = (state.backlog || []).length;
    if (!n) return;
    var btn = this;
    btn.disabled = true;
    api('backlog-push', { all: true }).then(function (res) {
      btn.disabled = false;
      if (!res.body.ok) { note(res.body.error || 'Chưa push được', true); return; }
      note('Đã push ' + res.body.pushed.length + ' quà — đã báo "quà mới" cho user hiện hữu');
      load();
    });
  };

  function openBacklog(r) {
    blEditing = r;
    blDelArmed = false;
    $('bl-title').textContent = r.name;
    $('bl-icon').value = r.icon;
    $('bl-name').value = r.name;
    $('bl-cost').value = r.cost;
    $('bl-msg').className = 'msg';
    $('bl-msg').textContent = '';
    $('bl-del').textContent = 'Xoá khỏi hàng chờ';
    openDlg($('d-bl'));
  }

  $('bl-save').onclick = function () {
    if (!blEditing) return;
    var r = blEditing;
    var jobs = [];
    if ($('bl-icon').value !== r.icon) jobs.push(['icon', $('bl-icon').value]);
    if ($('bl-name').value !== r.name) jobs.push(['name', $('bl-name').value]);
    if (Number($('bl-cost').value) !== r.cost) jobs.push(['cost', $('bl-cost').value]);
    if (!jobs.length) { closeDlg($('d-bl')); return; }
    var btn = this;
    btn.disabled = true;
    var fail = null;
    var chain = Promise.resolve();
    jobs.forEach(function (job) {
      chain = chain.then(function () {
        if (fail) return;
        return api('backlog-edit', { id: r.id, field: job[0], value: job[1] }).then(function (res) {
          if (!res.body.ok) fail = res.body.error || 'Chưa lưu được';
        });
      });
    });
    chain.then(function () {
      btn.disabled = false;
      if (fail) { $('bl-msg').className = 'msg bad'; $('bl-msg').textContent = fail; return; }
      closeDlg($('d-bl'));
      note('Đã lưu');
      load();
    });
  };

  $('bl-del').onclick = function () {
    if (!blEditing) return;
    if (!blDelArmed) { blDelArmed = true; this.textContent = 'Bấm lần nữa để xoá hẳn'; return; }
    var r = blEditing;
    var btn = this;
    btn.disabled = true;
    api('backlog-delete', { id: r.id }).then(function (res) {
      btn.disabled = false;
      if (!res.body.ok) { $('bl-msg').className = 'msg bad'; $('bl-msg').textContent = res.body.error || 'Chưa xoá được'; return; }
      closeDlg($('d-bl'));
      note('Đã xoá ' + r.name + ' khỏi hàng chờ');
      load();
    });
  };

  function openReward(r) {
    editing = r;
    $('d-title').textContent = r.name;
    $('d-meta').textContent = r.id + (r.minDays ? ' · khoá ' + r.minDays + ' ngày' : '') + (r.tierOnly ? ' · quà cao cấp' : '');
    $('d-icon').value = r.icon;
    $('d-name').value = r.name;
    $('d-cost').value = r.cost;
    // Hiện giới hạn ĐANG có hiệu lực (kể cả mặc định theo bậc giá). Ô trống = không giới hạn.
    $('d-stock').value = r.limit == null ? '' : String(r.limit);
    // Streak gate chỉ có hiệu lực với quà từ 5000✦.
    var streakable = Number(r.cost) >= 5000;
    $('d-streak-wrap').hidden = !streakable;
    $('d-streak').value = r.minStreakOverride ? String(r.minStreak) : '';
    $('d-streak').placeholder = streakable ? 'mặc định ' + r.minStreakDefault : '';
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
    // '' = không giới hạn (server xoá khoá) · '0' cũng = không giới hạn · N = N lượt/người.
    var curLimit = r.limit == null ? '' : String(r.limit);
    if ($('d-stock').value !== curLimit) jobs.push(['stock', $('d-stock').value === '' ? '0' : $('d-stock').value]);
    if (Number(r.cost) >= 5000) {
      var curStreak = r.minStreakOverride ? String(r.minStreak) : '';
      var nextStreak = $('d-streak').value.trim();
      if (nextStreak !== curStreak) jobs.push(['minStreak', nextStreak === '' ? 'default' : nextStreak]);
    }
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

  // ---------- Chương trình khuyến mãi ----------
  function promoLabel(p) {
    return p.scope === 'all' ? 'toàn bộ quà' : (p.rewardNames && p.rewardNames.length ? p.rewardNames.join(', ') + (p.ids.length > 4 ? '…' : '') : p.ids.length + ' món');
  }

  function promoItem(p, withStop) {
    var left = p.state === 'running' ? 'còn ' + promoLeftText(p.endsAt) : 'đã kết thúc ' + fmtTime(p.endsAt);
    return '<li class="item item-static"><span class="item-main">'
      + '<span class="item-name">-' + p.percent + '% · ' + esc(promoLabel(p)) + '</span>'
      + '<span class="item-sub">' + esc(left) + ' · bắt đầu ' + fmtTime(p.startsAt) + '</span>'
      + '<span class="item-sub">' + esc(p.id) + '</span></span>'
      + (withStop ? '<button class="btn btn-ghost btn-sm" data-stop="' + esc(p.id) + '">Tắt</button>' : '')
      + '</li>';
  }

  function promoLeftText(endsAt) {
    var ms = endsAt - Date.now();
    if (ms <= 0) return '00:00';
    var s = Math.floor(ms / 1000), d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    return d ? d + 'd ' + pad(h) + ':' + pad(m) : (h ? h + ':' : '') + pad(m) + ':' + pad(sec);
  }

  function renderPromo() {
    var running = (state.promotions || []).filter(function (p) { return p.state === 'running'; });
    var history = (state.promotions || []).filter(function (p) { return p.state !== 'running'; });
    $('promo-now').textContent = running.length ? running.length + ' chương trình đang chạy' : 'Không có chương trình nào đang chạy.';
    $('p-list').innerHTML = running.map(function (p) { return promoItem(p, true); }).join('')
      || '<li><p class="muted">Chưa có chương trình nào.</p></li>';
    $('p-history').innerHTML = history.map(function (p) { return promoItem(p, false); }).join('')
      || '<li><p class="muted">Chưa có chương trình nào kết thúc.</p></li>';
    $('p-hist-wrap').hidden = !history.length;
    // Đồng hồ đếm ngược: chỉ vẽ lại phần chữ, không dựng lại cả danh sách.
    if (promoTimer) clearTimeout(promoTimer);
    if (running.length) promoTimer = setTimeout(function () { if (state) renderPromo(); }, 1000);
  }
  var promoTimer = 0;

  $('p-list').onclick = function (e) {
    var btn = e.target.closest('[data-stop]');
    if (!btn) return;
    api('promo', { stop: true, promoId: btn.getAttribute('data-stop') }).then(function (res) {
      if (!res.body.ok) return note(res.body.error || 'Chưa tắt được', true);
      note('Đã tắt chương trình');
      load();
    });
  };

  function openNewPromo() {
    $('n-percent').value = '20';
    $('n-hours').value = '24';
    document.querySelector('input[name=nscope][value=all]').checked = true;
    $('n-pick').hidden = true;
    $('n-msg').textContent = '';
    var box = $('n-pick');
    box.innerHTML = state.rewards.map(function (r) {
      return '<label class="row"><input type="checkbox" value="' + esc(r.id) + '"> ' + esc(r.icon + ' ' + r.name + ' · ' + r.cost + '✦') + '</label>';
    }).join('');
    openDlg($('d-promo'));
  }

  $('p-new').onclick = openNewPromo;

  Array.prototype.forEach.call(document.querySelectorAll('input[name=nscope]'), function (radio) {
    radio.onchange = function () { $('n-pick').hidden = this.value !== 'pick'; };
  });

  $('n-save').onclick = function () {
    var scope = document.querySelector('input[name=nscope]:checked').value;
    var ids = scope === 'pick'
      ? Array.prototype.map.call($('n-pick').querySelectorAll('input:checked'), function (cb) { return cb.value; })
      : [];
    if (scope === 'pick' && !ids.length) { $('n-msg').className = 'msg bad'; $('n-msg').textContent = 'Chọn ít nhất một món.'; return; }
    var btn = this;
    btn.disabled = true;
    api('promo', { percent: Number($('n-percent').value), hours: Number($('n-hours').value), ids: ids, scope: scope }).then(function (res) {
      btn.disabled = false;
      if (!res.body.ok) { $('n-msg').className = 'msg bad'; $('n-msg').textContent = res.body.error || 'Chưa tạo được'; return; }
      closeDlg($('d-promo'));
      note('Đã tạo chương trình');
      load();
    });
  };

  // ---------- Users: bấm để tặng điểm ----------
  function renderUsers() {
    $('u-sum').textContent = state.users.length + ' người dùng · bấm một người để tặng/trừ điểm';
    $('u-list').innerHTML = state.users.map(function (u) {
      var last = u.lastOrder
        ? 'Đơn gần nhất: ' + esc(u.lastOrder.name || 'Quà') + ' · ' + u.lastOrder.cost + '✦ · ' + fmtTime(u.lastOrder.at) + (u.lastOrder.fulfilled ? ' · đã gửi' : ' · chờ gửi')
        : 'Chưa đổi quà';
      var ev = (u.events && u.events.length) ? ' · 🎪 ' + u.events.length + ' event' : '';
      var lv = u.level ? ' · ' + u.level.emoji + ' Cấp ' + u.level.lv + ' ' + esc(u.level.name) : '';
      return '<li class="user-row"><button class="item" data-user="' + esc(u.id) + '"><span class="item-main">'
        + '<span class="item-name">' + esc(u.id) + ev + '</span>'
        + '<span class="item-sub">' + u.xp + '✦ · ' + u.streak + ' ngày streak · ' + u.activeDays + ' ngày active' + lv + '</span>'
        + '<span class="item-sub">' + last + '</span></span>'
        + '<span class="item-cost">+' + '✦' + '</span></button></li>';
    }).join('');
  }

  // Gửi thông báo hệ thống tới TẤT CẢ user hiện có (mỗi user 1 lần, server ghi notice + sổ ở config).
  var noticeBusy = false;
  $('nt-open').onclick = function () {
    $('nt-text').value = '';
    $('nt-text').disabled = false;
    $('nt-target').textContent = (state.users || []).length + ' user hiện có (mọi người dùng)';
    $('nt-msg').className = 'msg';
    $('nt-msg').textContent = '';
    $('nt-save').disabled = false;
    $('nt-save').textContent = 'Gửi thông báo';
    openDlg($('d-notice'));
  };
  $('nt-cancel').onclick = function () { closeDlg($('d-notice')); };
  $('nt-save').onclick = function () {
    if (noticeBusy) return;
    var text = ($('nt-text').value || '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim();
    if (!text) { $('nt-msg').className = 'msg bad'; $('nt-msg').textContent = 'Nhập nội dung thông báo trước đã'; return; }
    noticeBusy = true;
    var btn = this;
    btn.disabled = true;
    btn.textContent = 'Đang gửi…';
    api('notice-broadcast', { all: true, text: text }).then(function (res) {
      noticeBusy = false;
      btn.disabled = false;
      btn.textContent = 'Gửi thông báo';
      if (!res.body.ok) { $('nt-msg').className = 'msg bad'; $('nt-msg').textContent = res.body.error || 'Chưa gửi được · thử lại'; return; }
      closeDlg($('d-notice'));
      note('Đã gửi thông báo cho ' + res.body.sent + ' user');
    }, function () {
      noticeBusy = false;
      btn.disabled = false;
      btn.textContent = 'Gửi thông báo';
      $('nt-msg').className = 'msg bad';
      $('nt-msg').textContent = 'Mất kết nối · thử lại';
    });
  };

  // ---------- Event: bảng vùng × user, bật/tắt 1 click ----------
  // Mỗi dòng = 1 vùng. Cột đầu là tên vùng + trạng thái; mỗi ô là 1 user (bấm để bật/tắt).
  // Không còn bước "chọn loại → chọn vùng → tick user → bật": dữ liệu state.events giữ nguyên.
  // ---------- Event: chọn sự kiện -> danh sách user -> Push từng dòng ----------
  // Trạng thái "đang bật" đọc ĐÚNG per-user: /admin/api/state trả mỗi user một mảng
  // `events` (id các loại đang bật, dựng ở scripts/admin-api.mjs:221). Không có cờ chung.
  // Bug cũ: radio đổi loại chỉ gán biến, không vẽ lại danh sách → mọi user hiện trạng thái
  // của loại ĐẦU TIÊN (đúng kiểu bug eventOpen default param bên client).
  var evType = '';
  function evTypes() { return state.eventTypes || []; }
  function evOn(u) { return (u.events || []).indexOf(evType) >= 0; }
  function renderEventType() {
    var types = evTypes();
    if (!types.some(function (t) { return t.id === evType; })) evType = types.length ? types[0].id : '';
    var sel = $('ev-type');
    sel.innerHTML = types.map(function (t) {
      return '<option value="' + esc(t.id) + '"' + (t.id === evType ? ' selected' : '') + '>'
        + esc(t.name) + ' · ' + t.users + ' user</option>';
    }).join('');
    sel.onchange = function () { evType = this.value; renderEvents(); };
    var t = types.find(function (x) { return x.id === evType; });
    $('ev-type-desc').textContent = t ? (t.desc || '') : '';
  }
  // Hộp khung ngày: mở trước mỗi lần push, điền sẵn khung ĐÃ LƯU CỦA USER ĐÓ
  // (khung ngày là riêng từng user — sửa của người này không đè người kia).
  // Rỗng cả hai = không khung = push ngay được.
  var evPushUid = '';
  function openEvWindow(uid) {
    evPushUid = uid;
    var u = (state.users || []).find(function (x) { return x.id === uid; });
    var w = (uid && u && u.windows && u.windows[evType]) || (state.eventWindows || {})[evType] || {};
    $('ev-start').value = w.startAt || '';
    $('ev-end').value = w.endAt || '';
    $('evwin-meta').textContent = evType + (uid ? ' · ' + uid : '');
    $('evwin-msg').className = 'msg';
    $('evwin-msg').textContent = '';
    $('evwin-yes').disabled = false;
    openDlg($('d-evwin'));
  }
  $('evwin-no').onclick = function () { closeDlg($('d-evwin')); };
  $('evwin-yes').onclick = function () {
    var btn = this;
    var startAt = $('ev-start').value || '';
    var endAt = $('ev-end').value || '';
    var msg = $('evwin-msg');
    if (startAt && endAt && endAt < startAt) {
      msg.className = 'msg bad';
      msg.textContent = 'Ngày kết thúc phải sau ngày bắt đầu';
      return;
    }
    btn.disabled = true;
    var btnLabel = btn.textContent;
    btn.textContent = 'Đang lưu…';
    var restore = function () { btn.disabled = false; btn.textContent = btnLabel; };
    api('event-window', { type: evType, userId: evPushUid, startAt: startAt, endAt: endAt }).then(function (res) {
      if (!res.body.ok) {
        restore();
        msg.className = 'msg bad';
        msg.textContent = res.body.error || 'Chưa lưu được';
        return;
      }
      closeDlg($('d-evwin'));
      pushOne(evPushUid, btn);
      restore();
    }, function () { restore(); msg.className = 'msg bad'; msg.textContent = 'Lỗi mạng'; });
  };
  function pushOne(uid, btn) {
    btn.disabled = true;
    var all = $('ev-allflag') && $('ev-allflag').checked;
    api('event', { type: evType, userIds: [uid], push: true, all: all }).then(function (res) {
      btn.disabled = false;
      if (!res.body.ok) return note(res.body.error || 'Chưa push được', true);
      note('Đã push tới ' + uid + ' · app thấy ở lần mở kế tiếp');
      load();
    }, function () { btn.disabled = false; note('Lỗi mạng', true); });
  }
  // Gỡ hẳn loại event khỏi user (khác "tắt vùng": bỏ luôn key events[type]).
  function removeOne(uid, btn) {
    if (!window.confirm('Gỡ sự kiện ' + evType + ' khỏi ' + uid + '?')) return;
    btn.disabled = true;
    api('event-remove', { type: evType, userId: uid }).then(function (res) {
      btn.disabled = false;
      if (!res.body.ok) return note(res.body.error || 'Chưa gỡ được', true);
      note('Đã gỡ ' + evType + ' khỏi ' + uid);
      load();
    }, function () { btn.disabled = false; note('Lỗi mạng', true); });
  }
  // Hạn sự kiện đang áp cho 1 user: khung riêng của user, không có thì khung chung của loại.
  // Trạng thái theo ngày VN (endAt tính cả ngày; hết hạn từ 00:00 hôm sau, giờ VN).
  function evWindowOf(u) {
    var w = (u && u.windows && u.windows[evType]) || (state.eventWindows || {})[evType] || null;
    var startAt = w && /^\d{4}-\d{2}-\d{2}$/.test(w.startAt || '') ? w.startAt : '';
    var endAt = w && /^\d{4}-\d{2}-\d{2}$/.test(w.endAt || '') ? w.endAt : '';
    if (!startAt && !endAt) return null;
    return { startAt: startAt, endAt: endAt, own: !!(u && u.windows && u.windows[evType]) };
  }
  function evWindowText(u) {
    var w = evWindowOf(u);
    if (!w) return 'không giới hạn thời gian';
    var today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
    var range = (w.startAt || '…') + ' → ' + (w.endAt || '…');
    var phase;
    if (w.startAt && today < w.startAt) phase = 'sắp mở';
    else if (w.endAt && today > w.endAt) phase = 'ĐÃ HẾT HẠN';
    else if (w.endAt && today === w.endAt) phase = 'hết hạn HÔM NAY';
    else phase = 'đang trong hạn';
    return phase + ' · ' + range + (w.own ? ' (riêng)' : ' (chung)');
  }
  function renderEvents() {
    renderEventType();
    var us = state.users || [];
    $('ev-users').innerHTML = us.map(function (u) {
      var on = evOn(u);
      var isTest = (u.testTypes || []).indexOf(evType) >= 0;
      return '<li class="item ev-row">'
        + '<span class="item-main"><span class="item-name">' + esc(u.id) + (u.all ? ' 🧪' : '') + '</span>'
        + '<span class="item-sub">' + u.xp + '\u2726 · ' + (on ? 'đang bật' : 'chưa bật') + ' · hạn: ' + esc(evWindowText(u)) + '</span></span>'
        + (on
          ? '<label class="ev-test-lb"><input type="checkbox" data-ev-test="' + esc(u.id) + '"' + (isTest ? ' checked' : '') + '> Chế độ test loại này</label>'
            + '<button class="btn-sm btn-ghost danger" type="button" data-ev-rm="' + esc(u.id) + '">Gỡ</button>'
          : '<button class="btn-sm" type="button" data-ev-push="' + esc(u.id) + '">Push</button>')
        + '</li>';
    }).join('') || '<li class="muted sm">Chưa có user.</li>';
    $('ev-users').querySelectorAll('[data-ev-push]').forEach(function (b) {
      b.onclick = function () { openEvWindow(b.getAttribute('data-ev-push')); };
    });
    $('ev-users').querySelectorAll('[data-ev-rm]').forEach(function (b) {
      b.onclick = function () { removeOne(b.getAttribute('data-ev-rm'), b); };
    });
    $('ev-users').querySelectorAll('[data-ev-test]').forEach(function (cb) {
      cb.onchange = function () { testOne(cb.getAttribute('data-ev-test'), cb); };
    });
  }
  // Bật/tắt cờ test của loại đang chọn cho 1 user. Chỉ đổi cờ, không đụng vùng đang mở.
  function testOne(uid, cb) {
    var want = cb.checked;
    cb.disabled = true;
    api('event', { type: evType, userId: uid, testOnly: true, test: want }).then(function (res) {
      cb.disabled = false;
      if (!res.body.ok) { cb.checked = !want; return note(res.body.error || 'Chưa đổi được cờ test', true); }
      note(want ? 'Đã bật chế độ test cho ' + uid : 'Đã tắt chế độ test cho ' + uid);
      load();
    }, function () { cb.disabled = false; cb.checked = !want; note('Lỗi mạng', true); });
  }

  var giving = null;
  $('u-list').onclick = function (e) {
    var btn = e.target.closest('[data-user]');
    if (!btn) return;
    var id = btn.getAttribute('data-user');
    var u = state.users.find(function (x) { return x.id === id; });
    giving = id;
    $('g-title').textContent = 'Tặng điểm · ' + id;
    $('g-meta').textContent = 'Đang có ' + (u ? u.xp : 0) + ' ✦';
    $('g-amount').value = '50';
    $('g-note').value = '';
    $('g-msg').className = 'msg';
    $('g-msg').textContent = '';
    openDlg($('d-give'));
  };

  $('g-save').onclick = function () {
    if (!giving) return;
    var btn = this;
    btn.disabled = true;
    api('give', { userId: giving, amount: Number($('g-amount').value), note: $('g-note').value }).then(function (res) {
      btn.disabled = false;
      if (!res.body.ok) { $('g-msg').className = 'msg bad'; $('g-msg').textContent = res.body.error || 'Chưa tặng được'; return; }
      closeDlg($('d-give'));
      note((res.body.gained > 0 ? 'Đã tặng ' : 'Đã trừ ') + Math.abs(res.body.gained) + ' điểm · còn ' + res.body.xp + '✦');
      load();
    });
  };

  // ---------- Đơn quà ----------
  var orders = null;
  var oFilter = '';
  function renderOrderUsers() {
    var count = {};
    (orders || []).forEach(function (o) { count[o.userId] = (count[o.userId] || 0) + 1; });
    var ids = Object.keys(count).sort(function (a, b) { return count[b] - count[a]; });
    $('o-user').innerHTML = '<option value="">Tất cả user (' + (orders || []).length + ')</option>'
      + ids.map(function (id) {
        return '<option value="' + esc(id) + '">' + esc(id) + ' · ' + count[id] + ' đơn</option>';
      }).join('');
    $('o-user').value = ids.indexOf(oFilter) >= 0 ? oFilter : '';
    oFilter = $('o-user').value;
  }
  function renderOrders() {
    if (!orders) return;
    var shown = oFilter ? orders.filter(function (o) { return o.userId === oFilter; }) : orders;
    var pending = shown.filter(function (o) { return !o.fulfilled && !o.sold; });
    var doneCount = shown.filter(function (o) { return o.fulfilled; }).length;
    $('o-sum').textContent = (oFilter ? oFilter + ' · ' : '') + shown.length + ' đơn · ' + pending.length + ' chờ gửi · ' + doneCount + ' đã gửi';
    $('o-list').innerHTML = shown.map(function (o) {
      var tag = o.fulfilled ? '<span class="gift-tag is-done">✅ đã gửi ' + fmtTime(o.fulfilledAt) + '</span>'
        : o.sold ? '<span class="gift-tag is-sold">🔄 đã bán</span>' : '';
      return '<li class="item item-static"><span class="item-ico">' + esc(o.icon) + '</span>'
        + '<span class="item-main"><span class="item-name">' + esc(o.name || 'Quà') + ' · ' + o.cost + '✦' + (o.boxCost ? ' (hộp ' + o.boxCost + '✦)' : '') + '</span>'
        + '<span class="item-sub">' + esc(o.userId) + ' · ' + fmtTime(o.at) + ' · ' + esc(o.rid) + '</span>'
        + '<span class="item-sub">' + tag + '</span></span>'
        + (!o.fulfilled && !o.sold ? '<button class="btn btn-sm" data-done="' + esc(o.userId) + '|' + esc(o.rid) + '">✅ Đã gửi</button>' : '')
        + '</li>';
    }).join('') || '<li><p class="muted">Chưa có đơn nào.</p></li>';
  }

  function loadOrders() {
    return api('orders').then(function (r) {
      if (!r.body.ok) {
        // Không im lặng để trắng: nói rõ vì sao (thường là server chạy bản cũ -> 404).
        $('o-sum').textContent = r.status === 404 ? 'Server đang chạy bản cũ — khởi động lại server rồi tải lại trang.' : '';
        $('o-list').innerHTML = '<li><p class="muted">' + esc(r.body.error || 'Chưa tải được đơn quà') + '</p></li>';
        return;
      }
      orders = r.body.orders;
      renderOrderUsers();
      renderOrders();
    }, function () {
      $('o-sum').textContent = 'Mất kết nối tới server';
    });
  }

  $('o-user').onchange = function () {
    oFilter = $('o-user').value;
    renderOrders();
  };

  $('o-list').onclick = function (e) {
    var btn = e.target.closest('[data-done]');
    if (!btn) return;
    var parts = btn.getAttribute('data-done').split('|');
    btn.disabled = true;
    api('orders', { userId: parts[0], rid: parts[1] }).then(function (res) {
      if (!res.body.ok) { btn.disabled = false; return note(res.body.error || 'Chưa đánh dấu được', true); }
      note('Đã đánh dấu gửi quà');
      loadOrders();
    });
  };

  // ---------- Thẻ bài: số thẻ từng user + tặng + sổ thẻ ----------
  var cardUsersCtx = null;
  function renderCards() {
    var users = $('card-users');
    var log = $('card-log');
    if (!users || !log) return;
    var who = {};
    (state.users || []).forEach(function (u) { who[u.id] = u; });
    cardUsersCtx = users;
    users.innerHTML = (state.users || []).slice().sort(function (a, b) { return (b.cards || 0) - (a.cards || 0); }).map(function (u) {
      return '<li class="item item-static"><span class="item-main"><span class="item-name">' + esc(u.id) + '</span>'
        + '<span class="item-sub">' + (u.cards || 0) + ' thẻ · ' + (u.activeDays || 0) + ' ngày hoạt động</span></span>'
        + '<button class="btn btn-sm" type="button" data-card-gift="' + esc(u.id) + '">+1 thẻ</button></li>';
    }).join('') || '<li><p class="muted">Chưa có người dùng.</p></li>';
    log.innerHTML = (state.cardLog || []).map(function (x) {
      var when = x.at ? new Date(x.at).toLocaleString('vi-VN') : '';
      return '<li class="item item-static"><span class="item-main"><span class="item-name">' + esc(x.userId) + ' · ' + (x.delta > 0 ? '+' : '') + x.delta + ' thẻ</span>'
        + '<span class="item-sub">' + esc(when) + ' · còn ' + x.after + ' · ' + esc(x.why || '') + '</span></span></li>';
    }).join('') || '<li><p class="muted">Chưa có giao dịch thẻ.</p></li>';
    if (!cardUsersCtx || cardUsersCtx.dataset.wired) return;
    cardUsersCtx.dataset.wired = '1';
    cardUsersCtx.onclick = function (e) {
      var b = e.target.closest('[data-card-gift]');
      if (!b) return;
      b.disabled = true;
      api('gift-cards', { userIds: [b.getAttribute('data-card-gift')], count: 1 }).then(function (r) {
        b.disabled = false;
        if (!r.body.ok) return alert(r.body.error || 'Không tặng được');
        var one = (r.body.sent || [])[0];
        load();
        b.textContent = '+' + one.cards + ' thẻ';
      });
    };
  }

  // ---------- Minigame: card + tặng lượt + sửa lịch ----------
  var DAYS = [['T2',1],['T3',2],['T4',3],['T5',4],['T6',5],['T7',6],['CN',0]];
  var dayLabel = function (days) {
    var d = (days || []).slice().sort(function (a, b) { return (a || 7) - (b || 7); });
    return DAYS.filter(function (x) { return d.indexOf(x[1]) >= 0; }).map(function (x) { return x[0]; }).join(', ') || 'không có lịch';
  };

  function renderMinigames() {
    var list = $('mg-list');
    if (!list) return;
    list.innerHTML = (state.minigames || []).map(function (g) {
      return '<li class="mg-card" data-game="' + esc(g.id) + '">'
        + '<div class="mg-head"><span class="mg-ico" aria-hidden="true">🎮</span><span class="mg-name">' + esc(g.name) + '</span></div>'
        + '<p class="mg-line">Lịch mở: ' + esc(dayLabel(g.days)) + '</p>'
        + '<p class="mg-line">' + (g.daily || 2) + ' lượt/ngày</p>'
        + '<div class="mg-actions">'
        + '<button class="btn btn-block" type="button" data-mg-give="' + esc(g.id) + '">Tặng lượt</button>'
        + '<button class="btn btn-ghost btn-block" type="button" data-mg-days="' + esc(g.id) + '">Sửa lịch</button>'
        + '<button class="btn btn-ghost btn-block" type="button" data-mg-notify="' + esc(g.id) + '">Gửi thông báo mời chơi</button>'
        + '</div></li>';
    }).join('') || '<li><p class="muted">Chưa có minigame nào.</p></li>';
  }

  // Tặng lượt: chọn người nhận trong danh sách lọc được, rồi nhập số lượt.
  var giveUid = '';
  function renderGiveUsers() {
    var q = ($('cg-search').value || '').trim().toLowerCase();
    var users = (state.users || []).filter(function (u) { return !q || u.id.toLowerCase().indexOf(q) >= 0; });
    $('cg-users').innerHTML = users.map(function (u) {
      return '<li><button class="item' + (u.id === giveUid ? ' on' : '') + '" type="button" role="option" aria-selected="' + (u.id === giveUid) + '" data-cg-user="' + esc(u.id) + '">'
        + '<span class="item-main"><span class="item-name">' + esc(u.id) + '</span></span>'
        + '<span class="item-sub">' + u.xp + '✦</span>'
        + '<span class="item-cost cg-tick">' + (u.id === giveUid ? '✓' : '') + '</span></button></li>';
    }).join('') || '<li><p class="muted">Không tìm thấy người nhận.</p></li>';
    $('cg-save').disabled = !giveUid;
  }
  function openChainGive() {
    giveUid = '';
    $('cg-search').value = '';
    $('cg-amount').value = '1';
    $('cg-msg').className = 'msg';
    $('cg-msg').textContent = '';
    renderGiveUsers();
    openDlg($('d-chaingive'));
  }
  $('cg-search').oninput = renderGiveUsers;
  $('cg-users').onclick = function (e) {
    var b = e.target.closest('[data-cg-user]');
    if (!b) return;
    giveUid = b.getAttribute('data-cg-user');
    renderGiveUsers();
  };
  $('cg-cancel').onclick = function () { closeDlg($('d-chaingive')); };
  $('cg-save').onclick = function () {
    if (!giveUid) return;
    var btn = this;
    btn.disabled = true;
    var label = btn.textContent;
    btn.textContent = 'Đang tặng…';
    var amount = Number($('cg-amount').value);
    api('chain-give', { userId: giveUid, amount: amount }).then(function (res) {
      btn.textContent = label;
      if (!res.body.ok) {
        btn.disabled = false;
        $('cg-msg').className = 'msg bad';
        $('cg-msg').textContent = 'Chưa tặng được · thử lại';
        return;
      }
      closeDlg($('d-chaingive'));
      note('Đã tặng ' + amount + ' lượt cho ' + giveUid + ' · còn ' + res.body.turnsLeft + ' lượt hôm nay');
    }, function () {
      btn.disabled = false;
      btn.textContent = label;
      $('cg-msg').className = 'msg bad';
      $('cg-msg').textContent = 'Chưa tặng được · thử lại';
    });
  };

  // Sửa lịch: 7 checkbox, lưu xong cập nhật card.
  var daysGame = '';
  function renderDaysDialog(game) {
    daysGame = game.id;
    $('mgd-title').textContent = 'Lịch mở · ' + game.name;
    $('mgd-days').innerHTML = DAYS.map(function (d) {
      return '<label class="row"><input type="checkbox" value="' + d[1] + '"' + ((game.days || []).indexOf(d[1]) >= 0 ? ' checked' : '') + '> ' + d[0] + '</label>';
    }).join('');
    $('mgd-msg').className = 'msg';
    $('mgd-msg').textContent = '';
    $('mgd-warn').hidden = true;
  }
  $('mgd-days').onchange = function () {
    $('mgd-warn').hidden = document.querySelectorAll('#mgd-days input:checked').length > 0;
  };
  $('mgd-cancel').onclick = function () { closeDlg($('d-mgdays')); };
  $('mgd-save').onclick = function () {
    var btn = this;
    var days = Array.prototype.map.call(document.querySelectorAll('#mgd-days input:checked'), function (cb) { return Number(cb.value); });
    btn.disabled = true;
    btn.textContent = 'Đang lưu…';
    api('minigame-schedule', { id: daysGame, days: days }).then(function (res) {
      btn.disabled = false;
      btn.textContent = 'Lưu lịch';
      if (!res.body.ok) {
        $('mgd-msg').className = 'msg bad';
        $('mgd-msg').textContent = 'Chưa lưu được lịch · thử lại';
        return;
      }
      closeDlg($('d-mgdays'));
      (state.minigames || []).forEach(function (g) { if (g.id === daysGame) g.days = res.body.days; });
      renderMinigames();
      note('Đã lưu lịch · ' + dayLabel(res.body.days));
    }, function () {
      btn.disabled = false;
      btn.textContent = 'Lưu lịch';
      $('mgd-msg').className = 'msg bad';
      $('mgd-msg').textContent = 'Chưa lưu được lịch · thử lại';
    });
  };

  // Gửi thông báo mời chơi: chọn nhiều người nhận, server ghi notice RIÊNG từng user.
  // Không đụng lịch mở game — ngoài lịch user bấm "Chơi ngay" sẽ về danh sách game đang đóng.
  var notifyGame = null;
  var notifySel = {};
  function renderNotifyUsers() {
    var q = ($('mn-search').value || '').trim().toLowerCase();
    var users = (state.users || []).filter(function (u) { return !q || u.id.toLowerCase().indexOf(q) >= 0; });
    $('mn-users').innerHTML = users.map(function (u) {
      var on = !!notifySel[u.id];
      return '<li><button class="item' + (on ? ' on' : '') + '" type="button" role="option" aria-selected="' + on + '" data-mn-user="' + esc(u.id) + '">'
        + '<span class="item-main"><span class="item-name">' + esc(u.id) + '</span></span>'
        + '<span class="item-sub">' + u.xp + '✦</span>'
        + '<span class="item-cost cg-tick">' + (on ? '✓' : '') + '</span></button></li>';
    }).join('') || '<li><p class="muted">Không tìm thấy người nhận.</p></li>';
    $('mn-save').disabled = !Object.keys(notifySel).length;
  }
  function openNotify(game) {
    notifyGame = game;
    notifySel = {};
    $('mn-title').textContent = 'Gửi thông báo mời chơi · ' + game.name;
    $('mn-game').textContent = game.name;
    $('mn-search').value = '';
    $('mn-msg').className = 'msg';
    $('mn-msg').textContent = '';
    renderNotifyUsers();
    openDlg($('d-mininotify'));
  }
  $('mn-search').oninput = renderNotifyUsers;
  $('mn-users').onclick = function (e) {
    var b = e.target.closest('[data-mn-user]');
    if (!b) return;
    var id = b.getAttribute('data-mn-user');
    if (notifySel[id]) delete notifySel[id]; else notifySel[id] = true;
    renderNotifyUsers();
  };
  $('mn-cancel').onclick = function () { closeDlg($('d-mininotify')); };
  $('mn-save').onclick = function () {
    var ids = Object.keys(notifySel);
    if (!ids.length || !notifyGame) return;
    var btn = this;
    btn.disabled = true;
    btn.textContent = 'Đang gửi…';
    api('minigame-notify', { id: notifyGame.id, userIds: ids }).then(function (res) {
      btn.textContent = 'Gửi thông báo';
      if (!res.body.ok) {
        btn.disabled = false;
        $('mn-msg').className = 'msg bad';
        $('mn-msg').textContent = 'Chưa gửi được · thử lại';
        return;
      }
      closeDlg($('d-mininotify'));
      note('Đã gửi thông báo cho ' + res.body.sent + ' người');
    }, function () {
      btn.disabled = false;
      btn.textContent = 'Gửi thông báo';
      $('mn-msg').className = 'msg bad';
      $('mn-msg').textContent = 'Chưa gửi được · thử lại';
    });
  };

  $('mg-list').onclick = function (e) {
    var notify = e.target.closest('[data-mg-notify]');
    if (notify) {
      var nid = notify.getAttribute('data-mg-notify');
      var ng = (state.minigames || []).filter(function (g) { return g.id === nid; })[0];
      if (ng) openNotify(ng);
      return;
    }
    var give = e.target.closest('[data-mg-give]');
    if (give) return openChainGive();
    var days = e.target.closest('[data-mg-days]');
    if (!days) return;
    var id = days.getAttribute('data-mg-days');
    var game = (state.minigames || []).filter(function (g) { return g.id === id; })[0];
    if (game) { renderDaysDialog(game); openDlg($('d-mgdays')); }
  };

  // ---------- Cấu hình ----------
  function renderConfig() {
    $('c-rate').value = state.rate;
    renderThemes();
    var pv = $('c-pv');
    if (pv) pv.value = ['xmas', 'newyear', 'tet', 'birthday'].indexOf(state.themePreview) >= 0 ? state.themePreview : '';
    $('c-cheers').innerHTML = (state.cheers || []).map(function (t, i) {
      return '<li class="item item-static"><span class="item-main"><span class="item-name">' + (i + 1) + '. ' + esc(t) + '</span></span>'
        + '<button class="btn btn-ghost btn-sm" data-cheer-edit="' + i + '">Sửa</button>'
        + '<button class="btn btn-ghost btn-sm danger" data-cheer-del="' + i + '" aria-label="Xoá câu ' + (i + 1) + '">Xoá</button></li>';
    }).join('') || '<li><p class="muted">Chưa có câu nào.</p></li>';
  }

  var THEME_COPY = {
    xmas: ['theme Giáng Sinh', 'c-theme-xmas'],
    tet: ['theme Tết Nguyên đán', 'c-theme-tet'],
    newyear: ['theme Tết Dương lịch', 'c-theme-newyear'],
    birthday: ['theme Happy Birthday', 'c-theme-birthday'],
  };
  // Theme loại trừ nhau: radio chỉ để hiện theme đang bật (bấm 1 cái là bật theme đó, server tự tắt
  // các theme khác); nút "Tắt theme" tắt hết. Bấm lại radio đang chọn thì giữ nguyên (không tắt).
  function themeOnOf(body) {
    var th = (body && body.themeOn) || {};
    if (body && typeof body.xmasTheme === 'boolean') th = Object.assign({}, th, { xmas: body.xmasTheme });
    return { xmas: th.xmas === true, tet: th.tet === true, newyear: th.newyear === true, birthday: th.birthday === true };
  }
  function applyThemes(th) {
    state.themeOn = th;
    state.xmasTheme = th.xmas === true;
    renderThemes();
  }
  function renderThemes() {
    var th = themeOnOf({ themeOn: state.themeOn, xmasTheme: state.xmasTheme });
    Object.keys(THEME_COPY).forEach(function (key) { var el = $(THEME_COPY[key][1]); if (el) el.checked = th[key] === true; });
    var on = Object.keys(THEME_COPY).filter(function (k) { return th[k] === true; });
    var cur = $('c-theme-cur');
    if (cur) cur.textContent = on.length === 1 ? 'Đang bật: ' + THEME_COPY[on[0]][0] + '.' : 'Chưa bật theme nào (theme thường).';
    var offBtn = $('c-theme-off');
    if (offBtn) offBtn.disabled = on.length === 0;
  }
  function saveTheme(key) {
    api('theme-on', { key: key, on: key !== null }).then(function (res) {
      if (!res.body.ok) { renderThemes(); return note(res.body.error || 'Chưa lưu được', true); }
      applyThemes(themeOnOf(res.body));
      note(key === null ? 'Đã tắt theme — về theme thường' : 'Đã bật ' + THEME_COPY[key][0] + ' (các theme khác tự tắt)');
    }, function () { renderThemes(); note('Mất kết nối', true); });
  }
  Object.keys(THEME_COPY).forEach(function (key) {
    var el = $(THEME_COPY[key][1]);
    if (!el) return;
    el.onchange = function () {
      if (!this.checked) { renderThemes(); return; }   // bấm lại radio đang chọn: không tắt
      saveTheme(key);
    };
  });
  if ($('c-theme-off')) $('c-theme-off').onclick = function () { saveTheme(null); };
  if ($('c-pv')) $('c-pv').onchange = function () {
    var sel = this, key = sel.value || null;
    sel.disabled = true;
    api('theme-preview', { key: key }).then(function (res) {
      sel.disabled = false;
      if (!res.body.ok) { sel.value = state.themePreview || ''; return note(res.body.error || 'Chưa lưu được', true); }
      state.themePreview = res.body.themePreview || null;
      sel.value = state.themePreview || '';
      note(state.themePreview ? 'Đã bật thử nghiệm ' + THEME_COPY[state.themePreview][0] + ' cho quantrandev' : 'Đã tắt thử nghiệm theme');
    }, function () { sel.disabled = false; sel.value = state.themePreview || ''; note('Mất kết nối', true); });
  };

  $('c-rate-save').onclick = function () {
    var btn = this;
    btn.disabled = true;
    api('rate', { rate: Number($('c-rate').value) }).then(function (res) {
      btn.disabled = false;
      if (!res.body.ok) return note(res.body.error || 'Chưa lưu được', true);
      note('Đã đổi tỉ lệ thành ' + res.body.rate + '✦');
      load();
    });
  };

  $('c-cheers').onclick = function (e) {
    var edit = e.target.closest('[data-cheer-edit]');
    var del = e.target.closest('[data-cheer-del]');
    if (edit) {
      var i = Number(edit.getAttribute('data-cheer-edit'));
      var cur = (state.cheers || [])[i] || '';
      var val = window.prompt('Sửa câu ' + (i + 1) + ':', cur);
      if (val == null) return;
      api('cheer', { op: 'edit', index: i, text: val }).then(function (res) {
        if (!res.body.ok) return note(res.body.error || 'Chưa lưu được', true);
        state.cheers = res.body.cheers; renderConfig(); note('Đã sửa câu');
      });
      return;
    }
    if (del) {
      var j = Number(del.getAttribute('data-cheer-del'));
      if (!window.confirm('Xoá câu ' + (j + 1) + '?')) return;
      api('cheer', { op: 'del', index: j }).then(function (res) {
        if (!res.body.ok) return note(res.body.error || 'Chưa xoá được', true);
        state.cheers = res.body.cheers; renderConfig(); note('Đã xoá câu');
      });
    }
  };

  $('c-cheer-add').onclick = function () {
    var v = $('c-cheer-new').value.trim();
    if (!v) return note('Nhập câu trước đã', true);
    api('cheer', { op: 'add', text: v }).then(function (res) {
      if (!res.body.ok) return note(res.body.error || 'Chưa thêm được', true);
      $('c-cheer-new').value = '';
      state.cheers = res.body.cheers; renderConfig(); note('Đã thêm câu');
    });
  };

  $('c-shop').onclick = function () {
    var btn = this;
    if (!window.confirm('Làm mới danh mục quà? User chỉ tải lại danh mục — KHÔNG có thông báo "quà mới".')) return;
    btn.disabled = true;
    api('shop-refresh', {}).then(function (res) {
      btn.disabled = false;
      if (!res.body.ok) return note(res.body.error || 'Chưa làm mới được', true);
      note('Đã làm mới · bản ' + res.body.shopV);
    });
  };

  $('c-seed').onclick = function () {
    var uid = $('c-seed-id').value.trim();
    if (!uid) return note('Nhập id user', true);
    var level = Number($('c-seed-level').value);
    var go = function (force) {
      api('seed', { userId: uid, level: level, force: !!force }).then(function (res) {
        if (!res.body.ok) {
          if (res.body.exists && window.confirm('User ' + uid + ' đã có dữ liệu. Ghi đè bằng dữ liệu mẫu?')) return go(true);
          return note(res.body.error || 'Chưa seed được', true);
        }
        note('Đã seed ' + uid + ' · ' + res.body.xp + '✦ · ' + res.body.lessons + ' bài');
        load();
      });
    };
    go(false);
  };

  $('c-reset').onclick = function () {
    if (!window.confirm('Đặt lại cấu hình (quà, tỉ lệ, khuyến mãi, câu khích lệ) về mặc định?\nĐiểm và tiến trình của user KHÔNG bị ảnh hưởng.')) return;
    api('reset', {}).then(function (res) {
      if (!res.body.ok) return note(res.body.error || 'Chưa đặt lại được', true);
      note('Đã đặt lại cấu hình');
      load();
    });
  };

  // ---------- Quà: thêm món (như bot /addreward) ----------
  $('bl-go-add').onclick = function () { $('rw-add').onclick(); };

  $('rw-add').onclick = function () {
    $('a-icon').value = '🎁';
    $('a-name').value = '';
    $('a-cost').value = '150';
    $('a-msg').className = 'msg';
    $('a-msg').textContent = '';
    openDlg($('d-add'));
  };

  $('a-save').onclick = function () {
    var btn = this;
    btn.disabled = true;
    api('reward-add', { icon: $('a-icon').value, name: $('a-name').value, cost: Number($('a-cost').value) }).then(function (res) {
      btn.disabled = false;
      if (!res.body.ok) { $('a-msg').className = 'msg bad'; $('a-msg').textContent = res.body.error || 'Chưa thêm được'; return; }
      closeDlg($('d-add'));
      note('Đã thêm ' + res.body.reward.icon + ' ' + res.body.reward.name + ' vào hàng chờ — bấm Push để đưa vào danh mục');
      load();
    });
  };

  // ---------- Backup ----------

  // ---------- Hoạt động ----------
  function renderActivity() {
    var list = presence || [];
    var on = list.filter(function (u) { return u.online; }).length;
    $('a-sum').textContent = on + '/' + list.length + ' đang online · ' + new Date().toLocaleTimeString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
    $('a-list').innerHTML = list.map(function (u) {
      var last = u.lastPingAt ? 'gần nhất ' + fmtTime(u.lastPingAt) : 'chưa mở app lần nào';
      var rows = (u.sessions || []).slice(0, 3).map(function (s) {
        var mins = Math.max(0, Math.round(((s.endAt || Date.now()) - s.startAt) / 60000));
        return '<div class="session-row"><span>' + fmtTime(s.startAt) + ' → ' + (s.open ? 'đang mở' : fmtTime(s.endAt)) + '</span><span>' + mins + ' phút</span></div>';
      }).join('');
      return '<li class="item item-static"><span class="dot ' + (u.online ? 'on' : '') + '" aria-label="' + (u.online ? 'online' : 'offline') + '"></span>'
        + '<span class="item-main"><span class="item-name">' + esc(u.userId) + '</span>'
        + '<span class="item-sub">Hôm nay ' + (u.todayMinutes || 0) + ' phút · ' + esc(last) + '</span>'
        + rows + '</span></li>';
    }).join('') || '<li><p class="muted">Chưa có dữ liệu.</p></li>';
  }

  function loadActivity() {
    return api('presence').then(function (r) {
      if (r.body.ok) { presence = r.body.users; renderActivity(); }
    }, function () {});
  }

  // ---------- Bài làm: lịch sử từng lượt + câu đã chọn ----------
  var lessons = null;
  var lessonUser = '';
  var SUBJECT_LABEL = { math: 'Toán', physics: 'Vật lý', english: 'Tiếng Anh', biology: 'Sinh học' };
  var MODE_LABEL = { complete: 'Luyện bài', exam: 'Thử thách', boss: 'Boss chương' };

  function renderLessons() {
    if (!lessons) return;
    var s = lessons.summary || {};
    $('l-sum').textContent = lessons.entries.length + ' lượt · ' + (s.answers || 0) + ' câu · đúng ' + (s.accuracy || 0) + '%'
      + (lessons.userId ? ' · user ' + lessons.userId : ' · ' + (s.users || 0) + ' user');
    // Bỏ mục "Câu hay sai nhất" (sếp 2026-12-13) — thay bằng thống kê BÀI LÀM NHIỀU LẦN:
    // bài nào user làm đi làm lại, kèm số lượt và độ chính xác trung bình. Số lượt tính từ
    // entries ở chế độ luyện (complete) + boss theo stepId; thử thách (exam) không gắn step.
    var byStep = {};
    for (var i = 0; i < lessons.entries.length; i++) {
      var e = lessons.entries[i];
      if (!e || e.mode === 'exam' || !e.stepId) continue;
      var k = e.subject + ':' + e.stepId;
      var r = byStep[k] || (byStep[k] = { stepId: e.stepId, subject: e.subject, stepTitle: e.stepTitle || e.stepId, runs: 0, correct: 0, total: 0 });
      r.runs++; r.correct += e.correct || 0; r.total += e.total || 0;
      if (e.stepTitle) r.stepTitle = e.stepTitle;
    }
    var top = [];
    var ranked = Object.keys(byStep).map(function (k) { return byStep[k]; })
      .filter(function (r) { return r.runs > 1 && r.total > 0; })
      .sort(function (a, b) { return b.runs - a.runs; })
      .slice(0, 10);
    if (ranked.length) {
      var maxRuns = ranked[0].runs;
      top.push('<div class="lesson-block"><div class="lesson-head">Bài làm nhiều lần · ' + ranked.length + ' bài</div>'
        + ranked.map(function (r) {
          var pct = r.total ? Math.round((r.correct / r.total) * 100) : 0;
          var lv = Math.max(1, Math.min(10, Math.round((r.runs / maxRuns) * 10)));
          return '<div class="rep-row" title="' + esc(r.subject + ' · ' + r.stepId) + '">'
            + '<span class="rep-name">' + esc(SUBJECT_LABEL[r.subject] || r.subject) + ' · ' + esc(r.stepTitle) + '</span>'
            + '<span class="rep-bar"><span class="rep-bar-fill lv' + lv + '"></span></span>'
            + '<span class="rep-tag">' + r.runs + ' lượt · ' + pct + '%</span></div>';
        }).join('') + '</div>');
    } else {
      top.push('<div class="lesson-block"><div class="lesson-head">Bài làm nhiều lần</div>'
        + '<p class="muted sm">Chưa có bài nào user làm lại nhiều lần trong khoảng đang xem.</p></div>');
    }
    $('l-top').innerHTML = top.join('');
    $('l-top').hidden = false;
    $('l-list').innerHTML = lessons.entries.map(function (e) {
      var pct = e.total ? Math.round((e.correct / e.total) * 100) : 0;
      var rows = (e.items || []).map(function (it) {
        return '<div class="lesson-q ' + (it.ok ? 'is-ok' : 'is-bad') + '">'
          + '<span class="lesson-q-main">' + esc(it.q || it.id) + '</span>'
          // Bản ghi cũ chỉ có chỉ số, mà chỉ số đã bị xáo lại ⇒ không đoán, hiện "—".
          + '<span class="lesson-q-tag">' + (it.ok ? '✓' : '✗')
          + ' chọn ' + esc(it.pickedText == null ? '—' : it.pickedText)
          + ' · đáp án ' + esc(it.answerText == null ? '—' : it.answerText) + '</span></div>';
      }).join('');
      return '<li class="item item-static lesson-item"><div class="item-main">'
        + '<div class="lesson-title"><b>' + esc(MODE_LABEL[e.mode] || e.mode) + '</b> · ' + esc(SUBJECT_LABEL[e.subject] || e.subject) + (e.stepTitle ? ' · ' + esc(e.stepTitle) : '') + '</div>'
        + '<div class="item-sub">' + esc(e.userId) + ' · ' + fmtTime(e.at) + ' · ' + e.correct + '/' + e.total + ' (' + pct + '%) · +' + (e.gained || 0) + '✦</div>'
        + (rows ? '<details class="lesson-details"><summary>' + (e.items || []).length + ' câu</summary>' + rows + '</details>' : '')
        + '</div></li>';
    }).join('') || '<li><p class="muted">Chưa có lượt làm bài nào.</p></li>';
  }

  var lessonTimer = 0;
  function loadLessons() {
    clearTimeout(lessonTimer);
    return api('lessons?user=' + encodeURIComponent(lessonUser) + '&limit=100').then(function (r) {
      if (!r.body.ok) return;
      lessons = r.body;
      renderLessons();
    }, function () {});
  }

  $('l-user').onchange = function () {
    lessonUser = this.value || '';
    loadLessons();
  };
  // Danh sách user cho dropdown, dựng lại mỗi lần load() vì user có thể đổi.
  // Giữ lựa chọn hiện tại nếu user còn; user bị xoá thì về "Tất cả user".
  function renderLessonUsers() {
    var sel = $('l-user');
    if (!sel) return;
    var us = state.users || [];
    var keep = lessonUser;
    sel.innerHTML = '<option value="">Tất cả user</option>' + us.map(function (u) {
      var mark = u.all ? '🧪 ' : '';
      return '<option value="' + esc(u.id) + '">' + mark + esc(u.id) + ' · ' + u.xp + '✦</option>';
    }).join('');
    if (keep && us.some(function (u) { return u.id === keep; })) sel.value = keep;
    else { sel.value = ''; lessonUser = ''; }
    sel.disabled = us.length === 0;
  }

  // ---------- Điểm: sổ cái từng lần cộng/trừ, lọc user + thời gian ----------
  var points = null;
  var pointUser = '';
  var pointDays = 1;
  var TYPE_LABEL = {
    complete: 'Luyện bài', exam: 'Đề thi', boss: 'Boss chương', claimMission: 'Nhiệm vụ',
    claimSet: 'Đổi thưởng bộ', region: 'Vùng đất', visit: 'Điểm danh', sell: 'Bán lại quà',
    buy: 'Mua quà', admin: 'Admin cộng tay',
  };
  var TYPE_ICON = {
    complete: '📖', exam: '📝', boss: '👹', claimMission: '🎯', claimSet: '🎴', region: '🧭',
    visit: '📅', sell: '↩️', buy: '🛒', admin: '👑',
  };
  var VN_TZ = { timeZone: 'Asia/Ho_Chi_Minh' };
  function fmtFull(ts) {
    if (!ts) return '—';
    return new Date(ts).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', second: '2-digit', day: '2-digit', month: '2-digit', year: '2-digit' });
  }
  function fmtPoints(n) {
    var v = Number(n) || 0;
    return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toLocaleString('vi-VN');
  }

  function renderPoints() {
    if (!points) return;
    var rows = points.rows || [];
    var who = points.userId ? points.userId : points.users.length + ' user';    var head = points.total + ' lần · +' + points.plus.toLocaleString('vi-VN') + ' / −' + points.minus.toLocaleString('vi-VN');
    if (points.balance !== null) head = 'Số dư hiện tại ' + Number(points.balance).toLocaleString('vi-VN') + ' ✦ · ' + head;
    $('pt-sum').textContent = who + ' · ' + head + (rows.length < points.total ? ' · đang hiện ' + rows.length : '');

    var totals = Object.keys(points.byType || {}).sort(function (a, b) { return points.byType[b] - points.byType[a]; });
    if (totals.length) {
      $('pt-list').innerHTML = '<li class="item item-static"><div class="item-main"><div class="lesson-title">Tổng theo nguồn</div>'
        + totals.map(function (k) {
          var v = points.byType[k];
          return '<div class="lesson-q"><span class="lesson-q-main">' + (TYPE_ICON[k] || '•') + ' ' + esc(TYPE_LABEL[k] || k) + '</span>'
            + '<span class="lesson-q-tag ' + (v < 0 ? 'is-bad' : 'is-ok') + '">' + fmtPoints(v) + ' ✦</span></div>';
        }).join('') + '</div></li>';
    }
    $('pt-list').innerHTML += rows.map(function (r) {
      var cls = r.gained < 0 ? 'is-bad' : 'is-ok';
      return '<li class="item item-static"><div class="item-main">'
        + '<div class="lesson-title">' + (TYPE_ICON[r.type] || '•') + ' ' + esc(TYPE_LABEL[r.type] || r.type) + ' · ' + esc(r.userId) + '</div>'
        + '<div class="item-sub">' + fmtFull(r.at) + (r.why ? ' · ' + esc(r.why) : '') + '</div>'
        + '</div><span class="item-cost ' + cls + '">' + fmtPoints(r.gained) + '<small class="muted"> → ' + (r.after === null ? '—' : r.after.toLocaleString('vi-VN')) + '</small></span></li>';
    }).join('') || '<li><p class="muted">Không có lần đổi điểm nào trong khoảng này.</p></li>';
  }

  function loadPoints() {
    return api('points?user=' + encodeURIComponent(pointUser) + '&days=' + pointDays).then(function (r) {
      if (!r.body.ok) return;
      points = r.body;
      renderPoints();
    }, function () {});
  }

  $('pt-user').onchange = function () {
    pointUser = this.value || '';
    loadPoints();
  };
  // Dropdown user cho tab Điểm, dựng lại mỗi lần load() (user có thể đổi).
  // Giữ lựa chọn nếu user còn; user bị xoá thì về "Tất cả user".
  function renderPointUsers() {
    var sel = $('pt-user');
    if (!sel) return;
    var us = state.users || [];
    var keep = pointUser;
    sel.innerHTML = '<option value="">Tất cả user</option>' + us.map(function (u) {
      var mark = u.all ? '🧪 ' : '';
      return '<option value="' + esc(u.id) + '">' + mark + esc(u.id) + ' · ' + u.xp + '✦</option>';
    }).join('');
    if (keep && us.some(function (u) { return u.id === keep; })) sel.value = keep;
    else { sel.value = ''; pointUser = ''; }
    sel.disabled = us.length === 0;
  }

  Array.prototype.forEach.call(document.querySelectorAll('.pt-day'), function (b) {
    b.onclick = function () {
      pointDays = Number(b.dataset.days) || 0;
      Array.prototype.forEach.call(document.querySelectorAll('.pt-day'), function (x) { x.className = x === b ? 'btn btn-ghost btn-sm pt-day on' : 'btn btn-ghost btn-sm pt-day'; });
      loadPoints();
    };
  });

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

  // ---------- Điều hướng: drawer ----------
  // Mỗi mục = 1 màn riêng (#scr-*). Mobile: drawer off-canvas + scrim; desktop: hiện thường trực.
  var navBtns = Array.prototype.slice.call(document.querySelectorAll('[data-nav]'));
  var drawer = $('drawer'), scrim = $('scrim');
  var wide = window.matchMedia('(min-width: 900px)');

  function setDrawer(open) {
    // Desktop: drawer thường trực (CSS lo), nút ☰ bị ẩn -> không cần trạng thái.
    if (wide.matches) return;
    drawer.classList.toggle('open', open);
    scrim.hidden = !open;
    document.body.classList.toggle('drawer-lock', open);
  }

  navBtns.forEach(function (b) {
    b.onclick = function () {
      navBtns.forEach(function (x) { x.className = x === b ? 'on' : ''; });
      ['rewards', 'backlog', 'promo', 'orders', 'minigames', 'cards', 'users', 'events', 'backup', 'activity', 'lessons', 'points', 'config']
        .forEach(function (t) { $('scr-' + t).hidden = t !== b.dataset.nav; });
      setDrawer(false);
      window.scrollTo(0, 0);
      if (b.dataset.nav === 'activity') loadActivity();
      if (b.dataset.nav === 'lessons') loadLessons();
      if (b.dataset.nav === 'points') loadPoints();
      if (b.dataset.nav === 'orders') loadOrders();
    };
  });

  $('nav-open').onclick = function () { setDrawer(true); };
  $('nav-close').onclick = function () { setDrawer(false); };
  scrim.onclick = function () { setDrawer(false); };
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && (drawer.classList.contains('open') || scrim.hidden === false)) setDrawer(false);
  });
  // Desktop/khung lớn: drawer hiện thường trực theo CSS; chỉ cần dọn trạng thái mobile.
  var onWide = function () { if (wide.matches) { drawer.classList.remove('open'); scrim.hidden = true; document.body.classList.remove('drawer-lock'); } };
  if (wide.addEventListener) wide.addEventListener('change', onWide); else wide.addListener(onWide);
  if (!wide.matches) setDrawer(false);

  function view() { var b = document.querySelector('[data-nav].on'); return b ? b.dataset.nav : ''; }

  function load() {
    return api('state').then(function (r) {
      if (!r.body.ok) return show(false);
      state = r.body;
      renderRewards();
      renderBacklog();
      renderPromo();
      renderUsers();
      renderEvents();
      renderBackup();
      renderConfig();
      renderMinigames();
      renderCards();
      renderLessonUsers();
      renderPointUsers();
      if (view()) loadActivity();
      if (view() === 'lessons') loadLessons();
      if (view() === 'points') loadPoints();
      if (view() === 'orders') loadOrders();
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
