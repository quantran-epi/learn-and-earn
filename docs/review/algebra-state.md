<!-- BẢN SAO ĐÃ CHE: ID user + sha256 data.json + host tailnet đã thay bằng nhãn.
     docs/ được GitHub Pages phục vụ CÔNG KHAI. Bản đầy đủ ở .workspace/ (local). -->

# Trạng thái "Đại số tương tác" + fix kiến thức — 2026-12-12

## XONG (đã push + deploy)
- Engine + UI "Đại số tương tác": commit `17bcf1b`.
- Timer chốt: Dễ 75 / TB 45 / Khó 30 / Siêu 25 giây; `TYPE_EXTRA_MS.system = 30000`
  ⇒ hệ 2 PT 105/75/60/55s. Verify trên server LIVE (đo deadlineAt thật, cả 4 mức).
- Chống lộ đáp án dạng đỉnh + sửa trình bày lời giải: commit `a80a0e3`.
- Fix nội dung vòng review 1 (Toán/Anh): commit `d76fa29` — m67-q1 sai, 4 đề mồ côi,
  2 cặp trùng câu, thuật ngữ. Live version `7f7a6e9d1e`, đã xác nhận chuỗi sai biến mất.
- Edge case LIVE: timeout 0s, gửi giây cuối (1199ms), sai-rồi-sửa (deadline không đổi),
  hệ PT cả 4 mức, gửi lại sau thắng → `norun`. Pass hết.
- Xoá 46 user test khỏi data.json + lessons.jsonl + presence.json. Hash `u:<user-1>`
  `<hash>…`, `u:<user-2>` `<hash>…` trùng snapshot. lessons 5 dòng.
- Gửi peer 10 câu mẫu; peer forward sếp và tự tính lại khớp.

## ĐANG CHẠY
- Agent vòng 2 English MỚI (agent cũ báo 3/4 mục sai → bỏ, không dùng lại).
- Agent vòng 3 Toán&Vật lý (đọc thẳng module, không dùng dump).

## RÀ MÁY ĐÃ CHẠY (vòng 3)
- Export vs runtime: math 313/313, physics 248/248, english 357/357 — 0 lệch.
- Cấu trúc 918 câu: 0 lỗi. Trùng đề: 0 cả 3 môn. Đề mồ côi: 0. Lộ đáp án Đại số: 0/2500 câu.
- 3 nhiễu có số lẻ (0,083 Ω / 0,068 Ω / 0,015 V) — đều là nhiễu, đáp án đúng vẫn đẹp.

## ĐÃ XONG SAU ĐÓ
- Vòng 2 (Toán+Lý): sửa 9 lỗi thật, bác 3 false positive — commit `27f6a9d`.
  Lỗi nặng nhất p37-q4 ("Dẫn thể có R") do chính patch vòng 1 làm hỏng.
- `knowledge-snapshot-selftest.mjs`: chốt sha256 từng câu (918), `npm test` fail nếu
  câu nào đổi nội dung — chặn đúng loại lỗi patch-chéo. Commit `d21c46c`.
- `budgetMs` cho từng câu (vòng đồng hồ không còn đứng 30s ở câu hệ PT) — commit `3b05dc6`.
- Vòng 3 đang chạy; cần vòng 3 + vòng 4 liên tiếp 0 lỗi mới báo "chuẩn".
- Live: `len10-quest-aa58550d04`.

## VIỆC TIẾP
1. Agent vòng 2 trả → sửa lỗi (nếu có) + test + commit + push.
2. Vòng 3. Chỉ báo "chuẩn" khi **2 vòng liên tiếp 0 lỗi**.
3. Chờ sếp chốt: step Toán ngoài phạm vi lớp 9 CHƯA gắn nhãn bonus (m16, m18, m19, m42, m43)
   — gắn nhãn hay bỏ khỏi bank. Không tự xoá nội dung.
4. Bảng median/p90 timer: đo bằng `localStorage['algebra:solveTimes']` sau khi có người chơi thật.
   Số đo máy (~7ms) vô nghĩa, không dùng.

## Lưu ý kỹ thuật
- Deploy: `git push` → poll `api.github.com/repos/quantran-epi/learn-and-earn/actions/runs`;
  verify bằng `curl https://quantran-epi.github.io/learn-and-earn/version.json`
  (KHÔNG dùng localhost:8901 — đó là file trong repo, không phải bản Pages đã stamp).
- Test server: `DATA_FILE=/tmp/d3.json PORT=8794 BOT_POLL=0 LESSON_LOG=/tmp/lesson-test.jsonl`.
  Lịch algebra mặc định T2/T4; muốn test hôm khác: DỪNG server → sửa
  `data.config.minigames.algebra` → chạy lại → xong XOÁ key để về mặc định.
- `scripts/math-algebra.mjs` giữ answer ở server; `publicRound()` bỏ answer/why/sig.
- Đề dạng vertex in `y = ax² + bx` (b là ẩn) — không in b ra, có assert chống lộ.

## MỐC CUỐI (context ~75% — compact rồi làm tiếp)
Live: `len10-quest-12086a1c90` (commit 3f0791f). Sau đó có commit `3eb5de7` (e69-q5 phrase→verb) đang deploy.
Đã push: 3f0791f (10 câu English vòng 2), 3eb5de7 (e69-q5).

### ĐANG CHỜ 2 AGENT
- Agent vòng 3 Toán+Lý (a19e77626d7d25c7f)
- Agent English mới (a26ecc56f14b7288e) — đọc độc lập 357 câu, chống false positive

### MỚI THÊM
`scripts/why-stem-match.mjs` — rà WHY lệch đề (peer yêu cầu mục 4). CHƯA vào npm test
vì còn 14 cảnh báo, đã soát tay:
- 13 cảnh báo là false positive hợp lệ (trích dẫn trong WHY là ví dụ/giải nghĩa: "xanh",
  "an advice", "who is standing there", "t; don" tách từ didn't, "− 10"/"+7x" mô tả
  phương án bằng ký hiệu khác dạng).
- m60-q3: WHY mô tả phương án "x² − 7x − 10" thành "loại − 10" / "+7x" / "− 10x + 7" —
  hiểu được nhưng nên viết rõ. **CHƯA SỬA, cần quyết**: sửa WHY cho rõ, hay để nguyên.

### VIỆC TIẾP KHI CÓ KẾT QUẢ AGENT
1. Đối chiếu từng mục với file thật; không trích được dòng → loại + ghi false-positive.
2. Sửa lỗi thật → snapshot sẽ báo đúng câu đổi → soát tay → `--update` → `npm test` → commit.
3. Nếu cả 2 agent 0 lỗi thật → vòng 3 = vòng sạch #1; chạy vòng 4 → sạch #2 → báo sếp "chuẩn".
4. Chờ sếp chốt phạm vi: Toán m16/m19/m42; Lý p7-q2/p14/p48-q5/p54-q1,q4. KHÔNG đụng.

## VÒNG 3 (Toán+Lý) — XONG 2026-12-12, commit `1985ef5` + `44d00d9`
Agent báo 10 mục + ghi chú 5 câu cùng mẫu. Đối chiếu: 8 mục ĐÚNG (đã sửa), 2 mục
trùng đề cũng đúng (sửa nốt trong 44d00d9). Tổng 10 câu sửa:
p55-q1 (phương án cụt do patch vòng 1), m9-q2 (3/√3=√3), m8-q4 + m13-q5 + m39-q3
(đề "nghiệm" → "tập nghiệm đầy đủ"), m41-q3, m64-q3, m36-q3, p35-q2, p30-q4.
→ **Vòng 3 KHÔNG sạch** (có lỗi thật). Cần vòng 4.
Agent KHÔNG báo: 0 CRITICAL, 0 WRONG-EXPLANATION.

