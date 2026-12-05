// Test module backup: chỉ gửi khi đổi, giữ 24 bản, lỗi gửi không crash.
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { createBackup, BACKUP_EVERY } from './backup.mjs';

const dir = mkdtempSync(join(tmpdir(), 'backup-test-'));
const data = { config: { backupEveryMin: 60 }, users: { 'u:a': { xp: 1 } } };
const save = () => {};
const sentFiles = [];
let failNext = 0;
const sendDocument = async (file, caption) => {
  if (failNext > 0) { failNext--; throw new Error('telegram down'); }
  sentFiles.push({ file, caption, json: JSON.parse(gunzipSync(readFileSync(file)).toString()) });
};
const b = createBackup({ data, save, configPath: '', sendDocument, dir });

// Tần suất: giá trị lạ bị từ chối, giá trị hợp lệ được lưu.
assert.equal(b.everyMin(), 60);
assert.equal(b.setEveryMin(7), false);
assert.equal(b.setEveryMin(15), true);
assert.equal(b.everyMin(), 15);
assert.deepEqual(BACKUP_EVERY, [15, 30, 60, 180, 360, 720, 1440]);

// Lần đầu gửi.
let r = await b.run();
assert.equal(r.ok, true);
assert.equal(sentFiles.length, 1);
assert.equal(sentFiles[0].json.users['u:a'].xp, 1, 'nội dung file là data.json');
assert.match(sentFiles[0].caption, /Backup/);

// Không đổi -> bỏ qua, không spam.
r = await b.run();
assert.equal(r.skipped, true);
assert.equal(sentFiles.length, 1);

// force = Backup ngay: gửi cả khi không đổi.
r = await b.run({ force: true });
assert.equal(r.ok, true);
assert.equal(sentFiles.length, 2);

// Đổi dữ liệu -> gửi.
data.users['u:b'] = { xp: 2 };
r = await b.run();
assert.equal(r.ok, true);
assert.equal(sentFiles.length, 3);

// Lỗi gửi: thử 2 lần rồi thôi, ghi vào lastBackup, không ném.
failNext = 2;
data.users['u:c'] = { xp: 3 };
r = await b.run();
assert.equal(r.ok, false);
assert.match(r.error, /gửi lỗi/);
assert.equal(data.config.lastBackup.ok, false);
assert.equal(sentFiles.length, 3);
// Lần sau dữ liệu vẫn "đổi" so với bản gửi thành công cuối -> gửi lại được.
r = await b.run();
assert.equal(r.ok, true);
assert.equal(sentFiles.length, 4);

// Giữ tối đa 24 bản local, bản cũ bị xoá.
for (let i = 0; i < 30; i++) {
  data.users['u:n' + i] = { xp: i };
  await b.run();
}
const local = readdirSync(dir).filter((f) => f.startsWith('backup-'));
assert.ok(local.length <= 24, `còn ${local.length} bản, phải ≤ 24`);

// File local đọc lại được.
assert.ok(existsSync(join(dir, local[0])));
const revived = JSON.parse(gunzipSync(readFileSync(join(dir, local[0]))).toString());
assert.ok(revived.users && Object.keys(revived.users).length > 0);

// Không ghi nội dung data ra log/console.
const logLines = [];
const origLog = console.log;
console.log = (...a) => logLines.push(a.join(' '));
data.users['u:secret'] = { xp: 99, note: 'BÍMẬT-KHÔNG-ĐƯỢC-LOG' };
await b.run();
console.log = origLog;
assert.ok(!logLines.join('\n').includes('BÍMẬT-KHÔNG-ĐƯỢC-LOG'));

console.log('OK — backup: chỉ gửi khi đổi, force gửi luôn, lỗi thử 2 lần rồi thôi, giữ ≤24 bản local');
