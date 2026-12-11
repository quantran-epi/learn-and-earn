// Chỗ để bạn tự bổ sung bài học. File này luôn được app nạp.
// Thêm bài học vào EXTRA_STEPS[subject].
// Giữ id cũ (m1, p1, e1...) nguyên vẹn để không mất tiến trình user.
// Đề thi thử KHÔNG thêm ở đây — chỉ dùng đề trộn ngẫu nhiên (sếp chốt 2026-12-11).

export const EXTRA_STEPS = {
  math: [],
  physics: [],
  english: [],
};

// Mọi id phải cố định, viết tay — không sinh id lúc chạy app.
// Mỗi bài: { id, title, emoji, level, idea, facts, formula,
//   questions: [{ id, q, options: [4 câu], answer: 0..3, why }] }
