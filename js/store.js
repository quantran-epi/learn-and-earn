import { get, set } from './db.js';
import { cacheXmasFlag, cachedXmasFlag } from './xmas.js';
import { cacheThemeFlags, cachedThemeFlags, cachePreview, cachedPreview, PREVIEW_USER } from './seasons.js';

const KEY = 'auth:v1';
// Server công khai qua Tailscale Funnel — mặc định sẵn, user cài app không cần điền.
export const DEFAULT_ENDPOINT = 'https://quans-mac-mini.tailcf66a2.ts.net';
const defaultState = () => ({
  userId: '',
  username: '',
  regPrompted: false,
  token: '',
  endpoint: DEFAULT_ENDPOINT,
  lastSync: 0,
  rewards: [],      // mirror cấu hình từ server
  promo: null,
  promotions: [],   // danh sách chương trình khuyến mãi đang chạy
  rate: 1,
  xp: 0,            // mirror từ server, không phải nguồn thật
  streak: 0,
  streakInfo: null, // { streak, req, valid, awarded, met, lv, levelName, levelEmoji, popupDay }
  activeDays: 0,
  daily: { date: '', done: 0, goal: 3, scored: {}, counters: {}, claimed: [] },
  lessonQuota: { month: '', used: {} }, // quota 5 lượt / đề luyện / tháng (server giữ)
  chapters: {},     // boss chương đã qua
  progress: {},
  regions: {},      // tiến trình event vùng đất: { [landmarkId]: { story, painting } }
  events: {},       // server bật loại event nào: { treasure_land: { on, data:{regions:{v1:ts}} } }
  eventWindows: {}, // khung ngày của từng loại (server): { [type]: { startAt, endAt } } — thiếu = luôn mở
  eventSeen: [],    // id vùng đã báo popup — cùng cơ chế promoSeenIds (server giữ)
  regionTry: {},    // số lượt đã trượt mỗi địa danh — quyết định bộ câu (server giữ)
  owned: [],
  redemptions: [],
  history: [],
  gifts: [],
  cheers: [],
  ultraPieces: 0,   // quà tối thượng: số mảnh ghép đã mở (0..5, server giữ)
  ultraArt: [],     // art các mảnh ĐÃ mở do server trả (chỉ mảnh đã mở; chưa mở = không có art)
  cards: 0,         // thẻ bài: lượt chơi minigame đổi bằng thẻ
  streakCards: 0,   // thẻ giữ streak: rơi từ 1 số nhiệm vụ ngày, tự tiêu 1 thẻ/ngày nghỉ
  cardMissions: [], // nhiệm vụ thưởng thẻ (server tính tiến độ)
  cardNotice: null, // admin tặng thẻ chưa đọc: { n, at } — server gộp số
  notices: [],      // thông báo hệ thống chưa đọc: [{ id, text, at }] — hàng đợi per-user
  shopV: '',        // bản danh mục quà trên server
  shopSeenV: '',    // bản user đã báo (máy này) — chặn popup lặp
  shopNew: null,    // { version, ids } server trả khi user CHƯA xem bản quà mới này
  shopNewV: '',     // bản thông báo "quà mới" (chỉ tăng khi push quà mới từ backlog)
  promoNew: null,   // { id, percent, endsAt } đợt khuyến mãi user chưa xem popup
  xmasTheme: false,    // cờ server theme Giáng Sinh; thiếu = theme thường (fail-safe)
  themeOn: {},         // cờ server 3 theme mùa mới { newyear, tet, birthday }; thiếu = tắt (fail-safe)
  themePreview: null,  // bật thử nghiệm theme (chỉ user quantrandev; server chỉ trả cho đúng user này)
});

let state = defaultState();
const listeners = new Set();

export async function loadState() {
  let saved = null;
  try {
    saved = await get(KEY);
    if (saved && typeof saved === 'object') state = { ...state, ...saved };
  } catch { /* private mode: chạy trong bộ nhớ */ }
  if (!state.endpoint) state.endpoint = DEFAULT_ENDPOINT;
  // Máy mới/cache trống: tin cache localStorage như splash, tránh rời splash vẫn thường rồi mới bật xmas.
  if (!saved || typeof saved.xmasTheme !== 'boolean') state.xmasTheme = cachedXmasFlag();
  if (!saved || !saved.themeOn || typeof saved.themeOn !== 'object') state.themeOn = cachedThemeFlags();
  if (!saved || !('themePreview' in saved)) state.themePreview = cachedPreview(state.userId);
  else if (state.userId !== PREVIEW_USER) state.themePreview = null;
  return state;
}

export function getState() { return state; }

export async function saveState() {
  // Chỉ giữ kết nối locally. Điểm/tiến trình/quà là dữ liệu server, nạp lại khi mở app.
  const persistent = { userId: state.userId, username: state.username, token: state.token, endpoint: state.endpoint, configV: state.configV, shopSeenV: state.shopSeenV, regPrompted: state.regPrompted, xmasTheme: state.xmasTheme, themeOn: state.themeOn, themePreview: state.themePreview };
  try { await set(KEY, persistent); } catch { /* storage blocked */ }
  listeners.forEach((fn) => fn(state));
}

export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }

