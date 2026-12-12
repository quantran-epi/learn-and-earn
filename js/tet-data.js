// Sự kiện Tết — "Phiên Chợ Cuối Năm".
// Server (scripts/local-state.mjs) và trang chơi cùng import file này, y như
// event-pools.js: bộ câu server chấm và bộ câu UI hiện là MỘT, client không chọn được.
// Sếp chốt 2026-12-11: câu đố CHỈ Toán + Tiếng Anh (không Vật lý, không câu kiến thức Tết).
// Sếp chốt 2026-12-11 (lần 2): chọn 1 TRONG 3 mâm cỗ, mỗi mâm 200 vàng, chọn 1 lần.
import { STEPS } from './content.js';

/* ---------------- kinh tế ---------------- */
export const TET_COIN_PER_QUESTION = 5;   // vàng mỗi câu đúng
export const TET_NPC_BONUS = 20;          // thưởng lần đầu xong 1 NPC (15→20: sai 3 câu vẫn đủ mua mâm)
export const TET_QUESTIONS = 4;           // số câu mỗi NPC

/* ---------------- 3 mâm cỗ: mỗi mâm đúng 200 vàng ---------------- */
// Giá theo chợ miền Bắc, làm tròn để tính nhẩm. Cùng id món = cùng giá ở mọi mâm.
export const TET_TRAYS = [
  {
    id: 'tray-1', name: 'Mâm Tất Niên miền Bắc',
    sub: 'Truyền thống, cân bằng', total: 200,
    story: 'Bà Tư kể chuyện Lang Liêu: bánh chưng vuông tượng trưng cho đất, gói lá dong buộc lạt hai chiều.',
    dishes: [
      { id: 'banh-chung', name: 'Bánh chưng', icon: '🥮', cost: 40 },
      { id: 'ga-luoc', name: 'Gà luộc', icon: '🍗', cost: 35 },
      { id: 'gio-lua', name: 'Giò lụa', icon: '🌭', cost: 25 },
      { id: 'thit-dong', name: 'Thịt đông', icon: '🍖', cost: 25 },
      { id: 'nem-ran', name: 'Nem rán', icon: '🥟', cost: 20 },
      { id: 'canh-mang', name: 'Canh măng', icon: '🍲', cost: 20 },
      { id: 'xoi-gap', name: 'Xôi gấp', icon: '🍙', cost: 15 },
      { id: 'dua-hanh', name: 'Dưa hành', icon: '🥬', cost: 10 },
      { id: 'hanh-muoi', name: 'Hành muối', icon: '🧅', cost: 10 },
    ],
  },
  {
    id: 'tray-2', name: 'Mâm Đoàn Viên',
    sub: 'Nhiều món nhỏ, sum họp', total: 200,
    story: 'Cả nhà quây quần đêm 30, mỗi người góp một món nhỏ — mâm đầy mà ấm.',
    dishes: [
      { id: 'banh-tet', name: 'Bánh tét', icon: '🍥', cost: 35 },
      { id: 'thit-kho-trung', name: 'Thịt kho trứng', icon: '🥘', cost: 35 },
      { id: 'ga-luoc', name: 'Gà luộc', icon: '🍗', cost: 35 },
      { id: 'cha-gio', name: 'Chả giò', icon: '🌯', cost: 20 },
      { id: 'xoi-vo', name: 'Xôi vò', icon: '🍚', cost: 20 },
      { id: 'dua-gia', name: 'Dưa giá', icon: '🥗', cost: 15 },
      { id: 'canh-bi', name: 'Canh bí', icon: '🍲', cost: 15 },
      { id: 'cu-kieu', name: 'Củ kiệu', icon: '🧄', cost: 15 },
      { id: 'dua-hanh', name: 'Dưa hành', icon: '🥬', cost: 10 },
    ],
  },
  {
    id: 'tray-3', name: 'Mâm Cúng Ông Bà',
    sub: 'Mâm ngũ quả và lễ vật', total: 200,
    story: 'Tưởng nhớ tổ tiên: mâm ngũ quả, hương đèn và chén rượu nếp đặt lên bàn thờ ngày Tết.',
    dishes: [
      { id: 'banh-chung', name: 'Bánh chưng', icon: '🥮', cost: 40 },
      { id: 'ga-cung', name: 'Gà cúng', icon: '🍗', cost: 40 },
      { id: 'mam-ngu-qua', name: 'Mâm ngũ quả', icon: '🍊', cost: 30 },
      { id: 'xoi-gac', name: 'Xôi gấc', icon: '🍙', cost: 25 },
      { id: 'gio-cha', name: 'Giò chả', icon: '🌭', cost: 25 },
      { id: 'ruou-nep', name: 'Rượu nếp', icon: '🍶', cost: 20 },
      { id: 'huong-den', name: 'Hương đèn', icon: '🕯️', cost: 10 },
      { id: 'banh-keo', name: 'Bánh kẹo', icon: '🍬', cost: 10 },
    ],
  },
];
export const TET_TRAY_IDS = TET_TRAYS.map((t) => t.id);
export const TET_TRAY_TOTAL = 200;
export const tetTray = (id) => TET_TRAYS.find((t) => t.id === String(id || '')) || null;