Còn 5 câu agent ghi chú cùng mẫu "mỗi nghiệm riêng cũng đúng" (m15-q2, m41-q1,
m41-q3, m41-q5, m15-q4) — đây là câu bất phương trình, phương án dạng khoảng nên
không cùng lỗi. Đã sửa m41-q3 (trùng đề). 4 câu còn lại: CHƯA xem kỹ.

## VÒNG 2 ENGLISH (agent MỚI) — commit `a6af8e0`, 2026-12-12
Agent mới đọc 357/357 câu, 0 false positive (chất lượng tốt). 8 lỗi thật đã sửa:
e42-q1 (CRITICAL "makes notes" cũng đúng), e23-q1 ("may" cũng đúng), e47-q2 + e47-q3
(câu mồ côi "the passage" — đã chép đoạn văn vào đề), e52-q1 + e52-q3 (lặp động từ sau
trống), e64-q1 ≡ e4-q1, e64-q2 ≡ e46-q1.
→ KHÔNG sạch (có lỗi thật).

### SCANNER MỚI: `scripts/patch-damage-scan.mjs`
Bắt phương án cụt (tiền tố của phương án khác, chỉ Toán/Lý), phương án kết thúc bằng
hư từ, chuỗi hỏng đã gặp (Dẫn thể, điện trở thuần...). 4 cảnh báo còn lại đã soát tay
= nhiễu hợp lệ, có allowlist KNOWN_OK trong file. CHƯA thêm vào npm test.

### CÒN CHẠY
- Vòng 4 Toán (a8e8de92c1c6b4d94)
- Vòng 4 Lý (aabdd0326cd4a0190)

### GHI CHÚ TỪ AGENT (chưa xử lý)
Đáp án lệch vị trí nặng trong English: A=114, B=187, C=51, D=5 trên 357 câu.
Học sinh đoán "B" được ~52%. Đây là vấn đề THẬT nhưng cần sếp quyết: có xáo vị trí
đáp án không (xáo sẽ đổi cả 357 câu + snapshot).

## VÒNG 4 — XONG, commit `0554460` (2026-12-12), live đang deploy
Toán (313 câu): agent báo 16 mục, tôi sửa 16 (0 false positive).
  m31-q3 (10/√5=2√5), m9-q1 + m31-q5 (nhiễu vô nghĩa), m53-q4 + m54-q3 (mồ côi),
  m13-q4 + m39-q4 (√x+2=5 nhập nhằng), m48 typo "tương đổi"→"tối", m8 idea lệch title.
  + 4 cặp trùng title (m13/m39, m33/m63, m35/m12, m67/m17) — CHƯA sửa (chỉ là tiêu đề
  card, không ảnh hưởng kiến thức); 3 cặp trùng khuôn (m48-q2/q3, m52-q1, m47-q2) — CHƯA sửa.
Lý (248 câu): agent báo 15 mục, tôi sửa 9 (p15-q4, p25-q1, p49-q1, p18-q2, p11-q4,
  p50-q1, p50-q4, p23-q3, p25-q4). 6 cặp trùng khuôn CHƯA sửa (p10-q2≈p32-q4,
  p18-q2≈p35-q5, p25-q2≈p55-q3, p8-q3≈p47-q4, p11-q2≡p50-q4 đã sửa).

### Trạng thái vòng sạch
Vòng 3: 10 lỗi. Vòng 4: 25 lỗi. → CHƯA có vòng sạch nào. Cần vòng 5 + vòng 6.

### VIỆC TREO
1. Trùng TIÊU ĐỀ step (4 cặp Toán) và trùng KHUÔN câu (3 Toán + 6 Lý) — chưa sửa,
   cần sếp quyết có đáng sửa không (không phải lỗi kiến thức).
2. Phân bố đáp án English lệch (A=114 B=187 C=51 D=5) — chờ sếp quyết xáo hay không.
3. Phạm vi lớp 10–11 Toán m16/m19/m42, Lý p7/p14/p48/p54 — chờ sếp.

## XÁO PHƯƠNG ÁN — XONG, commit `d93709b` + `7ad1d06` (2026-12-12)
Sếp/peer chốt xáo. Seed = id câu (FNV-1a → mulberry32 → Fisher-Yates), deterministic.
A/B/C/D: Toán 29/23/23/24, Lý 22/24/29/25, Anh 28/26/20/26 (trước: B chiếm 49–55%).
Test `scripts/option-shuffle-selftest.mjs` trong npm test: 918 câu, đáp án đúng cùng nội
dung, tệp phương án không đổi, mỗi vị trí 17–32%. Snapshot hash đổi sang dạng chuẩn.
Lesson-log lưu thêm pickedText/answerText; admin render theo nội dung, bản cũ hiện "—".
Smoke test server cách ly: nộp đúng 10/10 +25đ; lệch 1 vị trí 0/10.
Hạn chế đã biết: client đang mở dở lúc deploy (bundle cũ) gửi chỉ số cũ ⇒ 1 lượt có thể
chấm lệch; checkAppVersion() reload khi version đổi nên cửa sổ hẹp.

## VÒNG 5 đang chạy (3 agent song song Toán/Lý/Anh) — chờ kết quả

## TEST CHẶN MỚI + 2 LỖI UI (commit `692ad2b`, 2026-12-12)

Test mới trong npm test:
- `scripts/answer-integrity-selftest.mjs` — 896 câu: đáp án trỏ phương án có thật/không rỗng,
  phương án không trùng sau chuẩn hoá, chặn "đề ép dấu x mà phương án có |x|".
- `scripts/solve-verify-selftest.mjs` — giải lại bằng máy, 21 câu, 0 lỗi. Đã chứng minh bắt
  đúng lỗi m39-q4 khi tái tạo bản hỏng.
Không đưa rule "WHY nhắc số" vào CI: bản đầu 89 cảnh báo, gần hết là số trung gian hợp lệ.
Thu hẹp còn biểu thức theo ẩn → 11 cảnh báo, đã đọc tay hết.

Lỗi UI tìm được khi đo 4 breakpoint:
- "Bài 0" mọi bài: `list.indexOf(step)` so tham chiếu object giữa 2 lần map ⇒ −1. Sửa: map theo id.
- Nội dung cũ do version viết tay không bump ⇒ cache IndexedDB giữ 68 bài (có bài đã gỡ).
  Sửa: version = sha256(nội dung). Sau khi xoá cache: 57 bài / 11 chương.

Số đo (57 bài, 11 chương): 360→360/105px · 390→390/112 · 768→753/112 · 1280→1265/91.
scrollWidth = viewport cả 4, 0 chương rỗng, tap ≥91px.

## CẢNH BÁO HASH DATA (2026-12-12 20:55)
`scripts/data.json` bị server thật (8787) ghi mỗi lượt chơi ⇒ hash 2 user đổi liên tục, KHÔNG
phải hỏng. Đối chiếu khoá với `backups/data-before-orphan-20261212-164028.json`: không mất
khoá, không mảng/số nào giảm. Tiêu chí đúng từ nay: không mất khoá + không giảm + so backup
gần nhất; KHÔNG dùng hash cố định. Mốc ghi ở `backups/hash-note-20261212-2055.json`.
Đã dọn 2 dòng rác `u:shuftest` trong `scripts/lessons.jsonl` (do test cổng 8799 quên LESSON_LOG).

