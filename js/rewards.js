// Danh mục quà mặc định. ID cố định để không ảnh hưởng đơn đã đổi.
// Mức điểm: 60 (~4 bài) → 120 (~8 bài) → 200 (~13 bài) → 320 (~20 bài) → 500 (~30 bài).
export const DEFAULT_REWARDS = [
  { id: 'sticker-star', icon: '⭐', name: 'Huy hiệu Ngôi sao', cost: 60 },
  { id: 'sticker-rocket', icon: '🚀', name: 'Huy hiệu Tên lửa', cost: 120 },
  { id: 'theme-mint', icon: '🌿', name: 'Theme Bạc hà', cost: 120 },
  { id: 'theme-sunset', icon: '🌅', name: 'Theme Hoàng hôn', cost: 200 },
  { id: 'crown', icon: '👑', name: 'Vương miện Thủ khoa', cost: 320 },
  { id: 'pet-dragon', icon: '🐲', name: 'Bạn đồng hành Rồng con', cost: 500 },
  { id: 'comic-choose', icon: '📚', name: 'Bộ truyện tranh tuỳ chọn', cost: 320 },
  { id: 'comic-manga', icon: '📖', name: 'Truyện manga tuỳ chọn', cost: 320 },
  { id: 'comic-vietnamese', icon: '📕', name: 'Truyện Việt tuỳ chọn', cost: 200 },
  { id: 'cash-10k', icon: '💰', name: 'Quà tiền mặt 10.000đ', cost: 150 },
  { id: 'cash-20k', icon: '💵', name: 'Quà tiền mặt 20.000đ', cost: 250 },
  { id: 'cash-50k', icon: '💎', name: 'Quà tiền mặt 50.000đ', cost: 500 },
];

// Nút thêm quà nhanh trong Telegram: [text, cost, icon, name, callback key].
export const REWARD_PRESETS = [
  ['⭐ 60', 60, '⭐', 'Huy hiệu Ngôi sao', 'p1'],
  ['🚀 120', 120, '🚀', 'Huy hiệu Tên lửa', 'p2'],
  ['📚 320', 320, '📚', 'Bộ truyện tranh tuỳ chọn', 'p3'],
  ['📖 320', 320, '📖', 'Truyện manga tuỳ chọn', 'p4'],
  ['💰 150', 150, '💰', 'Quà tiền mặt 10.000đ', 'p5'],
  ['💵 250', 250, '💵', 'Quà tiền mặt 20.000đ', 'p6'],
  ['💎 500', 500, '💎', 'Quà tiền mặt 50.000đ', 'p7'],
];
