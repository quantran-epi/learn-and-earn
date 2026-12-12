// Rà "WHY lệch đề": lời giải nhắc tới một cụm/ con số KHÔNG có trong đề lẫn phương án.
// Sinh ra sau khi bắt được 2 ca thật: đổi đề e61-q1/e61-q3 nhưng WHY còn "since 2019"
// và "read là động từ bất quy tắc". Đây là báo cáo (không tự fail), vì lời giải hợp lệ
// vẫn có thể nhắc kiến thức chung không nằm trong đề.
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url));
const { STEPS } = await import(`${root}js/content.js`);

const norm = (s) => String(s).replace(/[“”"'‘’]/g, '"').replace(/\s+/g, ' ').trim();
const asciiMinus = (s) => String(s).replace(/−/g, '-');
let flagged = 0, total = 0;

for (const [subj, steps] of Object.entries(STEPS)) {
  for (const st of steps) for (const q of st.questions) {
    total++;
    const why = norm(q.why || '');
    const surface = asciiMinus(norm([q.q, ...q.options].join(' ')));
    const surfaceLower = surface.toLowerCase();

    // 1) Cụm trong ngoặc kép của WHY phải xuất hiện trong đề/phương án
    for (const m of why.matchAll(/"([^"]{3,60})"/g)) {
      const frag = m[1].trim();
      // bỏ qua cụm tiếng Việt giải nghĩa (chứa dấu tiếng Việt) — chỉ so cụm tiếng Anh/số
      if (/[àáảãạăâđêôơưýỳỷỹỵ]/i.test(frag)) continue;
      if (!surfaceLower.includes(frag.toLowerCase())) {
        flagged++;
        console.log(`CẢNH BÁO ${subj}/${q.id}: WHY nhắc "${frag}" nhưng đề/phương án không có`);
      }
    }

    // 2) Nhắc "bất quy tắc" / "quá khứ phân từ" nhưng đề không có động từ đó → WHY lệch đề.
    //    (Sinh ra từ ca thật: đổi đề e61-q3 nhưng WHY còn "read là động từ bất quy tắc".)
    const irregular = why.match(/([a-z]{3,})\s+là động từ bất quy tắc/i);
    if (irregular && !surfaceLower.includes(irregular[1].toLowerCase())) {
      flagged++;
      console.log(`CẢNH BÁO ${subj}/${q.id}: WHY nói "${irregular[1]} là động từ bất quy tắc" nhưng đề không có từ đó`);
    }
  }
}
console.log(`Rà WHY-khớp-đề: ${total} câu · ${flagged} cảnh báo`);
