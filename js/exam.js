// Chọn 10 câu khác nhau cho mỗi lần thi thử ngẫu nhiên.
// excludeIds: câu đã xuất hiện ở đề trước — tránh lặp khi bấm thi lại.
export function buildExam(steps, excludeIds = []) {
  const byTopic = new Map();
  const pool = [];
  const avoid = new Set(excludeIds);
  for (const step of steps) {
    for (const q of step.questions) {
      const item = { ...q, topic: step.title };
      if (!byTopic.has(step.title)) byTopic.set(step.title, []);
      byTopic.get(step.title).push(item);
      pool.push(item);
    }
  }
  const shuffle = (arr) => {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  };
  const picked = [];
  const usedIds = new Set();
  const usedTexts = new Set();
  const take = (q) => {
    if (!q || picked.length >= 10) return;
    const text = String(q.q || '').trim().replace(/\s+/g, ' ');
    if (usedIds.has(q.id) || usedTexts.has(text)) return;
    usedIds.add(q.id);
    usedTexts.add(text);
    picked.push(q);
  };
  const freshFirst = (list) => [...list.filter((q) => !avoid.has(q.id)), ...list.filter((q) => avoid.has(q.id))];
  for (const topic of shuffle([...byTopic.keys()])) {
    for (const q of freshFirst(shuffle(byTopic.get(topic)))) { take(q); break; }
  }
  freshFirst(shuffle(pool)).forEach(take);
  return shuffle(picked).slice(0, 10);
}
