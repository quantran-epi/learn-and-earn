// Thu nhập điểm thật theo ngày, đọc data.xpLog do applyAction/claimDailyVisit ghi.
// Chạy: node scripts/xp-report.mjs [số ngày, mặc định 14]
import { readFileSync } from 'node:fs';

const days = Number(process.argv[2]) || 14;
const file = process.env.DATA_FILE || new URL('./data.json', import.meta.url).pathname;
const data = JSON.parse(readFileSync(file, 'utf8'));
const log = Array.isArray(data.xpLog) ? data.xpLog : [];
if (!log.length) {
  console.log('Chưa có dữ liệu xpLog — log bắt đầu ghi từ lần restart có tính năng này.');
  process.exit(0);
}

const VN = 'Asia/Ho_Chi_Minh';
const dayOf = (t) => new Date(t).toLocaleDateString('en-CA', { timeZone: VN });
// "N ngày gần nhất" tính theo LỊCH VN: từ 0h VN của ngày (hôm nay − (N−1)). Dùng
// now − N×864e5 là cửa sổ 24h trượt, lấn sang hôm qua (0h VN = 17h UTC hôm trước).
const vnDayStart = (ts = Date.now()) => {
  const [y, m, d] = new Date(ts).toLocaleDateString('en-CA', { timeZone: VN }).split('-');
  return Date.parse(`${y}-${m}-${d}T00:00:00+07:00`);
};
const cutoff = vnDayStart(Date.now() - (days - 1) * 864e5);

// Gộp theo user → ngày. Chỉ tính user CÓ hoạt động thật (bỏ tài khoản bơm điểm /give).
const byUser = new Map();
for (const e of log) {
  if (!e || !(e.gained > 0) || e.at < cutoff) continue;
  if (e.type === 'admin') continue;
  const d = dayOf(e.at);
  if (!byUser.has(e.userId)) byUser.set(e.userId, new Map());
  const per = byUser.get(e.userId);
  per.set(d, (per.get(d) || 0) + e.gained);
}

const allDays = new Set();
const rows = [];
for (const [userId, per] of byUser) {
  const vals = [...per.values()];
  const total = vals.reduce((a, b) => a + b, 0);
  [...per.keys()].forEach((d) => allDays.add(d));
  rows.push({ userId, activeDays: per.size, total, avg: total / per.size, max: Math.max(...vals) });
}
rows.sort((a, b) => b.avg - a.avg);

console.log(`xpLog: ${log.length} dòng, ${days} ngày gần nhất, ${allDays.size} ngày có phát sinh điểm\n`);
console.log('user'.padEnd(20), 'ngày'.padStart(5), 'tổng'.padStart(8), 'TB/ngày'.padStart(9), 'cao nhất'.padStart(9));
for (const r of rows) console.log(r.userId.padEnd(20), String(r.activeDays).padStart(5), String(r.total).padStart(8), r.avg.toFixed(0).padStart(9), String(r.max).padStart(9));

// Trung vị trên toàn bộ user-ngày: một người chơi nhiều ngày không được kéo lệch cả hệ.
const perDay = [];
for (const per of byUser.values()) perDay.push(...per.values());
if (perDay.length) {
  perDay.sort((a, b) => a - b);
  const med = perDay[Math.floor(perDay.length / 2)];
  const mean = perDay.reduce((a, b) => a + b, 0) / perDay.length;
  console.log(`\nToàn hệ: trung vị ${med.toFixed(0)} đ/ngày · trung bình ${mean.toFixed(0)} đ/ngày · ${perDay.length} user-ngày`);
  console.log('Dùng TRUNG VỊ để chỉnh giá; trung bình bị tài khoản cày kéo lệch.');
}
