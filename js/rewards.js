// Danh mục quà cho học sinh lớp 9 Việt Nam (12–14 tuổi), cả nam lẫn nữ.
// ID cố định để không mất lịch sử đơn; chỉ thêm mới, không đổi id cũ.
// Nguyên tắc: đồ ăn vặt, đồ dùng học tập, sách truyện, quần áo, thể thao, đồ chơi,
// công nghệ phổ thông. Không quà người lớn (rượu, karaoke, hàng hiệu đắt).
// Một số món có biến thể số lượng: 1 cuốn / bộ 3 cuốn / bộ 5 cuốn truyện.
// Mỗi món thuộc một tầng cấp: xem js/levels.js — giá càng cao càng cần chăm chỉ hơn.
const CATALOG = [
  // Ăn vặt.
  { id: 'snack-combo', icon: '🍬', name: 'Combo bánh kẹo', cost: 50 },
  { id: 'banh-trang', icon: '🌯', name: 'Bánh tráng trộn', cost: 50 },
  { id: 'tra-chanh', icon: '🍋', name: 'Ly trà chanh', cost: 50 },
  { id: 'soda-can', icon: '🥤', name: 'Lon nước ngọt', cost: 55 },
  { id: 'icecream', icon: '🍦', name: 'Kem ly', cost: 60 },
  { id: 'banh-trang-nuong', icon: '🫓', name: 'Bánh tráng nướng', cost: 60 },
  { id: 'bubble-tea', icon: '🧋', name: 'Trà sữa size L', cost: 70 },
  { id: 'pizza', icon: '🍕', name: 'Pizza mini', cost: 80 },
  { id: 'fried-chicken', icon: '🍗', name: 'Gà rán Jollibee', cost: 130 },
  { id: 'dessert-set', icon: '🍰', name: 'Bánh gato', cost: 150 },

  // Tiền mặt để tự mua món mình thích.
  { id: 'cash-5k', icon: '🪙', name: 'Tiền mặt 20.000đ', cost: 50 },
  { id: 'cash-10k', icon: '💰', name: 'Tiền mặt 30.000đ', cost: 70 },
  { id: 'cash-20k', icon: '💵', name: 'Tiền mặt 50.000đ', cost: 100 },
  { id: 'cash-50k', icon: '💎', name: 'Tiền mặt 100.000đ', cost: 160 },
  { id: 'cash-100k', icon: '💠', name: 'Tiền mặt 200.000đ', cost: 300 },
  { id: 'cash-250k', icon: '💍', name: 'Tiền mặt 250.000đ', cost: 380 },
  { id: 'cash-500k', icon: '👑', name: 'Tiền mặt 500.000đ', cost: 5000 },
  { id: 'cash-1500k', icon: '🏆', name: 'Tiền mặt 1.500.000đ', cost: 16400, tierOnly: true, minDays: 90 },

  // Đồ dễ thương & sưu tầm nhỏ.
  { id: 'sticker-pack', icon: '🎨', name: 'Bộ sticker trang trí', cost: 60 },
  { id: 'bookmark-set', icon: '🔖', name: 'Bộ bookmark dễ thương', cost: 60 },
  { id: 'keychain-pair', icon: '🔗', name: 'Móc khoá đôi', cost: 70 },
  { id: 'hair-clips', icon: '🎀', name: 'Set kẹp tóc xinh', cost: 70 },
  { id: 'scrunchies', icon: '💮', name: 'Bộ buộc tóc vải', cost: 80 },
  { id: 'nail-kit', icon: '💅', name: 'Bộ sơn móng mini', cost: 120 },
  { id: 'plush-mini', icon: '🐰', name: 'Thú bông mini', cost: 130 },
  { id: 'photo-print', icon: '📸', name: 'Album ảnh in polaroid', cost: 150 },
  { id: 'jewelry-set', icon: '💗', name: 'Set vòng tay dễ thương', cost: 170 },
  { id: 'teddy', icon: '🧸', name: 'Gấu bông ôm', cost: 200 },

  // Đồ học tập.
  { id: 'flashcard-set', icon: '🗂️', name: 'Bộ flashcard tự làm', cost: 80 },
  { id: 'geometry-set', icon: '📐', name: 'Bộ compa thước kẻ', cost: 85 },
  { id: 'notebook-set', icon: '📒', name: 'Bộ vở + bút đẹp', cost: 90 },
  { id: 'color-pen', icon: '🖍️', name: 'Hộp bút màu 24 cây', cost: 95 },
  { id: 'fountain-pen', icon: '🖊️', name: 'Bút máy luyện chữ', cost: 110 },
  { id: 'pencil-case', icon: '✏️', name: 'Hộp bút đa năng', cost: 130 },
  { id: 'book-study', icon: '📘', name: 'Sách ôn thi tự chọn', cost: 150 },
  { id: 'backpack', icon: '🎒', name: 'Balo đi học', cost: 240 },
  { id: 'desk-lamp', icon: '💡', name: 'Đèn bàn học', cost: 280 },
  { id: 'calculator', icon: '🧮', name: 'Máy tính Casio fx-580', cost: 400 },

  // Sách truyện — có bản 1 cuốn, bộ 3, bộ 5.
  { id: 'comic-vietnamese', icon: '📕', name: 'Truyện tranh (1 cuốn)', cost: 80 },
  { id: 'novel-teen', icon: '📗', name: 'Tiểu thuyết (1 cuốn)', cost: 150 },
  { id: 'comic-choose', icon: '🗃️', name: 'Bộ 3 cuốn truyện tranh', cost: 210 },
  { id: 'skill-book', icon: '📖', name: 'Sách kỹ năng sống tuổi teen', cost: 250 },
  { id: 'comic-set-5', icon: '📦', name: 'Bộ 5 cuốn truyện tranh', cost: 320 },

  // Quần áo & phụ kiện.
  { id: 'socks', icon: '🧦', name: 'Vớ dễ thương', cost: 60 },
  { id: 'cap', icon: '🧢', name: 'Mũ lưỡi trai', cost: 120 },
  { id: 'sandals', icon: '🩴', name: 'Dép tuỳ chọn', cost: 120 },
  { id: 'tote-bag', icon: '👜', name: 'Túi tote đi học', cost: 150 },
  { id: 'shirt-basic', icon: '👕', name: 'Áo thun tuỳ chọn', cost: 180 },
  { id: 'shoes-basic', icon: '👟', name: 'Giày thể thao', cost: 260 },
  { id: 'dress', icon: '👗', name: 'Váy/áo sơ mi tuỳ chọn', cost: 300 },
  { id: 'shirt-premium', icon: '🧥', name: 'Áo khoác tuỳ chọn', cost: 320 },

  // Thể thao & sức khoẻ.
  { id: 'jump-rope', icon: '🪢', name: 'Dây nhảy thể dục', cost: 70 },
  { id: 'rubik', icon: '🧊', name: 'Rubik 3x3', cost: 90 },
  { id: 'yoga-mat', icon: '🧘', name: 'Thảm tập tại nhà', cost: 150 },
  { id: 'badminton', icon: '🏸', name: 'Vợt cầu lông', cost: 350 },
  { id: 'bicycle', icon: '🚲', name: 'Xe đạp đi học', cost: 5000 },

  // Đồ chơi & sưu tầm.
  { id: 'puzzle-500', icon: '🧩', name: 'Tranh ghép 500 mảnh', cost: 100 },
  { id: 'board-game', icon: '🎲', name: 'Board game gia đình', cost: 180 },
  { id: 'trading-cards', icon: '🃏', name: 'Bộ bài sưu tầm', cost: 250 },
  { id: 'lego-set', icon: '🧱', name: 'Bộ xếp hình Lego', cost: 550 },

  // Âm nhạc & sáng tạo.
  { id: 'ukelele', icon: '🎸', name: 'Ukulele tập chơi', cost: 550 },
  { id: 'art-pro-set', icon: '🖌️', name: 'Bộ màu nước chuyên nghiệp', cost: 1600 },

  // Công nghệ phổ thông.
  { id: 'mini-camera', icon: '📷', name: 'Máy ảnh in ảnh mini', cost: 550 },
  { id: 'mouse-wireless', icon: '🖱️', name: 'Chuột máy tính không dây', cost: 250 },
  { id: 'headphones', icon: '🎼', name: 'Tai nghe có dây', cost: 300 },
  { id: 'powerbank', icon: '🔋', name: 'Pin dự phòng 10.000mAh', cost: 380 },
  { id: 'speaker-mini', icon: '🔊', name: 'Loa bluetooth mini', cost: 550 },
  { id: 'usb-mic', icon: '🎙️', name: 'Micro thu âm USB', cost: 620 },
  { id: 'earbuds', icon: '🎵', name: 'Tai nghe nhét tai', cost: 700 },
  { id: 'keyboard-mini', icon: '⌨️', name: 'Bàn phím cơ mini', cost: 800 },
  { id: 'wireless-mouse', icon: '🖲️', name: 'Chuột không dây cao cấp', cost: 1600 },
  { id: 'mini-projector', icon: '📽️', name: 'Máy chiếu mini', cost: 16400, minDays: 90 },
  { id: 'bluetooth-headset', icon: '🎧', name: 'Tai nghe chụp tai', cost: 2350 },
  { id: 'smartwatch', icon: '⌚', name: 'Đồng hồ thông minh', cost: 6700 },
  { id: 'tablet', icon: '👟', name: 'Giày thể thao chính hãng', cost: 19100, tierOnly: true, minDays: 105 },
  { id: 'phone', icon: '🏞️', name: 'Vé du lịch Sapa', cost: 20760, tierOnly: true, minDays: 120 },
  // Quà tối thượng (sếp 2026-12-20): bí ẩn tới khi mở đủ 5 mảnh ghép (mỗi nhiệm vụ tháng 1 mảnh).
  { id: 'phone-pro', icon: '📱', name: 'Điện thoại Samsung', cost: 63000, tierOnly: true, minDays: 120, minStreak: 90, ultra: true },
  // Quà tầm trung–cao (lấp khoảng giá để hộp lớn không dồn vào một món).
  { id: 'blanket-set', icon: '🛏️', name: 'Bộ chăn gối dễ thương', cost: 1600 },
  { id: 'desk-fan', icon: '🌀', name: 'Quạt mini để bàn', cost: 5000 },
  { id: 'fashion-watch', icon: '🕰️', name: 'Đồng hồ thời trang', cost: 5000 },
  { id: 'cotton-blanket', icon: '🧣', name: 'Khăn quàng mùa đông', cost: 400 },
  { id: 'study-chair', icon: '🪑', name: 'Ghế tựa học tập', cost: 5000 },
  { id: 'study-desk', icon: '🗄️', name: 'Kệ sách mini', cost: 6700 },
  { id: 'concert-ticket', icon: '🎤', name: 'Vé concert âm nhạc', cost: 16400, tierOnly: true, minDays: 90 },
  // Lấp khoảng trống giá (đo 2026-12-05): 1.600→5.000, 5.000→6.700, 8.650→16.400.
  // minDays giữ đúng mốc khoá, vì trần cấp không đủ phân biệt các dải này.
  { id: 'raincoat', icon: '☂️', name: 'Áo mưa đi học', cost: 3000, minDays: 45 },
  { id: 'posture-bag', icon: '🎒', name: 'Balo chống gù lưng', cost: 3750, minDays: 45 },
  { id: 'gaming-headset', icon: '🎮', name: 'Tai nghe gaming', cost: 4500, minDays: 45 },
  { id: 'mini-bakery', icon: '🥞', name: 'Máy làm bánh mini', cost: 5350, minDays: 60 },
  { id: 'sport-watch', icon: '⌚', name: 'Đồng hồ thể thao', cost: 6700, minDays: 75 },
  { id: 'speaker-pro', icon: '🔊', name: 'Loa bluetooth xịn', cost: 7600, minDays: 75 },
  { id: 'ergo-chair', icon: '🪑', name: 'Ghế công thái học', cost: 8350, minDays: 75 },
  { id: 'handheld', icon: '🕹️', name: 'Máy chơi game cầm tay', cost: 8650, minDays: 100 },
  { id: 'camera-mini-pro', icon: '📷', name: 'Máy ảnh mini xịn', cost: 9900, minDays: 100 },
  { id: 'earbuds-pro', icon: '🎧', name: 'Tai nghe chụp tai cao cấp', cost: 11150, minDays: 100 },
  { id: 'scooter', icon: '🛴', name: 'Xe trượt scooter', cost: 13500, minDays: 100 },
];

