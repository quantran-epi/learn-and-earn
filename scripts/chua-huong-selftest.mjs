// Kiểm sự kiện "Chèo Đò Suối Yến — Trẩy Hội Chùa Hương": kho câu từ STEPS, 4 bến
// tuần tự, 8/8/10/10 câu, qua 6/6/7/7, +20/20/25/35 + 100, ×2 Rằm tháng Giêng 20/02/2027 (giờ VN), fail-closed.
// Chạy: node scripts/chua-huong-selftest.mjs   (chỉ RAM — KHÔNG đụng scripts/data.json)
import { checkBank, checkService } from './event-bank-selftest.mjs';
import { chuaHuongSet, chuaHuongQuiz, chuaHuongPoolSize, CHUA_HUONG_STAGES, CHUA_HUONG_FINAL, CHUA_HUONG_META, CHUA_HUONG_MAX_HEARTS } from '../js/chua-huong-data.js';

const bank = { set: chuaHuongSet, quiz: chuaHuongQuiz, stages: CHUA_HUONG_STAGES, finalBonus: CHUA_HUONG_FINAL, poolSize: chuaHuongPoolSize };
checkBank(bank);
checkService({ type: 'chua_huong', set: chuaHuongSet, stages: CHUA_HUONG_STAGES, meta: CHUA_HUONG_META, maxHearts: CHUA_HUONG_MAX_HEARTS, mainDay: '2027-02-20' });
console.log('chua-huong-selftest: OK — ' + chuaHuongPoolSize() + ' câu từ STEPS, 4 bến, thưởng 200 (400 ngày 20/02)');
