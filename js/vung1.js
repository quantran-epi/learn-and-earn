// Vùng 1 · Đất Việt Huyền Ký — bản đồ WebGL + bộ đố + tranh bí ẩn.
// Tách từ prototype /tmp/lae-proto/vung1.html. Nạp lười từ js/app.js (case 'map').
// Ghi chú tích hợp: xem /tmp/lae-proto/HANDOFF-vung1.md
// hooks: { award(kind, landmarkId, answers) -> Promise<{gained, correct, total, passed}>, back(), uid, askAI(item) }
// 'award' do app truyền vào; app gọi server để chấm + cộng điểm (server là nguồn thật).
export function mountVung1(root, hooks = {}){
  const __root = root;
  const award = typeof hooks.award === 'function' ? hooks.award : async () => ({ gained: 0 });
  const onBack = typeof hooks.back === 'function' ? hooks.back : () => {};
  const askAI = typeof hooks.askAI === 'function' ? hooks.askAI : null;
  // ---- toàn bộ prototype, $() trỏ trong root ----

/* ============================================================
   DỮ LIỆU: 6 địa danh — nằm ở js/vung1-data.js để bản 2D (máy cũ)
   dùng chung đúng một nguồn. Chỉ đọc, không sửa.
   ============================================================ */
const LANDMARKS = window.VUNG1_DATA || [];

const REGION = { name:'Đất Việt Huyền Ký', total: LANDMARKS.length };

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
  $('locbar').innerHTML = LANDMARKS.map(L=>{
    const s = ST[L.id], done = s.assembled;
    return `<button class="chip ${done?'done':''}" data-loc="${L.id}">${L.name}<b>${s.solved}/${L.pieces}</b></button>`;
  }).join('');
  $('locbar').querySelectorAll('[data-loc]').forEach(b=> b.onclick = ()=> enterLandmark(b.dataset.loc));
  const done = LANDMARKS.filter(L=>ST[L.id].assembled).length;
  $('hint').innerHTML = done < LANDMARKS.length
    ? `Giải hết bộ đố ở mỗi địa danh để mở <b>câu chuyện</b>, <b>báu vật</b> và <b>mảnh ghép</b>. Đã ghép tranh <b>${done}/${LANDMARKS.length}</b>.`
    : `🎉 Đã ghép đủ <b>6 bức tranh</b>. Vùng đất hoàn thành — phần thưởng cuối vùng đã mở.`;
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
  $('s-go').onclick = ()=>{ $('story').classList.remove('on'); s.tries = (s.tries || 0) + 1; startRound(L, s); };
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
const SPECIAL = ['Bộ xếp hình Lego (550đ)','Tai nghe nhét tai (700đ)','Máy ảnh in ảnh mini (550đ)',
                 'Bàn phím cơ mini (800đ)','Bộ màu nước chuyên nghiệp (1600đ)','Loa bluetooth mini (550đ)'];
/* Điểm khi hoàn thành bức tranh của mỗi địa danh */
const PAINT_XP = 20;
function openPaint(L, already){
  $('p-name').textContent = L.name;
  drawPainting($('p-cv'), L);
  $('p-note').innerHTML = L.paintingNote || '';
  if (already){
    $('p-trea').innerHTML = '<b>Quà đặc biệt đã nhận.</b>';
    $('p-ok').textContent = 'Đóng';
    $('p-ok').onclick = ()=> $('paint').classList.remove('on');
  } else {
    $('p-trea').innerHTML = `<b>+${PAINT_XP} điểm</b> · Quà đặc biệt: <b>${L.reward || SPECIAL[0]}</b>`;
    $('p-ok').textContent = 'Nhận quà đặc biệt';
    $('p-ok').onclick = ()=>{
      ST[L.id].assembled = true;
      renderBar();
      $('paint').classList.remove('on');
      toastReward(L.reward || SPECIAL[0]);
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
  $('s-text').innerHTML = 'Sáu địa danh, sáu bức tranh, sáu bí mật đã mở. Vùng đất này không còn gì bị giấu nữa.';
  $('s-ic').textContent = '🏅';
  $('s-trea').innerHTML = `Tổng cả vùng: <b>${LANDMARKS.length*30 + LANDMARKS.length*PAINT_XP} điểm</b> + 6 quà nhỏ + 6 quà đặc biệt`;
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
LANDMARKS.forEach((L,k)=>{ L.reward = SPECIAL[k % SPECIAL.length]; });
LANDMARKS[0].paintingNote = 'Bức tranh vẽ hang lúc hai giếng trời cùng chiếu nắng xuống khu rừng non.';
LANDMARKS[1].paintingNote = 'Bức tranh vẽ bãi đá khi những hình khắc còn rõ — trước khi mưa bào mòn thêm.';
LANDMARKS[2].paintingNote = 'Bức tranh vẽ bức thành lúc mới xong, ba tháng sau khi khởi công.';
LANDMARKS[3].paintingNote = 'Bức tranh vẽ gành đá khi nham thạch vừa nguội, trước khi sóng bẻ thành từng lát.';
LANDMARKS[4].paintingNote = 'Bức tranh vẽ hồ Ba Bể lúc chưa có lũ — bản đồ cổ gọi là “ba cái hồ”.';
LANDMARKS[5].paintingNote = 'Bức tranh vẽ Bàu Trắng trước khi đồi cát chạy ngang chia hồ làm đôi.';

renderBar();

/* ============================================================
   THREE.JS
   ============================================================ */
const THREE_V = '0.170.0';
let THREE, OrbitControls, renderer, scene, camera, controls, raycaster, pointer;
const WORLD = {};   // id -> {group, x, z}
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
function baseH(x,z){ return TOP_Y + (fbm(x*0.085+3.1, z*0.085-1.7, 4) - 0.46) * 3.4; }
LANDMARKS.forEach(L=>{ L.padY = baseH(L.x, L.z); });
function terrainH(x,z){
  let h = baseH(x,z);
  for (const L of LANDMARKS){
    const dd = Math.hypot(x-L.x, z-L.z);
    if (dd < L.pad){
      const t = dd/L.pad, k = t*t*(3-2*t);
      h = L.padY*(1-k) + h*k;
    }
  }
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
function makeLabel(text, color){
  const cv = document.createElement('canvas');
  const dpr = Math.min(2, window.devicePixelRatio||1);
  cv.width = 300*dpr; cv.height = 92*dpr;
  const ctx = cv.getContext('2d'); ctx.scale(dpr,dpr);
  const w = 300, h = 92;
  ctx.fillStyle = 'rgba(6,10,22,.9)';
  ctx.strokeStyle = color; ctx.lineWidth = 2.4;
  const r = 24;
  ctx.beginPath();
  ctx.moveTo(r+8,8); ctx.lineTo(w-r-8,8); ctx.quadraticCurveTo(w-8,8,w-8,8+r);
  ctx.lineTo(w-8,h-8-r); ctx.quadraticCurveTo(w-8,h-8,w-8-r,h-8);
  ctx.lineTo(r+8,h-8); ctx.quadraticCurveTo(8,h-8,8,h-8-r);
  ctx.lineTo(8,8+r); ctx.quadraticCurveTo(8,8,r+8,8);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#EEF3FF'; ctx.font = '700 24px "Be Vietnam Pro",sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, w/2, h/2 - 1);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({map:tex, transparent:true, depthTest:false}));
  sp.scale.set(6.6, 2.02, 1);
  return sp;
}
function makeBadge(count, total, accent){
  const cv = document.createElement('canvas');
  const dpr = Math.min(2, window.devicePixelRatio||1);
  cv.width = 200*dpr; cv.height = 84*dpr;
  const ctx = cv.getContext('2d'); ctx.scale(dpr,dpr);
  ctx.fillStyle = 'rgba(8,12,26,.92)'; ctx.strokeStyle = accent; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(8,8,184,68,34); ctx.fill(); ctx.stroke();
  ctx.fillStyle = accent; ctx.font = '800 34px "Baloo 2",sans-serif';
  ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.fillText(`${count}/${total}`, 100, 43);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({map:tex, transparent:true, depthTest:false}));
  sp.scale.set(3.0, 1.26, 1);
  return sp;
}

/* ---------- scene ---------- */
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
  camera.position.set(0, 40, 54);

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

  // sao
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

  buildRegionGround();
  buildLandmarks();

  raycaster = new THREE.Raycaster();
  pointer = new THREE.Vector2();
  renderer.domElement.addEventListener('pointerup', onTap);
  $('zin').onclick  = ()=> zoomBy(0.76);
  $('zout').onclick = ()=> zoomBy(1.30);
  // Quay lại: luôn có đường ra khỏi khung đố / câu chuyện / tranh, không ai bị giữ lại.
  const closeSheets = ()=> { $('quest').classList.remove('on'); $('story').classList.remove('on'); $('paint').classList.remove('on'); };
  $('q-back').onclick = closeSheets;
  $('p-back').onclick = closeSheets;
  $('back').onclick = ()=>{ $('story').classList.remove('on'); $('paint').classList.remove('on');
    $('quest').classList.remove('on'); camHome();
    if (onBack) onBack(); };
  addEventListener('resize', ()=>{
    camera.aspect = innerWidth/innerHeight; camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });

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
    // nhãn co lại khi nhìn xa để không chồng nhau
    LANDMARKS.forEach(L=>{
      const w = WORLD[L.id]; if (!w) return;
      const dd = camera.position.distanceTo(new THREE.Vector3(L.x, L.padY, L.z));
      const k = THREE.MathUtils.clamp(dd/84, .42, 1);
      w.label.scale.set(6.6*k, 2.02*k, 1);
      w.badge.scale.set(3.0*k, 1.26*k, 1);
    });
    ANIM.forEach(A=>{
      switch(A.kind){
        case 'pulse': A.o.material.opacity = .14 + Math.sin(t*1.7 + (A.phase||0))*.08; break;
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

function buildRegionGround(){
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
  const ct = new THREE.Color(0x6FA96B), cDirt = new THREE.Color(0x6E5638);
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
  const treeGeo = new THREE.ConeGeometry(.36, 1.15, 8);
  const n = 90;
  const trees = new THREE.InstancedMesh(treeGeo, new THREE.MeshLambertMaterial({color:0x3C7A4C}), n);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  let k = 0;
  for (let tries=0; tries<600 && k<n; tries++){
    const a = Math.random()*6.283, rr = Math.sqrt(Math.random())*(R-2.4);
    const x = Math.cos(a)*rr, z = Math.sin(a)*rr;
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

function buildLandmarks(){
  const makers = {sondoong:buildSonDoong, sapa:buildSapa, thanhho:buildThanhHo,
                  ghenh:buildGhenh, babie:buildBaBe, bautrang:buildBauTrang};
  LANDMARKS.forEach(L=>{
    const g = makers[L.id]();
    g.position.set(L.x, L.padY, L.z);
    g.userData.locId = L.id;
    g.traverse(o=>{ if (o.isMesh){ o.userData.locId = L.id; o.castShadow = true; o.receiveShadow = true; } });
    scene.add(g);
    const lb = makeLabel(L.name, L.accent);
    lb.position.set(L.x, L.padY + 6.6, L.z); scene.add(lb);
    const bd = makeBadge(ST[L.id].solved, L.pieces, L.accent);
    bd.position.set(L.x, L.padY + 4.9, L.z); scene.add(bd);
    WORLD[L.id] = {group:g, x:L.x, z:L.z, label:lb, badge:bd};
    ANIM.push({o: bd, kind:'floatPoint'});
  });
  // hạt sáng bay nhẹ trên vùng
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
function camHome(){ if (!controls) return; camera.position.set(0,40,54); controls.target.set(0,3.5,4); controls.update(); }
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
  view(p,t){ camera.position.set(p[0],p[1],p[2]); controls.target.set(t[0],t[1],t[2]); controls.update(); },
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
  pick(k){ const btns = $('q-opts').querySelectorAll('.opt'); if (btns[k]) btns[k].click(); },
};
function refreshBadges(){
  LANDMARKS.forEach(L=>{
    const w = WORLD[L.id]; if (!w) return;
    scene.remove(w.badge);
    const bd = makeBadge(ST[L.id].solved, L.pieces, L.accent);
    bd.position.copy(w.badge.position); scene.add(bd);
    w.badge = bd; ANIM.push({o: bd, kind:'floatPoint'});
  });
}
window.PROTO_islands = () => Object.keys(WORLD);

return { start, stop, back: ()=> onBack() };

}
