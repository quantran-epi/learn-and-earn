// Trang chơi "Hành Trình Lên Đền Thượng" (Giỗ Tổ Hùng Vương). Logic dùng chung ở stage-game.js.
import { bootStageEvent } from './stage-game.js';
import { DenHungEngine, sound, STAGES, EVENT_META } from './den-hung-engine.js';
import { denHungQuiz } from './den-hung-data.js';
import { ICON, esc } from './event-ui.js';

bootStageEvent({
  type: 'den_hung',
  Engine: DenHungEngine, sound, STAGES, EVENT_META,
  setQuiz: denHungQuiz,
  THEME_KIND: 'hung',
  labelStage: () => 'đền',
  labelMap: (st) => `Chặng ${st.id}`,
  itemsName: 'lễ vật',
  heartsName: 'đèn sen',
  stageIcon: () => ICON.crestHung(''),
  giftIcon: (st) => ICON.giftHung(st.offering.id),
  itemOf: (st) => st.offering,
  placeLine: 'Núi Nghĩa Lĩnh · Phú Thọ',
  blurb: 'Vượt 4 chặng đền thiêng, trả lời câu hỏi để thu thập lễ vật dâng tổ trên đỉnh Nghĩa Lĩnh.',
  pickPreviewAria: 'Chọn chặng đền để xem trước',
  stageMetric: (st) => `${st.elevationM}m`,
  titleMeta: (mainDay) => `${esc(EVENT_META.eventLabel)} · 16/04/2027 (10/3 Âm lịch)${mainDay ? ' · <strong>Chính lễ ×2 điểm</strong>' : ''}`,
  rulesHeading: 'Thể lệ sự kiện',
  rulesMap: `Hành trình gồm <strong>4 chặng đền</strong>: Cổng Đền → Đền Hạ → Đền Trung → Đền Thượng. Hoàn thành chặng trước để mở khoá chặng sau.`,
  rulesWrong: 'Trả lời sai mất 1 đèn sen.',
  rulesCombo: 'Trả lời đúng liên tiếp để nhân chuỗi điểm (tối đa ×4).',
  rulesReward: (f, title) => `Vượt lần đầu mỗi chặng nhận điểm thưởng (20/20/25/35) và 1 <strong>lễ vật dâng tổ</strong>. Hoàn thành cả 4 đền nhận thêm <strong>+${f} điểm</strong> và danh hiệu “${title}”.`,
  rulesMainDay: (d) => `Đúng ngày Chính lễ <strong>${d} (10/3 Âm lịch)</strong>, mọi điểm thưởng sự kiện được nhân <strong>×2</strong>.`,
  restartLabel: 'Chơi lại chặng này',
  backMapLabel: 'Về bản đồ 4 đền',
  climbWin: 'Đã lên đỉnh Đền Thượng!',
  deadHeading: 'Đã cạn đèn sen',
  timeHeading: 'Hết thời gian chặng',
  againLabel: 'Hành trình lại từ đầu',
  nextPrefix: 'Lên',
  retryLabel: 'Thử lại chặng này',
  receivePrefix: 'Nhận lễ vật',
  mainDayShort: 'ngày Chính lễ',
  DENY: {
    noSession: 'Sự kiện này cần mở từ app. Hãy đăng ký tài khoản trong app rồi quay lại.',
    loadFail: 'Không tải được sự kiện — thử lại sau.',
    closed: 'Sự kiện chưa mở cho tài khoản này.',
    netFail: 'Không kết nối được server — thử lại sau.',
  },
});
