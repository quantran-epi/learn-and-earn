// Kiểm sự kiện "Hành Trình Lên Đền Thượng" (Giỗ Tổ Hùng Vương): kho câu từ STEPS, 4 chặng
// tuần tự, 8/8/10/10 câu, qua 6/6/7/7, +20/20/25/35 + 100, ×2 ngày 16/04/2027 (giờ VN), fail-closed.
// Chạy: node scripts/den-hung-selftest.mjs   (chỉ RAM — KHÔNG đụng scripts/data.json)
import { checkBank, checkService } from './event-bank-selftest.mjs';
import { denHungSet, denHungQuiz, denHungPoolSize, DEN_HUNG_STAGES, DEN_HUNG_FINAL, DEN_HUNG_META, DEN_HUNG_MAX_HEARTS } from '../js/den-hung-data.js';

const bank = { set: denHungSet, quiz: denHungQuiz, stages: DEN_HUNG_STAGES, finalBonus: DEN_HUNG_FINAL, poolSize: denHungPoolSize };
checkBank(bank);
checkService({ type: 'den_hung', set: denHungSet, stages: DEN_HUNG_STAGES, meta: DEN_HUNG_META, maxHearts: DEN_HUNG_MAX_HEARTS, mainDay: '2027-04-16' });
console.log('den-hung-selftest: OK — ' + denHungPoolSize() + ' câu từ STEPS, 4 chặng, thưởng 200 (400 ngày 16/04)');
