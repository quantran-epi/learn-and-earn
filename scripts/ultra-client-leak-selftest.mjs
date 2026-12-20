// Chống tái diễn rò rỉ quà tối thượng ra client: quét toàn bộ file tĩnh client serve (Pages/funnel),
// bundle legacy + spawn server thật kiểm API user chưa đủ 5 mảnh ghép. Trước 5/5 chỉ được có
// placeholder "Quà bí mật" ❓ + số mảnh; không tên/chữ SAMSUNG/id phone-pro/art/giá/tier thật.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const root = fileURLToPath(new URL('..', import.meta.url));
const FORBIDDEN = [/Điện thoại Samsung/i, /SAMSUNG/, /phone-pro/, /translate\(200\s+191\.05\)\s*scale\(0\.73\)/, /ultraArtInner|ultraPieceSvg|ULTRA_TILES|ULTRA_NAME|ULTRA_ICON/];
// API trước 5/5: không tên/chữ SAMSUNG/id thật/giá/tier — art của mảnh đã mở (nếu có) được phép.
const API_FORBIDDEN = [/Điện thoại Samsung/i, /SAMSUNG/, /phone-pro/, /"cost":63000/];

// 1) Quét file tĩnh client serve: mọi thứ app shell dùng + docs/content/assets/img + bundle legacy.
const served = [];
const walk = (rel) => {
  const abs = join(root, rel);
  if (!existsSync(abs)) return;
  for (const e of readdirSync(abs, { withFileTypes: true })) {
    const r = join(rel, e.name);
    if (e.isDirectory()) walk(r); else served.push(r);
  }
};
for (const f of ['index.html', 'sw.js', 'manifest.webmanifest', 'version.json', 'icon-192.png', 'icon-512.png']) if (existsSync(join(root, f))) served.push(f);
for (const d of ['js', 'css', 'docs', 'content', 'assets', 'img']) walk(d);
assert.ok(served.some((f) => f === 'js/app.js') && served.some((f) => f === 'js/app.legacy.js') && served.some((f) => f === 'js/ultra.js') && served.some((f) => f === 'js/rewards.js'), 'quét đủ file client quan trọng');
for (const f of served) {
  if (!/\.(html|js|mjs|css|json|webmanifest|svg|txt|md|xml|map)$/i.test(f)) continue;
  if (f.endsWith('ultra-art.mjs')) continue;   // không nằm trong thư mục serve (chỉ scripts/)
  const src = readFileSync(join(root, f), 'utf8');
  for (const re of FORBIDDEN) assert.ok(!re.test(src), `file client ${f} lộ quà tối thượng: ${re}`);
}
// Client js/ultra.js chỉ placeholder/khung chung; không import module art server.
const clientUltra = readFileSync(join(root, 'js/ultra.js'), 'utf8');
assert.ok(!/ultra-art/.test(clientUltra), 'js/ultra.js không import module art server');
assert.ok(/Quà bí mật/.test(readFileSync(join(root, 'js/app.js'), 'utf8')), 'client dùng placeholder Quà bí mật');
// Pages không được upload scripts/ (server code) hay worker/.
const wf = readFileSync(join(root, '.github/workflows/deploy.yml'), 'utf8');
assert.match(wf, /rm -rf node_modules admin scripts worker/, 'Pages deploy phải bỏ scripts/ + worker/ trước khi upload');
// Server-only module nằm ngoài thư mục client serve và chứa art thật.
assert.ok(existsSync(join(root, 'scripts/ultra-art.mjs')) && !served.includes('scripts/ultra-art.mjs'), 'art chỉ nằm trong scripts/ (server-only)');
const srvArt = readFileSync(join(root, 'scripts/ultra-art.mjs'), 'utf8');
assert.ok(/SAMSUNG/.test(srvArt) && /phone-pro/.test(srvArt), 'art thật do server giữ');

