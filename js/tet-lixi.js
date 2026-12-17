// Bao lì xì trong Phiên Chợ Cuối Năm. Server và trang chơi dùng CHUNG file này
// (cùng kiểu với js/tet-data.js): bảng quà và cách quay nằm ở đây, client chỉ hiện.
//
// Sếp chốt 2026-12-11, hạ ~50% 2026-12-17: mỗi bao một lần/sự kiện, phần thưởng < 80 điểm, càng cao càng hiếm,
// có thể ra tiền mặt, ra điểm game, hoặc rỗng. Bao đặt trên quầy / cây đào / trong thúng,
// KHÔNG rải dưới đất.
//
// Quay tất định từ (userId, mốc bật sự kiện, số thứ tự bao): mở lại app không quay lại được,
// và client không thể chọn kết quả.

export const TET_LIXI_COUNT = 12;   // đúng bằng số bao dựng trong cảnh (js/tet-market.js)

// kind 'xp'   → cộng thẳng điểm game (xp)
// kind 'gift' → tạo đơn quà thật lấy từ danh mục rewards.js (mệnh giá < 300 điểm)
export const TET_LIXI_OFFERS = {
  'cash-5k': { icon: '🪙', name: 'Tiền mặt 20.000đ' },
  'cash-10k': { icon: '💰', name: 'Tiền mặt 30.000đ' },
  'cash-20k': { icon: '💵', name: 'Tiền mặt 50.000đ' },
  'cash-50k': { icon: '💎', name: 'Tiền mặt 100.000đ' },
};

// Trọng số (không cần cộng đủ 100): xác suất = w / tổng.
// Xếp thấp → cao; quà tiền mặt hiếm nhất, mệnh giá càng lớn càng hiếm.
// EV ≈ 3,2 điểm/bao ⇒ cả 12 bao ~38 điểm, vẫn dưới thưởng đủ mâm (+150) nên không lạm phát.
export const TET_LIXI_TABLE = [
  { w: 2000, kind: 'empty' },                 // ~31% bao rỗng
  { w: 2600, kind: 'xp', amount: 3 },
  { w: 1000, kind: 'xp', amount: 5 },
  { w: 400, kind: 'xp', amount: 8 },
  { w: 180, kind: 'xp', amount: 10 },
  { w: 90, kind: 'xp', amount: 15 },
  { w: 35, kind: 'xp', amount: 20 },
  { w: 14, kind: 'xp', amount: 25 },
  { w: 6, kind: 'xp', amount: 35 },
  { w: 2, kind: 'xp', amount: 50 },
  { w: 1, kind: 'xp', amount: 75 },
  { w: 60, kind: 'gift', offer: 'cash-5k' },
  { w: 30, kind: 'gift', offer: 'cash-10k' },
  { w: 12, kind: 'gift', offer: 'cash-20k' },
  { w: 4, kind: 'gift', offer: 'cash-50k' },
];
export const TET_LIXI_WEIGHT = TET_LIXI_TABLE.reduce((n, o) => n + o.w, 0);

// FNV-1a 32-bit: nhanh, tất định, không cần thư viện.
function hash32(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

// seed: ví dụ `${userId}|${events.tet.on}|${index}`. Trả 1 dòng trong TET_LIXI_TABLE.
export function tetLixiRoll(seed) {
  let roll = hash32(String(seed)) % TET_LIXI_WEIGHT;
  for (const o of TET_LIXI_TABLE) { roll -= o.w; if (roll < 0) return o; }
  return TET_LIXI_TABLE[0];
}

export const tetLixiOffer = (id) => TET_LIXI_OFFERS[id] || null;
export const tetLixiIndexOk = (n) => Number.isInteger(n) && n >= 0 && n < TET_LIXI_COUNT;
