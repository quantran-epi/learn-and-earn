// Seed dữ liệu test.
//   node scripts/seed.mjs quantrandev          -> mức 2 (mặc định)
//   node scripts/seed.mjs quantrandev 1|2|3    -> chọn mức
//   node scripts/seed.mjs quantrandev 3 --dry  -> chỉ in ra, không ghi
//
// Idempotent: seedUser giữ tiến trình sẵn có và không nhân đôi đơn quà
// (redemptions chỉ tạo khi danh sách rỗng). Chạy nhiều lần cho cùng kết quả.
// Chỉ đụng đúng key users.<userId>; user khác không bị ghi.
//
// Server đang chạy thì KHÔNG ghi file được: nó giữ data trong RAM và tự
// ghi đè data.json ở lần save kế tiếp (≤10 phút). Lúc đó dùng /seed trên bot
// Telegram, hoặc --force nếu chấp nhận dừng/khởi động lại server ngay sau.
import { readFileSync, writeFileSync, existsSync, renameSync } from 'node:fs';
import { connect } from 'node:net';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { newData, seedUser } from './local-state.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const [rawName, rawLevel = '2', ...rest] = process.argv.slice(2);
const dry = rest.includes('--dry');
if (!rawName) {
  console.error('Dùng: node scripts/seed.mjs <username> [1|2|3] [--dry]');
  process.exit(1);
}
// Cùng chuẩn hoá với app: chữ thường, 3–20 ký tự a-z 0-9 _. Key trên server là u:<name>.
const name = rawName.trim().toLowerCase();
if (!/^[a-z0-9_]{3,20}$/.test(name)) {
  console.error(`Tên không hợp lệ: "${rawName}" — cần 3–20 ký tự a-z 0-9 _`);
  process.exit(1);
}
const level = Number(rawLevel);
if (![1, 2, 3].includes(level)) {
  console.error('Mức chỉ là 1, 2 hoặc 3.');
  process.exit(1);
}
const userId = `u:${name}`;
const file = process.env.DATA_FILE || join(here, 'data.json');
const port = Number(process.env.PORT || 8787);

// Cổng đang mở = server đang giữ data trong RAM; ghi file sẽ bị nó ghi đè.
const portOpen = await new Promise((resolve) => {
  const s = connect({ host: '127.0.0.1', port }, () => { s.destroy(); resolve(true); });
  s.on('error', () => resolve(false));
  s.setTimeout(1500, () => { s.destroy(); resolve(false); });
});
if (portOpen && !rest.includes('--force')) {
  console.error(`Server đang chạy (cổng ${port}) — nó sẽ ghi đè data.json.\nDùng lệnh /seed ${name} ${level} trên bot Telegram, hoặc:\n  pkill -f 'scripts/local-server.mjs' && node scripts/seed.mjs ${name} ${level} && sh scripts/start.sh`);
  process.exit(1);
}

if (!existsSync(file)) {
  console.error(`Không thấy ${file}. Chạy server một lần (sh scripts/start.sh) để tạo dữ liệu gốc.`);
  process.exit(1);
}
const data = JSON.parse(readFileSync(file, 'utf8'));
data.config ||= newData().config;
data.users ||= {};
const existed = !!data.users[userId];

// Đã seed đúng mức này rồi thì thôi — không ghi gì, tránh đổi mốc thời gian
// trong lịch sử thi và đơn quà mỗi lần chạy. --force để seed lại.
if (data.users[userId]?.seedLevel === level && !rest.includes('--force')) {
  const s = data.users[userId];
  console.log(JSON.stringify({ user: userId, level, skipped: 'đã seed mức này trước đó', xp: s.xp, lessons: Object.keys(s.progress || {}).length, cards: Object.keys(s.cardCopies || {}).length, orders: (s.redemptions || []).length }, null, 2));
  process.exit(0);
}

const before = JSON.parse(JSON.stringify(data.users[userId] || {}));
const state = seedUser(data, userId, level);
state.seedLevel = level;

const summary = {
  user: userId, level, existedBefore: existed,
  xp: state.xp, streak: state.streak, activeDays: state.activeDays,
  lessons: Object.keys(state.progress).length,
  cards: Object.keys(state.cardCopies).length,
  orders: (state.redemptions || []).length,
  exams: (state.history || []).length,
};
if (dry) {
  console.log('DRY (không ghi gì):', JSON.stringify(summary, null, 2));
  process.exit(0);
}

// Ghi nguyên tử: tạm rồi rename, tránh data.json cụt nếu bị dừng giữa chừng.
const tmp = `${file}.tmp-${process.pid}`;
writeFileSync(tmp, JSON.stringify(data, null, 2));
renameSync(tmp, file);

// Xác nhận chỉ một key đổi nội dung.
const changed = Object.keys(data.users).filter((k) => JSON.stringify(data.users[k]) !== JSON.stringify(k === userId ? before : data.users[k]));
console.log(JSON.stringify({ ...summary, changedKeys: changed.includes(userId) ? [userId] : [] }, null, 2));