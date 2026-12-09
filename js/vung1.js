// Bản đồ WebGL + bộ đố + tranh bí ẩn cho TỪNG vùng đất của event "Vùng đất báu vật".
// Dữ liệu mọi vùng nằm ở js/vung-data.js (window.VUNG_REGIONS); hooks.region chọn vùng.
// Nạp lười từ js/app.js (case 'map').
// hooks: { region, award(kind, landmarkId, answers) -> Promise<{gained, correct, total, passed}>, back(), uid, askAI(item) }
// 'award' do app truyền vào; app gọi server để chấm + cộng điểm (server là nguồn thật).
export function mountVung1(root, hooks = {}){
  const __root = root;
  const award = typeof hooks.award === 'function' ? hooks.award : async () => ({ gained: 0 });
  const onBack = typeof hooks.back === 'function' ? hooks.back : () => {};
  const askAI = typeof hooks.askAI === 'function' ? hooks.askAI : null;
  // ---- toàn bộ prototype, $() trỏ trong root ----

/* ============================================================
   DỮ LIỆU: các địa danh của vùng — nằm ở js/vung-data.js để bản 2D (máy cũ)
   dùng chung đúng một nguồn. Chỉ đọc, không sửa.
   ============================================================ */
const REGION_DATA = (window.VUNG_REGIONS && window.VUNG_REGIONS[hooks.region]) || null;
const LANDMARKS = REGION_DATA ? REGION_DATA.landmarks : [];
if (!LANDMARKS.length) throw new Error(`Không có dữ liệu vùng ${hooks.region}`);

const REGION = { id: hooks.region || 'v1', name: (REGION_DATA && REGION_DATA.name) || 'Vùng đất báu vật', total: LANDMARKS.length };

/* trạng thái */
const ST = {};
LANDMARKS.forEach(L=>{ ST[L.id] = {i:0, solved:0, story:false, assembled:false, tries:0, qs:[], ans:{}}; });
// Tiến trình thật nằm trên server (state.regions[landmarkId] = {story, painting}).
// Câu chuyện chỉ mở khi đã giải hết bộ đố → có story = đã giải đủ mảnh.
{
  const saved = hooks.regions && typeof hooks.regions === 'object' ? hooks.regions : {};
  const tries = hooks.tries && typeof hooks.tries === 'object' ? hooks.tries : {};
  LANDMARKS.forEach(L=>{
    // Số lượt đã trượt phải lấy từ server, nếu không mở lại app sẽ rút bộ câu khác
    // với bộ server chấm → "Bộ câu trả lời không khớp lượt chơi này".
    ST[L.id].tries = Math.max(0, Math.floor(Number(tries[L.id]) || 0));
    const r = saved[L.id];
    if (!r || typeof r !== 'object') return;
    if (r.story){
      ST[L.id].solved = L.pieces; ST[L.id].i = L.pieces; ST[L.id].story = true;
    }
    if (r.painting) ST[L.id].assembled = true;
  });
}
// Cộng điểm qua server; server tự chống cộng trùng nên client chỉ cần gọi 1 lần.
async function claim(kind, L){
  try {
    const got = await award(kind, L.id);
    if ((Number(got?.gained) || 0) > 0) toastReward(`+${got.gained} điểm`);
  } catch { /* mất mạng: lần sau vào lại server vẫn còn trạng thái, không cộng đôi */ }
}

/* ============================================================
   UI
   ============================================================ */
const $ = id => __root.querySelector('#v1-'+id) || document.getElementById('v1-'+id);
const tip = (m, ms=1800) => { const t=$('tip'); t.textContent=m; t.classList.add('on');
  clearTimeout(tip._t); tip._t = setTimeout(()=>t.classList.remove('on'), ms); };

function renderBar(){
  // Tên + dòng hướng dẫn theo vùng đang mở (index.html chỉ là bản mặc định của vùng 1).
  const ttl = __root.querySelector('.ttl'); if (ttl) ttl.textContent = REGION.name;
  const sub = __root.querySelector('.sub'); if (sub && REGION_DATA && REGION_DATA.tagline) sub.textContent = REGION_DATA.tagline;
  $('locbar').innerHTML = LANDMARKS.map(L=>{
    const s = ST[L.id], done = s.assembled;
    return `<button class="chip ${done?'done':''}" data-loc="${L.id}">${L.name}<b>${s.solved}/${L.pieces}</b></button>`;
  }).join('');
  $('locbar').querySelectorAll('[data-loc]').forEach(b=> b.onclick = ()=> enterLandmark(b.dataset.loc));
  const done = LANDMARKS.filter(L=>ST[L.id].assembled).length;
  $('hint').innerHTML = done < LANDMARKS.length
    ? `Giải hết bộ đố ở mỗi địa danh để mở <b>câu chuyện</b>, <b>báu vật</b> và <b>mảnh ghép</b>. Đã ghép tranh <b>${done}/${LANDMARKS.length}</b>.`
    : `🎉 Đã ghép đủ <b>${LANDMARKS.length} bức tranh</b>. Vùng đất hoàn thành — phần thưởng cuối vùng đã mở.`;
}

/* ---------- bộ đố ---------- */
let CUR = null;   // {L, s, qs, ans, k}
const PASS = 0.7; // đạt ≥70% mới mở truyện — server dùng cùng ngưỡng
const POOL = window.VUNG1_POOL || {};
const pickIds = window.VUNG1_PICK || ((ids, n) => ids.slice(0, n));

// Bộ câu của lượt này: rút bằng seed userId|địa danh|số lần thử. Cùng thuật toán với
// server (scripts/vung1-pool.mjs) nên hai bên ra đúng một bộ, client không chọn được câu dễ.
function setFor(L, tries){
  const pool = POOL[L.id];
  if (!pool) return L.qs;
  return pickIds(pool.qs, pool.pieces, (hooks.uid || 'anon') + '|' + L.id + '|' + tries);
}
function enterLandmark(id){
  const L = LANDMARKS.find(x=>x.id===id), s = ST[id];
  if (!L) return;
  // Chưa xong thì hỏi trước đã: không bắt user vào rồi mới biết phải chơi.
  if (s.story || s.assembled) { goLandmark(L, s); return; }
  const dlg = document.createElement('dialog');
  dlg.className = 'v1-confirm';
  dlg.innerHTML = `<h3>${esc(L.name)}</h3>
    <p>Bạn có muốn thử thách địa danh này không? Cần đúng <b>${Math.ceil(L.pieces*PASS)}/${L.pieces}</b> câu để mở bí mật.</p>
    <div class="v1-confirm-actions">
      <button class="btn ghost" type="button" data-act="no">Để sau</button>
      <button class="btn" type="button" data-act="yes">Thử thách</button>
    </div>`;
  const done = (yes)=>{ dlg.close(); dlg.remove(); if (yes) goLandmark(L, s); };
  dlg.addEventListener('click', (e)=>{
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'yes') done(true); else if (act === 'no' || e.target === dlg) done(false);
  });
  dlg.addEventListener('cancel', (e)=>{ e.preventDefault(); done(false); });
  __root.appendChild(dlg);
  if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open','');
}
function goLandmark(L, s){
  CUR = {L, s};
  const isl = WORLD[L.id]; if (isl) flyTo(isl.x, isl.z, 12);
  if (s.assembled){ showStory(L, s, true); return; }
  if (s.solved >= L.pieces || s.story){ showStory(L, s, false); return; }
  startRound(L, s);
}
// Một lượt chơi: rút bộ câu mới theo số lần đã trượt, xoá đáp án cũ.
function startRound(L, s){
  s.qs = setFor(L, s.tries || 0);
  s.ans = {}; s.i = 0; s.solved = 0;
  renderQuest();
}
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
function renderQuest(){
  const {L, s} = CUR, q = s.qs[s.i];
  const n = s.qs.length;
  $('q-style').textContent = `${L.subIcon} ${L.subLabel}`;
  $('q-style').style.background = `linear-gradient(180deg,${L.accent}CC,${L.accent})`;
  $('q-name').textContent = L.name;
  $('q-step').textContent = `${L.subIcon} ${L.subLabel} · câu ${s.i+1}/${n} · cần đúng ${Math.ceil(n*PASS)}`;
  $('q-pips').innerHTML = Array.from({length:n}, (_,k)=>`<i class="${s.ans[s.qs[k].id]!==undefined ? (s.ans[s.qs[k].id]===s.qs[k].i?'on':'') : ''}"></i>`).join('');
  $('q-text').textContent = q.q;
  $('q-fb').textContent = ''; $('q-fb').className = 'fb';
  $('q-foot').innerHTML = '';
  const box = $('q-opts');
  box.innerHTML = '';
  q.a.forEach((txt, k)=>{
    const b = document.createElement('button');
    b.className = 'opt'; b.textContent = txt;
    b.onclick = ()=> answer(k, b);
    box.appendChild(b);
  });
  $('quest').classList.add('on');
}
// Chốt đáp án: hiện đúng/sai + đáp án + giải thích, kèm Hỏi AI và Tiếp. Không cho chọn lại.
function answer(k, btn){
  const {L, s} = CUR, q = s.qs[s.i];
  if (s.ans[q.id] !== undefined) return;
  s.ans[q.id] = k;
  const ok = k === q.i;
  const btns = $('q-opts').querySelectorAll('.opt');
  btns.forEach(b=> b.disabled = true);
  btn.classList.add(ok ? 'good' : 'bad');
  if (!ok) btns[q.i].classList.add('good');
  $('q-pips').innerHTML = Array.from({length:s.qs.length}, (_,n)=>`<i class="${s.ans[s.qs[n].id]!==undefined ? (s.ans[s.qs[n].id]===s.qs[n].i?'on':'') : ''}"></i>`).join('');
  const fb = $('q-fb');
  fb.className = 'fb' + (ok ? '' : ' bad');
  fb.innerHTML = `<div class="v1-verdict${ok?'':' no'}">${ok ? '✓ Đúng rồi!' : '✗ Chưa đúng'}</div>` +
    `<div class="v1-ans">Đáp án: <b>${esc(q.a[q.i])}</b> — ${esc(q.why)}</div>`;
  const last = s.i >= s.qs.length - 1;
  $('q-foot').innerHTML =
    (askAI ? `<button class="btn ai" id="v1-q-ai" type="button">🤖 Hỏi AI</button>` : '') +
    `<button class="btn" id="v1-q-next" type="button">${last ? 'Xem kết quả →' : 'Câu tiếp →'}</button>`;
  if ($('q-ai')) $('q-ai').onclick = ()=> askAI({ q: q.q, options: q.a, answer: q.i, why: q.why, subject: L.sub });
  $('q-next').onclick = ()=>{ s.i++; if (s.i >= s.qs.length) finishRound(); else renderQuest(); };
}
// Hết bộ: gửi cả lượt lên server chấm; đạt thì mở truyện, trượt thì cho chơi lại bộ mới.
async function finishRound(){
  const {L, s} = CUR;
  $('quest').classList.remove('on');
  let out = { gained: 0, correct: 0, total: s.qs.length, passed: false };
  try { out = await award('story', L.id, s.ans) || out; }
  catch (err){ tip(err.message || 'Không lưu được kết quả', 2600); return; }
  const correct = Number(out.correct) || 0, total = Number(out.total) || s.qs.length;
  if (out.passed || out.gained > 0){
    s.solved = L.pieces; s.i = L.pieces; s.story = true;
    renderBar(); refreshBadges();
    showStory(L, s, false);
    if (out.gained > 0) toastReward(`+${out.gained} điểm`);
    return;
  }
  // Trượt: nói rõ kết quả, không mở truyện, chơi lại sẽ là bộ câu khác.
  s.tries = Number(out.tries ?? s.tries + 1);   // server đã tăng lượt; dùng số của server
  $('s-kick').textContent = 'CHƯA ĐẠT';
  $('s-name').textContent = L.name;
  $('s-text').innerHTML = `Bạn đúng <b>${correct}/${total}</b> câu, cần <b>${Math.ceil(total*PASS)}</b> mới mở được bí mật. Lần sau bộ câu sẽ khác — cố lên nhé!`;
  $('s-ic').textContent = '💪';
  $('s-trea').innerHTML = 'Chưa có gì bị mất — bí mật vẫn ở đó chờ bạn.';
  $('s-go').textContent = 'Chơi lại';
  // s.tries đã là số lượt server trả ở trên — cộng thêm nữa là lệch bộ câu với server.
  $('s-go').onclick = ()=>{ $('story').classList.remove('on'); startRound(L, s); };
  $('s-close').onclick = ()=> $('story').classList.remove('on');
  $('story').classList.add('on');
}

/* ---------- câu chuyện + báu vật ---------- */
function showStory(L, s, already){
  s.story = true;
  $('s-kick').textContent = already ? 'ĐÃ MỞ KHOÁ' : 'MỞ KHOÁ CÂU CHUYỆN';
  $('s-name').textContent = L.name;
  $('s-text').innerHTML = L.secret;
  if (L.src) $('s-text').innerHTML += `<div style="margin-top:9px;font-size:9.5px;color:#7E8AA6;letter-spacing:.02em">Nguồn: ${L.src}</div>`;
  $('s-ic').textContent = L.treasure.ic;
  // Điểm câu chuyện do chính lượt đố đã được server chấm (finishRound) — ở đây chỉ hiện.
  $('s-trea').innerHTML = already ? 'Báu vật đã nhận.' : L.treasure.txt;
  $('s-go').textContent = s.assembled ? 'Xem bức tranh' : `Ghép bức tranh (${L.pieces}/${L.pieces})`;
  $('s-go').onclick = ()=> { $('story').classList.remove('on'); s.assembled ? openPaint(L, true) : openPaint(L, false); };
  $('s-close').onclick = ()=> $('story').classList.remove('on');
  $('story').classList.add('on');
}

/* ---------- bức tranh + quà đặc biệt ---------- */
/* Quà đặc biệt cuối mỗi địa danh: vật phẩm shop < 2000 điểm (không cộng XP) */
const SPECIAL = {
  v1: ['Bộ xếp hình Lego (550đ)','Tai nghe nhét tai (700đ)','Máy ảnh in ảnh mini (550đ)',
       'Bàn phím cơ mini (800đ)','Bộ màu nước chuyên nghiệp (1600đ)','Loa bluetooth mini (550đ)'],
  v2: ['Áo khoác tuỳ chọn (320đ)','Balo đi học (240đ)','Set vòng tay dễ thương (170đ)',
       'Bộ 3 cuốn truyện tranh (210đ)','Bộ flashcard tự làm (80đ)'],
};
/* Điểm khi hoàn thành bức tranh của mỗi địa danh */
const PAINT_XP = 20;
let paintSeq = 0;  // đánh số lần mở khung tranh: ảnh về muộn của lần trước bị bỏ
function openPaint(L, already){
  $('p-name').textContent = L.name;
  const cv = $('p-cv');
  drawPainting(cv, L);                 // hình vẽ tay: giữ làm fallback
  const seq = ++paintSeq;
  $('p-note').innerHTML = L.paintingNote || '';
  if (L.photo){
    const img = new Image();
    img.onload = ()=>{
      if (seq !== paintSeq) return;     // khung đã đóng/mở địa danh khác
      const c = cv.getContext('2d'), W = cv.width, H = cv.height;
      c.fillStyle = '#0d0a18'; c.fillRect(0,0,W,H);
      const s = Math.max(W/img.width, H/img.height);   // cover: phủ kín, crop giữa
      const w = img.width*s, h = img.height*s;
      c.drawImage(img, (W-w)/2, (H-h)/2, w, h);
      if (L.photoCredit)
        $('p-note').innerHTML += `<div style="margin-top:6px;font-size:9.5px;color:#7E8AA6">Ảnh: ${L.photoCredit} · ${L.photoLicense}</div>`;
    };
    img.src = L.photo;                 // lỗi ảnh → onload không chạy, giữ hình vẽ
  }
  if (already){
    $('p-trea').innerHTML = '<b>Quà đặc biệt đã nhận.</b>';
    $('p-ok').textContent = 'Đóng';
    $('p-ok').onclick = ()=> $('paint').classList.remove('on');
  } else {
    $('p-trea').innerHTML = `<b>+${PAINT_XP} điểm</b> · Quà đặc biệt: <b>${L.reward || (SPECIAL[REGION.id] || SPECIAL.v1)[0]}</b>`;
    $('p-ok').textContent = 'Nhận quà đặc biệt';
    $('p-ok').onclick = ()=>{
      ST[L.id].assembled = true;
      renderBar();
      $('paint').classList.remove('on');
      toastReward(L.reward || (SPECIAL[REGION.id] || SPECIAL.v1)[0]);
      claim('painting', L);
      if (LANDMARKS.every(x=>ST[x.id].assembled)) setTimeout(regionDone, 700);
    };
  }
  $('paint').classList.add('on');
}
function toastReward(txt){
  tip(`🏆 Đã nhận: ${txt}`, 2600);
}
function regionDone(){
  $('s-kick').textContent = 'HOÀN THÀNH VÙNG';
  $('s-name').textContent = REGION.name;
  $('s-text').innerHTML = `${LANDMARKS.length} địa danh, ${LANDMARKS.length} bức tranh, ${LANDMARKS.length} bí mật đã mở. Vùng đất này không còn gì bị giấu nữa.`;
  $('s-ic').textContent = '🏅';
  $('s-trea').innerHTML = `Tổng cả vùng: <b>${LANDMARKS.length*30 + LANDMARKS.length*PAINT_XP} điểm</b> + ${LANDMARKS.length} quà nhỏ + ${LANDMARKS.length} quà đặc biệt`;
  $('s-go').textContent = 'Đóng';
  $('s-go').onclick = ()=> $('story').classList.remove('on');
  $('s-close').style.display = 'none';
  $('story').classList.add('on');
}

/* ---------- vẽ tranh bí ẩn ---------- */
function drawPainting(cv, L){
  const c = cv.getContext('2d'), W = cv.width, H = cv.height;
  c.clearRect(0,0,W,H);
  const sky = c.createLinearGradient(0,0,0,H);
  sky.addColorStop(0,'#1c1636'); sky.addColorStop(1,'#3a2c4e');
  c.fillStyle = sky; c.fillRect(0,0,W,H);
  if (L.id==='sondoong'){
    // vách hang bao quanh khung hình
    c.fillStyle='#0A0910'; c.fillRect(0,0,W,H);
    // vòm hang: parabola mở xuống, đỉnh ở trên
    c.fillStyle='#4E544E';
    c.beginPath();
    c.moveTo(0,H);
    c.quadraticCurveTo(W*0.5,-H*0.55,W,H);
    c.closePath(); c.fill();
    // khoang tối bên trong
    c.fillStyle='#08060B';
    c.beginPath();
    c.moveTo(W*0.06,H);
    c.quadraticCurveTo(W*0.5,H*0.02,W*0.94,H);
    c.closePath(); c.fill();
    // thạch nhũ treo từ vòm
    for(let i=0;i<14;i++){
      const t=i/13, x=W*(0.10+t*0.80);
      const archY = H*0.5 - Math.sin(Math.PI*t)*H*0.52 + H*0.06;
      const h = 18 + ((i*37)%46);
      c.fillStyle = i%2 ? '#8E9A96' : '#77837F';
      c.beginPath(); c.moveTo(x-5,archY); c.lineTo(x+5,archY); c.lineTo(x,archY+h); c.closePath(); c.fill();
    }
    // măng đá mọc lên từ nền
    for(let i=0;i<9;i++){
      const x=W*(0.14+i*0.09), h=14+((i*29)%34);
      c.fillStyle = i%2 ? '#7C8884' : '#69746F';
      c.beginPath(); c.moveTo(x-7,H-30); c.lineTo(x+7,H-30); c.lineTo(x,H-30-h); c.closePath(); c.fill();
    }
    // hai vệt nắng từ giếng trời
    [[0.36,0.10],[0.66,0.13]].forEach(([cx,w])=>{
      const g2=c.createLinearGradient(cx*W,0,cx*W+W*0.06,H);
      g2.addColorStop(0,'rgba(255,238,190,.75)'); g2.addColorStop(1,'rgba(255,238,190,0)');
      c.fillStyle=g2;
      c.beginPath(); c.moveTo(cx*W-w*W,0); c.lineTo(cx*W+w*W,0);
      c.lineTo(cx*W+w*W+W*0.10,H); c.lineTo(cx*W-w*W+W*0.04,H); c.closePath(); c.fill();
    });
    // khu rừng non dưới ánh nắng
    for(let i=0;i<16;i++){
      const x=W*(0.26+i*0.032), y=H*0.90, h=22+((i*41)%34);
      c.fillStyle = i%2 ? '#2E6B3C' : '#3A7F4A';
      c.beginPath(); c.moveTo(x-6,y); c.lineTo(x+6,y); c.lineTo(x,y-h); c.closePath(); c.fill();
    }
    // nền hang
    c.fillStyle='#1B1A16'; c.fillRect(0,H*0.90,W,H*0.10);
  } else if (L.id==='sapa'){
    for(let i=0;i<40;i++){ const x=(i*97)%W, y=H*0.30+((i*57)%(H*0.6));
      c.fillStyle=`rgba(180,200,190,${0.10+((i*7)%5)/40})`; c.beginPath(); c.ellipse(x,y,26,12,(i%7)/7,0,7); c.fill(); }
    for(let i=0;i<7;i++){
      const x=W*0.14+i*W*0.12, y=H*0.62+((i*31)%40);
      c.fillStyle='#5b655c'; c.beginPath(); c.roundRect(x,y,58,32,7); c.fill();
      c.strokeStyle=`rgba(150,235,205,${0.55+((i*3)%3)/8})`; c.lineWidth=2.2;
      c.beginPath(); c.moveTo(x+9,y+20); c.lineTo(x+22,y+20); c.lineTo(x+22,y+11); c.lineTo(x+38,y+11); c.lineTo(x+38,y+22); c.lineTo(x+50,y+22); c.stroke();
      c.beginPath(); c.arc(x+45,y+9,6,0,6.28); c.stroke();
    }
  } else if (L.id==='thanhho'){
    c.fillStyle='#2b2232'; c.fillRect(0,H*0.42,W,H);
    // tường đá với mạch vữa rõ
    for(let row=0;row<5;row++){
      for(let col=0;col<10;col++){
        const w=W/10, h=H*0.11, x=col*w+(row%2?w/2:0), y=H*0.34+row*h;
        c.fillStyle=row%2?'#8C7A5E':'#96835F';
        c.fillRect(x+2,y+2,w-4,h-4);
      }
    }
    // cổng vòm
    c.fillStyle='#120e16'; c.beginPath();
    c.moveTo(W*0.42,H*0.90); c.lineTo(W*0.42,H*0.52);
    c.quadraticCurveTo(W*0.5,H*0.36,W*0.58,H*0.52); c.lineTo(W*0.58,H*0.90); c.closePath(); c.fill();
    // bóng chiều
    const sh=c.createLinearGradient(0,0,W,0); sh.addColorStop(0,'rgba(255,200,120,.18)'); sh.addColorStop(1,'rgba(255,200,120,0)');
    c.fillStyle=sh; c.fillRect(0,0,W,H);
  } else if (L.id==='ghenh'){
    const sea=c.createLinearGradient(0,H*0.5,0,H); sea.addColorStop(0,'#2f7f96'); sea.addColorStop(1,'#123243');
    c.fillStyle=sea; c.fillRect(0,H*0.5,W,H*0.5);
    for(let r=0;r<6;r++){
      for(let k=0;k<9;k++){
        const x=W*0.06+k*W*0.105, y=H*0.52+r*H*0.075;
        c.fillStyle = (r+k)%2?'#3c4247':'#474e54';
        c.beginPath();
        for(let s=0;s<6;s++){ const a=Math.PI/6+s*Math.PI/3;
          const px=x+Math.cos(a)*26, py=y+Math.sin(a)*11;
          s?c.lineTo(px,py):c.moveTo(px,py); }
        c.closePath(); c.fill();
        c.strokeStyle='rgba(255,255,255,.14)'; c.lineWidth=1; c.stroke();
      }
    }
    c.fillStyle='rgba(255,255,255,.5)';
    for(let i=0;i<18;i++){ c.beginPath(); c.arc(W*0.2+((i*61)%(W*0.6)), H*0.6+((i*37)%(H*0.3)), 2.5,0,6.28); c.fill(); }
  } else if (L.id==='babie'){
    const sky2=c.createLinearGradient(0,0,0,H);
    sky2.addColorStop(0,'#2A2440'); sky2.addColorStop(0.52,'#5E4A6E'); sky2.addColorStop(0.62,'#B07A72');
    sky2.addColorStop(0.63,'#3D97AE'); sky2.addColorStop(1,'#0F3543');
    c.fillStyle=sky2; c.fillRect(0,0,W,H);
    const WL = H*0.60;
    const mts = [[0.10,0.30],[0.22,0.40],[0.35,0.26],[0.50,0.42],[0.64,0.30],[0.78,0.38],[0.91,0.24]];
    mts.forEach(([cx,hh],i)=>{
      const x=cx*W, h=hh*H, bw=W*0.05;
      const g3=c.createLinearGradient(0,WL-h,0,WL);
      g3.addColorStop(0,'#8A9A94'); g3.addColorStop(1,'#37463F');
      c.fillStyle=g3;
      c.beginPath();
      c.moveTo(x-bw*2.0, WL+10);
      c.quadraticCurveTo(x-bw*1.1, WL-h*0.55, x-bw*0.3, WL-h*0.9);
      c.quadraticCurveTo(x, WL-h*1.02, x+bw*0.5, WL-h*0.82);
      c.quadraticCurveTo(x+bw*1.2, WL-h*0.4, x+bw*2.1, WL+10);
      c.closePath(); c.fill();
      c.fillStyle='rgba(52,92,58,.5)';
      c.beginPath(); c.ellipse(x,WL+6,bw*1.9,H*0.03,0,0,6.28); c.fill();
    });
    c.globalAlpha=0.20;
    mts.forEach(([cx,hh])=>{ const x=cx*W,h=hh*H,bw=W*0.05;
      c.fillStyle='#9AA9A2';
      c.beginPath(); c.moveTo(x-bw*1.9,WL); c.lineTo(x+bw*1.9,WL);
      c.lineTo(x+bw*0.6,WL+h*0.5); c.closePath(); c.fill(); });
    c.globalAlpha=1;
    c.strokeStyle='rgba(220,245,255,.28)'; c.lineWidth=1.6;
    for(let i=0;i<6;i++){ const y=WL+18+i*H*0.06;
      c.beginPath(); c.moveTo(W*0.12, y); c.lineTo(W*0.55, y); c.stroke();
      c.beginPath(); c.moveTo(W*0.62, y+H*0.02); c.lineTo(W*0.90, y+H*0.02); c.stroke(); }
    const bx=W*0.30, by=WL+H*0.16;
    c.fillStyle='#6B4A2A'; c.beginPath();
    c.moveTo(bx-40,by); c.quadraticCurveTo(bx,by+14,bx+40,by); c.lineTo(bx+30,by-6); c.lineTo(bx-30,by-6); c.closePath(); c.fill();
    c.fillStyle='#D9CBB0'; c.fillRect(bx-4,by-34,4,28);
    c.fillStyle='#C2B49A'; c.beginPath(); c.moveTo(bx-26,by-8); c.lineTo(bx-2,by-26); c.lineTo(bx-2,by-8); c.closePath(); c.fill();
  } else if (L.id==='v2dongvan'){
    // cao nguyên đá: trời xám lạnh, các sống đá xám xanh cắt ngang, hốc nước nhỏ
    const gr = c.createLinearGradient(0,0,0,H);
    gr.addColorStop(0,'#5D6B78'); gr.addColorStop(0.55,'#8E9AA0'); gr.addColorStop(1,'#B9BDB4');
    c.fillStyle = gr; c.fillRect(0,0,W,H);
    c.fillStyle = '#7E898C';
    for (let i=0;i<6;i++){
      const x = W*(0.05 + i*0.18), hh = H*(0.30 + (i%3)*0.14);
      c.beginPath(); c.moveTo(x-W*0.10,H); c.lineTo(x,H-hh); c.lineTo(x+W*0.10,H); c.closePath(); c.fill();
    }
    c.fillStyle = '#98A29F';
    c.beginPath(); c.moveTo(0,H*0.82); c.quadraticCurveTo(W*0.5,H*0.70,W,H*0.84); c.lineTo(W,H); c.lineTo(0,H); c.fill();
    c.fillStyle = '#2F6E72';
    for (let i=0;i<3;i++){ c.beginPath(); c.ellipse(W*(0.24+i*0.26), H*(0.90+i*0.015), W*0.055, H*0.014, 0, 0, 6.28); c.fill(); }
  } else if (L.id==='v2mapileng'){
    // đèo bám vách: vách tối bên trái, đường trắng băng ngang, sông ngọc dưới vực
    const gr = c.createLinearGradient(0,0,0,H);
    gr.addColorStop(0,'#3B4350'); gr.addColorStop(1,'#6E7168');
    c.fillStyle = gr; c.fillRect(0,0,W,H);
    c.fillStyle = '#2C3335';
    c.beginPath(); c.moveTo(0,0); c.lineTo(W*0.52,0); c.lineTo(W*0.28,H*0.66); c.lineTo(0,H); c.fill();
    c.fillStyle = '#2FAE9A';
    c.beginPath(); c.ellipse(W*0.68,H*0.80,W*0.32,H*0.13,-0.05,0,6.28); c.fill();
    c.strokeStyle = '#C4C0B4'; c.lineWidth = Math.max(5, H*0.035); c.lineCap = 'round';
    c.beginPath(); c.moveTo(W*0.02,H*0.62);
    c.bezierCurveTo(W*0.24,H*0.54,W*0.34,H*0.44,W*0.52,H*0.50);
    c.bezierCurveTo(W*0.68,H*0.56,W*0.76,H*0.46,W*0.98,H*0.40); c.stroke();
    c.strokeStyle = '#8C8A80'; c.lineWidth = Math.max(2, H*0.012);
    c.beginPath(); c.moveTo(W*0.04,H*0.66); c.bezierCurveTo(W*0.28,H*0.58,W*0.36,H*0.47,W*0.53,H*0.54); c.stroke();
  } else if (L.id==='v2lungcu'){
    // đỉnh núi Rồng lúc bình minh: cột bát giác + cờ đỏ, bậc đá xoắn
    const gr = c.createLinearGradient(0,0,0,H);
    gr.addColorStop(0,'#1C1636'); gr.addColorStop(0.62,'#7A4C5E'); gr.addColorStop(1,'#E3A277');
    c.fillStyle = gr; c.fillRect(0,0,W,H);
    c.fillStyle = '#3E4A3E';
    c.beginPath(); c.moveTo(0,H); c.quadraticCurveTo(W*0.5,H*0.34,W,H); c.lineTo(W,H); c.fill();
    c.fillStyle = '#A8A296';
    c.beginPath(); c.ellipse(W*0.5,H*0.56,W*0.20,H*0.035,0,0,6.28); c.fill();
    c.fillStyle = '#9A958A'; c.fillRect(W*0.46,H*0.44,W*0.08,H*0.13);
    c.fillStyle = '#B8745A'; c.fillRect(W*0.485,H*0.24,W*0.03,H*0.21);
    c.fillStyle = '#FFFFE8'; c.beginPath(); c.arc(W*0.5,H*0.24,W*0.02,0,6.28); c.fill();
    // lá cờ đỏ sao vàng
    c.fillStyle = '#DA251D';
    c.beginPath(); c.moveTo(W*0.515,H*0.225); c.lineTo(W*0.66,H*0.235); c.lineTo(W*0.515,H*0.315); c.fill();
    c.fillStyle = '#FFFF00'; c.beginPath(); c.arc(W*0.548,H*0.263,W*0.009,0,6.28); c.fill();
    c.strokeStyle = '#A79F90'; c.lineWidth = Math.max(2, H*0.008);
    for (let i=0;i<18;i++){
      const t = i/18, a = -1.0 + t*2.4;
      const x = W*0.5 + Math.cos(a)*W*(0.30 - t*0.06), y = H*0.92 - t*H*0.34;
      c.beginPath(); c.moveTo(x-W*0.03,y); c.lineTo(x+W*0.03,y-H*0.012); c.stroke();
    }
  } else if (L.id==='v2vuong'){
    // dinh đá xanh hai tầng mái ngói, sân đá rộng, bể nước phía sau
    const gr = c.createLinearGradient(0,0,0,H);
    gr.addColorStop(0,'#2A2430'); gr.addColorStop(1,'#6A5B4C');
    c.fillStyle = gr; c.fillRect(0,0,W,H);
    c.fillStyle = '#5E5A50'; c.fillRect(0,H*0.78,W,H*0.22);
    c.fillStyle = '#7C8A80'; c.fillRect(W*0.16,H*0.46,W*0.68,H*0.32);
    c.fillStyle = '#C9BCA0'; c.fillRect(W*0.16,H*0.585,W*0.68,H*0.016);
    c.fillStyle = '#6B4A3A';
    c.beginPath(); c.moveTo(W*0.13,H*0.47); c.lineTo(W*0.50,H*0.36); c.lineTo(W*0.87,H*0.47); c.fill();
    c.beginPath(); c.moveTo(W*0.16,H*0.46); c.lineTo(W*0.32,H*0.40); c.lineTo(W*0.48,H*0.46); c.fill();
    c.fillStyle = '#0B0D0C'; c.fillRect(W*0.465,H*0.62,W*0.07,H*0.16);
    c.fillStyle = '#8C8578';
    for (let i=0;i<4;i++) c.fillRect(W*(0.22+i*0.15),H*0.66,W*0.10,H*0.012);
    c.fillStyle = '#2FA9B4'; c.fillRect(W*0.06,H*0.72,W*0.22,H*0.016);
  } else if (L.id==='v2saphin'){
    // bãi đá Sà Phìn: đá tai mèo lởm chởm, hố sụt tối, vũng nước trong hang
    const gr = c.createLinearGradient(0,0,0,H);
    gr.addColorStop(0,'#4A5560'); gr.addColorStop(1,'#A2A8A6');
    c.fillStyle = gr; c.fillRect(0,0,W,H);
    c.fillStyle = '#666F73';
    for (let i=0;i<16;i++){
      const x = W*((i*37)%100)/100, y = H*(0.55 + ((i*53)%45)/100);
      const w = W*(0.04 + ((i*29)%10)/220), h = H*(0.05 + ((i*17)%10)/180);
      c.beginPath(); c.moveTo(x,y-h); c.lineTo(x+w,y+h*0.6); c.lineTo(x-w,y+h*0.5); c.fill();
    }
    // hố sụt
    c.fillStyle = '#15191A';
    c.beginPath(); c.ellipse(W*0.68,H*0.78,W*0.14,H*0.10,0,0,6.28); c.fill();
    c.strokeStyle = '#7C8488'; c.lineWidth = Math.max(3, H*0.014);
    c.beginPath(); c.ellipse(W*0.68,H*0.74,W*0.15,H*0.055,0,0,6.28); c.stroke();
    // vũng nước trong hang
    c.fillStyle = '#2F6E72';
    c.beginPath(); c.ellipse(W*0.28,H*0.82,W*0.09,H*0.025,0,0,6.28); c.fill();
  } else if (L.id==='v4culaocham' || L.id==='v4condao' || L.id==='v4lyson' || L.id==='v4phuquoc' || L.id==='v4nhathang'){
    // Vùng 4: biển trời chuyển màu + các đảo in bóng, mỗi địa danh một nét riêng.
    const sea = c.createLinearGradient(0,0,0,H);
    if (L.id==='v4condao'){ sea.addColorStop(0,'#12203A'); sea.addColorStop(.55,'#24405E'); sea.addColorStop(1,'#0E2A38'); }
    else if (L.id==='v4lyson'){ sea.addColorStop(0,'#5E3A2A'); sea.addColorStop(.5,'#B7784A'); sea.addColorStop(1,'#3E6172'); }
    else if (L.id==='v4phuquoc'){ sea.addColorStop(0,'#2A4E7A'); sea.addColorStop(.45,'#8FC6D9'); sea.addColorStop(1,'#EFE3C4'); }
    else if (L.id==='v4nhathang'){ sea.addColorStop(0,'#7FD2E8'); sea.addColorStop(.55,'#3E9FC4'); sea.addColorStop(1,'#14536E'); }
    else { sea.addColorStop(0,'#2E6E86'); sea.addColorStop(.5,'#57A9B4'); sea.addColorStop(1,'#0F3F52'); }
    c.fillStyle = sea; c.fillRect(0,0,W,H);
    // đảo: khối xanh xám in trên đường chân trời, số lượng theo địa danh
    const n = (L.id==='v4nhathang' ? 9 : (L.id==='v4phuquoc' ? 4 : (L.id==='v4condao' ? 6 : 8)));
    c.fillStyle = L.id==='v4lyson' ? '#4A3A2E' : '#2C4A4E';
    for (let i=0;i<n;i++){
      const x = W*(0.10 + i*(0.80/Math.max(1,n-1)));
      const w = W*(0.10 + ((i*17)%7)/90), h = H*(0.10 + ((i*29)%9)/70);
      c.beginPath(); c.moveTo(x - w, H*0.62);
      c.quadraticCurveTo(x, H*0.62 - h, x + w, H*0.62);
      c.closePath(); c.fill();
    }
    if (L.id==='v4lyson'){
      // miệng núi lửa: vành cong + ruộng tỏi kẻ hàng
      c.strokeStyle = '#F0C089'; c.lineWidth = Math.max(3, H*0.012);
      c.beginPath(); c.ellipse(W*0.5, H*0.56, W*0.22, H*0.055, 0, 0, 6.28); c.stroke();
      c.fillStyle='#2A1D18'; c.beginPath(); c.ellipse(W*0.5,H*0.56,W*0.18,H*0.04,0,0,6.28); c.fill();
      for (let r=0;r<5;r++){
        c.fillStyle = r%2 ? '#8A4F38' : '#5E9B4C';
        c.fillRect(W*0.12, H*(0.72 + r*0.05), W*0.76, H*0.028);
      }
    } else {
      // sóng: các vạch sáng mảnh, dày dần về phía trước
      for (let r=0;r<9;r++){
        const y = H*(0.66 + r*0.038);
        c.strokeStyle = `rgba(230,250,255,${0.10 + r*0.045})`; c.lineWidth = Math.max(1.5, H*0.004);
        c.beginPath();
        for (let x=0;x<=W;x+=W/16) c.lineTo(x, y + Math.sin((x/W)*7 + r)*H*0.008);
        c.stroke();
      }
      // bãi cát / rạn san hô ở mép trước
      if (L.id==='v4phuquoc' || L.id==='v4condao'){
        c.fillStyle = '#F2E7C8';
        c.beginPath(); c.moveTo(0,H); c.lineTo(0,H*0.82);
        c.quadraticCurveTo(W*0.5,H*0.72,W,H*0.86); c.lineTo(W,H); c.closePath(); c.fill();
        if (L.id==='v4condao'){   // rùa biển trên cát
          c.fillStyle='#3F5A3C';
          c.beginPath(); c.ellipse(W*0.34,H*0.87,W*0.07,H*0.035,0,0,6.28); c.fill();
          for (const dx of [-0.09,-0.06,0.06,0.09]){
            c.beginPath(); c.ellipse(W*(0.34+dx),H*0.885,W*0.022,H*0.012,0,0,6.28); c.fill();
          }
          c.beginPath(); c.ellipse(W*0.34,H*0.845,W*0.016,H*0.014,0,0,6.28); c.fill();
        }
      } else {
        // san hô: cụm chấm màu dưới mép nước
        const coral = ['#F08A7A','#E9B26B','#C98AD9','#F2D06B'];
        for (let i=0;i<26;i++){
          c.fillStyle = coral[i%4];
          const x = W*((i*37)%100)/100, y = H*(0.88 + ((i*53)%10)/160);
          c.beginPath(); c.arc(x, y, H*(0.008 + ((i*13)%5)/260), 0, 6.28); c.fill();
        }
      }
    }
  } else {
    // bàu trắng
    const sand=c.createLinearGradient(0,0,0,H); sand.addColorStop(0,'#6c86b8'); sand.addColorStop(1,'#e8dfc6');
    c.fillStyle=sand; c.fillRect(0,0,W,H);
    c.fillStyle='#4f95b5'; c.beginPath(); c.ellipse(W*0.5,H*0.62,W*0.34,H*0.18,0,0,6.28); c.fill();
    c.fillStyle='#f2ead7'; c.beginPath(); c.ellipse(W*0.5,H*0.60,W*0.36,H*0.10,0,0,6.28); c.fill();
    c.fillStyle='#5aa0be'; c.beginPath(); c.ellipse(W*0.5,H*0.66,W*0.33,H*0.14,0,0,6.28); c.fill();
    c.fillStyle='#f7f0de'; c.beginPath(); c.ellipse(W*0.26,H*0.80,W*0.30,H*0.13,-0.08,0,6.28); c.fill();
    c.fillStyle='#efe6d0'; c.beginPath(); c.ellipse(W*0.76,H*0.84,W*0.28,H*0.12,0.06,0,6.28); c.fill();
    c.fillStyle='#d8cbb2'; c.beginPath(); c.ellipse(W*0.5,H*0.70,W*0.004+H*0.006,H*0.12,0,0,6.28); c.fill();
  }
  // khung tối nhẹ
  const vg=c.createRadialGradient(W/2,H/2,H*0.35,W/2,H/2,H*0.95);
  vg.addColorStop(0,'rgba(0,0,0,0)'); vg.addColorStop(1,'rgba(0,0,0,.55)');
  c.fillStyle=vg; c.fillRect(0,0,W,H);
}
LANDMARKS.forEach((L,k)=>{ L.reward = (SPECIAL[REGION.id] || SPECIAL.v1)[k % (SPECIAL[REGION.id] || SPECIAL.v1).length]; });
// paintingNote nằm trong js/vung-data.js theo từng địa danh (vùng 1 và vùng 2 khác nhau).

renderBar();

/* ============================================================
   THREE.JS
   ============================================================ */
const THREE_V = '0.170.0';
let THREE, OrbitControls, renderer, scene, camera, controls, raycaster, pointer;
const WORLD = {};   // id -> {group, x, z, labelEl, badge}
let LABELS = null;  // lớp DOM chứa tên địa danh (neo theo phép chiếu 3D→2D)
let ANIM = [];
// Vòng vẽ tách khỏi boot để app tắt khi rời màn Bản đồ (không thì WebGL pin CPU cả app).
let LOOP = null;
let wantLoop = true;   // boot() chạy sau khi three.js tải xong; nếu user rời màn trước đó thì đừng bật lại
function start(){ wantLoop = true; if (renderer && LOOP) renderer.setAnimationLoop(LOOP); }
function stop(){ wantLoop = false; if (renderer) renderer.setAnimationLoop(null); }

(async () => {
  try {
    THREE = await import(`https://cdn.jsdelivr.net/npm/three@${THREE_V}/build/three.module.js`);
    ({ OrbitControls } = await import(`https://cdn.jsdelivr.net/npm/three@${THREE_V}/examples/jsm/controls/OrbitControls.js`));
    boot();
  } catch (err) {
    // Offline hoặc mạng chặn CDN: hiện danh sách địa danh bằng chữ, không để trắng màn.
    $('loading').innerHTML = `<div class="lw"><p style="color:#FFB3C4;text-align:center;line-height:1.6">
      Không tải được bản đồ 3D.<br>Kiểm tra mạng rồi mở lại nhé.</p></div>`;
    setTimeout(()=>{ const el=$('loading'); if(el) el.style.display='none'; }, 2600);
    console.error(err);
  }
})();

/* ---------- noise ---------- */
function hash2(x,y){ const s=Math.sin(x*127.1+y*311.7)*43758.5453; return s-Math.floor(s); }
function vnoise(x,y){
  const xi=Math.floor(x), yi=Math.floor(y), xf=x-xi, yf=y-yi;
  const u=xf*xf*(3-2*xf), v=yf*yf*(3-2*yf);
  const a=hash2(xi,yi), b=hash2(xi+1,yi), c=hash2(xi,yi+1), d=hash2(xi+1,yi+1);
  return a*(1-u)*(1-v)+b*u*(1-v)+c*(1-u)*v+d*u*v;
}
function fbm(x,y,oct){
  let f=0, amp=.5, s=1;
  for(let i=0;i<oct;i++){ f+=amp*vnoise(x*s,y*s); s*=2.03; amp*=.5; }
  return f;
}

/* ---------- địa hình vùng ---------- */
const R_REG = 26, TOP_Y = 3.4;
// Vùng 4 là quần đảo: mực nước = SEA_Y, mọi địa danh nằm trên đảo riêng nhô lên khỏi mặt biển.
const SEA_Y = TOP_Y - 2.4;
const SEA_WAVE = { mat: null };                // shader mặt nước (sóng + nông sâu + bọt)
const ISLES = [];                              // đảo đã dựng (toạ độ thế giới) → nướng bản đồ bờ
let ISLE_OFF = { x: 0, z: 0 };                 // offset địa danh đang dựng, để quy đảo về toạ độ thế giới
const IS_ARCH = () => REGION.id === 'v4';
function baseH(x,z){
  if (IS_ARCH()) return SEA_Y;
  return TOP_Y + (fbm(x*0.085+3.1, z*0.085-1.7, 4) - 0.46) * 3.4;
}
LANDMARKS.forEach(L=>{ L.padY = baseH(L.x, L.z); });
// Đảo chính cao hơn mực nước; địa danh đặt trên đỉnh đảo.
if (IS_ARCH()) LANDMARKS.forEach(L=>{ L.padY = SEA_Y + 1.05; });
function terrainH(x,z){
  let h = baseH(x,z);
  for (const L of LANDMARKS){
    const dd = Math.hypot(x-L.x, z-L.z);
    if (dd < L.pad){
      const t = dd/L.pad, k = t*t*(3-2*t);
      h = L.padY*(1-k) + h*k;
    }
  }
  if (IS_ARCH()) return h;
  const d = Math.hypot(x,z)/R_REG;
  const edge = Math.min(1, Math.max(0,(1-d)/0.12));
  return TOP_Y + (h-TOP_Y)*edge;
}

/* ---------- vật liệu ---------- */
const MAT = {};
function initMats(){
  MAT.rock   = new THREE.MeshLambertMaterial({color:0x7C8B8A});
  MAT.rockDk = new THREE.MeshLambertMaterial({color:0x5E6E6E});
  MAT.rockWm = new THREE.MeshLambertMaterial({color:0x8A7A5E});
  MAT.stone  = new THREE.MeshLambertMaterial({color:0x8E9A96});
  MAT.basalt = new THREE.MeshLambertMaterial({color:0x3E444A});
  MAT.sand   = new THREE.MeshLambertMaterial({color:0xF0E4C4});
  MAT.leaf   = new THREE.MeshLambertMaterial({color:0x3F8F55});
  MAT.leafDk = new THREE.MeshLambertMaterial({color:0x2E7048});
  MAT.wood   = new THREE.MeshLambertMaterial({color:0x6B4A2A});
  MAT.water  = new THREE.MeshPhongMaterial({color:0x2C93AE, transparent:true, opacity:.82,
                 shininess:150, specular:0xC6F2FF});
}

/* ---------- khối 3D từng địa danh ---------- */
function buildSonDoong(){
  const g = new THREE.Group();
  // khối núi đá vôi: cầu bị đẩy đỉnh nhọn, cạnh nhiều, màu xám lam
  const massif = new THREE.Group();
  const peaks = [
    [3.4, 4.6,  0.5, 0.1,-2.9, 1.3],
    [2.7, 5.2, -3.9, 0.2,-1.6, 3.7],
    [2.6, 4.8,  4.3, 0.3,-1.1, 5.1],
    [2.3, 4.2,  0.2, 0.1,-4.9, 7.9],
  ];
  peaks.forEach(([r,h,px,py,pz,seed])=>{
    const m = makeKarstPeak(r,h,seed); m.position.set(px,py,pz); massif.add(m);
  });
  // đá tảng lởm chởm bám bề mặt núi (kết cấu đá vôi)
  const boulderMat = new THREE.MeshLambertMaterial({color:0x66757A});
  const boulderMat2 = new THREE.MeshLambertMaterial({color:0x556467});
  for (let i=0;i<34;i++){
    const pk = peaks[i % peaks.length];
    const [r, h, px, py, pz] = pk;
    const u = Math.random()*6.283, vv = 0.15 + Math.random()*0.72;
    const ny = Math.cos(Math.PI*vv*0.85), rad = Math.sin(Math.PI*vv*0.85);
    if (ny < -0.05) continue;
    const sz2 = 0.30 + Math.random()*0.52;
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(sz2, 0), i%2? boulderMat : boulderMat2);
    b.position.set(px + Math.cos(u)*rad*r*0.72, py + ny*h*0.5-0.2, pz + Math.sin(u)*rad*r*0.72);
    b.rotation.set(Math.random()*3, Math.random()*3, Math.random()*3);
    b.scale.set(1, 0.75 + Math.random()*0.5, 0.9);
    massif.add(b);
  }
  g.add(massif);

  // cửa hang: khoét tối trên mặt trước khối chính (mặt tiền ở z≈1.9)
  const MOUTH = {x:0.5, y:1.95, z:1.86, r:2.05};
  const hole = new THREE.Mesh(new THREE.CircleGeometry(MOUTH.r, 30),
    new THREE.MeshBasicMaterial({color:0x07050A}));
  hole.position.set(MOUTH.x, MOUTH.y, MOUTH.z);
  g.add(hole);
  // vành đá lởm chởm quanh cửa: các tảng icosahedron xếp vòng
  const rimMat = new THREE.MeshLambertMaterial({color:0x6E7D7E});
  for (let i=0;i<16;i++){
    const a = Math.PI*(0.02 + (i/15)*0.96);   // nửa trên
    const rr = MOUTH.r + 0.20 + (i%3)*0.10;
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.52 + (i%4)*0.12, 1), rimMat);
    b.position.set(MOUTH.x + Math.cos(a)*rr, MOUTH.y + Math.sin(a)*rr, MOUTH.z + 0.02 + (i%2)*0.14);
    b.rotation.set(i*0.7, i*1.1, i*0.5);
    b.scale.set(1, 0.85 + (i%3)*0.18, 0.9);
    g.add(b);
  }
  // hai bên mép cửa chạy xuống nền
  [-1, 1].forEach((sx, si)=>{
    for (let j=0;j<5;j++){
      const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55 - j*0.05, 1), rimMat);
      b.position.set(MOUTH.x + sx*(MOUTH.r + 0.22 + j*0.05), MOUTH.y - 0.42 - j*0.68,
                     MOUTH.z + 0.02 + (j%2)*0.12);
      b.rotation.set(0.6+j, 1.2+j*0.7, si+j*0.4);
      b.scale.set(0.95, 1.05, 0.9);
      g.add(b);
    }
  });
  // nền hang tối
  const floor = new THREE.Mesh(new THREE.CircleGeometry(MOUTH.r*1.5, 26), new THREE.MeshBasicMaterial({color:0x08060C}));
  floor.rotation.x = -Math.PI/2; floor.position.set(MOUTH.x, 0.67, MOUTH.z - 0.9); g.add(floor);

  // thạch nhũ treo ở mép trên cửa
  for (let i=0;i<8;i++){
    const t = (i/7-0.5), h = 0.45 + (i%3)*0.32;
    const st = new THREE.Mesh(new THREE.ConeGeometry(0.13 + (i%2)*0.06, h, 8),
      new THREE.MeshLambertMaterial({color:0xC6D2D0, emissive:0x2a3230}));
    const a = Math.PI*(0.12 + (i/7)*0.76);
    st.position.set(MOUTH.x + Math.cos(a)*(MOUTH.r-0.1), MOUTH.y + Math.sin(a)*(MOUTH.r-0.15) - h*0.45, MOUTH.z + 0.10);
    st.rotation.x = Math.PI;
    g.add(st);
  }
  // măng đá mọc từ nền
  for (let i=0;i<5;i++){
    const t = (i/4-0.5), h = 0.40 + (i%3)*0.24;
    const st = new THREE.Mesh(new THREE.ConeGeometry(0.17, h, 8),
      new THREE.MeshLambertMaterial({color:0xAFBDBC, emissive:0x222a29}));
    st.position.set(MOUTH.x + t*2.3, 0.66 + h/2, MOUTH.z - 0.55 + Math.abs(t)*0.2);
    g.add(st);
  }
  // vệt nắng từ giếng trời
  for (let i=0;i<2;i++){
    const shaft = new THREE.Mesh(new THREE.ConeGeometry(0.55, 6.4, 12, 1, true),
      new THREE.MeshBasicMaterial({color:0xFFF0C0, transparent:true, opacity:.16, side:THREE.DoubleSide,
        depthWrite:false, blending:THREE.AdditiveBlending}));
    shaft.position.set(i? 1.15 : -1.0, 5.0, i? -1.6 : -3.0);
    shaft.rotation.z = i? -0.13 : 0.16;
    g.add(shaft);
    ANIM.push({o:shaft, kind:'shaft', phase:i});
  }
  // rừng non mọc trong hang
  for (let i=0;i<7;i++){
    const t = (i/6-0.5), h = 0.28 + ((i*37)%40)/100;
    const tr = new THREE.Mesh(new THREE.ConeGeometry(0.14, h, 7), i%2? MAT.leaf : MAT.leafDk);
    tr.position.set(MOUTH.x + t*2.4, 0.66 + h/2, MOUTH.z - 0.5 - Math.abs(t)*0.5);
    g.add(tr);
  }
  return g;
}

function carveTexture(){
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 128;
  const c = cv.getContext('2d');
  c.fillStyle = '#565E55'; c.fillRect(0,0,128,128);
  c.strokeStyle = 'rgba(150,235,205,.85)'; c.lineWidth = 3; c.lineCap = 'round';
  // bậc thang
  c.beginPath(); c.moveTo(16,96); c.lineTo(16,72); c.lineTo(38,72); c.lineTo(38,50);
  c.lineTo(60,50); c.lineTo(60,30); c.stroke();
  // vòng tròn mặt trời
  c.beginPath(); c.arc(96,44,17,0,6.28); c.stroke();
  c.beginPath(); c.moveTo(96,20); c.lineTo(96,68); c.moveTo(72,44); c.lineTo(120,44); c.stroke();
  // đường dẫn
  c.beginPath(); c.moveTo(20,112); c.quadraticCurveTo(60,86,104,108); c.stroke();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function buildSapa(){
  const g = new THREE.Group();
  const carved = carveTexture();
  // nền đá gốc lộ ra, mép lởm chởm (không phải đĩa tròn)
  const baseShape = new THREE.Shape();
  const BN = 16;
  for (let i=0;i<BN;i++){
    const a = (i/BN)*6.283, rr = 3.2 + (vnoise(Math.cos(a)*2.3+4.1, Math.sin(a)*2.3+4.1)-.5)*1.15;
    const x = Math.cos(a)*rr, z = Math.sin(a)*rr*0.92;
    i ? baseShape.lineTo(x,z) : baseShape.moveTo(x,z);
  }
  baseShape.closePath();
  const baseGeo = new THREE.ExtrudeGeometry(baseShape, {depth:0.42, bevelEnabled:true,
    bevelSize:0.18, bevelThickness:0.12, bevelSegments:1});
  baseGeo.rotateX(-Math.PI/2);
  const base = new THREE.Mesh(baseGeo, new THREE.MeshLambertMaterial({color:0x6E6F62, flatShading:true}));
  base.position.y = 0.12; g.add(base);

  const N = 14;
  for (let i=0;i<N;i++){
    const a = (i/N)*6.28 + 0.24, r = 1.0 + (i%4)*0.62;
    const up = i%5===0;                          // vài tảng dựng đứng
    const w = 0.92 + (i%3)*0.30, d = 0.62 + (i%2)*0.18;
    const h = up ? 1.05 : (0.34 + (i%3)*0.10);
    const geo = new THREE.IcosahedronGeometry(1, 1);
    const stone = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({color:0x55605A, flatShading:true}));
    stone.scale.set(w*0.66, h*0.66, d*0.66);
    stone.position.set(Math.cos(a)*r, 0.54 + h*0.48, Math.sin(a)*r*0.82);
    stone.rotation.set((i%5-2)*0.05, a*1.4, (i%4-1.5)*0.06);
    g.add(stone);
    // mặt khắc phát sáng nhẹ
    const faceMat = new THREE.MeshBasicMaterial({map: carved, transparent:true, opacity:.92});
    const face = new THREE.Mesh(new THREE.PlaneGeometry(w*0.94, (up? h*0.78 : d*0.86)), faceMat);
    if (up){ face.rotation.y = stone.rotation.y; face.position.set(stone.position.x + Math.sin(a)*0.02, 0.54 + h*0.56, stone.position.z + d*0.60); }
    else { face.rotation.set(-Math.PI/2, 0, -stone.rotation.y); face.position.set(stone.position.x, 0.54 + h + 0.012, stone.position.z); }
    g.add(face);
    // rêu
    const moss = new THREE.Mesh(new THREE.SphereGeometry(1, 9, 6), MAT.leafDk);
    moss.scale.set(w*0.44, h*0.13, d*0.44);
    moss.position.set(stone.position.x + 0.08, 0.54 + h*0.94, stone.position.z - 0.05);
    g.add(moss);
  }
  // phiến đá chính giữa, to, khắc rõ
  const big = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.62, 1.15), new THREE.MeshLambertMaterial({color:0x6C766E}));
  big.position.set(0, 0.85, 0.2); big.rotation.y = -0.2; g.add(big);
  const bf = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.95),
    new THREE.MeshBasicMaterial({map: carved, transparent:true}));
  bf.rotation.set(-Math.PI/2, 0, 0.2); bf.position.set(0, 1.165, 0.2); g.add(bf);
  return g;
}

function blockTexture(){
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128;
  const c = cv.getContext('2d');
  c.fillStyle = '#8D9298'; c.fillRect(0,0,256,128);
  c.strokeStyle = 'rgba(38,44,50,.62)'; c.lineWidth = 2.5;
  const bw = 64, bh = 26;
  for (let row=0; row<5; row++){
    const y = row*bh;
    c.beginPath(); c.moveTo(0,y); c.lineTo(256,y); c.stroke();
    const off = row%2 ? bw/2 : 0;
    for (let x=off; x<256; x+=bw){ c.beginPath(); c.moveTo(x,y); c.lineTo(x,y+bh); c.stroke(); }
  }
  c.fillStyle = 'rgba(255,255,255,.06)';
  for (let i=0;i<26;i++) c.fillRect((i*71)%256, (i*43)%128, 10, 4);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function buildThanhHo(){
  const g = new THREE.Group();
  const tex = blockTexture();
  tex.repeat.set(2.4, 1);
  const wallMat = new THREE.MeshLambertMaterial({map: tex});
  const plainMat = new THREE.MeshLambertMaterial({color:0x828A90});
  const W = 6.6, T = 0.66, H = 2.5;
  function wall(w, d, x, z){
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, H, d), wallMat);
    m.position.set(x, H/2, z); g.add(m); return m;
  }
  // 4 tường, chừa cổng giữa mặt trước
  wall(W, T, 0, -W/2);
  wall(T, W, -W/2, 0);
  wall(T, W,  W/2, 0);
  wall(W*0.30, T, -W*0.35, W/2);
  wall(W*0.30, T,  W*0.35, W/2);
  // bậc đá trên đỉnh tường
  [[W,T,0,-W/2],[T,W,-W/2,0],[T,W,W/2,0]].forEach(([w,d,x,z])=>{
    const cap = new THREE.Mesh(new THREE.BoxGeometry(w+0.10, 0.16, d+0.10), plainMat);
    cap.position.set(x, H+0.08, z); g.add(cap);
  });
  // cổng vòm lớn: khung đá + cửa tối
  const gateW = 2.6, gateH = 2.05;
  const jambL = new THREE.Mesh(new THREE.BoxGeometry(0.60, gateH, T+0.20), plainMat);
  jambL.position.set(-gateW/2, gateH/2, W/2); g.add(jambL);
  const jambR = jambL.clone(); jambR.position.x = gateW/2; g.add(jambR);
  const arch = new THREE.Mesh(new THREE.TorusGeometry(gateW/2, 0.30, 12, 24, Math.PI), plainMat);
  arch.position.set(0, gateH, W/2); g.add(arch);
  const dark = new THREE.Mesh(new THREE.PlaneGeometry(gateW, gateH), new THREE.MeshBasicMaterial({color:0x0B0D10}));
  dark.position.set(0, gateH/2, W/2 + T/2 + 0.02); g.add(dark);
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(W*0.44, 0.55, T+0.22), plainMat);
  lintel.position.set(0, gateH + gateW/2 + 0.28, W/2); g.add(lintel);
  // tháp góc
  [[-W/2,-W/2],[W/2,-W/2],[-W/2,W/2],[W/2,W/2]].forEach(([x,z])=>{
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.92, H+0.72, 0.92), wallMat);
    t.position.set(x, (H+0.72)/2, z); g.add(t);
    const c = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.16, 1.06), plainMat);
    c.position.set(x, H+0.78, z); g.add(c);
  });
  // sân trong
  const yard = new THREE.Mesh(new THREE.PlaneGeometry(W*0.90, W*0.90).rotateX(-Math.PI/2),
    new THREE.MeshLambertMaterial({color:0x8E9188}));
  yard.position.y = 0.03; g.add(yard);
  return g;
}

function buildGhenh(){
  const g = new THREE.Group();
  // nền cát ẩm quanh mỏm đá (che cỏ dưới vũng nước)
  const sandRing = new THREE.Mesh(new THREE.CircleGeometry(5.5, 46),
    new THREE.MeshLambertMaterial({color:0xC9BA98}));
  sandRing.rotation.x = -Math.PI/2; sandRing.position.y = 0.28; g.add(sandRing);
  // vũng nước biển quanh mỏm đá (vành khuyên, nổi trên nền cỏ)
  const sea = new THREE.Mesh(new THREE.RingGeometry(2.6, 5.3, 56),
    new THREE.MeshPhongMaterial({color:0x2B8FA8, transparent:true, opacity:.9, shininess:180,
      specular:0xCFF3FF, side:THREE.DoubleSide}));
  sea.rotation.x = -Math.PI/2; sea.position.y = 0.34; g.add(sea);
  // đáy nước tối để thấy chiều sâu
  const bed = new THREE.Mesh(new THREE.RingGeometry(2.4, 5.3, 56),
    new THREE.MeshLambertMaterial({color:0x1D4C58}));
  bed.rotation.x = -Math.PI/2; bed.position.y = 0.31; g.add(bed);

  // mỏm đá bazan nhô ra biển: khối đá thấp, cạnh lởm chởm
  const head = new THREE.Shape();
  head.moveTo(-4.4,1.6); head.lineTo(-2.6,3.4); head.lineTo(0.8,3.9); head.lineTo(3.4,2.6);
  head.lineTo(4.2,0.2); head.lineTo(2.2,-2.2); head.lineTo(-1.8,-2.6); head.lineTo(-4.0,-1.2);
  head.closePath();
  const headGeo = new THREE.ExtrudeGeometry(head, {depth:0.9, bevelEnabled:true, bevelSize:0.16, bevelThickness:0.16, bevelSegments:1});
  headGeo.rotateX(-Math.PI/2);
  const headMat = new THREE.MeshLambertMaterial({color:0x4A5158, flatShading:true});
  const headland = new THREE.Mesh(headGeo, headMat);
  headland.position.set(0, 0.36, 0.4); headland.rotation.y = 0.16;
  g.add(headland);

  // cột bazan lục giác xếp lớp trên mỏm đá
  const hexGeo = new THREE.CylinderGeometry(0.40, 0.40, 1, 6);
  const colMat = new THREE.MeshLambertMaterial({color:0x363D44, flatShading:true});
  const colMat2 = new THREE.MeshLambertMaterial({color:0x454D55, flatShading:true});
  const N = 78;
  const a1 = new THREE.InstancedMesh(hexGeo, colMat, N);
  const a2 = new THREE.InstancedMesh(hexGeo, colMat2, N);
  let k1=0, k2=0;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(),
        v = new THREE.Vector3(), sc = new THREE.Vector3();
  const spot = (x,z)=>{ // nằm trong mỏm đá (ellipse xấp xỉ)
    const nx = x/4.1, nz = (z-0.4)/2.7;
    return nx*nx + nz*nz < 0.92;
  };
  for (let row=0; row<11; row++){
    for (let col=0; col<12; col++){
      const x = -3.9 + col*0.72 + (row%2?0.36:0);
      const z = -2.1 + row*0.56;
      if (!spot(x,z)) continue;
      const h = 0.34 + ((row*3+col*5)%4)*0.13;
      e.set((row%3-1)*0.03, ((col*53+row*17)%40)/100, (col%4-1.5)*0.035);
      q.setFromEuler(e);
      v.set(x, 1.28 + h/2, z);
      sc.set(1, h, 1);
      m4.compose(v, q, sc);
      if ((row+col)%2 === 0 && k1 < N) a1.setMatrixAt(k1++, m4);
      else if (k2 < N) a2.setMatrixAt(k2++, m4);
    }
  }
  a1.count = k1; a2.count = k2;
  a1.castShadow = a2.castShadow = true; a1.receiveShadow = a2.receiveShadow = true;
  g.add(a1); g.add(a2);

  // sóng vỗ quanh mỏm đá
  for (let i=0;i<3;i++){
    const foam = new THREE.Mesh(new THREE.RingGeometry(2.5+i*0.22, 2.8+i*0.26, 44, 1, 0, Math.PI*2),
      new THREE.MeshBasicMaterial({color:0xE6FAFF, transparent:true, opacity:.22, side:THREE.DoubleSide,
        depthWrite:false}));
    foam.rotation.x = -Math.PI/2; foam.position.set(0, 0.38, 0.4);
    g.add(foam);
    ANIM.push({o: foam, kind:'pulse', phase:i*1.6});
  }
  return g;
}

function buildBaBe(){
  const g = new THREE.Group();
  const water = new THREE.Mesh(new THREE.CircleGeometry(5.6, 64), MAT.water);
  water.rotation.x = -Math.PI/2; water.position.y = 0.06; g.add(water);
  // núi đá vôi kiểu Tràng An — đỉnh nhọn, dựng quanh hồ
  const peaks = [
    [-5.0,-2.9, 1.9, 4.6, 1.3],[-1.6,-4.9, 1.6, 5.4, 3.7],[ 2.2,-4.5, 1.7, 4.9, 5.1],
    [ 5.0,-1.0, 1.4, 4.2, 7.9],[ 4.4, 3.2, 1.4, 4.4, 9.3],[-5.2, 2.5, 1.3, 3.9, 11.7],
    [ 0.6, 5.2, 1.2, 3.4, 13.1],[-2.5, 4.5, 1.1, 3.1, 15.5],
  ];
  const green = {rock:0x8FA48E, dark:0x2E4A38, moss:0x3E7C48, mossAmt:1.7};
  peaks.forEach(([x,z,r,h,seed],i)=>{
    const p = makeKarstPeak(r, h, seed, green);
    p.position.set(x, -0.1, z);
    p.rotation.set((i%3-1)*0.03, i*0.9, (i%5-2)*0.025);
    g.add(p);
  });
  // hòn đảo nhỏ + thuyền
  const isl = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9, 1),
    new THREE.MeshLambertMaterial({color:0x3F7A4A, flatShading:true}));
  isl.scale.set(1.3,.42,1.05); isl.position.set(0.9, 0.14, 1.3); g.add(isl);
  const boat = new THREE.Group();
  boat.add(new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.16, 0.34), MAT.wood));
  const sail = new THREE.Mesh(new THREE.PlaneGeometry(0.40, 0.44),
    new THREE.MeshLambertMaterial({color:0xF2E3C4, side:THREE.DoubleSide}));
  sail.position.set(0.05, 0.33, 0); boat.add(sail);
  boat.position.set(-1.7, 0.13, 1.9); boat.rotation.y = -0.5;
  g.add(boat); ANIM.push({o: boat, kind:'bob', amp:.05, phase:1, base:boat.position.y});
  return g;
}

function buildBauTrang(){
  const g = new THREE.Group();
  // hồ nước ngọt, mặt phẳng rộng
  const water = new THREE.Mesh(new THREE.CircleGeometry(4.2, 52),
    new THREE.MeshPhongMaterial({color:0x4F9DBE, shininess:150, specular:0xDCF4FF, transparent:true, opacity:.94}));
  water.rotation.x = -Math.PI/2; water.position.set(0.2, 0.03, -1.4); g.add(water);
  // đồi cát viền quanh — vành khuyên dâng cao
  const sandMat = new THREE.MeshLambertMaterial({color:0xE2D2AC});
  const sandMat2 = new THREE.MeshLambertMaterial({color:0xF4E9CE});
  const dune = (x,z,sx,sy,sz,ry,mat)=>{
    const d = new THREE.Mesh(new THREE.SphereGeometry(1, 26, 16), mat || sandMat);
    d.scale.set(sx,sy,sz); d.position.set(x, sy*0.30, z); d.rotation.y = ry||0;
    g.add(d); return d;
  };
  dune(-4.2, 2.0, 2.5, 1.05, 1.9, 0.28);
  dune( 4.0, 2.6, 2.3, 0.95, 1.8, -0.35, sandMat2);
  dune( 0.0,-5.0, 3.2, 0.85, 1.7, 0.08);
  dune(-3.6,-3.4, 1.9, 0.70, 1.4, 0.5, sandMat2);
  dune( 3.8,-4.2, 1.8, 0.62, 1.3, -0.3);
  // đê cát chạy ngang chia đôi hồ (gò thấp, dài, không nhọn mũi)
  const ridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 5.6, 6, 14), sandMat2);
  ridge.rotation.z = Math.PI/2; ridge.rotation.y = -0.12;
  ridge.scale.set(1, 1, 0.55);
  ridge.position.set(0.2, 0.13, -1.4); g.add(ridge);
  // vệt cát nối vào hai bờ
  [-2.9, 3.3].forEach((dx,i)=>{
    const tip = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), sandMat2);
    tip.scale.set(0.55, 0.20, 0.42); tip.position.set(0.2+dx, 0.13, -1.4+ (i?0.1:-0.1));
    g.add(tip);
  });
  // gợn sóng cát
  for (let i=0;i<16;i++){
    const a = Math.random()*6.283, rr = 2.6 + Math.random()*2.2;
    const w = new THREE.Mesh(new THREE.CircleGeometry(0.06 + Math.random()*0.05, 10),
      new THREE.MeshBasicMaterial({color:0xC9B896, transparent:true, opacity:.4}));
    w.rotation.x = -Math.PI/2;
    w.position.set(Math.cos(a)*rr, 0.05, Math.sin(a)*rr*0.8 - 1.0);
    g.add(w);
  }
  return g;
}

/* ============================================================
   VÙNG 2 · ĐÁ NGHÌN NĂM — 5 địa danh
   ============================================================ */
// Cao nguyên đá: nhiều sống đá vôi đứng cạnh nhau, mặt đá trơ, ít cây.
function buildDongVan(){
  const g = new THREE.Group();
  const pal = { rock:0xA9B2AE, dark:0x4A5250, moss:0x5C7A4A, mossAmt:0.7 };
  const spines = [
    [ 3.2, 4.2,  0.6, 0.0,-2.6, 1.3],
    [ 2.6, 5.0, -3.6, 0.1,-1.2, 3.1],
    [ 2.4, 3.8,  3.9, 0.2,-0.8, 5.7],
    [ 2.2, 4.4, -0.4, 0.1,-4.6, 8.3],
    [ 1.9, 3.2,  1.8, 0.0, 2.4, 11.1],
  ];
  spines.forEach(([r,h,x,y,z,seed],i)=>{
    const m = makeKarstPeak(r, h, seed, pal);
    m.position.set(x,y,z); m.rotation.y = i*0.7;
    m.scale.set(1, 1, 0.82);            // sống đá dẹt như vách núi
    g.add(m);
  });
  // mặt đá trơ giữa các sống: phiến đá phẳng xám
  const slabMat = new THREE.MeshLambertMaterial({color:0x8E9691, flatShading:true});
  for (let i=0;i<18;i++){
    const a = Math.random()*6.283, rr = 0.8 + Math.random()*3.6;
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32 + Math.random()*0.42, 0), slabMat);
    b.position.set(Math.cos(a)*rr, 0.24 + Math.random()*0.12, Math.sin(a)*rr*0.9);
    b.rotation.set(Math.random()*3, Math.random()*3, Math.random()*3);
    b.scale.set(1, 0.32, 0.9);
    g.add(b);
  }
  // hốc đá trữ nước mùa khô — vũng nhỏ xanh thẫm
  for (let i=0;i<3;i++){
    const a = -0.7 + i*0.8, rr = 1.6 + i*0.7;
    const pool = new THREE.Mesh(new THREE.CircleGeometry(0.34 - i*0.06, 14), MAT.water);
    pool.rotation.x = -Math.PI/2;
    pool.position.set(Math.cos(a)*rr, 0.30, Math.sin(a)*rr*0.9);
    g.add(pool);
  }
  // rào đá xếp quanh nương ngô (đặc trưng cao nguyên)
  const fence = new THREE.MeshLambertMaterial({color:0x6C6E6A});
  for (let i=0;i<12;i++){
    const a = (i/12)*6.283;
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.14, 0.12), fence);
    f.position.set(Math.cos(a)*2.9, 0.42 + (i%2)*0.16, Math.sin(a)*2.6 - 1.2);
    f.rotation.y = -a + Math.PI/2;
    g.add(f);
  }
  return g;
}

// Đèo Mã Pí Lèng: đường đèo bám vách đá, một bên là hẻm vực sông Nho Quế.
function buildMaPiLeng(){
  const g = new THREE.Group();
  // vách đá lớn dựng đứng
  const wall = new THREE.Mesh(new THREE.BoxGeometry(7.4, 4.6, 1.5), new THREE.MeshLambertMaterial({color:0x6E7674, flatShading:true}));
  wall.position.set(0, 2.3, -1.5); wall.rotation.y = 0.06; g.add(wall);
  // vách gãy khúc: thêm tảng lớn để không trông như bức tường hộp
  const rockMat = new THREE.MeshLambertMaterial({color:0x5E6664, flatShading:true});
  for (let i=0;i<10;i++){
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.8 + (i%3)*0.35, 0), rockMat);
    b.position.set(-3.4 + i*0.76, 1.2 + (i%4)*0.9, -1.4 + (i%2)*0.3);
    b.rotation.set(i*0.6, i*1.1, i*0.4);
    b.scale.set(1, 0.85, 0.8);
    g.add(b);
  }
  // con đường đèo: dải băng lượn, thay đường bằng các khúc nối nhau, có lan can đá
  const roadMat = new THREE.MeshLambertMaterial({color:0xB9B3A6});
  const pts = [[-3.6,-0.2],[-1.6,0.9],[0.8,1.6],[2.9,0.7],[3.5,-0.9],[2.2,-1.9]];
  for (let i=0;i<pts.length-1;i++){
    const [x1,z1] = pts[i], [x2,z2] = pts[i+1];
    const len = Math.hypot(x2-x1, z2-z1);
    const seg = new THREE.Mesh(new THREE.BoxGeometry(len, 0.12, 0.62), roadMat);
    seg.position.set((x1+x2)/2, 0.62 + i*0.06, (z1+z2)/2 - 0.35);
    seg.rotation.y = -Math.atan2(z2-z1, x2-x1);
    g.add(seg);
    // lan can đá mép ngoài
    const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.26, 0.10), new THREE.MeshLambertMaterial({color:0x8C8A80}));
    rail.position.copy(seg.position); rail.position.y += 0.16;
    rail.rotation.y = seg.rotation.y; g.add(rail);
  }
  // hẻm vực Tu Sản + sông Nho Quế xanh ngọc dưới đáy
  const river = new THREE.Mesh(new THREE.PlaneGeometry(9.4, 2.6),
    new THREE.MeshPhongMaterial({color:0x2FAE9A, shininess:140, specular:0xC9FFF2, transparent:true, opacity:.9}));
  river.rotation.x = -Math.PI/2; river.position.set(0, 0.05, 2.3); g.add(river);
  // vách bên kia hẻm vực, thấp hơn
  const farMat = new THREE.MeshLambertMaterial({color:0x595F5C, flatShading:true});
  for (let i=0;i<6;i++){
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.72, 0), farMat);
    b.position.set(-3 + i*1.2, 0.5, 3.9 + (i%2)*0.2);
    b.scale.set(1.1, 0.6, 0.8); b.rotation.set(i, i*0.8, 0);
    g.add(b);
  }
  return g;
}

// Cột cờ Lũng Cú: cột bát giác trên đỉnh núi Rồng, bậc đá lên, cờ đỏ 54 m².
function buildLungCu(){
  const g = new THREE.Group();
  // đỉnh núi Rồng: khối đá tròn dâng cao
  const hill = makeKarstPeak(3.6, 3.0, 4.2, { rock:0x8B9484, dark:0x3F4A3E, moss:0x4A7A46, mossAmt:1.1 });
  hill.position.y = -0.2; g.add(hill);
  // sân đỉnh phẳng
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.75, 0.4, 10), new THREE.MeshLambertMaterial({color:0xA8A296}));
  pad.position.y = 2.9; g.add(pad);
  // chân cột bát giác + 8 phù điêu trống đồng (vòng đồng sáng)
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.92, 1.5, 8), new THREE.MeshLambertMaterial({color:0x9A958A}));
  base.position.y = 3.85; g.add(base);
  for (let i=0;i<8;i++){
    const a = (i/8)*6.283;
    const pl = new THREE.Mesh(new THREE.CircleGeometry(0.16, 14),
      new THREE.MeshBasicMaterial({color:0xD9A54F, transparent:true, opacity:.85}));
    pl.position.set(Math.cos(a)*0.80, 3.7, Math.sin(a)*0.80);
    pl.rotation.y = -a + Math.PI/2; g.add(pl);
  }
  // thân cột bát giác cao
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.38, 4.4, 8), new THREE.MeshLambertMaterial({color:0xB8745A}));
  shaft.position.y = 6.8; g.add(shaft);
  // cán cờ + lá cờ đỏ sao vàng
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 8), new THREE.MeshLambertMaterial({color:0xC9C9C9}));
  pole.position.y = 10.2; g.add(pole);
  const flagCv = document.createElement('canvas'); flagCv.width = 128; flagCv.height = 96;
  const fc = flagCv.getContext('2d');
  fc.fillStyle = '#DA251D'; fc.fillRect(0,0,128,96);
  fc.fillStyle = '#FFFF00'; fc.beginPath();
  for (let i=0;i<10;i++){
    const a = -Math.PI/2 + i*Math.PI/5, r = i%2 ? 12 : 28;
    const x = 64 + Math.cos(a)*r, y = 48 + Math.sin(a)*r;
    i ? fc.lineTo(x,y) : fc.moveTo(x,y);
  }
  fc.closePath(); fc.fill();
  const flagTex = new THREE.CanvasTexture(flagCv); flagTex.colorSpace = THREE.SRGBColorSpace;
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.12),
    new THREE.MeshLambertMaterial({map:flagTex, side:THREE.DoubleSide}));
  flag.position.set(0.78, 10.7, 0); g.add(flag);
  ANIM.push({o: flag, kind:'bob', amp:.02, phase:0.4, base:10.7});
  // bậc đá lên đỉnh — vòng xoắn quanh núi
  const stepMat = new THREE.MeshLambertMaterial({color:0xA79F90});
  for (let i=0;i<26;i++){
    const t = i/26, a = t*4.2 + 0.4;
    const rr = 3.4 - t*1.4;
    const st = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.10, 0.26), stepMat);
    st.position.set(Math.cos(a)*rr, 0.25 + t*2.5, Math.sin(a)*rr);
    st.rotation.y = -a + Math.PI/2; g.add(st);
  }
  return g;
}

// Dinh thự họ Vương: tường đá xanh 2 tầng, 64 buồng, 4 nhà ngang + 6 nhà dọc.
function buildVuong(){
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshLambertMaterial({color:0x7C8A80});
  const roofMat = new THREE.MeshLambertMaterial({color:0x6B4A3A});
  const trimMat = new THREE.MeshLambertMaterial({color:0xC9BCA0});
  const W = 6.0, D = 4.4, H = 1.25;
  // tường ngoài: 2 tầng đá xanh (khối thấp + khối trên, khe giữa là gờ đá)
  [[H, 0], [H*0.86, H + 0.10]].forEach(([hh, y0])=>{
    const t1 = new THREE.Mesh(new THREE.BoxGeometry(W, hh, 0.36), stoneMat);
    t1.position.set(0, y0 + hh/2, D/2); g.add(t1);
    const t2 = t1.clone(); t2.position.z = -D/2; g.add(t2);
    const t3 = new THREE.Mesh(new THREE.BoxGeometry(0.36, hh, D), stoneMat);
    t3.position.set(-W/2, y0 + hh/2, 0); g.add(t3);
    const t4 = t3.clone(); t4.position.x = W/2; g.add(t4);
  });
  // gờ đá giữa 2 tầng
  [[W,0.14,0.42,0,D/2],[W,0.14,0.42,0,-D/2],[0.42,0.14,D,-W/2,0],[0.42,0.14,D,W/2,0]].forEach(([w,h,d,x,z])=>{
    const l = new THREE.Mesh(new THREE.BoxGeometry(w,h+0.02,d), trimMat);
    l.position.set(x, H + 0.10, z); g.add(l);
  });
  // mái ngói đất nung, 2 lớp dốc
  const roof = (w,d,x,z)=>{
    const a = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, d*0.62), roofMat);
    a.position.set(x, H*1.9 + 0.34, z + d*0.24); a.rotation.x = -0.34; g.add(a);
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, d*0.62), roofMat);
    b.position.set(x, H*1.9 + 0.34, z - d*0.24); b.rotation.x = 0.34; g.add(b);
  };
  roof(W + 0.5, D, 0, D/2); roof(W + 0.5, D, 0, -D/2);
  roof(1.2, 1.6, 0, D/2 + 0.1);    // tiền dinh nhô ra
  // 4 nhà ngang + 6 nhà dọc bên trong: mô bằng khối thấp có mái
  const houseMat = new THREE.MeshLambertMaterial({color:0x8C8578});
  for (let i=0;i<4;i++){
    const h1 = new THREE.Mesh(new THREE.BoxGeometry(W*0.78, 0.66, 0.34), houseMat);
    h1.position.set(0, 0.33, -D/2 + 0.7 + i*0.72); g.add(h1);
  }
  for (let i=0;i<6;i++){
    const h2 = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.66, D*0.68), houseMat);
    h2.position.set(-W/2 + 0.62 + i*0.94, 0.33, 0); g.add(h2);
  }
  // cổng vào: khung đá + cửa tối
  const gate = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.5), new THREE.MeshBasicMaterial({color:0x0B0D0C}));
  gate.position.set(0, 0.75, D/2 + 0.20); g.add(gate);
  // bể nước đá 300 m³ phía sau
  const tank = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.42, 1.2), trimMat);
  tank.position.set(0, 0.21, -D/2 - 1.2); g.add(tank);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.95), MAT.water);
  water.rotation.x = -Math.PI/2; water.position.set(0, 0.43, -D/2 - 1.2); g.add(water);
  return g;
}

// Bãi đá Sà Phìn: đá tai mèo lởm chởm + hố sụt + hang giữ nước.
function buildSaPhin(){
  const g = new THREE.Group();
  // nền đá vôi xám nhạt, gồ ghề
  const groundGeo = new THREE.CircleGeometry(3.4, 30, 0, Math.PI*2);
  const gp = groundGeo.attributes.position;
  for (let i=0;i<gp.count;i++){
    const x = gp.getX(i), y = gp.getY(i);
    gp.setZ(i, (vnoise(x*1.7+2.3, y*1.7-1.1) - 0.5) * 0.5);
  }
  groundGeo.computeVertexNormals();
  const ground = new THREE.Mesh(groundGeo, new THREE.MeshLambertMaterial({color:0x9AA0A2, flatShading:true}));
  ground.rotation.x = -Math.PI/2; ground.position.y = 0.18; g.add(ground);
  // đá tai mèo: nhiều tảng nhọn xếp nghiêng, mặt cắt sắc
  const rockA = new THREE.MeshLambertMaterial({color:0x7C8488, flatShading:true});
  const rockB = new THREE.MeshLambertMaterial({color:0x646D72, flatShading:true});
  for (let i=0;i<26;i++){
    const a = Math.random()*6.283, rr = Math.sqrt(Math.random())*2.9;
    const h = 0.34 + Math.random()*0.85;
    const b = new THREE.Mesh(new THREE.ConeGeometry(0.20 + Math.random()*0.26, h, 4), i%2 ? rockA : rockB);
    b.position.set(Math.cos(a)*rr, 0.18 + h/2, Math.sin(a)*rr);
    b.rotation.set((Math.random()-0.5)*0.5, Math.random()*3, (Math.random()-0.5)*0.5);
    g.add(b);
  }
  // hố sụt: miệng tròn khoét thành vách, đáy tối
  const sink = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.62, 1.1, 18, 1, true),
    new THREE.MeshLambertMaterial({color:0x4A5052, side:THREE.DoubleSide, flatShading:true}));
  sink.position.set(1.15, 0.0, -0.9); g.add(sink);
  const bottom = new THREE.Mesh(new THREE.CircleGeometry(0.63, 16), new THREE.MeshBasicMaterial({color:0x161A1B}));
  bottom.rotation.x = -Math.PI/2; bottom.position.set(1.15, -0.54, -0.9); g.add(bottom);
  // hang nhỏ giữ nước — vũng xanh trong miệng hang
  const cave = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 1),
    new THREE.MeshLambertMaterial({color:0x3C4246, flatShading:true}));
  cave.scale.set(1.3, 0.8, 1); cave.position.set(-1.5, 0.34, 1.0); g.add(cave);
  const caveHole = new THREE.Mesh(new THREE.CircleGeometry(0.32, 14), new THREE.MeshBasicMaterial({color:0x101414}));
  caveHole.position.set(-1.5, 0.36, 1.0 + 0.5); g.add(caveHole);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(0.26, 14), MAT.water);
  pool.rotation.x = -Math.PI/2; pool.position.set(-1.5, 0.27, 1.66); g.add(pool);
  return g;
}

/* ============================================================
   VÙNG 3 · ĐẤT THÉP — 5 địa danh lịch sử kháng chiến
   ============================================================ */
// Địa đạo Củ Chi: gò đất có miệng hầm che lá, ụ thông hơi, ổ chiến đấu, hàng rào chông.
function buildCuChi(){
  const g = new THREE.Group();
  const soil = new THREE.MeshLambertMaterial({color:0x8A6A45, flatShading:true});
  const leaf = new THREE.MeshLambertMaterial({color:0x4E6B38, flatShading:true});
  // gò đất chính
  for (let i=0;i<7;i++){
    const a = (i/7)*6.283, rr = 1.5 + (i%2)*0.7;
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9 + (i%3)*0.25, 1), soil);
    m.position.set(Math.cos(a)*rr, 0.25, Math.sin(a)*rr*0.85);
    m.scale.set(1.1, 0.52, 1); m.rotation.y = a;
    g.add(m);
  }
  // miệng hầm: nắp gỗ che lá, mở hé để thấy lối xuống tối
  const hole = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.46), new THREE.MeshBasicMaterial({color:0x120E09}));
  hole.rotation.x = -Math.PI/2; hole.rotation.z = 0.3; hole.position.set(0.15, 0.44, 0.55); g.add(hole);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.07, 0.5), leaf);
  lid.position.set(-0.05, 0.5, 0.42); lid.rotation.set(0.2, 0.55, 0.1); g.add(lid);
  // ụ thông hơi: mấy ống tre nhô lên khỏi mặt đất, miệng đậy lá
  for (let i=0;i<4;i++){
    const a = 0.6 + i*1.5, rr = 1.4 + (i%2)*0.5;
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.12, 0.34, 6),
      new THREE.MeshLambertMaterial({color:0xA08A55}));
    pipe.position.set(Math.cos(a)*rr, 0.42, Math.sin(a)*rr); g.add(pipe);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.12, 6), leaf);
    cap.position.set(Math.cos(a)*rr, 0.62, Math.sin(a)*rr); g.add(cap);
  }
  // ổ chiến đấu nổi: vành đất đắp + khe ngắm
  const nest = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.62, 0.34, 10, 1, true), soil);
  nest.position.set(-1.55, 0.17, -0.5); g.add(nest);
  const nestFloor = new THREE.Mesh(new THREE.CircleGeometry(0.5, 12), new THREE.MeshLambertMaterial({color:0x6E5638}));
  nestFloor.rotation.x = -Math.PI/2; nestFloor.position.set(-1.55, 0.01, -0.5); g.add(nestFloor);
  // hàng rào chông tre quanh gò
  const spikeMat = new THREE.MeshLambertMaterial({color:0x9C8A5C});
  for (let i=0;i<18;i++){
    const a = (i/18)*6.283, rr = 2.9;
    const s = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.42, 4), spikeMat);
    s.position.set(Math.cos(a)*rr, 0.2, Math.sin(a)*rr*0.9);
    s.rotation.z = (i%2 ? 1 : -1) * 0.5; s.rotation.y = -a;
    g.add(s);
  }
  // vạt lá rải trên mặt đất (địa đạo bị che kín khi nhìn từ trên cao)
  for (let i=0;i<10;i++){
    const a = Math.random()*6.283, rr = 0.5 + Math.random()*1.5;
    const p = new THREE.Mesh(new THREE.CircleGeometry(0.16 + Math.random()*0.12, 6),
      new THREE.MeshBasicMaterial({color:0x5C7A3E, transparent:true, opacity:.75}));
    p.rotation.x = -Math.PI/2; p.position.set(Math.cos(a)*rr, 0.44, Math.sin(a)*rr*0.9); g.add(p);
  }
  return g;
}

// Thành cổ Quảng Trị: tường gạch vuông, 4 cổng, 4 pháo đài góc, một đoạn tường đổ.
function buildQuangTri(){
  const g = new THREE.Group();
  const brick = new THREE.MeshLambertMaterial({color:0x9A6A55});
  const brickDark = new THREE.MeshLambertMaterial({color:0x74503F});
  const S = 6.2, H = 1.3, T = 0.34;
  // 4 cạnh tường, chừa lỗ cổng ở giữa mỗi cạnh; cạnh trước đổ một đoạn
  const walls = [
    {x:0, z:S/2, w:S, d:T, gate:true, broken:true},
    {x:0, z:-S/2, w:S, d:T, gate:true},
    {x:-S/2, z:0, w:T, d:S, gate:true},
    {x:S/2, z:0, w:T, d:S, gate:true},
  ];
  walls.forEach((w, wi)=>{
    const horiz = w.w > w.d;
    const parts = w.broken ? [[-0.72, 0.5], [0.62, 0.42]] : [[-0.8, 0.42], [0.55, 0.32]];
    parts.forEach(([off, frac], pi)=>{
      const len = (horiz ? w.w : w.d) * frac;
      const geo = horiz ? new THREE.BoxGeometry(len, H, T) : new THREE.BoxGeometry(T, H, len);
      const m = new THREE.Mesh(geo, wi % 2 ? brickDark : brick);
      const shift = (horiz ? w.w : w.d) * off;
      m.position.set(w.x + (horiz ? shift : 0), H/2, w.z + (horiz ? 0 : shift));
      if (w.broken && pi === 0) { m.scale.y = 0.62; m.rotation.z = horiz ? 0.06 : 0; }  // đoạn đổ
      g.add(m);
    });
    // cổng vòm: hai trụ + vòm cong
    if (w.gate){
      const gateW = 1.05;
      [-1, 1].forEach((sgn)=>{
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.26, H*1.15, 0.44), brickDark);
        const off = sgn * gateW/2;
        p.position.set(w.x + (horiz ? off : 0), H*0.575, w.z + (horiz ? 0 : off));
        g.add(p);
      });
      const arch = new THREE.Mesh(new THREE.TorusGeometry(gateW/2, 0.13, 6, 12, Math.PI),
        new THREE.MeshLambertMaterial({color:0x8A5F4C}));
      arch.position.set(w.x, H*1.12, w.z);
      if (!horiz) arch.rotation.y = Math.PI/2;
      g.add(arch);
    }
  });
  // 4 pháo đài góc nhô ra: khối tháp thấp
  [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([sx, sz])=>{
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.78, H*1.25, 8), brick);
    b.position.set(sx*S/2, H*0.62, sz*S/2); g.add(b);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.66, 0.1, 8), brickDark);
    top.position.set(sx*S/2, H*1.26, sz*S/2); g.add(top);
  });
  // nền trong thành: đất nện + mấy mô gạch vụn
  const yard = new THREE.Mesh(new THREE.PlaneGeometry(S - 0.8, S - 0.8),
    new THREE.MeshLambertMaterial({color:0x7E6B52}));
  yard.rotation.x = -Math.PI/2; yard.position.y = 0.02; g.add(yard);
  for (let i=0;i<8;i++){
    const a = Math.random()*6.283, rr = 0.6 + Math.random()*1.9;
    const r = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16 + Math.random()*0.16, 0), brickDark);
    r.position.set(Math.cos(a)*rr, 0.12, Math.sin(a)*rr); r.scale.y = 0.6; g.add(r);
  }
  return g;
}

// Ngã ba Đồng Lộc: ba con đường toả ra, đài tưởng niệm, 10 ngôi mộ nhỏ, cột mốc km.
function buildDongLoc(){
  const g = new THREE.Group();
  const road = new THREE.MeshLambertMaterial({color:0xB4A98F});
  // ba nhánh đường từ tâm toả ra
  [0.5, 2.6, 4.6].forEach((ang)=>{
    const len = 3.4;
    const seg = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 0.72), road);
    seg.position.set(Math.cos(ang)*len/2, 0.05, Math.sin(ang)*len/2);
    seg.rotation.y = -ang; g.add(seg);
  });
  const hub = new THREE.Mesh(new THREE.CircleGeometry(0.85, 20), road);
  hub.rotation.x = -Math.PI/2; hub.position.y = 0.07; g.add(hub);
  // đài tưởng niệm: bệ đá + tháp cao vươn
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.2, 0.3, 10), new THREE.MeshLambertMaterial({color:0xC9C2B0}));
  base.position.set(-1.6, 0.15, -1.5); g.add(base);
  const tower = new THREE.Mesh(new THREE.BoxGeometry(0.5, 2.9, 0.5), new THREE.MeshLambertMaterial({color:0xDAD3C2}));
  tower.position.set(-1.6, 1.75, -1.5); tower.rotation.y = 0.4; g.add(tower);
  const crown = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.72, 4), new THREE.MeshLambertMaterial({color:0xE6E0D0}));
  crown.position.set(-1.6, 3.5, -1.5); crown.rotation.y = 0.4 + Math.PI/4; g.add(crown);
  // 10 ngôi mộ trắng xếp hàng, mỗi mộ một bia
  const stone = new THREE.MeshLambertMaterial({color:0xEDE9DE});
  for (let i=0;i<10;i++){
    const x = -2.4 + (i % 5) * 0.62, z = 1.9 + Math.floor(i / 5) * 0.72;
    const bed = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.42), stone);
    bed.position.set(x, 0.06, z); g.add(bed);
    const stone2 = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.06), stone);
    stone2.position.set(x, 0.24, z + 0.22); g.add(stone2);
  }
  // cột mốc / cột tín hiệu giao thông bên đường
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.5, 6), new THREE.MeshLambertMaterial({color:0xBFBAB0}));
  pole.position.set(0.9, 0.75, 1.1); g.add(pole);
  const sign = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.28, 0.05), new THREE.MeshLambertMaterial({color:0xE8D9A8}));
  sign.position.set(0.9, 1.45, 1.1); g.add(sign);
  // gò đất hai bên đường (đồi trọc Đồng Lộc)
  const hill = new THREE.MeshLambertMaterial({color:0x8B7C55, flatShading:true});
  [[-2.6, 2.4], [2.5, 2.2], [0.4, -2.6]].forEach(([x,z], i)=>{
    const h = new THREE.Mesh(new THREE.IcosahedronGeometry(1.0 + i*0.15, 1), hill);
    h.position.set(x, 0.18, z); h.scale.set(1.25, 0.42, 1.1); g.add(h);
  });
  return g;
}

// Cầu Long Biên: 19 nhịp dầm thép trên 20 trụ cao, đường sắt giữa, làn xe hai bên.
function buildLongBien(){
  const g = new THREE.Group();
  const steel = new THREE.MeshLambertMaterial({color:0x6E7B84});
  const steelDark = new THREE.MeshLambertMaterial({color:0x4E5A63});
  const deckMat = new THREE.MeshLambertMaterial({color:0x9A958C});
  const L = 8.4, SPANS = 7, span = L / SPANS;
  // trụ cầu: cặp cột thép cao vượt mặt cầu
  for (let i=0;i<=SPANS;i++){
    const x = -L/2 + i*span;
    [-0.52, 0.52].forEach((zz)=>{
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.1, 0.16), steelDark);
      col.position.set(x, 1.05, zz); g.add(col);
    });
    // thanh giằng ngang đỉnh trụ
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 1.16), steel);
    tie.position.set(x, 2.02, 0); g.add(tie);
    for (let k=0;k<4;k++){
      const br = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.62, 0.05), steel);
      const sgn = k < 2 ? -1 : 1, off = (k % 2 ? 0.24 : -0.24);
      br.position.set(x + off, 1.62, sgn * 0.52);
      br.rotation.z = sgn * 0.62; br.rotation.x = off * 1.4;
      g.add(br);
    }
  }
  // dầm dọc hai bên + sàn cầu
  [-0.52, 0.52].forEach((zz)=>{
    const beam = new THREE.Mesh(new THREE.BoxGeometry(L + 0.4, 0.14, 0.18), steel);
    beam.position.set(0, 1.32, zz); g.add(beam);
  });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(L + 0.4, 0.08, 1.16), deckMat);
  deck.position.y = 1.26; g.add(deck);
  // đường ray: 2 thanh thép + tà vẹt
  [-0.22, 0.22].forEach((xx)=>{
    const rail = new THREE.Mesh(new THREE.BoxGeometry(L + 0.3, 0.05, 0.05), steelDark);
    rail.position.set(0, 1.34, xx); g.add(rail);
  });
  for (let i=0;i<22;i++){
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.6), new THREE.MeshLambertMaterial({color:0x6E5638}));
    tie.position.set(-L/2 + 0.2 + i * (L - 0.4) / 21, 1.325, 0); g.add(tie);
  }
  // lan can hai mép
  [-0.6, 0.6].forEach((zz)=>{
    const rail = new THREE.Mesh(new THREE.BoxGeometry(L + 0.4, 0.06, 0.05), steel);
    rail.position.set(0, 1.62, zz); g.add(rail);
    for (let i=0;i<16;i++){
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.34, 0.04), steel);
      post.position.set(-L/2 + i * L / 15, 1.46, zz); g.add(post);
    }
  });
  // mố cầu hai đầu: khối đá
  [-1, 1].forEach((sgn)=>{
    const ab = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.0, 1.3), new THREE.MeshLambertMaterial({color:0x8C887C}));
    ab.position.set(sgn * (L/2 + 0.35), 0.5, 0); g.add(ab);
  });
  // mặt nước dưới cầu
  const water = new THREE.Mesh(new THREE.PlaneGeometry(L + 2.4, 3.4), MAT.water);
  water.rotation.x = -Math.PI/2; water.position.set(0, 0.02, 0); g.add(water);
  return g;
}

// Hang Pác Bó: vách núi đá có cửa hang, suối chảy ngầm ra, phiến đá kê làm bàn.
function buildPacBo(){
  const g = new THREE.Group();
  const rock = new THREE.MeshLambertMaterial({color:0x6A7270, flatShading:true});
  const rockDark = new THREE.MeshLambertMaterial({color:0x4A5250, flatShading:true});
  // vách núi Các Mác: chồng tảng đá lớn dựng đứng
  for (let i=0;i<7;i++){
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.85 + (i%3)*0.35, 0), rock);
    m.position.set(-1.5 + i*0.62, 0.9 + (i%2)*0.7, -1.4 + (i%3)*0.2);
    m.scale.set(1, 1.25, 0.85); m.rotation.set(i*0.3, i*0.7, i*0.2);
    g.add(m);
  }
  // cửa hang: miệng tối khoét vào vách, viền đá lởm chởm
  const mouth = new THREE.Mesh(new THREE.CircleGeometry(0.62, 14), new THREE.MeshBasicMaterial({color:0x0C1010}));
  mouth.position.set(0.4, 0.72, -1.05); g.add(mouth);
  for (let i=0;i<8;i++){
    const a = (i/8)*6.283;
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 0), rockDark);
    b.position.set(0.4 + Math.cos(a)*0.72, 0.72 + Math.sin(a)*0.62, -1.02);
    g.add(b);
  }
  // suối Lê-nin: rãnh nước xanh chảy từ cửa hang ra trước
  const streamPts = [[0.4, -0.7], [0.2, 0.2], [-0.3, 1.4], [-0.4, 2.6]];
  for (let i=0;i<streamPts.length-1;i++){
    const [x1,z1] = streamPts[i], [x2,z2] = streamPts[i+1];
    const len = Math.hypot(x2-x1, z2-z1);
    const seg = new THREE.Mesh(new THREE.PlaneGeometry(0.5, len + 0.16), MAT.water);
    seg.rotation.x = -Math.PI/2; seg.rotation.z = -Math.atan2(x2-x1, z2-z1);
    seg.position.set((x1+x2)/2, 0.06, (z1+z2)/2);
    g.add(seg);
  }
  // phiến đá kê làm bàn nước cạnh suối
  const table = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.14, 0.7), new THREE.MeshLambertMaterial({color:0x9AA0A0}));
  table.position.set(1.15, 0.5, 0.55); table.rotation.y = 0.2; g.add(table);
  [[-0.45,-0.25],[0.45,-0.25],[-0.45,0.25],[0.45,0.25]].forEach(([dx,dz])=>{
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.44, 5), rockDark);
    leg.position.set(1.15 + dx, 0.22, 0.55 + dz); g.add(leg);
  });
  // mấy tảng đá quanh bờ suối + bụi rừng thấp
  const bush = new THREE.MeshLambertMaterial({color:0x3E6B3A, flatShading:true});
  for (let i=0;i<9;i++){
    const a = Math.random()*6.283, rr = 1.4 + Math.random()*1.2;
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28 + Math.random()*0.3, 1), bush);
    b.position.set(Math.cos(a)*rr, 0.24, Math.sin(a)*rr*0.9);
    b.scale.set(1.2, 0.7, 1.1); g.add(b);
  }
  return g;
}

/* ---------- vùng 4 · Mắt Biển ---------- */
// Hòn đảo đá chung: thân đá granit bazan + vài cây dừa. Dùng cho cả 5 địa danh
// (Cù Lao Chàm, Côn Đảo, Lý Sơn, Phú Quốc, Vịnh Nha Trang) với tỉ lệ khác nhau.
function islandRock(g, x, z, r, h, color = 0x6E7A78){
  const rock = new THREE.MeshLambertMaterial({color, flatShading:true});
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), rock);
  m.position.set(x, h/2, z);
  m.scale.set(1.15, h/(r*2), 1.0);
  m.castShadow = true; m.receiveShadow = true; g.add(m);
  return m;
}
function palm(g, x, z, h = 1.5){
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.075, h, 5), MAT.wood);
  trunk.position.set(x, h/2 + 0.04, z); trunk.rotation.z = (Math.random()-0.5)*0.18;
  trunk.castShadow = true; g.add(trunk);
  const leaf = new THREE.MeshLambertMaterial({color:0x3E8A4E, flatShading:true});
  for (let i=0;i<5;i++){
    const a = (i/5)*6.283;
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.75, 4), leaf);
    f.position.set(x + Math.cos(a)*0.26, h + 0.2, z + Math.sin(a)*0.26);
    f.rotation.set(Math.PI/2.6, 0, a); f.castShadow = true; g.add(f);
  }
}
// Thân dừa cong + đốt: trụ bị uốn theo chiều cao, bán kính gợn thành từng đốt.
// Dựng 1 lần rồi instance cho mọi cây — đổi hướng Y ngẫu nhiên nên không thấy lặp hình.
function palmTrunkGeo(){
  const geo = new THREE.CylinderGeometry(0.05, 0.09, 1, 6, 7, true);
  geo.translate(0, 0.5, 0);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++){
    const y = p.getY(i);
    const bend = y*y*0.16;                                // ngọn ngả dần sang một bên
    const ring = 1 + 0.09*Math.sin(y*Math.PI*9);          // đốt thân
    p.setXYZ(i, p.getX(i)*ring + bend, y, p.getZ(i)*ring);
  }
  geo.computeVertexNormals();
  return geo;
}
// Một tàu dừa: dải cong vươn lên rồi rủ xuống, thuôn về mũi, hơi võng (chữ V) cho có khối.
function palmFrondGeo(){
  const N = 6, pos = [], idx = [];
  for (let i = 0; i <= N; i++){
    const t = i/N, x = t*0.78;
    const y = 0.40*t - 0.55*t*t*t;                        // vươn rồi rủ ở đầu lá
    const w = 0.075*(1 - t*0.72);                         // thuôn mũi
    pos.push(x, y + w*0.55, -w,  x, y, 0,  x, y + w*0.55, w);   // mép võng xuống, gân giữa cao
  }
  for (let i = 0; i < N; i++){
    const a = i*3, b = a + 3;
    idx.push(a, b, a+1,  a+1, b, b+1);                    // nửa trái
    idx.push(a+1, b+1, a+2,  a+2, b+1, b+2);              // nửa phải
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function boat(g, x, z, color = 0xE8E2D2, baseY = 0.12){
  const grp = new THREE.Group(); grp.position.set(x, baseY, z);
  const wood = new THREE.MeshLambertMaterial({color});
  // thân thuyền: mặt bằng lá trầu (nhọn 2 đầu), đùn xuống, đáy thuôn
  const sh = new THREE.Shape();
  sh.moveTo(0, -0.58);
  sh.quadraticCurveTo(0.20, -0.22, 0.11, 0.12);
  sh.quadraticCurveTo(0.08, 0.36, 0, 0.56);
  sh.quadraticCurveTo(-0.08, 0.36, -0.11, 0.12);
  sh.quadraticCurveTo(-0.20, -0.22, 0, -0.58);
  const hull = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, {depth: 0.18, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1}), wood);
  hull.rotation.x = Math.PI/2;                            // nằm ngang, đùn xuống
  hull.position.y = 0.06;
  hull.castShadow = true; hull.receiveShadow = true; grp.add(hull);
  // mũi + lái: 2 thanh gỗ nhô cao hai đầu → dáng thuyền ghe, không phải cái bát
  [[0.46, 0.20], [-0.46, -0.10]].forEach(([dz, lean]) => {
    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.34, 0.06), MAT.wood);
    stem.position.set(0, 0.20, dz); stem.rotation.x = lean;
    stem.castShadow = true; grp.add(stem);
  });
  // (bỏ vành torus: nhìn từ xa nó đọc thành cái vòng, không ra mạn thuyền)
  // thuyền thúng nhỏ ở đuôi (chi tiết nhận diện thuyền cá)
  const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.035, 0.045, 7), MAT.wood);
  basket.position.set(0.04, 0.10, 0.32); grp.add(basket);
  // cột buồm + cần lái
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.017, 0.72, 5), MAT.wood);
  mast.position.set(0, 0.40, 0.02); mast.castShadow = true; grp.add(mast);
  const yard = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.42, 4), MAT.wood);
  yard.rotation.z = Math.PI/2; yard.position.set(0.01, 0.72, 0.02); grp.add(yard);
  // buồm tam giác, căng về phía đuôi
  const sailGeo = new THREE.BufferGeometry();
  sailGeo.setAttribute('position', new THREE.Float32BufferAttribute([
    0, 0.71, 0.02,   0, 0.30, 0.02,   -0.36, 0.66, 0.05,
  ], 3));
  sailGeo.setIndex([0, 1, 2]); sailGeo.computeVertexNormals();
  const sail = new THREE.Mesh(sailGeo, new THREE.MeshLambertMaterial({color: 0xF7F0DC, side: THREE.DoubleSide}));
  sail.castShadow = true; grp.add(sail);
  boatOrientation(grp);
  g.add(grp);
  return grp;
}
// Hướng thuyền ngẫu nhiên nhưng luôn "mũi" về phía khác nhau cho khung hình có nhịp.
function boatOrientation(grp){ grp.rotation.y = Math.random()*6.283; }
// Cù Lao Chàm: quần đảo 8 đảo. Đảo chính Hòn Lao (đỉnh 517 m) có chùa Hải Tạng
// mái ngói cong, rừng dừa nước; 7 đảo vệ tinh tách rời quanh, rạn san hô nông.
function buildCuLaoCham(){
  const g = new THREE.Group();
  const SEA = SEA_Y;
  const mainR = 3.4, mainTop = 2.6, seed = 0.31;
  // chùa nằm trên bậc đất đã san phẳng phía đông nam, hướng ra biển
  const px = 0.55, pz = 0.45;
  const pR = shoreR(Math.atan2(pz, px), mainR, seed);
  const padY = isleH(px, pz, pR, mainTop, 1.15);
  const pad = { x: px, z: pz, r: 1.55, y: padY };
  g.add(buildIsle(0, 0, mainR, mainTop, seed, { peak: 1.15, pad }).group);
  // vách đá dốc phía bắc đảo chính: tảng đá xếp lớp, tựa vào sườn
  const cliff = new THREE.MeshLambertMaterial({color: 0x9AA096, flatShading: true, emissive: 0x1A1A16, emissiveIntensity: 0.55});
  for (let i = 0; i < 16; i++){
    const a = -2.3 + i*0.17, R = shoreR(a, mainR, seed)*(0.80 + Math.random()*0.10);
    const x = Math.cos(a)*R, z = Math.sin(a)*R;
    const y = SEA + isleH(x, z, R, mainTop, 1.15);
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.30 + Math.random()*0.26, 1), cliff);
    m.position.set(x, y + 0.28, z);
    m.scale.set(1.1 + Math.random()*0.5, 1.6 + Math.random()*0.9, 0.8 + Math.random()*0.4);
    m.rotation.set(Math.random()*0.4, Math.random()*3, Math.random()*0.4);
    m.castShadow = true; g.add(m);
  }
  g.add(buildHaiTang(px, pz, SEA + padY, 0.15, 1.42));  // nghiêng nhẹ; scale vừa bệ đá (pad r=1.55)
  // rừng dừa + bụi rừng phủ kín sườn (chừa sân chùa)
  plantOnIsle(g, 0, 0, mainR, mainTop, seed, 16, 'palm', pad);
  plantOnIsle(g, 0, 0, mainR, mainTop, seed, 22, 'bush', pad);
  // 7 đảo vệ tinh: nhỏ, tách rời, mỗi đảo có bãi riêng; Hòn Khô Mẹ/Con có rạn san hô
  const sat = [
    [-4.9, 1.6, 1.05, 1.20, 0.72, 10], [4.8, 2.1, 0.92, 1.05, 1.44, 0],
    [4.3, -2.6, 0.78, 0.72, 2.15, 8], [-4.0, -3.1, 0.86, 0.60, 3.05, 0],
    [0.5, 4.7, 0.70, 0.52, 4.20, 0], [-5.8, -1.5, 0.62, 0.88, 5.10, 6],
    [2.1, 5.6, 0.50, 0.40, 5.90, 0],
  ];
  for (const [x, z, r, top, sd, coral] of sat){
    const isle = buildIsle(x, z, r, top, sd, { coral });
    g.add(isle.group);
    plantOnIsle(isle.group, x, z, r, top, sd, 4, 'palm');
  }
  // thuyền thúng ven bờ + thuyền buồm ra khơi
  // thuyền đặt đúng mực nước: nhóm đảo nằm ở y=0 nên SEA = SEA_Y
  boat(g, 2.6, 3.5, 0xE8E2D2, SEA + 0.10);
  boat(g, -3.2, 4.2, 0xEDE6D2, SEA + 0.10);
  return g;
}
// Chùa Hải Tạng (Cù Lao Chàm): tam quan + sân + chính điện mái ngói cong 2 tầng, tường quét vôi.
// s = 1 là cỡ cũ (~1.35 m ngang). Khung toàn cảnh cần 1.6 mới đọc ra "chùa".
function buildHaiTang(x, z, y, face = 0, s = 1){
  const grp = new THREE.Group(); grp.position.set(x, y, z); grp.rotation.y = face; grp.scale.setScalar(s);
  // tường vôi trắng ngà — sáng để nổi trên nền cỏ, không thành khối đen
  const wall = new THREE.MeshLambertMaterial({color: 0xF2EAD6, emissive: 0x2A2418, emissiveIntensity: 0.35});
  // ngói đỏ nâu, có chút self-light để mái không bị bóng đổ đè thành đen
  const tile = new THREE.MeshLambertMaterial({color: 0xA8482F, flatShading: true, emissive: 0x2A0D06, emissiveIntensity: 0.45});
  const wood = new THREE.MeshLambertMaterial({color: 0x8C5A32});
  const stone = new THREE.MeshLambertMaterial({color: 0xB8B2A2});
  // nền đá cao + sân rộng
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.12, 1.05), stone);
  base.position.y = 0.06; base.receiveShadow = true; grp.add(base);
  // chính điện: thân tường + mái cong 2 tầng
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.40, 0.58), wall);
  body.position.y = 0.32; body.castShadow = true; body.receiveShadow = true; grp.add(body);
  // Mái ngói: hai dốc nghiêng gặp nhau ở sống mái (nhìn từ trên vẫn ra mái, không phải tấm phẳng),
  // đầu đao vểnh lên ở 4 góc.
  const tier = (half, depth, rise, y) => {
    const t = new THREE.Group();
    const ang = Math.atan2(rise, half);
    const len = Math.hypot(half, rise) + 0.06;
    for (const sgn of [-1, 1]){
      const panel = new THREE.Mesh(new THREE.BoxGeometry(len, 0.10, depth), tile);
      panel.position.set(sgn*half/2, y + rise/2, 0);
      panel.rotation.z = -sgn*ang;
      panel.castShadow = true; t.add(panel);
    }
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.055, depth + 0.04), tile);
    ridge.position.set(0, y + rise + 0.01, 0); t.add(ridge);
    // đầu đao: 2 góc mái phía trước hếch lên (chỉ 2, nhìn nghiêng thấy rõ; 4 cái thành vệt ngang)
    [-1, 1].forEach(sx => {
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.13, 4), tile);
      tip.position.set(sx*(half + 0.01), y + 0.07, depth*0.44);
      tip.rotation.z = -sx*0.7; tip.rotation.x = 0.25;
      t.add(tip);
    });
    return t;
  };
  grp.add(tier(0.80, 0.82, 0.24, 0.40));   // mái dưới rộng
  grp.add(tier(0.60, 0.68, 0.30, 0.62));   // mái trên
  // đầu hồi (tam giác tường dưới mái trên) — không có thì nhìn thẳng thấy lỗ đen dưới mái
  {
    const sh = new THREE.Shape();
    sh.moveTo(-0.60, 0); sh.lineTo(0.60, 0); sh.lineTo(0, 0.33); sh.lineTo(-0.60, 0);
    const gable = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, {depth: 0.56, bevelEnabled: false}), wall);
    gable.position.set(0, 0.52, -0.28);
    grp.add(gable);
  }
  // cửa gỗ + cột hiên trước
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 0.03), wood);
  door.position.set(0, 0.30, 0.30); grp.add(door);
  [-0.34, -0.11, 0.11, 0.34].forEach(dx => {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.40, 6), wood);
    c.position.set(dx, 0.32, 0.34); grp.add(c);
  });
  // tam quan: 2 cột + mái nhỏ trước sân → đọc ra "cổng chùa" (đặt ra ngoài mái chùa)
  [[-0.30, 0.66], [0.30, 0.66]].forEach(([dx, dz]) => {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.034, 0.46, 6), wall);
    c.position.set(dx, 0.40, dz); grp.add(c);
  });
  const gate = new THREE.Mesh(new THREE.BoxGeometry(0.80, 0.09, 0.30), tile);
  gate.position.set(0, 0.68, 0.66); gate.castShadow = true; grp.add(gate);
  // sân trước chùa
  const yard = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.04, 0.80), stone);
  yard.position.set(0, 0.03, 0.45); yard.receiveShadow = true; grp.add(yard);
  // cây bồ đề nhỏ bên sân — điểm nhận diện chùa
  const bodhi = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 1), new THREE.MeshLambertMaterial({color: 0x2F7040, flatShading: true}));
  bodhi.position.set(-1.02, 0.50, 0.50); bodhi.scale.set(0.8, 0.7, 0.8); grp.add(bodhi);
  const bTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.40, 5), wood);
  bTrunk.position.set(-1.02, 0.24, 0.50); grp.add(bTrunk);
  return grp;
}
// Côn Đảo: đảo Côn Sơn lớn (núi Thánh Giá 577 m) + các đảo nhỏ tách rời quanh;
// bãi cát phía nam cho rùa biển lên đẻ trứng.
function buildConDao(){
  const g = new THREE.Group();
  const mainR = 2.7, mainTop = 3.1, seed = 0.63;
  g.add(buildIsle(0, 0, mainR, mainTop, seed, { peak: 1.15 }).group);
  plantOnIsle(g, 0, 0, mainR, mainTop, seed, 14, 'palm');
  plantOnIsle(g, 0, 0, mainR, mainTop, seed, 20, 'bush');
  // đảo vệ tinh: Hòn Bà, Hòn Tài, Hòn Trác… tách rời, có rạn san hô
  [[-3.6, 0.9, 0.80, 0.95, 1.2, 6], [3.4, 1.4, 0.72, 0.80, 2.4, 0],
   [3.0, -2.0, 0.62, 0.55, 3.3, 8], [-3.2, -2.2, 0.56, 0.48, 4.6, 0]].forEach(([x, z, r, top, sd, coral]) => {
    const isle = buildIsle(x, z, r, top, sd, { coral });
    g.add(isle.group);
    plantOnIsle(isle.group, x, z, r, top, sd, 3, 'palm');
  });
  // rùa biển trên bãi cát phía nam
  const shell = new THREE.MeshLambertMaterial({ color: 0x4C6B4A });
  const t = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 8, 0, 6.283, 0, 1.2), shell);
  body.scale.set(1, 0.5, 1.15); t.add(body);
  [[-0.28, 0.1], [0.28, 0.1], [-0.26, -0.22], [0.26, -0.22]].forEach(([dx, dz]) => {
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), shell);
    f.scale.set(1.4, 0.35, 0.8); f.position.set(dx, 0, dz); t.add(f);
  });
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), shell);
  head.position.set(0, 0.02, 0.28); t.add(head);
  const tfx = 0.35, tfz = 2.55;
  t.position.set(tfx, SEA_Y + isleH(tfx, tfz, shoreR(Math.atan2(tfz, tfx), mainR, seed), mainTop, 1.15) + 0.05, tfz);
  t.rotation.y = 0.6; g.add(t);
  boat(g, 2.9, 3.2, 0xE8E2D2, SEA_Y + 0.10);
  return g;
}
// Lý Sơn: đảo núi lửa — 5 miệng núi thấp trên đảo chính, ruộng tỏi xếp hàng, đảo Bé tách rời.
function buildLySon(){
  const g = new THREE.Group();
  const mainR = 2.5, mainTop = 1.9, seed = 0.88;
  g.add(buildIsle(0, 0, mainR, mainTop, seed, { peak: 0.7 }).group);
  // miệng núi lửa: vành đá bazan + lòng tối, đặt trên mặt đảo
  const crater = new THREE.MeshLambertMaterial({ color: 0x6B5240, flatShading: true });
  const holeMat = new THREE.MeshBasicMaterial({ color: 0x241A15 });
  [[0, 0.1, 1.15, 1.05], [-1.35, -0.75, 0.62, 0.55], [1.25, -0.85, 0.50, 0.45],
   [0.35, -1.55, 0.42, 0.36], [-1.1, 1.05, 0.38, 0.32]].forEach(([x, z, r, h], i) => {
    const y = isleH(x, z, shoreR(Math.atan2(z, x), mainR, seed), mainTop, 0.7);
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(r*0.55, r, h, 12, 1, false), crater);
    cone.position.set(x, SEA_Y + y + h/2, z); cone.castShadow = true; g.add(cone);
    const hole = new THREE.Mesh(new THREE.CircleGeometry(r*0.34, 12), holeMat);
    hole.rotation.x = -Math.PI/2; hole.position.set(x, SEA_Y + y + h + 0.01, z); g.add(hole);
    if (i === 0){
      const rim = new THREE.Mesh(new THREE.TorusGeometry(r*0.5, 0.14, 6, 16), crater);
      rim.rotation.x = Math.PI/2; rim.position.set(x, SEA_Y + y + h, z); g.add(rim);
    }
  });
  // ruộng tỏi: dải đất nâu đỏ + luống lá xanh trên sườn nam
  const soil = new THREE.MeshLambertMaterial({ color: 0x8A4F38 });
  const leaf = new THREE.MeshLambertMaterial({ color: 0x5E9B4C, flatShading: true });
  for (let r = 0; r < 3; r++){
    const f = new THREE.Mesh(new THREE.PlaneGeometry(2.0 - r*0.25, 0.34), soil);
    f.rotation.x = -Math.PI/2;
    f.position.set(0.1 + r*0.1, SEA_Y + 0.30 + r*0.02, 1.35 + r*0.34); g.add(f);
    for (let i = 0; i < 8; i++){
      const b = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.14, 4), leaf);
      b.position.set(-0.8 + i*0.22 + r*0.08, SEA_Y + 0.37 + r*0.02, 1.35 + r*0.34); g.add(b);
    }
  }
  plantOnIsle(g, 0, 0, mainR, mainTop, seed, 5, 'palm');
  plantOnIsle(g, 0, 0, mainR, mainTop, seed, 10, 'bush');
  // đảo Bé: nhỏ, tách rời, có bãi cát
  const be = buildIsle(3.6, 1.6, 0.68, 0.45, 2.7, {});
  g.add(be.group);
  plantOnIsle(be.group, 3.6, 1.6, 0.68, 0.45, 2.7, 3, 'palm');
  boat(g, -2.6, 3.0, 0xEDE6D2, SEA_Y + 0.10);
  return g;
}
// Phú Quốc: đảo dài bắc–nam — hai doi đảo nối nhau, rừng dừa dày, bãi cát trắng phía tây.
function buildPhuQuoc(){
  const g = new THREE.Group();
  const seed = 1.12;
  // doi bắc + doi nam chồng mép nhau tạo dáng dài, không phải đảo tròn
  g.add(buildIsle(0, -1.5, 2.2, 2.2, seed, { peak: 0.95 }).group);
  g.add(buildIsle(0.35, 1.35, 1.9, 1.6, 2.44, { peak: 0.8 }).group);
  plantOnIsle(g, 0, -1.5, 2.2, 2.2, seed, 12, 'palm');
  plantOnIsle(g, 0, -1.5, 2.2, 2.2, seed, 16, 'bush');
  plantOnIsle(g, 0.35, 1.35, 1.9, 1.6, 2.44, 9, 'palm');
  plantOnIsle(g, 0.35, 1.35, 1.9, 1.6, 2.44, 12, 'bush');
  // quần đảo An Thới: cụm đảo nhỏ phía nam
  [[2.9, 2.4, 0.52, 0.40, 3.3, 6], [3.5, 0.9, 0.42, 0.30, 4.1, 0],
   [-2.4, 2.6, 0.38, 0.26, 5.0, 4]].forEach(([x, z, r, top, sd, coral]) => {
    const isle = buildIsle(x, z, r, top, sd, { coral });
    g.add(isle.group);
    plantOnIsle(isle.group, x, z, r, top, sd, 2, 'palm');
  });
  boat(g, -3.0, 0.4, 0xE4DECB, SEA_Y + 0.10);
  return g;
}
// Vịnh Nha Trang: vịnh nhiều đảo — Hòn Tre lớn, Hòn Mun có rạn san hô dày, các đảo nhỏ rải quanh.
function buildNhaTrang(){
  const g = new THREE.Group();
  const mainR = 2.3, mainTop = 2.1, seed = 1.71;
  g.add(buildIsle(0, 0, mainR, mainTop, seed, { peak: 0.9 }).group);
  plantOnIsle(g, 0, 0, mainR, mainTop, seed, 11, 'palm');
  plantOnIsle(g, 0, 0, mainR, mainTop, seed, 15, 'bush');
  // Hòn Mun ở phía đông: nhỏ, rạn san hô dày
  const mun = buildIsle(3.1, -0.4, 0.72, 0.55, 2.2, { coral: 14 });
  g.add(mun.group);
  plantOnIsle(mun.group, 3.1, -0.4, 0.72, 0.55, 2.2, 2, 'palm');
  // đảo nhỏ còn lại trong vịnh
  [[-2.9, 1.2, 0.58, 0.44, 3.0, 5], [-2.4, -2.1, 0.48, 0.34, 4.2, 0],
   [1.4, 2.6, 0.42, 0.28, 5.4, 3]].forEach(([x, z, r, top, sd, coral]) => {
    const isle = buildIsle(x, z, r, top, sd, { coral });
    g.add(isle.group);
    plantOnIsle(isle.group, x, z, r, top, sd, 2, 'palm');
  });
  boat(g, 1.9, 1.9, 0xEDE6D2, SEA_Y + 0.10);
  return g;
}

/* ============================================================
   VÙNG 5 · NON NƯỚC — 5 địa danh di sản miền Trung – Bắc
   ============================================================ */
// Mái ngói hai dốc, sống mái chạy dọc z, đầu đao 4 góc vểnh lên.
// Dùng chung cho Huế / Hội An / Bái Đính (xoay y=π/2 khi cần sống mái dọc x).
function tiledRoof(w, d, rise, mat, opt = {}){
  const t = new THREE.Group();
  const half = w/2, ang = Math.atan2(rise, half), len = Math.hypot(half, rise) + 0.06;
  for (const sgn of [-1, 1]){
    const panel = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, d), mat);
    panel.position.set(sgn*half/2, rise/2, 0);
    panel.rotation.z = -sgn*ang;
    panel.castShadow = true; t.add(panel);
  }
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.09, d + 0.08), mat);
  ridge.position.y = rise + 0.02; t.add(ridge);
  if (opt.tips !== false){
    for (const sx of [-1, 1]) for (const sz of [-1, 1]){
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.18, 4), mat);
      tip.position.set(sx*(half + 0.02), rise*0.10 + 0.09, sz*(d/2 - 0.03));
      tip.rotation.z = -sx*0.8; tip.rotation.x = sz*0.35;
      t.add(tip);
    }
  }
  return t;
}
// Cờ đỏ sao vàng vẽ bằng canvas (cột cờ Kỳ Đài).
function vnFlagTex(){
  const cv = document.createElement('canvas'); cv.width = 96; cv.height = 64;
  const c = cv.getContext('2d');
  c.fillStyle = '#DA251D'; c.fillRect(0,0,96,64);
  c.fillStyle = '#FFE24A'; c.beginPath();
  for (let i=0;i<10;i++){
    const a = -Math.PI/2 + i*Math.PI/5, r = i%2 ? 9 : 21;
    const x = 48 + Math.cos(a)*r, y = 32 + Math.sin(a)*r;
    i ? c.lineTo(x,y) : c.moveTo(x,y);
  }
  c.closePath(); c.fill();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// Tháp Chăm (kalan): thân vuông thuôn, gờ gạch, cửa vòm tối, mái nhiều tầng thu nhỏ + chóp.
// opt.ruined: tháp đổ — chỉ còn 2 tầng mái lệch và gạch vỡ quanh chân.
function chamTower(w, h, brick, dark, opt = {}){
  const g = new THREE.Group();
  const ruined = !!opt.ruined;
  const bodyH = h * (ruined ? 0.30 : 0.50);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(w*0.40, w*0.50, bodyH, 4, 1), brick);
  body.rotation.y = Math.PI/4;
  body.position.y = bodyH/2 + 0.06;
  body.castShadow = true; body.receiveShadow = true; g.add(body);
  const foot = new THREE.Mesh(new THREE.BoxGeometry(w*1.08, 0.10, w*1.08), dark);
  foot.position.y = 0.05; g.add(foot);
  const belt = new THREE.Mesh(new THREE.BoxGeometry(w*0.92, 0.08, w*0.92), dark);
  belt.position.y = bodyH + 0.06; g.add(belt);
  // cửa vòm trên mặt trước (+z): khoét tối + vòm gạch + 2 trụ ốp
  const dh = bodyH*0.52, dw = w*0.24;
  const door = new THREE.Mesh(new THREE.PlaneGeometry(dw, dh), new THREE.MeshBasicMaterial({color:0x140B07}));
  door.position.set(0, dh/2 + 0.14, w*0.355); g.add(door);
  const arch = new THREE.Mesh(new THREE.TorusGeometry(dw*0.5, 0.028, 4, 8, Math.PI), dark);
  arch.position.set(0, dh + 0.14, w*0.355); g.add(arch);
  for (const sx of [-1, 1]){
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.07, dh*0.9, 0.05), dark);
    pil.position.set(sx*(dw*0.5 + 0.08), dh*0.45 + 0.14, w*0.36); g.add(pil);
  }
  if (!ruined){
    let tw = w*0.92, y = bodyH + 0.14;
    for (let i=0;i<4;i++){
      const th = h*0.085;
      const t = new THREE.Mesh(new THREE.BoxGeometry(tw, th, tw), i % 2 ? dark : brick);
      t.position.y = y + th/2; t.castShadow = true; g.add(t);
      y += th*0.90; tw *= 0.80;
    }
    const fin = new THREE.Mesh(new THREE.ConeGeometry(tw*0.62, h*0.11, 4), dark);
    fin.position.y = y + h*0.05; fin.rotation.y = Math.PI/4; g.add(fin);
  } else {
    let tw = w*0.92, y = bodyH + 0.14;
    for (let i=0;i<2;i++){
      const th = h*0.08;
      const t = new THREE.Mesh(new THREE.BoxGeometry(tw, th, tw), dark);
      t.position.set(i*0.05, y + th/2, -i*0.04); t.rotation.z = i*0.08; g.add(t);
      y += th*0.9; tw *= 0.8;
    }
    for (let i=0;i<4;i++){
      const rub = new THREE.Mesh(new THREE.BoxGeometry(0.10 + Math.random()*0.12, 0.06, 0.08 + Math.random()*0.10), dark);
      rub.position.set(-w*0.5 - Math.random()*0.4, 0.06, (Math.random()-0.5)*w);
      rub.rotation.y = Math.random()*3; g.add(rub);
    }
  }
  return g;
}
// Cao độ gò đất: đỉnh t=0 cao H, mép t=1 chìm dưới nền (không lộ cạnh đĩa),
// đường cong smoothstep — độ dốc bằng 0 ở cả đỉnh lẫn mép nên mép hoà vào nền.
const MOUND_SINK = 0.70;
function moundY(t, H){ const s = Math.max(0, 1 - t); return -MOUND_SINK + (H + MOUND_SINK)*s*s*(3 - 2*s); }
// Mesa: mặt đỉnh phẳng tới t=flatT rồi bo vai tròn chìm xuống nền — thay khối trụ cạnh cắt thẳng.
function mesaY(t, H, flatT){
  if (t <= flatT) return H;
  const s = Math.max(0, 1 - (t - flatT)/(1 - flatT));
  return -MOUND_SINK + (H + MOUND_SINK)*s*s*(3 - 2*s);
}
// Gò đất vòm: màu đất trên đỉnh → cỏ ở mép, cạnh gợn nhiễu cho khỏi tròn trịa.
function makeMound(R, H, topC, midC, edgeC, seed = 0, seg = 30, rings = 8){
  return makeTerrain(R, H, 0, topC, midC, edgeC, seed, seg, rings);
}
function makeMesa(R, H, flatT, topC, midC, edgeC, seed = 0, seg = 34, rings = 10){
  return makeTerrain(R, H, flatT, topC, midC, edgeC, seed, seg, rings);
}
// Nền đất mềm dưới địa danh: bám đúng địa hình (không phải đĩa phẳng dán lên cỏ), phủ
// đúng tông đất ở giữa rồi chuyển dần sang TH.grass ở vành ngoài. Mép biến mất nhờ MÀU
// (không nhờ hạ thấp): hạ vành thì lưới cắt qua địa hình, giao tuyến hiện thành viền lởm chởm.
function groundPatch(R, topC, seed = 0, opts){
  const seg = 44, rings = 22;
  const flat = (opts && opts.flat) != null ? opts.flat : 0.62;
  // lift > sai số nội suy của lưới địa hình nền (lưới thưa, đỉnh ô lệch khỏi terrainH)
  // — để 0.03 là mặt nền bị lưới nền cắt lên thành đốm xanh lốm đốm.
  const lift = (opts && opts.lift) != null ? opts.lift : 0.075;
  const cT = new THREE.Color(topC), cG = new THREE.Color(TH.grass), tmp = new THREE.Color();
  // màu giữa = tông nền đã pha sẵn 42% màu cỏ, nên dải chuyển màu êm: mép không còn
  // là đường ranh giữa hai màu đậm.
  const cM = new THREE.Color(topC).lerp(cG, 0.42);
  const b0 = (opts && opts.b0) != null ? opts.b0 : flat;
  const b1 = (opts && opts.b1) != null ? opts.b1 : 0.99;
  const pos = [], cols = [], idx = [];
  for (let j=0;j<=rings;j++){
    const t = j/rings;
    for (let i=0;i<=seg;i++){
      const a = (i/seg)*Math.PI*2;
      const wob = 1 + (vnoise(Math.cos(a)*1.9 + seed, Math.sin(a)*1.9 + seed) - 0.5)*0.16*(1 - t*0.4);
      const x = Math.cos(a)*R*t*wob, z = Math.sin(a)*R*t*wob;
      // Nền bám địa hình, cao hơn mặt cỏ đúng `lift` trên toàn mặt (không hạ vành).
      pos.push(x, padY(x, z) + lift, z);
      if (t < b0) tmp.copy(cT).lerp(cM, t/b0);
      else        tmp.copy(cM).lerp(cG, THREE.MathUtils.clamp((t - b0)/(b1 - b0), 0, 1));
      cols.push(tmp.r, tmp.g, tmp.b);
    }
  }
  for (let j=0;j<rings;j++) for (let i=0;i<seg;i++){
    const a = j*(seg+1)+i, b = a+seg+1;
    idx.push(a, b, a+1, a+1, b, b+1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols,3));
  geo.setIndex(idx); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({vertexColors:true, side:THREE.DoubleSide}));
  m.receiveShadow = true;
  return m;
}
function makeTerrain(R, H, flatT, topC, midC, edgeC, seed, seg, rings){
  const pos = [], cols = [], idx = [];
  const cT = new THREE.Color(topC), cM = new THREE.Color(midC), cE = new THREE.Color(edgeC), tmp = new THREE.Color();
  for (let j=0;j<=rings;j++){
    const t = j/rings, y = flatT ? mesaY(t, H, flatT) : moundY(t, H);
    for (let i=0;i<=seg;i++){
      const a = (i/seg)*Math.PI*2;
      const wob = 1 + (vnoise(Math.cos(a)*2.1 + seed, Math.sin(a)*2.1 + seed) - 0.5)*0.22*(1 - t*0.6);
      pos.push(Math.cos(a)*R*t*wob, y, Math.sin(a)*R*t*wob);
      tmp.copy(t > 0.5 ? cT : cM).lerp(cE, THREE.MathUtils.clamp((1 - t)*1.6 - 0.15, 0, 1));
      cols.push(tmp.r, tmp.g, tmp.b);
    }
  }
  for (let j=0;j<rings;j++) for (let i=0;i<seg;i++){
    const a = j*(seg+1)+i, b = a+seg+1;
    idx.push(a, b, a+1, a+1, b, b+1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols,3));
  geo.setIndex(idx); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({vertexColors:true, side:THREE.DoubleSide}));
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
// Vành đá tảng + bụi cỏ quanh chân gò: phá đường viền gò, nối gò với nền.
function skirtBase(g, R, yAt, rockMats, bushMat, nRock = 10, nBush = 8){
  for (let i=0;i<nRock;i++){
    const a = (i/nRock)*6.283 + Math.random()*0.5;
    const r = R*(0.72 + Math.random()*0.22);
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16 + Math.random()*0.26, 0), rockMats[i % rockMats.length]);
    b.position.set(Math.cos(a)*r, yAt(r) + 0.05, Math.sin(a)*r);
    b.rotation.set(Math.random()*3, Math.random()*3, Math.random()*3);
    b.scale.set(1.2, 0.7, 1.0); b.castShadow = true; g.add(b);
  }
  for (let i=0;i<nBush;i++){
    const a = (i/nBush)*6.283 + Math.random()*0.8;
    const r = R*(0.86 + Math.random()*0.16);
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13 + Math.random()*0.18, 1), bushMat);
    b.position.set(Math.cos(a)*r, yAt(r) + 0.14, Math.sin(a)*r);
    b.scale.set(1.3, 0.75, 1.2); b.castShadow = true; g.add(b);
  }
}

/* ---------- chi tiết cảnh vật quanh địa danh vùng 5 ----------
   Mọi chi tiết gắn vào group của địa danh (toạ độ cục bộ) nên tự theo sân padY.
   Rải theo "cụm" (cluster) chứ không vòng tròn đều, để chỗ dày chỗ trống. */
let CUR_PAD = null;                                         // địa danh đang dựng (đổi toạ độ cục bộ → thế giới)
// cao độ mặt đất tại điểm cục bộ (x,z) của group đang dựng
const padY = (x, z) => CUR_PAD ? terrainH(CUR_PAD.x + x, CUR_PAD.z + z) - CUR_PAD.padY : 0;
// Cụm chi tiết: tâm + bán kính rải + số món, rải so le quanh tâm.
function inCluster(g, cx, cz, spread, n, fn){
  for (let i=0;i<n;i++){
    const a = Math.random()*6.283, d = spread*Math.sqrt(Math.random());
    fn(cx + Math.cos(a)*d, cz + Math.sin(a)*d, i, a);
  }
}
// mảng đá vụn: tảng dẹt nhỏ rải trong cụm
function rubble(g, x, y, z, mats, n = 3){
  for (let i=0;i<n;i++){
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.07 + Math.random()*0.10, 0), mats[i % mats.length]);
    m.position.set(x + (Math.random()-0.5)*0.5, y + 0.05, z + (Math.random()-0.5)*0.5);
    m.rotation.set(Math.random()*3, Math.random()*3, Math.random()*3);
    m.scale.set(1.3, 0.6, 1.0); m.castShadow = true; g.add(m);
  }
}
// đường mòn đất: dải mảnh uốn nhẹ, sát mặt địa hình
function dirtPath(g, pts, w, yFn, color = 0x9A7C52){
  const vp = [], vi = [], N = 12;
  for (let i=0;i<=N;i++){
    const t = i/N, seg = Math.min(pts.length-2, Math.floor(t*(pts.length-1)));
    const q0 = pts[seg], q1 = pts[seg+1], lt = (t*(pts.length-1)) % 1;
    const x = q0[0] + (q1[0]-q0[0])*lt, z = q0[1] + (q1[1]-q0[1])*lt;
    const dx = q1[0]-q0[0], dz = q1[1]-q0[1], L = Math.hypot(dx, dz) || 1;
    const nx = -dz/L, nz = dx/L, hw = w*(1 - 0.25*Math.abs(Math.sin(t*Math.PI)));
    vp.push(x + nx*hw, yFn(x + nx*hw, z + nz*hw) + 0.03, z + nz*hw);
    vp.push(x - nx*hw, yFn(x - nx*hw, z - nz*hw) + 0.03, z - nz*hw);
    if (i < N){ const a = i*2; vi.push(a, a+1, a+2, a+1, a+3, a+2); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vp, 3));
  geo.setIndex(vi); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({color, side:THREE.DoubleSide,
    polygonOffset:true, polygonOffsetFactor:-1}));
  m.receiveShadow = true; g.add(m);
}
// mương nước nhỏ chạy theo đường gấp khúc: lòng nước + 2 bờ đất thấp
function streamlet(g, pts, w, yFn){
  const vp = [], vi = [], bp = [], bi = [], N = 12;
  for (let i=0;i<=N;i++){
    const t = i/N, seg = Math.min(pts.length-2, Math.floor(t*(pts.length-1)));
    const q0 = pts[seg], q1 = pts[seg+1], lt = (t*(pts.length-1)) % 1;
    const x = q0[0] + (q1[0]-q0[0])*lt, z = q0[1] + (q1[1]-q0[1])*lt;
    const dx = q1[0]-q0[0], dz = q1[1]-q0[1], L = Math.hypot(dx, dz) || 1;
    const nx = -dz/L, nz = dx/L, y = yFn(x, z);
    vp.push(x + nx*w, y + 0.05, z + nz*w,  x - nx*w, y + 0.05, z - nz*w);
    for (const s of [-1, 1]){
      const bx = x + nx*w*s, bz = z + nz*w*s, by = yFn(bx, bz);
      bp.push(bx, by + 0.10, bz,  bx + nx*0.22*s, by + 0.16, bz + nz*0.22*s);
    }
    if (i < N){ const a = i*2, b = i*4; vi.push(a, a+1, a+2, a+1, a+3, a+2); bi.push(b, b+1, b+2, b+1, b+3, b+2); }
  }
  const wg = new THREE.BufferGeometry();
  wg.setAttribute('position', new THREE.Float32BufferAttribute(vp, 3));
  wg.setIndex(vi); wg.computeVertexNormals(); g.add(new THREE.Mesh(wg, MAT.water));
  const bg = new THREE.BufferGeometry();
  bg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3));
  bg.setIndex(bi); bg.computeVertexNormals();
  const bank = new THREE.Mesh(bg, new THREE.MeshLambertMaterial({color:0x8A7452, side:THREE.DoubleSide}));
  bank.receiveShadow = true; g.add(bank);
}
// khóm cỏ cao / khóm hoa: chùm hình nhỏ vươn lên
function tuft(g, x, y, z, mat, kind){
  if (kind === 'flower'){
    const n = 3 + (Math.random()*3|0);
    for (let i=0;i<n;i++){
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.055 + Math.random()*0.02, 6, 4), mat);
      f.position.set(x + (Math.random()-0.5)*0.30, y + 0.16 + Math.random()*0.10, z + (Math.random()-0.5)*0.30);
      g.add(f);
    }
    return;
  }
  const n = 4 + (Math.random()*4|0);
  for (let i=0;i<n;i++){
    const b = new THREE.Mesh(new THREE.ConeGeometry(0.035 + Math.random()*0.03, 0.18 + Math.random()*0.22, 4), mat);
    b.position.set(x + (Math.random()-0.5)*0.44, y + 0.10, z + (Math.random()-0.5)*0.44);
    b.rotation.set((Math.random()-0.5)*0.35, Math.random()*3, (Math.random()-0.5)*0.35);
    g.add(b);
  }
}
// gốc cây đổ: thân nằm ngang + bộ rễ bung đất
function fallenLog(g, x, y, z, rotY, len, rad, mat){
  const grp = new THREE.Group(); grp.position.set(x, y, z); grp.rotation.y = rotY;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad*1.15, len, 6), mat);
  body.rotation.z = Math.PI/2; body.position.y = rad*0.9; grp.add(body);
  const root = new THREE.Mesh(new THREE.CylinderGeometry(rad*1.9, rad*0.7, rad*2.4, 6), mat);
  root.rotation.z = Math.PI/2; root.position.set(-len/2 - rad*0.7, rad*1.4, 0); grp.add(root);
  grp.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  g.add(grp);
}
// hàng rào gỗ/đá thấp: cọc + thanh ngang
function fenceRun(g, x0, z0, x1, z1, yFn, mat, h = 0.30, posts = 5){
  const dx = x1-x0, dz = z1-z0, L = Math.hypot(dx, dz), ry = -Math.atan2(dz, dx);
  for (let i=0;i<posts;i++){
    const t = (i+0.5)/posts, x = x0 + dx*t, z = z0 + dz*t, y = yFn(x, z);
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.034, h, 4), mat);
    p.position.set(x, y + h/2, z); g.add(p);
  }
  for (let k=0;k<2;k++){
    const r = new THREE.Mesh(new THREE.BoxGeometry(L, 0.028, 0.024), mat);
    r.position.set((x0+x1)/2, yFn((x0+x1)/2, (z0+z1)/2) + h*0.38 + k*h*0.36, (z0+z1)/2);
    r.rotation.y = ry; g.add(r);
  }
}
// gom nhiều hình nhỏ vào 1 InstancedMesh để không nở draw call
function instScatter(g, geo, mat, items){
  if (!items.length) return null;
  const m = new THREE.InstancedMesh(geo, mat, items.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(),
        s = new THREE.Vector3(), e = new THREE.Euler();
  items.forEach((it, i)=>{
    v.set(it.x, it.y, it.z); e.set(it.rx||0, it.ry||0, it.rz||0); q.setFromEuler(e);
    s.set(it.sx||1, it.sy||1, it.sz||1);
    m4.compose(v, q, s); m.setMatrixAt(i, m4);
  });
  m.castShadow = true; m.receiveShadow = true; g.add(m); return m;
}
// Người tí hon để so tỉ lệ công trình: thân trụ bè + đầu cầu to hơn thân, cao ~0.14.
// Đầu to hơn thân là điều kiện để ở tỉ lệ này nó đọc ra NGƯỜI chứ không ra "cây nến".
// p.y bỏ trống thì tự lấy cao độ địa hình; p.k là hệ số phóng to (người gần to hơn).
function tinyFolk(g, list, cols){
  const bodyGeo = new THREE.CylinderGeometry(0.026, 0.034, 0.075, 5);
  const headGeo = new THREE.SphereGeometry(0.036, 6, 4);
  const bodyI = cols.map(()=>[]), headI = [];
  list.forEach((p, i)=>{
    const y = p.y != null ? p.y : padY(p.x, p.z), k = p.k || 1;
    bodyI[i % cols.length].push({x:p.x, y:y + 0.038*k, z:p.z, sx:k, sy:k, sz:k, ry:p.ry || 0});
    headI.push({x:p.x, y:y + 0.098*k, z:p.z, sx:k, sy:k, sz:k});
  });
  bodyI.forEach((b, i)=> instScatter(g, bodyGeo,
    new THREE.MeshLambertMaterial({color:cols[i], flatShading:true}), b));
  instScatter(g, headGeo, new THREE.MeshLambertMaterial({color:0xE8C9A0}), headI);
}
// mảng rêu bám thân tháp (mỹ Sơn ẩm, tháp cổ rêu phủ).
function mossPatches(g, w, bodyH, mat, n = 4){
  for (let i=0;i<n;i++){
    const a = Math.random()*6.283;
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.05 + Math.random()*0.05, 0), mat);
    m.position.set(Math.cos(a)*w*0.40, 0.18 + Math.random()*bodyH*0.8, Math.sin(a)*w*0.40);
    m.scale.set(1.4, 0.6, 1.4); g.add(m);
  }
}

// Cố đô Huế: Kinh thành có hào nước bao quanh, tường thành vàng có lỗ súng, cổng phụ 2 bên,
// Ngọ Môn 3 cửa + lầu 2 tầng mái, cột cờ Kỳ Đài phía sau, hồ sen trước mặt, cây trong thành.
function buildHue(){
  const g = new THREE.Group();
  const gold = new THREE.MeshLambertMaterial({color:0xD9B45C, emissive:0x2E2109, emissiveIntensity:0.45});
  const goldDk = new THREE.MeshLambertMaterial({color:0xB78F3E});
  const stone = new THREE.MeshLambertMaterial({color:0x9C948A});
  const tile = new THREE.MeshLambertMaterial({color:0xB0532F, flatShading:true, emissive:0x2A0C05, emissiveIntensity:0.45});
  const red = new THREE.MeshLambertMaterial({color:0x9E3324, emissive:0x220906, emissiveIntensity:0.35});
  const W = 5.0, H = 0.82, T = 0.30, GAP = 1.7;
  const wallSeg = (len, x, z, horiz)=>{
    const m = new THREE.Mesh(horiz ? new THREE.BoxGeometry(len, H, T) : new THREE.BoxGeometry(T, H, len), gold);
    m.position.set(x, H/2 + 0.14, z); g.add(m);
    const base = new THREE.Mesh(horiz ? new THREE.BoxGeometry(len, 0.18, T + 0.12) : new THREE.BoxGeometry(T + 0.12, 0.18, len), stone);
    base.position.set(x, 0.09, z); g.add(base);
    const n = Math.max(2, Math.round(len/0.42));
    for (let i=0;i<n;i++){
      const off = (i + 0.5)/n*len - len/2;
      const mer = new THREE.Mesh(new THREE.BoxGeometry(horiz ? 0.18 : T, 0.16, horiz ? T : 0.18), goldDk);
      mer.position.set(x + (horiz ? off : 0), H + 0.22, z + (horiz ? 0 : off));
      g.add(mer);
    }
  };
  // hào nước quanh Kinh thành: 1 vòng kín phẳng, góc bo theo tường, mặt nước ngang cỏ (không cạnh nổi)
  const moatIn = W/2 + 0.30, moatOut = moatIn + 0.80, mRad = 0.55;
  const sqPath = (half, rad, Path)=>{
    const p = new Path(), h = half, r = Math.min(rad, h*0.9);
    p.moveTo(-h + r, -h);
    p.lineTo(h - r, -h);  p.quadraticCurveTo(h, -h, h, -h + r);
    p.lineTo(h, h - r);   p.quadraticCurveTo(h, h, h - r, h);
    p.lineTo(-h + r, h);  p.quadraticCurveTo(-h, h, -h, h - r);
    p.lineTo(-h, -h + r); p.quadraticCurveTo(-h, -h, -h + r, -h);
    return p;
  };
  const moatShape = sqPath(moatOut, mRad + 0.35, THREE.Shape);
  moatShape.holes.push(sqPath(moatIn, mRad, THREE.Path));
  const moat = new THREE.Mesh(new THREE.ShapeGeometry(moatShape, 8), MAT.water);
  moat.rotation.x = -Math.PI/2; moat.position.y = 0.02; g.add(moat);
  const sideLen = (W - GAP)/2;
  wallSeg(sideLen, -(GAP + sideLen)/2, W/2, true);   // mặt trước, chừa cửa giữa
  wallSeg(sideLen,  (GAP + sideLen)/2, W/2, true);
  wallSeg(W, 0, -W/2, true);                          // mặt sau
  wallSeg(W, -W/2, 0, false);                         // hai cạnh
  wallSeg(W,  W/2, 0, false);
  // cổng phụ hai cạnh: cửa vòm nhỏ trên nền đá, chòi gác mái ngói
  [-1, 1].forEach(s=>{
    const sg = new THREE.Group(); sg.position.set(s*(W/2), 0, 0); sg.rotation.y = s*Math.PI/2;
    const sb = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.00, 0.52), gold);
    sb.position.y = 0.50; sg.add(sb);
    const door = new THREE.Mesh(new THREE.PlaneGeometry(0.30, 0.40), new THREE.MeshBasicMaterial({color:0x120C08}));
    door.position.set(0, 0.28, 0.265); sg.add(door);
    const arch = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.028, 4, 8, Math.PI), goldDk);
    arch.position.set(0, 0.48, 0.265); sg.add(arch);
    const sr = tiledRoof(1.15, 0.62, 0.24, tile); sr.position.y = 1.04; sg.add(sr);
    g.add(sg);
  });
  // cây trong thành: tán lá thấp gần các góc, lấp khoảng cỏ trống
  const leaf = new THREE.MeshLambertMaterial({color:0x3F7A46, flatShading:true});
  const trunk = new THREE.MeshLambertMaterial({color:0x5A4028});
  [[-1.9, -1.6], [1.6, -1.9], [-1.7, 1.3], [2.05, 1.15], [-2.3, 0.1], [0.4, -2.2]].forEach(([tx, tz], i)=>{
    const th = 0.34 + (i%3)*0.07;
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, th, 5), trunk);
    tr.position.set(tx, th/2, tz); g.add(tr);
    const cn = new THREE.Mesh(new THREE.IcosahedronGeometry(0.20 + (i%2)*0.06, 1), leaf);
    cn.position.set(tx, th + 0.14, tz); cn.scale.set(1, 1.25, 1); cn.castShadow = true; g.add(cn);
  });
  // Ngọ Môn: nền vàng, 3 cửa vòm, lầu Ngũ Phụng 2 tầng mái
  const gate = new THREE.Group(); gate.position.set(0, 0, W/2 + 0.05);
  const gbase = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.72, 0.62), gold);
  gbase.position.y = 0.36; gate.add(gbase);
  const gtop = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.10, 0.74), stone);
  gtop.position.y = 0.76; gate.add(gtop);
  [-0.55, 0, 0.55].forEach((dx, i)=>{
    const hh = i ? 0.30 : 0.38, ww = i ? 0.22 : 0.30;
    const door = new THREE.Mesh(new THREE.PlaneGeometry(ww, hh), new THREE.MeshBasicMaterial({color:0x120C08}));
    door.position.set(dx, hh/2 + 0.06, 0.32); gate.add(door);
    const arch = new THREE.Mesh(new THREE.TorusGeometry(ww*0.5, 0.03, 4, 8, Math.PI), goldDk);
    arch.position.set(dx, hh + 0.06, 0.32); gate.add(arch);
  });
  const pav = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.34, 0.5), red);
  pav.position.y = 0.98; gate.add(pav);
  for (let i=0;i<6;i++){
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.30, 5), red);
    c.position.set(-0.52 + i*0.208, 1.02, 0.28); gate.add(c);
  }
  const r1 = tiledRoof(1.6, 0.66, 0.26, tile); r1.position.y = 1.18; gate.add(r1);
  const r2 = tiledRoof(1.16, 0.52, 0.24, tile); r2.position.y = 1.50; gate.add(r2);
  g.add(gate);
  // Kỳ Đài: bệ đá 2 cấp + cột cờ + cờ đỏ sao vàng
  const ky = new THREE.Group(); ky.position.set(-1.85, 0, -W/2 - 0.25);
  [[1.05, 0.55, 0.11], [0.85, 0.5, 0.33]].forEach(([w, d, y], i)=>{
    const p = new THREE.Mesh(new THREE.BoxGeometry(w, 0.22, d), i ? gold : stone);
    p.position.y = y; ky.add(p);
  });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 3.3, 6), stone);
  pole.position.y = 2.05; ky.add(pole);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.48),
    new THREE.MeshLambertMaterial({map:vnFlagTex(), side:THREE.DoubleSide}));
  flag.position.set(0.38, 3.55, 0); ky.add(flag);
  ANIM.push({o: flag, kind:'bob', phase:0.6, base:3.55});
  g.add(ky);
  // hồ sen trước mặt
  // hồ sen nối liền hào (bỏ bờ đá — bờ nổi giữa mặt nước đọc thành vách bể)
  const pond = new THREE.Mesh(new THREE.CircleGeometry(1.0, 28), MAT.water);
  pond.rotation.x = -Math.PI/2; pond.position.set(0.1, 0.021, 3.5); g.add(pond);
  const padMat = new THREE.MeshLambertMaterial({color:0x3E7A46, flatShading:true});
  for (let i=0;i<9;i++){
    const a = i*2.1, rr = 0.25 + (i%4)*0.18;
    const lp = new THREE.Mesh(new THREE.CircleGeometry(0.11 + (i%3)*0.02, 8), padMat);
    lp.rotation.x = -Math.PI/2; lp.position.set(0.1 + Math.cos(a)*rr, 0.06, 3.5 + Math.sin(a)*rr); g.add(lp);
    if (i % 3 === 0){
      const fl = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.10, 6), new THREE.MeshLambertMaterial({color:0xE88AA8}));
      fl.position.set(0.1 + Math.cos(a)*rr, 0.12, 3.5 + Math.sin(a)*rr); g.add(fl);
    }
  }
  // chi tiết quanh Kinh thành: đa cổ thụ, hàng cau, luống hoa, ghế đá, tường gạch vụn, cờ phướn
  const barkM = new THREE.MeshLambertMaterial({color:0x4E3A26});
  const leafA = new THREE.MeshLambertMaterial({color:0x2E5F3C, flatShading:true});
  const leafB = new THREE.MeshLambertMaterial({color:0x3B7248, flatShading:true});
  // 2 cây đa cổ thụ: thân dày + rễ bung + tán rộng nhiều lớp (thấp hơn cột cờ để không đội nhãn)
  [[-4.9, -2.2], [4.6, 4.9]].forEach(([tx, tz], i)=>{
    const y = padY(tx, tz);
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.17, 1.15, 6), barkM);
    tr.position.set(tx, y + 0.57, tz); tr.castShadow = true; g.add(tr);
    for (let rt=0;rt<4;rt++){
      const a = rt*1.6 + i;
      const r = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.10, 0.42, 5), barkM);
      r.position.set(tx + Math.cos(a)*0.16, y + 0.16, tz + Math.sin(a)*0.16);
      r.rotation.z = Math.cos(a)*0.5; r.rotation.x = -Math.sin(a)*0.5; g.add(r);
    }
    for (let c=0;c<3;c++){
      const cn = new THREE.Mesh(new THREE.IcosahedronGeometry(0.52 - c*0.09, 1), c ? leafB : leafA);
      cn.position.set(tx + (c-1)*0.42, y + 1.25 + c*0.26, tz + (c%2 ? 0.18 : -0.20));
      cn.scale.set(1.15, 0.78, 1.10); cn.castShadow = true; g.add(cn);
    }
  });
  // hàng cau dọc lối phía đông: thân thẳng, ngọn lá xoè — cố ý thẳng hàng (hàng trồng, không rải ngẫu nhiên)
  const cauTr = [], cauFr = [];
  for (let i=0;i<6;i++){
    const px = 4.3 + (i%2)*0.18, pz = -4.6 + i*1.5, y = padY(px, pz);
    cauTr.push({x:px, y:y+0.78, z:pz});
    for (let f=0;f<6;f++){
      const a = f*1.05;
      cauFr.push({x:px + Math.cos(a)*0.20, y:y+1.50, z:pz + Math.sin(a)*0.20,
        rz:Math.cos(a)*1.15, rx:-Math.sin(a)*1.15, sz:1.5});
    }
  }
  instScatter(g, new THREE.CylinderGeometry(0.035, 0.05, 1.55, 5), leafB, cauTr);
  instScatter(g, new THREE.ConeGeometry(0.06, 0.46, 4), leafA, cauFr);
  // khóm hoa: gom thành khóm liền khối — đệm đất, cụm lá, hoa lấm tấm trong khóm
  const fMats = [0xD45A7A, 0xD9C24E, 0xEDE8DA, 0xC96A86].map(c =>
    new THREE.MeshLambertMaterial({color:c}));
  const foliageM = new THREE.MeshLambertMaterial({color:0x3C6E3E, flatShading:true});
  const soilM = new THREE.MeshLambertMaterial({color:0x6E5638, flatShading:true});
  const fItems = [[], [], [], []], leafItems = [], soilItems = [];
  [[-4.3, 1.6], [3.6, -3.7]].forEach(([bx, bz])=>{
    const cy0 = padY(bx, bz);
    soilItems.push({x:bx, y:cy0 + 0.05, z:bz});
    for (let k=0;k<5;k++){
      const a = k*1.35 + bx, rr = k ? 0.22 + (k%2)*0.16 : 0.06;
      const cx = bx + Math.cos(a)*rr, cz = bz + Math.sin(a)*rr, cy = padY(cx, cz);
      leafItems.push({x:cx, y:cy + 0.15, z:cz, sx:1.15, sy:1.0, sz:1.1});
      for (let j=0;j<3;j++){
        const fa = j*2.2 + k*1.1;
        fItems[(k+j) % 4].push({x:cx + Math.cos(fa)*0.15, y:cy + 0.28 + (j%2)*0.05,
          z:cz + Math.sin(fa)*0.15});
      }
    }
  });
  instScatter(g, new THREE.CylinderGeometry(0.58, 0.62, 0.09, 12), soilM, soilItems);
  instScatter(g, new THREE.IcosahedronGeometry(0.26, 0), foliageM, leafItems);
  fItems.forEach((arr, i)=> instScatter(g, new THREE.SphereGeometry(0.05, 6, 4), fMats[i], arr));
  // ghế đá ven lối: 2 băng đá thấp
  const seatM = new THREE.MeshLambertMaterial({color:0xB0A898});
  [[-3.9, -4.6, 0.4], [3.7, 2.3, -0.9]].forEach(([sx, sz, rot])=>{
    const grp = new THREE.Group(); grp.position.set(sx, padY(sx, sz), sz); grp.rotation.y = rot;
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.07, 0.26), seatM); top.position.y = 0.24; grp.add(top);
    [-0.22, 0.22].forEach(lx=>{
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.24, 0.22), seatM);
      l.position.set(lx, 0.12, 0); grp.add(l);
    });
    grp.traverse(o => { if (o.isMesh) o.castShadow = true; });
    g.add(grp);
  });
  // tường gạch đổ: 2 đoạn thấp sát chân tường thành, màu vàng gạch cùng tông, 1 đầu vỡ vát
  const brickM = new THREE.MeshLambertMaterial({color:0xC9A45C, flatShading:true});
  const mossM = new THREE.MeshLambertMaterial({color:0x4C6E38, flatShading:true});
  const wallMoss = [], brickBits = [];
  [[-1.55, 2.92, 1.25, 0], [2.92, 0.55, 1.05, Math.PI/2]].forEach(([wx, wz, len, ry])=>{
    const y = padY(wx, wz);
    const grp = new THREE.Group(); grp.position.set(wx, y, wz); grp.rotation.y = ry;
    const body = new THREE.Mesh(new THREE.BoxGeometry(len, 0.60, 0.38), brickM);
    body.position.y = 0.30; grp.add(body);
    const bk = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.42, 0.38), brickM);
    bk.position.set(len/2 - 0.02, 0.02, 0);
    bk.rotation.z = 0.55; grp.add(bk);
    grp.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    g.add(grp);
    for (let i=0;i<3;i++){
      const mx = wx + Math.cos(ry)*((Math.random()-0.5)*len) + Math.sin(ry)*0.22,
            mz = wz - Math.sin(ry)*((Math.random()-0.5)*len) + Math.cos(ry)*0.22;
      wallMoss.push({x:mx, y:padY(mx, mz) + 0.06, z:mz,
        sx:0.6 + Math.random()*0.4, sy:0.45, sz:0.6});
    }
    for (let i=0;i<5;i++){
      const bx = wx + (Math.random()-0.5)*(len + 0.7), bz = wz + (Math.random()-0.5)*0.55;
      brickBits.push({x:bx, y:padY(bx, bz) + 0.07, z:bz, sz:0.5 + Math.random()*0.5,
        ry:Math.random()*3, rx:(Math.random()-0.5)*0.4, rz:(Math.random()-0.5)*0.4});
    }
  });
  instScatter(g, new THREE.BoxGeometry(0.22, 0.16, 0.15), brickM, brickBits);
  instScatter(g, new THREE.IcosahedronGeometry(0.12, 0), mossM, wallMoss);
  // cờ phướn: cột tre + lá cờ dài
  [[-5.1, 0.6], [5.2, -0.4], [-1.2, 5.4]].forEach(([cx, cz], i)=>{
    const y = padY(cx, cz);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 1.15, 4), trunk);
    pole.position.set(cx, y + 0.58, cz); g.add(pole);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.62),
      new THREE.MeshLambertMaterial({color: i % 2 ? 0xD84B3A : 0xE8C24E, side:THREE.DoubleSide}));
    fl.position.set(cx + 0.08, y + 0.88, cz); g.add(fl);
    ANIM.push({o: fl, kind:'bob', phase: i*0.9, base: y + 0.88});
  });
  return g;
}

// Phố cổ Hội An: hai dãy nhà cổ tường vàng mái ngói hai bên con phố, đèn lồng mắc ngang,
// Chùa Cầu có mái che bắc qua lạch nước ở cuối phố.
function buildHoiAn(){
  const g = new THREE.Group();
  const ochre = new THREE.MeshLambertMaterial({color:0xC79A55, emissive:0x2A1E0B, emissiveIntensity:0.38});
  const ochre2 = new THREE.MeshLambertMaterial({color:0xB98A48});
  const wood = new THREE.MeshLambertMaterial({color:0x6E4428});
  const woodBridge = new THREE.MeshLambertMaterial({color:0x7C3B26, emissive:0x200A06, emissiveIntensity:0.3});
  const tile = new THREE.MeshLambertMaterial({color:0x8C4B33, flatShading:true, emissive:0x24100A, emissiveIntensity:0.42});
  const glow = new THREE.MeshBasicMaterial({color:0xFFC070});
  // nhà phố: thân hộp + mái ngói (sống mái dọc phố) + cửa gỗ, nhà 2 tầng có ban công
  const house = (x, z, faceNeg, two)=>{
    const h = new THREE.Group(); h.position.set(x, 0, z);
    const bodyH = two ? 1.02 : 0.72;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.78, bodyH, 0.9), (Math.round(x*10) % 2) ? ochre : ochre2);
    body.position.y = bodyH/2; h.add(body);
    const roof = tiledRoof(1.06, 1.02, 0.24, tile);
    roof.rotation.y = Math.PI/2; roof.position.y = bodyH; h.add(roof);
    const fz = faceNeg ? -0.46 : 0.46;
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.42, 0.03), wood);
    door.position.set(0, 0.23, fz); h.add(door);
    if (two){
      const balc = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.05, 0.10), wood);
      balc.position.set(0, 0.62, fz + (faceNeg ? -0.04 : 0.04)); h.add(balc);
      for (let i=0;i<5;i++){
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.16, 0.03), wood);
        rail.position.set(-0.32 + i*0.16, 0.53, balc.position.z); h.add(rail);
      }
    }
    return h;
  };
  [-2.4, -1.35, -0.3, 0.75, 1.8].forEach((x, i)=>{
    g.add(house(x, -1.3, false, i % 2 === 1));
    g.add(house(x, 1.3, true, i % 2 === 0));
  });
  // đèn lồng lụa mắc ngang phố — chấm sáng ấm, đung đưa nhẹ
  [-2.2, -0.9, 0.4, 1.7].forEach((x, si)=>{
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.7, 4), wood);
    wire.rotation.x = Math.PI/2; wire.position.set(x, 1.02, 0); g.add(wire);
    [-0.42, 0, 0.42].forEach((dz, li)=>{
      const lan = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), glow);
      lan.scale.y = 1.25;
      lan.position.set(x, 0.86, dz); g.add(lan);
      ANIM.push({o: lan, kind:'bob', phase: si + li*0.7, base: 0.86});
    });
  });
  // Chùa Cầu: lạch nước chảy ngang, cầu gỗ có mái che, nhà thờ nhỏ giữa cầu
  const ch = new THREE.Group(); ch.position.set(3.35, 0, 0);
  const canal = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 3.7), MAT.water);
  canal.rotation.x = -Math.PI/2; canal.position.set(0.05, 0.11, 0); ch.add(canal);
  // mép lạch: dải đá phẳng sát mặt nước, không thành khung nổi (khung gỗ cam cũ đọc ra sandbox)
  const bankM = new THREE.MeshLambertMaterial({color:0x8C8579, flatShading:true,
    side:THREE.DoubleSide, polygonOffset:true, polygonOffsetFactor:-1});
  [-0.52, 0.62].forEach(bx=>{
    const bank = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 3.6), bankM);
    bank.rotation.x = -Math.PI/2; bank.position.set(bx, 0.115, 0); ch.add(bank);
  });
  [-1.86, 1.86].forEach(bz=>{
    const bank = new THREE.Mesh(new THREE.PlaneGeometry(1.22, 0.14), bankM);
    bank.rotation.x = -Math.PI/2; bank.position.set(0.05, 0.115, bz); ch.add(bank);
  });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.14, 1.5), woodBridge);
  deck.position.y = 0.46; ch.add(deck);
  [-0.70, 0.70].forEach(dz=>{
    const side = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.40, 0.06), woodBridge);
    side.position.set(0, 0.66, dz); ch.add(side);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.05, 0.08), ochre);
    rail.position.set(0, 0.88, dz); ch.add(rail);
    for (let i=0;i<7;i++){
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.04), ochre);
      p.position.set(-1.1 + i*0.367, 0.78, dz); ch.add(p);
    }
  });
  [[-1.05, -0.66], [1.05, -0.66], [-1.05, 0.66], [1.05, 0.66]].forEach(([dx, dz])=>{
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.46, 5), woodBridge);
    c.position.set(dx, 0.69, dz); ch.add(c);
  });
  const croof = tiledRoof(2.7, 1.56, 0.40, tile);
  croof.position.y = 0.90; ch.add(croof);
  const croof2 = tiledRoof(1.5, 0.95, 0.30, tile);
  croof2.position.y = 1.26; ch.add(croof2);
  const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.10, 8, 6), glow);
  lantern.scale.y = 1.2; lantern.position.set(0, 1.22, 0); ch.add(lantern);
  g.add(ch);
  // chi tiết quanh phố: chậu cây trước hiên, xe bán hàng, đèn lồng thấp, thuyền nhỏ, cầu đá
  const potM = new THREE.MeshLambertMaterial({color:0x9A6A46, flatShading:true});
  const shrubM = new THREE.MeshLambertMaterial({color:0x3E7A44, flatShading:true});
  const pots = [], shrubs = [];
  // vài chậu trong phố (trước hiên), vài chậu ở mé ngoài hai dãy nhà cho thấy từ xa
  [[-2.0, -0.62], [-0.9, 0.62], [1.4, 0.62],
   [-2.9, 1.95], [2.35, -1.95], [-0.4, -1.95], [2.3, 1.95]].forEach(([px, pz])=>{
    pots.push({x:px, y:padY(px, pz) + 0.15, z:pz, sy:1.2});
    shrubs.push({x:px, y:padY(px, pz) + 0.41, z:pz, sx:1.25, sy:1.45, sz:1.25, ry:px*3});
  });
  instScatter(g, new THREE.CylinderGeometry(0.105, 0.08, 0.30, 6), potM, pots);
  instScatter(g, new THREE.IcosahedronGeometry(0.16, 1), shrubM, shrubs);
  // xe bán hàng nhỏ cuối phố: thùng gỗ + 2 bánh + mái vải, cạnh Chùa Cầu
  const cart = new THREE.Group();
  cart.position.set(2.5, padY(2.5, -2.15), -2.15); cart.rotation.y = 0.5;
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.30, 0.34), wood);
  box.position.y = 0.34; cart.add(box);
  [-0.24, 0.24].forEach(wz=>{
    const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.05, 10), wood);
    wh.rotation.x = Math.PI/2; wh.position.set(0, 0.13, wz); cart.add(wh);
  });
  const awn = new THREE.Mesh(new THREE.BoxGeometry(0.70, 0.05, 0.48),
    new THREE.MeshLambertMaterial({color:0xC05A3C, side:THREE.DoubleSide}));
  awn.position.y = 0.66; awn.rotation.z = 0.10; cart.add(awn);
  [-0.20, 0, 0.20].forEach((gx, gi)=>{
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.10, 0.22),
      new THREE.MeshLambertMaterial({color:[0xD8A23C, 0xB84A32, 0x6E9A46][gi], flatShading:true}));
    crate.position.set(gx, 0.54, 0.02); cart.add(crate);
  });
  [-0.30, 0.30].forEach(px=>{
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.40, 4), wood);
    post.position.set(px, 0.48, -0.12); cart.add(post);
  });
  cart.traverse(o => { if (o.isMesh) o.castShadow = true; });
  cart.scale.set(1.35, 1.35, 1.35);
  g.add(cart);
  // đèn lồng thấp trên cọc hai bên lối
  [[-2.6, 2.0], [0.9, 2.1], [-1.5, -2.0]].forEach(([lx, lz], i)=>{
    const y = padY(lx, lz);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.022, 0.52, 4), wood);
    post.position.set(lx, y + 0.26, lz); g.add(post);
    const lan = new THREE.Mesh(new THREE.SphereGeometry(0.105, 8, 6), glow);
    lan.scale.y = 1.15; lan.position.set(lx, y + 0.58, lz); g.add(lan);
    [-0.10, 0.10].forEach(dy=>{
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.022, 6), wood);
      cap.position.set(lx, y + 0.58 + dy, lz); g.add(cap);
    });
    ANIM.push({o: lan, kind:'bob', phase: i*1.1, base: y + 0.58});
  });
  // thuyền nhỏ đậu trên lạch cạnh Chùa Cầu
  [[3.47, 0.19, 1.45, 0.4], [3.25, 0.19, -1.5, -0.3]].forEach(([bx, by, bz, rot])=>{
    const boat = new THREE.Group(); boat.position.set(bx, by, bz); boat.rotation.y = rot;
    const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 0.62, 6, 1, false, 0, Math.PI), wood);
    hull.rotation.z = Math.PI/2; hull.scale.set(1, 1, 0.55); boat.add(hull);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.03, 0.26), ochre2);
    seat.position.y = 0.05; boat.add(seat);
    boat.traverse(o => { if (o.isMesh) o.castShadow = true; });
    g.add(boat);
  });
  // cầu đá nhỏ bắc ngang lạch: vòm cuốn + mặt cầu + lan can thấp
  const st = new THREE.MeshLambertMaterial({color:0x8C8579, flatShading:true});
  const sBridge = new THREE.Group(); sBridge.position.set(3.35, 0.17, -0.85);
  const arch = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.05, 5, 14, Math.PI), st);
  arch.scale.z = 2.2; arch.position.y = 0.01; sBridge.add(arch);
  const bDeck = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.05, 0.30), st);
  bDeck.position.y = 0.25; sBridge.add(bDeck);
  [-0.14, 0.14].forEach(dz=>{
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.08, 0.03), st);
    rail.position.set(0, 0.31, dz); sBridge.add(rail);
  });
  sBridge.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  g.add(sBridge);
  return g;
}

// Thánh địa Mỹ Sơn: cụm tháp Chăm gạch đỏ rêu phủ trên gò đất thấp hoà vào nền, một tháp đã đổ.
function buildMySon(){
  const g = new THREE.Group();
  const brick = new THREE.MeshLambertMaterial({color:0xA2543A, emissive:0x200A05, emissiveIntensity:0.35});
  const dark = new THREE.MeshLambertMaterial({color:0x74382A});
  const moss = new THREE.MeshLambertMaterial({color:0x4C7A3E, flatShading:true});
  const laterite = new THREE.MeshLambertMaterial({color:0x8A5A40, flatShading:true});
  // gò thấp: mép chìm vào nền cỏ, đỉnh màu đất laterite
  const R = 4.5, H = 0.72;
  const mound = makeMound(R, H, 0x9C7E5C, 0x7E6647, TH.grass, 1.9, 34, 9);
  g.add(mound);
  const hillY = (x, z)=> moundY(Math.min(1, Math.hypot(x, z)/R), H);
  const T = [
    [ 0.00, -0.35, 1.15, 3.5, 0.00],
    [-1.75,  0.55, 0.80, 2.4, 0.22],
    [ 1.80,  0.45, 0.72, 2.1,-0.26],
    [-1.05, -1.75, 0.64, 1.8, 0.12],
    [ 1.15, -1.80, 0.58, 1.6,-0.18],
    [ 2.45, -0.90, 0.52, 1.35, 0.40],
  ];
  T.forEach(([x, z, w, h, rot], i)=>{
    const t = chamTower(w, h, brick, dark, { ruined: i === 5 });
    t.position.set(x, hillY(x, z) - 0.04, z);
    t.rotation.y = rot;
    mossPatches(t, w, h*0.5, moss, 3);
    g.add(t);
    // đá ong quanh chân tháp
    for (let k2=0;k2<4;k2++){
      const a = rot + k2*1.9;
      const rk = new THREE.Mesh(new THREE.IcosahedronGeometry(0.10 + (k2%2)*0.07, 0), k2%3 ? laterite : moss);
      rk.position.set(x + Math.cos(a)*w*0.85, hillY(x, z) + 0.06, z + Math.sin(a)*w*0.85);
      rk.rotation.set(k2, k2*0.7, k2*1.3); rk.scale.set(1.3, 0.7, 1.0);
      rk.castShadow = true; g.add(rk);
    }
  });
  // bụi rừng thấp + đá ong quanh chân gò; mép gò chìm dưới nền nên kẹp đáy về mặt cỏ
  skirtBase(g, R, r=>Math.max(0, hillY(r, 0)), [laterite, moss], moss, 10, 10);
  // chi tiết: đá ong rêu, gốc cây lớn, dây leo, hố bom cũ, tượng đá đổ
  const vine = new THREE.MeshLambertMaterial({color:0x3C6A38, flatShading:true});
  const vineItems = [];
  // dây leo: sợi mảnh buông trên mặt tháp chính + lan ra đất
  for (let i=0;i<10;i++){
    const a = i*0.63 + 0.4, r = 1.15*0.42 + Math.random()*0.04;
    const hh = 0.5 + Math.random()*2.2;
    vineItems.push({x:Math.cos(a)*r, y:0.4 + hh*0.5, z:-0.35 + Math.sin(a)*r, sy:hh/0.5, rz:(Math.random()-0.5)*0.25});
  }
  // đá ong rêu rải dày ở 2 cụm (cụm dày / chỗ trống, không vòng đều)
  const ongItems = [], mossItems = [];
  [[-3.0, 2.2, 9], [2.9, -2.4, 7]].forEach(([cx, cz, n])=>{
    inCluster(g, cx, cz, 1.0, n, (x, z)=>{
      const y = padY(x, z);
      ongItems.push({x, y:y+0.06, z, rx:Math.random()*3, ry:Math.random()*3, rz:Math.random()*3,
        sx:1.2 + Math.random()*0.4, sy:0.6, sz:1.0});
      if (Math.random() < 0.5) mossItems.push({x, y:y+0.16, z, sx:1.4, sy:0.4, sz:1.3});
    });
  });
  instScatter(g, new THREE.IcosahedronGeometry(0.14, 0), laterite, ongItems);
  instScatter(g, new THREE.IcosahedronGeometry(0.10, 0), vine, mossItems);
  instScatter(g, new THREE.CylinderGeometry(0.012, 0.012, 0.5, 3), vine, vineItems);
  // gốc cây lớn cổ thụ đã mất tán: thân ngắn sùi rễ, rêu phủ
  const barkM = new THREE.MeshLambertMaterial({color:0x5A4630});
  [[-3.5, -2.9], [3.6, 2.5]].forEach(([tx, tz], i)=>{
    const y = padY(tx, tz), hh = 0.5 + i*0.1;
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.30, hh, 7), barkM);
    tr.position.set(tx, y + hh/2, tz); tr.castShadow = true; g.add(tr);
    for (let k=0;k<5;k++){
      const a = k*1.3 + i, rr = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.11, 0.34, 4), barkM);
      rr.position.set(tx + Math.cos(a)*0.26, y + 0.14, tz + Math.sin(a)*0.26);
      rr.rotation.z = Math.cos(a)*0.6; rr.rotation.x = -Math.sin(a)*0.6;
      rr.castShadow = true; g.add(rr);
    }
    const cap = new THREE.Mesh(new THREE.IcosahedronGeometry(0.26, 0), moss);
    cap.position.set(tx, y + hh + 0.02, tz); cap.scale.set(1.1, 0.5, 1.1); g.add(cap);
  });
  // hố bom cũ: vành đất sẫm + đá vụn quanh miệng, mặt trũng đọc thành vũng nước cạn
  const crater = new THREE.Group(); crater.position.set(-1.9, padY(-1.9, -3.4), -3.4);
  const bowl = new THREE.Mesh(new THREE.CircleGeometry(0.72, 20), new THREE.MeshLambertMaterial({color:0x5E4A34}));
  bowl.rotation.x = -Math.PI/2; bowl.position.y = 0.03; crater.add(bowl);
  const water = new THREE.Mesh(new THREE.CircleGeometry(0.44, 18), MAT.water);
  water.rotation.x = -Math.PI/2; water.position.y = 0.05; crater.add(water);
  const rimItems = [];
  for (let i=0;i<14;i++){
    const a = i/14*6.283 + Math.random()*0.2, rr = 0.72 + Math.random()*0.22;
    rimItems.push({x:Math.cos(a)*rr, y:0.06, z:Math.sin(a)*rr, rx:Math.random(), ry:Math.random()*3,
      sx:1.3, sy:0.7, sz:1.0});
  }
  instScatter(crater, new THREE.IcosahedronGeometry(0.13, 0), laterite, rimItems);
  crater.traverse(o => { if (o.isMesh) o.receiveShadow = true; });
  g.add(crater);
  // tượng đá đổ: thân tượng nằm nghiêng + đầu lăn cạnh, đá đế vỡ
  const idolM = new THREE.MeshLambertMaterial({color:0x9C9384, flatShading:true});
  const idol = new THREE.Group(); idol.position.set(1.55, padY(1.55, 3.1), 3.1);
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.24, 0.26), idolM);
  torso.position.set(0, 0.13, 0); torso.rotation.y = 0.7; torso.rotation.z = 0.1; idol.add(torso);
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.14, 0), idolM);
  head.position.set(0.42, 0.14, 0.24); idol.add(head);
  [-0.34, -0.12, 0.30].forEach((px, i)=>{
    const pl = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.10, 0.20), idolM);
    pl.position.set(px, 0.05 + (i%2)*0.07, (i-1)*0.25); pl.rotation.y = i*0.9; idol.add(pl);
  });
  idol.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  g.add(idol);
  return g;
}

// Chùa Bái Đính: chính điện mái xanh nhiều tầng, tháp chuông cao bên trái,
// hành lang La Hán bên phải, hồ nước phản chiếu trước mặt.
function buildBaiDinh(){
  const g = new THREE.Group();
  const wall = new THREE.MeshLambertMaterial({color:0xE8DCC2, emissive:0x262016, emissiveIntensity:0.35});
  const tile = new THREE.MeshLambertMaterial({color:0x4A6480, flatShading:true, emissive:0x0A1220, emissiveIntensity:0.5});
  const stone = new THREE.MeshLambertMaterial({color:0xA9A292});
  const wood = new THREE.MeshLambertMaterial({color:0x8A5A34});
  // hồ nước phản chiếu trước chùa: ao nông, mép đá mỏng sát cỏ, nước ngang mép
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(1.72, 1.70, 0.10, 30, 1, true), stone);
  basin.position.set(0, 0.05, 2.7); g.add(basin);
  const pond = new THREE.Mesh(new THREE.CircleGeometry(1.64, 30), MAT.water);
  pond.rotation.x = -Math.PI/2; pond.position.set(0, 0.085, 2.7); g.add(pond);
  const rim = new THREE.Mesh(new THREE.RingGeometry(1.64, 1.72, 30), stone);
  rim.rotation.x = -Math.PI/2; rim.position.set(0, 0.10, 2.7); g.add(rim);
  // chính điện: thân dài, hàng cột hiên, 3 tầng mái chồng
  const hall = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.78, 1.5), wall);
  hall.position.set(0, 0.42, -0.6); g.add(hall);
  for (let i=0;i<9;i++){
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.72, 6), wood);
    c.position.set(-1.4 + i*0.35, 0.42, 0.22); g.add(c);
  }
  const hallRoof = (w, d, rise, y)=>{
    const r = tiledRoof(d, w, rise, tile);
    r.rotation.y = Math.PI/2; r.position.set(0, y, -0.6); g.add(r);
  };
  hallRoof(3.6, 1.9, 0.42, 0.78);
  hallRoof(3.0, 1.6, 0.34, 1.14);
  hallRoof(2.3, 1.25, 0.28, 1.46);
  // tháp chuông: 3 tầng, mái riêng từng tầng, chuông đồng treo tầng trên
  const bell = new THREE.Group(); bell.position.set(-2.15, 0, -1.6);
  let by = 0;
  [1.0, 0.86, 0.72].forEach((w)=>{
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, 0.72, w), wall);
    body.position.y = by + 0.36; bell.add(body);
    const r = tiledRoof(w + 0.42, w + 0.42, 0.22, tile);
    r.position.y = by + 0.72; bell.add(r);
    by += 0.80;
  });
  const fin = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.34, 6), tile);
  fin.position.y = by + 0.16; bell.add(fin);
  const bellM = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.34, 10),
    new THREE.MeshLambertMaterial({color:0x8A6A32, emissive:0x1A1206}));
  bellM.position.set(0, by - 0.34, 0.44); bell.add(bellM);
  g.add(bell);
  // hành lang La Hán bên phải: dãy cột đá + mái nghiêng
  for (let i=0;i<7;i++){
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.9, 6), stone);
    c.position.set(2.25, 0.45, -2.2 + i*0.62); g.add(c);
  }
  const corr = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.10, 4.3), tile);
  corr.position.set(2.25, 0.94, -0.35); corr.rotation.z = 0.10; g.add(corr);
  // chi tiết: cây thông, tượng đá, lan can đá, chuông nhỏ, đèn lồng đá
  // thông: thân + 3 tầng tán nón xếp, rải 2 cụm hai bên chùa
  const pineTr = [], pineCn = [];
  [[-4.2, 1.2, 3], [4.3, -1.4, 4], [-3.6, -3.4, 2]].forEach(([cx, cz, n])=>{
    inCluster(g, cx, cz, 0.9, n, (x, z)=>{
      const y = padY(x, z), hh = 1.0 + Math.random()*0.8, s = 0.6 + Math.random()*0.3;
      pineTr.push({x, y:y + hh*0.35, z, sy:hh/0.7});
      for (let c=0;c<3;c++){
        pineCn.push({x, y:y + hh*0.42 + c*hh*0.26, z, sx:s*(1 - c*0.24), sz:s*(1 - c*0.24),
          sy:s*(1 - c*0.12), ry:Math.random()*3});
      }
    });
  });
  instScatter(g, new THREE.CylinderGeometry(0.045, 0.07, 0.7, 4), wood, pineTr);
  instScatter(g, new THREE.ConeGeometry(0.62, 0.62, 7), new THREE.MeshLambertMaterial({color:0x2E5A3C, flatShading:true}), pineCn);
  // tượng đá: 3 dáng khác nhau (thấp bè ngồi, cao mảnh, đầu tròn), không cùng khuôn
  const idolM = new THREE.MeshLambertMaterial({color:0x8E8778, flatShading:true});
  [[-1.9, 1.55, 0], [-2.7, 0.7, 1], [2.6, 0.35, 2]].forEach(([sx, sz, kind])=>{
    const y = padY(sx, sz);
    const ped = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.24), stone);
    ped.position.set(sx, y + 0.04, sz); g.add(ped);
    const base = y + 0.08;
    if (kind === 0){                             // thấp bè: thân rộng, đầu nhỏ
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.26, 7), idolM);
      body.position.set(sx, base + 0.13, sz); g.add(body);
      const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.07, 0), idolM);
      head.position.set(sx, base + 0.31, sz); g.add(head);
    } else if (kind === 1){                      // cao mảnh: thân thuôn, vai vuông
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.09, 0.52, 6), idolM);
      body.position.set(sx, base + 0.26, sz); g.add(body);
      const sh = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.05, 0.10), idolM);
      sh.position.set(sx, base + 0.46, sz); g.add(sh);
      const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.06, 0), idolM);
      head.position.set(sx, base + 0.56, sz); g.add(head);
    } else {                                     // đầu tròn to, thân thấp
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.22, 6), idolM);
      body.position.set(sx, base + 0.11, sz); g.add(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.10, 7, 5), idolM);
      head.position.set(sx, base + 0.29, sz); g.add(head);
    }
  });
  // lan can đá: 2 đoạn thấp hai bên sân trước
  const balM = new THREE.MeshLambertMaterial({color:0xC0B8A6});
  const balItems = [];
  [[-2.55, 0.0, -2.55, 1.55], [2.55, 0.0, 2.55, 1.55]].forEach(([x0, z0, x1, z1])=>{
    const len = Math.hypot(x1-x0, z1-z0), ry = -Math.atan2(z1-z0, x1-x0);
    for (let i=0;i<5;i++){
      const t = (i+0.5)/5, x = x0 + (x1-x0)*t, z = z0 + (z1-z0)*t;
      balItems.push({x, y:padY(x, z) + 0.10, z, sy:1, ry});
    }
    balItems.push({x:(x0+x1)/2, y:padY((x0+x1)/2, (z0+z1)/2) + 0.26, z:(z0+z1)/2,
      sx:len/0.6, sz:1, ry});
  });
  instScatter(g, new THREE.CylinderGeometry(0.035, 0.045, 0.20, 4), balM, balItems);
  // chuông nhỏ treo giá gỗ cạnh tháp chuông + đèn lồng đá dọc lối
  const gong = new THREE.Group(); gong.position.set(-3.15, padY(-3.15, -0.4), -0.4);
  [-0.16, 0.16].forEach(px=>{
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.5, 4), wood);
    p.position.set(px, 0.25, 0); gong.add(p);
  });
  const beam = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.045, 0.05), wood);
  beam.position.y = 0.50; gong.add(beam);
  const bellM2 = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.11, 0.20, 8),
    new THREE.MeshLambertMaterial({color:0x8A6A32, emissive:0x1A1206}));
  bellM2.position.y = 0.37; gong.add(bellM2);
  gong.traverse(o => { if (o.isMesh) o.castShadow = true; });
  g.add(gong);
  const lampItems = [];
  [[-2.4, 2.55], [2.4, 2.55], [-2.9, 2.0], [2.9, 2.0]].forEach(([lx, lz])=>{
    lampItems.push({x:lx, y:padY(lx, lz) + 0.13, z:lz});
  });
  const lampPostM = new THREE.MeshLambertMaterial({color:0x6E5A44, flatShading:true});
  instScatter(g, new THREE.CylinderGeometry(0.11, 0.13, 0.20, 6), lampPostM, lampItems);
  instScatter(g, new THREE.ConeGeometry(0.15, 0.14, 6), lampPostM,
    lampItems.map(it => ({x:it.x, y:it.y + 0.20, z:it.z})));
  instScatter(g, new THREE.SphereGeometry(0.055, 6, 4), new THREE.MeshBasicMaterial({color:0xFFD890}),
    lampItems.map(it => ({x:it.x, y:it.y + 0.10, z:it.z})));
  return g;
}

// Tháp Bà Po Nagar: đồi đất đá Cù Lao nổi 3 bậc bo tròn (mép dưới chìm vào nền, có đá tảng
// + bụi cây quanh chân), 4 tháp Chăm trên đỉnh, bậc đá theo sườn dẫn lên.
function buildPoNagar(){
  const g = new THREE.Group();
  const brick = new THREE.MeshLambertMaterial({color:0xB05C3E, emissive:0x240B05, emissiveIntensity:0.38});
  const dark = new THREE.MeshLambertMaterial({color:0x7C3E2C});
  const rockMats = [
    new THREE.MeshLambertMaterial({color:0x8A7A66, flatShading:true}),
    new THREE.MeshLambertMaterial({color:0x79705C, flatShading:true}),
  ];
  const bushMat = new THREE.MeshLambertMaterial({color:0x4E7C42, flatShading:true});
  const step = new THREE.MeshLambertMaterial({color:0xA79880});
  // 3 bậc đất: bậc dưới cỏ ở mép, 2 bậc trên đất khô — chồng lớp, vai bo tròn
  const cTop = 0xA08B6C, cMid = 0x8A7458, cEdgeGrass = TH.grass;
  const tiers = [
    {R:4.30, H:0.72, flat:0.55, y:0.00, edge:cEdgeGrass},
    {R:3.05, H:0.64, flat:0.55, y:0.60, edge:cMid},
    {R:2.45, H:0.67, flat:0.62, y:0.95, edge:cMid},
  ];
  tiers.forEach((T, i)=>{
    const m = makeMesa(T.R, T.H, T.flat, cTop, i ? cMid : cEdgeGrass, T.edge, i*3.7, 34, 10);
    m.position.y = T.y; g.add(m);
  });
  const TOP = 1.62;                                  // đỉnh bậc 3 = 0.95 + 0.67
  const surfaceY = (x, z)=>{
    const r = Math.hypot(x, z);
    let y = -0.26;
    tiers.forEach(T=>{ y = Math.max(y, T.y + mesaY(Math.min(1, r/T.R), T.H, T.flat)); });
    return y;
  };
  // bậc đá men theo sườn đồi: khối dốc liền (chân chạm đất, không khe hở) + mặt bậc phủ lên trên
  const stairW = 1.00, zTop = 0.60, zBot = 4.22, yBot = -1.10;
  const stairY = z => Math.max(0.02, surfaceY(0, z)) + 0.04;
  const sp = [], si = [];
  for (let i=0;i<=24;i++){
    const z = zBot + (zTop - zBot)*(i/24), y = stairY(z);
    sp.push(-stairW/2, yBot, z,  -stairW/2, y, z,  stairW/2, y, z,  stairW/2, yBot, z);
    if (i < 24){
      const a = i*4, b = a+4;
      si.push(a+1, a+2, b+1,  a+2, b+2, b+1);          // mặt trên
      si.push(a, b, a+1,  a+1, b, b+1);                // hông trái
      si.push(a+3, a+2, b+3,  a+2, b+2, b+3);          // hông phải
    }
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  sg.setIndex(si); sg.computeVertexNormals();
  const ramp = new THREE.Mesh(sg, new THREE.MeshLambertMaterial({color:0xA79880, side:THREE.DoubleSide, flatShading:true}));
  ramp.castShadow = true; ramp.receiveShadow = true; g.add(ramp);
  for (let i=0;i<13;i++){
    const z = zBot - 0.10 - (i + 0.5)*((zBot - 0.10 - (zTop + 0.16))/13);
    const st = new THREE.Mesh(new THREE.BoxGeometry(stairW - 0.04, 0.10, (zBot - zTop)/13*1.08), step);
    st.position.set(0, stairY(z) - 0.03, z); st.castShadow = true; g.add(st);
  }
  // ponytail: bỏ cổng đôi ở chân bậc — 2 trụ + thanh ngang đọc thành "ghế băng", không ra cổng
  // đá tảng + bụi cây quanh chân từng bậc (phá đường viền gò, nối gò với nền)
  skirtBase(g, 4.30, r=>surfaceY(r, 0), rockMats, bushMat, 12, 10);
  skirtBase(g, 3.05, r=>surfaceY(r, 0), rockMats, bushMat, 8, 6);
  // 4 tháp trên đỉnh: tháp chính cao, 2 tháp phụ, 1 tháp nhỏ phía sau
  const T = [
    [ 0.15,  0.35, 1.15, 3.0, 0.00],
    [-1.25, -0.55, 0.78, 2.1, 0.30],
    [ 1.35, -0.45, 0.72, 1.9,-0.30],
    [-0.55,  1.15, 0.62, 1.5, 0.20],
  ];
  T.forEach(([x, z, w, h, rot])=>{
    const t = chamTower(w, h, brick, dark);
    t.position.set(x, TOP - 0.02, z); t.rotation.y = rot;
    g.add(t);
  });
  // chi tiết: bụi dứa gai, đá tảng, cột gạch gãy, cây bồ đề, bậc đá rêu
  // dứa gai: chùm lá nhọn toả tròn, rải cụm hai phía nam gò
  const thorn = [];
  [[-5.0, 2.4, 5], [4.6, 1.2, 4], [1.6, -5.2, 3]].forEach(([cx, cz, n])=>{
    inCluster(g, cx, cz, 1.1, n, (x, z)=>{
      const y = padY(x, z);
      for (let p=0;p<7;p++){
        const a = p/7*6.283;
        thorn.push({x, y:y + 0.05, z, sx:1, sy:1, sz:1,
          rx:Math.cos(a)*0.95, rz:Math.sin(a)*0.95, ry:a});
      }
    });
  });
  instScatter(g, new THREE.ConeGeometry(0.05, 0.42, 4),
    new THREE.MeshLambertMaterial({color:0x5E7A3C, flatShading:true}), thorn);
  // đá tảng lớn: mép chân bậc 1, có viên chìm nửa
  const boulders = [];
  [[-4.6, -1.2, 1.5], [4.4, -2.0, 1.2], [-3.9, 3.3, 0.9], [3.2, 3.6, 1.1], [0.4, -4.8, 1.3], [-5.3, 0.4, 0.8]].forEach(([x, z, s])=>{
  boulders.push({x, y:padY(x, z) + 0.12*s, z, sx:s, sy:s*0.72, sz:s,
    rx:Math.random()*0.6, ry:Math.random()*3, rz:Math.random()*0.6});
  });
  instScatter(g, new THREE.IcosahedronGeometry(0.34, 0), rockMats[0], boulders);
  // cột gạch gãy: 2 dãy thấp trên bậc 2, cao thấp so le
  const colStub = [];
  [[-2.35, 1.15], [-2.05, 1.55], [-1.75, 1.95], [2.05, 1.35], [2.35, 1.75]].forEach(([x, z], i)=>{
    const y = surfaceY(x, z), hh = 0.28 + (i%3)*0.13;
    colStub.push({x, y:y + hh/2, z, sy:hh/0.5});
  });
  instScatter(g, new THREE.CylinderGeometry(0.13, 0.16, 0.5, 8), brick, colStub);
  // cây bồ đề: thân xù + rễ phụ + tán rộng dẹt, góc tây bắc gò
  const bodhi = new THREE.Group(); bodhi.position.set(-4.0, padY(-4.0, -4.2), -4.2);
  const bt = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.15, 1.35, 7),
    new THREE.MeshLambertMaterial({color:0x6A5642, flatShading:true}));
  bt.position.y = 0.67; bt.castShadow = true; bodhi.add(bt);
  [-0.22, -0.12, 0.10, 0.24].forEach((dx, i)=>{
    const rt = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.03, 0.85 - i*0.08, 4),
      new THREE.MeshLambertMaterial({color:0x5C4A38}));
    rt.position.set(dx, 0.42 - i*0.04, dx*0.6); rt.rotation.z = dx*0.6; bodhi.add(rt);
  });
  [[0, 1.55, 0, 0.72], [-0.42, 1.42, 0.16, 0.5], [0.40, 1.46, -0.14, 0.52], [0.06, 1.34, 0.42, 0.46]].forEach(([cx, cy, cz, s])=>{
    const cn = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 0),
      new THREE.MeshLambertMaterial({color:0x3F7042, flatShading:true}));
    cn.position.set(cx, cy, cz); cn.scale.y = 0.62; cn.castShadow = true; bodhi.add(cn);
  });
  g.add(bodhi);
  // bậc đá rêu: phiến đá phủ rêu lố nhố hai bên chân bậc thang
  const mossy = [], mossM = new THREE.MeshLambertMaterial({color:0x6E8A5A, flatShading:true});
  [[-1.05, 2.6, 0.9], [-1.25, 3.4, 0.7], [1.05, 2.9, 0.8], [1.2, 3.7, 0.6], [-0.85, 4.1, 0.7]].forEach(([x, z, s])=>{
    const y = Math.max(padY(x, z), surfaceY(1.2, z) - 0.5);
    mossy.push({x, y:y + 0.03, z, sx:s, sy:0.10, sz:s*0.8, ry:Math.random()*3, rz:(Math.random()-0.5)*0.2});
  });
  instScatter(g, new THREE.BoxGeometry(0.46, 1, 0.34), step, mossy);
  instScatter(g, new THREE.IcosahedronGeometry(0.16, 0), mossM,
    mossy.map(it => ({x:it.x, y:it.y + 0.07, z:it.z, sy:0.35})));
  return g;
}

/* ---------- vùng 6: kỳ quan thế giới ---------- */

// Vạn Lý Trường Thành: tường đá uốn theo sống núi, 3 tháp gác, bậc đá, thông núi, đá lở.
function buildGreatWall(){
  const g = new THREE.Group();
  // nền riêng: cỏ núi thẫm, mép tan vào cỏ chung (không phải đĩa tròn dán lên)
  g.add(groundPatch(7.0, 0x54804E, 7.3));
  const stone = new THREE.MeshLambertMaterial({color:0x9A9384, flatShading:true});
  const stoneDk = new THREE.MeshLambertMaterial({color:0x78715F, flatShading:true});
  const brick = new THREE.MeshLambertMaterial({color:0xA89178, flatShading:true});
  const pine = new THREE.MeshLambertMaterial({color:0x2F5238, flatShading:true});
  const trunkM = new THREE.MeshLambertMaterial({color:0x4E3A26});
  const dirt = new THREE.MeshLambertMaterial({color:0x8A7350, flatShading:true});
  // sống núi: gờ đất DÀI theo trục x (không phải gò tròn), tường men theo đỉnh gờ.
  // Gờ hạ về 0 trong khoảng |x| 4.4→6.6 — dốc thoải chứ không dựng đứng, để tường
  // xuống theo sườn mà đoạn nào cũng còn tựa vào đất.
  const ridgeH = x=>{
    const t = Math.max(0, Math.min(1, (6.6 - Math.abs(x))/2.2));
    return 0.62 * (t*t*(3 - 2*t));
  };
  const ridgeY = x => padY(x, 0) + ridgeH(x);
  // gờ đất: tự dựng lưới từ ĐÚNG hàm ridgeH bên dưới, nên mặt gờ và chân tường luôn khớp
  // (dùng makeMound + scale thì mặt gò lệch với cao độ tường → tường lơ lửng/chìm).
  {
    const NX = 30, NZ = 14, SX = 6.6, SZ = 1.15;
    const pos = [], col = [], idx = [];
    const cTop = new THREE.Color(0x6E7A4E), cEdge = new THREE.Color(TH.grass), tmp = new THREE.Color();
    for (let j=0;j<=NZ;j++){
      const tz = j/NZ*2 - 1;
      for (let i=0;i<=NX;i++){
        const x = (i/NX*2 - 1)*SX;
        const z = tz*SZ;
        const y = padY(x, z) + ridgeH(x)*(1 - tz*tz);
        pos.push(x, y, z);
        tmp.copy(cTop).lerp(cEdge, Math.min(1, Math.abs(tz)*1.15));
        col.push(tmp.r, tmp.g, tmp.b);
      }
    }
    for (let j=0;j<NZ;j++) for (let i=0;i<NX;i++){
      const a = j*(NX+1)+i, b = a+NX+1;
      idx.push(a, b, a+1, a+1, b, b+1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos,3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col,3));
    geo.setIndex(idx); geo.computeVertexNormals();
    const ridge = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({vertexColors:true, side:THREE.DoubleSide}));
    ridge.receiveShadow = true; g.add(ridge);
  }
  const seg = new THREE.BoxGeometry(0.62, 0.46, 0.30);
  const merlon = new THREE.BoxGeometry(0.16, 0.14, 0.34);
  const wallSegs = [], merlons = [];
  // Thân tường cao gấp 2 (đáy chôn vào đất) — địa hình dốc nên đoạn nào cũng phải chạm đất.
  // Tường chạy hết gờ tới chỗ gờ hạ về 0 (|x| → 6.0) nên hai đầu cắm xuống mặt đất.
  // Đoạn tường để ĐỨNG (không nghiêng theo dốc): tường thật trên dốc bậc thang từng đoạn,
  // nghiêng cả khối thì ra chồng đá đổ. Chân đoạn nào cũng chôn sâu 0.78 dưới mặt gờ.
  for (let x=-5.88; x<=5.88; x+=0.58){
    const y = ridgeY(x);
    wallSegs.push({x, y:y - 0.30, z:0, sy:2.1});
    for (const s of [-1, 1])
      merlons.push({x, y:y + 0.26, z:s*0.13});
  }
  instScatter(g, seg, stone, wallSegs);
  instScatter(g, merlon, stoneDk, merlons);
  // nền tường: dải đá vụn hai bên chân
  const footing = [];
  for (let x=-5.4; x<=5.4; x+=0.34){
    const y = padY(x, 0);
    for (const s of [-1, 1])
      footing.push({x, y:y + 0.05, z:s*(0.26 + Math.random()*0.10), sz:0.4 + Math.random()*0.6,
        ry:Math.random()*3, rx:(Math.random()-0.5)*0.4});
  }
  instScatter(g, new THREE.BoxGeometry(0.30, 0.10, 0.22), stoneDk, footing);
  // 3 tháp gác: khối vuông + mái ngói + cửa tối. Thân cao 1.30 chôn 0.62 xuống gờ —
  // gờ hạ hai đầu nên tháp ở mép nằm trên sườn dốc, chôn nông là hở đáy.
  [[-3.0, 0.55], [0.2, -0.35], [3.2, 0.40]].forEach(([tx, tz])=>{
    const y = ridgeY(tx) - 0.06;
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.30, 0.72), brick);
    base.position.set(tx, y + 0.03, tz); g.add(base);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.09, 0.84), stoneDk);
    cap.position.set(tx, y + 0.72, tz); g.add(cap);
    const roof = tiledRoof(1.02, 0.88, 0.20, stoneDk); roof.position.set(tx, y + 0.76, tz); g.add(roof);
    const door = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.34),
      new THREE.MeshBasicMaterial({color:0x120D08}));
    door.position.set(tx, y + 0.14, tz + 0.37); g.add(door);
    for (let i=0;i<3;i++){
      const slit = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.16), new THREE.MeshBasicMaterial({color:0x120D08}));
      slit.position.set(tx - 0.2 + i*0.2, y + 0.50, tz + 0.37); g.add(slit);
    }
  });
  // sườn núi: đá lở + bụi thông, rải hai bên tường
  const rocks = [], pines = [], trunks = [];
  for (let i=0;i<26;i++){
    const a = Math.random()*6.283, r = 2.6 + Math.random()*3.4;
    const x = Math.cos(a)*r*1.15, z = Math.sin(a)*r*0.75 + Math.cos(a*r)*0.6;
    const y = padY(x, z);
    if (Math.abs(z) < 0.55) continue;                       // chừa lối tường
    if (Math.random() < 0.45){
      rocks.push({x, y:y + 0.10 + Math.random()*0.06, z, sx:0.6 + Math.random()*0.9,
        sy:0.5 + Math.random()*0.5, sz:0.6 + Math.random()*0.8,
        rx:Math.random()*3, ry:Math.random()*3});
    } else {
      const h = 0.55 + Math.random()*0.55;
      trunks.push({x, y:y + h*0.30, z, sy:h/0.62});
      pines.push({x, y:y + h*0.72, z, sy:0.8 + Math.random()*0.6});
    }
  }
  instScatter(g, new THREE.IcosahedronGeometry(0.30, 0), stone, rocks);
  instScatter(g, new THREE.CylinderGeometry(0.035, 0.05, 0.62, 5), trunkM, trunks);
  instScatter(g, new THREE.ConeGeometry(0.26, 0.72, 6), pine, pines);
  // bậc đá lên tường ở hai đầu + cỏ khô ven lối
  dirtPath(g, [[-5.1, 1.9], [-4.2, 1.0], [-4.0, 0.2]], 0.36, padY, 0x9A7C52);
  dirtPath(g, [[5.2, -1.7], [4.4, -0.9], [4.2, -0.1]], 0.32, padY, 0x9A7C52);
  const tufts = [];
  for (let i=0;i<40;i++){
    const a = Math.random()*6.283, r = 1.6 + Math.random()*3.8;
    const x = Math.cos(a)*r, z = Math.sin(a)*r*0.8;
    if (Math.abs(z) < 0.6) continue;
    tufts.push({x, y:padY(x, z) + 0.08, z});
  }
  instScatter(g, new THREE.ConeGeometry(0.05, 0.20, 4), new THREE.MeshLambertMaterial({color:0x8A8A4E}), tufts);
  // mốc dặm đá ven tường
  const mile = [];
  for (const mx of [-2.0, 1.6]) mile.push({x:mx, y:padY(mx, 0.85) + 0.22, z:0.85});
  instScatter(g, new THREE.BoxGeometry(0.16, 0.44, 0.12), brick, mile);
  // người đi trên mặt tường: tí hon nhưng đúng tỉ lệ tường thật, đọc ngay ra quy mô
  tinyFolk(g, [
    {x:-2.4, y:ridgeY(-2.4) + 0.19, z:0.03},
    {x:-1.9, y:ridgeY(-1.9) + 0.19, z:-0.02},
    {x:1.3, y:ridgeY(1.3) + 0.19, z:0.04},
    {x:2.6, y:padY(2.6, 1.3) + 0.02, z:1.3, k:1.5},
    {x:-3.6, y:padY(-3.6, -1.1) + 0.02, z:-1.1, k:1.5},
  ], [0xB8433A, 0x3E5A8A, 0xE0D8C0, 0x6E4A2A]);
  // thùng gỗ + cờ nhỏ ở chân tháp gác giữa
  const barrelM = new THREE.MeshLambertMaterial({color:0x7A5632, flatShading:true});
  instScatter(g, new THREE.CylinderGeometry(0.07, 0.06, 0.16, 6), barrelM, [
    {x:0.62, y:padY(0.62, -0.55) + 0.08, z:-0.55},
    {x:0.80, y:padY(0.80, -0.42) + 0.08, z:-0.42},
  ]);
  const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.70, 4), barrelM);
  flagPole.position.set(0.2, ridgeY(0.2) + 0.35, -0.52); g.add(flagPole);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.15),
    new THREE.MeshLambertMaterial({color:0xC8402E, side:THREE.DoubleSide}));
  flag.position.set(0.33, ridgeY(0.2) + 0.62, -0.52); g.add(flag);
  return g;
}

// Colosseum: vành elip 3 tầng vòm, tầng trên đổ một nửa, sàn cát, cây ô liu, gạch vụn.
function buildColosseum(){
  const g = new THREE.Group();
  // nền riêng: đất Ý vàng nâu, mép tan vào cỏ chung
  g.add(groundPatch(7.0, 0xA98A50, 5.1));
  const trav = new THREE.MeshLambertMaterial({color:0xC2B49A, flatShading:true});
  const travDk = new THREE.MeshLambertMaterial({color:0x9E8F76, flatShading:true});
  const hole = new THREE.MeshBasicMaterial({color:0x241C14});
  const sandM = new THREE.MeshLambertMaterial({color:0xC9B080});
  const olive = new THREE.MeshLambertMaterial({color:0x5E7A46, flatShading:true});
  const stone = new THREE.MeshLambertMaterial({color:0x8E8776, flatShading:true});
  const RX = 2.5, RZ = 1.9;                       // nửa trục elip
  // nền đất: sàn đấu cát + vành khán đài đá
  const arena = new THREE.Mesh(new THREE.CircleGeometry(1, 30), sandM);
  arena.rotation.x = -Math.PI/2; arena.scale.set(RX*0.72, RZ*0.72, 1);
  arena.position.y = 0.06; arena.receiveShadow = true; g.add(arena);
  const ringGeo = new THREE.RingGeometry(0.72, 1.0, 34, 1);
  const seats = new THREE.Mesh(ringGeo, stone);
  seats.rotation.x = -Math.PI/2; seats.scale.set(RX, RZ, 1);
  seats.position.y = 0.10; g.add(seats);
  // tường ngoài: 3 tầng vành liền (trụ ellipse hở), tầng 3 chỉ còn 2/3 vòng.
  // Khối hộp rời đọc thành "vòng hạt" — vành liền mới ra đấu trường.
  const tiers = [
    {y:0.14, h:0.46, R:1.00, thetaLen:6.283, thetaStart:0},
    {y:0.60, h:0.42, R:0.97, thetaLen:6.283, thetaStart:0},
    {y:1.02, h:0.38, R:0.94, thetaLen:4.5, thetaStart:1.5},
  ];
  const archHoles = [];
  tiers.forEach((T)=>{
    const wallMat = new THREE.MeshLambertMaterial({color:0xC2B49A, flatShading:true, side:THREE.DoubleSide});
    const w = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, T.h, 30, 1, true,
      T.thetaStart, T.thetaLen), wallMat);
    w.scale.set(RX*T.R, 1, RZ*T.R);
    w.position.y = T.y + T.h/2;
    w.castShadow = true; w.receiveShadow = true; g.add(w);
    // gờ ngang trên đỉnh tầng: đoạn hộp bám đúng cung của tầng.
    // (Torus arc phải khớp thetaStart của cylinder — lệch là ra dải cong dốc lơ lửng.)
    const segN = Math.max(8, Math.round(T.thetaLen/0.24));
    for (let i=0;i<segN;i++){
      const a = T.thetaStart + ((i+0.5)/segN)*T.thetaLen;
      const seg = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.07, 0.10), travDk);
      seg.position.set(Math.cos(a)*RX*T.R, T.y + T.h, Math.sin(a)*RZ*T.R);
      seg.rotation.y = -a + Math.PI/2;
      g.add(seg);
    }
    // tầng đứt gãy: 2 đầu tự do phải có trụ đá chống xuống tầng dưới (nếu không đọc ra "dải lơ lửng")
    if (T.thetaLen < 6.2){
      [T.thetaStart, T.thetaStart + T.thetaLen].forEach(a=>{
        const pier = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.44, 0.20), travDk);
        pier.position.set(Math.cos(a)*RX*T.R, T.y - 0.20, Math.sin(a)*RZ*T.R);
        pier.rotation.y = -a + Math.PI/2;
        pier.castShadow = true; g.add(pier);
      });
      // mặt cắt đứng ở đầu tự do: tấm đá phẳng đúng chiều cao tầng
      [T.thetaStart, T.thetaStart + T.thetaLen].forEach(a=>{
        const cut = new THREE.Mesh(new THREE.PlaneGeometry(0.16, T.h), travDk);
        cut.position.set(Math.cos(a)*RX*T.R, T.y + T.h/2, Math.sin(a)*RZ*T.R);
        cut.rotation.y = -a;
        g.add(cut);
      });
    }
    // vòm: plane tối dán sát mặt ngoài, 2 tầng mỗi ô
    const n = Math.max(6, Math.round(T.thetaLen/0.62));
    for (let i=0;i<n;i++){
      const a = T.thetaStart + ((i+0.5)/n)*T.thetaLen;
      archHoles.push({x:Math.cos(a)*RX*T.R*1.002, y:T.y + T.h*0.44, z:Math.sin(a)*RZ*T.R*1.002,
        ry:-a + Math.PI/2, sy:T.h*0.62/0.30});
    }
    // trụ ốp giữa các vòm
    for (let i=0;i<n;i++){
      const a = T.thetaStart + (i/n)*T.thetaLen;
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.075, T.h, 0.10), travDk);
      p.position.set(Math.cos(a)*RX*T.R*1.004, T.y + T.h/2, Math.sin(a)*RZ*T.R*1.004);
      p.rotation.y = -a + Math.PI/2; g.add(p);
    }
  });
  instScatter(g, new THREE.PlaneGeometry(0.20, 0.30), hole, archHoles);
  // vành đỉnh đổ: mảng gạch vỡ rơi ở nửa sau
  const broken = [];
  for (let i=0;i<14;i++){
    const a = 2.0 + Math.random()*3.0;
    broken.push({x:Math.cos(a)*RX*0.92, y:0.10 + Math.random()*0.10, z:Math.sin(a)*RZ*0.92,
      sx:0.3 + Math.random()*0.5, sy:0.25 + Math.random()*0.4, sz:0.3 + Math.random()*0.5,
      ry:Math.random()*3, rz:(Math.random()-0.5)*0.5});
  }
  instScatter(g, new THREE.BoxGeometry(0.22, 0.20, 0.18), travDk, broken);
  // cây ô liu + bụi quanh chân, đá vụn ngoài vành
  const trees = [], leaves = [], rocks = [];
  for (let i=0;i<10;i++){
    const a = (i/10)*6.283 + Math.random()*0.4;
    const r = 1.25 + Math.random()*0.55;
    const x = Math.cos(a)*RX*r, z = Math.sin(a)*RZ*r;
    if (Math.abs(x) < 1 && z < -1.2) continue;                 // chừa lối vào
    const y = padY(x, z), h = 0.34 + Math.random()*0.22;
    trees.push({x, y:y + h/2, z, sy:h/0.5});
    leaves.push({x, y:y + h + 0.14, z, sx:0.9 + Math.random()*0.5, sy:0.7, sz:0.9 + Math.random()*0.5});
  }
  instScatter(g, new THREE.CylinderGeometry(0.035, 0.05, 0.5, 5),
    new THREE.MeshLambertMaterial({color:0x5A4630}), trees);
  instScatter(g, new THREE.IcosahedronGeometry(0.20, 1), olive, leaves);
  for (let i=0;i<18;i++){
    const a = Math.random()*6.283, r = 1.5 + Math.random()*1.1;
    const x = Math.cos(a)*RX*r, z = Math.sin(a)*RZ*r;
    rocks.push({x, y:padY(x, z) + 0.06, z, sx:0.35 + Math.random()*0.5, sy:0.5, sz:0.35 + Math.random()*0.5,
      ry:Math.random()*3});
  }
  instScatter(g, new THREE.IcosahedronGeometry(0.14, 0), stone, rocks);
  // lối vào rải sỏi
  dirtPath(g, [[0.2, 2.9], [0.1, 2.4], [0, 2.0]], 0.34, padY, 0xB8A888);
  // khán giả tí hon: 24 người, gom thành cụm 2–3 chỗ ngồi kề nhau (rải đều một hàng
  // thì ở tỉ lệ này đọc thành sọc màu dựng đứng, như nến cắm quanh vành)
  const crowd = [], crowdC = [0xC4553E, 0xE4D9C0, 0x3E6E8A, 0xD8A93E, 0x6A4E7A];
  const seatAt = a=>{ const r = 0.84 + Math.random()*0.10;
    return {x:Math.cos(a)*RX*r, y:0.14, z:Math.sin(a)*RZ*r, k:0.85}; };
  for (let i=0;i<8;i++){
    const base = Math.random()*6.283, n = 2 + (i % 2);
    for (let k=0;k<n;k++) crowd.push(seatAt(base + (k - (n-1)/2)*0.16));
  }
  // người đứng sàn đấu: cũng gom cụm, không rải vòng tròn đều
  for (let i=0;i<4;i++){
    const a = Math.random()*6.283, d = 0.35 + Math.random()*0.30;
    for (let k=0;k<2;k++)
      crowd.push({x:Math.cos(a + k*0.5)*d, y:0.10, z:Math.sin(a + k*0.5)*d, k:1.15});
  }
  tinyFolk(g, crowd, crowdC);
  // cột đá gãy rải quanh chân (3 thân + 2 đế rời) — đổ nát đặc trưng La Mã
  const colM = new THREE.MeshLambertMaterial({color:0xC9BBA0, flatShading:true});
  [[2.85, 1.1, 0.30, 0.06], [2.6, -1.3, 0.22, -0.5], [-2.95, 0.6, 0.26, 0.9]].forEach(([cx, cz, h, tilt])=>{
    const y = padY(cx, cz);
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, h, 7), colM);
    c.position.set(cx, y + h*0.42, cz);
    c.rotation.set(tilt, Math.random()*3, tilt*0.7);
    c.castShadow = true; g.add(c);
  });
  instScatter(g, new THREE.BoxGeometry(0.20, 0.06, 0.20), travDk, [
    {x:-2.4, y:padY(-2.4, -1.9) + 0.04, z:-1.9, ry:0.4},
    {x:2.1, y:padY(2.1, 2.0) + 0.04, z:2.0, ry:1.2},
  ]);
  // thùng gỗ + cờ hiệu trước lối vào
  instScatter(g, new THREE.CylinderGeometry(0.075, 0.065, 0.17, 6),
    new THREE.MeshLambertMaterial({color:0x7A5632, flatShading:true}), [
    {x:-0.55, y:padY(-0.55, 2.35) + 0.09, z:2.35},
    {x:-0.72, y:padY(-0.72, 2.22) + 0.09, z:2.22},
  ]);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.60, 4),
    new THREE.MeshLambertMaterial({color:0x6B4A2A}));
  pole.position.set(0.62, padY(0.62, 2.2) + 0.30, 2.2); g.add(pole);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.13),
    new THREE.MeshLambertMaterial({color:0xB03A30, side:THREE.DoubleSide}));
  fl.position.set(0.73, padY(0.62, 2.2) + 0.53, 2.2); g.add(fl);
  return g;
}

// Machu Picchu: ruộng bậc thang đá, cụm nhà đá có mái đầu hồi, đỉnh Huayna Picchu phía sau.
function buildMachuPicchu(){
  const g = new THREE.Group();
  // nền riêng: cỏ rêu xanh xám vùng Andes, mép tan vào cỏ chung
  g.add(groundPatch(6.6, 0x6E8A5E, 2.7));
  const stone = new THREE.MeshLambertMaterial({color:0xA79C88, flatShading:true});
  const stoneDk = new THREE.MeshLambertMaterial({color:0x8A8070, flatShading:true});
  const grassM = new THREE.MeshLambertMaterial({color:0x6FA84E});
  const rock = new THREE.MeshLambertMaterial({color:0x77836E, flatShading:true});
  // 4 bậc ruộng: mỗi bậc là mesa thấp, lùi dần về sau
  const tiers = [
    {R:4.2, H:0.30, flat:0.72, y:-0.10, z:1.5},
    {R:3.5, H:0.34, flat:0.68, y:0.18, z:0.6},
    {R:2.8, H:0.36, flat:0.64, y:0.46, z:-0.4},
    {R:2.2, H:0.34, flat:0.58, y:0.74, z:-1.3},
  ];
  const surfY = (x, z)=>{
    let y = padY(x, z);
    tiers.forEach(T=>{
      const d = Math.hypot(x*0.85, (z - T.z)*1.05);
      y = Math.max(y, T.y + mesaY(Math.min(1, d/T.R), T.H, T.flat));
    });
    return y;
  };
  tiers.forEach((T, i)=>{
    // Mặt bậc = ĐẤT vàng nâu (ruộng Andes khô); VÀNH ngoài (edgeC) = cỏ xanh. makeTerrain
    // tô edgeC cho đúng dải t cuối, tức đúng mép bậc — mép xanh là màu sẵn có, không cần
    // rải ô cỏ (rải ô rời thì ra từng đốm rêu lốm đốm trên mặt đất).
    const m = makeMesa(T.R, T.H, T.flat, 0xB69A66, 0xB0985E, 0x6E9450, i*2.3, 30, 8);
    m.position.set(0, T.y, T.z); g.add(m);
  });
  // tường kè đá ở mép từng bậc: VÀNH LIỀN (trụ hở) chứ không rải hộp rời — hộp rời đọc
  // thành đá vụn rắc quanh mép, không ra tường chắn. Đặt ngay trong mép mặt phẳng của bậc
  // (r = flat*0.97, không phải 0.90 vì ngoài flatT mặt bậc đã tụt xuống → vành sẽ lơ lửng).
  tiers.forEach((T)=>{
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.34, 26, 1, true),
      new THREE.MeshLambertMaterial({color:0xBFB4A0, flatShading:true, side:THREE.DoubleSide}));
    const wr = T.R*T.flat*0.97;
    wall.scale.set(wr, 1, wr);
    wall.position.set(0, T.y + T.H - 0.14, T.z);
    wall.castShadow = true; wall.receiveShadow = true; g.add(wall);
  });
  // nhà đá: hộp tường + mái đầu hồi, xếp thành 2 hàng trên bậc 3 (bậc cao nhất có mặt phẳng)
  const houseRoof = new THREE.MeshLambertMaterial({color:0xB4A88E, flatShading:true});
  const houses = [
    [-1.30, -0.55, 0.52, 0.40, 0.34], [-0.60, -0.75, 0.46, 0.36, 0.30],
    [0.20, -0.60, 0.55, 0.42, 0.35], [0.90, -0.80, 0.44, 0.34, 0.29],
    [-1.05, -1.35, 0.48, 0.34, 0.32], [-0.10, -1.45, 0.42, 0.32, 0.28],
    [1.35, -0.35, 0.38, 0.30, 0.26],
  ];
  houses.forEach(([hx, hz, w, d, h], i)=>{
    // chôn chân 0.06 để không hở đáy khi mặt bậc hơi dốc
    const y = surfY(hx, hz) - 0.06;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h + 0.06, d), stone);
    body.position.set(hx, y + (h + 0.06)/2, hz); body.castShadow = true; body.receiveShadow = true; g.add(body);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d)*0.74, h*0.55, 4), houseRoof);
    roof.rotation.y = Math.PI/4; roof.position.set(hx, y + h + h*0.27, hz); roof.castShadow = true; g.add(roof);
    const door = new THREE.Mesh(new THREE.PlaneGeometry(w*0.24, h*0.55), new THREE.MeshBasicMaterial({color:0x14100C}));
    door.position.set(hx + (i%2 ? w*0.18 : -w*0.18), y + h*0.30, hz + d/2 + 0.008); g.add(door);
  });
  // Huayna Picchu: đỉnh đá dựng đứng sau lưng (chân rộng thu nhanh → vách đá, không phải nón),
  // chân cắm vào địa hình, có dải mây vắt ngang chân núi — dấu hiệu Andes đặc trưng.
  const PEAK_Z = -3.1;
  const peak = new THREE.Group(); peak.position.set(0.6, surfY(0.6, PEAK_Z) - 0.5, PEAK_Z);
  const pBody = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 1.62, 3.0, 7), rock);
  pBody.position.y = 1.50; pBody.rotation.y = 0.4; pBody.scale.set(1, 1, 0.66); pBody.castShadow = true; peak.add(pBody);
  // vách dựng: khối hẹp dựng trên thân, cho silhouette thành vách chứ không thành nón
  const pWall = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.60, 1.5, 7), rock);
  pWall.position.set(0.04, 3.10, 0); pWall.scale.set(1, 1, 0.64); peak.add(pWall);
  const pTop = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.70, 7), rock);
  pTop.position.y = 4.10; pTop.scale.z = 0.66; peak.add(pTop);
  const pToe = new THREE.Mesh(new THREE.ConeGeometry(1.65, 0.85, 8), rock);
  pToe.position.y = 0.15; pToe.scale.y = 0.5; pToe.scale.z = 0.85; peak.add(pToe);
  // mây vắt chân núi: 2 khối cầu dẹt trắng mờ ở cao độ lưng chừng
  const fogM = new THREE.MeshLambertMaterial({color:0xE6ECF2, flatShading:true,
    transparent:true, opacity:0.55, depthWrite:false});
  // đặt THẤP hơn mốc cũ (1.15/1.55): bản cũ nổi ngang tầm mắt, đọc thành đám bông trắng
  // treo lơ lửng cạnh đỉnh. Đúng ý là mây vắt NGANG CHÂN núi.
  [[-0.45, 0.35, 0.22, 0.85], [0.55, 0.62, 0.02, 0.70]].forEach(([fx, fy, fz, fr])=>{
    const c = new THREE.Mesh(new THREE.IcosahedronGeometry(fr, 1), fogM);
    c.position.set(fx, fy, fz); c.scale.set(1.9, 0.30, 0.8); peak.add(c);
  });
  g.add(peak);
  // bụi cây thấp + đá lăn trên các bậc
  const bushes = [], rubbleI = [], tuftI = [];
  for (let i=0;i<30;i++){
    const a = Math.random()*6.283, r = 0.8 + Math.random()*2.9;
    const x = Math.cos(a)*r, z = Math.sin(a)*r*0.9 - 0.4;
    const y = surfY(x, z);
    if (Math.random() < 0.34) bushes.push({x, y:y + 0.10, z, sx:0.8 + Math.random()*0.7, sy:0.7, sz:0.8 + Math.random()*0.7});
    else if (Math.random() < 0.5) rubbleI.push({x, y:y + 0.05, z, sx:0.4 + Math.random()*0.5, sy:0.6, sz:0.4 + Math.random()*0.5, ry:Math.random()*3});
    else tuftI.push({x, y:y + 0.06, z});
  }
  instScatter(g, new THREE.IcosahedronGeometry(0.16, 1), new THREE.MeshLambertMaterial({color:0x4E7C42, flatShading:true}), bushes);
  instScatter(g, new THREE.IcosahedronGeometry(0.13, 0), stoneDk, rubbleI);
  instScatter(g, new THREE.ConeGeometry(0.045, 0.18, 4), grassM, tuftI);
  // lối mòn đá lên bậc
  dirtPath(g, [[1.9, 2.6], [1.2, 1.9], [0.4, 1.2], [-0.2, 0.5]], 0.28, surfY, 0x9C9078);
  // du khách tí hon đứng trên các bậc: ruộng bậc thang không có người thì mất hết tỉ lệ
  // (dùng surfY chứ không phải padY — mặt bậc cao hơn nền, padY là chôn người dưới đá)
  tinyFolk(g, [
    {x:1.55, z:1.55, k:1.5, y:surfY(1.55, 1.55)},
    {x:1.25, z:1.30, k:1.5, y:surfY(1.25, 1.30)},
    {x:-2.0, z:0.9, k:1.4, y:surfY(-2.0, 0.9)},
    {x:-0.6, z:-0.2, k:1.2, y:surfY(-0.6, -0.2)},
    {x:0.5, z:0.1, k:1.2, y:surfY(0.5, 0.1)},
    {x:1.9, z:0.5, k:1.4, y:surfY(1.9, 0.5)},
  ], [0xD8D2C4, 0x4E6E8A, 0xC4553E, 0x3E5A4A]);
  // tảng đá lớn + dương xỉ quanh chân: đá hoa cương lở và cây mọc chen khe đá
  const boulders = [];
  for (let i=0;i<9;i++){
    const a = Math.random()*6.283, r = 3.2 + Math.random()*1.8;
    const x = Math.cos(a)*r, z = Math.sin(a)*r*0.85 + 0.6;
    boulders.push({x, y:padY(x, z) + 0.12, z, sx:0.55 + Math.random()*0.7,
      sy:0.40 + Math.random()*0.45, sz:0.5 + Math.random()*0.7,
      ry:Math.random()*3, rx:(Math.random()-0.5)*0.5});
  }
  instScatter(g, new THREE.IcosahedronGeometry(0.34, 0), rock, boulders);
  const ferns = [];
  for (let i=0;i<26;i++){
    const a = Math.random()*6.283, r = 2.4 + Math.random()*2.4;
    const x = Math.cos(a)*r, z = Math.sin(a)*r*0.9;
    for (let k=0;k<3;k++){
      const fa = k*2.09 + i;
      ferns.push({x, y:padY(x, z) + 0.10, z, rx:Math.cos(fa)*0.9, rz:Math.sin(fa)*0.9, ry:fa, sy:1.3});
    }
  }
  instScatter(g, new THREE.ConeGeometry(0.045, 0.20, 4),
    new THREE.MeshLambertMaterial({color:0x3E7A46, flatShading:true}), ferns);
  return g;
}

// Kim tự tháp Giza: 3 kim tự tháp + đền thung lũng, nền cát cồn, bụi gai khô, lạc đà.
function buildGiza(){
  const g = new THREE.Group();
  const pyr = new THREE.MeshLambertMaterial({color:0xCEAF78, flatShading:true});
  const pyrDk = new THREE.MeshLambertMaterial({color:0xB2915C, flatShading:true});
  const sandM = new THREE.MeshLambertMaterial({color:0xE0CB9C, flatShading:true});
  const stone = new THREE.MeshLambertMaterial({color:0xC0A87E, flatShading:true});
  const camel = new THREE.MeshLambertMaterial({color:0x9A7B52, flatShading:true});
  const rock = new THREE.MeshLambertMaterial({color:0x8C8478, flatShading:true});
  // Nền SA MẠC: vùng cát rộng, mép chìm xuống dưới mặt cỏ nên không thấy đường viền,
  // + 3 gờ cồn cát thấp uốn quanh chân kim tự tháp.
  g.add(groundPatch(8.4, 0xE9D6A8, 3.1, {flat:0.72, b0:0.58}));
  const duneM = new THREE.MeshLambertMaterial({color:0xDCC48E, flatShading:true});
  const dunes = [];
  [[4.0, 0.0, 2.6], [-3.8, 2.4, 2.2], [1.2, -4.0, 2.4], [4.6, -3.0, 1.8]].forEach(([dx, dz, w], i)=>{
    for (let k=0;k<5;k++){
      const a = (k/5)*6.283 + i;
      dunes.push({x:dx + Math.cos(a)*w*0.42, y:padY(dx, dz) + 0.10,
        z:dz + Math.sin(a)*w*0.30, sx:w*0.55, sy:0.16 + Math.random()*0.10,
        sz:w*0.34, ry:a, rz:(Math.random()-0.5)*0.12});
    }
  });
  instScatter(g, new THREE.SphereGeometry(1, 7, 4), duneM, dunes);
  // 3 kim tự tháp: cạnh 4, xoay 45° → mặt phẳng hướng người xem.
  // Cao hơn bản cũ (1.55/1.05/0.66): ở góc nhìn tổng, tháp thấp đọc thành "tấm đá dẹt".
  const p3 = [
    [-1.5, -0.6, 1.55, 2.10], [1.0, -1.1, 1.05, 1.45], [1.9, 0.1, 0.68, 0.92],
  ];
  p3.forEach(([px, pz, r, h], i)=>{
    const y = Math.max(padY(px, pz), 0.05);
    const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 4, 1), i === 2 ? pyrDk : pyr);
    m.rotation.y = Math.PI/4; m.position.set(px, y + h/2, pz);
    m.castShadow = true; m.receiveShadow = true; g.add(m);
    // lớp đá mũ tróc ở đỉnh kim tự tháp lớn
    if (i === 0){
      const cap = new THREE.Mesh(new THREE.ConeGeometry(r*0.18, h*0.16, 4, 1), stone);
      cap.rotation.y = Math.PI/4; cap.position.set(px, y + h*0.92, pz); g.add(cap);
    }
    // dải đá ốp quanh chân
    const skirt = [];
    for (let k=0;k<10;k++){
      const a = (k/10)*6.283;
      skirt.push({x:px + Math.cos(a)*r*1.12, y:y + 0.06, z:pz + Math.sin(a)*r*1.12,
        sx:0.5 + Math.random()*0.5, sy:0.5, sz:0.5 + Math.random()*0.5, ry:Math.random()*3});
    }
    instScatter(g, new THREE.BoxGeometry(0.24, 0.14, 0.18), pyrDk, skirt);
  });
  // Đền thung lũng: sân đá chữ nhật + 2 dãy cột vuông + bệ thờ, thay cho nhân sư
  // (nhân sư low-poly không đọc ra được ở tỉ lệ cảnh, quá nhiều lần thử).
  const temple = new THREE.Group();
  temple.position.set(-0.4, Math.max(padY(-0.4, 2.5), 0.05), 2.5);
  temple.rotation.y = 0.16;
  const court = new THREE.Mesh(new THREE.BoxGeometry(1.30, 0.10, 0.90), stone);
  court.position.y = 0.05; court.receiveShadow = true; temple.add(court);
  // 2 dãy cột: 3 cột mỗi bên, trụ vuông thấp dần về sau (phối cảnh thật)
  const colGeo = new THREE.BoxGeometry(0.11, 0.52, 0.11);
  for (let side = -1; side <= 1; side += 2){
    for (let i=0;i<3;i++){
      const h = 0.52 - i*0.07;
      const c = new THREE.Mesh(colGeo, sandM);
      c.scale.y = h/0.52;
      c.position.set(side*0.46, 0.10 + h/2, -0.28 + i*0.28);
      c.castShadow = true; temple.add(c);
      // đầu cột: tấm đá rộng hơn
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.05, 0.17), pyrDk);
      cap.position.set(side*0.46, 0.10 + h + 0.025, -0.28 + i*0.28); temple.add(cap);
    }
  }
  // bệ thờ giữa sân: khối đá thấp + tượng đá nhỏ ngồi trên
  const altar = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.22, 0.26), stone);
  altar.position.set(0, 0.21, -0.06); altar.castShadow = true; temple.add(altar);
  const idolBody = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.16, 0.09), pyrDk);
  idolBody.position.set(0, 0.40, -0.06); temple.add(idolBody);
  const idolHead = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 0.08), pyrDk);
  idolHead.position.set(0, 0.52, -0.06); temple.add(idolHead);
  // tường đá thấp phía sau đền
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.30, 0.10), stone);
  backWall.position.set(0, 0.25, -0.46); backWall.castShadow = true; temple.add(backWall);
  // 2 tượng đá đứng canh lối vào
  [-0.62, 0.62].forEach(dx=>{
    const ped = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.18), stone);
    ped.position.set(dx, 0.11, 0.40); temple.add(ped);
    const fig = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.20, 0.07), pyrDk);
    fig.position.set(dx, 0.27, 0.40); temple.add(fig);
  });
  temple.traverse(o => { if (o.isMesh) o.castShadow = true; });
  g.add(temple);
  // đá tảng rải quanh chân, dẹt và cùng tông cát (khối trắng vuông đọc thành kẹo)
  const rocksI = [];
  for (let i=0;i<22;i++){
    const a = Math.random()*6.283, r = 2.4 + Math.random()*2.2;
    const x = Math.cos(a)*r, z = Math.sin(a)*r*0.8;
    rocksI.push({x, y:padY(x, z) + 0.02, z, sx:0.36 + Math.random()*0.5,
      sy:0.32 + Math.random()*0.3, sz:0.36 + Math.random()*0.5,
      ry:Math.random()*3, rx:(Math.random()-0.5)*0.3});
  }
  instScatter(g, new THREE.IcosahedronGeometry(0.22, 0), pyrDk, rocksI);
  // lạc đà: thân + bướu + cổ + đầu + 4 chân (3 con, một con quỳ)
  [[2.9, 1.6, 1], [-3.2, 1.2, 1], [0.9, 3.1, 0]].forEach(([cx, cz, standing])=>{
    const y = padY(cx, cz);
    const cd = new THREE.Group(); cd.position.set(cx, y, cz); cd.rotation.y = Math.random()*3;
    cd.scale.setScalar(1.5);                       // lạc đà thật cao ~1.8m, ở tỉ lệ cảnh phải to hơn
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.20, 0.20), camel);
    body.position.y = standing ? 0.34 : 0.16; cd.add(body);
    const hump = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 4), camel);
    hump.position.set(0, standing ? 0.47 : 0.29, 0); hump.scale.set(1.1, 0.8, 0.9); cd.add(hump);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.07, 0.30, 5), camel);
    neck.position.set(0.24, standing ? 0.46 : 0.28, 0); neck.rotation.z = -0.45; cd.add(neck);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.08), camel);
    head.position.set(0.36, standing ? 0.60 : 0.42, 0); cd.add(head);
    // yên màu đỏ trên lưng (lạc đà du lịch)
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.18),
      new THREE.MeshLambertMaterial({color:0xA8402E}));
    saddle.position.set(-0.02, standing ? 0.45 : 0.27, 0); cd.add(saddle);
    if (standing){
      [[-0.14, -0.06], [-0.14, 0.06], [0.14, -0.06], [0.14, 0.06]].forEach(([lx, lz])=>{
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.26, 4), camel);
        leg.position.set(lx, 0.13, lz); cd.add(leg);
      });
    }
    cd.traverse(o => { if (o.isMesh) o.castShadow = true; });
    g.add(cd);
  });
  // bụi gai khô: chùm cành nhọn xám nâu, không phải cỏ xanh
  const thornI = [];
  for (let i=0;i<34;i++){
    const a = Math.random()*6.283, r = 2.6 + Math.random()*3.0;
    const x = Math.cos(a)*r, z = Math.sin(a)*r*0.85;
    for (let k=0;k<4;k++){
      const ta = k*1.6 + i;
      thornI.push({x, y:padY(x, z) + 0.10, z, rx:Math.cos(ta)*0.7, rz:Math.sin(ta)*0.7, ry:ta});
    }
  }
  instScatter(g, new THREE.ConeGeometry(0.030, 0.26, 4),
    new THREE.MeshLambertMaterial({color:0x8A7A56, flatShading:true}), thornI);
  // du khách + người dẫn lạc đà: bóng người nhỏ dưới chân kim tự tháp là thứ đọc ra
  // "kim tự tháp to cỡ nào" nhanh nhất. k=1.4 vì cảnh này phải đứng xa mới thấy đủ 3 tháp.
  tinyFolk(g, [
    {x:0.2, z:2.9, k:1.4}, {x:0.45, z:2.75, k:1.4}, {x:-0.15, z:3.05, k:1.4},
    {x:-2.2, z:0.6, k:1.6}, {x:2.3, z:2.3, k:1.6},
    {x:1.6, z:1.4, k:1.5}, {x:-1.0, z:-2.4, k:1.7},
  ], [0xC4553E, 0xE8E0CC, 0x3E5A8A, 0x5A4A32]);
  return g;
}

// Tháp Eiffel: 4 chân vát, 2 sàn, khung thưa, đỉnh ăng-ten; quanh là bãi cỏ, hàng cây, cột đèn.
function buildEiffel(){
  const g = new THREE.Group();
  // nền riêng: cỏ công viên sáng, mép tan vào cỏ chung
  g.add(groundPatch(7.2, 0x8CC45E, 4.4));
  const iron = new THREE.MeshLambertMaterial({color:0x6E5440, flatShading:true});
  const ironDk = new THREE.MeshLambertMaterial({color:0x584330, flatShading:true});
  const lawn = new THREE.MeshLambertMaterial({color:0x6FA84E});
  const pathM = new THREE.MeshLambertMaterial({color:0xD8CBB0});
  const treeM = new THREE.MeshLambertMaterial({color:0x5E8A48, flatShading:true});
  const trunkM = new THREE.MeshLambertMaterial({color:0x5A4028});
  const lampM = new THREE.MeshLambertMaterial({color:0x4A4438});
  const glowM = new THREE.MeshBasicMaterial({color:0xFFE0A0});
  // bãi cỏ chữ nhật + lối sỏi giữa
  [[0, 2.6, 1.4, 2.2], [0, -2.2, 1.6, 1.4]].forEach(([lx, lz, w, d])=>{
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), lawn);
    p.rotation.x = -Math.PI/2; p.position.set(lx, padY(lx, lz) + 0.03, lz); p.receiveShadow = true; g.add(p);
  });
  const walk = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 6.2), pathM);
  walk.rotation.x = -Math.PI/2; walk.position.set(0, padY(0, 0) + 0.02, 0.2); g.add(walk);
  // Dáng tháp: giàn thép hở — 4 thanh góc thuôn từ đáy rộng lên đỉnh, vành ngang + chéo X.
  // Không dùng khối đặc: khối đặc đọc thành tháp chuông, mất đặc trưng Eiffel.
  const CORNER = [[-1,-1],[1,-1],[-1,1],[1,1]];
  const halfAt = y => {                         // nửa bề rộng tiết diện ở cao độ y
    const P = [[0.46,0.40],[1.12,0.20],[2.12,0.105],[2.74,0.038]];
    if (y <= P[0][0]) return P[0][1];
    for (let i=0;i<P.length-1;i++){
      if (y <= P[i+1][0]){
        const k = (y-P[i][0])/(P[i+1][0]-P[i][0]);
        return P[i][1] + (P[i+1][1]-P[i][1])*k;
      }
    }
    return P[P.length-1][1];
  };
  const barGeo = new THREE.CylinderGeometry(1, 1, 1, 3);   // thay bằng lookAt, scale theo cạnh
  const upV = new THREE.Vector3(0,1,0), dirV = new THREE.Vector3();
  // thanh nối 2 điểm trong không gian group
  const bar = (ax, ay, az, bx, by, bz, r, mat)=>{
    const m = new THREE.Mesh(barGeo, mat);
    const mid = new THREE.Vector3((ax+bx)/2, (ay+by)/2, (az+bz)/2);
    dirV.set(bx-ax, by-ay, bz-az);
    const len = dirV.length();
    m.position.copy(mid);
    m.quaternion.setFromUnitVectors(upV, dirV.normalize());
    m.scale.set(r, len, r);
    m.castShadow = true; g.add(m);
  };
  // 4 trụ góc chân (đáy 0.40 → sàn 1 ở 0.46)
  CORNER.forEach(([sx, sz])=>{
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.14), ironDk);
    foot.position.set(sx*0.40, 0.04, sz*0.40); g.add(foot);
    bar(sx*0.40, 0.08, sz*0.40, sx*0.20, 1.12, sz*0.20, 0.020, iron);
    bar(sx*0.20, 1.12, sz*0.20, sx*0.105, 2.12, sz*0.105, 0.014, iron);
    bar(sx*0.105, 2.12, sz*0.105, sx*0.030, 2.74, sz*0.030, 0.009, iron);
  });
  // vòm chân: nửa vành đứng, mỗi mặt nối 2 trụ góc (bán kính = nửa bề rộng đáy)
  [[0, 0.40, 0], [0, -0.40, Math.PI], [0.40, 0, Math.PI/2], [-0.40, 0, -Math.PI/2]].forEach(([ox, oz, ry])=>{
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.40, 0.018, 4, 12, Math.PI), ironDk);
    arc.position.set(ox, 0.08, oz);
    arc.rotation.y = ry;
    g.add(arc);
  });
  // vành ngang: 8 cao độ, mỗi cao độ 4 thanh tạo ô vuông
  const ringYs = [0.62, 0.80, 1.00, 1.30, 1.55, 1.80, 2.10, 2.45];
  ringYs.forEach(y=>{
    const w = halfAt(y);
    for (const [ax, az, bx, bz] of [[-1,-1,1,-1],[1,-1,1,1],[1,1,-1,1],[-1,1,-1,-1]])
      bar(ax*w, y, az*w, bx*w, y, bz*w, 0.008, ironDk);
  });
  // thanh chéo X trên mỗi mặt, mỗi đoạn giữa 2 vành
  for (let i=0;i<ringYs.length-1;i++){
    const y0 = ringYs[i], y1 = ringYs[i+1], w0 = halfAt(y0), w1 = halfAt(y1);
    for (const [ax, az, bx, bz] of [[-1,-1,1,-1],[1,-1,1,1],[1,1,-1,1],[-1,1,-1,-1]]){
      bar(ax*w0, y0, az*w0, bx*w1, y1, bz*w1, 0.006, ironDk);
      bar(bx*w0, y0, bz*w0, ax*w1, y1, az*w1, 0.006, ironDk);
    }
  }
  // sàn 1 + sàn 2: vành hộp dẹt hơi rộng hơn tiết diện
  [[1.12, 0.30], [2.12, 0.14]].forEach(([y, w])=>{
    const deck = new THREE.Mesh(new THREE.BoxGeometry(w*2, 0.045, w*2), ironDk);
    deck.position.y = y; deck.castShadow = true; g.add(deck);
  });
  // đỉnh: chóp + ăng-ten (đặt trên đỉnh 2.74)
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.26, 4), iron);
  tip.rotation.y = Math.PI/4; tip.position.y = 2.87; g.add(tip);
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.010, 0.22, 4), ironDk);
  ant.position.y = 3.10; g.add(ant);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.026, 6, 4), glowM);
  beacon.position.y = 2.99; g.add(beacon);
  ANIM.push({o: beacon, kind:'pulse', phase:0.4});
  // hàng cây hai bên lối: thẳng hàng (công viên trồng)
  const trunks = [], crowns = [];
  for (let i=0;i<10;i++){
    const side = i % 2 ? 1 : -1, k = Math.floor(i/2);
    const tx = side*1.55, tz = -2.1 + k*1.05;
    const y = padY(tx, tz), h = 0.42 + (k%2)*0.10;
    trunks.push({x:tx, y:y + h/2, z:tz, sy:h/0.5});
    crowns.push({x:tx, y:y + h + 0.20, z:tz, sx:0.8 + (k%3)*0.10, sy:1.25, sz:0.8 + (k%2)*0.12});
  }
  instScatter(g, new THREE.CylinderGeometry(0.030, 0.045, 0.5, 5), trunkM, trunks);
  instScatter(g, new THREE.IcosahedronGeometry(0.26, 1), treeM, crowns);
  // cột đèn ven lối
  const postI = [], lampI = [];
  for (let i=0;i<6;i++){
    const side = i % 2 ? 1 : -1, tz = -1.4 + Math.floor(i/2)*1.5;
    const px = side*0.95, y = padY(px, tz);
    postI.push({x:px, y:y + 0.30, z:tz});
    lampI.push({x:px, y:y + 0.62, z:tz});
  }
  instScatter(g, new THREE.CylinderGeometry(0.018, 0.026, 0.60, 5), lampM, postI);
  instScatter(g, new THREE.SphereGeometry(0.050, 6, 4), glowM, lampI);
  // ghế công viên
  const benchM = new THREE.MeshLambertMaterial({color:0x7A5A38});
  [[-1.15, 0.6, 0.4], [1.15, -0.9, -0.4], [-1.05, -2.4, 0.7]].forEach(([bx, bz, ry])=>{
    const y = padY(bx, bz);
    const b = new THREE.Group(); b.position.set(bx, y, bz); b.rotation.y = ry;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.05, 0.16), benchM); seat.position.y = 0.20; b.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.16, 0.04), benchM); back.position.set(0, 0.30, -0.07); b.add(back);
    [-0.16, 0.16].forEach(lx=>{
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.20, 0.14), benchM);
      l.position.set(lx, 0.10, 0); b.add(l);
    });
    b.traverse(o => { if (o.isMesh) o.castShadow = true; });
    g.add(b);
  });
  // bụi hoa viền bãi cỏ
  const flowerM = [0xD45A7A, 0xD9C24E, 0xEDE8DA].map(c => new THREE.MeshLambertMaterial({color:c}));
  const beds = [[], [], []];
  for (let i=0;i<24;i++){
    const a = Math.random()*6.283, r = 1.5 + Math.random()*1.0;
    const x = Math.cos(a)*r, z = Math.sin(a)*r*0.7 + 0.3;
    beds[i % 3].push({x, y:padY(x, z) + 0.14, z, sx:0.8, sy:0.8, sz:0.8});
  }
  beds.forEach((arr, i)=> instScatter(g, new THREE.IcosahedronGeometry(0.09, 0), flowerM[i], arr));
  // dải sỏi ngang: lối công viên thật có nhiều nhánh, không chỉ một trục giữa
  dirtPath(g, [[-2.6, 0.9], [-1.2, 0.75], [0, 0.6], [1.3, 0.75], [2.5, 1.0]], 0.26, padY, 0xD8CBB0);
  dirtPath(g, [[-2.4, -1.9], [-1.0, -1.4], [0, -1.2], [1.1, -1.5], [2.3, -2.0]], 0.22, padY, 0xD8CBB0);
  // người dạo công viên: ngồi ghế + đứng ngắm tháp
  tinyFolk(g, [
    {x:-1.15, z:0.6, y:padY(-1.15, 0.6) + 0.19, k:1.1},
    {x:1.15, z:-0.9, y:padY(1.15, -0.9) + 0.19, k:1.1},
    {x:-0.7, z:1.9, k:1.3}, {x:0.2, z:1.75, k:1.3}, {x:0.75, z:1.6, k:1.3},
    {x:-1.9, z:-0.5, k:1.4}, {x:1.8, z:0.4, k:1.4},
  ], [0xC4553E, 0x3E5A8A, 0xE8E0CC, 0x4E7A46]);
  // thùng rác + ghế phụ cho dày
  const binM = new THREE.MeshLambertMaterial({color:0x4A5A46, flatShading:true});
  instScatter(g, new THREE.CylinderGeometry(0.055, 0.05, 0.16, 6), binM, [
    {x:-0.95, y:padY(-0.95, 2.3) + 0.08, z:2.3},
    {x:0.95, y:padY(0.95, -1.9) + 0.08, z:-1.9},
  ]);
  return g;
}

/* núi đá vôi dùng chung: dáng tháp trụ, đỉnh vòm, cạnh lởm chởm */
function makeKarstPeak(r, hScale, seed, pal){
  // profile (từ chân t=0 lên đỉnh t=1) → bán kính tương đối
  // dáng tháp karst: chân rộng, thân đứng, đỉnh thuôn nhọn
  const P = [[0,.92],[.03,.99],[.14,1.0],[.55,.98],[.72,.93],[.84,.84],
             [.91,.70],[.955,.50],[.98,.28],[1,.02]];
  const prof = t=>{
    for (let i=0;i<P.length-1;i++){
      if (t <= P[i+1][0]){
        const k = (t-P[i][0])/(P[i+1][0]-P[i][0] || 1);
        return P[i][1] + (P[i+1][1]-P[i][1])*k;
      }
    }
    return P[P.length-1][1];
  };
  const RAD = 30, SEG = 26;
  const pos = [], idx = [], cols = [];
  const cRock = new THREE.Color(pal && pal.rock || 0x93A4A8),
        cDark = new THREE.Color(pal && pal.dark || 0x33403F),
        cMoss = new THREE.Color(pal && pal.moss || 0x3E7046),
        tmp = new THREE.Color();
  const mossAmt = pal && pal.mossAmt != null ? pal.mossAmt : 1;
  for (let j=0;j<=RAD;j++){
    const t = j/RAD;
    const y = t * hScale;                              // chân ở 0, đỉnh ở h
    const base = prof(t) * r;
    for (let i=0;i<=SEG;i++){
      const a = (i/SEG)*Math.PI*2;
      const wob = 1 + (vnoise(Math.cos(a)*2.2+seed, t*6.5+seed*0.6)-0.5)*0.26;
      const rr = base * wob;
      pos.push(Math.cos(a)*rr, y, Math.sin(a)*rr);
      tmp.copy(cDark).lerp(cRock, THREE.MathUtils.clamp(t*0.95+0.18, 0, 1));
      const moss = Math.max(0, 1-(t+0.10)*2.4) * (0.30+0.55*vnoise(Math.cos(a)*1.6+seed, Math.sin(a)*1.6+seed));
      tmp.lerp(cMoss, Math.min(.8, moss*mossAmt));
      cols.push(tmp.r, tmp.g, tmp.b);
    }
  }
  for (let j=0;j<RAD;j++){
    for (let i=0;i<SEG;i++){
      const a = j*(SEG+1)+i, b = a+SEG+1;
      idx.push(a, b, a+1, a+1, b, b+1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols,3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({vertexColors:true, flatShading:true}));
  return m;
}

/* ---------- nhãn 3D ---------- */
function onResize(){
  if (!renderer || !camera) return;
  camera.aspect = innerWidth/innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
}
function boot(){
  initMats();
  const canvas = $('gl');
  renderer = new THREE.WebGLRenderer({canvas, antialias:true, powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(3, window.devicePixelRatio||1));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  scene = new THREE.Scene();
  const SKY = 0x2b2650;
  scene.fog = new THREE.Fog(0x332c5c, 82, 220);
  // trời gradient: tím đậm trên, hồng ấm dưới
  {
    const skyCv = document.createElement('canvas'); skyCv.width=8; skyCv.height=256;
    const sc = skyCv.getContext('2d');
    const g = sc.createLinearGradient(0,0,0,256);
    g.addColorStop(0,'#14122E'); g.addColorStop(0.45,'#2B2650');
    g.addColorStop(0.72,'#4A3A62'); g.addColorStop(1,'#8A6478');
    sc.fillStyle=g; sc.fillRect(0,0,8,256);
    const skyTex = new THREE.CanvasTexture(skyCv); skyTex.colorSpace = THREE.SRGBColorSpace;
    scene.background = skyTex;
  }

  camera = new THREE.PerspectiveCamera(46, innerWidth/innerHeight, .5, 420);
  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.055;
  controls.rotateSpeed = 0.55;
  controls.zoomSpeed = 0.85;
  controls.minDistance = 12;
  controls.maxDistance = 150;
  controls.minPolarAngle = 0.40;
  controls.maxPolarAngle = Math.PI/2.25;
  controls.target.set(0, 3.5, 4);
  controls.zoomToCursor = true;
  controls.update();
  camHome();   // khung nào cũng thấy đủ 5 địa danh

  // bóng mờ dưới vùng
  const pad = new THREE.Mesh(new THREE.CircleGeometry(120, 40).rotateX(-Math.PI/2),
    new THREE.ShadowMaterial({opacity:0.45}));
  pad.position.y = -8; pad.receiveShadow = true; scene.add(pad);

  scene.add(new THREE.HemisphereLight(0xC8D8F2, 0x241C34, 0.75));
  const sun = new THREE.DirectionalLight(0xFFD2A0, 2.25);
  sun.position.set(52, 56, 44); sun.castShadow = true;
  sun.shadow.mapSize.set(3072,3072);
  const d = 40;
  Object.assign(sun.shadow.camera, {left:-d,right:d,top:d,bottom:-d,near:1,far:220});
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
  scene.add(sun);
  const rim = new THREE.DirectionalLight(0x8CC0FF, 1.05);
  rim.position.set(-60, 24, -50); scene.add(rim);
  const bounce = new THREE.DirectionalLight(0x6E8CC4, 0.35);
  bounce.position.set(10, -20, 30); scene.add(bounce);

  // sao: chỉ vùng đất liền có trời tối. Vùng 4 là biển ban ngày — sao hiện thành ô vuông.
  if (!IS_ARCH()){
    const starGeo = new THREE.BufferGeometry();
    const N = 600, sp = new Float32Array(N*3);
    for (let i=0;i<N;i++){
      const r = 150 + Math.random()*130, th = Math.random()*6.283, ph = Math.acos(Math.random()*1.6-0.6);
      sp[i*3] = r*Math.sin(ph)*Math.cos(th);
      sp[i*3+1] = Math.abs(r*Math.cos(ph))*0.8 + 10;
      sp[i*3+2] = r*Math.sin(ph)*Math.sin(th);
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(sp,3));
    scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({color:0xDCE8FF, size:1.2, sizeAttenuation:true, transparent:true, opacity:.8})));
  }

  buildRegionGround();
  buildScenery();   // cảnh nền riêng theo cờ scenery của vùng, không có cờ thì bỏ qua
  buildLandmarks();

  raycaster = new THREE.Raycaster();
  pointer = new THREE.Vector2();
  // Chạm vào địa danh chỉ tính khi là TAP thật: một ngón, gần như không di chuyển, nhấc nhanh.
  // Chụm 2 ngón để thu/phóng hay kéo xoay đều không được mở popup (lỗi: pinch bị nhận thành tap).
  const ptrs = new Set();
  let tap = null;
  const el = renderer.domElement;
  el.addEventListener('pointerdown', (e)=>{
    ptrs.add(e.pointerId);
    tap = ptrs.size === 1
      ? { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() }
      : null;                                  // ngón thứ 2 → huỷ tap, chỉ còn zoom
  });
  el.addEventListener('pointermove', (e)=>{
    if (tap && e.pointerId === tap.id && Math.hypot(e.clientX-tap.x, e.clientY-tap.y) > 9) tap = null;
  });
  el.addEventListener('pointerup', (e)=>{
    ptrs.delete(e.pointerId);
    const ok = tap && e.pointerId === tap.id && ptrs.size === 0 && performance.now()-tap.t < 350;
    if (ok) onTap(e);
    if (tap && e.pointerId === tap.id) tap = null;
  });
  el.addEventListener('pointercancel', (e)=>{ ptrs.delete(e.pointerId); tap = null; });
  $('zin').onclick  = ()=> zoomBy(0.76);
  $('zout').onclick = ()=> zoomBy(1.30);
  // Quay lại: luôn có đường ra khỏi khung đố / câu chuyện / tranh, không ai bị giữ lại.
  const closeSheets = ()=> { $('quest').classList.remove('on'); $('story').classList.remove('on'); $('paint').classList.remove('on'); };
  $('q-back').onclick = closeSheets;
  $('p-back').onclick = closeSheets;
  $('back').onclick = ()=>{ $('story').classList.remove('on'); $('paint').classList.remove('on');
    $('quest').classList.remove('on'); camHome();
    if (onBack) onBack(); };
  addEventListener('resize', onResize);

  $('loading').classList.add('gone');
  setTimeout(()=>$('loading').remove(), 600);

  let t0 = performance.now();
  LOOP = ()=>{
    const t = (performance.now()-t0)/1000;
    if (FLY){
      const k = Math.min(1, (performance.now()-FLY.t0)/FLY.dur), e = easeInOut(k);
      camera.position.lerpVectors(FLY.from.p, FLY.to.p, e);
      controls.target.lerpVectors(FLY.from.t, FLY.to.t, e);
      if (k >= 1) FLY = null;
    }
    controls.update();
    // Nhãn địa danh: chiếu đỉnh 3D xuống màn hình rồi clamp vào vùng an toàn
    // (dưới header + tab, trên thanh hint) → không bao giờ đè header.
    if (LABELS && WORLD){
      const W = innerWidth, H = innerHeight;
      const topGuard = ($('locbar')?.getBoundingClientRect().bottom ?? 110) + 6;
      const botGuard = H - (($('hint')?.getBoundingClientRect().height ?? 56) + 16);
      const p = new THREE.Vector3();
      // Ưu tiên địa danh gần camera: nhãn gần vẽ trước, nhãn xa chồng lên thì ẩn.
      // Hoà khoảng cách thì theo thứ tự cố định trong LANDMARKS: chỉ sort thuần khoảng cách thì
      // 2 nhãn gần bằng nhau đổi chỗ mỗi frame, cái này ẩn cái kia → nhấp nháy.
      const order = LANDMARKS
        .map((L, i)=>{ const w = WORLD[L.id]; return w && w.labelEl ? {i, L, w, d: camera.position.distanceToSquared(p.set(L.x, w.anchorY, L.z))} : null; })
        .filter(Boolean).sort((a,b)=> (a.d - b.d) || (a.i - b.i));
      const placed = [];
      order.forEach(({L, w})=>{
        // Neo vào ĐỈNH KHỐI ĐỊA DANH (chùa / cụm công trình), không phải đỉnh núi của đảo:
        // dùng đỉnh terrain thì nhãn bay lên giữa trời cách đảo cả trăm pixel.
        p.set(L.x, w.anchorY, L.z).project(camera);
        const off = p.z > 1;                                 // sau lưng camera
        const x = (p.x*0.5 + 0.5)*W, y = (-p.y*0.5 + 0.5)*H;
        const el = w.labelEl;
        // Đo bề rộng CHỈ khi đang hiện: phần tử display:none có offsetWidth = 0 nên nếu đọc
        // lúc ẩn thì ngưỡng biên nhảy giữa 60 và bề rộng thật → lật display.
        if (el.style.display !== 'none') w.halfW = el.offsetWidth/2;
        const halfW = w.halfW || 60;
        // Trễ 12px: đang hiện thì phải ra hẳn ngoài biên mới ẩn, đang ẩn thì phải vào sâu
        // mới hiện. Không có trễ, nhãn nằm đúng mép lật display mỗi frame khi camera rung nhẹ.
        const m = w.shown ? -12 : 12;
        const hide = ()=>{ el.style.display = 'none'; w.shown = false; };
        // Ngoài khung / sát mép thì ẩn: clamp sẽ dán nhãn vào rìa và chúng chồng nhau.
        if (off || y < -m || y > H + m || x < halfW + 8 + m || x > W - halfW - 8 - m){ hide(); return; }
        const hh = el.offsetHeight || 24;                   // nhãn vẽ bằng translate(-50%,-100%):
        //   đáy ở y, nên khi clamp phải cộng chiều cao cho mép trên.
        const yy = Math.min(botGuard, Math.max(topGuard + hh, y));
        const cx = Math.min(W-halfW-8, Math.max(halfW+8, x));
        const bx = {l: cx-halfW-4, r: cx+halfW+4, t: yy-hh-4, b: yy+4};   // lề 4px
        if (placed.some(q=> bx.l < q.r && bx.r > q.l && bx.t < q.b && bx.b > q.t)){ hide(); return; }
        placed.push(bx);
        el.style.display = 'block';
        w.shown = true;
        el.style.transform = `translate(-50%,-100%) translate(${cx}px, ${yy}px)`;
      });
    }
    ANIM.forEach(A=>{
      switch(A.kind){
        case 'pulse': A.o.material.opacity = .14 + Math.sin(t*1.7 + (A.phase||0))*.08; break;
        case 'sea': {   // shader nước: chỉ đẩy đồng hồ, đỉnh sóng tính trong vertex shader
          if (SEA_WAVE.mat) SEA_WAVE.mat.uniforms.uTime.value = t;
          break;
        }
        case 'bob': A.o.position.y = A.base + Math.sin(t*1.5 + (A.phase||0))*.05; break;
        case 'float': A.o.position.y = A.base + Math.sin(t*1.2 + (A.phase||0))*.22;
                     A.o.rotation.y = t*.6 + (A.phase||0); break;
        case 'shaft': A.o.material.opacity = .07 + Math.sin(t*.9 + (A.phase||0))*.035; break;
        case 'floatPoint': {
          if (!A.o.userData.baseY) A.o.userData.baseY = A.o.position.y;
          A.o.position.y = A.o.userData.baseY + Math.sin(t*2 + A.o.position.x*0.3)*0.22;
          break;
        }
      }
    });
    renderer.render(scene, camera);
  };
  if (wantLoop) start();
  window.__v1ready = true;
}

// Màu nền + cây theo từng vùng: mỗi vùng một cảnh quan riêng, không dùng chung một background.
const THEME = {
  // Vùng 1 rừng nhiệt đới: cỏ xanh tươi, đất nâu; bớt cây nón vì buildSceneryViet tự trồng rừng.
  v1: { grass:0x6FA96B, dirt:0x6E5638, tree:0x3C7A4C, treeH:1.15, treeN:50 },
  // Vùng 2 cao nguyên đá: cỏ xám xanh úa, đất nâu đá, thông sẫm thấp.
  v2: { grass:0x86977A, dirt:0x6B5B48, tree:0x2F4A38, treeH:1.35, treeN:70 },
  // Vùng 3 đất thép: cỏ khô vàng úa, đất đỏ bazan, tre/rừng thấp sẫm.
  v3: { grass:0x9C9A62, dirt:0x8A5B3C, tree:0x3F5E36, treeH:1.6, treeN:60 },
  // Vùng 4 biển đảo: cỏ cát vàng xám, đất cát nâu nhạt, dừa xanh thấp, ít cây để lộ nước.
  v4: { grass:0x7FAE85, dirt:0xD9C79C, tree:0x2F6B4E, treeH:1.2, treeN:26 },
  // Vùng 5 non nước: cỏ xanh ngọc ấm, đất nâu vàng, cây xanh sẫm thấp.
  v5: { grass:0x6FA678, dirt:0x8A6E48, tree:0x356A46, treeH:1.25, treeN:44 },
  // Vùng 6 thế giới: cỏ xanh dịu trung tính, đất nâu vàng, cây xanh đậm — nền cho 5 tông địa danh.
  v6: { grass:0x79AC74, dirt:0x94794F, tree:0x3D7048, treeH:1.2, treeN:40 },
};
const TH = THEME[REGION.id] || THEME.v1;

function buildRegionGround(){
  if (IS_ARCH()) { buildArchipelagoSea(); return; }   // vùng 4: biển + đảo riêng cho từng địa danh
  const seg = 96, RINGS = 30, R = R_REG;
  const bodyGeo = new THREE.CylinderGeometry(R, R*0.34, 9, seg, 8, true);
  const pos = bodyGeo.attributes.position, col = new Float32Array(pos.count*3);
  const c = new THREE.Color(), cd = new THREE.Color(0x5A4632), cr = new THREE.Color(0x33291E);
  for (let i=0;i<pos.count;i++){
    const y = pos.getY(i), tt = (4.5 - y)/9;
    c.copy(cd).lerp(cr, Math.min(1, tt*1.1));
    const wob = (vnoise(pos.getX(i)*.6, pos.getZ(i)*.6)-.5)*1.1*(1-tt*0.5);
    pos.setX(i, pos.getX(i)+wob); pos.setZ(i, pos.getZ(i)+wob);
    c.toArray(col, i*3);
  }
  bodyGeo.setAttribute('color', new THREE.BufferAttribute(col,3));
  bodyGeo.computeVertexNormals();
  const body = new THREE.Mesh(bodyGeo, new THREE.MeshLambertMaterial({vertexColors:true, side:THREE.DoubleSide}));
  body.castShadow = true; body.receiveShadow = true;
  scene.add(body);

  const topGeo = new THREE.RingGeometry(0.02, R*1.01, seg, RINGS).rotateX(-Math.PI/2);
  const tp = topGeo.attributes.position;
  for (let i=0;i<tp.count;i++) tp.setY(i, terrainH(tp.getX(i), tp.getZ(i)));
  topGeo.computeVertexNormals();
  const tc = new Float32Array(tp.count*3);
  const ct = new THREE.Color(TH.grass), cDirt = new THREE.Color(TH.dirt);
  const nrm = topGeo.attributes.normal;
  for (let i=0;i<tp.count;i++){
    const d = Math.hypot(tp.getX(i), tp.getZ(i))/R;
    const slope = Math.max(0, 1 - nrm.getY(i));
    const dirt = Math.min(.62, Math.max(0, slope*.9 - .08) + Math.max(0, d-0.88)*3.2);
    c.copy(ct).lerp(cDirt, dirt);
    c.multiplyScalar(0.93 + 0.10*(1-d));
    c.toArray(tc, i*3);
  }
  topGeo.setAttribute('color', new THREE.BufferAttribute(tc,3));
  const top = new THREE.Mesh(topGeo, new THREE.MeshLambertMaterial({vertexColors:true, side:THREE.DoubleSide}));
  top.castShadow = true; top.receiveShadow = true;
  scene.add(top);

  // cây rải rác ngoài địa danh
  const treeGeo = new THREE.ConeGeometry(.36, TH.treeH, 8);
  const n = TH.treeN;
  const trees = new THREE.InstancedMesh(treeGeo, new THREE.MeshLambertMaterial({color:TH.tree}), n);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  let k = 0;
  // Vùng 1 có con sông chảy dọc giữa: chừa hành lang nước, không cắm cây xuống lòng sông.
  const riverGap = (REGION_DATA && REGION_DATA.scenery) === 'dat-viet';
  for (let tries=0; tries<600 && k<n; tries++){
    const a = Math.random()*6.283, rr = Math.sqrt(Math.random())*(R-2.4);
    const x = Math.cos(a)*rr, z = Math.sin(a)*rr;
    if (riverGap && Math.abs(x) < 4.8) continue;
    let ok = true;
    for (const L of LANDMARKS) if (Math.hypot(x-L.x, z-L.z) < L.pad*0.86) { ok = false; break; }
    if (!ok) continue;
    const y = terrainH(x,z), s = 0.7 + Math.random()*0.7;
    v.set(x, y + 0.55*s, z); sc.set(s,s,s);
    m4.compose(v, q, sc); trees.setMatrixAt(k++, m4);
  }
  trees.count = k; trees.castShadow = true;
  scene.add(trees);
}

/* ---------- quần đảo (vùng 4) ---------- */
// Bờ biển tự nhiên: bán kính biến thiên theo góc. Nhiều hài bậc cao → đường bờ lởm chởm
// (vẫn tuần hoàn 2π nên không thấy mối nối khi khép vòng).
const shoreR = (a, r0, rnd) => r0 * (1 + 0.15*Math.sin(a*3 + rnd*6.3) + 0.09*Math.sin(a*7 + rnd*3.1)
  + 0.06*Math.sin(a*11 + rnd*4.7) + 0.045*Math.sin(a*17 - rnd*2.3) + 0.03*Math.sin(a*23 + rnd*5.9));
// Nhiễu "sống núi": lấy 1-|2n-1| rồi bình phương → các dải gờ nối nhau, không phải chóp nón.
function ridgedN(x, y, oct){
  let f = 0, amp = 0.5, s = 1, norm = 0;
  for (let i = 0; i < oct; i++){
    const n = 1 - Math.abs(2*vnoise(x*s, y*s) - 1);
    f += amp*n*n; norm += amp; s *= 2.03; amp *= 0.5;
  }
  return f / norm;   // 0..1
}
// Độ cao TƯƠNG ĐỐI so với mực nước: mép -0.55 (chìm), đỉnh = top.
// Bãi cát chỉ là vành rất hẹp; phần lớn sườn dốc, có sống núi + mấp mô đá.
function isleH(lx, lz, r, top, peak = 1, pad = null){
  const d = Math.hypot(lx, lz) / r;
  if (d >= 1.0) return -0.55;                             // ngoài bờ: chìm dưới nước
  // vành ngoài: nhiễu mạnh → vách/đá lởm chởm; vào trong dịu dần
  const inner = Math.min(1, (1 - d) / 0.22);
  const wob = (fbm(lx*2.3 + r*7.1, lz*2.3 - r*3.9, 3) - 0.5) * 0.55 * (1 - inner*0.55);
  const dd = Math.min(1, d * (1 + wob));
  const shore = 1 - dd;                                   // 0 mép, 1 tâm
  const sandH = Math.min(0.26, top*0.45);                 // đầu bãi cát (cao, hẹp)
  const beach = Math.min(1, shore / 0.06);                // bãi hẹp ~6% vành
  // sườn: dốc nhanh rồi thoải; đường đỉnh hơi lệch tâm (núi không đứng giữa đảo)
  const offX = (vnoise(r*11.3, 3.7) - 0.5) * 0.55, offZ = (vnoise(7.1, r*9.4) - 0.5) * 0.55;
  const dr = Math.min(1, Math.hypot(lx - offX*r, lz - offZ*r) / r);
  const shore2 = 1 - dr;
  const slope = Math.pow(Math.max(0, (shore2 - 0.06) / 0.94), 0.55);
  // núi dạng ridge: dải gờ cao xen yên ngựa → có sống núi, không chóp tròn
  const ridge = ridgedN(lx*0.55 + r*2.2, lz*0.55 - r*1.3, 3);
  const ridgeAmp = Math.min(1, 0.34 + 0.66 * ridge) * Math.min(1.15, peak);
  const bump = (fbm(lx*3.4 - r*5.5, lz*3.4 + r*2.9, 3) - 0.5) * 2;
  let h = -0.55 + beach*(0.55 + sandH)
    + slope*(top - sandH)*ridgeAmp
    + slope*(0.085 + 0.06*peak)*bump;                       // vách đá + mấp mô
  // bậc đất đã san phẳng (sân chùa): phẳng dần từ miệng bậc vào giữa
  if (pad){
    const pd = Math.hypot(lx - pad.x, lz - pad.z) / pad.r;
    if (pd < 1){
      const k = pd*pd*(3 - 2*pd);
      h = pad.y*(1 - k) + h*k;
    }
  }
  return h;
}
// Một hòn đảo: đĩa địa hình có bờ gợn, vành bãi cát, vành sóng trắng, thảm thực vật trên đỉnh.
function buildIsle(ox, oz, r, top, seed, opt = {}){
  const g = new THREE.Group();
  g.position.set(ox, 0, oz);
  const SEA = SEA_Y;
  const segs = 72, rings = 20;
  const pos = [], idx = [];
  for (let j = 0; j <= rings; j++){
    const rr = j / rings;                                  // 0 = tâm, 1 = mép
    for (let i = 0; i <= segs; i++){
      const a = (i/segs) * 6.283;
      const R = shoreR(a, r, seed);
      const lx = Math.cos(a) * R * rr, lz = Math.sin(a) * R * rr;
      pos.push(lx, SEA + isleH(lx, lz, R, top, opt.peak || 1, opt.pad), lz);
    }
  }
  for (let j = 0; j < rings; j++) for (let i = 0; i < segs; i++){
    const a = j*(segs+1) + i, b = a + segs + 1;
    idx.push(a, b, a+1, a+1, b, b+1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx); geo.computeVertexNormals();
  // Đỉnh giữa các ô lưới còn "trượt" thành mặt phẳng lớn → đảo trông trơn. Đẩy mỗi đỉnh theo
  // pháp tuyến một chút (nhiễu) để bề mặt gợn đá, vẫn giữ được địa hình đã dựng.
  {
    const p = geo.attributes.position, n = geo.attributes.normal;
    for (let i = 0; i < p.count; i++){
      const x = p.getX(i), z = p.getZ(i);
      const k = (vnoise(x*6.1 + seed*9, z*6.1) - 0.5) * 0.05 + (vnoise(x*13 + seed, z*13) - 0.5) * 0.025;
      p.setXYZ(i, x + n.getX(i)*k, p.getY(i) + n.getY(i)*k, z + n.getZ(i)*k);
    }
    geo.computeVertexNormals();
  }
  // Màu theo độ dốc THẬT của pháp tuyến: cát chỉ ở vành hẹp nằm ngang; sườn đứng lộ đá xám.
  {
    const p = geo.attributes.position, n = geo.attributes.normal;
    const COL = {
      sand: new THREE.Color(0xE9DAB2), wet: new THREE.Color(0xCBBE96),
      grass: new THREE.Color(0x4C8C4F), forest: new THREE.Color(0x2F6236),
      rock: new THREE.Color(0x7C847B),
    };
    const col = [], tmp = new THREE.Color();
    // Độ dốc MACRO: lấy vi phân bước lớn. Nếu dùng pháp tuyến đỉnh (bước nhỏ) thì mấp mô
    // 0.1 m cũng thành "vách đá" và cả đảo hoá xám — đúng lỗi "đảo đá trọc".
    const e = Math.max(0.22, r*0.16);
    for (let i = 0; i < p.count; i++){
      const x = p.getX(i), y = p.getY(i) - SEA, z = p.getZ(i);
      const dh = y / Math.max(0.001, top);
      const gx = isleH(x + e, z, r, top, opt.peak || 1, opt.pad) - isleH(x - e, z, r, top, opt.peak || 1, opt.pad);
      const gz = isleH(x, z + e, r, top, opt.peak || 1, opt.pad) - isleH(x, z - e, r, top, opt.peak || 1, opt.pad);
      const slopeMag = Math.hypot(gx, gz) / (2*e);               // 0 phẳng → >1 dốc đứng
      if (y < 0.02) tmp.copy(COL.wet);
      else if (slopeMag > 1.05){                                 // vách đá
        tmp.copy(COL.rock).multiplyScalar(0.92 + 0.20*vnoise(x*4.5, z*4.5));
      } else if (dh < 0.035 && slopeMag < 0.6){                   // vành cát: thấp VÀ thoải
        tmp.copy(COL.sand);
      } else if (dh < 0.075){
        tmp.copy(COL.sand).lerp(COL.grass, (dh - 0.035)/0.04);
      } else {
        tmp.copy(COL.grass).lerp(COL.forest, Math.min(1, (dh - 0.075)/0.38));
        // mỏm đá lộ lẻ tẻ trên sườn dốc
        const rockAmt = Math.max(0, (slopeMag - 0.86) * 1.4 + (vnoise(x*4.3 + seed*3, z*4.3) - 0.92));
        if (rockAmt > 0) tmp.lerp(COL.rock, Math.min(0.7, rockAmt));
      }
      tmp.multiplyScalar(0.90 + 0.16*vnoise(x*2.6 + seed, z*2.6));
      col.push(tmp.r, tmp.g, tmp.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  }
  // DoubleSide: thứ tự đỉnh của lưới đảo ngược chiều nhìn từ trên, nếu để FrontSide
  // thì cả hòn đảo bị culling và chỉ còn cây/cụm đá nổi trên mặt nước.
  const land = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({vertexColors: true, side: THREE.DoubleSide}));
  land.castShadow = true; land.receiveShadow = true;
  g.add(land);

  // bọt mép bờ do shader nước vẽ (dải sát bờ + gợn lăn). Bản cũ là 2 ống TubeGeometry
  // bám shoreline — trông như đường kẻ trắng đa giác, bỏ.
  // rạn san hô ngầm quanh một số đảo: chấm màu dưới mặt nước
  if (opt.coral){
    const colors = [0xF08A7A, 0xE9B26B, 0xC98AD9, 0x6BE0C0].map(cl => new THREE.MeshLambertMaterial({color: cl, flatShading: true}));
    for (let i = 0; i < opt.coral; i++){
      const a = Math.random()*6.283, R = shoreR(a, r, seed) * (1.06 + Math.random()*0.45);
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.05 + Math.random()*0.07, 0), colors[i % 4]);
      m.position.set(Math.cos(a)*R, SEA - 0.05, Math.sin(a)*R);
      m.scale.set(1.5, 0.55, 1.2); g.add(m);
    }
  }
  ISLES.push({x: ox + ISLE_OFF.x, z: oz + ISLE_OFF.z, r, seed});   // shader nước đọc mép bờ
  return {group: g, sea: SEA, top, r, seed};
}
// Thảm thực vật trên đảo. Trước đây mỗi cây = 6 mesh (1 thân + 5 tàu) → vài chục draw call
// một đảo. Nay gom hết vào InstancedMesh: 1 draw cho thân, 1 cho tàu, 1 cho bụi rừng.
// Trả về số cây đã đặt để chỗ khác biết còn thiếu đất không.
function plantOnIsle(g, ox, oz, r, top, seed, n, kind = 'palm', pad = null){
  const palms = [], bushes = [];
  const wantPalm = kind === 'palm' ? n : Math.round(n * 0.35);
  const wantBush = kind === 'palm' ? Math.round(n * 1.6) : n;
  for (let tries = 0; tries < (wantPalm + wantBush) * 6 && (palms.length < wantPalm || bushes.length < wantBush); tries++){
    const a = Math.random()*6.283;
    // cây chỉ mọc trên phần đất đã nổi cao (bỏ vành cát + vách đá ướt)
    const rr = 0.30 + Math.sqrt(Math.random())*0.58;
    const Rs = shoreR(a, r, seed);
    const lx = Math.cos(a)*Rs*rr, lz = Math.sin(a)*Rs*rr;
    if (pad && Math.hypot(lx - pad.x, lz - pad.z) < pad.r*1.15) continue;   // chừa sân chùa
    const y = SEA_Y + isleH(lx, lz, Rs, top, 1, pad);
    if (y < SEA_Y + 0.34) continue;                        // dưới mực cát ướt: bỏ
    // cây không đứng trong bóng nhau: giữ khoảng cách tương đối
    if (palms.concat(bushes).some(([px2, pz2]) => Math.hypot(px2 - lx, pz2 - lz) < r*0.16)) continue;
    if (palms.length < wantPalm){
      palms.push([lx, lz, y, r*(0.11 + Math.random()*0.06)]);
    } else {
      bushes.push([lx, lz, y, r*(0.04 + Math.random()*0.035)]);
    }
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s3 = new THREE.Vector3();
  const rot = new THREE.Quaternion(), tilt = new THREE.Quaternion();
  if (palms.length){
    const trunkG = palmTrunkGeo();
    const trunks = new THREE.InstancedMesh(trunkG, new THREE.MeshLambertMaterial({color: 0x7A5533, flatShading: true}), palms.length);
    // tàu dừa: 7 tàu/cây, mỗi tàu là dải cong vươn lên rồi rủ xuống (không phải tấm phẳng toả tròn)
    const frondG = palmFrondGeo();
    const fronds = new THREE.InstancedMesh(frondG, new THREE.MeshLambertMaterial({color: 0x2E7A40, flatShading: true, side: THREE.DoubleSide}), palms.length * 7);
    // buồng dừa: cụm nhỏ dưới ngọn
    const nutG = new THREE.IcosahedronGeometry(0.055, 0);
    const nuts = new THREE.InstancedMesh(nutG, new THREE.MeshLambertMaterial({color: 0x6B5A2A, flatShading: true}), palms.length * 3);
    let fi = 0, ni = 0;
    palms.forEach(([x, z, y, h], i) => {
      const yaw = Math.random()*6.283;                      // hướng thân cong
      v.set(x, y, z); s3.set(1, h, 1);
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
      m4.compose(v, q, s3); trunks.setMatrixAt(i, m4);
      // ngọn bị thân cong đẩy lệch: geo lệch +0.34 theo x cục bộ, xoay theo yaw
      const bend = 0.16;
      const topX = x + bend*Math.cos(yaw), topZ = z - bend*Math.sin(yaw);
      const fs = Math.max(0.55, h*1.25);                    // tàu dài theo thân
      for (let k = 0; k < 7; k++){
        const a = (k/7)*6.283 + Math.random()*0.35;
        tilt.setFromAxisAngle(new THREE.Vector3(0, 1, 0), a);
        rot.copy(tilt).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), 0.12 + Math.random()*0.16));
        v.set(topX, y + h*0.97, topZ); s3.set(fs, fs, fs);
        m4.compose(v, rot, s3); fronds.setMatrixAt(fi++, m4);
      }
      for (let k = 0; k < 3; k++){
        const a = (k/3)*6.283 + 0.4;
        v.set(topX + Math.cos(a)*0.06, y + h*0.92, topZ + Math.sin(a)*0.06);
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random()*6.283);
        s3.set(1, 1, 1); m4.compose(v, q, s3); nuts.setMatrixAt(ni++, m4);
      }
    });
    trunks.castShadow = fronds.castShadow = true;
    g.add(trunks); g.add(fronds); g.add(nuts);
  }
  if (bushes.length){
    const bushG = new THREE.IcosahedronGeometry(1, 1);
    const bushesMesh = new THREE.InstancedMesh(bushG,
      new THREE.MeshLambertMaterial({color: 0x2C6638, flatShading: true}), bushes.length);
    bushes.forEach(([x, z, y, s], i) => {
      v.set(x, y + s*0.45, z); s3.set(s*1.4, s*0.75, s*1.25);
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random()*6.283);
      m4.compose(v, q, s3); bushesMesh.setMatrixAt(i, m4);
    });
    bushesMesh.castShadow = true;
    g.add(bushesMesh);
  }
}
// Nền biển dùng chung. Mặt nước là shader: sóng chạy (đỉnh + pháp tuyến tính trong vertex shader),
// nông/sâu theo khoảng cách tới bờ (bản đồ bờ nướng vào canvas), phản chiếu trời theo fresnel,
// bọt trắng men mép đảo. Không thêm hình: vẫn 1 tấm 96×96 như bản cũ.
const SEA_VERT = `
  uniform float uTime;
  varying vec3 vW; varying vec3 vN; varying float vFogDepth; varying float vH;
  #define WAVE(dx,dz,k,a,s) { vec2 d = normalize(vec2(dx,dz)); float ph = dot(p,d)*k + uTime*s; \
                               h += a*sin(ph); g += a*k*cos(ph)*d; }
  void main(){
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vec2 p = wp.xz;
    float h = 0.0; vec2 g = vec2(0.0);
    WAVE( 1.0,  0.35, 0.62, 0.045, 1.15)
    WAVE(-0.4,  1.00, 0.83, 0.032, 0.92)
    WAVE( 0.8, -0.90, 1.37, 0.018, 1.55)
    WAVE( 0.2,  1.00, 2.10, 0.009, 1.90)
    WAVE(-1.0,  0.10, 3.10, 0.005, 2.40)
    wp.y += h;
    vW = wp.xyz;
    vH = h;
    vN = normalize(vec3(-g.x, 1.0, -g.y));
    vec4 mv = viewMatrix * wp;
    vFogDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }`;
const SEA_FRAG = `
  uniform sampler2D uBathy;
  uniform vec3 uSea; uniform float uExt;
  uniform vec3 uDeep, uMid, uShal, uSky, uSun, uFogColor;
  uniform vec2 uFog;
  uniform float uTime;
  varying vec3 vW; varying vec3 vN; varying float vFogDepth; varying float vH;
  // gợn nhỏ chạy trên mặt: nhiễu sin nhiều hướng, đạo hàm cho pháp tuyến (không thêm đỉnh)
  vec2 ripple(vec2 p, float t){
    return vec2(
      sin(p.x*2.3 + t*1.5) + 0.7*sin(p.y*3.1 - t*1.9) + 0.5*sin((p.x+p.y)*4.7 + t*2.6),
      cos(p.y*2.1 + t*1.2) + 0.7*cos(p.x*2.9 + t*1.7) + 0.5*cos((p.x-p.y)*5.1 - t*2.2)
    );
  }
  void main(){
    vec3 N = normalize(vN);
    vec3 V = normalize(cameraPosition - vW);
    vec2 uv = (vW.xz - uSea.xz) / (2.0*uExt) + 0.5;
    float s = texture2D(uBathy, uv).r;                 // 1 = sát bờ, 0 = ngoài khơi
    // đáy: xanh thẫm ngoài khơi → ngọc ở thềm nông; nông chỉ sát bờ nên s phải cao mới sáng
    float shal = smoothstep(0.34, 0.88, s) * 0.85;
    vec3 col = mix(uMid, uShal, shal);
    col = mix(col, uDeep, smoothstep(6.0, 34.0, length(vW.xz - uSea.xz)) * 0.82);
    // đỉnh sóng bắt nắng: sáng hơn ở đỉnh, tối hơn ở đáy sóng → thấy được chiều cao thật
    col *= 1.0 + vH * 4.2;
    // gợn: 2 lớp lệch tần số; tắt dần theo khoảng cách để xa không bị nhiễu moiré
    float dCam = length(cameraPosition - vW);
    float det = 1.0 - smoothstep(26.0, 70.0, dCam);
    vec2 r = (ripple(vW.xz, uTime) * 0.055 + ripple(vW.xz*2.7 + 11.0, uTime*1.35) * 0.024) * (0.45 + 0.55*det);
    col *= 1.0 + (r.x + r.y) * 0.018 * det;    // vệt gợn sáng/tối, phá mặt phẳng
    N = normalize(N + vec3(r.x, 0.0, r.y));
    // fresnel: nhìn xiên → thấy trời, nhìn thẳng → thấy nước
    float fr = pow(1.0 - max(dot(N, V), 0.0), 4.0);
    col = mix(col, uSky*0.75, 0.05 + fr*0.45);
    // loé mặt trời
    vec3 H = normalize(normalize(uSun) + V);
    col += vec3(1.0, 0.95, 0.85) * pow(max(dot(N, H), 0.0), 120.0) * 0.55;
    // bọt: dải sát bờ, mép gợn lăn như sóng vỗ
    float lap = 0.5 + 0.5*sin(vW.x*2.2 + vW.z*1.7 + uTime*2.3);
    float lap2 = 0.5 + 0.5*sin(vW.x*4.6 - vW.z*3.9 - uTime*1.6 + 2.0);
    float band = smoothstep(0.86, 0.94, s) * (1.0 - smoothstep(0.96, 1.0, s));
    col = mix(col, vec3(0.97, 1.0, 1.0), clamp(band * (0.30 + 0.42*lap + 0.16*lap2), 0.0, 0.72));
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    // fog SAU colorspace, đúng thứ tự built-in (fog màu sRGB)
    gl_FragColor.rgb = mix(gl_FragColor.rgb, uFogColor, smoothstep(uFog.x, uFog.y, vFogDepth));
  }`;
function buildArchipelagoSea(){
  const SIDE = R_REG*3.4;
  const geo = new THREE.PlaneGeometry(SIDE, SIDE, 96, 96).rotateX(-Math.PI/2);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: {value: 0}, uBathy: {value: null},
      uSea: {value: new THREE.Vector3(0, 0, 0)}, uExt: {value: R_REG*1.72},
      uDeep: {value: new THREE.Color(0x073552)},
      uMid:  {value: new THREE.Color(0x0F5C79)},
      uShal: {value: new THREE.Color(0x3FAEAF)},
      uSky:  {value: new THREE.Color(0x6E98C4)},
      uSun:  {value: new THREE.Vector3(52, 56, 44).normalize()},
      // fog khớp scene.fog (0x332c5c, 82→220). Trộn SAU colorspace → dùng thẳng mã sRGB.
      uFogColor: {value: new THREE.Vector3(0x33/255, 0x2c/255, 0x5c/255)},
      uFog: {value: new THREE.Vector2(82, 220)},
    },
    vertexShader: SEA_VERT, fragmentShader: SEA_FRAG,
  });
  const sea = new THREE.Mesh(geo, mat);
  sea.position.y = SEA_Y;
  sea.receiveShadow = false;
  sea.frustumCulled = false;                            // đỉnh dời trong shader, bbox gốc không còn đúng
  scene.add(sea);
  SEA_WAVE.mat = mat;
  ISLES.length = 0;
  ANIM.push({o: sea, kind: 'sea', phase: 0});          // chỉ cập nhật uTime
  // đảo vệ tinh xa: vài khối thấp mờ trong sương, không có địa danh
  const farMat = new THREE.MeshLambertMaterial({color: 0x6A8578, flatShading: true, transparent: true, opacity: .82});
  for (let i = 0; i < 14; i++){
    const a = (i/14)*6.283 + Math.random()*0.2, rr = R_REG*1.15 + Math.random()*R_REG*0.8;
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1 + Math.random()*1.8, 1), farMat);
    m.position.set(Math.cos(a)*rr, SEA_Y - 0.4 + Math.random()*0.5, Math.sin(a)*rr);
    m.scale.set(1.5, 0.45 + Math.random()*0.3, 1.2); m.rotation.y = Math.random()*6.283;
    scene.add(m);
  }
}
// Bản đồ bờ: mỗi đảo một vòng gradient vào canvas → shader đọc ra độ nông. 1 texture, 0 hình.
function buildSeaBathy(){
  const mat = SEA_WAVE.mat; if (!IS_ARCH() || !mat) return;
  const N = 512, EXT = R_REG*1.72;
  const cv = document.createElement('canvas'); cv.width = cv.height = N;
  const c = cv.getContext('2d');
  c.fillStyle = '#000'; c.fillRect(0, 0, N, N);
  c.globalCompositeOperation = 'lighter';     // đảo gần nhau không cắt vòng cung cứng lên nhau
  const px = v => (0.5 + v/(2*EXT))*N;
  for (const I of ISLES){
    const cx = px(I.x), cy = px(I.z);
    // Dùng ĐÚNG đường bờ (shoreR) chứ không phải đường tròn: bọt bám mép lởm chởm của đảo.
    const shore = [];
    for (let i = 0; i < 40; i++){
      const a = (i/40)*6.283;
      shore.push([a, shoreR(a, I.r, I.seed)]);
    }
    // Nhiều lớp mở rộng, mỗi lớp alpha nhỏ → dải nông mượt, sát bờ, không thành đĩa trắng
    for (const [k, al] of [[1.00, 0.42], [1.05, 0.26], [1.11, 0.15], [1.18, 0.09], [1.26, 0.05], [1.35, 0.03]]){
      c.beginPath();
      shore.forEach(([a, R], i) => {
        const x = cx + Math.cos(a)*R*k/(2*EXT)*N, y = cy + Math.sin(a)*R*k/(2*EXT)*N;
        i ? c.lineTo(x, y) : c.moveTo(x, y);
      });
      c.closePath();
      c.fillStyle = `rgba(255,255,255,${al})`;
      c.fill();
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.flipY = false;                       // canvas y = world z; mặc định flipY làm bản đồ lật ngược
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  mat.uniforms.uBathy.value = tex;
}

// Cảnh nền theo cờ `scenery` của vùng trong js/vung-data.js. Không có cờ thì không dựng gì thêm.
function buildScenery(){
  const kind = REGION_DATA && REGION_DATA.scenery;
  if (kind === 'cao-nguyen-da') buildSceneryStone();
  else if (kind === 'dat-viet') buildSceneryViet();
  else if (kind === 'dat-thep') buildSceneryThep();
  else if (kind === 'mat-bien') buildSceneryBien();
  else if (kind === 'non-nuoc') buildSceneryNonNuoc();
  else if (kind === 'the-gioi') buildSceneryTheGioi();
  if (kind === 'the-gioi'){
    // Vùng 6: mỗi địa danh có chân trời riêng (dải nền xa + mây núi) thay vì một dải đồi xanh.
    buildHorizonPerLandmark();
    addSkyClouds();
    addMoon();
  }
}

// Dải nền xa: vành núi/cồi 2 lớp NGOÀI rìa vùng (bán kính 30-40) nên không bao giờ
// chắn địa danh. Màu lớp lấy theo địa danh gần nhất → mỗi cảnh có tông chân trời riêng.
function buildHorizonPerLandmark(){
  const TINT = {
    v6wall: 0x44604A, v6colosseum: 0x9A8258, v6machu: 0x51625A,
    v6giza: 0xDCC48E, v6eiffel: 0x74906F,
  };
  const nearestTint = (x, z)=>{
    let best = null, bd = 1e9;
    LANDMARKS.forEach(L=>{ const d = Math.hypot(x-L.x, z-L.z); if (d < bd){ bd = d; best = L.id; } });
    return TINT[best] || 0x6E8A7A;
  };
  const groups = {};
  const push = (key, it)=> (groups[key] = groups[key] || []).push(it);
  for (let i=0;i<64;i++){
    const a = (i/64)*6.283 + (i%7)*0.03;
    // lớp gần: r 27-33, cao vừa; lớp xa: r 36-44, cao hơn, mờ hơn
    for (const [ring, hMul, rMin, rMax] of [[0, 1.0, 27, 33], [1, 1.55, 36, 44]]){
      const rr = rMin + ((i*0.37) % 1)*(rMax - rMin);
      const x = Math.cos(a)*rr, z = Math.sin(a)*rr*0.92 + 1;
      if (farFromPads(x, z, 1.0) === false && ring === 0) continue;
      const h = (ring ? 5.5 : 3.0)*(0.6 + ((i*0.61) % 1)*0.9);
      const tint = nearestTint(x, z);
      const col = new THREE.Color(tint).lerp(new THREE.Color(0x5A5878), ring ? 0.42 : 0.10).getHex();
      push(col, {x, y:TOP_Y - 2.6 + h*0.22, z, sx:2.6 + ((i*0.29)%1)*2.4,
        sy:h*0.5, sz:2.2 + ((i*0.43)%1)*1.6, ry:i*0.8});
    }
  }
  const geo = new THREE.ConeGeometry(1, 2, 6);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(),
        sc = new THREE.Vector3(), eu = new THREE.Euler();
  Object.entries(groups).forEach(([hex, list])=>{
    const im = new THREE.InstancedMesh(geo,
      new THREE.MeshLambertMaterial({color:Number(hex), flatShading:true}), list.length);
    list.forEach((it, i)=>{
      v.set(it.x, it.y, it.z); eu.set(0, it.ry, 0); q.setFromEuler(eu);
      sc.set(it.sx, it.sy, it.sz); m4.compose(v, q, sc); im.setMatrixAt(i, m4);
    });
    im.frustumCulled = false; scene.add(im);
  });
}

// Mây low-poly (khối cầu dẹt gộp cụm), rải vành ngoài, khác bầu trời phẳng.
function addSkyClouds(){
  const cloudM = new THREE.MeshLambertMaterial({color:0xE4E7F0, flatShading:true,
    transparent:true, opacity:0.72, depthWrite:false});
  const items = [];
  for (let i=0;i<9;i++){
    const a = (i/9)*6.283 + Math.random()*0.3;
    const r = 30 + Math.random()*10;
    // cao hẳn trên tầm camera (12-14): để thấp là mây nằm giữa máy và mặt đất,
    // đọc thành đám bông trắng nổi trên cát.
    const cx = Math.cos(a)*r, cz = Math.sin(a)*r*0.9, cy = TOP_Y + 13 + Math.random()*4.5;
    const n = 3 + (i%3);
    for (let k=0;k<n;k++){
      items.push({x:cx + (k-n/2)*1.3, y:cy + Math.random()*0.4, z:cz + (Math.random()-0.5)*1.0,
        sx:1.2 + Math.random()*0.9, sy:0.45 + Math.random()*0.2, sz:1.0 + Math.random()*0.7});
    }
  }
  const im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), cloudM, items.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  items.forEach((it, i)=>{ v.set(it.x, it.y, it.z); sc.set(it.sx, it.sy, it.sz); m4.compose(v, q, sc); im.setMatrixAt(i, m4); });
  im.renderOrder = -2; im.frustumCulled = false; scene.add(im);
}

// Trăng trên rìa vùng: trời đã tối mà không có nguồn sáng nào trên cao thì bầu trời vẫn
// đọc là "tấm nền phẳng". Quầng = cầu lớn hơn, không ghi depth để không cắt mất lõi sáng.
// Dùng cầu chứ không dùng đĩa: đĩa phải hướng về camera, xoay vòng là thấy mỏng như tờ giấy.
function addMoon(){
  const mk = (r, color, opacity)=>{
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14),
      new THREE.MeshBasicMaterial({color, transparent:opacity < 1, opacity,
        depthWrite:opacity >= 1, fog:false}));
    m.position.set(26, TOP_Y + 12, -58);
    m.renderOrder = opacity < 1 ? -1 : 0;
    scene.add(m);
  };
  mk(4.4, 0x8B84B0, 0.14);
  mk(2.8, 0xB4ADCC, 0.20);
  mk(1.8, 0xF2EEDA, 1);
}

// Vùng 6: vành đồi thấp nhiều màu (mỗi châu lục một tông đất/cây) + rừng thưa + sương xa.
function buildSceneryTheGioi(){
  const hillPals = [
    [0x7E8F6E, 0x5E7058], [0x9A8A66, 0x7A6E50], [0x6E8A78, 0x4E6A58], [0x8F7E6A, 0x6E5E4A],
  ];
  for (let i=0;i<26;i++){
    const a = (i/26)*6.283 + Math.random()*0.15;
    const rr = 20 + Math.random()*7;
    const x = Math.cos(a)*rr, z = Math.sin(a)*rr*0.95 + 1;
    if (!farFromPads(x, z, 1.22)) continue;
    const pal = hillPals[i % hillPals.length];
    const h = 1.6 + Math.random()*2.4, R = 2.2 + Math.random()*2.6;
    const m = makeMound(R, h, pal[1], pal[0], TH.grass, i*3.3, 18, 6);
    m.position.set(x, terrainH(x, z) - 0.3, z);
    m.scale.set(1, 1, 0.9);
    scene.add(m);
  }
  // rừng thưa: hai kiểu tán (tròn + nón) xen kẽ, gom cụm
  const broad = new THREE.MeshLambertMaterial({color:0x4C7A48, flatShading:true});
  const cone = new THREE.MeshLambertMaterial({color:0x355C40, flatShading:true});
  const trunkM = new THREE.MeshLambertMaterial({color:0x584026});
  const trunks = [], crowns = [], cones = [];
  for (let tries=0; tries<300 && trunks.length<48; tries++){
    const a = Math.random()*6.283, rr = 3.6 + Math.random()*12;
    const x = Math.cos(a)*rr, z = Math.sin(a)*rr*0.94 + 1;
    // đệm rộng hơn vùng 5: mỗi cảnh có đĩa nền riêng rộng 5–7.4 → cây chung không được mọc vào
    if (!farFromPads(x, z, 1.75)) continue;
    const y = terrainH(x, z), h = 0.5 + Math.random()*0.6;
    trunks.push({x, y:y + h/2, z, sy:h/0.5});
    if (Math.random() < 0.68)
      crowns.push({x, y:y + h + 0.16, z, sx:0.7 + Math.random()*0.5, sy:0.8, sz:0.7 + Math.random()*0.5});
    else
      cones.push({x, y:y + h + 0.24, z, sy:0.8 + Math.random()*0.7});
  }
  instScatter(scene, new THREE.CylinderGeometry(0.035, 0.05, 0.5, 5), trunkM, trunks);
  instScatter(scene, new THREE.IcosahedronGeometry(0.24, 1), broad, crowns);
  instScatter(scene, new THREE.ConeGeometry(0.22, 0.62, 6), cone, cones);
  // sương vành ngoài
  addMist([[-10, -20, 18], [12, -20, 16], [-19, 6, 14], [19, 7, 14], [0, 22, 20]], 0xE8EEF6, .18);
}

// Điểm (x,z) có cách xa mọi địa danh ít nhất m lần bán kính sân không.
function farFromPads(x, z, m=1){
  for (const L of LANDMARKS) if (Math.hypot(x-L.x, z-L.z) < L.pad*m) return false;
  return true;
}

// Dải nước uốn theo đường cong, ôm sát địa hình — dùng chung cho sông các vùng.
function makeRiver(cps, half, mat, lift=0.22, N=96){
  const curve = new THREE.CatmullRomCurve3(cps.map(([x,z])=>new THREE.Vector3(x, 0, z)));
  const vp = [], vi = [];
  for (let i=0;i<=N;i++){
    const t = i/N, pt = curve.getPoint(t), tg = curve.getTangent(t);
    const nx = -tg.z, nz = tg.x, L = Math.hypot(nx,nz) || 1;
    for (const sgn of [-1, 1]){
      const x = pt.x + (nx/L)*half*sgn, z = pt.z + (nz/L)*half*sgn;
      // nâng mặt nước theo đỉnh cao nhất quanh mép để không bị địa hình che khuất
      let y = terrainH(x, z) + lift;
      y = Math.max(y, terrainH(pt.x, pt.z) + lift);
      vp.push(x, y, z);
    }
    if (i < N){ const a = i*2; vi.push(a, a+1, a+2, a+1, a+3, a+2); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vp, 3));
  geo.setIndex(vi); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat);
  m.receiveShadow = true;
  scene.add(m);
  return curve;
}

// Cảnh quan nền riêng của vùng 2 (cao nguyên đá Hà Giang): núi đá tai mèo rải quanh,
// hẻm vực + sông Nho Quế xanh ngọc, ruộng bậc thang, mây phủ thấp.
function buildSceneryStone(){
  // 1) vành núi đá tai mèo quanh rìa — cảnh đặc trưng cao nguyên đá, thưa ở giữa để địa danh tách rời
  const pal = { rock:0x9AA3A0, dark:0x4E5654, moss:0x5C7A4A, mossAmt:0.35 };
  for (let i=0;i<44;i++){
    const a = (i/44)*6.283 + Math.random()*0.10;
    const rr = 15.5 + Math.random()*8.5;
    const x = Math.cos(a)*rr, z = Math.sin(a)*rr*0.95 + 1;
    if (!farFromPads(x, z, 1.28)) continue;
    const p = makeKarstPeak(0.7 + Math.random()*1.3, 1.2 + Math.random()*3.6, i*3.7, pal);
    p.position.set(x, terrainH(x, z) - 0.2, z);
    p.rotation.y = Math.random()*6.283; p.scale.set(1, 1, 0.9);
    scene.add(p);
  }
  // 2) ruộng bậc thang: các vòng bậc thấp xếp lớp ở hai bên sườn
  const terraceMats = [0xC9BE72, 0xB2A961, 0x9C9A58].map(c=>new THREE.MeshLambertMaterial({color:c}));
  [[-7.5, 6.5], [7.5, 6.5], [-16.5, -2], [16.5, -2]].forEach(([cx, cz], ti)=>{
    for (let i=0;i<4;i++){
      const r = 3.0 - i*0.55, y = terrainH(cx, cz) + i*0.32;
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(r, r*1.02, 0.34, 18, 1, true), terraceMats[(i+ti)%3]);
      ring.position.set(cx, y, cz);
      ring.scale.set(1, 1, 0.75);
      ring.receiveShadow = true;
      scene.add(ring);
    }
  });
  // 3) hẻm vực Tu Sản + sông Nho Quế: dải nước xanh ngọc uốn qua phía sau bản đồ,
  //    hai bên là vách đá dựng đứng.
  const jade = new THREE.MeshPhongMaterial({color:0x2FD7BE, shininess:160, specular:0xD8FFF6,
    transparent:true, opacity:.92, side:THREE.DoubleSide, polygonOffset:true, polygonOffsetFactor:-2});
  const wallMat = new THREE.MeshLambertMaterial({color:0x5A625F, flatShading:true});
  const curve = makeRiver([[-19,-11],[-13,-15],[-3,-16.5],[7,-15.5],[15,-12],[19,-7]], 1.85, jade);
  // vách hẻm phía trong: các tảng đá dựng đứng men theo bờ
  for (let i=0;i<20;i++){
    const t = i/19, pt = curve.getPoint(t), tan = curve.getTangent(t);
    const side = i % 2 ? 1 : -1;
    const nx = pt.x + tan.z * 2.9 * side, nz = pt.z - tan.x * 2.9 * side;
    const b = new THREE.Mesh(new THREE.ConeGeometry(0.9 + Math.random()*0.8, 2.6 + Math.random()*3.2, 5), wallMat);
    b.position.set(nx, terrainH(nx, nz) + 1.1, nz);
    b.rotation.y = Math.random()*6.283; b.scale.set(1, 1, 0.8);
    scene.add(b);
  }
  // 3b) đá tai mèo rải giữa các địa danh: mảnh đá nhọn xám, cạnh sắc — nét riêng của cao nguyên đá
  const shardMat = new THREE.MeshLambertMaterial({color:0x8D9491, flatShading:true});
  let put = 0;
  for (let tries=0; tries<220 && put<40; tries++){
    const a = Math.random()*6.283, rr = 3.5 + Math.random()*13;
    const x = Math.cos(a)*rr, z = Math.sin(a)*rr*0.92 + 1;
    if (!farFromPads(x, z, 1.05)) continue;
    const h = 0.5 + Math.random()*1.5;
    const r = new THREE.Mesh(new THREE.ConeGeometry(0.22 + Math.random()*0.5, h, 4), shardMat);
    r.position.set(x, terrainH(x, z) + h/2 - 0.12, z);
    r.rotation.set((Math.random()-0.5)*0.35, Math.random()*3, (Math.random()-0.5)*0.35);
    r.castShadow = true; r.receiveShadow = true;
    scene.add(r); put++;
  }
  // 4) mây phủ: vài tấm mờ trôi chậm trên mặt đất (chỉ có ở vùng cao nguyên đá)
  addMist([[-7, -17, 20], [9, -18, 17], [1, 20, 24], [-19, 6, 15], [19, 4, 15]], 0xE8F0FF, .32);
}

// Cảnh quan nền riêng của vùng 3 (đất thép, lịch sử kháng chiến): đồi trọc đất đỏ,
// luỹ tre quanh làng, thửa ruộng khô, sương chiến khu phủ thấp.
function buildSceneryThep(){
  // 1) đồi trọc thấp, đất đỏ lẫn đá ong — dáng tròn bè, không nhọn như karst
  const hillMat = new THREE.MeshLambertMaterial({color:0x8A6A46, flatShading:true});
  const hillMat2 = new THREE.MeshLambertMaterial({color:0x9C8158, flatShading:true});
  for (let i=0;i<22;i++){
    const a = (i/22)*6.283 + Math.random()*0.2;
    const rr = 15 + Math.random()*9;
    const x = Math.cos(a)*rr, z = Math.sin(a)*rr*0.95 + 1;
    if (!farFromPads(x, z, 1.2)) continue;
    const h = new THREE.Mesh(new THREE.IcosahedronGeometry(1.6 + Math.random()*1.8, 1), i%2 ? hillMat : hillMat2);
    h.position.set(x, terrainH(x, z) + 0.3, z);
    h.scale.set(1.3, 0.5 + Math.random()*0.35, 1.1);
    h.rotation.y = Math.random()*6.283;
    h.castShadow = true; h.receiveShadow = true;
    scene.add(h);
  }
  // 2) luỹ tre: cụm thân tre thẳng, đốt vàng — nét làng quê vùng chiến sự
  const bambooStalk = new THREE.MeshLambertMaterial({color:0x9AA85C});
  const bambooLeaf = new THREE.MeshLambertMaterial({color:0x4C7A3A, flatShading:true});
  [[-13,-6],[12,-9],[-15,8],[14,6]].forEach(([cx, cz])=>{
    for (let i=0;i<9;i++){
      const a = Math.random()*6.283, rr = Math.random()*1.5;
      const x = cx + Math.cos(a)*rr, z = cz + Math.sin(a)*rr;
      const h = 2.2 + Math.random()*1.6;
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, h, 5), bambooStalk);
      st.position.set(x, terrainH(x, z) + h/2, z);
      st.rotation.z = (Math.random()-0.5)*0.12;
      st.castShadow = true; scene.add(st);
      const crown = new THREE.Mesh(new THREE.ConeGeometry(0.55 + Math.random()*0.3, 0.9, 5), bambooLeaf);
      crown.position.set(x, terrainH(x, z) + h + 0.3, z);
      crown.castShadow = true; scene.add(crown);
    }
  });
  // 3) thửa ruộng khô xếp bậc: các mảng phẳng vàng rơm trên sườn
  const fieldMats = [0xC7B472, 0xB0A05F, 0xA1915A].map(c=>new THREE.MeshLambertMaterial({color:c}));
  [[-8.5, 7.5], [8.5, 7.5], [-17, -3], [17, -1]].forEach(([cx, cz], fi)=>{
    for (let i=0;i<3;i++){
      const f = new THREE.Mesh(new THREE.PlaneGeometry(3.4 - i*0.4, 2.2 - i*0.3), fieldMats[(i+fi)%3]);
      f.rotation.x = -Math.PI/2;
      f.position.set(cx + i*0.3, terrainH(cx, cz) + 0.04 + i*0.02, cz - i*0.5);
      f.receiveShadow = true; scene.add(f);
    }
  });
  // 4) cọc rào / cột mốc đường mòn rải rác (đường hành quân)
  const postMat = new THREE.MeshLambertMaterial({color:0xA8967A});
  let put = 0;
  for (let tries=0; tries<200 && put<26; tries++){
    const a = Math.random()*6.283, rr = 4 + Math.random()*12;
    const x = Math.cos(a)*rr, z = Math.sin(a)*rr*0.9 + 1;
    if (!farFromPads(x, z, 1.05)) continue;
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.9 + Math.random()*0.4, 4), postMat);
    const hh = p.geometry.parameters.height;
    p.position.set(x, terrainH(x, z) + hh/2, z);
    p.rotation.z = (Math.random()-0.5)*0.2;
    p.castShadow = true; scene.add(p); put++;
  }
  // 5) sương chiến khu phủ thấp hai đầu bản đồ
  addMist([[-12, -18, 20], [11, -18, 17], [-20, 6, 16], [20, 4, 15], [0, 22, 22]], 0xF2EEE0, .26);
}

// Mây/sương mờ: texture gradient tròn (tấm phẳng trơn nhìn ra hình chữ nhật, không ra sương).
let MIST_TEX = null;
function addMist(spots, tint, op){
  if (!MIST_TEX){
    const cv = document.createElement('canvas'); cv.width = cv.height = 128;
    const cx = cv.getContext('2d');
    const rg = cx.createRadialGradient(64,64,4,64,64,64);
    rg.addColorStop(0,'rgba(255,255,255,.85)'); rg.addColorStop(.55,'rgba(255,255,255,.35)');
    rg.addColorStop(1,'rgba(255,255,255,0)');
    cx.fillStyle = rg; cx.fillRect(0,0,128,128);
    MIST_TEX = new THREE.CanvasTexture(cv); MIST_TEX.colorSpace = THREE.SRGBColorSpace;
  }
  spots.forEach(([mx, mz, w], i)=>{
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w*0.62),
      new THREE.MeshBasicMaterial({map:MIST_TEX, color:tint, transparent:true,
        opacity:op, depthWrite:false, side:THREE.DoubleSide}));
    m.rotation.x = -Math.PI/2 + 0.06;
    m.position.set(mx, terrainH(mx, mz) + 1.2 + (i%2)*0.6, mz);
    scene.add(m);
    ANIM.push({o: m, kind:'pulse', phase: i*1.7});
  });
}

// Cảnh quan nền riêng của vùng 1 (đất Việt): núi đá vôi phủ rừng xanh, rừng nhiệt đới
// chen giữa các địa danh, sông uốn qua đồng lúa, doi cát trắng phía đông nam, sương núi.
function buildSceneryViet(){
  // 1) vành núi đá vôi phủ rừng: xanh sẫm, thon cao như núi karst (không thấp tròn như đá tai mèo vùng 2)
  const pal = { rock:0x6C8168, dark:0x1E3A26, moss:0x3C7A46, mossAmt:2.2 };
  for (let i=0;i<38;i++){
    const a = (i/38)*6.283 + Math.random()*0.12;
    const rr = 17 + Math.random()*7;
    const x = Math.cos(a)*rr, z = Math.sin(a)*rr*0.95 + 1;
    if (!farFromPads(x, z, 1.22)) continue;
    const p = makeKarstPeak(0.9 + Math.random()*0.9, 3.2 + Math.random()*3.6, i*4.3, pal);
    p.position.set(x, terrainH(x, z) - 0.25, z);
    p.rotation.y = Math.random()*6.283; p.scale.set(1, 1, 0.95);
    p.castShadow = true;
    scene.add(p);
  }
  // 2) rừng nhiệt đới: thân mảnh + tán lá tròn, rải khắp khoảng trống giữa các địa danh
  const canopyGeo = new THREE.IcosahedronGeometry(1, 1);
  const leafMats = [0x2F7A44, 0x3E8F4E, 0x256438].map(c=>new THREE.MeshLambertMaterial({color:c, flatShading:true}));
  const trunkMat = new THREE.MeshLambertMaterial({color:0x5B432A});
  let put = 0;
  for (let tries=0; tries<420 && put<60; tries++){
    const a = Math.random()*6.283, rr = 3.2 + Math.random()*13.5;
    const x = Math.cos(a)*rr, z = Math.sin(a)*rr*0.94 + 1;
    if (!farFromPads(x, z, 1.02)) continue;
    const h = 1.1 + Math.random()*1.3, s = 0.55 + Math.random()*0.55;
    const y = terrainH(x, z);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.10, h, 5), trunkMat);
    trunk.position.set(x, y + h/2, z); scene.add(trunk);
    const c = new THREE.Mesh(canopyGeo, leafMats[put%3]);
    c.position.set(x, y + h + s*0.35, z);
    c.scale.set(s*1.15, s*0.85, s*1.15);
    c.rotation.y = Math.random()*6.283;
    c.castShadow = true; scene.add(c);
    put++;
  }
  // 3) sông uốn giữa hai dãy địa danh, nước xanh lam (khác màu ngọc của sông Nho Quế)
  const riverMat = new THREE.MeshPhongMaterial({color:0x2C93AE, shininess:150, specular:0xC6F2FF,
    transparent:true, opacity:.9, side:THREE.DoubleSide, polygonOffset:true, polygonOffsetFactor:-2});
  const curve = makeRiver([[-1.6,-20],[2.4,-12],[-1.8,-4],[2.2,4],[-1.8,12],[1.6,20]], 1.45, riverMat);
  // 4) đồng lúa ven sông: thửa ruộng phẳng xanh men theo bờ, xếp thành cụm thay vì rắc vuông vắn
  const paddyMats = [0x63A84C, 0x7FBE55, 0x4E8C3E].map(c=>new THREE.MeshLambertMaterial({color:c}));
  for (let i=0;i<18;i++){
    const t = (i+0.5)/18, pt = curve.getPoint(t), tan = curve.getTangent(t);
    const side = i % 2 ? 1 : -1;
    const nx = -tan.z*side, nz = tan.x*side, L = Math.hypot(nx,nz) || 1;
    const off = 3.2 + Math.random()*1.8;
    const x = pt.x + (nx/L)*off, z = pt.z + (nz/L)*off;
    if (!farFromPads(x, z, 0.92)) continue;
    const p = new THREE.Mesh(new THREE.CircleGeometry(1, 10), paddyMats[i%3]);
    p.rotation.x = -Math.PI/2;
    p.rotation.z = Math.atan2(tan.x, tan.z);
    p.scale.set(1.7 + Math.random()*0.9, 1.0 + Math.random()*0.5, 1);
    p.position.set(x, terrainH(x, z) + 0.05, z);
    p.receiveShadow = true; scene.add(p);
  }
  // 5) không thêm gò cát ở đây: Bàu Trắng đã có đồi cát riêng, thêm nữa thành chồng trứng.
  // 6) sương núi lởn vởn ở vành ngoài
  addMist([[-9, -19, 18], [11, -19, 16], [-18, 4, 14], [18, 6, 14], [0, 21, 20]], 0xEAF4FF, .24);
}

// Cảnh quan nền riêng của vùng 4 (biển đảo): mặt biển lớn ôm quanh, sóng nhấp nhô,
// đảo đá xa, thuyền nhỏ, hải âu liệng trên mặt nước.
function buildSceneryBien(){
  // Vùng 4: mặt biển do buildArchipelagoSea (shader) lo — chỉ thêm thuyền, hải âu, sương.
  if (!IS_ARCH()){
  // 1) mặt biển lớn phía ngoài vành đảo — tấm tròn xanh ngọc, hơi trong để thấy nền
  const sea = new THREE.Mesh(new THREE.CircleGeometry(R_REG*1.9, 56),
    new THREE.MeshPhongMaterial({color:0x1E6E8C, transparent:true, opacity:.86, shininess:170, specular:0xCFF6FF}));
  sea.rotation.x = -Math.PI/2; sea.position.y = TOP_Y - 2.2; scene.add(sea);
  }
  // 2) đảo đá xa ngoài rìa: dáng thấp, xanh xám, chỉ để làm hậu cảnh
  const far = new THREE.MeshLambertMaterial({color:0x536A63, flatShading:true});
  for (let i=0;i<16;i++){
    const a = (i/16)*6.283 + Math.random()*0.18;
    const rr = R_REG*1.05 + Math.random()*R_REG*0.55;
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1.4 + Math.random()*1.9, 1), far);
    m.position.set(Math.cos(a)*rr, TOP_Y - 2.1 + Math.random()*0.35, Math.sin(a)*rr);
    m.scale.set(1.4, 0.55 + Math.random()*0.3, 1.2);
    m.rotation.y = Math.random()*6.283; scene.add(m);
  }
  // 3) sóng: các vành mờ trôi vào bờ, nhấp nhô nhẹ (vùng 4 đã có sóng shader + bọt)
  if (!IS_ARCH()){
  const waveMat = new THREE.MeshBasicMaterial({color:0xD8F2FF, transparent:true, opacity:.20, depthWrite:false, side:THREE.DoubleSide});
  for (let i=0;i<7;i++){
    const ring = new THREE.Mesh(new THREE.RingGeometry(2.4 + i*2.6, 2.75 + i*2.6, 64, 1), waveMat);
    ring.rotation.x = -Math.PI/2;
    ring.position.set(0, TOP_Y - 2.05 + i*0.02, 1);
    scene.add(ring);
    ANIM.push({o: ring, kind:'pulse', phase: i*0.9});
  }
  }
  // 4) thuyền nhỏ thả ngoài khơi (dùng chung helper của địa danh)
  [[-17, 12], [15, -16], [19, 9], [-12, -19]].forEach(([x, z], i)=>{
    const b = new THREE.Group();
    boat(b, 0, 0, i%2 ? 0xE1D9C4 : 0xEDE6D2);
    b.position.set(x, TOP_Y - 2.05, z); b.rotation.y = i*1.4; b.scale.setScalar(1.5);
    scene.add(b);
  });
  // 5) hải âu: chữ V mảnh, bay vòng chậm trên mặt biển
  const gullMat = new THREE.MeshBasicMaterial({color:0xF4FAFF, side:THREE.DoubleSide});
  for (let i=0;i<7;i++){
    const gg = new THREE.Group();
    for (const sgn of [-1, 1]){
      const w = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.13), gullMat);
      w.position.set(sgn*0.24, 0, 0); w.rotation.z = sgn*0.42; gg.add(w);
    }
    const a = (i/7)*6.283, rr = 7 + Math.random()*9;
    gg.position.set(Math.cos(a)*rr, TOP_Y + 4.5 + Math.random()*2.5, Math.sin(a)*rr);
    gg.rotation.y = Math.random()*6.283;
    scene.add(gg);
    ANIM.push({o: gg, kind:'float', phase: i*1.3});   // 'float' có sẵn: nhấp nhô + xoay chậm
  }
  // 6) sương muối mỏng phủ mép biển
  addMist([[-16, -16, 22], [16, -15, 20], [-19, 8, 18], [19, 10, 18], [0, 22, 24]], 0xE8F6FF, .22);
}

// Cảnh quan nền riêng của vùng 5 (Non Nước): núi đá vôi xanh thẫm vành ngoài,
// rừng cây rải giữa, một khúc sông + ruộng lúa ở góc tây bắc, sương mỏng. Đất liền, không có biển.
function buildSceneryNonNuoc(){
  // 1) vành núi đá vôi: thấp hơn vùng 1, xanh ngọc xám — miền Trung nhiều núi đá vôi
  const pal = { rock:0x7C8F80, dark:0x22382C, moss:0x3F7E4E, mossAmt:1.9 };
  for (let i=0;i<34;i++){
    const a = (i/34)*6.283 + Math.random()*0.14;
    const rr = 19.5 + Math.random()*6.5;
    const x = Math.cos(a)*rr, z = Math.sin(a)*rr*0.95 + 1;
    if (!farFromPads(x, z, 1.24)) continue;
    const p = makeKarstPeak(0.8 + Math.random()*0.7, 2.2 + Math.random()*2.8, i*5.1, pal);
    p.position.set(x, terrainH(x, z) - 0.25, z);
    p.rotation.y = Math.random()*6.283; p.scale.set(1, 1, 0.94);
    p.castShadow = true;
    scene.add(p);
  }
  // 2) rừng thưa: tán tròn + thân mảnh, rải khoảng trống giữa các địa danh
  const canopyGeo = new THREE.IcosahedronGeometry(1, 1);
  const leafMats = [0x35764A, 0x448A52, 0x2A6340].map(c=>new THREE.MeshLambertMaterial({color:c, flatShading:true}));
  const trunkMat = new THREE.MeshLambertMaterial({color:0x584026});
  let put = 0;
  for (let tries=0; tries<360 && put<46; tries++){
    const a = Math.random()*6.283, rr = 3.4 + Math.random()*13;
    const x = Math.cos(a)*rr, z = Math.sin(a)*rr*0.94 + 1;
    if (!farFromPads(x, z, 1.04)) continue;
    const h = 1.0 + Math.random()*1.2, s = 0.5 + Math.random()*0.5;
    const y = terrainH(x, z);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.09, h, 5), trunkMat);
    trunk.position.set(x, y + h/2, z); scene.add(trunk);
    const c = new THREE.Mesh(canopyGeo, leafMats[put%3]);
    c.position.set(x, y + h + s*0.32, z);
    c.scale.set(s*1.1, s*0.82, s*1.1);
    c.rotation.y = Math.random()*6.283;
    c.castShadow = true; scene.add(c);
    put++;
  }
  // 3) khúc sông ở góc tây bắc (xa mọi sân địa danh) + ruộng lúa ven bờ
  const riverMat = new THREE.MeshPhongMaterial({color:0x3A9FA8, shininess:150, specular:0xD6F6FF,
    transparent:true, opacity:.9, side:THREE.DoubleSide, polygonOffset:true, polygonOffsetFactor:-2});
  const curve = makeRiver([[-23,-9],[-21,-4],[-22,2],[-23.5,7]], 1.15, riverMat, 0.2, 40);
  const paddyMats = [0x6FA84C, 0x86BC58, 0x5A8E40].map(c=>new THREE.MeshLambertMaterial({color:c}));
  for (let i=0;i<7;i++){
    const t = (i+0.5)/7, pt = curve.getPoint(t), tan = curve.getTangent(t);
    const nx = -tan.z, nz = tan.x, L = Math.hypot(nx,nz) || 1;
    const off = 2.2 + Math.random()*1.4;
    const x = pt.x + (nx/L)*off, z = pt.z + (nz/L)*off;
    if (!farFromPads(x, z, 0.95)) continue;
    const p = new THREE.Mesh(new THREE.CircleGeometry(1, 10), paddyMats[i%3]);
    p.rotation.x = -Math.PI/2;
    p.rotation.z = Math.atan2(tan.x, tan.z);
    p.scale.set(1.5 + Math.random()*0.8, 0.9 + Math.random()*0.4, 1);
    p.position.set(x, terrainH(x, z) + 0.05, z);
    p.receiveShadow = true; scene.add(p);
  }
  // 4) sương mỏng ở vành ngoài
  addMist([[-10, -20, 18], [12, -20, 16], [-19, 6, 14], [19, 7, 14], [0, 22, 20]], 0xE6F2EE, .22);
}

function buildLandmarks(){
  // Lớp chứa tên địa danh (DOM, không phải sprite 3D) — chèn vào .ui để nằm dưới header.
  if (!LABELS){
    LABELS = document.createElement('div');
    LABELS.className = 'v1-labels'; LABELS.setAttribute('aria-hidden','true');
    const ui = __root.querySelector('.ui') || __root;
    ui.insertBefore(LABELS, __root.querySelector('.hint'));
  }
  const makers = {sondoong:buildSonDoong, sapa:buildSapa, thanhho:buildThanhHo,
                  ghenh:buildGhenh, babie:buildBaBe, bautrang:buildBauTrang,
                  v2dongvan:buildDongVan, v2mapileng:buildMaPiLeng, v2lungcu:buildLungCu,
                  v2vuong:buildVuong, v2saphin:buildSaPhin,
                  v3cuchi:buildCuChi, v3quangtri:buildQuangTri, v3dongloc:buildDongLoc,
                  v3longbien:buildLongBien, v3pacbo:buildPacBo,
                  v4culaocham:buildCuLaoCham, v4condao:buildConDao, v4lyson:buildLySon,
                  v4phuquoc:buildPhuQuoc, v4nhathang:buildNhaTrang,
                  v5hue:buildHue, v5hoian:buildHoiAn, v5myson:buildMySon,
                  v5baidinh:buildBaiDinh, v5ponagar:buildPoNagar,
                  v6wall:buildGreatWall, v6colosseum:buildColosseum, v6machu:buildMachuPicchu,
                  v6giza:buildGiza, v6eiffel:buildEiffel};
  LANDMARKS.forEach(L=>{
    // Vùng mới thêm dữ liệu trước khi có builder: bỏ qua thay vì crash cả cảnh.
    const make = makers[L.id];
    if (!make) return;
    ISLE_OFF = {x: L.x, z: L.z};                    // buildIsle ghi toạ độ THẾ GIỚI cho bản đồ bờ
    CUR_PAD = L;                                    // chi tiết cảnh vật cần cao độ địa hình thật
    const g = make();
    g.position.set(L.x, IS_ARCH() ? 0 : L.padY, L.z);
    g.userData.locId = L.id;
    g.traverse(o=>{ if (o.isMesh){ o.userData.locId = L.id; o.castShadow = true; o.receiveShadow = true; } });
    scene.add(g);
    // Nhãn + huy hiệu là MỘT khối DOM neo theo phép chiếu 3D→2D (xem LOOP): sprite 3D ở
    // độ cao cố định chui vào header và lơ lửng trên trời. Neo vào ĐỈNH THẬT của khối địa
    // danh (bbox), không phải đỉnh núi của đảo.
    const box = new THREE.Box3().setFromObject(g);
    const el = document.createElement('div');
    el.className = 'v1-lbl';
    el.style.setProperty('--accent', L.accent);
    const nm = document.createElement('span'); nm.className = 'v1-lbl-name'; nm.textContent = L.name;
    const bg = document.createElement('span'); bg.className = 'v1-lbl-badge';
    bg.textContent = `${ST[L.id].solved}/${L.pieces}`;
    el.append(nm, bg);
    if (LABELS) LABELS.appendChild(el);
    WORLD[L.id] = {group:g, x:L.x, z:L.z, labelEl:el, badgeEl:bg, anchorY: box.max.y + 0.20, bboxTop: box.max.y};
  });
  buildSeaBathy();   // nướng bản đồ bờ sau khi biết hết đảo
  // hạt sáng bay nhẹ trên vùng (bỏ ở vùng biển ban ngày và vùng 5 đất liền ban ngày:
  // PointsMaterial không map vẽ thành ô vuông lơ lửng trên trời)
  // vùng 6 cũng bỏ: hạt sáng trôi giữa cảnh ban ngày đọc thành ô vuông lơ lửng.
  if (!IS_ARCH() && REGION.id !== 'v5' && REGION.id !== 'v6'){
  const pts = [];
  for (let i=0;i<60;i++){
    pts.push((Math.random()-0.5)*44, Math.random()*12+4, (Math.random()-0.5)*40);
  }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.Float32BufferAttribute(pts,3));
  const pmat = new THREE.PointsMaterial({color:0xFFE9B0, size:.16, transparent:true, opacity:.55,
    depthWrite:false, blending:THREE.AdditiveBlending});
  scene.add(new THREE.Points(pg, pmat));
  }
}

/* ---------- camera + tap ---------- */
let FLY = null;
function easeInOut(x){ return x<.5 ? 2*x*x : 1-Math.pow(-2*x+2,2)/2; }
function flyTo(x, z, dist){
  const to = { p: new THREE.Vector3(x + dist*0.6, 12, z + dist*0.95),
               t: new THREE.Vector3(x, 2.2, z) };
  FLY = {from:{p:camera.position.clone(), t:controls.target.clone()},
         to, t0: performance.now(), dur: 700};
}
// Đưa camera về góc nhìn tổng (trước đây gọi PROTO.view, nay là hàm nội bộ).
function camHome(){
  if (!controls) return;
  // Khung dọc (điện thoại) hẹp hơn nhiều so với khung ngang → phải lùi xa, không thì 2 địa danh mép bị cắt.
  const k = Math.min(1.28, Math.max(1, 0.60 / camera.aspect));
  camera.position.set(0, 44*k, 58*k);
  controls.target.set(0, 3.2, 1);
  controls.update();
}
function zoomBy(k){  if (!controls) return;
  const dir = camera.position.clone().sub(controls.target);
  const nd = Math.min(controls.maxDistance, Math.max(controls.minDistance, dir.length()*k));
  dir.setLength(nd);
  camera.position.copy(controls.target).add(dir);
  controls.update();
}
function onTap(e){
  if (!controls) return;
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((e.clientX-rect.left)/rect.width)*2 - 1;
  pointer.y = -((e.clientY-rect.top)/rect.height)*2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const objs = [];
  scene.traverse(o=>{ if (o.isMesh && o.userData.locId) objs.push(o); });
  const hits = raycaster.intersectObjects(objs, false);
  if (!hits.length) return;
  enterLandmark(hits[0].object.userData.locId);
}

/* ---------- harness để đo / chụp ---------- */
window.PROTO = {
  view(p,t,minD=12){ controls.minDistance = minD; camera.position.set(p[0],p[1],p[2]); controls.target.set(t[0],t[1],t[2]); controls.update(); },
  cam(){ return {pos:camera.position.toArray(), tgt:controls.target.toArray()}; },
  stats(){ const i=renderer.info; return {calls:i.render.calls, tris:i.render.triangles, frame:i.render.frame,
           geos:i.memory.geometries, texs:i.memory.textures}; },
  places(){ return LANDMARKS.map(L=>({id:L.id, name:L.name, x:L.x, z:L.z, padY:L.padY, pieces:L.pieces})); },
  focus(id, dist=12){ const L = LANDMARKS.find(x=>x.id===id); flyTo(L.x, L.z, dist); },
  play(id, answers){   // giả lập giải hết bộ đố của 1 địa danh
    const L = LANDMARKS.find(x=>x.id===id);
    ST[id].solved = L.pieces; ST[id].i = L.pieces;
    renderBar(); refreshBadges();
    return {solved: ST[id].solved};
  },
  open(id){ enterLandmark(id); },
  round(id){ startRound(LANDMARKS.find(x=>x.id===id), ST[id]); return ST[id].qs.map(q=>q.id); },
  story(id){ const L=LANDMARKS.find(x=>x.id===id); showStory(L, ST[id], false); },
  paint(id){ const L=LANDMARKS.find(x=>x.id===id); openPaint(L, false); },
  assemble(id){ const L=LANDMARKS.find(x=>x.id===id); ST[id].assembled = true; renderBar(); refreshBadges();
    return LANDMARKS.filter(x=>ST[x.id].assembled).length; },
  state(){ return JSON.parse(JSON.stringify(ST)); },
  closeAll(){ ['quest','story','paint'].forEach(k=>$(k).classList.remove('on')); },
  answerCorrect(){ const q = CUR.s.qs[CUR.s.i]; PROTO.pick(q.i); },
  isle(){   // số liệu kiểm tra hình quần đảo (dev): đỉnh/bãi so với mực nước, cỡ cây, bbox
    const out = { sea: +SEA_Y.toFixed(3), islands: [] };
    for (const L of LANDMARKS) {
      const w = WORLD[L.id]; if (!w) continue;
      const box = new THREE.Box3().setFromObject(w.group);
      out.islands.push({ id: L.id, minY: +(box.min.y - SEA_Y).toFixed(3), maxY: +(box.max.y - SEA_Y).toFixed(3),
        w: +(box.max.x - box.min.x).toFixed(2), d: +(box.max.z - box.min.z).toFixed(2) });
    }
    return out;
  },
  pick(k){ const btns = $('q-opts').querySelectorAll('.opt'); if (btns[k]) btns[k].click(); },
};
function refreshBadges(){
  // Huy hiệu giờ nằm trong khối nhãn DOM — chỉ cần cập nhật chữ, không dựng lại sprite.
  LANDMARKS.forEach(L=>{
    const w = WORLD[L.id]; if (!w || !w.badgeEl) return;
    w.badgeEl.textContent = `${ST[L.id].solved}/${L.pieces}`;
  });
}
window.PROTO_islands = () => Object.keys(WORLD);

// Gỡ sạch tài nguyên WebGL khi rời vùng này để mount vùng khác: dừng vòng vẽ, bỏ listener
// resize (nếu giữ, listener cũ gọi renderer đã dispose mỗi lần xoay máy), dispose geometry/
// material/texture, rồi mất context. Không có bước này thì mỗi lần đổi vùng rò 1 context —
// trình duyệt chỉ cho ~16 context nên sang vùng thứ 3 trở đi canvas trắng.
function dispose(){
  wantLoop = false;
  if (renderer) renderer.setAnimationLoop(null);
  removeEventListener('resize', onResize);
  if (controls) controls.dispose();
  if (scene) scene.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    const mats = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
    mats.forEach(m => {
      if (m.map) m.map.dispose();
      if (m.alphaMap) m.alphaMap.dispose();
      m.dispose();
    });
  });
  if (scene && scene.background && scene.background.dispose) scene.background.dispose();
  if (renderer) {
    renderer.dispose();
    if (renderer.forceContextLoss) renderer.forceContextLoss();
  }
  scene = null; camera = null; controls = null; renderer = null; LOOP = null;
  ANIM.length = 0;
  Object.keys(WORLD).forEach(k => { delete WORLD[k]; });
}

return { start, stop, dispose, back: ()=> onBack() };

}