// Hộp quà bí ẩn: xem js/mystery-box.js cho logic quay và các mức hộp.
import { MYSTERY_BOXES } from './mystery-box.js';
export { MYSTERY_BOXES, diligenceStage, rollMysteryBox } from './mystery-box.js';

export const DEFAULT_REWARDS = [
  ...CATALOG,
  ...MYSTERY_BOXES.map(({ id, icon, name, cost }) => ({ id, icon, name, cost, mystery: true })),
].sort((a, b) => a.cost - b.cost);

// Nút thêm quà nhanh trong Telegram: [text, cost, icon, name, callback key].
// Mỗi preset phải khớp đúng cost + name trong danh mục (selftest kiểm tra).
// Câu khích lệ hiện khi điểm danh / được admin tặng điểm. Admin xem/sửa/xoá qua bot.
export const DEFAULT_CHEERS = [
  'Học đều mỗi ngày, giỏi hơn hôm qua một chút là đủ!',
  'Bạn đang đi đúng đường rồi, cố lên nhé!',
  'Kiên trì là siêu năng lực — và bạn đang có nó!',
  'Hôm nay học một bài, mai lại gần ước mơ hơn!',
  'Mỗi ngày một chút, ba tháng sau bạn sẽ tự hào về chính mình!',
  'Có người luôn nghĩ tới bạn và tin bạn làm được!',
  'Điểm nhỏ, động lực lớn — học tiếp nha!',
  'Cố gắng của bạn có người nhìn thấy đó!',
];