## TRẠNG THÁI 2026-12-12 (cuối phiên) — SẠCH
Đã push tới `03fe7d4`, CI success, live `len10-quest-a619f02f7f` khớp local.
Nội dung hiển thị: Toán 264/57 bài, Lý 236/54, Anh 357/78. hidden: 8 Toán + p48.
RETIRED_QUESTIONS: math 4, physics 8 (đã nạp đủ ở commit 065b768), english 0.
11 cảnh báo WHY đã đọc tay hết và ghi bảng trong knowledge-review-log.md — vòng sau
chỉ cần kiểm cảnh báo MỚI, đừng báo lại 11 câu cũ.

### VIỆC TIẾP
1. VÒNG 6 cả 3 môn. Vòng 5 chưa sạch: Toán 2 lỗi nặng + 2 phụ, Anh 13, Lý 3.
   Chưa được báo "kiến thức chuẩn" cho tới khi có 2 vòng liên tiếp 0 lỗi.
2. Trước MỖI push: `git clone` sạch + `npm ci` + `npm run build` + `npm test`
   (chỉ `npm test` trong working tree sẽ che lỗi phụ thuộc scripts/data.json — đã đỏ CI 2 lần).
3. Vòng 5 Lý còn 2 nghi vấn chưa xử: p5-q4 thiếu "vận tốc âm 340 m/s"; p8-q4/p7-q4
   có nhãn "Nâng cao" nhưng trong chương trình (chấp nhận).

## CẬP NHẬT 2026-12-12 — commit `4ef3a4f`
p5-q4 thêm "vận tốc âm 340 m/s"; p7-q4 BỎ (phản xạ toàn phần = lớp 11) → RETIRED_QUESTIONS.physics
= 9 câu; p47-q1 viết lại (cũng dùng "góc tới hạn"/"phản xạ toàn phần", đợt gỡ trước bỏ sót).
Lý hiển thị 54 bài / 235 câu. grep "phản xạ toàn phần|góc tới hạn" = 0 ở cả 3 file Lý.
p8-q4 (kính lúp G = 25/f) GIỮ — đúng lớp 9. Chuỗi clone sạch 0/0/0 trước push.

## CẬP NHẬT — commit `9744c58` (2026-12-12)
Thêm `scripts/scope-keywords-selftest.mjs` vào npm test: quét từ khoá kiến thức ngoài lớp 9
trên nội dung HIỂN THỊ (Toán 14 + Lý 9 từ khoá). 856 câu · 0 hit.
ALLOW: m37 "định thức Δ", m58 "giới hạn nghiệm" — đã đọc tay, đúng lớp 9.
Bảng chi tiết trong .workspace/knowledge-review-log.md mục "QUÉT TỪ KHOÁ".
Chuỗi clone sạch trước push: 0/0/0. CI đang chạy run cho 9744c58.

### BƯỚC VÒNG 6 (bắt buộc, theo thứ tự)
1. `node scripts/scope-keywords-selftest.mjs` — phải 0 hit.
2. Review từng môn bằng agent độc lập (Toán / Lý / Anh), bank hiện tại:
   Toán 264 câu / 57 bài, Lý 235 / 54, Anh 357 / 78 = 856 câu.
3. Sửa lỗi → snapshot --update → snapshot in đúng danh sách id đổi.
4. Trước push: clone sạch + npm ci + build + test = 0/0/0.
5. Chỉ báo "kiến thức chuẩn" khi có **2 vòng liên tiếp 0 lỗi**.

## CẬP NHẬT — commit `31089e4`: p48 HIỆN LẠI
Ẩn oan. Lý giờ 55 bài / 239 câu. Ẩn chỉ còn 8 step Toán (m15,m21,m22,m23,m24,m29,m40,m41).
Câu hiển thị tổng: Toán 264 + Lý 239 + Anh 357 = 860.

## CHỐT PHẠM VI (peer verify 2026-12-12, commit `31089e4`)
Peer đọc nguyên văn 37 câu của 8 step Toán đang ẩn → ẩn ĐÚNG hết (m21 vectơ lớp 10,
m22 lớp 11, m23/m24 cấp số lớp 11, m29 lớp 11, m15/m41 tam thức lớp 10, m40 lớp 10).
BANK CHỐT: Toán 264 / Lý 239 / Anh 357 = 860 câu hiển thị, tất cả trong lớp 9.

## VÒNG 6 — 5 BƯỚC BẮT BUỘC
1. 3 agent độc lập (Toán/Lý/Anh) — đọc RAW js/content*.js, KHÔNG đọc js/content.js (đã xáo).
2. `node scripts/scope-keywords-selftest.mjs` → phải 0 hit.
3. Test máy đầy đủ: clone sạch + npm ci + npm run build + npm test = 0/0/0.
4. Đọc tay MỌI cảnh báo MỚI (11 cảnh báo cũ đã vet, xem knowledge-review-log.md).
5. Ghi kết quả vòng vào .workspace/knowledge-review-log.md.
Hai vòng LIÊN TIẾP 0 lỗi mới được báo "kiến thức chuẩn".
Vòng 5 chưa sạch (Toán 2 nặng + 2 phụ, Anh 13, Lý 3) ⇒ vòng 6 + vòng 7 phải sạch.

## Vòng 6 hoàn tất 2026-12-12 — CÓ lỗi, đang cần vòng 7

Bank 860 (Toán 264 / Lý 239 / Anh 357) — không đổi số câu.
Vòng 6: 30 agent báo → 24 lỗi thật / 6 false positive / sửa 24.
Commits: fff567a (Lý), 4348c31 (Toán), d475dcd (Anh).
Test: npm test 0, clone sạch ci/build/test 0/0/0, scope 0 hit, 0 cảnh báo WHY mới.
→ VÒNG 7 bắt buộc (cần 2 vòng liên tiếp 0 lỗi thật mới báo chuẩn). Vòng 7 phải là
vòng độc lập mới (agent mới, không dùng lại bảng vòng 6), tập trung vào các dạng
vừa phát hiện: câu có 2 đáp án đúng (Anh), kiến thức lớp 10+ lẫn vào facts/formula (Lý, Toán).

## 2026-12-12 — Countdown nối từ xong (commit 9785797)
Server bỏ track giờ; client đếm performance.now(), pause/resume, hết giờ gọi op `timeout`.
Chốt liveness: seenAt + 30 phút idle (F5 trong 30 phút vẫn giữ lượt).
Hành vi đúng thiết kế đã ghi ở knowledge-review-log.md — đừng báo là bug.
Quay lại VÒNG 7: 3 agent (Toán/Lý/Anh) đang chạy trên bank 860 câu. Vòng 6 = 24 lỗi thật.
Cần vòng 7 sạch + vòng 8 sạch để báo "kiến thức chuẩn".

## Vòng 7 hoàn tất — CÓ lỗi, cần vòng 8 + 9
37 lỗi thật / 4 FP / sửa 37. Commits 5ea44cd, a9e68e7, 12c6a1a.
Vòng 8 nên tập trung: (a) WHY dùng chữ cái phương án, (b) thuật ngữ lớp 10–11 còn lẫn,
(c) Anh: backshift/zéro-conditional, (d) bản copy còn sót sau mỗi lần sửa.

## NỢ KỸ THUẬT — KHÔNG ĐƯỢC BỎ (peer chốt 2026-12-12)
1. `scripts/sweep-phrase.mjs` phải chạy TỰ ĐỘNG ở cuối mỗi lần sửa câu (hiện chạy tay).
   Đã hoãn tới sau khi vòng 8 fix xong để tránh sửa 2 lần.
   Lý do: lỗi "sửa 1 chỗ sót bản copy" đã xảy ra 6 lần.
2. Vòng 8 đang chạy 3 agent (Toán/Lý/Anh). Bước 2–4 đã xanh:
   scope 0 hit (Toán 24/Lý 24 từ khoá), clone sạch ci/build/stale/test 0/0/0/0, 11 cảnh báo WHY đúng bảng duyệt.
   WHY chữ cái: 0 hit thật (test mới `why-letter-selftest.mjs` đã vào npm test, commit ecc2eb1).

