// Logic thuần cho server local. Không dùng để hiển thị; dễ test bằng Node.
import { DEFAULT_REWARDS as CLIENT_REWARDS, DEFAULT_CHEERS, rollMysteryBox } from '../js/rewards.js';
import { ULTRA_ID, ULTRA_NAME, ULTRA_ICON, ULTRA_PIECES, ULTRA_REWARD, ultraPiecesOf, ultraRevealed, ultraOpenedPieces } from './ultra-art.mjs';
// Danh mục server (gồm quà tối thượng): KHÔNG ship xuống client — client chỉ nhận bản đã lọc qua clientRewards.
const DEFAULT_REWARDS = [...CLIENT_REWARDS.filter((r) => r.id !== ULTRA_ID), { ...ULTRA_REWARD }].sort((a, b) => (Number(a.cost) || 0) - (Number(b.cost) || 0));
import { fromBox, DROP_HARD_CAP, DROP_RARE_MIN, DROP_MID_MIN, isTierOnly } from '../js/mystery-box.js';
import { levelFor, isRewardUnlocked, daysFor, rewardGate, maskedRewardIds, streakRequirement, rewardMinStreak } from '../js/levels.js';
import { claimCardMission, cardMissionsForClient, cardsOf, awardLevelCards, addCards } from './mini-games.mjs';
import { RECENT_MAX } from './math-algebra.mjs';
import { STEPS, VISIBLE_STEPS, RETIRED_QUESTIONS } from '../js/content.js';
import { buildExam } from '../js/exam.js';
import { chaptersOf, chapterKey, comboFactor, rankOfLevel, rollCard, cardsInRank, missionsFor, missionProgress, emptyCounters, dropsStreakCard, streakCardRoll, collectionOf, setStatus, themeById, allSetsReady, LIFE_BOX, periodMissions, weekKey, monthKey } from '../js/progress.js';
import { VUNG1_POOL, regionSet, passMark, regionOf } from './vung1-pool.mjs';
import { scoredOf, quotaLeftDaily as quotaLeft, quotaTotalLeft, quotaTakeDaily as quotaTake, QUOTA, lessonQuotaOf, lessonQuotaLeft, lessonQuotaTake } from '../js/quota.js';
import { winterNight, winter12PassMark, sponzaSet, SPONZA_ITEMS, SPONZA_PASS, SPONZA_PIECE, SPONZA_FINAL } from '../js/event-pools.js';
import { FINAL_NIGHT, christmasEveOpen, christmasCreditOpen, christmasCreditAtMs, vnDateOf, creditPending, finalNightClaimed, FINAL_NIGHT_DONE_TEXT, FINAL_NIGHT_REJECT_TEXT, CHRISTMAS_CREDIT_NOTICE, WINTER12_CREDIT_POINTS } from '../js/winter-nights.js';
import { tetTray, tetNpc, tetSet, tetCoinsFor, tetDish, tetDishInTray, TET_TRAY_TOTAL, TET_MAX_COINS } from '../js/tet-data.js';
import { tetLixiRoll, tetLixiOffer, tetLixiIndexOk } from '../js/tet-lixi.js';
import { fishSet, fishZone, FISH_ZONES, FISH_PASS, FISH_PIECE, FISH_FINAL, FISH_QUESTIONS } from '../js/fish-data.js';
import { denHungSet, denHungStage, DEN_HUNG_META, DEN_HUNG_FINAL, DEN_HUNG_MAX_HEARTS } from '../js/den-hung-data.js';
import { chuaHuongSet, chuaHuongStage, CHUA_HUONG_META, CHUA_HUONG_FINAL, CHUA_HUONG_MAX_HEARTS } from '../js/chua-huong-data.js';

// Đủ mâm cỗ → +150 điểm game, MỘT lần/sự kiện (độc lập quota ngày). Sếp hạ ~50% 2026-12-17.
export const TET_TRAY_REWARD = 150;
const CORS = {};
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
export { DEFAULT_REWARDS };

// Server tự tra đáp án từ nội dung thật; không tin điểm do app gửi lên.
const QUESTION_INDEX = new Map();
for (const [subject, steps] of Object.entries(STEPS)) {
  for (const step of steps) for (const q of step.questions) QUESTION_INDEX.set(q.id, { q, subject });
}
// Câu đã gỡ khỏi bank vẫn phải chấm được: đề đã phát (issuedExams) chỉ lưu id, nên nếu tra
// không ra thì user mở lại đề cũ sẽ bị "Đáp án không hợp lệ". Chỉ dùng để CHẤM, không phát đề mới.
for (const [subject, list] of Object.entries(RETIRED_QUESTIONS)) {
  for (const q of list) if (!QUESTION_INDEX.has(q.id)) QUESTION_INDEX.set(q.id, { q, subject });
}
const SUBJECTS = ['math', 'physics', 'english', 'biology'];

function gradeAnswers(subject, answers, expectedIds = null) {
  const picked = answers && typeof answers === 'object' && !Array.isArray(answers) ? answers : {};
  const entries = Object.entries(picked);
  if (expectedIds instanceof Set) {
    // Boss: chỉ nhận câu thuộc chương, mỗi câu một lần, tối thiểu 6 câu.
    if (entries.length < 8 || entries.length > 12) throw new Error('Số câu boss không hợp lệ');
    for (const [id] of entries) if (!expectedIds.has(String(id))) throw new Error('Câu hỏi không thuộc chương');
  } else if (expectedIds) {
    const expected = [...expectedIds].sort();
    const given = entries.map(([id]) => id).sort();
    if (expected.length !== given.length || expected.some((id, i) => id !== given[i])) throw new Error('Đáp án không khớp bài');
  }
  if (!entries.length || entries.length > 30) throw new Error('Số lượng đáp án không hợp lệ');
  let correct = 0;
  let total = 0;
  let maxStreak = 0;
  let run = 0;
  // Chi tiết từng câu để ghi nhật ký cho admin: câu nào, chọn gì, đúng không.
  const items = [];
  for (const [id, value] of entries) {
    const found = QUESTION_INDEX.get(String(id));
    if (!found || found.subject !== subject || typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value >= found.q.options.length) {
      throw new Error('Đáp án không hợp lệ');
    }
    total++;
    const ok = value === found.q.answer;
    if (ok) { correct++; run++; maxStreak = Math.max(maxStreak, run); } else run = 0;
    // Lưu NỘI DUNG phương án, không chỉ chỉ số: vị trí phương án được xáo theo seed câu
    // nên chỉ số cũ sẽ trỏ sai nếu sau này đổi cách xáo. Bản ghi cũ không có 2 field này
    // thì admin hiện "—" thay vì đoán sai chữ cái.
    items.push({
      id: String(id), q: clean(found.q.q, 160), picked: value, answer: found.q.answer, ok,
      pickedText: clean(found.q.options[value], 80), answerText: clean(found.q.options[found.q.answer], 80),
    });
  }
  return { correct, total, maxStreak, items };
}
const setKey = (ids) => [...ids].sort().join(',');
export const EMPTY_STATE = () => ({
  xp: 0, streak: 0, activeDays: 0, lastActiveDay: '', lastVisitDay: '', gifts: [],
  // Streak theo cấp: streak tăng khi ngày đó đủ số đề hợp lệ (đúng ≥90%) theo cấp.
  // streakDate = ngày streak được chốt gần nhất · streakDay/streakValid/streakValidKeys = đang đếm hôm nay.
  streakDate: '', streakDay: '', streakValid: 0, streakValidKeys: [], streakReq: 0, streakAwardedDay: '',
  streakPopupDay: '',   // ngày đã hiện popup điều kiện streak đầu ngày (1 lần/ngày)
  // Thẻ giữ streak: ví riêng (khác `cards` thẻ bài minigame). Rơi từ 1 số nhiệm vụ ngày;
  // tự tiêu 1 thẻ cho mỗi ngày không học để giữ streak, tối đa 99.
  streakCards: 0, streakCardDay: '', streakCardFrom: '',
  // Thông báo hệ thống per-user (hàng đợi): [{id, text, at, seen}]. Hiện popup 1 lần,
  // offline thì lần mở sau vẫn thấy. Tối đa 20 cái/user (cũ nhất bị đẩy ra).
  notices: [],
  daily: { date: '', done: 0, goal: 3, scored: {}, counters: emptyCounters(), claimed: [] },
  progress: {}, chapters: {}, cardCopies: {}, spentCards: {}, lifeBoxClaimed: false, lastExamIds: {}, issuedExams: {},
  regions: {},
  tet: { coins: 0, tray: '', bought: [], done: {}, rewardAt: 0, lixi: [] },
  regionTry: {},     // số lượt đã chơi mỗi địa danh — quyết định bộ câu (server rút, client không tự chọn)
  winter12: { done: {} },   // 12 Đêm: { done: { <đêm>: {right,total,at} } }
  fish: { done: {}, try: {}, rewardAt: 0 }, // Cá Lớn: { done: {<vùng>}, try: {<vùng>: n}, rewardAt }
  den_hung: { done: {}, try: {}, rewardAt: 0 }, // Hành Trình Lên Đền Thượng
  chua_huong: { done: {}, try: {}, rewardAt: 0 }, // Chèo Đò Suối Yến
  sponza: { found: {}, finalAt: 0 }, // Ngôi Đền: { found: { <vật>: {...} }, finalAt }
  // Nối từ tiếng Anh: { day, used, bonus, recent:[], run }. Luật + hạn giờ ở scripts/word-chain.mjs.
  chain: null,
  // Đại số tương tác: { day, used, bonus, run, recent:[<sig>] }. Luật + sinh đề ở scripts/math-algebra.mjs.
  algebra: null,
  // Sự kiện, TỔNG QUÁT theo loại: { [eventType]: { on: ts, data: {...} } }. Rỗng = user không thấy gì.
  // Thêm loại event mới = thêm một khoá, không phải sửa schema.
  events: {},
  eventSeen: [],     // "<eventType>:<key>" user đã được báo mở — mỗi cái 1 lần/user
  // Lời mời chơi minigame do admin push, RIÊNG từng user: { <gameId>: { at, seen:false } }.
  // Fail-closed: không có khoá = không thấy modal. Lịch mở game KHÔNG bị đụng tới.
  miniInvites: null,
  // Thẻ bài: 1 thẻ = 1 lượt chơi thêm của bất kỳ game đang mở hôm đó. Không reset theo ngày.
  cards: 0,
  cardAwardLv: 0,    // cấp cao nhất đã thưởng thẻ (chống thưởng lại khi reload)
  // Thông báo "admin tặng thẻ" chưa đọc: { n, at } — gộp nhiều lần tặng vào một số.
  // Fail-closed: null = không có gì để báo.
  cardNotice: null,
  cardDay: null,     // { day, claims:[nhiệm vụ đã nhận], awarded: thẻ nhiệm vụ hôm nay }

  // Quà tối thượng: số mảnh ghép đã mở (0..5, không reset theo tháng/kỳ). Mở tuần tự mỗi lần nhận nhiệm vụ tháng.
  ultraPieces: 0,
  rewards: [], redemptions: [], history: [],
  // Bộ đếm nhiệm vụ tuần/tháng: KHÔNG reset theo ngày, reset khi sang kỳ mới.
  periods: { weekKey: '', monthKey: '', week: emptyCounters(), month: emptyCounters(), claimedWeek: [], claimedMonth: [] },
  // Quota bài luyện: 5 lượt tính điểm / đề / tháng dương lịch (giờ VN). Thiếu field = chưa dùng lượt nào.
  lessonQuota: { month: '', used: {} },
});
export const DAILY_VISIT_XP = 5;
// ---- LOẠI SỰ KIỆN ----
// Một chỗ duy nhất khai báo các loại event. Thêm loại mới = thêm một dòng ở đây;
// admin UI và client đọc danh sách này qua /state nên không phải sửa chỗ khác.
export const EVENT_TYPES = [
  {
    id: 'treasure_land',
    name: 'Vùng đất báu vật',
    desc: 'Mỗi vùng đất là một bản đồ riêng với 5–8 địa danh; giải đố để mở bí mật thật, nhặt báu vật và ghép tranh.',
    status: 'live',
  },
  {
    id: 'winter12',
    name: '12 Đêm Giáng Sinh',
    desc: 'Mười hai đêm, bốn địa danh winter; mỗi đêm là một bộ câu hỏi, đêm 12 thưởng 300 điểm.',
    status: 'new',
  },
  {
    id: 'sponza',
    name: 'Ngôi Đền Không Tên',
    desc: 'Bốn vật phát sáng trong khu đền bỏ hoang; giải đủ bốn bài để mở bí mật cuối.',
    status: 'new',
  },
  {
    id: 'tet',
    name: 'Phiên chợ Tết',
    desc: 'Chợ quê đêm 30 Tết: giải đố các gánh hàng để kiếm vàng, chọn một mâm cỗ. Đủ mâm thưởng 150 điểm.',
    status: 'new',
  },
  {
    id: 'fish',
    name: 'Cá Lớn Nuốt Cá Bé',
    desc: 'Bốn vùng biển, mỗi vùng mười câu tiếng Anh. Nuốt cá mang đáp án đúng để lớn lên. Đủ bốn vùng thưởng 100 điểm.',
    status: 'new',
  },
  {
    id: 'den_hung',
    name: 'Hành Trình Lên Đền Thượng',
    desc: 'Giỗ Tổ Hùng Vương: vượt 4 chặng đền (Cổng Đền → Đền Hạ → Đền Trung → Đền Thượng), mỗi chặng 8–10 câu, 3 đèn sen, thưởng 20/20/25/35 + 100. Ngày Chính lễ 16/04/2027 ×2 điểm.',
    status: 'new',
  },
  {
    id: 'chua_huong',
    name: 'Chèo Đò Suối Yến — Trẩy Hội Chùa Hương',
    desc: 'Du xuân tháng Giêng: qua 4 bến Suối Yến (Bến Đục → Cầu Hội → Chùa Thiên Trù → Động Hương Tích), mỗi bến 8–10 câu, 3 hoa gạo, thưởng 20/20/25/35 + 100. Rằm tháng Giêng 20/02/2027 ×2 điểm.',
    status: 'new',
  },
];
export const isEventType = (id) => EVENT_TYPES.some((t) => t.id === id);
// Event vùng đất: 5–8 địa danh mỗi vùng, 30đ câu chuyện + 20đ bức tranh.
// Danh sách id là nguồn thật để server chặn request tự chế; vùng suy từ tiền tố id
// (regionOf trong scripts/vung1-pool.mjs) nên client không gửi thêm trường.
export const REGION_PIECES = {
  sondoong: 8, sapa: 7, thanhho: 6, ghenh: 5, babie: 6, bautrang: 5,
  v2dongvan: 7, v2mapileng: 6, v2lungcu: 5, v2vuong: 6, v2saphin: 5,
  v3cuchi: 6, v3quangtri: 5, v3dongloc: 5, v3longbien: 6, v3pacbo: 5,
  v4culaocham: 6, v4condao: 5, v4lyson: 5, v4phuquoc: 6, v4nhathang: 5,
  v5hue: 6, v5hoian: 5, v5myson: 5, v5baidinh: 6, v5ponagar: 5,
  v6wall: 6, v6colosseum: 5, v6machu: 6, v6giza: 5, v6eiffel: 6,
};
export { regionOf };
// Quà thật của từng địa danh (id trong danh mục quà). Bản ghi hiển thị nằm ở
// js/vung-data.js (`gift`), nhưng file đó là script trình duyệt nên server giữ bản sao;
// region-selftest so khớp 2 bên để thêm/đổi quà không bị lệch.
// Quà thật của từng địa danh (id trong danh mục quà). LUẬT TOÀN CỤC sếp chốt 2026-12-16:
// quà địa danh là quà NHỎ < 200 điểm (phần lớn); nhóm 200–499 rơi rất thấp; 500–799 cực hiếm;
// >=800 TUYỆT ĐỐI không bao giờ rơi (sếp chốt 2026-12-16, 951667256). Bảng này giữ id cũ để region-selftest so khớp
// js/vung-data.js; khi mở tranh, server quay quà theo bậc (LANDMARK_GIFT_TIERS) nên
// mỗi địa danh có thể ra món khác trong nhóm rẻ, không còn chắc chắn món 200–800 như trước.
export const LANDMARK_GIFTS = {
  sondoong: 'snack-combo', sapa: 'banh-trang', thanhho: 'tra-chanh', ghenh: 'cash-5k', babie: 'soda-can', bautrang: 'icecream',
  v2dongvan: 'banh-trang-nuong', v2mapileng: 'sticker-pack', v2lungcu: 'bookmark-set', v2vuong: 'socks', v2saphin: 'bubble-tea', v3cuchi: 'cash-10k',
  v3quangtri: 'keychain-pair', v3dongloc: 'hair-clips', v3longbien: 'jump-rope', v3pacbo: 'pizza', v4culaocham: 'scrunchies',
  v4condao: 'flashcard-set', v4lyson: 'comic-vietnamese', v4phuquoc: 'geometry-set', v4nhathang: 'notebook-set', v5hue: 'rubik',
  v5hoian: 'color-pen', v5myson: 'cash-20k', v5baidinh: 'puzzle-500', v5ponagar: 'fountain-pen', v6wall: 'nail-kit', v6colosseum: 'cap',
  v6machu: 'sandals', v6giza: 'fried-chicken', v6eiffel: 'plush-mini',
};
// Bậc quà khi mở tranh (xác suất): 97% quà < 200; 2.5% quà 200–499; 0.5% quà 500–799; 0 >=800.
export const LANDMARK_GIFT_TIERS = { cheap: 0.97, mid: 0.025, rare: 0.005 }; // sếp chốt 2026-12-16 (951667255/256): 200–499 ~2.5%, >=500 ~0.5%; >=800 cấm tuyệt đối
// Tên hiển thị của địa danh — chỉ để sổ cái ghi lý do đọc được ("+30 · Hang Sơn Đoòng").
// region-selftest so khớp với js/vung-data.js để không lệch.
export const LANDMARK_NAMES = {
  sondoong: 'Hang Sơn Đoòng', sapa: 'Bãi Đá Cổ Sa Pa', thanhho: 'Thành Nhà Hồ', ghenh: 'Gành Đá Đĩa', babie: 'Hồ Ba Bể', bautrang: 'Bàu Trắng',
  v2dongvan: 'Cao nguyên đá Đồng Văn', v2mapileng: 'Đèo Mã Pí Lèng', v2lungcu: 'Cột cờ Lũng Cú', v2vuong: 'Dinh thự họ Vương', v2saphin: 'Bãi đá Sà Phìn',
  v3cuchi: 'Địa đạo Củ Chi', v3quangtri: 'Thành cổ Quảng Trị', v3dongloc: 'Ngã ba Đồng Lộc', v3longbien: 'Cầu Long Biên', v3pacbo: 'Hang Pác Bó',
  v4culaocham: 'Cù Lao Chàm', v4condao: 'Côn Đảo', v4lyson: 'Lý Sơn', v4phuquoc: 'Phú Quốc', v4nhathang: 'Vịnh Nha Trang',
  v5hue: 'Cố đô Huế (Đại Nội)', v5hoian: 'Phố cổ Hội An', v5myson: 'Thánh địa Mỹ Sơn', v5baidinh: 'Chùa Bái Đính', v5ponagar: 'Tháp Chàm Po Nagar',
  v6wall: 'Vạn Lý Trường Thành', v6colosseum: 'Đấu trường Colosseum', v6machu: 'Machu Picchu', v6giza: 'Kim tự tháp Giza', v6eiffel: 'Tháp Eiffel',
};
export const REGION_STORY = 30;
export const REGION_PAINT = 20;
// Câu chuyện đặc biệt của vùng: đủ bộ mảnh ghép (mỗi địa danh rơi 1 mảnh) → +200 mỗi vùng,
// đủ cả 6 vùng → +1000 một lần. Idempotent bằng storyDone / allStoryDone trong state.
export const REGION_SPECIAL = 200;
export const REGION_ALL_SPECIAL = 1000;
export const REGION_IDS = [...new Set(Object.keys(REGION_PIECES).map((id) => regionOf(id)))].sort();
const SUBJECT_NAMES = { math: 'Toán', physics: 'Vật lý', english: 'Tiếng Anh', biology: 'Sinh học' };
const clean = (s, n = 80) => String(s ?? '').slice(0, n);
const num = (v, max = 1e7) => Number.isFinite(v) && v >= 0 ? Math.min(v, max) : 0;
export const day = (ts) => ts ? new Date(ts).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) : '—';
export const vnToday = () => new Date(Date.now()).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
// Mốc 0h GIỜ VN của ngày chứa ts, dạng epoch ms. Dùng để lọc "hôm nay / N ngày" theo
// lịch VN. KHÔNG dùng `now - N×864e5`: đó là cửa sổ 24h trượt, lấn sang hôm qua vì
// 0h VN = 17h UTC hôm trước (bug admin "Hôm nay" hiện cả dòng 12/12 khi đang là 13/12).
export const vnDayStart = (ts = Date.now()) => {
  const [y, m, d] = new Date(ts).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).split('-');
  return Date.parse(`${y}-${m}-${d}T00:00:00+07:00`);
};
// Khung thời gian của một loại event, admin đặt trong config.eventWindows[type]
// (ngày lịch VN 'YYYY-MM-DD', endAt TÍNH CẢ NGÀY). Không có khung = null = luôn mở.
// So sánh chuỗi ISO an toàn vì cùng múi giờ với vnToday().
const ISO_DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
export function eventWindow(config, type) {
  const w = isObj(config?.eventWindows) ? config.eventWindows[type] : null;
  if (!isObj(w)) return null;
  const startAt = typeof w.startAt === 'string' && ISO_DAY_RE.test(w.startAt) ? w.startAt : '';
  const endAt = typeof w.endAt === 'string' && ISO_DAY_RE.test(w.endAt) ? w.endAt : '';
  return startAt || endAt ? { startAt, endAt } : null;
}
// 'upcoming' | 'active' | 'expired', hoặc 'open' khi chưa đặt khung (dữ liệu cũ).
export function eventPhase(config, type, today = vnToday()) {
  const w = eventWindow(config, type);
  if (!w) return 'open';
  if (w.startAt && today < w.startAt) return 'upcoming';
  if (w.endAt && today > w.endAt) return 'expired';
  return 'active';
}
// Khung ngày RIÊNG của một user: state.events[type].data.window. Rơi về khung chung
// trong config (dữ liệu cũ, admin đặt trước khi tách per-user) nếu user chưa có.
export function userEventWindow(state, config, type) {
  const w = isObj(state?.events?.[type]?.data) ? state.events[type].data.window : null;
  if (isObj(w)) {
    const startAt = typeof w.startAt === 'string' && ISO_DAY_RE.test(w.startAt) ? w.startAt : '';
    const endAt = typeof w.endAt === 'string' && ISO_DAY_RE.test(w.endAt) ? w.endAt : '';
    if (startAt || endAt) return { startAt, endAt };
  }
  return eventWindow(config, type);
}
const phaseOf = (w, today) => {
  if (!w) return 'open';
  if (w.startAt && today < w.startAt) return 'upcoming';
  if (w.endAt && today > w.endAt) return 'expired';
  return 'active';
};
// Phase theo user (có khung riêng thì dùng khung riêng). Server chấm điểm dùng hàm này.
export function eventPhaseFor(state, config, type, today = vnToday()) {
  return phaseOf(userEventWindow(state, config, type), today);
}
// Toàn bộ khung ngày đã resolve cho 1 user — client đọc để vẽ đếm ngược.
export function eventWindowsFor(state, config) {
  const out = {};
  for (const t of EVENT_TYPES) {
    const w = userEventWindow(state, config, t.id);
    if (w) out[t.id] = w;
  }
  return out;
}
export const eventPhaseOpen = (phase) => phase === 'open' || phase === 'active';
// Cộng/trừ ngày trên chuỗi ISO 'YYYY-MM-DD' (lịch VN). Dùng cho luật lặp đề.
// Cộng ở giữa trưa UTC rồi lấy lại theo giờ VN — tránh lệch biên ngày khi đổi giờ.
export const isoAddDays = (iso, days) => {
  const t = Date.parse(`${iso}T12:00:00Z`);
  return new Date(t + days * 864e5).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
};
// ===== Quota tính điểm trong ngày =====
// Luật nằm ở js/quota.js để client và server dùng CHUNG một nguồn (client vẽ modal
// "hết lượt" bằng đúng hàm server chấm). Ở đây chỉ re-export cho tiện import.
export { QUOTA, scoredOf, quotaLeft, quotaTotalLeft, quotaTake, lessonQuotaOf, lessonQuotaLeft, lessonQuotaTake };

