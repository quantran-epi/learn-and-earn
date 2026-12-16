// Log trace chi tiết (thời gian từng câu, đáp án, đúng/sai) — JSONL riêng theo NGÀY giờ VN,
// nằm ngoài data.json để không phình dữ liệu thật. Chỉ ghi thêm; mọi lỗi đĩa bị nuốt —
// tuyệt đối không được làm hỏng luồng chơi.
// File: <dir>/YYYY-MM-DD.jsonl  (mặc định scripts/traces/, gitignored).
import { appendFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

export function createTraceLog(dir) {
  const fileFor = (ts) => {
    const d = new Date(ts || Date.now()).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
    return { day: d, file: join(dir, `${d}.jsonl`) };
  };
  const add = (entry) => {
    try {
      if (!entry || typeof entry !== 'object') return false;
      if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
      const { file } = fileFor(entry.at);
      appendFileSync(file, `${JSON.stringify(entry)}\n`);
      return true;
    } catch { return false; }
  };
  return { add, fileFor };
}
