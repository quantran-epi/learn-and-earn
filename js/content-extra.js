// Chỗ để bạn tự bổ sung bài học / đề thi. File này luôn được app nạp.
// Thêm bài học vào EXTRA_STEPS[subject]; thêm đề thi vào EXTRA_EXAMS.
// Giữ id cũ (m1, p1, e1...) nguyên vẹn để không mất tiến trình user.

export const EXTRA_STEPS = {
  math: [],
  physics: [],
  english: [],
};

// Mọi id phải cố định, viết tay — không sinh id lúc chạy app.
// Mỗi bài: { id, title, emoji, level, idea, facts, formula,
//   questions: [{ id, q, options: [4 câu], answer: 0..3, why }] }
// Mỗi đề: { id, subject, title, emoji, questions: [{ id, q, options, answer, why }] }
// Ví dụ:
// {
//   id: 'de-tham-khao-01',
//   subject: 'math',
//   title: 'Đề tham khảo 01',
//   emoji: '📝',
//   questions: [{ id: 'de-tham-khao-01-q1', q: '...', options: ['...', '...', '...', '...'], answer: 0, why: '...' }],
// }
export const EXTRA_EXAMS = [];