// 2) Spawn server thật với data tạm (có shopNewIds chứa phone-pro để kiểm sanitize) — kiểm API user 0..4 mảnh.
const dir = mkdtempSync(join(tmpdir(), 'ultra-leak-selftest-'));
const file = join(dir, 'data.json');
writeFileSync(file, JSON.stringify({ config: { rewards: [], rate: 1, promotions: [], cheers: [], configV: 1, shopV: 2, shopNewIds: ['phone-pro', 'snack-combo'] }, users: {}, logins: {}, sessions: {}, idem: {} }));
const port = 19300 + Math.floor(Math.random() * 400);
const base = `http://127.0.0.1:${port}`;
const env = { ...process.env, DATA_FILE: file, BOT_POLL: '0', BOT_TOKEN: 'dummy', ADMIN_CHAT_ID: '1', PORT: String(port), LESSON_LOG: join(dir, 'lessons.jsonl'), TRACE_LOG_DIR: join(dir, 'traces') };
const spawnServer = () => spawn(process.execPath, [new URL('./local-server.mjs', import.meta.url).pathname], { env, stdio: 'ignore' });
const waitUp = async () => { for (let i = 0; i < 100; i++) { await new Promise((r) => setTimeout(r, 100)); const up = await fetch(base + '/', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ type: 'state' }) }).then((r) => r.status === 401, () => false); if (up) return true; } return false; };
const call = (payload) => fetch(base + '/', { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.88' }, body: JSON.stringify(payload) }).then((r) => r.json());
const assertClean = (obj, label) => {
  const j = typeof obj === 'string' ? obj : JSON.stringify(obj);
  for (const re of API_FORBIDDEN) assert.ok(!re.test(j), `${label}: lộ ${re}`);
  assert.ok(!j.includes('63000'), `${label}: lộ giá 63000`);
};
let child = spawnServer();
try {
  assert.ok(await waitUp(), 'server leak-test đã lên');
  const unauth = await fetch(base + '/', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ type: 'state' }) }).then((r) => r.text());
  assertClean(unauth, 'unauth state');
  const reg = await call({ type: 'register', username: 'leak_e2e' });
  assert.equal(reg.ok, true, 'đăng ký user test');
  const uid = reg.userId;
  assertClean(reg, 'register');
  const ph = reg.rewards.find((r) => r.ultra);
  assert.ok(ph && ph.id === 'ultimate' && ph.name === 'Quà bí mật' && ph.icon === '❓' && ph.masked === true && ph.ultraPieces === 0, 'register: placeholder chung 0 mảnh');
  assert.ok(reg.rewards.every((r) => r.id !== 'phone-pro'), 'register: không có entry phone-pro thật');
  // User mới không nhận shopNew (đã biết danh mục); sanitize shopNewIds kiểm qua register/ping không lộ phone-pro.
  let st = await call({ type: 'state', token: reg.token });
  assertClean(st, 'state 0 mảnh');
  assert.deepEqual(st.state.ultraArt, [], '0 mảnh: không có art');
  const ping = await call({ type: 'ping', token: reg.token });
  assertClean(ping, 'ping 0 mảnh');
  const buyTry = await call({ type: 'action', token: reg.token, actionId: 'trybuy0', action: { type: 'buy', rewardId: 'phone-pro' } });
  assert.equal(buyTry.ok, false, 'chưa đủ mảnh: mua bị chặn');
  assertClean(buyTry, 'buy bị chặn');
  // Mô phỏng đã mở 1..4 mảnh (ghi đĩa + restart): API chỉ trả art các mảnh đó, không SAMSUNG/tên/id/giá thật.
  for (const n of [1, 4]) {
    child.kill('SIGKILL'); await new Promise((r) => setTimeout(r, 250));
    const disk = JSON.parse(readFileSync(file, 'utf8'));
    disk.users[uid].ultraPieces = n;
    writeFileSync(file, JSON.stringify(disk));
    child = spawnServer();
    assert.ok(await waitUp(), `server restart (${n} mảnh)`);
    const rSt = await call({ type: 'state', token: reg.token });
    assertClean(rSt, `state ${n} mảnh`);
    assert.equal(rSt.state.ultraArt.length, n, `${n} mảnh: chỉ trả ${n} art đã mở`);
    assert.equal(rSt.state.ultraArt.at(-1).n, n, 'art mới nhất đúng mảnh vừa mở');
    const rPing = await call({ type: 'ping', token: reg.token });
    assertClean(rPing, `ping ${n} mảnh`);
    const phN = rSt.rewards.find((r) => r.ultra);
    assert.ok(phN && phN.id === 'ultimate' && phN.name === 'Quà bí mật' && phN.ultraPieces === n, `${n} mảnh: vẫn placeholder`);
  }
  // Đủ 5/5: server lộ entry thật + art thật (có SAMSUNG), giá 63000.
  child.kill('SIGKILL'); await new Promise((r) => setTimeout(r, 250));
  const disk5 = JSON.parse(readFileSync(file, 'utf8'));
  disk5.users[uid].ultraPieces = 5;
  writeFileSync(file, JSON.stringify(disk5));
  child = spawnServer();
  assert.ok(await waitUp(), 'server restart (5 mảnh)');
  const st5 = await call({ type: 'state', token: reg.token });
  const real = st5.rewards.find((r) => r.ultra);
  assert.equal(real.id, 'phone-pro', '5/5: lộ id thật');
  assert.equal(real.name, 'Điện thoại Samsung', '5/5: lộ tên thật');
  assert.equal(real.cost, 63000, '5/5: lộ giá thật');
  assert.equal(st5.state.ultraArt.length, 5, '5/5: đủ 5 art');
  assert.ok(JSON.stringify(st5.state.ultraArt).includes('SAMSUNG'), '5/5: art thật có chữ SAMSUNG');
} finally {
  child.kill('SIGKILL');
  await new Promise((r) => setTimeout(r, 200));
  rmSync(dir, { recursive: true, force: true });
}

console.log(`OK — quét ${served.length} file tĩnh client + API server thật: trước 5/5 mảnh không lộ tên/SAMSUNG/phone-pro/art/giá/tier (chỉ placeholder "Quà bí mật" ❓ + số mảnh), đủ 5/5 mới lộ`);
