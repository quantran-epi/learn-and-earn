// Danh mục quà mặc định. ID cố định để không ảnh hưởng đơn đã đổi.
// ID cash-* giữ nguyên dù tên mệnh giá mới (ponytail: đổi id sẽ mất lịch sử đơn cũ).
// Quy đổi: ~15-25đ/bài ≈ 10k. Mốc nhỏ nhất 50đ (~2-3 bài ≈ 20-30k).
export const DEFAULT_REWARDS = [
  // Tiền mặt.
  { id: 'cash-5k', icon: '💰', name: 'Tiền mặt 20.000đ', cost: 50 },
  { id: 'cash-10k', icon: '💰', name: 'Tiền mặt 30.000đ', cost: 70 },
  { id: 'cash-20k', icon: '💵', name: 'Tiền mặt 50.000đ', cost: 100 },
  { id: 'cash-50k', icon: '💎', name: 'Tiền mặt 100.000đ', cost: 160 },
  { id: 'cash-100k', icon: '💎', name: 'Tiền mặt 200.000đ', cost: 300 },
  { id: 'cash-500k', icon: '👑', name: 'Tiền mặt 500.000đ', cost: 2000 },
  { id: 'cash-1500k', icon: '👑', name: 'Tiền mặt 1.500.000đ', cost: 4500 },
  // Truyện tranh tuỳ chọn.
  { id: 'comic-vietnamese', icon: '📕', name: 'Truyện Việt tuỳ chọn', cost: 80 },
  { id: 'comic-choose', icon: '📚', name: 'Bộ truyện tranh tuỳ chọn', cost: 130 },
  { id: 'comic-manga', icon: '📖', name: 'Truyện manga tuỳ chọn', cost: 130 },
  // Sticker.
  { id: 'sticker-cute', icon: '✨', name: 'Sticker dễ thương', cost: 50 },
  { id: 'sticker-pack', icon: '🎨', name: 'Bộ sticker tuỳ chọn', cost: 70 },
  // Quần áo.
  { id: 'shirt-basic', icon: '👕', name: 'Áo thun tuỳ chọn', cost: 180 },
  { id: 'shirt-premium', icon: '🧥', name: 'Áo khoác tuỳ chọn', cost: 320 },
  { id: 'cap', icon: '🧢', name: 'Mũ/lát tuỳ chọn', cost: 120 },
  // Giày dép.
  { id: 'socks', icon: '🧦', name: 'Vớ tuỳ chọn', cost: 60 },
  { id: 'sandals', icon: '🩴', name: 'Dép tuỳ chọn', cost: 120 },
  { id: 'shoes-basic', icon: '👟', name: 'Giày tuỳ chọn', cost: 260 },
  { id: 'shoes-premium', icon: '📱', name: 'Điện thoại Samsung', cost: 9000 },
];

// Nút thêm quà nhanh trong Telegram: [text, cost, icon, name, callback key].
export const REWARD_PRESETS = [
  ['💰 50', 50, '💰', 'Tiền mặt 20.000đ', 'p1'],
  ['💰 70', 70, '💰', 'Tiền mặt 30.000đ', 'p2'],
  ['💵 100', 100, '💵', 'Tiền mặt 50.000đ', 'p3'],
  ['💎 160', 160, '💎', 'Tiền mặt 100.000đ', 'p4'],
  ['📚 130', 130, '📚', 'Bộ truyện tranh tuỳ chọn', 'p5'],
  ['✨ 50', 50, '✨', 'Sticker dễ thương', 'p6'],
  ['👕 180', 180, '👕', 'Áo thun tuỳ chọn', 'p7'],
  ['👟 260', 260, '👟', 'Giày tuỳ chọn', 'p8'],
  ['📱 9000', 9000, '📱', 'Điện thoại Samsung', 'p9'],
  ['👑 2000', 2000, '👑', 'Tiền mặt 500.000đ', 'p10'],
  ['👑 4500', 4500, '👑', 'Tiền mặt 1.500.000đ', 'p11'],
];