export function newData() {
  return { config: { rewards: DEFAULT_REWARDS.map((r) => ({ ...r })), rewardBacklog: [], rate: 1, promotions: [], cheers: [...DEFAULT_CHEERS], xmasTheme: true, themeOn: { newyear: false, tet: false, birthday: false }, themePreview: null, configV: 1, shopV: 1, shopNewV: 1, shopNewIds: [] }, users: {}, logins: {}, sessions: {}, idem: {} };
}

// Trần giá quà admin thêm/sửa (đủ cho quà top tương lai).
export const MAX_REWARD_COST = 90000;

// ===== Backlog quà admin =====
// Quà thêm mới (admin web hoặc bot /addreward) nằm ở config.rewardBacklog, KHÔNG vào
// config.rewards -> user không thấy, không vào hộp bí ẩn, không ảnh hưởng gì. Admin bấm
// "Push" mới chuyển sang config.rewards + bump shopV + shopNewV/shopNewIds (chỉ đây mới báo "quà mới").
// Idempotent theo id: push lần 2 không thêm lại, không bump shopV, không bắn noti 2 lần.
export function backlogPush(config, ids, now = Date.now()) {
  const want = [...new Set((Array.isArray(ids) ? ids : [ids]).map(String).filter(Boolean))];
  if (!want.length) throw new Error('Chưa chọn quà nào để push');
  config.rewardBacklog = Array.isArray(config.rewardBacklog) ? config.rewardBacklog : [];
  config.rewards = Array.isArray(config.rewards) ? config.rewards : [];
  const moved = [];
  const skipped = [];
  for (const id of want) {
    const idx = config.rewardBacklog.findIndex((r) => r && r.id === id);
    if (idx < 0) {
      if (config.rewards.some((r) => r && r.id === id)) { skipped.push(id); continue; }
      throw new Error(`Không tìm thấy quà "${id}" trong backlog`);
    }
    const item = config.rewardBacklog[idx];
    if (config.rewards.some((r) => r && r.id === id)) { skipped.push(id); config.rewardBacklog.splice(idx, 1); continue; }
    if (config.rewards.some((r) => r && String(r.name).toLowerCase() === String(item.name).toLowerCase())) {
      throw new Error(`Đã có quà tên "${item.name}" trong danh mục`);
    }
    // adminAdded: đánh dấu quà admin tự thêm — boot sync giữ món này dù code không có id.
    const { addedAt, ...rest } = item;
    const live = { ...rest, adminAdded: true };
    config.rewardBacklog.splice(idx, 1);
    config.rewards.push(live);
    moved.push(live);
  }
  if (moved.length) {
    config.rewards.sort((a, b) => (Number(a.cost) || 0) - (Number(b.cost) || 0));
    config.configV = (Number(config.configV) || 0) + 1;
    config.shopV = (Number(config.shopV) || 1) + 1;
    // CHỈ push quà MỚI từ backlog mới tăng phiên bản thông báo "quà mới".
    // Mọi sửa/xoá/làm mới danh mục khác chỉ tăng shopV (nạp lại), không đụng shopNewV.
    const base = config.shopNewV === undefined || config.shopNewV === null ? Number(config.shopV) - 1 : Number(config.shopNewV);
    config.shopNewV = (Number.isFinite(base) && base >= 0 ? base : 0) + 1;
    config.shopNewIds = moved.map((r) => r.id).slice(-40);
    config.lastPushAt = now;
  }
  return { moved, skipped };
}

// Sửa/xoá một món trong backlog (chưa live). Không đụng config.rewards, không bump shopV.
export function applyBacklogEdit(config, op, id, field, rawValue) {
  config.rewardBacklog = Array.isArray(config.rewardBacklog) ? config.rewardBacklog : [];
  const idx = config.rewardBacklog.findIndex((r) => r && r.id === id);
  if (op === 'del') {
    if (idx < 0) throw new Error('Quà không có trong backlog');
    if (config.rewards.some((r) => r && r.id === id)) throw new Error('Quà đã push — xoá ở danh mục');
    const [gone] = config.rewardBacklog.splice(idx, 1);
    return gone;
  }
  if (idx < 0) throw new Error('Quà không có trong backlog');
  const r = config.rewardBacklog[idx];
  const value = String(rawValue ?? '').trim();
  if (field === 'name') {
    const name = value.slice(0, 40);
    if (!name) throw new Error('Tên không được để trống');
    const clash = [...(config.rewards || []), ...config.rewardBacklog].some((x) => x && x.id !== id && String(x.name).toLowerCase() === name.toLowerCase());
    if (clash) throw new Error(`Đã có quà tên "${name}" rồi`);
    r.name = name;
  } else if (field === 'cost') {
    const cost = Math.round(Number(value));
    if (!Number.isFinite(cost) || cost < 1 || cost > MAX_REWARD_COST) throw new Error(`Giá phải là số từ 1 đến ${MAX_REWARD_COST} ✦`);
    r.cost = cost;
  } else if (field === 'icon') {
    const seg = Array.from(value)[0];
    if (!seg) throw new Error('Cần một emoji');
    r.icon = seg;
  } else if (field === 'minStreak') {
    if (!value || value === 'default') { delete r.minStreak; return r; }
    const n = Math.round(Number(value));
    if (!Number.isFinite(n) || n < 0 || n > 365) throw new Error('Streak tối thiểu phải là số từ 0 đến 365');
    r.minStreak = n;
  } else throw new Error('Chỉ sửa được name, cost, icon hoặc minStreak');
  return r;
}

// ===== Chương trình khuyến mãi =====
// Nhiều chương trình chạy song song, mỗi cái có id và hạn riêng. Không cron: trạng thái
// suy từ endsAt mỗi lần đọc, nên server tắt/mở không lệch dữ liệu.
// scope: 'all' (toàn bộ quà) | 'pick' (chỉ các id trong ids). Tách khỏi ids.length để
// chương trình "toàn bộ" không bao giờ bị hiểu nhầm thành "chưa chọn món nào".
export const PROMO_SCOPES = ['all', 'pick'];

export function normalizePromotion(p) {
  if (!isObj(p)) return null;
  const ids = Array.isArray(p.ids) ? [...new Set(p.ids.filter((x) => typeof x === 'string' && x))] : [];
  const scope = p.scope === 'all' ? 'all' : p.scope === 'pick' ? 'pick' : (ids.length ? 'pick' : 'all');
  return { id: String(p.id || ''), percent: Number(p.percent) || 0, startsAt: Number(p.startsAt) || 0, endsAt: Number(p.endsAt) || 0, ids: scope === 'all' ? [] : ids, scope, createdBy: String(p.createdBy || ''), historyAt: Number(p.historyAt) || 0 };
}

// Toàn bộ danh sách, đã chuẩn hoá. Thiếu mảng -> [].
// Dữ liệu cũ chưa migrate (config.promo 1 object) vẫn đọc được: coi như 1 chương trình.
export function promotionsOf(config) {
  const list = Array.isArray(config?.promotions) ? config.promotions.map(normalizePromotion).filter(Boolean) : [];
  // Chưa migrate (config.promo 1 object, promotions rỗng) -> coi như 1 chương trình.
  // Chỉ dùng khi mảng thật sự rỗng, để dữ liệu mới không bị object cũ đè.
  const old = config?.promo;
  if (!list.length && isObj(old) && Number(old.percent) > 0) {
    const ids = Array.isArray(old.ids) ? [...new Set(old.ids.filter((x) => typeof x === 'string' && x))] : [];
    return [{
      id: String(old.startedAt || old.endsAt || 0), percent: Number(old.percent),
      startsAt: Number(old.startedAt) || 0, endsAt: Number(old.endsAt) || 0,
      ids, scope: ids.length ? 'pick' : 'all', createdBy: '', historyAt: 0,
    }];
  }
  return list;
}

// Đang chạy: chưa hết hạn. Sắp xếp hạn xa nhất trước để nơi gọi cũ chỉ cần lấy [0].
export function runningPromotions(config, now = Date.now()) {
  return promotionsOf(config).filter((p) => p.percent > 0 && p.endsAt > now).sort((a, b) => b.endsAt - a.endsAt);
}

// Đã hết hạn (kể cả hết hạn tự nhiên, chưa cần admin bấm lưu trữ).
export function expiredPromotions(config, now = Date.now()) {
  return promotionsOf(config).filter((p) => p.endsAt <= now).sort((a, b) => b.endsAt - a.endsAt);
}

// Dẫn xuất cho nơi gọi kiểu cũ (app đang cài còn cache SW đọc s.promo):
// trả chương trình còn hạn xa nhất, hoặc null. Giữ nguyên hình dạng cũ {percent, endsAt, id, ids}.
export function activePromo(config, now = Date.now()) {
  const top = runningPromotions(config, now)[0];
  if (!top) return null;
  return { percent: top.percent, endsAt: top.endsAt, id: top.id, ids: top.ids };
}

// Chương trình áp cho một món. Món đã có chương trình 'pick' riêng thì bỏ qua 'all',
// để 1 món không bao giờ bị trừ % hai lần và originalCost chỉ ghi một lần.
export function promoForReward(config, rewardId, now = Date.now()) {
  const running = runningPromotions(config, now);
  const picked = running.find((p) => p.scope === 'pick' && p.ids.includes(rewardId));
  if (picked) return picked;
  return running.find((p) => p.scope === 'all') || null;
}

// Chặn chồng lấn: một món không được nằm trong 2 chương trình đang chạy; chương trình
// 'all' không được tồn tại song song với chương trình nào khác.
export function promoConflict(config, { scope, ids }, now = Date.now()) {
  const running = runningPromotions(config, now);
  if (!running.length) return '';
  if (scope === 'all') return 'Đang có chương trình khuyến mãi chạy. Tắt chương trình cũ trước khi mở chương trình toàn bộ.';
  const all = running.find((p) => p.scope === 'all');
  if (all) return 'Đang có chương trình giảm toàn bộ quà. Tắt nó trước khi tạo chương trình cho từng món.';
  const taken = new Set(running.flatMap((p) => p.ids));
  const clash = (ids || []).filter((id) => taken.has(id));
  if (clash.length) return `Món này đã nằm trong chương trình khác: ${clash.slice(0, 5).join(', ')}`;
  return '';
}

// Giới hạn đổi quà mỗi user. Mặc định mới (sếp chốt 2026-12-13) theo BẬC GIÁ:
//   < 100✦ → 10 · 100–499✦ → 5 · 500–1499✦ → 3 · 1500–2000✦ → 2 (1500 tính mức 2)
//   · > 2000✦ → 1
// Hộp bí ẩn (item.mystery) KHÔNG giới hạn — kiểm TRƯỚC bảng giá, không thì 2 hộp
// 800/1700 bị chặn oan. Admin đặt tay (limitPerUser / stock) luôn thắng mặc định,
// kể cả đặt 0 = vô hạn. Trả null = vô hạn.
export function defaultStockFor(item) {
  if (!item) return null;
  if (item.mystery === true) return null;              // hộp bí ẩn: vô hạn
  const cost = num(item.cost);
  if (cost < 100) return 10;
  if (cost < 500) return 5;
  if (cost < 1500) return 3;
  if (cost <= 2000) return 2;
  return 1;
}
export function rewardLimit(item) {
  if (!item) return null;
  // Admin đã đụng tay: hasOwnProperty phân biệt "không đặt" với "đặt = 0" (0 = vô hạn).
  if (Object.prototype.hasOwnProperty.call(item, 'limitPerUser')) {
    const lp = Number(item.limitPerUser);
    return Number.isFinite(lp) && lp > 0 ? Math.floor(lp) : null;
  }
  if (Object.prototype.hasOwnProperty.call(item, 'stock')) {
    const st = Number(item.stock);
    return Number.isFinite(st) && st > 0 ? Math.floor(st) : null;
  }
  return defaultStockFor(item);
}

export function effectiveRewards(config, now = Date.now()) {  const running = runningPromotions(config, now);
  if (!running.length) return [...config.rewards].sort((a, b) => (Number(a.cost) || 0) - (Number(b.cost) || 0));
  const all = running.find((p) => p.scope === 'all');
  const picked = new Map();
  for (const p of running) if (p.scope === 'pick') for (const id of p.ids) if (!picked.has(id)) picked.set(id, p);
  const list = config.rewards.map((r) => {
    const promo = picked.get(r.id) || all;
    if (!promo) return r;
    return { ...r, cost: Math.max(1, Math.round(r.cost * (100 - promo.percent) / 100)), originalCost: r.cost };
  });
  return list.sort((a, b) => (Number(a.cost) || 0) - (Number(b.cost) || 0));
}

