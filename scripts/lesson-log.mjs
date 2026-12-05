// Nhật ký lượt làm bài (JSONL) — tách khỏi data.json: file đó ghi lại TOÀN BỘ mỗi action
// và được backup lên Telegram, nhét lịch sử làm bài vào sẽ phình rất nhanh.
// Chỉ ghi thêm; khi vượt MAX_BYTES thì xoay 1 bản (.1). Mọi lỗi đĩa đều bị nuốt —
// không được làm hỏng lượt làm bài của user.
import { appendFileSync, readFileSync, existsSync, renameSync, statSync } from 'node:fs';

const MAX_BYTES = 8 * 1024 * 1024;
const MAX_READ = 500;

export function createLessonLog(file) {
  const add = (entry) => {
    try {
      if (existsSync(file) && statSync(file).size > MAX_BYTES) renameSync(file, `${file}.1`);
      appendFileSync(file, `${JSON.stringify(entry)}\n`);
    } catch { /* đĩa lỗi: bỏ qua, lượt làm bài vẫn tính */ }
  };

  // Đọc cả bản xoay cũ rồi bản mới. ponytail: đọc cả file mỗi lần admin mở tab;
  // 8MB là đủ nhanh cho 1 trang quản trị. Khi log lớn hơn, đổi sang index SQLite.
  const read = () => {
    let text = '';
    for (const f of [`${file}.1`, file]) {
      try { if (existsSync(f)) text += readFileSync(f, 'utf8'); } catch { /* bỏ qua */ }
    }
    return text.split('\n').filter(Boolean).map((line) => {
      try { return JSON.parse(line); } catch { return null; }
    }).filter(Boolean);
  };

  // Mới nhất trước; lọc theo user. Chỉ đọc phần đuôi cần thiết sau khi lọc.
  const recent = ({ userId = '', limit = 100 } = {}) => {
    const n = Math.min(MAX_READ, Math.max(1, Number(limit) || 100));
    const out = [];
    const all = read();
    for (let i = all.length - 1; i >= 0 && out.length < n; i--) {
      const e = all[i];
      if (!userId || e.userId === userId) out.push(e);
    }
    return out;
  };

  return { add, recent };
}

// Tổng hợp để admin đọc nhanh: độ chính xác, bài hay sai, câu hay sai.
export function summarize(entries) {
  const steps = new Map();
  const questions = new Map();
  const users = new Set();
  let answers = 0;
  let correct = 0;
  for (const e of entries) {
    if (!e || typeof e !== 'object') continue;
    if (e.userId) users.add(e.userId);
    const stepKey = `${e.subject || '?'}:${e.stepId || e.mode || '?'}`;
    const step = steps.get(stepKey) || { key: stepKey, subject: e.subject || '', stepId: e.stepId || '', title: e.stepTitle || '', asked: 0, correct: 0 };
    steps.set(stepKey, step);
    for (const it of Array.isArray(e.items) ? e.items : []) {
      answers++;
      if (it.ok) correct++;
      step.asked++;
      if (it.ok) step.correct++;
      const q = questions.get(it.id) || { id: it.id, q: it.q || '', subject: e.subject || '', stepId: e.stepId || '', asked: 0, wrong: 0 };
      q.asked++;
      if (!it.ok) q.wrong++;
      questions.set(it.id, q);
    }
  }
  const byAsked = (a, b) => b.asked - a.asked;
  return {
    attempts: entries.length,
    answers,
    correct,
    accuracy: answers ? Math.round((correct / answers) * 100) : 0,
    users: users.size,
    steps: [...steps.values()].filter((s) => s.asked).sort(byAsked).slice(0, 10),
    wrong: [...questions.values()].filter((q) => q.wrong).sort((a, b) => b.wrong - a.wrong || byAsked(a, b)).slice(0, 10),
  };
}