export const REWARD_PRESETS = [
  ['💰 50', 50, '💰', 'Tiền mặt 20.000đ', 'p1'],
  ['💰 70', 70, '💰', 'Tiền mặt 30.000đ', 'p2'],
  ['💵 100', 100, '💵', 'Tiền mặt 50.000đ', 'p3'],
  ['💎 160', 160, '💎', 'Tiền mặt 100.000đ', 'p4'],
  ['🍬 50', 50, '🍬', 'Combo bánh kẹo', 'p5'],
  ['🧋 70', 70, '🧋', 'Trà sữa size L', 'p6'],
  ['🍗 130', 130, '🍗', 'Gà rán Jollibee', 'p7'],
  ['🎨 60', 60, '🎨', 'Bộ sticker trang trí', 'p8'],
  ['📒 90', 90, '📒', 'Bộ vở + bút đẹp', 'p9'],
  ['📕 80', 80, '📕', 'Truyện tranh (1 cuốn)', 'p10'],
  ['📚 320', 320, '📚', 'Bộ 5 cuốn truyện tranh', 'p11'],
  ['🎒 240', 240, '🎒', 'Balo đi học', 'p12'],
  ['🧮 400', 400, '🧮', 'Máy tính Casio fx-580', 'p13'],
  ['👕 180', 180, '👕', 'Áo thun tuỳ chọn', 'p14'],
  ['👟 260', 260, '👟', 'Giày thể thao', 'p15'],
  ['🧸 200', 200, '🧸', 'Gấu bông ôm', 'p16'],
  ['🏸 350', 350, '🏸', 'Vợt cầu lông', 'p17'],
  ['🎼 300', 300, '🎼', 'Tai nghe có dây', 'p18'],
  ['📷 550', 550, '📷', 'Máy ảnh in ảnh mini', 'p20'],
  ['👑 5000', 5000, '👑', 'Tiền mặt 500.000đ', 'p21'],
  ['👑 16400', 16400, '👑', 'Tiền mặt 1.500.000đ', 'p22'],
  ['⌚ 6700', 6700, '⌚', 'Đồng hồ thông minh', 'p23'],
  ['🏞️ 20760', 20760, '🏞️', 'Vé du lịch Sapa', 'p24'],
];