// Danh mục gửi cho app: món ẩn danh (3 đắt nhất + 3–4 món ngẫu nhiên) bị xoá tên/icon
// ngay ở server, không chỉ giấu ở UI. Vẫn giữ id/giá/minDays để app vẽ thẻ ❓ và bấm được.
export function clientRewards(config, userId = '', state = {}, now = Date.now()) {
  const list = effectiveRewards(config, now);
  // Quà bí mật LUÔN ẩn danh (không còn công tắc admin / cờ config.secretRewards cũ bị bỏ qua).
  const masked = maskedRewardIds(list, userId);
  const owned = new Set([...(state.rewards || []), ...(state.redemptions || []).map((r) => r && r.rewardId)]);
  const liveStreak = streakForClient(state);
  const days = daysFor(state.activeDays || 0, liveStreak);
  const level = levelFor(state.activeDays || 0, liveStreak);
  // Đếm số lần đã đổi mỗi món để UI hiện "Còn lại: N/M" và disable nút.
  const bought = {};
  for (const r of state.redemptions || []) {
    if (!r) continue;
    const k = r.boxId || r.rewardId;
    if (k) bought[k] = (bought[k] || 0) + 1;
  }
  return list.map((r) => {
    const limit = rewardLimit(r);
    const minStreak = rewardMinStreak(r);
    const extra = { ...(limit == null ? {} : { limit, bought: bought[r.id] || 0, soldOut: (bought[r.id] || 0) >= limit }), ...(minStreak > 0 ? { minStreak } : {}) };
    // Quà tối thượng: trước 5/5 mảnh + chưa sở hữu, client CHỈ nhận placeholder chung — không id thật,
    // không giá/minDays/minStreak/tierOnly/limit, không tên/icon/art. Đủ 5 mảnh mới trả entry thật.
    if (r.ultra) {
      if (owned.has(r.id) || ultraRevealed(state)) return { ...r, ...extra };
      return { id: 'ultimate', icon: '❓', name: 'Quà bí mật', masked: true, ultra: true, ultraPieces: ultraPiecesOf(state) };
    }
    if (!masked.has(r.id) || owned.has(r.id)) return { ...r, ...extra };
    if (r.tierOnly && isRewardUnlocked({ ...r, minStreak }, level, state.activeDays || 0, liveStreak)) return { ...r, ...extra };
    return { ...r, ...extra, name: 'Quà bí mật', icon: '❓', masked: true };
  });
}

// Câu khích lệ hiện khi điểm danh/tặng điểm; luôn có ít nhất 1 câu.
export function activeCheers(config) {
  const list = Array.isArray(config?.cheers) ? config.cheers.filter((c) => typeof c === 'string' && c.trim()) : [];
  return list.length ? list : [...DEFAULT_CHEERS];
}

// Server trộn đề: tối đa 20% câu trùng với đề trước (2/10), lưu lại để lần sau tránh tiếp.
export function makeExam(data, userId, subject) {
  // Đề mới chỉ rút câu trong chương trình lớp 9 (step.hidden = nội dung đã gỡ).
  const steps = VISIBLE_STEPS[subject];
  if (!steps) throw new Error('Môn không hợp lệ');
  const state = readState(data, userId);
  state.lastExamIds ||= {};
  const prevRaw = state.lastExamIds?.[subject];
  const previous = new Set(Array.isArray(prevRaw) ? prevRaw : []);
  let questions = buildExam(steps, [...previous]);
  for (let i = 0; i < 20 && questions.filter((q) => previous.has(q.id)).length > 2; i++) {
    questions = buildExam(steps, [...previous]);
  }
  const ids = questions.map((q) => q.id);
  state.lastExamIds[subject] = ids;
  state.issuedExams = [...state.issuedExams, { subject, ids, key: setKey(ids), at: Date.now() }].slice(-20);
  writeState(data, userId, state);
  return questions;
}

export function readState(data, userId, now = Date.now()) {
  const saved = isObj(data.users?.[userId]) ? data.users[userId] : {};
  const base = EMPTY_STATE();
  const state = { ...base, ...saved };
  state.daily = isObj(saved.daily) ? { ...base.daily, ...saved.daily } : base.daily;
  // Quota mới: { lesson: {môn: n}, exam: {môn: n}, boss: n }. Dạng cũ { môn: n } = bài luyện.
  state.daily.scored = scoredOf(state.daily);
  state.daily.counters = isObj(state.daily.counters) ? { ...emptyCounters(), ...state.daily.counters } : emptyCounters();
  if (!Array.isArray(state.daily.counters.subjects)) state.daily.counters.subjects = [];
  if (!Array.isArray(state.daily.claimed)) state.daily.claimed = [];
  state.progress = isObj(state.progress) ? state.progress : {};
  state.chapters = isObj(state.chapters) ? state.chapters : {};
  state.spentCards = isObj(state.spentCards) ? state.spentCards : {};
  state.cardCopies = isObj(state.cardCopies) ? state.cardCopies : {};
  state.lifeBoxClaimed = !!state.lifeBoxClaimed;
  state.streakDate = typeof state.streakDate === 'string' ? state.streakDate : '';
  state.streakDay = typeof state.streakDay === 'string' ? state.streakDay : '';
  state.streakValid = num(state.streakValid);
  state.streakValidKeys = Array.isArray(state.streakValidKeys) ? state.streakValidKeys.filter((k) => typeof k === 'string').slice(-50) : [];
  state.streakReq = num(state.streakReq);
  state.streakAwardedDay = typeof state.streakAwardedDay === 'string' ? state.streakAwardedDay : '';
  state.streakPopupDay = typeof state.streakPopupDay === 'string' ? state.streakPopupDay : '';
  state.streakCards = Math.min(99, Math.floor(num(state.streakCards)));
  state.ultraPieces = ultraPiecesOf(state);
  state.streakCardDay = typeof state.streakCardDay === 'string' ? state.streakCardDay : '';
  state.streakCardFrom = typeof state.streakCardFrom === 'string' ? state.streakCardFrom : '';
  state.regions = isObj(state.regions) ? state.regions : {};
  state.regionTry = isObj(state.regionTry) ? state.regionTry : {};
  state.winter12 = isObj(state.winter12) ? state.winter12 : { done: {} };
  if (!isObj(state.winter12.done)) state.winter12.done = {};
  // creditNight12: chơi đêm 12 trước khi khoá (client cũ) — chờ tới 21:00 24/12 VN tự cộng.
  // Copy object để sửa không đụng tham chiếu trong data.users.
  if (isObj(state.winter12.creditNight12)) state.winter12.creditNight12 = { ...state.winter12.creditNight12 };
  else delete state.winter12.creditNight12;
  state.fish = isObj(state.fish) ? state.fish : { done: {}, try: {}, rewardAt: 0 };
  if (!isObj(state.fish.done)) state.fish.done = {};
  if (!isObj(state.fish.try)) state.fish.try = {};
  // rewardAt là MỐC THỜI GIAN (ms) — không dùng num() vì nó cap 1e7, cắt mất timestamp.
  state.fish.rewardAt = Number.isFinite(state.fish.rewardAt) ? Math.max(0, Math.floor(state.fish.rewardAt)) : 0;
  for (const k of ['den_hung', 'chua_huong']) {
    state[k] = isObj(state[k]) ? state[k] : { done: {}, try: {}, rewardAt: 0 };
    if (!isObj(state[k].done)) state[k].done = {};
    if (!isObj(state[k].try)) state[k].try = {};
    state[k].rewardAt = Number.isFinite(state[k].rewardAt) ? Math.max(0, Math.floor(state[k].rewardAt)) : 0;
  }
  state.sponza = isObj(state.sponza) ? state.sponza : { found: {}, finalAt: 0 };
  state.tet = isObj(state.tet) ? state.tet : { coins: 0, tray: '', bought: [], done: {}, rewardAt: 0 };
  state.tet.coins = num(state.tet.coins);
  state.tet.tray = typeof state.tet.tray === 'string' ? state.tet.tray : '';
  if (!Array.isArray(state.tet.bought)) state.tet.bought = [];
  if (!isObj(state.tet.done)) state.tet.done = {};
  if (!Array.isArray(state.tet.lixi)) state.tet.lixi = [];
  if (!isObj(state.sponza.found)) state.sponza.found = {};
  state.events = isObj(state.events) ? state.events : {};
  // Migrate mô hình cũ state.event = { v1: ts } sang state.events.treasure_land.
  // User đang bật event không mất; chạy xong thì bỏ khoá cũ.
  if (isObj(state.event)) {
    const legacy = state.event;
    if (legacy.v1 && !isObj(state.events.treasure_land)) {
      state.events.treasure_land = { on: Number(legacy.v1) || Date.now(), data: { regions: { v1: Number(legacy.v1) || Date.now() } } };
    }
    delete state.event;
  }
  for (const [type, ev] of Object.entries(state.events)) {
    if (!isEventType(type) || !isObj(ev)) { delete state.events[type]; continue; }
    const on = Number(ev.on) || 0;
    // Chưa bật mà CÓ data (vd khung ngày admin đặt riêng) thì GIỮ vỏ: xoá đi là mất
    // khung riêng, user rơi về khung chung và báo sai "hết hạn". Route event-window
    // cố ý tạo vỏ {on:0} để gắn khung trước khi bật. applyAction vẫn chặn vì thiếu .on.
    if (!on && !(isObj(ev.data) && Object.keys(ev.data).length)) { delete state.events[type]; continue; }
    state.events[type] = { on, data: isObj(ev.data) ? ev.data : {} };
  }
  if (!Array.isArray(state.eventSeen)) state.eventSeen = [];
  // Lời mời chơi minigame: chỉ giữ entry hợp lệ. Tạo object MỚI mỗi lần đọc — nếu dùng
  // chung tham chiếu với `saved` thì sửa của user này có thể lọt sang user khác.
  state.miniInvites = isObj(state.miniInvites) ? { ...state.miniInvites } : {};
  // Từ đã dùng của 3 game mới (cấm trùng, xoay vòng ngầm khi cạn) + lịch sử nối từ (hạn chế
  // trùng). Per-user, mỗi game một mảng. Copy mới để không dùng chung tham chiếu với `saved`.
  state.miniUsed = isObj(state.miniUsed) ? { ...state.miniUsed } : {};
  for (const [gid, arr] of Object.entries(state.miniUsed)) {
    state.miniUsed[gid] = Array.isArray(arr) ? arr.filter((w) => typeof w === 'string' && /^[a-z]{2,20}$/.test(w)).slice(-2000) : [];
  }
  // Thẻ bài: số nguyên 0..99, server giữ. Client chỉ đọc.
  state.cards = Math.min(99, num(state.cards));
  state.cardAwardLv = Math.min(8, num(state.cardAwardLv));
  state.cardDay = isObj(state.cardDay) ? { ...state.cardDay } : null;
  // Thông báo tặng thẻ: chỉ giữ khi có số dương; gộp dồn nên chỉ 1 object/user.
  state.cardNotice = isObj(state.cardNotice) && num(state.cardNotice.n) > 0
    ? { n: Math.min(99, num(state.cardNotice.n)), at: Number(state.cardNotice.at) || 0 }
    : null;
  for (const [gid, inv] of Object.entries(state.miniInvites)) {
    if (!isObj(inv) || !(Number(inv.at) > 0)) { delete state.miniInvites[gid]; continue; }
    state.miniInvites[gid] = { at: Number(inv.at), seen: inv.seen === true };
  }
  // Đại số tương tác: object theo dạng của word-chain, chỉ giữ entry hợp lệ (gen đề ở
  // scripts/math-algebra.mjs; ở đây KHÔNG validate nội dung đề để khỏi lệch luật).
  if (isObj(state.algebra)) {
    const a = state.algebra;
    state.algebra = {
      day: typeof a.day === 'string' ? a.day : '',
      used: num(a.used), bonus: num(a.bonus),
      run: isObj(a.run) ? a.run : null,
      recent: Array.isArray(a.recent) ? a.recent.filter((s) => typeof s === 'string').slice(-RECENT_MAX) : [],
    };
  } else state.algebra = null;
  // Bản danh mục quà user này đã được báo. Mỗi user báo đúng 1 lần/bản, không lặp.
  if (typeof state.rewardNewV !== 'string') state.rewardNewV = '';
  delete state.claimedSets; // mô hình cũ: đổi cả bộ một lần
  state.lastExamIds = isObj(state.lastExamIds) ? state.lastExamIds : {};
  state.issuedExams = Array.isArray(state.issuedExams) ? state.issuedExams : [];
  // Luật khoá 10 ngày cho đề đã bỏ (sếp chốt 2026-12-11): đề luôn random mỗi lần nên
  // luật gần như không chạy mà lại khó hiểu. Bỏ hẳn khoá dữ liệu cũ, không crash.
  delete state.usedExamSets;
  delete state.examDays;
  for (const key of ['rewards', 'redemptions', 'history', 'gifts']) if (!Array.isArray(state[key])) state[key] = [];
  state.notices = (Array.isArray(saved.notices) ? saved.notices : [])
    .filter((n) => isObj(n) && typeof n.text === 'string' && n.text)
    .map((n) => ({ id: String(n.id || ''), text: clean(n.text, 300), at: Number(n.at) || 0, seen: n.seen === true }))
    .slice(-20);
  // Kỳ tuần/tháng: sang kỳ mới thì bộ đếm và danh sách đã nhận tự reset.
  const wk = weekKey(now);
  const mo = monthKey(now);
  const prev = isObj(state.periods) ? state.periods : {};
  const fresh = (c) => (isObj(c) ? { ...emptyCounters(), ...c } : emptyCounters());
  const rollPeriod = (counters, key, newKey) => {
    const c = fresh(counters);
    if (!Array.isArray(c.subjects)) c.subjects = [];
    return key === newKey ? c : emptyCounters();
  };
  state.periods = {
    weekKey: wk,
    monthKey: mo,
    week: rollPeriod(prev.week, prev.weekKey, wk),
    month: rollPeriod(prev.month, prev.monthKey, mo),
    claimedWeek: prev.weekKey === wk && Array.isArray(prev.claimedWeek) ? prev.claimedWeek : [],
    claimedMonth: prev.monthKey === mo && Array.isArray(prev.claimedMonth) ? prev.claimedMonth : [],
  };
  // Quota bài luyện theo tháng: sang tháng mới chore sạch (mọi đề còn 5 lượt). Chưa có field
  // (user cũ) cũng như chưa dùng → KHÔNG trừ hồi tố.
  state.lessonQuota = lessonQuotaOf(state.lessonQuota, mo);
  return state;
}

export function writeState(data, userId, state) {
  data.users[userId] = state;
}

// Sổ cái điểm: MỘT dòng mỗi lần số dư đổi (cộng hoặc tiêu), kèm số dư sau khi đổi.
// Chỉ ghi thêm — không đụng logic chấm điểm. 20k dòng ≈ 1 năm, đủ để admin tra ngược.
export const LEDGER_MAX = 20000;
// Sổ thẻ bài: mỗi lần số thẻ đổi (nhiệm vụ / admin tặng / tiêu) ghi 1 dòng để admin tra.
// Không nằm trong state user (file data.json đã backup Telegram) — chỉ thêm, cap 5000.
export const CARD_LOG_MAX = 5000;
export function logCards(data, userId, delta, after, why = '') {
  const d = Math.round(Number(delta) || 0);
  if (!d) return;
  data.cardLog ||= [];
  data.cardLog.push({ userId, delta: d, at: Date.now(), after: Math.max(0, Math.round(Number(after) || 0)), why: String(why || '').slice(0, 80) });
  if (data.cardLog.length > CARD_LOG_MAX) data.cardLog = data.cardLog.slice(-CARD_LOG_MAX);
}
// ⚠️ project convention: mọi chỗ gọi logPoints() với gained > 0 PHẢI gọi noteXp() ngay
// cạnh đó (scripts/local-server.mjs == noteXp). Thiếu noteXp = user được cộng điểm mà
// admin không nhận thông báo Telegram (bug thật 2026-12-13: minigame/algebra bị bỏ sót).
export function logPoints(data, userId, type, gained, after, why = '') {
  const delta = Math.round(Number(gained) || 0);
  if (!delta) return;
  data.xpLog ||= [];
  data.xpLog.push({
    userId, type: String(type || '').slice(0, 20), gained: delta, at: Date.now(),
    after: Math.max(0, Math.round(Number(after) || 0)), why: String(why || '').slice(0, 60),
  });
  if (data.xpLog.length > LEDGER_MAX) data.xpLog = data.xpLog.slice(-LEDGER_MAX);
}

// Điểm danh mỗi ngày: 1 lần/ngày (giờ VN), server tự cộng nên app không tự khai.
export function claimDailyVisit(state) {
  const d = vnToday();
  if (state.lastVisitDay === d) return 0;
  state.lastVisitDay = d;
  state.xp = Math.min(1e7, num(state.xp) + DAILY_VISIT_XP);
  return DAILY_VISIT_XP;
}

export function giftPoints(state, amount, note = '') {
  const g = { id: `g-${Date.now()}-${Math.floor(Math.random() * 1000)}`, amount: Math.round(amount), note: clean(note, 120), at: Date.now(), seen: false };
  state.gifts = [...(state.gifts || []), g].slice(-50);
  return g;
}

// Thông báo hệ thống cho 1 user (hàng đợi, xem 1 lần). Trả về bản ghi vừa tạo.
export function unseenNotices(state) {
  return (Array.isArray(state?.notices) ? state.notices : []).filter((n) => isObj(n) && n.text && !n.seen).map((n) => ({ id: n.id, text: n.text, at: n.at }));
}

export function pushNotice(state, text, now = Date.now()) {
  const t = clean(text, 300).trim();
  if (!t) throw new Error('Nội dung thông báo không được để trống');
  const n = { id: `n-${now}-${Math.floor(Math.random() * 1000)}`, text: t, at: now, seen: false };
  state.notices = [...(state.notices || []), n].slice(-20);
  return n;
}

