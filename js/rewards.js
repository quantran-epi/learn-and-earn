// Danh mục quà cho nữ sinh lớp 9 Việt Nam. ID cố định để không mất lịch sử đơn.
// Quy ước: không trùng tên/id, xếp tăng dần theo giá, không quà người lớn
// (karaoke, rượu, đồ hiệu đắt) — đồ ăn vặt, đồ dễ thương, học tập, sách, thể thao nhẹ, công nghệ.
const CATALOG = [
  // Ăn vặt.
  { id: 'snack-combo', icon: '🍬', name: 'Combo bánh kẹo', cost: 50 },
  { id: 'banh-trang', icon: '🌯', name: 'Bánh tráng trộn', cost: 50 },
  { id: 'soda-can', icon: '🥤', name: 'Lon nước ngọt', cost: 55 },
  { id: 'icecream', icon: '🍦', name: 'Kem ly', cost: 60 },
  { id: 'bubble-tea', icon: '🧋', name: 'Trà sữa size L', cost: 70 },
  { id: 'banh-trang-nuong', icon: '🫓', name: 'Bánh tráng nướng', cost: 60 },
  { id: 'fried-chicken', icon: '🍗', name: 'Combo gà rán', cost: 130 },
  { id: 'fried-chicken-big', icon: '🍱', name: 'Gà rán cả nhà', cost: 250 },
  { id: 'dessert-set', icon: '🍰', name: 'Bánh ngọt tiệm', cost: 150 },

  // Tiền mặt.
  { id: 'cash-5k', icon: '🪙', name: 'Tiền mặt 20.000đ', cost: 50 },
  { id: 'cash-10k', icon: '💰', name: 'Tiền mặt 30.000đ', cost: 70 },
  { id: 'cash-20k', icon: '💵', name: 'Tiền mặt 50.000đ', cost: 100 },
  { id: 'cash-50k', icon: '💎', name: 'Tiền mặt 100.000đ', cost: 160 },
  { id: 'cash-100k', icon: '💠', name: 'Tiền mặt 200.000đ', cost: 300 },
  { id: 'cash-500k', icon: '👑', name: 'Tiền mặt 500.000đ', cost: 2000 },
  { id: 'cash-1500k', icon: '🏆', name: 'Tiền mặt 1.500.000đ', cost: 4500 },

  // Đồ dễ thương & trang trí.
  { id: 'sticker-pack', icon: '🎨', name: 'Bộ sticker trang trí', cost: 60 },
  { id: 'bookmark-set', icon: '🔖', name: 'Bộ bookmark dễ thương', cost: 60 },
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
  { id: 'book-stand', icon: '🔰', name: 'Giá đỡ sách chống gù', cost: 160 },
  { id: 'book-study', icon: '📘', name: 'Sách ôn thi tự chọn', cost: 150 },
  { id: 'backpack', icon: '🎒', name: 'Balo đi học', cost: 240 },
  { id: 'desk-lamp', icon: '💡', name: 'Đèn bàn học', cost: 280 },
  { id: 'calculator', icon: '🧮', name: 'Máy tính Casio fx-580', cost: 400 },

  // Sách truyện.
  { id: 'comic-vietnamese', icon: '📕', name: 'Truyện tranh Việt', cost: 80 },
  { id: 'novel-teen', icon: '📗', name: 'Sách văn học tuổi teen', cost: 120 },
  { id: 'comic-choose', icon: '🗃️', name: 'Bộ truyện tranh tuỳ chọn', cost: 130 },
  { id: 'comic-manga', icon: '📔', name: 'Truyện manga tuỳ chọn', cost: 130 },
  { id: 'sci-magazine', icon: '🗞️', name: 'Tạp chí khoa học 1 năm', cost: 200 },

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
  { id: 'yoga-mat', icon: '🧘', name: 'Thảm tập tại nhà', cost: 150 },
  { id: 'badminton', icon: '🏸', name: 'Vợt cầu lông', cost: 350 },
  { id: 'bicycle', icon: '🚲', name: 'Xe đạp đi học', cost: 3000 },

  // Đồ chơi & sưu tầm.
  { id: 'puzzle-500', icon: '🧩', name: 'Tranh ghép 500 mảnh', cost: 100 },
  { id: 'board-game', icon: '🎲', name: 'Board game gia đình', cost: 180 },
  { id: 'lego-set', icon: '🧱', name: 'Bộ xếp hình Lego', cost: 420 },

  // Công nghệ.
  { id: 'mouse-wireless', icon: '🖱️', name: 'Chuột máy tính không dây', cost: 250 },
  { id: 'headphones', icon: '🎼', name: 'Tai nghe có dây', cost: 300 },
  { id: 'powerbank', icon: '🔋', name: 'Pin dự phòng 10.000mAh', cost: 380 },
  { id: 'speaker-mini', icon: '🔊', name: 'Loa bluetooth mini', cost: 550 },
  { id: 'usb-mic', icon: '🎙️', name: 'Micro thu âm USB', cost: 620 },
  { id: 'earbuds', icon: '🎵', name: 'Tai nghe nhét tai', cost: 700 },
  { id: 'keyboard-mini', icon: '⌨️', name: 'Bàn phím cơ mini', cost: 800 },
  { id: 'wireless-mouse', icon: '🖲️', name: 'Chuột không dây cao cấp', cost: 900 },
  { id: 'mini-projector', icon: '📽️', name: 'Máy chiếu mini', cost: 1200 },
  { id: 'bluetooth-headset', icon: '🎧', name: 'Tai nghe chụp tai', cost: 1500 },
  { id: 'smartwatch', icon: '⌚', name: 'Đồng hồ thông minh', cost: 4000 },
  { id: 'tablet', icon: '📲', name: 'Máy tính bảng', cost: 6000 },
  { id: 'phone', icon: '📱', name: 'Điện thoại Samsung', cost: 9000 },

  // Quà vật phẩm chụp ảnh.
  { id: 'mini-camera', icon: '📷', name: 'Máy ảnh in ảnh mini', cost: 450 },

  // Quà tầm trung–cao (lấp khoảng giá để hộp lớn không dồn vào một món).
  { id: 'art-pro-set', icon: '🖌️', name: 'Bộ màu nước chuyên nghiệp', cost: 1150 },
  { id: 'blanket-set', icon: '🛏️', name: 'Bộ chăn gối dễ thương', cost: 1300 },
  { id: 'desk-fan', icon: '🌀', name: 'Quạt mini để bàn', cost: 1600 },
  { id: 'fashion-watch', icon: '🕰️', name: 'Đồng hồ thời trang', cost: 1800 },
  { id: 'cotton-blanket', icon: '🧣', name: 'Khăn quàng mùa đông', cost: 2200 },
  { id: 'study-chair', icon: '🪑', name: 'Ghế tựa học tập', cost: 2500 },
  { id: 'exam-book-set', icon: '📦', name: 'Combo sách ôn thi 3 môn', cost: 2800 },
  { id: 'study-desk', icon: '🗄️', name: 'Kệ sách mini', cost: 3500 },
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
  ['🍿 50', 50, '🍿', 'Combo bánh kẹo', 'p5'],
  ['🧋 70', 70, '🧋', 'Trà sữa size L', 'p6'],
  ['🍗 130', 130, '🍗', 'Combo gà rán', 'p7'],
  ['🎨 60', 60, '🎨', 'Bộ sticker trang trí', 'p8'],
  ['📒 90', 90, '📒', 'Bộ vở + bút đẹp', 'p9'],
  ['📚 130', 130, '📚', 'Bộ truyện tranh tuỳ chọn', 'p10'],
  ['🎒 240', 240, '🎒', 'Balo đi học', 'p11'],
  ['🧮 400', 400, '🧮', 'Máy tính Casio fx-580', 'p12'],
  ['👕 180', 180, '👕', 'Áo thun tuỳ chọn', 'p13'],
  ['👟 260', 260, '👟', 'Giày thể thao', 'p14'],
  ['🧸 200', 200, '🧸', 'Gấu bông ôm', 'p15'],
  ['🏸 350', 350, '🏸', 'Vợt cầu lông', 'p16'],
  ['🎧 300', 300, '🎧', 'Tai nghe có dây', 'p17'],
  ['📷 450', 450, '📷', 'Máy ảnh in ảnh mini', 'p18'],
  ['👑 2000', 2000, '👑', 'Tiền mặt 500.000đ', 'p20'],
  ['👑 4500', 4500, '👑', 'Tiền mặt 1.500.000đ', 'p21'],
  ['⌚ 4000', 4000, '⌚', 'Đồng hồ thông minh', 'p22'],
  ['📱 9000', 9000, '📱', 'Điện thoại Samsung', 'p23'],
];
