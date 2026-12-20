// Trang chơi "Chèo Đò Suối Yến — Trẩy Hội Chùa Hương". Logic dùng chung ở stage-game.js.
import { bootStageEvent } from './stage-game.js';
import { ChuaHuongEngine, sound, STAGES, EVENT_META } from './chua-huong-engine.js';
import { chuaHuongQuiz } from './chua-huong-data.js';
import { ICON, esc } from './event-ui.js';

bootStageEvent({
  type: 'chua_huong',
  Engine: ChuaHuongEngine, sound, STAGES, EVENT_META,
  setQuiz: chuaHuongQuiz,
  THEME_KIND: 'huong',
  labelStage: () => 'bến',
  labelMap: (st) => `Bến ${st.id}`,
  itemsName: 'kỷ vật',
  heartsName: 'hoa gạo',
  stageIcon: () => ICON.crestHuong(''),
  giftIcon: (st) => ICON.giftHuong(st.keepsake.id),
  itemOf: (st) => st.keepsake,
  placeLine: `${EVENT_META.subtitle} · Mỹ Đức, Hà Nội`,
  blurb: 'Lướt thuyền nan trên làn nước ngọc suối Yến, trả lời câu hỏi đầu xuân để gom trọn bộ kỷ vật 4 bến hội.',
  pickPreviewAria: 'Chọn vé bến đò để xem trước',
  stageMetric: (st) => `${Number(st.distanceKm).toFixed(1)} km`,
  titleMeta: (mainDay) => `${esc(EVENT_META.eventLabel)} · 10/02 – 07/03/2027${mainDay ? ' · <strong>Rằm tháng Giêng ×2 điểm</strong>' : ''}`,
  rulesHeading: 'Thể lệ du xuân',
  rulesMap: `Hành trình gồm <strong>4 bến đò</strong>: Bến Đục → Cầu Hội → Chùa Thiên Trù → Động Hương Tích. Qua bến trước để mở khoá bến sau.`,
  rulesWrong: 'Trả lời sai rụng 1 đóa hoa gạo.',
  rulesCombo: 'Trả lời đúng liên tiếp cô lái đò khua chèo lướt sóng và nhân chuỗi điểm (tối đa ×4).',
  rulesReward: (f, title) => `Vượt lần đầu mỗi bến nhận điểm thưởng (20/20/25/35) và 1 <strong>kỷ vật mùa xuân</strong>. Hoàn thành cả 4 bến nhận thêm <strong>+${f} điểm</strong> và danh hiệu “${title}”.`,
  rulesMainDay: (d) => `Đúng ngày <strong>Rằm tháng Giêng (${d})</strong>, toàn bộ điểm thưởng sự kiện được nhân <strong>×2</strong>.`,
  restartLabel: 'Chèo lại bến này',
  backMapLabel: 'Về bản đồ 4 bến',
  climbWin: 'Đã tới Động Hương Tích!',
  deadHeading: 'Đã rụng hết hoa gạo',
  timeHeading: 'Hết thời gian bến',
  againLabel: 'Du xuân lại từ đầu',
  nextPrefix: 'Sang',
  retryLabel: 'Chèo lại bến này',
  receivePrefix: 'Nhận kỷ vật',
  mainDayShort: 'Rằm tháng Giêng',
  DENY: {
    noSession: 'Sự kiện này cần mở từ app. Hãy đăng ký tài khoản trong app rồi quay lại.',
    loadFail: 'Không tải được sự kiện — thử lại sau.',
    closed: 'Sự kiện chưa mở cho tài khoản này.',
    netFail: 'Không kết nối được server — thử lại sau.',
  },
});
