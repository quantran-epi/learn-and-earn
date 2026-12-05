// Backup data.json về Telegram theo định kỳ + giữ bản local.
// Chỉ gửi khi nội dung đổi (hash), tránh 24 file/ngày toàn bản giống nhau.
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { mkdirSync, writeFileSync, readdirSync, unlinkSync, statSync } from 'node:fs';
import { join } from 'node:path';

export const BACKUP_EVERY = [15, 30, 60, 180, 360, 720, 1440];
const KEEP = 24;
const MAX_SEND = 45 * 1024 * 1024; // Telegram bot API giới hạn 50MB

const stamp = (ts = Date.now()) => {
  const d = new Date(ts).toLocaleString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }); // YYYY-MM-DD HH:mm:ss
  return d.replace(/[-:]/g, '').replace(' ', '-').slice(0, 13);
};

export function createBackup({ data, save, configPath, sendDocument, dir }) {
  let timer = null;
  let lastHash = '';

  const everyMin = () => {
    const v = Number(data.config?.backupEveryMin);
    return BACKUP_EVERY.includes(v) ? v : 60;
  };

  function writeLocal(buf, name) {
    mkdirSync(dir, { recursive: true });
    const file = join(dir, name);
    writeFileSync(file, buf);
    const old = readdirSync(dir).filter((f) => f.startsWith('backup-') && f.endsWith('.json')).sort();
    for (const f of old.slice(0, Math.max(0, old.length - KEEP))) {
      try { unlinkSync(join(dir, f)); } catch {}
    }
    return file;
  }

  // force = admin bấm "Backup ngay": gửi cả khi nội dung không đổi.
  async function run({ force = false } = {}) {
    // Bỏ lastBackup khỏi hash: chính lần backup trước ghi nó vào data nên nếu tính cả
    // thì lần nào cũng "đổi" -> mất tác dụng "chỉ gửi khi đổi".
    const snapshot = { ...data, config: { ...data.config } };
    delete snapshot.config.lastBackup;
    const json = JSON.stringify(snapshot);
    const hash = createHash('sha256').update(json).digest('hex');
    if (!force && hash === lastHash) return { ok: true, skipped: true, reason: 'không đổi' };

    const name = `backup-${stamp()}.json`;
    let file;
    try { file = writeLocal(gzipSync(json), name); }
    catch (err) { return finish({ ok: false, error: `ghi file: ${err.message}` }); }

    const size = statSync(file).size;
    if (size > MAX_SEND) return finish({ ok: false, error: `file ${Math.round(size / 1048576)}MB quá lớn` }, true);

    let ok = false;
    let error = '';
    for (let attempt = 0; attempt < 2 && !ok; attempt++) {
      try { await sendDocument(file, `📦 Backup ${name} · ${(size / 1024).toFixed(0)}KB`); ok = true; }
      catch (err) { error = err.message; }
    }
    if (ok) lastHash = hash;
    return finish({ ok, error: ok ? '' : `gửi lỗi: ${error}` });

    function finish(res, dropLocal) {
      data.config.lastBackup = { at: Date.now(), size: res.size ?? (res.ok ? size : 0), ok: res.ok, error: res.error || '', skipped: !!res.skipped };
      save();
      // Chỉ gửi được thì mới giữ hash; lỗi thì lần sau thử lại bản đó.
      if (dropLocal) { try { unlinkSync(file); } catch {} }
      // Trả kèm ok/skipped của lần này để caller và test đọc được.
      return { ...res, ok: res.ok, skipped: !!res.skipped, name };
    }
  }

  function schedule() {
    clearInterval(timer);
    timer = setInterval(() => { run().catch(() => {}); }, everyMin() * 60_000);
    timer.unref();
  }

  function setEveryMin(v) {
    if (!BACKUP_EVERY.includes(Number(v))) return false;
    data.config.backupEveryMin = Number(v);
    save();
    schedule();
    return true;
  }

  schedule();
  // Lần đầu chạy (chưa từng backup) thì gửi sớm một bản để có ngay bản sao lưu,
  // không phải chờ hết một chu kỳ. Sau khi có lastBackup thì thôi.
  if (!data.config.lastBackup) setTimeout(() => { run().catch(() => {}); }, 60_000).unref();
  return { run, schedule, setEveryMin, everyMin };
}