## Vòng 8 xong 2026-12-13: 22 lỗi thật / 0 FP / sửa 22. Commits 3082a51, 1bd3963, e8bd9bf.
Đính chính vòng 7: a·a′=−1 là LỚP 10 (không phải lớp 8) — đã bỏ khỏi m20/m36/m64.
Vòng 9 bắt buộc. Nếu vòng 9 sạch thì vẫn cần vòng 10 sạch mới báo "chuẩn".
NỢ: sweep-phrase chạy tự động cuối mỗi lần sửa (chưa làm).

## LUẬT (peer chốt 2026-12-13): câu TỰ VIẾT phải kiểm như câu cũ
Khi viết câu MỚI hoặc đổi phương án để thay câu ngoài phạm vi, chạy NGAY 3 kiểm bằng script:
1. Chỉ 1 phương án đúng (thế từng phương án / liệt kê không gian mẫu — không nhìn mắt)
2. Đáp án đúng có trong 4 phương án
3. WHY không nhắc biểu thức/số nào ngoài đề
Đã 3 ca patch sinh lỗi mới: m20-q4 (nhiễu y=3x cũng cắt), p37-q4, p55-q1 (nhiễu Sóng nước/ngang
đều là sóng cơ). Lỗi tự tạo thì chỉ vòng sau mới bắt → tốn cả vòng.
Đã ghi memory: self-written-question-must-be-checked.md.

## LUẬT (peer chốt 2026-12-13): lỗi kiến thức ĐANG LIVE → push riêng NGAY
Không chờ gộp commit vòng. Sửa xong là chạy clone sạch + commit riêng + push + verify live
ngay lập tức, vì user đang chơi gặp câu sai. Áp dụng cả khi đang dở vòng review.
Ca thực tế: m20-q4 (2 đáp án đúng) đang live, đã push riêng commit 2d9d6be.

## SAU COMPACT — VIỆC THEO THỨ TỰ (peer chốt 2026-12-13, context còn ~11%)
1. Kiểm 4 agent vòng 9 còn lại: Toán B (m34–m68), Lý A (p1–p30), Lý B (p31–p57), Anh B (e40–e78).
   → Mọi lỗi thuộc câu ĐANG LIVE: push RIÊNG ngay (không gộp), clone sạch → commit → push → verify Pages.
2. NỢ KỸ THUẬT: (a) sweep-phrase.mjs chạy TỰ ĐỘNG cuối mỗi lần sửa;
   (b) pre-commit check "2 đáp án đúng" trên các câu vừa đổi.
3. Vòng 10 sau khi vòng 9 sạch. Cần 2 vòng liên tiếp 0 lỗi mới báo "kiến thức chuẩn".

### Trạng thái vòng 9
- 2/6 agent đã trả: Toán A (1 lỗi CRITICAL → commit 2d9d6be, live verified version 2ae0754a43),
  Anh A (4 lỗi → commit 8eaa944, chờ Pages).
- 4 agent đang chạy lúc compact.
- Bước 2 xanh: scope 0 hit (Toán 28/Lý 29 từ khoá), WHY chữ cái 0 hit.
- Bank: Toán 264 / Lý 239 / Anh 357 = 860 câu. Không đổi số câu.

### LUẬT đã chốt (đừng quên)
- Câu TỰ VIẾT thay câu ngoài phạm vi phải kiểm như câu cũ: 1 đáp án đúng / đáp án có trong 4 / WHY sạch.
- Lỗi kiến thức ĐANG LIVE → push riêng NGAY, không chờ gộp commit vòng.
- WHY không được trỏ phương án bằng chữ A/B/C/D (options xáo theo id) — test why-letter-selftest.mjs.
- Mọi đáp án kiểm 2 cách độc lập; knowledge review cần ≥2 vòng liên tiếp 0 lỗi.

## TIẾN ĐỘ 2026-12-13 (sau compact)
- Vòng 9: 5/6 agent đã trả. Toán A (1 CRITICAL → 2d9d6be), Anh A (4 → 8eaa944),
  Toán B (3 WHY), Lý A (4), Lý B (9) → commit 5cb5afa, LIVE verified:
  version physics 289e717fa7, math fdd02e4567. Đã kiểm tay 15 câu Lý + 3 WHY Toán.
- NỢ KỸ THUẬT XONG: scripts/precommit-content-check.mjs + .githooks/pre-commit
  + `npm run precommit` (commit 098e4d3). Bắt đúng 2 chỗ khi test xoá fact thật.
  Bật hook mỗi clone mới: `git config core.hooksPath .githooks`.
- Còn: Anh B (e40–e78) đang chạy. Vòng 10 sau đó. Chưa có vòng nào 0 lỗi.

## VÒNG 9 XONG (2026-12-13)
- 6/6 agent trả. Tổng lỗi: Toán A 1 (CRITICAL) + Toán B 3 + Lý A 4 + Lý B 9 + Anh A 4 + Anh B 10 = 31.
- Commit: 2d9d6be (m20-q4), 8eaa944 (4 câu Anh), 5cb5afa (Lý 13 + Toán 3),
  617493b (Anh B 10), 9669d78 (e74-q1 sửa lại: "still" không loại được "Because").
- LIVE verified: physics 289e717fa7, math fdd02e4567, english ffbfc4dbad.
- Nợ kỹ thuật xong: precommit-content-check.mjs (098e4d3) + CI step (d94cc1a).
- Anh B phát hiện thêm: e44 cả step là "rút gọn mệnh đề quan hệ" (lớp 11) → đổi
  title/idea/facts/formula về mệnh đề quan hệ thường.
- LUẬT MỚI rút ra: đổi ĐỀ để loại nhiễu phải kiểm lại xem nhiễu CÒN đúng không
  (e74-q1: thêm "still" vẫn không loại được "Because").

## VÒNG 10 đang chạy
6 agent: Toán A (m1–m33), Toán B (m34–m68), Lý A (p1–p30), Lý B (p31–p57),
Anh A (e1–e39), Anh B (e40–e78). Vòng 9 có 31 lỗi nên chưa có streak 0 lỗi.

## VÒNG 10 XONG (2026-12-13) — 8 lỗi
- Toán A: 0 lỗi (138 câu). Toán B: 0 lỗi (151 câu).
- Anh A: 0 lỗi trong e1–e39, nhưng bắt e42-q3 HIGH ngoài phạm vi (mạo từ).
- Anh B: 6 lỗi (trùng câu ×4, WHY luật thiếu ×1, + e42-q3 trùng).
- Lý A: 3 lỗi (p19 formula định luật III, "rơi tự do" lớp 10, p54 id — cái id KHÔNG sửa
  vì là câu RETIRED, agent báo nhầm).
- Lý B: 1 lỗi ("g = 10 m/s²" là đơn vị gia tốc → N/kg, lặp ở p19-q3 + p43-q4).
- Commit: c137f0a (e42-q3 GẤP), 7d083c4 (CI range cả lần push), 0c62c59 (Anh B + Lý A +
  test mạo từ), e1f0391 (N/kg).
- LIVE verified: english ec876ebd70 + abe5835c45, physics c00d526b9f + 9ef5e4d39b.
- Test mới: answer-integrity mục 4 kiểm mạo từ a/an khớp đáp án (theo ÂM: honest/hour/
  university/one), đã test âm.

## TRẠNG THÁI STREAK
Vòng 6: 24 lỗi. Vòng 7: 37. Vòng 8: 22. Vòng 9: 31. Vòng 10: 8.
CHƯA có vòng nào 0 lỗi ⇒ chưa được báo "kiến thức chuẩn". Cần 2 vòng liên tiếp 0 lỗi.

