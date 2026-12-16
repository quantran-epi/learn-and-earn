// Bộ đếm thời gian từng câu cho trace (sếp yêu cầu 2026-12-16). Thuần dữ liệu, không DOM,
// cú pháp cũ để bundle WebView cũ dùng được.
// Cách dùng: const tr = traceStart(); traceShown(tr, q.id) khi hiện câu; traceAnswer(tr, q.id)
// khi user chốt đáp án; gửi kèm { times: traceTimes(tr), startedAt: tr.startedAt, source: 'api' }.
export function traceStart(now) {
  const t = typeof now === 'function' ? now() : Date.now();
  return { startedAt: t, shown: {}, answered: {} };
}
export function traceShown(tr, qid, now) {
  if (!tr || !qid) return;
  const t = typeof now === 'function' ? now() : Date.now();
  if (tr.shown[qid] == null) tr.shown[qid] = t;
}
export function traceAnswer(tr, qid, now) {
  if (!tr || !qid) return;
  const t = typeof now === 'function' ? now() : Date.now();
  if (tr.answered[qid] == null) tr.answered[qid] = t;
  if (tr.shown[qid] == null) tr.shown[qid] = t;
}
export function traceTimes(tr) {
  const out = {};
  if (!tr) return out;
  for (const id of Object.keys(tr.answered)) out[id] = { shownAt: tr.shown[id] || null, answeredAt: tr.answered[id] };
  return out;
}
export function traceReset(tr, now) {
  const t = typeof now === 'function' ? now() : Date.now();
  if (tr) { tr.startedAt = t; tr.shown = {}; tr.answered = {}; }
  return tr;
}
