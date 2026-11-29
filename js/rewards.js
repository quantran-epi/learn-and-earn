// Danh mục quà mặc định. ID cố định để không ảnh hưởng đơn đã đổi.
// Mức điểm: 80 (~5 bài) → 150 (~10 bài) → 250 (~16 bài) → 400 (~25 bài) → 600 (~40 bài).
export const DEFAULT_REWARDS = [
  // Tiền mặt: nhiều mệnh giá, từ dễ đến khó.
  { id: 'cash-5k', icon: '💰', name: 'Tiền mặt 5.000đ', cost: 80 },
  { id: 'cash-10k', icon: '💰', name: 'Tiền mặt 10.000đ', cost: 150 },
  { id: 'cash-20k', icon: '💵', name: 'Tiền mặt 20.000đ', cost: 250 },
  { id: 'cash-50k', icon: '💎', name: 'Tiền mặt 50.000đ', cost: 500 },
  { id: 'cash-100k', icon: '💎', name: 'Tiền mặt 100.000đ', cost: 900 },
  // Truyện tranh tuỳ chọn.
  { id: 'comic-vietnamese', icon: '📕', name: 'Truyện Việt tuỳ chọn', cost: 180 },
  { id: 'comic-choose', icon: '📚', name: 'Bộ truyện tranh tuỳ chọn', cost: 320 },
  { id: 'comic-manga', icon: '📖', name: 'Truyện manga tuỳ chọn', cost: 320 },
  // Sticker.
  { id: 'sticker-cute', icon: '✨', name: 'Sticker dễ thương', cost: 80 },
  { id: 'sticker-pack', icon: '🎨', name: 'Bộ sticker tuỳ chọn', cost: 180 },
  // Quần áo.
  { id: 'shirt-basic', icon: '👕', name: 'Áo thun tuỳ chọn', cost: 350 },
  { id: 'shirt-premium', icon: '🧥', name: 'Áo khoác tuỳ chọn', cost: 700 },
  { id: 'cap', icon: '🧢', name: 'Mũ/lát tuỳ chọn', cost: 250 },
  // Giày dép.
  { id: 'socks', icon: '🧦', name: 'Vớ tuỳ chọn', cost: 150 },
  { id: 'sandals', icon: '🩴', name: 'Dép tuỳ chọn', cost: 250 },
  { id: 'shoes-basic', icon: '👟', name: 'Giày tuỳ chọn', cost: 600 },
  { id: 'shoes-premium', icon: '🥾', name: 'Giày thể thao tuỳ chọn', cost: 900 },
];

// Nút thêm quà nhanh trong Telegram: [text, cost, icon, name, callback key].
export const REWARD_PRESETS = [
  ['💰 80', 80, '💰', 'Tiền mặt 5.000đ', 'p1'],
  ['💰 150', 150, '💰', 'Tiền mặt 10.000đ', 'p2'],
  ['💵 250', 250, '💵', 'Tiền mặt 20.000đ', 'p3'],
  ['💎 500', 500, '💎', 'Tiền mặt 50.000đ', 'p4'],
  ['📚 320', 320, '📚', 'Bộ truyện tranh tuỳ chọn', 'p5'],
  ['✨ 80', 80, '✨', 'Sticker dễ thương', 'p6'],
  ['👕 350', 350, '👕', 'Áo thun tuỳ chọn', 'p7'],
  ['👟 600', 600, '👟', 'Giày tuỳ chọn', 'p8'],
];