// Danh mục món duy nhất (món trùng id giữa các mâm chỉ tính 1 lần).
export const TET_DISHES = (() => {
  const seen = {};
  const out = [];
  TET_TRAYS.forEach((t) => t.dishes.forEach((d) => {
    if (!seen[d.id]) { seen[d.id] = true; out.push(d); }
  }));
  return out;
})();
export const TET_DISH_IDS = TET_DISHES.map((d) => d.id);
// Món có thuộc mâm không — server dùng để chặn mua chéo mâm.
export const tetDishInTray = (trayId, dishId) => {
  const t = tetTray(trayId);
  return !!t && t.dishes.some((d) => d.id === String(dishId || ''));
};

/* ---------------- 6 NPC ---------------- */
// Thứ tự id là thứ tự bàn hàng trong cảnh — đừng đổi.
// 4 câu/NPC × 6 = 24 câu đúng tối đa = 120 vàng; + 20×6 thưởng = 120 ⇒ thu tối đa 240.
export const TET_NPCS = [
  {
    id: 'ba-tu', name: 'Bà Tư', stall: 'Gánh bánh', sells: ['banh-chung', 'xoi-gap'],
    story: 'Bánh chưng vuông vì Lang Liêu muốn tượng trưng cho đất. Gói trong lá dong, buộc lạt hai chiều.',
  },
  {
    id: 'cu-do', name: 'Cụ Đồ', stall: 'Hàng câu đối', sells: [],
    story: 'Ba chữ hay viết dịp Tết: Phúc (phúc lành), Lộc (lộc trời cho), Thọ (sống lâu).',
  },
  {
    id: 'co-hanh', name: 'Cô Hạnh', stall: 'Hàng đào', sells: [],
    story: 'Miền Bắc chơi đào vì đào nở đúng Tết; miền Nam chơi mai vì mai chịu nóng tốt hơn.',
  },
  {
    id: 'chu-bay', name: 'Chú Bảy', stall: 'Hàng thịt', sells: ['gio-lua', 'nem-ran', 'gio-cha'],
    story: 'Nem phải gói chặt tay, buộc lỏng thì khi rán bung hết. Giò thì chặt nhuyễn rồi gói chặt hơn nữa.',
  },
  {
    id: 'anh-tam', name: 'Anh Tám', stall: 'Hàng gà', sells: ['ga-luoc', 'ga-cung', 'thit-dong', 'thit-kho-trung'],
    story: 'Gà cúng chọn gà trống thiến, mào đỏ tươi. Thịt đông nổi là vì trời lạnh làm mỡ đặc lại.',
  },
  {
    id: 'be-na', name: 'Bé Na', stall: 'Gánh rau', sells: ['hanh-muoi', 'dua-hanh', 'canh-mang', 'dua-gia', 'cu-kieu', 'canh-bi'],
    story: 'Cả nhà ngồi bóc hành đêm 29, nước mắt chảy vì cay mà vẫn cười.',
  },
];
export const TET_NPC_IDS = TET_NPCS.map((n) => n.id);
export const tetNpc = (id) => TET_NPCS.find((n) => n.id === String(id || '')) || null;

/* ---------------- bộ câu: CHỈ Toán + Tiếng Anh ---------------- */
const TET_POOL = STEPS.math.concat(STEPS.english);
export const TET_SET_COUNT = 4;           // mỗi NPC 4 câu

// Mỗi NPC lấy 4 câu từ 1 bài đủ 4 câu trở lên, lệch nhau để 6 NPC không trùng bài.
const TET_FULL = TET_POOL.filter((s) => (s.questions || []).length >= TET_SET_COUNT);
export const tetSet = (npcId) => {
  const i = TET_NPC_IDS.indexOf(String(npcId || ''));
  if (i < 0) return [];
  const lesson = TET_FULL[(i * 17 + 5) % TET_FULL.length];
  return lesson.questions.slice(0, TET_SET_COUNT);
};

// Dạng gọn cho UI — sinh từ chính bộ server chấm nên không thể lệch câu.
export const tetQuiz = (npcId) => tetSet(npcId).map((q) => ({
  id: q.id, q: q.q, options: q.options, answer: q.answer, why: q.why,
}));

/* ---------------- vàng tính ở server ---------------- */
// Chỉ tính vàng cho câu ĐÚNG, cộng thưởng lần đầu xong NPC. Không phạt câu sai.
export const tetCoinsFor = (correct, firstTime) =>
  Math.max(0, Math.round(correct) * TET_COIN_PER_QUESTION + (firstTime ? TET_NPC_BONUS : 0));

// Tổng vàng có thể kiếm: 24 câu × 5 + 6 × 20 = 240 ≥ 200 (sai 8 câu vẫn đủ; sai 9 mới thiếu).
export const TET_MAX_COINS = TET_NPCS.length * (TET_QUESTIONS * TET_COIN_PER_QUESTION + TET_NPC_BONUS);

// Món hợp lệ để mua (tra trên toàn bộ 3 mâm).
export const tetDish = (id) => TET_DISHES.find((d) => d.id === String(id || '')) || null;
