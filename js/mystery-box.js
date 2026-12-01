// Logic hộp quà bí ẩn. Không phụ thuộc DOM để test bằng Node được.
//
// Thiết kế:
// - Nhiều mức hộp; hộp đắt hơn cho dải quà cao hơn nhưng xác suất quà lớn thấp hơn.
// - SÀN và TRẦN cứng theo giá hộp: không bao giờ ra quà quá rẻ hay vượt trần.
// - Giá trị kỳ vọng luôn dưới giá hộp (~85–95%) để mở hộp không thành kênh kiếm lời.
// - Quà max (điện thoại, máy tính bảng) chỉ ở hộp cao cấp, chỉ mở khoá sau 3 tháng học,
//   và có xác suất riêng rất nhỏ (eliteChance) — không phụ thuộc nhánh quà lớn thường.

// Mốc chăm chỉ: 30 / 60 / 90 ngày. bigMult làm nhánh quà lớn dễ hơn;
// elite mở khoá quà max; eliteMult nhân xác suất quà max.
export const DILIGENCE_STAGES = [
  { days: 90, label: '3 tháng', bigMult: 2, elite: true, eliteMult: 1 },
  { days: 60, label: '2 tháng', bigMult: 1.6, elite: false, eliteMult: 0 },
  { days: 30, label: '1 tháng', bigMult: 1.3, elite: false, eliteMult: 0 },
  { days: 0, label: 'mới bắt đầu', bigMult: 1, elite: false, eliteMult: 0 },
];

export function diligenceStage(activeDays = 0, streak = 0) {
  const days = Math.max(Number(activeDays) || 0, Number(streak) || 0);
  return DILIGENCE_STAGES.find((s) => days >= s.days) || DILIGENCE_STAGES.at(-1);
}

// floorRatio   : sàn = giá hộp × floorRatio
// capRatio     : trần thường = giá hộp × capRatio
// maxRatio     : trần tuyệt đối
// bigChance    : xác suất nhánh quà lớn (giữa capRatio và maxRatio)
// eliteChance  : xác suất quà max khi đã mở khoá (chỉ hộp có elite: true)
// Tên hộp đặt kiểu "gacha" cho vui: háo hức, đoán được độ xịn.
export const MYSTERY_BOXES = [
  { id: 'mystery-box', icon: '🎁', name: 'Hộp Bất Ngờ', cost: 300, floorRatio: 0.55, capRatio: 1.6, maxRatio: 2.7, bigChance: 0.02, elite: false, eliteChance: 0 },
  { id: 'mystery-box-plus', icon: '🎊', name: 'Hộp Xịn Xò', cost: 1000, floorRatio: 0.6, capRatio: 1.35, maxRatio: 6, bigChance: 0.01, elite: true, eliteChance: 0.002 },
  { id: 'mystery-box-luxe', icon: '💝', name: 'Hộp Đổi Đời', cost: 2000, floorRatio: 0.68, capRatio: 1.32, maxRatio: 4.5, bigChance: 0.012, elite: true, eliteChance: 0.006 },
];

export const ELITE_MIN_COST = 6000;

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
  const all = (pool || []).filter((r) => !r.mystery && Number(r.cost) > 0 && Number(r.cost) <= maxCost);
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

  // Giá gốc để phân loại elite: promo giảm cả giá bán lẫn giá quà, nếu so theo giá
  // đang bán thì máy tính bảng/điện thoại tụt dưới ELITE_MIN_COST và lọt qua cổng 90 ngày.
  const baseCost = (r) => Number(r.originalCost ?? r.cost);
  const isElite = (r) => baseCost(r) >= ELITE_MIN_COST;

  // 1) Quà max: chỉ hộp elite + đủ 3 tháng.
  if (box.elite && stage.elite && rng() < box.eliteChance * stage.eliteMult) {
    const elitePool = inWindow.filter((r) => baseCost(r) >= ELITE_MIN_COST);
    if (elitePool.length) return elitePool[Math.floor(rng() * elitePool.length)];
  }

  // 2) Nhánh quà lớn: chọn trong khoảng (trần thường, trần tuyệt đối]; thiếu thì lùi về gần nhất.
  const bigPool = inWindow.filter((r) => r.cost > normalCap && !isElite(r));
  if (bigPool.length && rng() < Math.min(0.4, box.bigChance * stage.bigMult)) {
    const hiRatio = Math.log(Math.min(box.maxRatio, bigPool.at(-1).cost / boxCost));
    const target = boxCost * Math.exp(hiRatio * (0.6 + 0.4 * Math.sqrt(rng())));
    return pickWeighted(bigPool, target, rng);
  }

  // 3) Nhánh thường: phủ đều từ sàn tới trần thường (log-uniform),
  // để danh mục thưa giá vẫn không dồn hết vào một món.
  // Luôn loại quà elite ra khỏi nhánh thường/fallback — kể cả khi giá hộp bị sửa
  // cao bất thường khiến cửa sổ chỉ còn quà đắt (tránh lộ điện thoại cho user mới).
  const normalPool = inWindow.filter((r) => r.cost <= Math.max(normalCap, floor) && !isElite(r));
  const nonElite = inWindow.filter((r) => !isElite(r));
  const source = normalPool.length ? normalPool : nonElite.length ? nonElite : inWindow;
  const lo = Math.log(Math.max(1, Math.min(...source.map((r) => r.cost))));
  const hi = Math.log(Math.max(normalCap, floor * 1.01));
  const target = Math.exp(lo + (hi - lo) * rng());
  return pickWeighted(source, target, rng);
}