// ===== 12 Đêm: credit đêm 12 cho user chơi trước khi khoá (sếp chốt 951667297/298/300) =====
// u:zouk_ đã chơi xong đêm 12 bằng client cũ trước khi server chặn. Không bắt chơi lại:
//   - Từ lúc gắn credit: bấm đêm 12 → báo "Bạn đã hoàn thành đêm 12 rồi", chặn chơi lại.
//   - Đúng 21:00:00 ngày 24/12 VN: +300, done[12], xpLog, 1 thông báo chúc mừng Giáng sinh.
// Lazy-check mỗi lần đọc/ghi state (state/ping/action) + timer server → idempotent nhờ
// pending=false sau lần cộng; nếu done[12] đã có thật thì bỏ credit, không cộng đôi.
export function settleWinterCredit(data, userId, state, now = Date.now()) {
  const c = state?.winter12?.creditNight12;
  if (!isObj(c)) return { gained: 0, changed: false };
  let changed = false;
  // Notice chúc mừng: chỉ gửi khi câu chữ đã được sếp duyệt (CHRISTMAS_CREDIT_NOTICE khác rỗng).
  // Credit đã chốt trước đó mà chưa có chữ (noticePending) → gửi bù 1 lần ngay khi có chữ.
  if (c.noticePending === true && CHRISTMAS_CREDIT_NOTICE) {
    pushNotice(state, CHRISTMAS_CREDIT_NOTICE, now);
    c.noticePending = false;
    c.noticeSentAt = now;
    changed = true;
  }
  if (c.pending !== true || now < christmasCreditAtMs()) return { gained: 0, changed };
  if (state.winter12.done && state.winter12.done[FINAL_NIGHT]) { c.pending = false; return { gained: 0, changed: true }; }  // tự chơi đêm 12 rồi → không cộng lần 2
  const rate = typeof data?.config?.rate === 'number' ? data.config.rate : 1;
  const pts = Math.round(WINTER12_CREDIT_POINTS * rate);
  state.winter12.done = isObj(state.winter12.done) ? state.winter12.done : {};
  state.winter12.done[FINAL_NIGHT] = { right: 0, total: 0, at: now, credit: true };
  state.xp = Math.min(1e7, num(state.xp) + pts);
  c.pending = false;
  c.settledAt = now;
  c.points = pts;
  if (CHRISTMAS_CREDIT_NOTICE) { pushNotice(state, CHRISTMAS_CREDIT_NOTICE, now); c.noticeSentAt = now; }
  else c.noticePending = true;   // chờ sếp duyệt chữ
  if (data) logPoints(data, userId, 'winter12', pts, state.xp, '12 Đêm Giáng Sinh — đêm 12 (chúc mừng Giáng sinh)');
  return { gained: pts, changed: true };
}

// Mốc credit sắp tới (ms) của user có credit đang chờ — để server đặt timer đúng 21:00 24/12.
// Trả 0 nếu không có credit / đã xử lý.
export function winterCreditDueAt(state, now = Date.now()) {
  const c = state?.winter12?.creditNight12;
  if (!isObj(c) || c.pending !== true) return 0;
  return now < christmasCreditAtMs() ? christmasCreditAtMs() : 0;
}

// Thẻ giữ streak: mỗi ngày ĐÃ QUA mà user không học (streakDate < hôm qua) thì tự tiêu 1 thẻ
// để giữ streak thêm 1 ngày, nối streakDate lên ngày kế tiếp; lặp từng ngày nếu có nhiều thẻ.
// KHÔNG tiêu cho hôm nay (user còn thời gian học) — nếu streakDate === hôm nay hoặc hôm qua thì thôi.
// KHÔNG tiêu nếu không có thẻ hoặc streak đã đứt từ trước (streakDate cũ hơn hôm qua khi ví rỗng => dừng).
// Thông báo đúng câu chữ sếp yêu cầu; mỗi thẻ tiêu 1 thông báo. Idempotent theo streakDate.
export function settleStreakCards(state, userId, now = Date.now()) {
  const today = new Date(now).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
  const yday = isoAddDays(today, -1);
  let cards = Math.min(99, Math.floor(num(state.streakCards)));
  let last = String(state.streakDate || state.lastActiveDay || '');
  let used = 0;
  // Dữ liệu cũ chưa có streakDate: coi streak đã chốt ở lastActiveDay.
  if (!state.streakDate && state.lastActiveDay) { state.streakDate = state.lastActiveDay; last = state.streakDate; }
  if (!last || cards <= 0 || num(state.streak) <= 0) return { used: 0, changed: false };
  // Không hồi tố: thiếu mốc streakCardFrom (dữ liệu cũ) -> mốc = ngày sau streakDate (chỉ tiêu từ hôm qua trở đi).
  const from = /^\d{4}-\d{2}-\d{2}$/.test(String(state.streakCardFrom || '')) ? state.streakCardFrom : today;
  // Chỉ tiêu cho ngày ĐÃ QUA: từ ngày sau streakDate tới hôm qua.
  const missedFrom = isoAddDays(last, 1);
  if (missedFrom > yday) return { used: 0, changed: false };   // đã học hôm nay/hôm qua -> không tiêu
  if (missedFrom < from) return { used: 0, changed: false };
  // Thẻ chỉ tiêu cho NGÀY HÔM QUA (1 thẻ = 1 ngày): nếu lỡ ≥2 ngày mà ví không đủ phủ
  // thì không tiêu oan — streak đứt tự nhiên, giữ thẻ. Ví chỉ có 1 thẻ/ngày rơi nên thực tế
  // luôn là 1 ngày lỡ; nếu lỡ 2 ngày liên tiếp sẽ không tiêu để tránh đốt thẻ vô ích.
  let need = 0;
  for (let x = missedFrom; x <= yday && need <= 400; x = isoAddDays(x, 1)) need++;
  if (need <= 0 || cards < need) return { used: 0, changed: false };
  let d = missedFrom;
  for (let i = 0; i < need; i++) {
    cards -= 1;
    used += 1;
    state.streakDate = d;
    state.streak = Math.max(1, num(state.streak));
    pushNotice(state, `🛡️ Đã dùng 1 thẻ giữ streak — streak còn ${state.streak} ngày.`, now);
    d = isoAddDays(d, 1);
  }
  state.streakCards = cards;
  return { used, changed: true };
}
// Mở ngày mới: chỉ cập nhật NGÀY HOẠT ĐỘNG (activeDays, lastActiveDay) + bộ đếm ngày.
// Streak KHÔNG tăng ở đây nữa — chỉ tăng khi ngày đó đủ "đề hợp lệ" (đúng ≥90%) theo cấp,
// xem recordValidExam(). Ngày mới chụp luôn mức cần cho hôm nay (streakReq) theo cấp hiện tại.
export function touchDay(state) {
  const d = vnToday();
  // Lần đầu chạm dữ liệu cũ chưa có streakDate: giữ streak hiện có coi như đã chốt ở lastActiveDay
  // (kể cả khi lastActiveDay đã là hôm nay — trước khi cập nhật — để không reset oan streak).
  if (!state.streakDate) state.streakDate = state.lastActiveDay || '';
  if (state.lastActiveDay !== d) {
    state.lastActiveDay = d;
    state.activeDays = num(state.activeDays) + 1; // tổng số ngày có học, dùng cho mốc chăm chỉ
  }
  if (state.daily.date !== d) state.daily = { date: d, done: 0, goal: 3, scored: {}, counters: emptyCounters(), claimed: [] };
  if (state.streakDay !== d) {
    state.streakDay = d;
    state.streakValid = 0;
    state.streakValidKeys = [];
    state.streakReq = streakRequirement(levelFor(state.activeDays || 0, streakAlive(state)));
  }
}

const yesterdayStr = () => new Date(Date.now() - 864e5).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });

// Streak còn "sống" = ngày chốt streak (hoặc lastActiveDay với dữ liệu cũ) là hôm nay/hôm qua.
function streakAlive(state) {
  const last = String(state?.streakDate || state?.lastActiveDay || '');
  if (!last) return 0;
  const d = vnToday();
  return last === d || last === yesterdayStr() ? num(state?.streak) : 0;
}

// Ghi nhận 1 lượt "đề hợp lệ" (bài học / đề thử thách / boss đạt ≥90%). Mỗi bài/đề chỉ tính
// 1 lần/ngày (chặn cày lại cùng một bài). Đủ số theo cấp thì chốt streak hôm nay.
export function recordValidExam(state, key) {
  const d = vnToday();
  if (state.streakDay !== d) {
    state.streakDay = d;
    state.streakValid = 0;
    state.streakValidKeys = [];
    state.streakReq = streakRequirement(levelFor(state.activeDays || 0, streakAlive(state)));
  }
  const k = String(key || '').slice(0, 80);
  if (!Array.isArray(state.streakValidKeys)) state.streakValidKeys = [];
  if (k && state.streakValidKeys.includes(k)) return { valid: num(state.streakValid), req: num(state.streakReq) || 1, awarded: false, duplicate: true };
  if (k) state.streakValidKeys = [...state.streakValidKeys, k].slice(-50);
  state.streakValid = num(state.streakValid) + 1;
  const req = Math.max(1, num(state.streakReq) || 1);
  let awarded = false;
  if (state.streakValid >= req && state.streakAwardedDay !== d) {
    // Dữ liệu cũ chưa có streakDate: coi streak hiện có đã chốt ở lastActiveDay (hôm nay = đã tính,
    // hôm qua = nối tiếp +1) thay vì reset về 1.
    if (!state.streakDate) state.streakDate = String(state.lastActiveDay || '');
    const prev = String(state.streakDate || '');
    if (prev === d) state.streak = Math.max(1, num(state.streak));
    else state.streak = prev === yesterdayStr() ? num(state.streak) + 1 : 1;
    state.streakDate = d;
    state.streakAwardedDay = d;
    awarded = true;
  }
  return { valid: state.streakValid, req, awarded };
}

// Thông tin streak cho client: streak còn sống, hôm nay cần gì / đã làm mấy đề hợp lệ.
export function streakInfoForClient(state, now = new Date()) {
  const d = now.toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
  const streak = streakForClient(state, now);
  const lv = levelFor(state?.activeDays || 0, streak);
  const today = state?.streakDay === d;
  const req = today && num(state?.streakReq) > 0 ? num(state.streakReq) : streakRequirement(lv);
  const valid = today ? num(state?.streakValid) : 0;
  const awarded = state?.streakAwardedDay === d || (String(state?.streakDate || '') === d && valid >= req);
  return { streak, req, valid, awarded, met: valid >= req || awarded, lv: lv.lv, levelName: lv.name, levelEmoji: lv.emoji, popupDay: String(state?.streakPopupDay || '') };
}

// Bản daily gửi cho app: nếu state còn của hôm qua thì trả bản rỗng của hôm nay,
// để nhiệm vụ app hiện đúng ngày và khớp với bộ đếm server dùng khi nhận thưởng.
export function dailyForClient(state, now = Date.now()) {
  const d = vnToday();
  if (state.daily?.date === d) return state.daily;
  return { date: d, done: 0, goal: 3, scored: {}, counters: emptyCounters(), claimed: [] };
}

// Seed dữ liệu để test nhanh, chỉ dùng cho tài khoản test do admin tạo.
// level: 1 nhẹ (điểm nhiều, chưa học) · 2 gần đủ (học cả chương, có thẻ, vài đơn)
//        3 đủ hết (mọi bài 3 sao, sưu tập đủ bộ, hộp đổi đời chưa mở để test mở hộp).
export function seedUser(data, userId, level = 2, opts = {}) {
  const lv = Math.min(3, Math.max(1, Number(level) || 2));
  const rate = num(data.config?.rate) || 1;
  const state = readState(data, userId);
  const today = vnToday();
  const streak = opts.streak ?? (lv === 1 ? 1 : lv === 2 ? 12 : 95);
  const xpByLevel = { 1: 1200, 2: 5200, 3: 9000 };
  state.xp = Math.max(num(state.xp), Math.round((opts.xp ?? xpByLevel[lv]) * rate));
  state.streak = streak;
  state.activeDays = Math.max(streak, lv * 31);
  state.lastActiveDay = today;
  state.lastVisitDay = today;
  state.daily = { date: today, done: lv === 1 ? 0 : 2, goal: 3, scored: {}, counters: emptyCounters(), claimed: [] };

  // Tiến trình bài học: lv 1 chưa học, lv 2 nửa chương đầu mỗi chương, lv 3 tất cả.
  state.progress = lv === 1 ? {} : { ...state.progress };
  if (lv >= 2) {
    for (const subject of SUBJECTS) {
      for (const [idx, chapter] of chaptersOf(STEPS[subject]).entries()) {
        if (lv === 2 && idx > 0) continue;
        for (const step of chapter.steps) {
          const key = `${subject}:${step.id}`;
          state.progress[key] = { stars: 3, best: 3, perfect: true };
        }
      }
    }
    // Thẻ: lv 2 mở vài thẻ, lv 3 đủ cả 6 bộ (còn hộp đổi đời chưa mở).
    const cards = lv === 2
      ? [...cardsInRank('easy').slice(0, 6), ...cardsInRank('mid').slice(0, 3), ...cardsInRank('hard').slice(0, 2)]
      : Object.keys(state.cardCopies).length && opts.keepCards ? null : [...cardsInRank('easy'), ...cardsInRank('mid'), ...cardsInRank('hard')];
    if (cards) for (const c of cards) state.cardCopies[c.key] = Math.max(1, Number(state.cardCopies[c.key]) || 0);
    state.spentCards = {};
    // Boss lv 3: hạ hết chương đầu mỗi môn cho có huy hiệu.
    if (lv === 3) for (const subject of SUBJECTS) state.chapters[chapterKey(subject, 0)] = { cleared: true, stars: 3, at: Date.now() };
  }

  // Lịch sử thi thử vài lượt để trang chủ có số liệu.
  if (lv >= 2) {
    const subjects = SUBJECTS;
    state.history = [0, 1, 2].map((i) => ({ subject: subjects[i % 3], score: [90, 75, 100][i], correct: [9, 6, 10][i], total: 10, at: Date.now() - i * 864e5 })).slice(0, 30);
  }

  // Đơn quà: lv 2 một đơn chờ, lv 3 thêm đơn đã gửi và đơn bán lại.
  if (level >= 2 && !(state.redemptions || []).length) {
    const pool = effectiveRewards(data.config).filter((r) => !r.mystery && fromBox(r));
    const pick = (i) => pool[Math.min(pool.length - 1, i)];
    const mk = (r, at, extra = {}) => ({ rid: `order-seed-${userId}-${at}`, rewardId: r.id, name: r.name, icon: r.icon, cost: r.cost, at, fulfilled: false, fulfilledAt: 0, ...extra });
    state.redemptions = [mk(pick(5), Date.now() - 3600_000)];
    if (lv === 3) {
      state.redemptions.push(mk(pick(10), Date.now() - 2 * 864e5, { fulfilled: true, fulfilledAt: Date.now() - 864e5 }));
      state.redemptions.push(mk(pick(2), Date.now() - 3 * 864e5, { sold: true, refund: Math.round(pick(2).cost * 0.6) }));
    }
  }
  state.lifeBoxClaimed = lv === 3 ? false : state.lifeBoxClaimed;
  writeState(data, userId, state);
  return state;
}

// Chuỗi ngày chỉ còn hiệu lực nếu lần học cuối là hôm nay hoặc hôm qua. Nghỉ từ 2 ngày
// trước thì chuỗi đã đứt; trả 0 cho client để topbar không khoe "🔥96" của tuần trước.
// Chỉ đổi bản gửi client — dữ liệu gốc giữ nguyên, học lại thì touchDay tự tính tiếp.
export const streakForClient = (state, now = new Date()) => {
  const last = String(state?.streakDate || state?.lastActiveDay || '');
  if (!last) return 0;
  const today = now.toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
  const yesterday = new Date(now.getTime() - 864e5).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
  return last === today || last === yesterday ? num(state?.streak) : 0;
};

// Mốc thời gian để chọn bộ nhiệm vụ tuần/tháng khớp với kỳ đang ghi trong state (tuần/tháng VN).
export const periodNowOf = (state, now = Date.now()) => {
  const p = state?.periods || {};
  const wk = p.weekKey, mk = p.monthKey;
  const wOk = !wk || wk === weekKey(now);
  const mOk = !mk || mk === monthKey(now);
  if (wOk && mOk) return now;
  // State còn ghi tuần cũ (chưa readState lại): dùng mốc giữa tuần cũ (thứ Hai 12:00 VN).
  if (wk && !wOk) {
    const t = Date.parse(wk + 'T12:00:00+07:00');
    if (mOk || mk === monthKey(t)) return t;
  }
  if (mk && !mOk) return Date.parse(mk + '-15T12:00:00+07:00');
  return now;
};
export function stateForClient(state, userId, now = Date.now()) {
  const daily = dailyForClient(state);
  const missions = missionsFor(daily.date, userId).map((m) => ({ ...m, progress: missionProgress(m, daily.counters), claimed: daily.claimed.includes(m.id) }));
  // Kỳ tháng theo tháng của state (giờ VN lúc ghi nhận), không theo đồng hồ mỗi lần gọi — tháng 12/2026 giữ nguyên bộ cũ tới hết tháng.
  const periodNow = periodNowOf(state, now);
  const periods = periodMissions(userId, periodNow).map((m) => {
    const counters = m.period === 'week' ? state.periods.week : state.periods.month;
    const claimed = m.period === 'week' ? state.periods.claimedWeek : state.periods.claimedMonth;
    return { ...m, progress: missionProgress(m, counters), claimed: claimed.includes(m.id) };
  });
  const collection = collectionOf(state.cardCopies, state.spentCards);
  const cardMissions = cardMissionsForClient(state, daily.counters);
  const up = ultraPiecesOf(state);
  return { ...state, ultraPieces: up, ultraArt: ultraOpenedPieces(up), notices: unseenNotices(state), streak: streakForClient(state), streakInfo: streakInfoForClient(state), daily, missions, cardMissions, cards: cardsOf(state), cardNotice: isObj(state.cardNotice) ? { ...state.cardNotice } : null, periodMissions: periods, collection, allSetsReady: allSetsReady(state.cardCopies, state.spentCards), lifeBox: LIFE_BOX, shopV: shopVersionOf(state) };
}

// Bản "danh mục quà" user đã được báo gần nhất — dedupe theo từng user.
export const shopVersionOf = (state) => String(state?.rewardNewV || '');