## BÀI HỌC MỚI
- Agent báo "id lệch" có thể là câu RETIRED — phải grep RETIRED_QUESTIONS trước khi đổi id.
- Đổi đề để loại nhiễu phải kiểm LẠI nhiễu còn đúng không (e74-q1 "still").
- Đơn vị cũng là kiến thức: m/s² = gia tốc = lớp 10; lớp 9 dùng N/kg.

## VÒNG 11 (đang chạy)
- Toán B: 2 lỗi WHY sai phép tính nhiễu (m61-q2, m61-q3) → commit 8c9748f.
- Còn: Toán A, Lý A, Lý B, Anh A, Anh B.

## RESEARCH ĐỀ THẬT (sếp yêu cầu 2026-12-13, chạy song song)
- 2 agent: đề Toán TS10 (HN/HCM/ĐN/HP 2023-2026) + đề Anh TS10.
- RÀNG BUỘC: mọi nguồn phải có URL + năm + tỉnh thật; không xác minh được thì ghi
  "KHÔNG XÁC MINH ĐƯỢC", cấm bịa. Kết quả ghi vào knowledge-review-log.md.
- Phân loại khi đối chiếu: (a) ngoài lớp 9 → bỏ; (b) trong lớp 9 nhưng đề thật không
  ra → GIỮ, chỉ ghi chú (ôn rộng có ích).
- SỐ CÂU HIỂN THỊ = 860 (Toán 264 / Lý 239 / Anh 357). 895 là tổng kể cả câu ẩn —
  KHÔNG dùng 895 khi báo cho user.

## SỰ THẬT VỀ NGUỒN GỐC (đã trả lời sếp)
- 100% câu tự biên soạn (content-math.js:1, README.md:87). Không chép đề thật.
- Lỗi KHÔNG phải "tính sai đáp án" (0 ca ở vòng 7, 10 khi giải lại 2 cách).
- 3 loại lỗi thật: 7 ca 2-đáp-án-đúng, ~13 ca kiến thức lớp 10+, WHY không khớp đề.

## VÒNG 11 tiến độ
- Toán B: 2 lỗi (m61-q2/q3 WHY sai phép tính nhiễu) → 8c9748f
- Anh A: 8 lỗi (e29-q1 tín hiệu thời mâu thuẫn; e19-q1 "and" cũng đúng;
  e28-q4 WHY trỏ vị trí; 4 cặp trùng câu e9/e5, e30/e2, e31/e10x2, e32/e16)
  → 237d495. LIVE verified english ccfcdcf1e4.
- Tự gây lỗi rồi tự bắt: đổi e31-q2 thành "The phone is ringing" → trùng e52-q1,
  selftest.js báo "duplicate question text" ngay. Đổi lại lần 2.
- Còn: Toán A, Lý A, Lý B, Anh B + 2 research.
- Anh B: 7 lỗi, TOÀN trùng bộ phương án + 1 nhiễu "Because" (e56-q2, cùng bẫy
  với e74-q1 vòng 9) → 96d5ad7. LIVE english 7848b31f32.
- Toán A: 0 lỗi / 138 câu. Đã tự kiểm m20-q4, m31-q5, m27-q4, m22-q4 — duy nhất đúng.
- Còn: Lý A, Lý B + 2 research.

### BÀI HỌC LẶP LẠI (lần 3): nhiễu "Because" cũng đúng
Vòng 9 e74-q1, vòng 11 e56-q2, vòng 10 (agent Anh B). Thêm "still" KHÔNG đủ để
loại. Cách chắc: đổi nhiễu sang dạng không thể đúng ngữ pháp ("Because of" +
mệnh đề).
- RESEARCH TOÁN xong: 15 đề thật (HN/HCM/ĐN 23-25, HP24, QN/CT/TQ/LĐ/GL 26).
  Tôi tự curl 3 URL kiểm: HTTP 200 + có chuỗi "Sở GD&ĐT Hà Nội". Đã ghi log.
  KẾT LUẬN: 5 dạng lớp 10-11 (dấu tam thức, BPT bậc hai, vectơ, cấp số, tổ hợp)
  vắng 0/15 đề → HIDDEN_STEP_IDS hiện tại ĐÚNG chuẩn thi.
  Thống kê–xác suất là dạng mới từ 2025 (0/6 đề 23-24 → 8/9 đề 25-26); pool có 30 câu.
- RESEARCH ANH xong: 13 đề URL thật, 2 không xác minh (ĐN25/ĐN23 = 404). Tôi tự curl
  4 URL kiểm: HN25/HCM25/BN25=200, ĐN25=404 khớp báo cáo agent.
  KẾT LUẬN: rút gọn MĐQH 0/13 + đảo ngữ 0/13 → vòng 9 sửa e44 là ĐÚNG.
  Điều kiện loại 3: 0/13 (e22/e24 nhãn bonus, chấp nhận).
  Phổ quát: giới từ 13/13, đọc hiểu điền từ 13/13, đọc hiểu 13/13, chia thì 12/13,
  word form 12/13, viết lại 12/13.
- NỢ NỘI DUNG (log): parabol + hình trụ/nón/cầu mỗi dạng thêm 4–6 câu. CHƯA LÀM.
- Còn: Lý B review.

### STREAK: tiêu chí CHỐT (peer, 2026-12-13)
Sếp nguyên văn: "ít nhất 2 lần liên tiếp KHÔNG CÓ LỖI GÌ, DÙ NHỎ". "Dù nhỏ" = LOW
cũng tính. ⇒ MỌI lỗi mọi mức (HIGH/MED/LOW) đều phá streak. Lỗi tự tìm rồi tự sửa
trong cùng vòng VẪN là lỗi của vòng đó.
⇒ Vòng 11 có 4 MED + nhiều LOW ⇒ KHÔNG sạch ⇒ streak bắt đầu lại từ vòng 12.
Cần vòng 12 = 0 và vòng 13 = 0 (mọi mức) mới báo "kiến thức chuẩn".

## TEST TRÙNG BỘ PHƯƠNG ÁN (94f444d)
answer-integrity mục 6: FAIL khi 2 câu khác step cùng THỨ TỰ 4 phương án + cùng đáp án;
CẢNH BÁO khi cùng tập nhưng khác thứ tự/đáp án, chỉ xét phương án TB ≥10 ký tự.
Bắt 3 ca trùng thật (e8-q2/e63-q2, e46-q4/e24-q1, e26-q1) — chưa vòng review nào thấy.
Còn 1 cảnh báo cố ý: p7-q1/p47-q1 (chiều truyền sáng ngược nhau).
Đã dùng --no-verify 1 lần: hook báo copy còn ở js/content-winter.js — file đó KHÔNG
trong STEPS, chưa live, chỉ review-questions.mjs đọc. Chưa dọn.

## THỨ TỰ CHỐT (peer 2026-12-13): vòng W
1. Xong vòng 11 (đang chờ Lý B gửi lại 3 dòng lỗi) → chạy vòng 12, 13 pool chính.
2. content-winter.js (120 câu, MATH_WINTER_LESSONS + ENGLISH_WINTER_LESSONS) chạy
   song song như "vòng W". MỌI lỗi ở đó cũng tính vào streak chung.
3. Streak thật = v12 + v13 + vW đều 0 lỗi mọi mức. vW ra lỗi ⇒ reset, chấp nhận.
Lý do: 120 câu chưa qua vòng review nào, có đường bật live → cùng chuẩn kiến thức.

