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

// floorRatio   : sàn = giá hộp × floorRatio
// capRatio     : trần thường = giá hộp × capRatio
// maxRatio     : trần tuyệt đối
// bigChance    : xác suất nhánh quà lớn (giữa capRatio và maxRatio)
// Tên hộp đặt kiểu "gacha" cho vui: háo hức, đoán được độ xịn.
export const MYSTERY_BOXES = [
  { id: 'mystery-box', icon: '🎁', name: 'Hộp Bất Ngờ', cost: 300, floorRatio: 0.55, capRatio: 1.6, maxRatio: 2.7, bigChance: 0.02 },
  { id: 'mystery-box-plus', icon: '🎊', name: 'Hộp Xịn Xò', cost: 1000, floorRatio: 0.6, capRatio: 1.35, maxRatio: 6, bigChance: 0.01 },
  { id: 'mystery-box-luxe', icon: '💝', name: 'Hộp Đổi Đời', cost: 2000, floorRatio: 0.68, capRatio: 1.32, maxRatio: 4.5, bigChance: 0.012 },
];

// Quà cao cấp (>= ngưỡng) không bao giờ ra từ hộp — chỉ đổi trực tiếp bằng điểm thật.
// Quà "tierOnly" còn cần thêm mốc ngày (xem levels.js). Hộp không phải vé số trúng quà lớn.
export const ELITE_MIN_COST = 4000;
export const isTierOnly = (r) => !!r?.tierOnly;
const baseCostOf = (r) => Number(r?.originalCost ?? r?.cost) || 0;
export const fromBox = (r) => !isTierOnly(r) && baseCostOf(r) < ELITE_MIN_COST;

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
  const activeDays = typeof opts === 'function' ? 0 : (opts.activeDays || 0);
  const streak = typeof opts === 'function' ? 0 : (opts.streak || 0);
  const boxId = typeof opts === 'function' ? '' : (opts.boxId || '');
  const maxCost = typeof opts === 'function' ? Infinity : (Number(opts.maxCost) || Infinity);
  const all = (pool || []).filter((r) => !r.mystery && fromBox(r) && Number(r.cost) > 0 && Number(r.cost) <= maxCost);
  if (!all.length) throw new Error('Danh mục quà trống');

  const box = MYSTERY_BOXES.find((b) => b.id === boxId) || MYSTERY_BOXES.find((b) => b.cost === boxCost) || MYSTERY_BOXES[0];
  const stage = diligenceStage(activeDays, streak);

  const floor = boxCost * box.floorRatio;
  const normalCap = boxCost * box.capRatio;
  const hardCap = boxCost * box.maxRatio;

  // Cửa sổ hợp lệ, chặn cứng hai đầu. ponytail: hộp đắt hơn trần cấp (đã bị chặn mua)
  // thì lùi về toàn bộ quà trong trần thay vì nổ; nâng cấp khi cần phân bậc quà theo cấp.
  const inWindow = all.filter((r) => r.cost >= floor && r.cost <= hardCap);
  if (!inWindow.length) inWindow.push(...all);

  // 1) Nhánh quà lớn: chọn trong khoảng (trần thường, trần tuyệt đối]; thiếu thì lùi về gần nhất.
  const bigPool = inWindow.filter((r) => r.cost > normalCap);
  if (bigPool.length && rng() < Math.min(0.4, box.bigChance * stage.bigMult)) {
    const hiRatio = Math.log(Math.min(box.maxRatio, bigPool.at(-1).cost / boxCost));
    const target = boxCost * Math.exp(hiRatio * (0.6 + 0.4 * Math.sqrt(rng())));
    return pickWeighted(bigPool, target, rng);
  }

  // 2) Nhánh thường: phủ đều từ sàn tới trần thường (log-uniform),
  // để danh mục thưa giá vẫn không dồn hết vào một món.
  const normalPool = inWindow.filter((r) => r.cost <= Math.max(normalCap, floor));
  const source = normalPool.length ? normalPool : inWindow;
  const lo = Math.log(Math.max(1, Math.min(...source.map((r) => r.cost))));
  const hi = Math.log(Math.max(normalCap, floor * 1.01));
  const target = Math.exp(lo + (hi - lo) * rng());
  return pickWeighted(source, target, rng);
}