// Dựng bản ghi trace chi tiết cho 1 lượt sự kiện (câu hỏi). Mọi số thời gian đến từ CLIENT
// chỉ được dùng để tham khảo (clamp 0..6h; nếu thiếu/sai thì để null) — không bao giờ làm
// hỏng luồng chơi; server luôn ghi mốc giờ server (ms + ISO + giờ VN).
const TRACE_MAX_MS = 6 * 3600 * 1000;
const traceVn = (ts) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).format(new Date(ts)).replace(' ', 'T');
function buildTrace({ userId, event, setId, source, items, startedAt, meta = {}, gained = 0, passed = null, at = Date.now() }) {
  const now = Date.now();
  let srvStart = Number.isFinite(startedAt) && startedAt > 0 && startedAt <= now ? startedAt : null;
  const norm = (it) => {
    const shown = Number.isFinite(it.shownAt) && it.shownAt > 0 && it.shownAt <= now ? it.shownAt : null;
    const ans = Number.isFinite(it.answeredAt) && it.answeredAt > 0 && it.answeredAt <= now ? it.answeredAt : null;
    let dur = shown != null && ans != null ? ans - shown : null;
    if (dur != null) dur = Math.max(0, Math.min(TRACE_MAX_MS, dur));
    if (srvStart == null && shown != null && shown <= now) srvStart = shown;
    const picks = (Array.isArray(it.picks) ? it.picks : []).slice(0, 20).map((p) => {
      const at = Number(p && p.at), picked = Number(p && p.picked);
      if (!Number.isFinite(at) || at <= 0 || at > now || !Number.isInteger(picked) || picked < 0 || picked > 9) return null;
      return { at, picked };
    }).filter(Boolean);
    return {
      picks,
      qid: it.qid, index: it.index,
      shownAt: shown, shownAtIso: shown != null ? new Date(shown).toISOString() : null, shownAtVn: shown != null ? traceVn(shown) : null,
      answeredAt: ans, answeredAtIso: ans != null ? new Date(ans).toISOString() : null, answeredAtVn: ans != null ? traceVn(ans) : null,
      durationMs: dur,
      picked: it.picked, answer: it.answer, pickedText: it.pickedText || '', answerText: it.answerText || '',
      right: !!it.right,
    };
  };
  const qs = items.map(norm);
  const firstAns = qs.map((q) => q.answeredAt).filter((v) => v != null).sort((a, b) => a - b)[0] ?? null;
  const lastAns = qs.map((q) => q.answeredAt).filter((v) => v != null).sort((a, b) => a - b).at(-1) ?? null;
  const totalDur = srvStart != null && lastAns != null ? Math.max(0, Math.min(TRACE_MAX_MS, lastAns - srvStart)) : null;
  return {
    type: 'trace', at: now, atIso: new Date(now).toISOString(), atVn: traceVn(now),
    userId, event, setId: String(setId), source: String(source || 'api').slice(0, 40),
    startedAt: srvStart, startedAtIso: srvStart != null ? new Date(srvStart).toISOString() : null, startedAtVn: srvStart != null ? traceVn(srvStart) : null,
    endedAt: now, endedAtIso: new Date(now).toISOString(), endedAtVn: traceVn(now),
    totalMs: totalDur,
    correct: qs.filter((q) => q.right).length, total: qs.length, passed, gained,
    firstAnsweredAt: firstAns, lastAnsweredAt: lastAns,
    meta, items: qs,
  };
}
// Đọc meta thời gian client gửi kèm (tuỳ chọn): { source?, startedAt?, times: { qid: {shownAt, answeredAt} } }.
const traceOpts = (a) => {
  const tm = isObj(a && a.times) ? a.times : {};
  const src = typeof (a && a.source) === 'string' ? a.source : (tm._source ? String(tm._source) : 'api');
  const startedAt = Number(a && a.startedAt);
  const timesOf = (qid) => {
    const x = isObj(tm[qid]) ? tm[qid] : {};
    return { shownAt: Number(x.shownAt), answeredAt: Number(x.answeredAt), picks: Array.isArray(x.picks) ? x.picks : [] };
  };
  return { source: src, startedAt: Number.isFinite(startedAt) ? startedAt : null, timesOf };
};

