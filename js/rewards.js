// Danh mục quà mặc định. ID cố định để không ảnh hưởng đơn đã đổi.
// ID cash-* giữ nguyên dù tên mệnh giá mới (ponytail: đổi id sẽ mất lịch sử đơn cũ).
// Thang điểm: rẻ 60-150 (~3-8 bài) · trung 180-400 (~9-20 bài) · cao 500-1000 (~25-50 bài).
export const DEFAULT_REWARDS = [
  // Tiền mặt: mệnh giá càng lớn thì mốc điểm càng cao.
  { id: 'cash-5k', icon: '💰', name: 'Tiền mặt 10.000đ', cost: 100 },
  { id: 'cash-10k', icon: '💰', name: 'Tiền mặt 20.000đ', cost: 180 },
  { id: 'cash-20k', icon: '💵', name: 'Tiền mặt 50.000đ', cost: 300 },
  { id: 'cash-50k', icon: '💎', name: 'Tiền mặt 100.000đ', cost: 500 },
  { id: 'cash-100k', icon: '💎', name: 'Tiền mặt 200.000đ', cost: 900 },
  // Truyện tranh tuỳ chọn.
  { id: 'comic-vietnamese', icon: '📕', name: 'Truyện Việt tuỳ chọn', cost: 200 },
  { id: 'comic-choose', icon: '📚', name: 'Bộ truyện tranh tuỳ chọn', cost: 350 },
  { id: 'comic-manga', icon: '📖', name: 'Truyện manga tuỳ chọn', cost: 350 },
  // Sticker.
  { id: 'sticker-cute', icon: '✨', name: 'Sticker dễ thương', cost: 60 },
  { id: 'sticker-pack', icon: '🎨', name: 'Bộ sticker tuỳ chọn', cost: 150 },
  // Quần áo.
  { id: 'shirt-basic', icon: '👕', name: 'Áo thun tuỳ chọn', cost: 400 },
  { id: 'shirt-premium', icon: '🧥', name: 'Áo khoác tuỳ chọn', cost: 700 },
  { id: 'cap', icon: '🧢', name: 'Mũ/lát tuỳ chọn', cost: 250 },
  // Giày dép.
  { id: 'socks', icon: '🧦', name: 'Vớ tuỳ chọn', cost: 100 },
  { id: 'sandals', icon: '🩴', name: 'Dép tuỳ chọn', cost: 250 },
  { id: 'shoes-basic', icon: '👟', name: 'Giày tuỳ chọn', cost: 650 },
  { id: 'shoes-premium', icon: '🥾', name: 'Giày thể thao tuỳ chọn', cost: 1000 },
];

// Nút thêm quà nhanh trong Telegram: [text, cost, icon, name, callback key].
export const REWARD_PRESETS = [
  ['💰 100', 100, '💰', 'Tiền mặt 10.000đ', 'p1'],
  ['💰 180', 180, '💰', 'Tiền mặt 20.000đ', 'p2'],
  ['💵 300', 300, '💵', 'Tiền mặt 50.000đ', 'p3'],
  ['💎 500', 500, '💎', 'Tiền mặt 100.000đ', 'p4'],
  ['📚 350', 350, '📚', 'Bộ truyện tranh tuỳ chọn', 'p5'],
  ['✨ 60', 60, '✨', 'Sticker dễ thương', 'p6'],
  ['👕 400', 400, '👕', 'Áo thun tuỳ chọn', 'p7'],
  ['👟 650', 650, '👟', 'Giày tuỳ chọn', 'p8'],
];