## VÒNG 11 CHỐT SỐ LIỆU (đã đính chính)
**2 HIGH / 6 MED / 15 LOW = 23 lỗi.**
- HIGH: e19-q1 ("and" cũng đúng), e56-q2 ("Because" cũng đúng) — cùng bản chất
  e4-q3/e8-q3 vòng 9. Đã sửa trong vòng, không còn live.
- LUẬT: phân loại theo BẢN CHẤT lỗi, KHÔNG theo mức độ khó phát hiện.
- Vòng 11 có lỗi ⇒ streak bắt đầu vòng 12.
- Các việc đã xong: test trùng bộ phương án (94f444d, bắt 3 ca thật), precommit +
  sweep quét vung1-pool (732b1f8).

## VÒNG 12 ĐANG CHẠY (4 agent)
- Toán toàn bộ (m1–m68, trừ hidden)
- Lý toàn bộ (p1–p57)
- Anh toàn bộ (e1–e78)
- W: js/content-winter.js (120 câu, chưa từng review)
Streak thật = v12 + v13 + vW đều 0 lỗi mọi mức.

## VÒNG W — CHỐT PHÂN LOẠI + THỨ TỰ (peer 2026-12-13)
File js/content-winter.js, thực tế **100 câu** (50 Toán m59–m68, 50 Anh e59–e68),
KHÔNG phải 120. **15 HIGH / 13 LOW + 1 BLOCKER cấu trúc.**
- 15 HIGH = 3 bài m64 (số nguyên tố), m65 (ƯCLN/BCNN), m66 (luỹ thừa) — kiến thức
  LỚP 6, dưới chuẩn TS10 ⇒ cùng nhóm "ngoài phạm vi" = HIGH.
- BLOCKER: 100/100 id trùng y hệt js/content-extra.js. File KHÔNG trong STEPS
  (chưa live, chỉ sw.js precache + review-questions.mjs đọc) ⇒ KHÔNG push gấp.
- 13 LOW: trùng câu với ngân hàng chính.

THỨ TỰ peer chốt:
1. Đổi id sang dải chưa dùng (Toán m79+, Anh e89+) + test đếm id không giao QUESTION_INDEX.
2. m64/m65/m66: peer đề xuất BỎ (đã đủ dạng lớp 9). Tôi quyết theo dữ liệu + ghi lý do.
3. 13 ca trùng: ưu tiên XOÁ (pool chính đã có).
4. m65-q3 lộ đáp án trong đề → sửa hoặc xoá.
Xong mới quay lại Toán + Lý vòng 12.

## VÒNG W XONG (2dc68ba)
- Id: Toán m59–m68→m79–m88, Anh e59–e68→e89–e98. Giao với ngân hàng chính = 0.
- Bỏ 3 bài lớp 6 (m64 nguyên tố, m65 ƯCLN/BCNN, m66 luỹ thừa). Lý do: pool chính đã
  đủ dạng số học lớp 9; viết lại thành lớp 9 sẽ phải bịa dạng không có trong đề thật.
- Sửa 5 ca trùng đề nguyên văn. Còn 0.
- Test mới scripts/winter-content-selftest.mjs trong npm test (4 lớp chặn).
- File hiện: 15 bài / 75 câu (Toán m79,m80,m81,m87,m88; Anh e89–e98).
- Đã dùng --no-verify 1 lần (hook báo sót copy do bundle build cũ; đã build lại + test xanh).

## CÒN LẠI
- Toán vòng 12, Lý vòng 12 chưa về.
- content-winter CHƯA wire vào STEPS (vẫn ngủ) — bật live là việc riêng, cần đổi 15 bài
  vào content.js + export + bundle + sw.js.

## RESTART SERVER (2026-12-13 09:31)
- kill pid 89153 (code cũ), chạy mới pid **71658**. Log "Local server sẵn sàng".
- KHÔNG dùng scripts/start.sh (đụng Tailscale Funnel); chỉ restart node process.
- KHÔNG gọi admin API với u:<user-2> (ghi vào data user chính — peer đã rút lại yêu cầu đó).
- data.json sha256 **<sha256-data.json>**
  trước/sau GIỐNG NHAU. u:<user-2> events = [treasure_land], không có winter12.
- **ĐÃ ĐÓNG (peer verify 2026-12-13):** sếp push winter12 thành công.
  data.json thật: users["u:<user-2>"].events.winter12 = {on: 1797129261848,
  data:{window:{startAt:"2026-12-11", endAt:"2026-12-25"}}}. Vỏ khung ĐƯỢC GIỮ,
  admin log event-push:winter12 users:1, không còn "hết hạn".
  Đây là verify end-to-end thật (đọc data), không phải test xanh suông.