export function applyAction(data, userId, action, actionId, now = Date.now()) {
  const config = data.config;
  const rate = typeof config.rate === 'number' ? config.rate : 1;
  // Credit đêm 12 (nếu đã tới 21:00 24/12 VN) phải chốt trước khi xử lý hành động, để:
  // - user không chơi lại được đêm 12; - thông báo chúc mừng nằm trong state trả về;
  // - xpLog ghi đúng thứ tự. Không tác dụng trước 21:00 24/12 (settle trả 0).
  {
    const pre = readState(data, userId);
    let preChanged = settleWinterCredit(data, userId, pre).changed;
    if (settleStreakCards(pre, userId).changed) { preChanged = true; }
    if (preChanged) writeState(data, userId, pre);
  }
  const idemKey = actionId ? `${userId}:${actionId}` : '';
  if (idemKey && data.idem[idemKey]) {
    const prev = data.idem[idemKey];
    // Trả lại correct/total đã lưu để client không hiện 0% khi mạng đứt sau khi ghi thành công.
    // gained = 0: lần này không cộng thêm điểm.
    return { duplicate: true, gained: 0, limited: !!prev.limited, limitReason: prev.limitReason || '', correct: prev.correct ?? 0, total: prev.total ?? 0, maxStreak: prev.maxStreak ?? 0, combo: prev.combo ?? 1, opened: prev.opened ?? null, boss: prev.boss ?? null, card: prev.card ?? null, lifeBox: prev.lifeBox ?? null, passed: prev.passed ?? null, piece: prev.piece ?? null, bonus: prev.bonus ?? 0, gift: prev.gift ?? null, lixi: prev.lixi ?? null, streakGain: prev.streakGain ?? null, streakCardDrop: prev.streakCardDrop ?? 0, ultraPiece: prev.ultraPiece ?? 0, missions: prev.missions, state: stateForClient(readState(data, userId), userId, now) };
  }
  const state = readState(data, userId, now);
  const a = action || {};

  // Event chỉ mở khi user được bật VÀ khung ngày của loại đó đang trong hạn.
  // Cùng một câu lỗi cho mọi lý do — không lộ "sắp mở" hay "đã hết hạn" ra client.
  const eventLive = (type) => eventPhaseOpen(eventPhaseFor(state, config, type));
  let items = [];     // chi tiết đáp án của lượt làm bài này (chỉ để ghi nhật ký)
  let attempt = null; // dòng nhật ký lượt làm bài (admin trace), null nếu không phải lượt làm bài
  let gained = 0;
  let spend = 0;      // số điểm BỊ TRỪ (mua quà) — ghi sổ cái âm, không đụng `gained`
  let extra = 0;      // điểm cộng ngoài `gained` (thưởng boss lần đầu) — chỉ để ghi sổ cái
  let why = '';       // lý do ghi kèm sổ cái điểm (admin đọc)
  let cardGain = 0;   // thẻ bài vừa nhận từ nhiệm vụ (ghi sổ thẻ, không phải điểm)
  let streakCardDrop = 0; // thẻ giữ streak vừa rơi từ nhiệm vụ ngày (0/1)
  let limitReason = '';  // '' | 'lessonQuota' | 'lessonDaily' | 'lessonTotal' | 'examSlots' | 'examTotal' | 'bossSlots' (hết quota tính điểm)
  let limited = false;
  let correct = 0;
  let total = 0;
  let maxStreak = 0;
  let combo = 1;
  let fixedExam = false;
  let opened = null; // kết quả hộp bí ẩn, trả về cho app hiển thị
  let card = null;
  let boss = null;
  let lifeBox = null;
  let passed = null; // event vùng đất: lượt chơi này có đạt ngưỡng không (null = không phải lượt đố)
  let streakGain = null; // streak theo cấp: { valid, req, awarded } nếu lượt này là đề hợp lệ
  let piece = null;  // event vùng đất: mảnh ghép vừa rơi + đã mở chuyện vùng / đủ 6 vùng chưa
  let ultraPiece = 0; // quà tối thượng: số mảnh ghép vừa mở khi nhận nhiệm vụ tháng (0 = không mở)
  let bonus = 0;     // điểm chuyện đặc biệt (+200 / +1000) để client biết mở hiệu ứng
  let gift = null;   // event vùng đất: quà thật của địa danh vừa mở bức tranh
  let lixiOut = null; // Tết: kết quả mở bao lì xì (null = không phải lượt mở bao)
  let trace = null;   // log trace chi tiết thời gian từng câu/từng bài (sự kiện) — trả riêng cho server
  if (a.type === 'complete' || a.type === 'exam' || a.type === 'boss') {
    const subject = clean(a.subject, 20);
    if (!SUBJECTS.includes(subject)) throw new Error('Môn không hợp lệ');
    let expectedIds = null;
    let issuedKey = null;
    let bossChapter = null;
    let stepTitle = '';
    if (a.type === 'complete') {
      const step = STEPS[subject].find((s) => s.id === clean(a.stepId, 60));
      if (!step) throw new Error('Bài học không hợp lệ');
      expectedIds = step.questions.map((q) => q.id);
      stepTitle = clean(step.title, 80);
    } else if (a.type === 'boss') {
      const idx = Number(a.chapterIdx);
      const chapters = chaptersOf(STEPS[subject]);
      const chapter = chapters[idx];
      if (!chapter) throw new Error('Chương không hợp lệ');
      bossChapter = chapterKey(subject, idx);
      // Boss chỉ mở khi đã học hết bài trong chương — cày thật mới vào được.
      const doneAll = chapter.steps.every((s) => (state.progress[`${subject}:${s.id}`]?.stars || 0) > 0);
      if (!doneAll) throw new Error('Học hết các bài trong chương trước đã nhé');
      expectedIds = new Set(chapter.steps.flatMap((s) => s.questions.map((q) => q.id)));
    } else {
      // Đề thi thử CHỈ dùng đề trộn ngẫu nhiên do server phát (sếp chốt 2026-12-11).
      // Đề cũ vẫn chấp nhận làm lại (luật lặp bên dưới xử lý điểm), miễn còn trong 20 đề gần nhất.
      const ids = a.answers && typeof a.answers === 'object' && !Array.isArray(a.answers) ? Object.keys(a.answers) : [];
      const issued = state.issuedExams.find((e) => isObj(e) && e.subject === subject && e.key === setKey(ids) && Array.isArray(e.ids));
      if (!issued) throw new Error('Đề thi không hợp lệ hoặc đã dùng');
      expectedIds = issued.ids;
      issuedKey = issued.key;
    }
    ({ correct, total, maxStreak, items } = gradeAnswers(subject, a.answers, expectedIds));
    const pct = Math.round((correct / total) * 100);
    const stars = pct >= 90 ? 3 : pct >= 60 ? 2 : pct > 0 ? 1 : 0;
    touchDay(state);
    state.daily.date = state.lastActiveDay;
    // "Đề hợp lệ" cho streak: đúng ≥90% và đủ câu (≥4). Mỗi bài/đề/boss chỉ tính 1 lần/ngày.
    // Bài học 4–5 câu nên ≥90% thực tế = đúng hết; đề 10 câu = 9–10 câu; boss cũng tính.
    if (total >= 4 && pct >= 90) {
      const examKey = a.type === 'exam'
        ? `${subject}:exam:${issuedKey || setKey(expectedIds || [])}`
        : a.type === 'boss'
          ? `${subject}:boss:${clean(a.chapterIdx, 6)}`
          : `${subject}:lesson:${clean(a.stepId, 60)}`;
      streakGain = recordValidExam(state, examKey);
    }
    state.daily.done = num(state.daily.done) + 1;
    // Bộ đếm nhiệm vụ ngày. Boss không cộng "correct/bestStreak" (đánh lại vô hạn sẽ cày
    // nhiệm vụ quá nhanh) nhưng được tính riêng cho nhiệm vụ "hạ boss".
    // Cộng vào cả bộ đếm ngày lẫn tuần/tháng (tuần/tháng reset riêng theo kỳ).
    // CHỈ cộng cho lượt thật sự được tính điểm (xem `counted` bên dưới) — luyện thêm
    // không còn bơm nhiệm vụ (sếp chốt 2026-12-11, phương án B).
    const buckets = [state.daily.counters, state.periods.week, state.periods.month];
    const bump = (field, n = 1) => { for (const b of buckets) b[field] = num(b[field]) + n; };
    const raise = (field, n) => { for (const b of buckets) b[field] = Math.max(num(b[field]), n); };
    const markSubject = () => { for (const b of buckets) if (!b.subjects.includes(subject)) b.subjects = [...b.subjects, subject]; };
    const bumpTurnCounters = () => {
      if (a.type === 'boss') return;
      bump('correct', correct);
      raise('bestStreak', maxStreak);
      markSubject();
      if (a.type === 'exam') bump('exams');
      if (a.type === 'exam' && pct >= 60) bump('examHigh');
      // "Làm đúng hết một bài hoặc một đề": mọi câu đúng và có ít nhất 4 câu.
      if (correct === total && total >= 4) bump('perfect');
      // Phút học: mỗi câu ~1 phút, chặn trần 60 phút/lượt để không cày thời gian.
      bump('minutes', Math.min(60, total));
    };
    const stepKey = `${subject}:${clean(a.stepId, 60)}`;
    // Đúng 100% là điều kiện mở thẻ; mỗi bài chỉ rơi thẻ 1 lần (bấm lại không farm).
    const cardReady = a.type === 'complete' && correct === total && total > 0;
    const firstOfStep = a.type === 'complete' && (state.progress[stepKey]?.stars || 0) === 0 && stars > 0;
    // ---- Tính điểm TRƯỚC khi ghi tiến trình: quyết định lượt này có "tính" hay không,
    // rồi mới cộng bộ đếm nhiệm vụ cho đúng lượt tính điểm (sếp chốt 2026-12-11, phương án B).
    // Quota (sếp chốt 2026-12-18, Telegram 951667308/309/316/317):
    //   bài luyện phải thoả CẢ BA: 5 lượt / ĐỀ / tháng dương lịch VN (reset 00:00 ngày 1),
    //   3 lượt / MÔN / ngày VÀ 9 lượt TỔNG mọi môn / ngày (reset 00:00 VN).
    //   Đề thi 2/môn/ngày VÀ 6 đề TỔNG mọi môn / ngày. Boss 1/ngày TỔNG.
    // Vượt quota = vẫn lưu tiến trình, 0 điểm, không bơm nhiệm vụ. Lượt 0 điểm (sai hết)
    // không tiêu quota.
    const quotaMode = a.type === 'exam' ? 'exam' : a.type === 'boss' ? 'boss' : 'lesson';
    // Combo chỉ nhân cho đề thi: bài học đã thưởng theo sao (cố định), boss thưởng cố định.
    combo = a.type === 'exam' ? comboFactor(maxStreak, total, correct) : 1;
    let base = a.type === 'complete'
      ? (firstOfStep ? 10 + stars * 5 : stars * 5)
      : a.type === 'boss' ? 0 : correct * 2;
    const candidate = Math.round(base * combo * rate);
    let counted = false;
    if (candidate > 0) {
      if (quotaMode === 'lesson') {
        const mo = monthKey();
        if (lessonQuotaLeft(state.lessonQuota, stepKey, mo) <= 0) {
          limited = true;
          limitReason = 'lessonQuota';
        } else if (quotaLeft(state.daily, 'lesson', subject) <= 0) {
          limited = true;
          limitReason = 'lessonDaily';
        } else if (quotaTotalLeft(state.daily, 'lesson') <= 0) {
          limited = true;
          limitReason = 'lessonTotal';
        } else {
          state.lessonQuota = lessonQuotaTake(state.lessonQuota, stepKey, mo);
          state.daily.scored = quotaTake(state.daily, 'lesson', subject);
          counted = true;
        }
      } else if (quotaMode === 'exam' && quotaLeft(state.daily, 'exam', subject) > 0 && quotaTotalLeft(state.daily, 'exam') <= 0) {
        limited = true;
        limitReason = 'examTotal';
      } else if (quotaLeft(state.daily, quotaMode, subject) > 0) {
        state.daily.scored = quotaTake(state.daily, quotaMode, subject);
        counted = true;
      } else {
        limited = true;
        limitReason = quotaMode === 'exam' ? 'examSlots' : 'bossSlots';
      }
    }
    if (counted) {
      gained = candidate;
      state.xp = num(state.xp) + gained;
      bumpTurnCounters();
    }
    // ---- Cập nhật tiến trình (luôn lưu, kể cả lượt không tính điểm).
    if (a.type === 'complete') {
      const key = stepKey;
      const prev = state.progress[key] || { stars: 0, best: 0 };
      // Giữ nguyên cờ perfect: làm lại bài (kể cả sai vài câu) không được làm mất thẻ đã nhặt.
      state.progress[key] = { stars: Math.max(prev.stars, stars), best: Math.max(prev.best, stars) };
      if (prev.perfect) state.progress[key].perfect = true;
      if (firstOfStep && counted) bump('lessons');
      if (cardReady && !prev.perfect) {
        state.progress[key].perfect = true;
        // Lần đúng 100% đầu tiên: mở ngẫu nhiên thuần 1 thẻ của rank bài (Dễ/Trung bình/Khó)
        // — mọi thẻ cùng rank đồng xác suất, không ưu tiên thẻ chưa sở hữu (sếp chốt 951667310).
        const step = STEPS[subject].find((s) => s.id === clean(a.stepId, 60));
        const rank = rankOfLevel(step?.level);
        const pick = rollCard(rank, state.cardCopies);
        if (pick) {
          state.cardCopies[pick.key] = (Number(state.cardCopies[pick.key]) || 0) + 1;
          if (counted) {
            bump('cards');
            if (rank === 'hard') bump('hardCards');
          }
          card = { key: pick.key, name: pick.card.name, emoji: pick.card.emoji, themeId: pick.theme.id, themeTitle: pick.theme.title, themeIcon: pick.theme.icon, rank, isNew: state.cardCopies[pick.key] === 1 };
        }
      }
    } else if (a.type === 'exam') {
      state.history.unshift({ subject, score: pct, correct, total, at: Date.now() });
      state.history = state.history.slice(0, 30);
    } else {
      // Boss chương: cần >=80% mới qua; qua lần đầu được thưởng điểm.
      const passed = pct >= 80;
      const prev = state.chapters[bossChapter] || { cleared: false };
      // cleared = thắng lượt NÀY (để UI hiện đúng kết quả); bonus chỉ lần đầu phá chương.
      // Quota boss: 1 lượt tính điểm/ngày TỔNG (mọi chương mọi môn). Boss thứ 2 vẫn
      // qua được, vẫn ghi cleared, nhưng 0 thưởng + limitReason='bossSlots'.
      const firstClear = passed && !prev.cleared && quotaLeft(state.daily, 'boss', subject) > 0;
      // Chơi lại chỉ để chơi: không cộng điểm, không đếm vào nhiệm vụ boss lần nữa.
      if (firstClear) {
        state.daily.scored = quotaTake(state.daily, 'boss', subject);
        state.daily.counters.bosses = num(state.daily.counters.bosses) + 1;
        state.periods.week.bosses = num(state.periods.week.bosses) + 1;
        state.periods.month.bosses = num(state.periods.month.bosses) + 1;
      } else if (passed && !prev.cleared) {
        // Qua lần đầu nhưng hết quota boss hôm nay.
        limited = true;
        limitReason = 'bossSlots';
      }
      if (passed) {
        // Giữ hạng sao cao nhất cho huy hiệu chương.
        state.chapters[bossChapter] = { cleared: true, stars: Math.max(prev.stars || 0, stars), at: Date.now() };
      }
      boss = { chapter: bossChapter, cleared: passed, firstClear, bonus: firstClear ? Math.round(40 * rate) : 0 };
      if (firstClear) { state.xp = num(state.xp) + boss.bonus; extra += boss.bonus; }
    }
    // Nhật ký cho admin: một dòng/lượt, kèm từng câu đã chọn. Server ghi ra file riêng.
    attempt = {
      at: Date.now(), userId, mode: a.type, subject,
      stepId: a.type === 'complete' ? clean(a.stepId, 60) : '',
      stepTitle: a.type === 'boss' ? `Boss chương ${Number(a.chapterIdx) + 1}` : stepTitle,
      correct, total, maxStreak, gained, items,
    };
    try {
      const qTimes = traceOpts(a);
      const aItems = items.map((it, idx) => {
        const tm = qTimes.timesOf(it.id);
        return { qid: it.id, index: idx, shownAt: tm.shownAt, answeredAt: tm.answeredAt, picks: tm.picks, picked: it.picked, answer: it.answer, pickedText: it.pickedText, answerText: it.answerText, right: it.ok };
      });
      trace = buildTrace({ userId, event: a.type, setId: a.type === 'complete' ? clean(a.stepId, 60) : (a.type === 'boss' ? 'boss-' + clean(a.chapterIdx, 6) : subject), source: qTimes.source, items: aItems, startedAt: qTimes.startedAt, passed: null, meta: { subject, mode: a.type, stepTitle: attempt.stepTitle, maxStreak } });
    } catch { trace = null; }
    why = `${SUBJECT_NAMES[subject] || subject} · ${correct}/${total}${attempt.stepTitle ? ` · ${attempt.stepTitle}` : ''}${gained ? '' : ' (không cộng)'}`.slice(0, 60);
  } else if (a.type === 'claimSet') {
    // Đổi thưởng bộ: tiêu 1 bản mỗi loại thẻ trong bộ. Bản trùng còn lại dùng cho lần sau.
    const themeId = clean(a.setId, 40);
    const theme = themeById(themeId);
    if (!theme) throw new Error('Bộ thẻ không tồn tại');
    const found = setStatus(theme, state.cardCopies, state.spentCards);
    if (!found.ready) {
      const left = found.size - found.have;
      throw new Error(`Còn ${left} loại thẻ chưa có — mở thêm đã nhé`);
    }
    for (const slot of found.slots) state.spentCards[slot.key] = (Number(state.spentCards[slot.key]) || 0) + 1;
    gained = found.reward;
    state.xp = num(state.xp) + gained;
    why = `Đổi thưởng bộ thẻ: ${theme.title}`;
    lifeBox = { kind: 'set', title: theme.title, bonus: gained };
  } else if (a.type === 'claimLifeBox') {
    // Đổi đời: đủ cả 6 bộ thẻ → mở MỘT MÓN QUÀ THẬT (quay như hộp bí ẩn), không cộng điểm.
    if (state.lifeBoxClaimed) throw new Error('Bạn đã mở hộp đổi đời rồi');
    if (!allSetsReady(state.cardCopies, state.spentCards)) throw new Error('Chưa đủ cả 6 bộ thẻ — sưu tầm tiếp nhé');
    const liveStreak = streakForClient(state);
    const level = levelFor(state.activeDays || 0, liveStreak);
    const item = rollMysteryBox(LIFE_BOX.cost, effectiveRewards(config), {
      boxId: LIFE_BOX.boxId, activeDays: state.activeDays || 0, streak: liveStreak, maxCost: level.maxCost,
    });
    if (!state.rewards.includes(item.id)) state.rewards = [...state.rewards, item.id].slice(-200);
    state.redemptions = [...state.redemptions, {
      rid: `order-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      rewardId: item.id, name: item.name, icon: item.icon, cost: num(item.cost),
      boxCost: LIFE_BOX.cost, boxId: LIFE_BOX.boxId, fromLifeBox: true, at: Date.now(), fulfilled: false, fulfilledAt: 0,
    }].slice(-200);
    state.lifeBoxClaimed = true;
    lifeBox = { kind: 'life', title: LIFE_BOX.name, item: { id: item.id, name: item.name, icon: item.icon, cost: num(item.cost) } };
  } else if (a.type === 'claimCardMission') {
    // Nhiệm vụ thưởng thẻ bài (sếp chốt 2026-12-12): 2 nhiệm vụ đề, trần 2 thẻ/ngày,
    // idempotent 1 lần/ngày/nhiệm vụ. Đếm bằng counter thật, server tự kiểm.
    const out = claimCardMission(state, clean(a.missionId, 20), state.daily.counters);
    gained = 0;
    why = `Nhiệm vụ thẻ: ${clean(a.missionId, 20)}`;
    cardGain = out.gained;
  } else if (a.type === 'claimMission') {    touchDay(state);
    const mid = clean(a.missionId, 20);
    const period = clean(a.period, 10) || 'day';
    if (!['day', 'week', 'month'].includes(period)) throw new Error('Nhiệm vụ không hợp lệ');
    const missions = period === 'day'
      ? missionsFor(state.daily.date, userId)
      : periodMissions(userId, periodNowOf(state, now)).filter((m) => m.period === period);
    const mission = missions.find((m) => m.id === mid);
    if (!mission) throw new Error('Nhiệm vụ không hợp lệ');
    const claimedList = period === 'day' ? state.daily.claimed : period === 'week' ? state.periods.claimedWeek : state.periods.claimedMonth;
    const counters = period === 'day' ? state.daily.counters : period === 'week' ? state.periods.week : state.periods.month;
    if (claimedList.includes(mid)) throw new Error('Nhiệm vụ này đã nhận thưởng rồi');
    if (missionProgress(mission, counters) < mission.target) throw new Error('Chưa hoàn thành nhiệm vụ này');
    if (period === 'day') state.daily.claimed = [...state.daily.claimed, mid];
    else if (period === 'week') state.periods.claimedWeek = [...state.periods.claimedWeek, mid];
    else state.periods.claimedMonth = [...state.periods.claimedMonth, mid];
    gained = mission.reward;
    state.xp = num(state.xp) + gained;
    why = `Nhiệm vụ ${period === 'day' ? 'ngày' : period === 'week' ? 'tuần' : 'tháng'}: ${mission.text}`;
    // Quà tối thượng: mỗi nhiệm vụ tháng nhận thành công mở thêm đúng 1 mảnh ghép kế tiếp (1→5). Đã đủ 5 thì thôi.
    if (period === 'month') {
      const had = ultraPiecesOf(state);
      if (had < ULTRA_PIECES) { state.ultraPieces = had + 1; ultraPiece = state.ultraPieces; }
    }
    // Thẻ giữ streak: chỉ nhiệm vụ ngày có freeze:true, tất định 50% theo user+ngày+nhiệm vụ, tối đa 1 thẻ/ngày.
    if (period === 'day' && dropsStreakCard(mission) && state.streakCardDay !== state.daily.date && streakCardRoll(state.daily.date, userId, mission.id)) {
      const had = Math.min(99, Math.floor(num(state.streakCards)));
      state.streakCards = Math.min(99, had + 1);
      state.streakCardDay = state.daily.date;
      if (had <= 0) state.streakCardFrom = state.daily.date;   // ví rỗng -> mốc chống hồi tố từ hôm nay
      streakCardDrop = 1;
    }
  } else if (a.type === 'buy') {
    const id = clean(a.rewardId, 80);
    const item = effectiveRewards(config).find((r) => r.id === id);
    if (!item) throw new Error('Quà không tồn tại');
    if ((item.ultra || id === 'ultimate') && !ultraRevealed(state)) {
      const left = ULTRA_PIECES - ultraPiecesOf(state);
      throw new Error(`Quà tối thượng còn thiếu ${left} mảnh ghép — hoàn thành nhiệm vụ tháng để mở thêm mảnh nhé!`);
    }
    // Khoá theo cấp chăm chỉ + mốc ngày của quà top: server tự tính, không tin app.
    // Giá tính theo giá đang bán nên khuyến mãi không vô tình mở khoá món cao.
    const liveStreak = streakForClient(state);
    const days = daysFor(state.activeDays || 0, liveStreak);
    const level = levelFor(state.activeDays || 0, liveStreak);
    const cost = num(item.cost);
    if (!isRewardUnlocked(item, level, state.activeDays || 0, liveStreak)) {
      const gate = rewardGate(item);
      const needLv = level.lv < gate.level.lv && level.lv < 8 && cost > level.maxCost;
      if (needLv) throw new Error(`Món này mở ở Cấp ${gate.level.lv} ${gate.level.emoji} — học thêm ${Math.max(0, gate.level.days - days)} ngày nữa nhé`);
      if (gate.minDays > days) throw new Error(`Quà này chỉ mở sau ${gate.minDays} ngày học chăm — bạn đang có ${days} ngày. Cố lên!`);
      if (gate.minStreak > 0 && gate.minStreak > liveStreak) throw new Error(`Quà này cần chuỗi streak tối thiểu ${gate.minStreak} ngày — bạn đang có ${liveStreak} ngày liên tiếp. Cố lên!`);
      throw new Error(`Món này mở ở Cấp ${gate.level.lv} ${gate.level.emoji} — học thêm ${Math.max(0, gate.level.days - days)} ngày nữa nhé`);
    }
    // Giới hạn số lần đổi MỖI USER (sếp 2026-12-13): chặn 1 người mua tích trữ để trục lợi.
    // limitPerUser mặc định = stock; cả hai null/không đặt = không giới hạn (config cũ).
    // Đếm các đơn còn hiệu lực của đúng món này; hộp bí ẩn tính theo boxId (mua hộp).
    const limit = rewardLimit(item);
    if (limit != null) {
      const bought = (state.redemptions || []).filter((r) => r && (r.boxId === id || r.rewardId === id) && !r.refunded).length;
      if (bought >= limit) {
        const err = new Error(`Món này mỗi người chỉ đổi được ${limit} lần, bạn đã đổi đủ rồi.`);
        err.code = 'REWARD_LIMIT';
        err.limit = limit;
        err.bought = bought;
        throw err;
      }
    }
    if (state.xp < cost) throw new Error('Chưa đủ điểm');
    state.xp -= cost;
    spend = cost;
    why = `Mua ${item.mystery ? 'hộp bí ẩn' : 'quà'}: ${item.name || id}`;
    if (item.mystery) {
      // Hộp bí ẩn: quay ngay ở server, không tin kết quả từ app.
      // Tính cửa sổ trên cùng đơn vị với pool (giá đang bán): promo giảm cả giá mua
      // lẫn giá trị quà theo cùng tỉ lệ nên EV không đổi, không tạo lỗ hổng lời hơn.
      opened = rollMysteryBox(cost, effectiveRewards(config), { boxId: item.id, activeDays: state.activeDays || 0, streak: liveStreak, maxCost: level.maxCost });
      if (!state.rewards.includes(opened.id)) state.rewards = [...state.rewards, opened.id].slice(-200);
      state.redemptions = [...state.redemptions, {
        rid: `order-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        rewardId: opened.id, name: opened.name, icon: opened.icon, cost: num(opened.cost),
        boxCost: cost, boxId: item.id, at: Date.now(), fulfilled: false, fulfilledAt: 0,
      }].slice(-200);
    } else {
      if (!state.rewards.includes(id)) state.rewards = [...state.rewards, id].slice(-200);
      state.redemptions = [...state.redemptions, {
        rid: `order-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        rewardId: id, name: item.name || 'Quà', icon: item.icon || '🎁', cost,
        at: Date.now(), fulfilled: false, fulfilledAt: 0,
      }].slice(-200);
    }
  } else if (a.type === 'sell') {
    // Bán lại quà chưa giao: đơn thường hoàn 60% giá đã trả.
    const rid = clean(a.rid, 60);
    const order = (state.redemptions || []).find((r) => isObj(r) && r.rid === rid);
    if (!order) throw new Error('Không tìm thấy đơn quà này');
    if (order.fulfilled) throw new Error('Quà đã giao rồi, không bán lại được');
    if (order.sold) throw new Error('Đơn này đã bán lại rồi');
    // Sếp chốt 2026-12-16 (951667234): quà MIỄN PHÍ (event/địa danh, cost 0) bán lại được
    // 30% GIÁ NIÊM YẾT của món trong danh mục (không còn sàn 1 điểm); đơn thường giữ 60%.
    // 951667237: quà mở từ hộp bí ẩn (boxCost) cũng 30% giá niêm yết món — cùng công thức
    // quà 0 điểm; trần 30% × món (<1000) luôn <= giá hộp nên không lời hơn giá hộp.
    let refund;
    if (order.boxCost || !num(order.cost)) {
      const cat = effectiveRewards(config).find((r) => r && r.id === order.rewardId);
      const base = num(cat?.cost) || num(order.cost);
      refund = base > 0 ? Math.max(1, Math.round(base * 0.3)) : 0;
      if (!refund) throw new Error('Quà này không có giá niêm yết để bán lại');
    } else {
      refund = Math.max(1, Math.round(num(order.cost) * 0.6));
    }
    order.sold = true;
    order.soldAt = Date.now();
    order.refund = refund;
    gained = refund;
    state.xp = Math.min(1e7, num(state.xp) + refund);
    why = `Bán lại quà: ${order.name || order.rid}`;
  } else if (a.type === 'region') {
    // Event vùng đất. Câu chuyện: client gửi {câuId: đáp án đã chọn}, server tự rút lại
    // ĐÚNG bộ câu của lượt này (seed theo userId + địa danh + số lượt thử) rồi chấm;
    // đạt ngưỡng 70% mới mở truyện (+30). Bức tranh: +20, không có câu hỏi.
    // Gọi lại không cộng đôi: server khoá theo landmarkId+kind.
    const id = clean(a.landmarkId, 40);
    const kind = a.kind === 'painting' ? 'painting' : 'story';
    const region = regionOf(id);
    if (!REGION_PIECES[id]) throw new Error('Địa danh không hợp lệ');
    // Event không phải tính năng thường trực: admin bật cho từng user (events.treasure_land.on).
    if (!isObj(state.events?.treasure_land) || !state.events.treasure_land.on || !eventLive('treasure_land')) throw new Error('Sự kiện chưa mở cho tài khoản này');
    // Mỗi vùng admin bật riêng — trừ user test (data.all): coi như mọi vùng đã mở, kể cả
    // vùng thêm sau này, nên không phải sửa state khi thêm vùng mới.
    const tlData = state.events.treasure_land.data || {};
    if (!tlData.all && !tlData.regions?.[region]) throw new Error('Vùng này chưa mở cho tài khoản này');
    touchDay(state);
    state.regions = isObj(state.regions) ? state.regions : {};
    state.regionTry = isObj(state.regionTry) ? state.regionTry : {};
    const rec = isObj(state.regions[id]) ? state.regions[id] : (state.regions[id] = {});
    if (rec[kind]) { gained = 0; passed = !!rec.story; }
    else if (kind === 'painting') {
      rec.painting = Date.now();
      gained = Math.round(REGION_PAINT * rate);
      state.xp = num(state.xp) + gained;
      why = `Mở bức tranh: ${LANDMARK_NAMES[id] || id}`;
      // Quà thật của địa danh: ghi 1 đơn vào giỏ quà như buy/claim, admin gửi tay.
      // Idempotent theo (user, địa danh): rid cố định + mốc rec.giftRid; mở lại không
      // sinh đơn thứ 2. Nếu đơn cũ đã bị cắt khỏi giỏ (giữ 200 đơn gần nhất) thì tạo lại
      // cùng rid để admin vẫn thấy đúng một đơn.
      // LUẬT TOÀN CỤC 2026-12-16 (951667255/256): quà địa danh KHÔNG gán chắc món 200+. Quay
      // theo 3 bậc: 97% < 200 điểm, 2.5% 200–499, 0.5% 500–799; 0% >= 800 (cấm tuyệt đối).
      // RNG tất định theo (userId, mốc mở tranh, địa danh) để mở lại/refresh không đổi quà,
      // và server là nơi quyết định (client không chọn được). Kho quà lấy từ config (admin
      // sửa giá vẫn đúng luật vì lọc theo giá thật).
      const pool = (config.rewards || []).filter((r) => !r.mystery && !isTierOnly(r) && Number(r.cost) > 0 && Number(r.cost) < DROP_HARD_CAP);
      const tierRoll = (() => {
        let h = 2166136261;
        const seed = 'gift|' + userId + '|' + id + '|' + rec.painting;
        for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
        return (h >>> 0) / 4294967296;
      })();
      const tier = tierRoll < LANDMARK_GIFT_TIERS.rare ? 'rare' : tierRoll < LANDMARK_GIFT_TIERS.rare + LANDMARK_GIFT_TIERS.mid ? 'mid' : 'cheap';
      const tierPool = pool.filter((r) => tier === 'rare' ? Number(r.cost) >= DROP_RARE_MIN : tier === 'mid' ? Number(r.cost) >= DROP_MID_MIN && Number(r.cost) < DROP_RARE_MIN : Number(r.cost) < DROP_MID_MIN);
      const src = tierPool.length ? tierPool : pool.filter((r) => Number(r.cost) < DROP_MID_MIN);
      const item = src.length ? src[Math.floor(tierRoll * 1000000) % src.length] : null;
      if (item) {
        const rid = `gift-${id}`;
        if (!(state.redemptions || []).some((o) => isObj(o) && o.rid === rid)) {
          rec.giftRid = rid;
          state.redemptions = [...(state.redemptions || []), {
            rid, rewardId: item.id, name: item.name || 'Quà', icon: item.icon || '🎁', cost: 0,
            landmarkId: id, at: Date.now(), fulfilled: false, fulfilledAt: 0,
          }].slice(-200);
        }
        gift = { rid, landmarkId: id, rewardId: item.id, name: item.name || 'Quà', icon: item.icon || '🎁' };
      }
    } else {
      const tries = Math.max(0, Math.floor(Number(state.regionTry[id]) || 0));
      const picked = isObj(a.answers) ? a.answers : {};
      const given = Object.keys(picked).sort();
      // Bản app ngoài kia còn tăng lượt thêm 1 (đã sửa ở js/vung1.js) và máy thứ hai có thể
      // giữ số lượt cũ hơn server. Chấp nhận bộ câu của lượt hiện tại hoặc lệch đúng 1 lượt —
      // bộ nào cũng do server rút từ cùng pool nên không mở đường chọn câu dễ.
      const set = [tries, tries + 1, tries - 1]
        .filter((t) => t >= 0)
        .map((t) => regionSet(userId, id, t))
        .find((s) => s.length === given.length && s.slice().sort().every((qid, i) => qid === given[i]));
      if (!set) throw new Error('Bộ câu trả lời không khớp lượt chơi này');
      const rTimes = traceOpts(a);
      const rItems = [];
      set.forEach((qid, idx) => {
        const found = QUESTION_INDEX.get(String(qid));
        const v = picked[qid];
        if (!found || !Number.isInteger(v) || v < 0 || v >= found.q.options.length) throw new Error('Đáp án không hợp lệ');
        total++;
        const ok = v === found.q.answer;
        if (ok) correct++;
        const tm = rTimes.timesOf(qid);
        rItems.push({ qid: String(qid), index: idx, shownAt: tm.shownAt, answeredAt: tm.answeredAt, picked: v, answer: found.q.answer, pickedText: found.q.options[v], answerText: found.q.options[found.q.answer], right: ok });
      });
      passed = correct >= passMark(total);
      const rTrace = buildTrace({ userId, event: 'treasure_land', setId: id + ':try' + tries, source: rTimes.source, items: rItems, startedAt: rTimes.startedAt, passed, meta: { landmarkId: id, region, tries } });
      trace = rTrace;
      if (passed) {
        rec.story = Date.now();
        gained = Math.round(REGION_STORY * rate);
        state.xp = num(state.xp) + gained;
        why = `Mở câu chuyện: ${LANDMARK_NAMES[id] || id}`;
        // Mảnh ghép của vùng rơi ngay khi mở được câu chuyện địa danh (1 mảnh/địa danh).
        // Đủ bộ thì mở câu chuyện đặc biệt của vùng (+200), đủ cả 6 vùng thì +1000.
        // Cả 2 mức khoá bằng storyDone / allStoryDone nên gọi lại không cộng đôi.
        const data = state.events.treasure_land.data;
        data.pieces = isObj(data.pieces) ? data.pieces : {};
        data.storyDone = isObj(data.storyDone) ? data.storyDone : {};
        const mine = Array.isArray(data.pieces[region]) ? data.pieces[region] : (data.pieces[region] = []);
        if (!mine.includes(id)) mine.push(id);
        piece = { landmarkId: id, region, have: mine.length, total: Object.keys(REGION_PIECES).filter((k) => regionOf(k) === region).length };
        if (mine.length >= piece.total && !data.storyDone[region]) {
          data.storyDone[region] = Date.now();
          piece.storyOpened = true;
          bonus = Math.round(REGION_SPECIAL * rate);
          gained += bonus;
          state.xp = num(state.xp) + bonus;
          if (REGION_IDS.every((r) => data.storyDone[r]) && !data.allStoryDone) {
            data.allStoryDone = Date.now();
            piece.allOpened = true;
            bonus += Math.round(REGION_ALL_SPECIAL * rate);
            gained += Math.round(REGION_ALL_SPECIAL * rate);
            state.xp = num(state.xp) + Math.round(REGION_ALL_SPECIAL * rate);
          }
        }
      } else {
        // Trượt: xoay sang bộ câu kế tiếp, không mở truyện, không cộng điểm.
        state.regionTry[id] = tries + 1;
      }
      if (piece?.storyOpened || piece?.allOpened) why = `${why} + thưởng đủ bộ mảnh`;
    }
  } else if (a.type === 'winter12') {
    // 12 Đêm Giáng Sinh. Client chỉ gửi {đêm, {câuId: đáp án}}; server tự rút lại đúng
    // bộ câu của đêm đó (bộ cố định trong js/event-pools.js) rồi chấm. Đêm phải mở khoá
    // theo thứ tự và chỉ cộng điểm 1 lần/đêm.
    const night = winterNight(a.night);
    if (!night) throw new Error('Đêm không hợp lệ');
    // Event không phải tính năng thường trực: admin bật cho từng user (events.winter12.on).
    if (!isObj(state.events?.winter12) || !state.events.winter12.on || !eventLive('winter12')) throw new Error('Sự kiện chưa mở cho tài khoản này');
    const w = isObj(state.winter12) ? state.winter12 : (state.winter12 = { done: {} });
    w.done = isObj(w.done) ? w.done : {};
    // Sếp chốt 951667298/300: đã hoàn thành đêm 12 (hoặc có credit chờ cộng) thì CHẶN
    // chơi lại, báo đúng câu — áp cả trước 21:00 24/12 và cả khi cờ test.
    if (night.n === FINAL_NIGHT && (w.done[FINAL_NIGHT] || creditPending(state))) {
      throw new Error(FINAL_NIGHT_DONE_TEXT);
    }
    // Cờ test: admin bật cho tài khoản test để làm đêm bất kỳ, không phải tuần tự.
    // Vẫn chấm đúng bộ câu của đêm và vẫn không cộng đôi một đêm.
    if (state.events.winter12.data?.test !== true) {
      for (let k = 1; k < night.n; k++) {
        if (!w.done[k]) throw new Error('Đêm trước chưa xong — làm lần lượt nhé');
      }
      // Luật sếp chốt 2026-12-16 (Telegram 951667213): đêm cuối CHỈ mở đúng đêm Giáng
      // sinh 24/12 giờ VN (00:00 → hết 24/12). Trước/sau 24/12 đều khoá dù đã xong 11 đêm.
      // Không có luật "mỗi ngày 1 đêm".
      if (night.n === FINAL_NIGHT && !christmasEveOpen(Date.now())) {
        throw new Error(FINAL_NIGHT_REJECT_TEXT);
      }
    }
    const picked = isObj(a.answers) ? a.answers : {};
    const given = Object.keys(picked).sort();
    const expected = night.qs.map((q) => q.id).sort();
    if (given.length !== expected.length || expected.some((id, i) => id !== given[i])) throw new Error('Đáp án không khớp đêm này');
    const wTimes = traceOpts(a);
    const wItems = [];
    night.qs.forEach((q, idx) => {
      const v = picked[q.id];
      if (!Number.isInteger(v) || v < 0 || v >= q.options.length) throw new Error('Đáp án không hợp lệ');
      total++;
      const ok = v === q.answer;
      if (ok) correct++;
      const tm = wTimes.timesOf(q.id);
      wItems.push({ qid: q.id, index: idx, shownAt: tm.shownAt, answeredAt: tm.answeredAt, picked: v, answer: q.answer, pickedText: q.options[v], answerText: q.options[q.answer], right: ok });
    });
    passed = correct >= winter12PassMark(night.count);
    trace = buildTrace({ userId, event: 'winter12', setId: 'night-' + night.n, source: wTimes.source, items: wItems, startedAt: wTimes.startedAt, gained: 0, passed, meta: { night: night.n, count: night.count, passMark: winter12PassMark(night.count), alreadyDone: !!w.done[night.n] } });
    if (passed && !w.done[night.n]) {
      w.done[night.n] = { right: correct, total: night.count, at: Date.now() };
      touchDay(state);
      gained = Math.round(night.pts * rate);
      state.xp = num(state.xp) + gained;
      // Sổ cái ghi tên chung, không lộ địa danh (sếp chốt 2026-12-10: chữ hiển thị chỉ
      // nói "vòng quanh thế giới"). why là chữ admin đọc nên vẫn để số đêm.
      why = `12 Đêm Giáng Sinh — đêm ${night.n}`;
    } else {
      gained = 0;   // trượt, hoặc đêm này đã xong → không cộng đôi
    }
    if (trace) trace.gained = gained;
  } else if (a.type === 'fish') {
    // Cá Lớn Nuốt Cá Bé. Client gửi {vùng, {câuId: đáp án}}; server rút LẠI đúng bộ câu
    // của lượt đó (seed vùng+số lần thử, js/fish-data.js) rồi chấm. Vùng mở tuần
    // tự, mỗi vùng cộng một lần, đủ 4 cộng +200 một lần (chép khung winter12).
    const zone = fishZone(a.zone);
    if (!zone) throw new Error('Vùng không hợp lệ');
    if (!isObj(state.events?.fish) || !state.events.fish.on || !eventLive('fish')) throw new Error('Sự kiện chưa mở cho tài khoản này');
    const f = isObj(state.fish) ? state.fish : (state.fish = { done: {}, try: {}, rewardAt: 0 });
    f.done = isObj(f.done) ? f.done : {};
    f.try = isObj(f.try) ? f.try : {};
    const test = state.events.fish.data?.test === true;
    if (!test) {
      for (const z of FISH_ZONES) if (z.n < zone.n && !f.done[z.n]) throw new Error('Vùng trước chưa xong — làm lần lượt nhé');
    }
    const tries = Math.max(0, Math.floor(Number(f.try[zone.n]) || 0));
    const picked = isObj(a.answers) ? a.answers : {};
    const given = Object.keys(picked).sort();
    // Người chơi có thể hết tim / hết giờ giữa chừng → chỉ gửi các câu ĐÃ trả lời.
    // Chấp nhận tập con của bộ câu (không thể gian: bỏ câu chỉ làm giảm số câu đúng).
    const subsetOf = (s) => {
      const ids = new Set(s.map((q) => q.id));
      return given.length > 0 && given.length <= s.length && given.every((id) => ids.has(id));
    };
    // Máy thứ hai có thể giữ số lượt cũ hơn server → chấp nhận bộ của try-1/try/try+1.
    const set = [tries, tries + 1, tries - 1]
      .filter((t) => t >= 0)
      .map((t) => fishSet(zone.n, t))
      .find(subsetOf);
    if (!set) throw new Error('Bộ câu trả lời không khớp lượt chơi này');
    const fTimes = traceOpts(a);
    const fItems = [];
    let fIdx = 0;
    for (const q of set) {
      if (!(q.id in picked)) { fIdx++; continue; }   // câu chưa kịp trả lời
      const v = picked[q.id];
      if (!Number.isInteger(v) || v < 0 || v >= q.options.length) throw new Error('Đáp án không hợp lệ');
      total++;
      const ok = v === q.answer;
      if (ok) correct++;
      const tm = fTimes.timesOf(q.id);
      fItems.push({ qid: q.id, index: fIdx, shownAt: tm.shownAt, answeredAt: tm.answeredAt, picked: v, answer: q.answer, pickedText: q.options[v], answerText: q.options[q.answer], right: ok });
      fIdx++;
    }
    // Qua vùng = trả lời ĐỦ 10 câu và đúng >=7. Bỏ dở (hết tim/giờ) chỉ ghi lượt trượt.
    passed = total === FISH_QUESTIONS && correct >= FISH_PASS;
    trace = buildTrace({ userId, event: 'fish', setId: 'zone-' + zone.n + ':try' + tries, source: fTimes.source, items: fItems, startedAt: fTimes.startedAt, passed, meta: { zone: zone.n, zoneName: zone.name, tries, answered: fItems.length, questions: set.length } });
    if (passed && !f.done[zone.n]) {
      f.done[zone.n] = { right: correct, total, at: Date.now() };
      touchDay(state);
      gained = Math.round(FISH_PIECE * rate);
      state.xp = num(state.xp) + gained;
      why = `Cá Lớn — vùng ${zone.n} ${zone.name}`;
      if (FISH_ZONES.every((z) => f.done[z.n]) && !f.rewardAt) {
        f.rewardAt = Date.now();
        bonus = Math.round(FISH_FINAL * rate);
        gained += bonus;
        state.xp = num(state.xp) + bonus;
        why = `${why} + đủ bốn vùng`;
      }
    } else if (!passed) {
      // Trượt: xoay sang bộ câu kế, không cộng điểm (làm lại không giới hạn).
      f.try[zone.n] = tries + 1;
    }
    // Qua vùng đã xong trước đó = làm lại: chỉ trả right/total cho UI, 0 điểm.
  } else if (a.type === 'den_hung' || a.type === 'chua_huong') {
    // Hai sự kiện 4 chặng (Đền Hùng, Chùa Hương): server rút LẠI đúng bộ câu của lượt
    // (seed chặng + lần thử, js/*-data.js từ STEPS) rồi chấm. Chặng mở tuần tự, thưởng lần
    // đầu, đủ 4 chặng +100 một lần; ngày chính lễ (giờ VN, xét theo `now` của server) ×2.
    const evType = a.type;
    const meta = evType === 'den_hung' ? DEN_HUNG_META : CHUA_HUONG_META;
    const finalBonusBase = evType === 'den_hung' ? DEN_HUNG_FINAL : CHUA_HUONG_FINAL;
    const maxH = evType === 'den_hung' ? DEN_HUNG_MAX_HEARTS : CHUA_HUONG_MAX_HEARTS;
    const sid = Number(a.stageId);
    if (!Number.isInteger(sid) || sid < 1 || sid > 4) throw new Error('Chặng không hợp lệ');
    const stageCfg = evType === 'den_hung' ? denHungStage(sid) : chuaHuongStage(sid);
    if (!isObj(state.events?.[evType]) || !state.events[evType].on || !eventLive(evType)) throw new Error('Sự kiện chưa mở cho tài khoản này');
    const ev = isObj(state[evType]) ? state[evType] : (state[evType] = { done: {}, try: {}, rewardAt: 0 });
    ev.done = isObj(ev.done) ? ev.done : {};
    ev.try = isObj(ev.try) ? ev.try : {};
    const test = state.events[evType].data?.test === true;
    if (!test) {
      for (let i = 1; i < stageCfg.id; i++) if (!ev.done[i]) throw new Error('Chặng trước chưa xong — làm lần lượt nhé');
    }
    const tries = Math.max(0, Math.floor(Number(ev.try[stageCfg.id]) || 0));
    const picked = isObj(a.answers) ? a.answers : {};
    const given = Object.keys(picked).sort();
    const subsetOf = (s) => {
      const ids = new Set(s.map((q) => q.id));
      return given.length > 0 && given.length <= s.length && given.every((id) => ids.has(id));
    };
    const setFn = evType === 'den_hung' ? denHungSet : chuaHuongSet;
    const set = [tries, tries + 1, tries - 1].filter((t) => t >= 0).map((t) => setFn(stageCfg.id, t)).find(subsetOf);
    if (!set) throw new Error('Bộ câu trả lời không khớp lượt chơi này');
    const eTimes = traceOpts(a);
    const eItems = [];
    let eIdx = 0;
    for (const q of set) {
      if (!(q.id in picked)) { eIdx++; continue; }
      const v = picked[q.id];
      if (!Number.isInteger(v) || v < 0 || v >= q.options.length) throw new Error('Đáp án không hợp lệ');
      total++;
      const ok = v === q.answer;
      if (ok) correct++;
      const tm = eTimes.timesOf(q.id);
      eItems.push({ qid: q.id, index: eIdx, shownAt: tm.shownAt, answeredAt: tm.answeredAt, picked: v, answer: q.answer, pickedText: q.options[v], answerText: q.options[q.answer], right: ok });
      eIdx++;
    }
    // Qua = đúng >= ngưỡng VÀ không hết sạch đèn sen/hoa gạo: hết 3 lượt sai là thua dù đủ câu đúng.
    // (mỗi câu sai = 1 "mạng"; đúng <= tổng - 3? Không: đèn chỉ mất khi sai, hết đèn khi sai lần thứ 3.)
    const wrongCount = total - correct;
    passed = correct >= stageCfg.passCount && wrongCount < maxH;
    trace = buildTrace({ userId, event: evType, setId: 'stage-' + stageCfg.id + ':try' + tries, source: eTimes.source, items: eItems, startedAt: eTimes.startedAt, passed, meta: { stageId: stageCfg.id, stageName: stageCfg.name, tries, answered: eItems.length, questions: set.length, passCount: stageCfg.passCount } });
    if (passed && !ev.done[stageCfg.id]) {
      ev.done[stageCfg.id] = { right: correct, total, at: Date.now() };
      touchDay(state);
      // Ngày chính lễ ×2 xét theo ngày VN của thời điểm server ghi nhận.
      const mainDay = new Date(now).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }) === meta.mainDayDate;
      const mult = mainDay ? 2 : 1;
      gained = Math.round(stageCfg.rewardPoints * rate * mult);
      state.xp = num(state.xp) + gained;
      why = `${meta.shortName} — chặng ${stageCfg.id} ${stageCfg.name}${mult > 1 ? ' (ngày chính lễ ×2)' : ''}`;
      const all = [1, 2, 3, 4].every((i) => ev.done[i]);
      if (all && !ev.rewardAt) {
        ev.rewardAt = Date.now();
        bonus = Math.round(finalBonusBase * rate * mult);
        gained += bonus;
        state.xp = num(state.xp) + bonus;
        why = `${why} + đủ bốn chặng`;
      }
    } else if (!passed) {
      ev.try[stageCfg.id] = tries + 1;
    }
  } else if (a.type === 'sponza') {
    // Ngôi Đền Không Tên. Mỗi vật là 1 bài 5 câu (CHỈ Toán + Tiếng Anh, sếp chốt
    // 2026-12-10). Đúng từ SPONZA_PASS câu là mở mảnh; đủ 4 mảnh mở bí mật cuối.
    const itemId = clean(a.itemId, 20);
    const set = sponzaSet(itemId);
    if (!set.length) throw new Error('Vật không hợp lệ');
    if (!isObj(state.events?.sponza) || !state.events.sponza.on || !eventLive('sponza')) throw new Error('Sự kiện chưa mở cho tài khoản này');
    const sp = isObj(state.sponza) ? state.sponza : (state.sponza = { found: {} });
    sp.found = isObj(sp.found) ? sp.found : {};
    const answers = isObj(a.answers) ? a.answers : {};
    const given = Object.keys(answers).sort();
    const expected = set.map((q) => q.id).sort();
    if (given.length !== expected.length || expected.some((id, i) => id !== given[i])) throw new Error('Đáp án không khớp bài này');
    const sTimes = traceOpts(a);
    const sItems = [];
    set.forEach((q, idx) => {
      const v = answers[q.id];
      if (!Number.isInteger(v) || v < 0 || v >= q.options.length) throw new Error('Đáp án không hợp lệ');
      total++;
      const ok = v === q.answer;
      if (ok) correct++;
      const tm = sTimes.timesOf(q.id);
      sItems.push({ qid: q.id, index: idx, shownAt: tm.shownAt, answeredAt: tm.answeredAt, picked: v, answer: q.answer, pickedText: q.options[v], answerText: q.options[q.answer], right: ok });
    });
    passed = correct >= SPONZA_PASS;
    trace = buildTrace({ userId, event: 'sponza', setId: itemId, source: sTimes.source, items: sItems, startedAt: sTimes.startedAt, passed, meta: { itemId, passMark: SPONZA_PASS } });
    if (passed && !sp.found[itemId]) {
      sp.found[itemId] = { right: correct, total: set.length, at: Date.now() };
      touchDay(state);
      // +15 mỗi mảnh, +100 khi đủ 4 mảnh (sếp chốt 2026-12-10, hạ ~50% 2026-12-17). Khoá bằng sp.found/sp.finalAt
      // nên mở lại không cộng đôi. Tối đa 4×15 + 100 = 160.
      gained = Math.round(SPONZA_PIECE * rate);
      state.xp = num(state.xp) + gained;
      why = `Ngôi Đền Không Tên — mở mảnh ${itemId}`;
      if (SPONZA_ITEMS.every((id) => sp.found[id]) && !sp.finalAt) {
        sp.finalAt = Date.now();
        bonus = Math.round(SPONZA_FINAL * rate);
        gained += bonus;
        state.xp = num(state.xp) + bonus;
        why = `${why} + bí mật cuối`;
      }
    }
  } else if (a.type === 'tet') {
    /* Phiên Chợ Cuối Năm. Hợp đồng đầy đủ nằm ở scripts/tet-selftest.mjs và
       scripts/testflag-selftest.mjs. Tóm tắt:
       - op 'tray': chọn 1 trong 3 mâm, 1 lần. Cờ test thì đổi được nhiều lần + cộng sẵn 200 vàng.
       - op 'npc': 4 câu Toán/Anh do SERVER rút (tetSet), lần đầu 4×5 + 15 thưởng, làm lại 0.
       - op 'buy': chỉ mua món thuộc mâm đã chọn, trừ đúng giá; mua đủ mâm +150 điểm MỘT lần/event.
       Mâm là thưởng một lần, ĐỘC LẬP quota ngày (sếp chốt 2026-12-11). */
    const op = clean(a.op, 10);
    if (!isObj(state.events?.tet) || !state.events.tet.on || !eventLive('tet')) throw new Error('Sự kiện chưa mở cho tài khoản này');
    const test = state.events.tet.data?.test === true;
    const tet = isObj(state.tet) ? state.tet : (state.tet = { coins: 0, tray: '', bought: [], done: {}, rewardAt: 0 });
    tet.coins = num(tet.coins);
    tet.bought = Array.isArray(tet.bought) ? tet.bought.map(String) : [];
    tet.done = isObj(tet.done) ? tet.done : {};
    if (op === 'lixi') {
      // Bao lì xì: quay TẤT ĐỊNH từ (userId, mốc bật event, index bao) — client không
      // chọn được kết quả, mở lại app cũng không quay lại. Mỗi bao 1 lần/sự kiện.
      const idx = Number(a.index);
      if (!tetLixiIndexOk(idx)) throw new Error('Bao lì xì không hợp lệ');
      if (tet.lixi.indexOf(idx) >= 0) throw new Error('Bao này đã nhận rồi');
      const roll = tetLixiRoll(`${userId}|${state.events.tet.on}|${idx}`);
      tet.lixi.push(idx);
      lixiOut = { kind: roll.kind, amount: roll.amount || 0, name: '', icon: '', offer: roll.offer || '' };
      if (roll.kind === 'xp') {
        gained = Math.round(roll.amount * rate);
        state.xp = num(state.xp) + gained;
        lixiOut.amount = gained;
        why = `Tết — lì xì +${gained} điểm`;
      } else if (roll.kind === 'gift') {
        const off = tetLixiOffer(roll.offer);
        const item = effectiveRewards(config).find((r) => r.id === roll.offer);
        if (!item || !off) throw new Error('Quà lì xì không có trong danh mục');
        if (!state.rewards.includes(item.id)) state.rewards = [...state.rewards, item.id].slice(-200);
        state.redemptions = [...state.redemptions, {
          rid: `order-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          rewardId: item.id, name: item.name, icon: item.icon, cost: num(item.cost),
          fromLixi: true, at: Date.now(), fulfilled: false, fulfilledAt: 0,
        }].slice(-200);
        lixiOut.name = item.name; lixiOut.icon = item.icon;
        why = `Tết — lì xì ${item.name}`;
      } else {
        why = 'Tết — lì xì rỗng';
      }
    } else if (op === 'tray') {
      const trayId = clean(a.trayId, 20);
      const tray = tetTray(trayId);
      if (!tray) throw new Error('Mâm không hợp lệ');
      if (tet.tray === trayId) throw new Error('Bạn đã chọn mâm này rồi');
      if (tet.tray && !test) throw new Error('Đã chọn mâm rồi — không đổi được');
      // Test: đổi mâm nhiều lần, lần đầu cộng sẵn 200 vàng để thử mua hết mâm.
      if (test && !tet.tray) tet.coins = Math.max(tet.coins, TET_TRAY_TOTAL);
      tet.tray = trayId;
      why = `Tết — chọn ${tray.name}`;
    } else if (op === 'npc') {
      const npc = tetNpc(clean(a.npcId, 20));
      if (!npc) throw new Error('NPC không hợp lệ');
      const set = tetSet(npc.id);
      const answers = isObj(a.answers) ? a.answers : {};
      const given = Object.keys(answers).sort();
      const expected = set.map((q) => q.id).sort();
      if (given.length !== expected.length || expected.some((id, i) => id !== given[i])) throw new Error('Đáp án không khớp bài này');
      let right = 0;
      const tTimes = traceOpts(a);
      const tItems = [];
      set.forEach((q, idx) => {
        const got = answers[q.id];
        if (!Number.isInteger(got) || got < 0 || got >= q.options.length) throw new Error('Đáp án không hợp lệ');
        const ok = got === q.answer;
        if (ok) right++;
        const tm = tTimes.timesOf(q.id);
        tItems.push({ qid: q.id, index: idx, shownAt: tm.shownAt, answeredAt: tm.answeredAt, picked: got, answer: q.answer, pickedText: q.options[got], answerText: q.options[q.answer], right: ok });
      });
      trace = buildTrace({ userId, event: 'tet', setId: 'npc-' + npc.id, source: tTimes.source, items: tItems, startedAt: tTimes.startedAt, passed: right === set.length, meta: { npcId: npc.id, npcName: npc.name, firstTime: !isObj(tet.done[npc.id]) } });
      const firstTime = !isObj(tet.done[npc.id]);
      // Lần đầu cộng vàng (đúng × 5 + 15 thưởng hoàn thành, không phạt câu sai).
      // Làm lại chỉ ghi đè số câu đúng để UI hiện, KHÔNG cộng thêm.
      const coins = firstTime ? tetCoinsFor(right, true) : 0;
      if (firstTime) { tet.coins += coins; gained = coins; }
      tet.done[npc.id] = { right, total: set.length, at: Date.now() };
      passed = right === set.length;
      why = `Tết — ${npc.name} ${right}/${set.length}${firstTime ? '' : ' (làm lại)'}`;
    } else if (op === 'buy') {
      const dishId = clean(a.dishId, 30);
      const dish = tetDish(dishId);
      if (!dish) throw new Error('Món không hợp lệ');
      if (!tet.tray) throw new Error('Chọn mâm trước đã');
      if (!tetDishInTray(tet.tray, dish.id)) throw new Error('Món không thuộc mâm đã chọn');
      if (tet.bought.includes(dish.id)) throw new Error('Món này đã mua rồi');
      if (tet.coins < dish.cost) throw new Error(`Còn thiếu ${dish.cost - tet.coins} vàng`);
      tet.coins -= dish.cost;
      tet.bought.push(dish.id);
      // Đủ cả mâm → +150 điểm, đúng MỘT lần cho cả sự kiện (không theo quota ngày).
      const tray = tetTray(tet.tray);
      if (tray && !tet.rewardAt && tray.dishes.every((d) => tet.bought.includes(d.id))) {
        tet.rewardAt = Date.now();
        bonus = Math.round(TET_TRAY_REWARD * rate);
        gained += bonus;
        state.xp = num(state.xp) + bonus;
        piece = { tray: tray.id };
        if (test) tet.rewardTest = true;
        why = `Tết — đủ ${tray.name}`;
      } else {
        why = `Tết — mua ${dish.name}`;
      }
    } else throw new Error('Thao tác Tết không hợp lệ');
    // stateForClient trả nguyên state.tet nên client đọc { coins, tray, bought, done, rewardTest }.
  } else if (a.type === 'ackGift') {
    const gid = clean(a.giftId, 60);
    const hit = (state.gifts || []).filter((x) => isObj(x) && (gid === '*' || x.id === gid));
    if (!hit.length) throw new Error('Quà không tồn tại');
    hit.forEach((g) => { g.seen = true; });
  } else if (a.type === 'ackNotice') {
    // Đã đọc thông báo hệ thống — chỉ đánh dấu của CHÍNH user này.
    const nid = clean(a.noticeId, 60);
    const hit = (state.notices || []).find((x) => isObj(x) && x.id === nid);
    if (!hit) throw new Error('Thông báo không tồn tại');
    hit.seen = true;
  } else if (a.type === 'ackPromo') {
    // Đã xem popup chương trình này. Ghi id chương trình (không phải "đã tắt"), để
    // chương trình mới vẫn được báo. Giữ mảng, không ghi đè lẫn nhau khi chạy song song.
    const id = clean(a.promoId, 40);
    if (id) {
      const seen = Array.isArray(state.promoSeenIds) ? state.promoSeenIds : [];
      if (!seen.includes(id)) state.promoSeenIds = [...seen, id].slice(-50);
    }
  } else if (a.type === 'ackPromoExpiring') {
    // Đã báo "sắp hết hạn" cho chương trình này — mỗi chương trình chỉ nhắc 1 lần.
    const id = clean(a.promoId, 40);
    if (id) {
      const seen = Array.isArray(state.promoExpirySeen) ? state.promoExpirySeen : [];
      if (!seen.includes(id)) state.promoExpirySeen = [...seen, id].slice(-50);
    }
  } else if (a.type === 'ackEvent') {
    // Đã báo mở sự kiện này rồi — giữ mảng, không ghi đè lẫn nhau. Khoá "<loại>:<mục>".
    const id = clean(a.eventId, 60);
    if (id && !state.eventSeen.includes(id)) state.eventSeen = [...state.eventSeen, id].slice(-30);
  } else if (a.type === 'ackMiniInvite') {
    // Đã xem lời mời chơi minigame — đánh dấu để không hiện lại (chỉ mời của CHÍNH user này).
    const gid = clean(a.gameId, 20);
    const inv = gid && isObj(state.miniInvites) ? state.miniInvites[gid] : null;
    if (inv) state.miniInvites[gid] = { at: Number(inv.at) || Date.now(), seen: true };
  } else if (a.type === 'ackCardNotice') {
    // Đã xem thông báo "admin tặng thẻ" — tắt để không hiện lại. Chỉ của CHÍNH user này.
    state.cardNotice = null;
  } else if (a.type === 'ackStreakPopup') {
    // Đã xem popup điều kiện streak đầu ngày — mỗi ngày 1 lần.
    const dayKey = clean(a.day, 12);
    state.streakPopupDay = /^\d{4}-\d{2}-\d{2}$/.test(dayKey) ? dayKey : vnToday();
  } else if (a.type === 'ackShop') {    // Đã xem thông báo "danh mục quà vừa cập nhật" — chỉ tắt popup, không đụng điểm.
    // Ghi bản user ĐÃ XEM (do client khai) chứ không phải bản hiện tại: nếu admin đổi quà
    // lần nữa trong lúc user đang mở app, lần đổi đó vẫn còn chờ báo.
    const seen = String(a.version || '');
    state.rewardNewV = /^\d+$/.test(seen) ? seen : String(config.shopV || '');
  } else throw new Error('Hành động không hợp lệ');
  // Lên cấp -> +1 thẻ/cấp, MỘT lần đời/user (state.cardAwardLv). Nguồn riêng, không tính
  // trần 2 thẻ/ngày. Tính SAU hành động vì ngày hoạt động/streak vừa có thể đổi.
  const lvGain = awardLevelCards(state, levelFor(state.activeDays || 0, streakForClient(state)).lv);
  writeState(data, userId, state);
  if (lvGain) logCards(data, userId, lvGain, state.cards, 'Lên cấp');
  // Sổ cái điểm: mỗi lần số dư đổi đều ghi 1 dòng (cộng và tiêu), kèm số dư sau cùng.
  logPoints(data, userId, a.type || 'other', gained + extra - spend, state.xp, why);
  const missions = missionsFor(state.daily.date, userId).map((m) => ({ ...m, progress: missionProgress(m, state.daily.counters), claimed: state.daily.claimed.includes(m.id) }));
  // Lưu cả kết quả phụ trong idem: nếu client gửi lại (mất mạng) thì vẫn hiện đúng
  // boss/card/hộp thay vì "boss thua" oan.
  if (idemKey) data.idem[idemKey] = { at: Date.now(), gained, limited, limitReason, correct, total, maxStreak, combo, opened, boss, card, lifeBox, passed, piece, bonus, gift, lixi: lixiOut, streakGain, streakCardDrop, ultraPiece, missions };
  // Sổ thẻ: nhiệm vụ thưởng thẻ ghi ở đây để admin tra (không đụng sổ điểm).
  if (cardGain) logCards(data, userId, cardGain, state.cards, why);
  if (trace) trace.gained = gained;
  return { duplicate: false, gained, limited, limitReason, correct, total, maxStreak, combo, opened, boss, card, lifeBox, passed, piece, bonus, gift, lixi: lixiOut, missions, cardGain, cards: state.cards, streakGain, streakCardDrop, ultraPiece, attempt, trace, state: stateForClient(state, userId, now) };
}

