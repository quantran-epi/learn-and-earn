// Logic hộp quà bí ẩn. Không phụ thuộc DOM để test bằng Node được.
//
// Thiết kế:
// - Nhiều mức hộp; hộp đắt hơn cho dải quà cao hơn nhưng xác suất quà lớn thấp hơn.
// - SÀN và TRẦN cứng theo giá hộp: không bao giờ ra quà quá rẻ hay vượt trần.
// - Giá trị kỳ vọng luôn dưới giá hộp (~85–95%) để mở hộp không thành kênh kiếm lời.
// - Quà top 3 (đánh dấu tierOnly) KHÔNG BAO GIỜ rơi từ hộp: chỉ đổi trực tiếp bằng
//   điểm thật + đủ cấp. Hộp là bất ngờ nhỏ, không phải vé số trúng quà lớn.

// Mốc chăm chỉ: 30 / 60 / 90 ngày. bigMult chỉ làm nhánh quà lớn dễ hơn chút.
export const DILIGENCE_STAGES = [
  { days: 90, label: '3 tháng', bigMult: 2 },
  { days: 60, label: '2 tháng', bigMult: 1.6 },
  { days: 30, label: '1 tháng', bigMult: 1.3 },
  { days: 0, label: 'mới bắt đầu', bigMult: 1 },
];

export function diligenceStage(activeDays = 0, streak = 0) {
  const days = Math.max(Number(activeDays) || 0, Number(streak) || 0);
  return DILIGENCE_STAGES.find((s) => days >= s.days) || DILIGENCE_STAGES.at(-1);
}

// LUẬT TOÀN CỤC (sếp chốt 2026-12-16):
// - Mọi event/mở quà random TUYỆT ĐỐI KHÔNG BAO GIỜ ra vật phẩm > 1000 điểm.
//   Quà > 1000 chỉ đạt được bằng cày điểm + streak (đổi trong shop/streak), không qua random.
// - Quà 500 < giá ≤ 1000 chỉ rơi rất hiếm (rareChance mỗi hộp ~0.8–1.6%).
export const DROP_HARD_CAP = 1000;   // không event nào được random ra quà trên mức này
export const DROP_RARE_ABOVE = 500;  // quà trên mức này tính là "hiếm"
export const isDropAllowed = (r) => Number(r?.cost) > 0 && Number(r?.cost) <= DROP_HARD_CAP;

// lo/hi    : dải giá quà thường (≤500) hộp hướng tới
// rareChance: xác suất rơi quà hiếm (500 < giá ≤ 1000), chọn đều trong nhóm hiếm
// Tên hộp đặt kiểu "gacha" cho vui: háo hức, đoán được độ xịn — nhưng quà đắt chỉ ra rất hiếm.
export const MYSTERY_BOXES = [
  { id: 'mystery-box', icon: '🎁', name: 'Hộp Bất Ngờ', cost: 300, lo: 80, hi: 230, rareChance: 0.008 },
  { id: 'mystery-box-plus', icon: '🎊', name: 'Hộp Xịn Xò', cost: 800, lo: 180, hi: 380, rareChance: 0.012 },
  { id: 'mystery-box-luxe', icon: '💝', name: 'Hộp Đổi Đời', cost: 1700, lo: 260, hi: 480, rareChance: 0.016 },
];

// Quà tierOnly (top 3, cần mốc ngày) không bao giờ ra từ hộp — chỉ đổi trực tiếp bằng
// điểm thật + đủ ngày. fromBox giờ chặn luôn mọi món > DROP_HARD_CAP (1000).
export const ELITE_MIN_COST = DROP_HARD_CAP;
export const isTierOnly = (r) => !!r?.tierOnly;
const baseCostOf = (r) => Number(r?.originalCost ?? r?.cost) || 0;
export const fromBox = (r) => !isTierOnly(r) && baseCostOf(r) <= DROP_HARD_CAP;

// Trọng số quanh giá mục tiêu, phạt nhẹ món đắt hơn mục tiêu để EV nằm dưới giá hộp.
function pickWeighted(items, target, rng) {
  const scale = Math.max(target * 0.5, 40);
  const weighted = items.map((r) => {
    const gauss = Math.exp(-Math.pow((r.cost - target) / scale, 2) / 2);
    const penalty = r.cost > target ? Math.pow(target / r.cost, 0.5) : 1;
    return { r, w: gauss * penalty };
  });
  const total = weighted.reduce((n, x) => n + x.w, 0);
  let roll = rng() * total;
  for (const x of weighted) { roll -= x.w; if (roll <= 0) return x.r; }
  return weighted.at(-1).r;
}

// opts: { rng, activeDays, streak, boxId, maxCost }
// boxCost có thể là giá thực tế admin đặt (đã giảm giá, đã sửa). Tỉ lệ luôn tính trên
// giá gốc của hộp (baseCost) để đổi giá không làm lệch quà; dải giá thì tính trên giá thực trả.
// maxCost = trần giá quà theo cấp chăm chỉ: quà trên trần không bao giờ rơi ra.
export function rollMysteryBox(boxCost, pool, opts = {}) {
  const rng = typeof opts === 'function' ? opts : (opts.rng || Math.random);
  const boxId = typeof opts === 'function' ? '' : (opts.boxId || '');
  const maxCost = typeof opts === 'function' ? Infinity : (Number(opts.maxCost) || Infinity);
  // Lọc cứng 3 lớp: không phải hộp, không tierOnly, giá > 0, ≤ trần cấp, và ≤ DROP_HARD_CAP (1000).
  // Dù admin đặt maxCost cao bao nhiêu hay danh mục có món 20.000, random KHÔNG BAO GIỜ chạm.
  const all = (pool || []).filter((r) => !r.mystery && fromBox(r) && Number(r.cost) > 0 && Number(r.cost) <= DROP_HARD_CAP && Number(r.cost) <= maxCost);
  if (!all.length) throw new Error('Danh mục quà trống');

  const box = MYSTERY_BOXES.find((b) => b.id === boxId) || MYSTERY_BOXES.find((b) => b.cost === boxCost) || MYSTERY_BOXES[0];

  // Danh mục chia 2 nhóm theo LUẬT TOÀN CỤC: thường (≤500) và hiếm (500 < giá ≤ 1000).
  const normalPool = all.filter((r) => Number(r.cost) <= DROP_RARE_ABOVE);
  const rarePool = all.filter((r) => Number(r.cost) > DROP_RARE_ABOVE);

  // 1) Nhánh hiếm: xác suất rareChance cố định theo hộp (không nhân mốc chăm chỉ, để luôn
  // thật thấp). Chọn đều trong nhóm hiếm — ai mở cũng chỉ ~1% gặp, và không bao giờ > 1000.
  if (rarePool.length && rng() < box.rareChance) {
    return rarePool[Math.floor(rng() * rarePool.length) % rarePool.length];
  }

  // 2) Nhánh thường: luôn chỉ trong nhóm ≤ 500 (nếu danh mục chưa có quà ≤ 500 thì lùi về all).
  const source = normalPool.length ? normalPool : all;
  const lo = Math.max(1, Math.min(box.lo, ...source.map((r) => r.cost)));
  const hi = Math.max(lo * 1.01, Math.min(box.hi, Math.max(...source.map((r) => r.cost))));
  const target = lo + (hi - lo) * rng();
  return pickWeighted(source, target, rng);
}