export function applyServer(data) {
  if (!data || typeof data !== 'object') return;
  const server = data.state || data; // state endpoint bọc trong data.state; action trả thẳng state.
  if (data.userId) state.userId = String(data.userId);
  if (data.token) state.token = String(data.token).slice(0, 64);
  if (typeof server.xp === 'number') state.xp = server.xp;
  if (typeof server.streak === 'number') state.streak = server.streak;
  if (server.streakInfo && typeof server.streakInfo === 'object') state.streakInfo = server.streakInfo;
  if (typeof server.activeDays === 'number') state.activeDays = server.activeDays;
  if (Array.isArray(server.gifts)) state.gifts = server.gifts;
  if (Array.isArray(server.notices)) state.notices = server.notices.filter((n) => n && !n.seen);
  if (Array.isArray(data.cheers) && data.cheers.length) state.cheers = data.cheers;
  if (server.daily) state.daily = { ...state.daily, ...server.daily };
  if (server.lessonQuota && typeof server.lessonQuota === 'object') state.lessonQuota = server.lessonQuota;
  if (Array.isArray(server.missions)) state.missions = server.missions;
  if (server.chapters && typeof server.chapters === 'object') state.chapters = server.chapters;
  if (Array.isArray(server.collection)) state.collection = server.collection;
  if (server.spentCards && typeof server.spentCards === 'object') state.spentCards = server.spentCards;
  if (server.cardCopies && typeof server.cardCopies === 'object') state.cardCopies = server.cardCopies;
  if (typeof server.allSetsReady === 'boolean') state.allSetsReady = server.allSetsReady;
  if (typeof server.lifeBoxBonus === 'number') state.lifeBoxBonus = server.lifeBoxBonus;
  if (typeof server.lifeBoxClaimed === 'boolean') state.lifeBoxClaimed = server.lifeBoxClaimed;
  if (server.periods && typeof server.periods === 'object') state.periods = server.periods;
  if (Array.isArray(server.periodMissions)) state.periodMissions = server.periodMissions;
  // Thẻ bài: số thẻ + nhiệm vụ thưởng thẻ (màn Nhiệm vụ + badge Minigame đọc từ đây).
  if (typeof server.cards === 'number') state.cards = server.cards;
  if (typeof server.ultraPieces === 'number') state.ultraPieces = Math.max(0, Math.min(5, Math.floor(server.ultraPieces)));
  if (Array.isArray(server.ultraArt)) state.ultraArt = server.ultraArt.filter((x) => x && typeof x.svg === 'string' && Number(x.n) >= 1 && Number(x.n) <= state.ultraPieces).slice(0, 5);
  if (typeof server.streakCards === 'number') state.streakCards = server.streakCards;
  if (Array.isArray(server.cardMissions)) state.cardMissions = server.cardMissions;
  if (server.cardNotice === null || (server.cardNotice && typeof server.cardNotice === 'object')) state.cardNotice = server.cardNotice;
  if (server.progress && typeof server.progress === 'object') state.progress = server.progress;
  if (server.regions && typeof server.regions === 'object') state.regions = server.regions;
  if (server.events && typeof server.events === 'object') state.events = server.events;
  else if (server.events === undefined && data.state) state.events = {};
  if (data.eventWindows && typeof data.eventWindows === 'object') state.eventWindows = data.eventWindows;
  if (Array.isArray(server.eventSeen)) state.eventSeen = server.eventSeen;
  if (server.regionTry && typeof server.regionTry === 'object') state.regionTry = server.regionTry;
  if (Array.isArray(server.rewards)) state.owned = server.rewards;
  if (Array.isArray(server.redemptions)) state.redemptions = server.redemptions;
  if (Array.isArray(server.history)) state.history = server.history;
  if (Array.isArray(data.rewards)) state.rewards = data.rewards; // danh mục quà
  state.promo = data.promo && data.promo.endsAt > Date.now() ? data.promo : null;
  // Danh sách chương trình (mô hình mới). Bản app cũ chỉ biết promo -> dẫn xuất 1 phần tử.
  if (Array.isArray(data.promotions)) state.promotions = data.promotions;
  else state.promotions = data.promo && data.promo.endsAt > Date.now()
    ? [{ ...data.promo, scope: data.promo.ids && data.promo.ids.length ? 'pick' : 'all', startsAt: 0 }]
    : [];
  state.promoNew = data.promoNew && data.promoNew.endsAt > Date.now() ? data.promoNew : null;
  if (typeof data.rate === 'number') state.rate = data.rate;
  if (typeof data.xmasTheme === 'boolean') { state.xmasTheme = data.xmasTheme; cacheXmasFlag(data.xmasTheme); }
  if (data.themeOn && typeof data.themeOn === 'object') { state.themeOn = data.themeOn; cacheThemeFlags(data.themeOn); }
  if (data.themePreview !== undefined) { state.themePreview = state.userId === PREVIEW_USER && data.themePreview ? data.themePreview : null; cachePreview(state.themePreview, state.userId); }
  if (typeof data.configV === 'string' && data.configV) state.configV = data.configV;
  // Thông báo quà mới: server tự dedupe theo user, chỉ trả `shopNew` khi user chưa xem.
  if (typeof data.shopV === 'string' && data.shopV) state.shopV = data.shopV;
  state.shopNew = data.shopNew && data.shopNew.version ? data.shopNew : null;
  if (state.shopNew) state.shopNewV = String(state.shopNew.version);
}