// Admin sửa quà qua bot: chỉ đổi tên/giá/icon, giữ nguyên id và lịch sử đơn.
export function applyRewardEdit(config, id, field, rawValue) {
  const r = (config.rewards || []).find((x) => x.id === id);
  if (!r) throw new Error('Quà không tồn tại');
  const value = String(rawValue ?? '').trim();
  if (field === 'name') {
    const name = [...value].slice(0, 40).join('');
    if (!name) throw new Error('Tên không được để trống');
    if (config.rewards.some((x) => x.id !== id && x.name.toLowerCase() === name.toLowerCase())) throw new Error(`Đã có quà tên "${name}" rồi`);
    r.name = name;
  } else if (field === 'cost') {
    const cost = Math.round(Number(String(value).trim()));
    if (!Number.isFinite(cost) || cost < 1 || cost > MAX_REWARD_COST) throw new Error(`Giá phải là số từ 1 đến ${MAX_REWARD_COST} ✦`);
    r.cost = cost;
  } else if (field === 'icon') {
    // Lấy nguyên cụm grapheme để không cắt đôi emoji ZWJ (👨‍👩‍👧) hay cờ.
    const seg = typeof Intl !== 'undefined' && Intl.Segmenter ? [...new Intl.Segmenter('vi', { granularity: 'grapheme' }).segment(String(value))][0]?.segment : Array.from(value)[0];
    const icon = seg;
    if (!icon) throw new Error('Cần một emoji');
    r.icon = icon;
  } else if (field === 'stock') {
    // Số lần tối đa mỗi user được đổi món này. Chuỗi rỗng / "0" / "off" = bỏ giới hạn.
    const raw = String(value).toLowerCase();
    if (!value || raw === 'off' || raw === 'khong') { delete r.limitPerUser; delete r.stock; return r; }
    if (raw === '0') { r.stock = 0; r.limitPerUser = 0; return r; }
    const n = Math.round(Number(value));
    if (!Number.isFinite(n) || n < 1 || n > 1000) throw new Error('Giới hạn phải là số từ 1 đến 1000 (hoặc 0 = bỏ giới hạn)');
    r.stock = n;
    r.limitPerUser = n;
  } else if (field === 'minStreak' || field === 'streak') {
    // Streak tối thiểu để đổi quà (chỉ có hiệu lực với quà giá ≥5000). '' / 'default' = bỏ đặt riêng (dùng bảng mặc định theo tầng giá).
    const raw = String(value).toLowerCase().trim();
    if (!raw || raw === 'default' || raw === 'mac-dinh' || raw === 'auto') { delete r.minStreak; return r; }
    const n = Math.round(Number(raw));
    if (!Number.isFinite(n) || n < 0 || n > 365) throw new Error('Streak tối thiểu phải là số từ 0 đến 365 (0 = không cần)');
    r.minStreak = n;
  } else throw new Error('Chỉ sửa được name, cost, icon, stock hoặc minStreak');
  return r;
}