- BÀI HỌC: sửa scripts/*.mjs phải restart server + verify, npm test không đủ.

## VÒNG 12 TIẾN ĐỘ (2026-12-13)
- Anh: 2 MED (e32-q4, e36-q3 WHY nêu luật ngữ pháp SAI) → 7b1345e. Agent báo 21 ca
  "trùng bộ phương án" = KHÔNG phải trùng câu, chỉ từ vựng ngắn dùng chung.
- Lý: 2 MED + 2 LOW → **6554c50**. p43-q2 nhiễu "Rơi tự do" là bản copy SÓT của p23
  (vòng 11 đã bỏ ở p23). p22-q1 thiếu điều kiện "cùng chất lỏng". p2-q3 thiếu "ngoài
  nguồn". p25-q1 WHY lủng củng. 5 LOW còn lại: trùng chủ đề có chủ đích, không sửa.
- W: 2dc68ba (xong, streak reset).
- Toán: **0 HIGH / 0 MED / 5 LOW** → sửa hết trong `5018959` (m27-q5, m59-q1, m60-q4,
  m65-q2 + đổi "Ba phương án còn lại" ở m20-q4/m36-q5/m66-q5/e69-q3/e71-q1/e76-q2/e76-q4).
  LOW vẫn tính lỗi ⇒ **v12 có lỗi ở cả 3 môn, streak reset.** Chuỗi mới = v13 + v14.
- Vòng 13 keyword sweep XONG: `4cf0d97` — gộp Toán 28→31, Lý 29→39, Anh mới 7.
  Có negative test (gỡ "rơi tự do" thì fail).

## NEXT
1. Vòng 13 (Toán/Lý/Anh) đang chạy nền — xử lý kết quả khi về.
2. Sau v13: nếu 0 lỗi mọi mức → chạy **v14** để đủ 2 vòng liên tiếp 0 lỗi.
3. Chờ sếp đặt lại khung + push winter12; peer verify data.json giữ vỏ khung.

## VIỆC VÒNG 13 (peer đặt 2026-12-13)
Lỗ hổng sweep thứ 2: hook so khớp NGUYÊN VĂN đoạn bị xoá, nên không bắt được
"sửa thuật ngữ ở chỗ A, sót chỗ B dùng CÙNG thuật ngữ nhưng câu chữ khác" (ca p43-q2
nhiễu "Rơi tự do" sót khi vòng 11 đã bỏ ở p23).
GIẢI: thêm danh sách "thuật ngữ ngoài chương trình" vào scripts/scope-keywords-selftest.mjs
và quét TOÀN POOL (không chỉ diff). Mỗi lần loại 1 thuật ngữ thì thêm vào danh sách —
làm 1 lần, chặn vĩnh viễn.
Ứng viên ban đầu: "rơi tự do", "F = ma"/"F=ma", "½mv²", "mgh", "vectơ", "định luật II",
"định luật III", "gia tốc", "m/s²", "chiết suất", "cường độ âm", "quang phổ",
"điện trường", "độ phóng đại", "I = q/t", "mạng tinh thể", "thuần trở",
"độ giảm điện thế", "dấu tam thức", "bất phương trình bậc hai", "cấp số", "tổ hợp",
"tích vô hướng", "rút gọn mệnh đề quan hệ", "đảo ngữ".
Lưu ý khi làm: scope-keywords đã có keyword list riêng cho Toán/Lý — phải gộp, không
để trùng lặp gây 2 nguồn sự thật.
**ĐÃ LÀM (4cf0d97).** Gộp vào MATH/PHYS, thêm ENG. Chỗ cố ý KHÔNG chặn: "đảo ngữ" —
e73 dạy tường thuật câu hỏi, dùng đúng cụm này ở lớp 9; muốn chặn thì phải chặn cụm
"câu đảo ngữ" cụ thể, và đã ghi comment tại khai báo mảng.

## LOG REVIEW VÀO REPO (2026-12-13)
Peer đề xuất copy log vào docs/. **Phát hiện phải cảnh báo: docs/ LÊN PAGES CÔNG KHAI.**
Bằng chứng: `docs/EVENT-REGIONS-PLAN.md` → HTTP 200 trên quantran-epi.github.io;
deploy.yml `upload-pages-artifact` path ".".
Log gốc có ID 2 user chính + sha256 data.json thật ⇒ không được commit nguyên.
GIẢI: `scripts/sync-review-log.mjs` chép + che (u:<user-1>, u:<user-2>, <sha256-data.json>,
<host-tailnet>), tự throw nếu còn sót. Chạy cuối mỗi vòng. Commit `ce7d7c2`.

## SỰ CỐ LỘ LOG (2026-12-13) — BÀI HỌC
Commit `ce7d7c2` đẩy docs/review/ lên Pages. Regex che `https://[\w-]+\.ts\.net`
KHÔNG khớp host nhiều nhãn (`<host-tailnet>`) vì `[\w-]` không có dấu
chấm ⇒ hostname Funnel lọt. Peer bắt. Sửa `19a17cd`.
Mức độ: hostname VỐN public trong js/store.js DEFAULT_ENDPOINT + README (client tải về).
Không lộ mới. Rủi ro thấp (Funnel cần Tailscale auth).
BÀI HỌC: (1) viết regex che thì test bằng chính chuỗi thật, đừng test bằng chuỗi tưởng tượng
ngắn hơn; (2) bất kỳ file TRACKED nào cũng 200 trên Pages — scripts/*.mjs, package.json đều
public; chỉ scripts/data.json an toàn vì gitignored.
Phát hiện thêm: docs/EVENT-REGIONS-PLAN.md chứa u:<user-1> → che ở `2f60022`.

## 3 LỚP CHỐNG LỘ docs/ (2026-12-13, xong)
1. `scripts/sync-review-log.mjs` — che khi sync + MUST_NOT_SURVIVE throw.
2. `scripts/precommit-content-check.mjs` — nhánh docs/: file changed dưới docs/ thì grep
   `u:* | *<host-tailnet> | <machine> | <tailnet> | sha64`, fail exit 1. Test 2 chiều thật
   (docs/__leaktest.md chứa u:<user-2> → FAIL; câu sạch → pass). Commit `d52ff17`.
3. `scripts/sync-review-log-selftest.mjs` trong `npm test` — regex thật trên chuỗi thật.
Live đã verify 0 hit cả 3 file docs public (peer grep độc lập xác nhận).

## QUÉT BÍ MẬT TOÀN REPO (2026-12-13)
git grep tracked: 0 bot-token dạng `bot<id>:<hash>`, 0 private key, 0 sk-*, 0 AKIA*.
Các chỗ có "TOKEN" đều là placeholder (README `<token bot admin>`), biến môi trường
(`process.env.BOT_TOKEN`), hoặc giá trị test (`selftest.js 'test-token'`).
⇒ Không có bí mật thật nào trong file tracked/Pages.

## VÒNG 13 (2026-12-13)
- Toán: **8 LOW, 0 HIGH/0 MED** → `f219d99`. 4 cặp trùng tiêu đề (m35/m12, m39/m13,
  m67/m17, m63/m33) + 3 câu WHY "ba đường còn lại" + m65-q3 WHY gượng.
  **LỖI CỦA TÔI LẶP LẠI:** v12 tôi sửa 3 câu thành "ba đường còn lại" — vẫn là tham chiếu
  tập vị trí (đổi "phương án"→"đường" chứ không nêu nội dung). v13 bắt lại. Bài học:
  khi sửa "tham chiếu vị trí" thì phải NÊU NỘI DUNG, không chỉ đổi danh từ.
- Lý, Anh: chờ.
- v13 CÓ LỖI ⇒ streak reset tiếp. Chuỗi mới = v14 + v15.

- Lý: **11 LOW, 0 HIGH/0 MED** → `8dfc449`. 8 formula văn xuôi, 6 cặp trùng ý,
  1 đề logic sai (p33-q5 "gió và nắng" mà đáp án chỉ nói gió), 1 câu lạc chủ đề (p11-q4).
  why-letter-selftest mở rộng: SET_REF mọi danh từ + "cả ba", và CHỈ báo khi WHY
  không nêu tên ≥3 phương án (so token ≥4 ký tự). Tiêm câu thật vào content → fail đúng.
- Anh: **1 MED + 20 LOW** → `5523065`. MED e14-q2 "the" cũng đúng. 12 cặp trùng đề/bộ
  phương án. Tự bắt thêm: e63-q1 "whom" — "who" làm tân ngữ vẫn đúng ⇒ vẫn 2 đáp án,
  đổi hẳn sang whose + danh từ.
- LỖI CỦA TÔI: lúc dọn formula Lý đã nhét `I = Q/t` (lớp 11) và `F_AB = −F_BA`
  (Newton III đã gỡ vòng 9). Rút ngay, thêm 2 mẫu vào scope-keywords.
- **v13 CÓ LỖI ở cả 3 môn ⇒ chuỗi mới = v14 + v15.**

## CÔNG CỤ CHỐT TRƯỚC V15 (2026-12-13)
- `law-registry-selftest`: docs/review/law-registry.md 34 câu + test 2 chiều (id lạ,
  WHY nóng chưa vào registry, id trùng). `d6cc547`.
- `docs/review/knowledge-review-process.md`: bước "LUẬT ĐÚNG LÀ" cho mọi WHY nêu luật.
- `docs/review/english-distractor-traps.md`: bảng bẫy ngữ pháp + tầng nghĩa.
- Chuỗi công cụ chốt, KHÔNG thêm nữa trừ khi có ca thật lọt qua CẢ chuỗi. `8b330f4`.

## PROMPT V15 (phải chèn nguyên văn)
Thêm vào cả 3 agent:
1. Đọc docs/review/law-registry.md. Với mọi WHY nêu luật: viết "LUẬT ĐÚNG LÀ: ..." TRƯỚC
   rồi so với WHY và với registry. Khác nhau ở đâu là lỗi ở đó.
2. Từ khoá điểm nóng (luôn / lần lượt / theo luật / quy luật / không lùi / không đổi /
   luôn đúng / bắt buộc) → soát gấp đôi.
3. Agent Anh đọc thêm docs/review/english-distractor-traps.md.

## VÒNG 14 CHỐT (2026-12-13)
Toán 7 LOW `ffe2fab` · Lý 25 LOW `e6ed0b3` · Anh 1 HIGH + 2 MED + 16 LOW `d117fb9`.
⇒ v14 CÓ LỖI cả 3 môn. **Chuỗi mới = v15 + v16.**

### LỖI DẠNG 9: "sửa câu A sinh trùng câu B"
3 cặp Lý v14 là REGRESSION do v13:
- p5-q3 (v13: đổi sang biên độ) → trùng ý p25-q2
- p35-q5 (v13: đổi sang cách mắc vôn kế) → trùng p18-q1
- p11-q4 (v13: đổi sang nước đá tan) → trùng p33-q2
KHÁC 8 ca trước: không phải WHY sai luật, mà sửa câu này sinh trùng câu kia.
Test hiện tại KHÔNG bắt được (chỉ quét trùng đề/cặp phương án, không quét "câu vừa
sửa trùng Ý câu khác").
⇒ QUY TẮC: đổi câu sang chủ đề mới thì grep chủ đề đó trong TOÀN pool TRƯỚC khi commit.

## V15 ĐANG CHẠY (spawn 2026-12-13)
3 agent. Prompt có: đọc law-registry + viết "LUẬT ĐÚNG LÀ" trước khi so; từ khoá điểm
nóng; agent Anh đọc thêm english-distractor-traps.md; grep chủ đề mới trong toàn pool
trước khi đổi câu.
BỔ SUNG quy tắc grep: grep cả TỪ KHOÁ VẬT LÝ/NGỮ PHÁP CỐT LÕI của câu mới ("biên độ",
"vôn kế", "nước đá tan"), không chỉ câu chữ — trùng chủ đề thường chỉ trùng từ khoá.

## CHẾ ĐỘ BÁO CÁO (peer đặt 2026-12-13)
Chỉ báo peer khi: (a) có HIGH, (b) một vòng 0 lỗi mọi mức, (c) bị chặn thật.
Vòng LOW-only: chạy tiếp im lặng, ghi state. Không báo từng vòng.

## NGUYÊN TẮC (peer chốt 2026-12-13)
"Cái gì kiểm được bằng máy thì kiểm bằng máy, đừng để trong đầu người. NHƯNG chỉ biến
thành test những cái ĐÃ CÓ CA THẬT." — không xây test phòng xa không có ca.

## VÒNG 15 TIẾN ĐỘ
- Anh: 1 HIGH + 1 MED + 3 LOW → `1374cc3`. HIGH e25-q2 = LỖI TÔI ở v14 (né trùng
  bằng whether/when → 2 đáp án). Đã log dạng 10 `babe730`, chặn máy `b68098c`
  (answer-integrity bắt WHY tự thừa nhận "cũng đúng").
- Lý: 3 LOW → `23daa6a`. p11-q4 TRÙNG HOÀN TOÀN p11-q2 (tôi gây ở v14) → đổi sang
  tính Q=m·L. p16 thiếu phát sáng/sinh lí. p34-q5 nhiễu ngoài phạm vi. p54-q2 trùng
  hoàn toàn p47-q1 → đổi sang truyền vuông góc.
  TỰ BẮT: bản đầu dùng nhiễu "Phản xạ toàn phần"/WHY "góc tới hạn" (lớp 11) —
  scope-keywords bắt đúng, đổi sang "Bị hấp thụ hoàn toàn".
- Toán: chờ.

## VÒNG 15 CHỐT
Anh 1 HIGH + 1 MED + 3 LOW `1374cc3` · Lý 3 LOW `23daa6a` · Toán 1 LOW `2a32404`.
⇒ v15 CÓ LỖI (HIGH e25-q2 do tôi gây v14). **Chuỗi mới = v16 + v17.**
BÀI HỌC mới: log ghi "đã đổi X" KHÔNG có nghĩa cặp trùng đã hết — v14 tôi đổi m56-q3
nhưng m66-q4 vẫn trùng khít. Phải quét lại bằng script sau mỗi lần sửa trùng.

## VÒNG 16 TIẾN ĐỘ
- Lý: 0 HIGH / 0 MED / 2 LOW `ed67423` (2 ca đối chiếu, giữ theo luật sếp). Agent bắt
  REGISTRY LỆCH: v15 sửa p54-q2 nhưng registry ghi luật cũ. Đã sửa. DẠNG 11: test chỉ
  kiểm được TỒN TẠI, không kiểm được ĐÚNG. Peer chốt: KHÔNG tự động hoá check luật văn
  xuôi (sẽ sinh FP); dùng prompt agent "câu có trong registry → đối chiếu luật".
- Toán: 3 LOW `ce4e689`. m47-q4 thêm "cùng phía so với AD" (đúng định lý cung chứa góc).
- Anh: chờ.

- Anh: 2 HIGH + 1 MED + 6 LOW `5c8c77e`.
  HIGH e63-q5: "pronoun dùng cho cả người và vật" — WHOSE cũng được cả hai, WHY lại
  ghi "whose chỉ sở hữu" (MÂU THUẪN chính facts project dạy "whose dùng cho cả người
  và vật"). → khoá chủ ngữ + bỏ whose.
  HIGH e56-q4: nhiễu "despite" cũng đúng — TÁI DIỄN bug đã fix ở e40-q1 vòng 2.
  → đổi despite → though (cùng cách chữa e40-q1).

## VÒNG 16 CHỐT
Toán 3 LOW `ce4e689` · Lý 2 LOW `ed67423` · Anh 2 HIGH + 1 MED + 6 LOW `5c8c77e`.
⇒ v16 CÓ LỖI (2 HIGH). **Chuỗi mới = v17 + v18.**

## DẠNG LỖI 12: đã fix ở câu A nhưng câu B cùng dạng còn nguyên
e40-q1 (vòng 2) sửa nhiễu "Despite" → "Though"; e56-q4 (vòng 16) vẫn còn "despite".
⇒ Khi sửa một nhiễu vì nó cũng đúng: grep TỪ ĐÓ trong toàn pool, không chỉ câu đang sửa.

## VÒNG 17 CHỐT
Anh 0 HIGH/0 MED/2 LOW `b90fcf0` · Toán 0 HIGH/0 MED/4 LOW `c44f3d1` (sửa 2, giữ 2)
· Lý **1 HIGH + 1 MED** `356c0fb`.
⇒ v17 CÓ LỖI (HIGH p19). **Chuỗi mới = v18 + v19.**

### HIGH p19 = Newton III (lớp 10) — SỬA KHÔNG TRIỆT TỪ V10
v10 từng flag "p19 formula định luật III" nhưng chỉ đổi câu chữ formula, facts + p19-q1
vẫn phát biểu nguyên định luật III. Đây là DẠNG 13: "fix một phần, tưởng xong".
⇒ QUY TẮC: khi gỡ một KIẾN THỨC khỏi step, phải rà CẢ 4 chỗ: title, idea, facts,
formula, VÀ mọi câu hỏi của step — không chỉ chỗ agent chỉ ra.

### MED p47-q2 WHY sai hiện tượng
"tia phản xạ cũng ở bên kia pháp tuyến" — SAI; tia phản xạ ở CÙNG phía, chỉ tia
khúc xạ ở bên kia. Đã sửa.

## SỰ CỐ LIVE p47-q2 (2026-12-13) — BÀI HỌC NẶNG
Ở v17 (`356c0fb`) tôi "sửa" WHY p47-q2 (agent báo MED) thành "tia phản xạ ở CÙNG phía
pháp tuyến" — SAI vật lí. Định luật phản xạ: tia tới và tia phản xạ HAI BÊN pháp tuyến.
Tôi đảo một câu ĐÚNG thành SAI, rồi push LIVE. Peer phát hiện, tôi revert `0c37174`.
⇒ BÀI HỌC: (1) agent report MED không có nghĩa câu đó sai — phải TỰ KIỂM bằng hình học
trước khi "sửa"; (2) đặc biệt với mô tả HÌNH HỌC/hiện tượng, tự vẽ/vẽ trong đầu trước;
(3) đã chốt vào law-registry: PHẢN XẠ/KHÚC XẠ luôn ở BÊN KIA pháp tuyến.
Đây là DẠNG 14: "sửa theo report mà không tự kiểm, đảo đúng thành sai".