// Cộng/trừ điểm tay (admin). Số âm để trừ; chặn 1.000.000 mỗi lần như bot /give.
// Có `note` thì tạo thông báo tặng điểm (chỉ khi thực sự cộng được).
export function givePoints(state, amount, note = '') {
  const value = Math.round(Number(amount));
  if (!Number.isFinite(value) || value === 0) throw new Error('Số điểm phải là số khác 0');
  if (Math.abs(value) > 1e6) throw new Error('Tối đa 1.000.000 điểm mỗi lần');
  const before = num(state.xp);
  const next = Math.max(0, Math.min(1e7, before + value));
  state.xp = next;
  let gift = null;
  if (note && next > before) gift = giftPoints(state, next - before, note);
  return { before, after: next, gained: next - before, gift };
}

// Admin quản lý câu khích lệ: thêm/sửa/xoá. Giữ tối thiểu 1 câu để app luôn có gì hiện.
export function applyCheerEdit(config, op, index, text = '') {
  config.cheers = Array.isArray(config.cheers) && config.cheers.length ? config.cheers : [...DEFAULT_CHEERS];
  const i = Number(index);
  const value = clean(text, 160).trim();
  if (op === 'add') {
    if (!value) throw new Error('Câu mới không được để trống');
    if (config.cheers.length >= 40) throw new Error('Tối đa 40 câu, xoá bớt trước nhé');
    config.cheers.push(value);
  } else if (op === 'edit') {
    if (!Number.isInteger(i) || i < 0 || i >= config.cheers.length) throw new Error('Số thứ tự câu không đúng');
    if (!value) throw new Error('Câu mới không được để trống');
    config.cheers[i] = value;
  } else if (op === 'del') {
    if (!Number.isInteger(i) || i < 0 || i >= config.cheers.length) throw new Error('Số thứ tự câu không đúng');
    if (config.cheers.length <= 1) throw new Error('Phải giữ ít nhất 1 câu khích lệ');
    config.cheers.splice(i, 1);
  } else throw new Error('Lệnh không hợp lệ');
  config.configV++;
  return config.cheers;
}

export function formatUserReport(userId, state) {
  const progress = Object.entries(state.progress || {});
  const bySubject = {};
  const stars = { 1: 0, 2: 0, 3: 0 };
  for (const [key, v] of progress) {
    const [subject] = key.split(':');
    bySubject[subject] = (bySubject[subject] || 0) + 1;
    stars[v.stars] = (stars[v.stars] || 0) + 1;
  }
  const subjects = Object.entries(bySubject).map(([k, n]) => `${SUBJECT_NAMES[k] || k}: ${n}`).join(', ') || 'chưa có';
  const exams = (state.history || []).slice(0, 5).map((h) => `${SUBJECT_NAMES[h.subject] || h.subject} ${h.score}% (${day(h.at)})`).join(', ') || 'chưa có';
  const rewards = (state.redemptions || []).slice(0, 8).map((r) => `${r.icon || '🎁'} ${r.name || r.id} · ${r.cost}✦ · ${day(r.at)} · ${r.fulfilled ? '✅ đã gửi' : '⏳ chờ gửi'}`).join('\n  ') || 'chưa đổi';
  return [
    `👤 User ${userId}`,
    `✦ ${state.xp} điểm | 🔥 streak ${state.streak} ngày | hôm nay ${state.daily?.done || 0}/${state.daily?.goal || 3}`,
    `📚 ${progress.length} bài xong (${subjects}) · ★: ${stars[1] || 0} / ★★: ${stars[2] || 0} / ★★★: ${stars[3] || 0}`,
    `📝 Thi gần đây: ${exams}`,
    `🎁 Lịch sử đổi quà:\n  ${rewards}`,
  ].join('\n');
}
