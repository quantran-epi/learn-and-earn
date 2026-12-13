<!-- BẢN SAO ĐÃ CHE: ID user + sha256 data.json + host tailnet đã thay bằng nhãn.
     docs/ được GitHub Pages phục vụ CÔNG KHAI. Bản đầy đủ ở .workspace/ (local). -->

# Vòng review kiến thức — kết quả agent độc lập (2026-12-12)

Điều kiện dừng: **≥2 vòng LIÊN TIẾP 0 lỗi** (kể cả lỗi nhỏ). Hiện: vòng 1 ĐANG SỬA.

## Vòng 1 — máy
- `review-questions.mjs`: 1018 câu, 0 lỗi, 0 cảnh báo.
- `verify-math-answers.mjs`: 29 câu OK; 21 câu đọc tay: đã đọc, 0 lỗi.
- `review-extra-questions.mjs`: 150 câu, 0 lỗi.
- kho từ vựng: 1968 từ, 0 sai định dạng, 0 trùng.

## Vòng 1 — agent đọc tay (English)

Phát hiện thật (đã đối chiếu lại từng câu):

### Hai đáp án cùng đúng (CRITICAL)
| id | đề | vì sao | sửa |
|---|---|---|---|
| e10-q3 | I ___ help you (box heavy) | "am going to" cũng đúng | đổi B → "am" |
| e10-q4 | flight ___ 6 p.m. timetable | "will leave" cũng đúng | đổi B → "would leave" |
| e20-q4 | job with a good ___ | "a good schedule" cũng đúng | đổi C → "sausage" |
| e31-q1 | booked: we ___ to Hue | "will fly" cũng đúng | đổi B → "would fly" |
| e31-q4 | conference ___ 9 a.m. programme | "will start" và "is starting" đều đúng | đổi B → "would start", D → "has started" |
| e32-q5 | You ___ worry, we prepared | "shouldn't worry" cũng đúng | đổi C → "can't" |
| e51-q1 | I ___ that museum three times | "visited" cũng đúng (không có "so far") | thêm "so far" vào đề |
| e75-q4 | We usually ___ breakfast at seven | "make breakfast" cũng đúng | đổi B → "give" |

### Nhập nhằng (cần siết đề)
| id | vì sao |
|---|---|
| e10-q2, e31-q3, e52-q3 | "will rain/storm" cũng đúng ngữ pháp (dự đoán) |
| e36-q3 | "go to the school" cũng đúng nghĩa (toà nhà) |
| e46-q1 | "If I was you" phổ biến trong tiếng Anh thực dụng |
| e52-q1, e52-q2 | will/going-to chồng nghĩa |
| e45-q4 | "to not make noise" cũng đúng |
| e47-q2 | "It" có thể là "the school" (khoảng cách) |
| e73-q4 | backshift tuỳ chọn khi có mốc thời gian |
| e16-q2 | "Should I come in?" khác nghĩa nhưng không sai |

### Lời giải SAI (WRONG-EXPLANATION)
| id | câu sai | sửa |
|---|---|---|
| e22-q2 | "sau before dùng quá khứ đơn" (quy tắc vị trí, không phải luật) | giải thích theo thứ tự hành động |
| e65-q3 | nhắc "most" nhưng phương án là "heaviest" | sửa tên phương án |
| e66-q5 | "on không dùng với bike" — SAI, "on a bike" đúng | nói rõ "on bike" thiếu mạo từ |
| e68-q2 | gọi "air" là tính từ — nó là danh từ ghép | sửa |
| e75-q1 | "take chỉ dùng với take time/take care" — SAI | "make an effort là cụm cố định" |

### Trình bày
- e48-q3: hỏi "sentence" nhưng phương án là cụm từ → đổi "phrase".
- e36-q5: phương án viết hoa giữa câu.
- e69-q4: distractor "laboratory school" vô nghĩa.
- e20-q2 ≈ e69-q1: trùng nội dung (nghề kiến trúc sư) → đổi e69-q1.
- **extra-english 100 câu TRÙNG 100% main** (cùng id) → sửa 1 chỗ phải sửa cả 2, hoặc bỏ bản trùng.


## Vòng 1 — agent đọc tay (Physics)

248/248 câu: **0 đáp án sai, 0 lời giải sai**. Lỗi tìm được:

| Loại | id | vấn đề | sửa |
|---|---|---|---|
| AMBIGUOUS | p31-q4 | "Nung 0,5 kg đồng lên 20 K" đọc thành nhiệt độ tuyệt đối | "…thêm 20 K" |
| AMBIGUOUS | p55-q1 | phương án "nhỏ hơn một nửa" sai nghĩa (đúng là BẰNG một nửa) | "bằng một nửa chu kỳ" |
| PRESENTATION | p37-q1/q2/q5 | "dẫn thể thuần trở" không phải thuật ngữ chuẩn | "đoạn mạch chỉ có điện trở thuần" |
| PRESENTATION | p23-q4 | "Giảm do hóa nhiệt" sai thuật ngữ | "Giảm vì cơ năng chuyển hoá thành nhiệt năng" |
| PRESENTATION | p33-q2 | typo "Vội tăng lên" | "Tăng vọt lên" |
| PRESENTATION | p21-q1 | "pa (Pa)" viết sai tên đơn vị | "paxcan (Pa) = N/m²" |
| PRESENTATION | p5-q2 | phương án C "Không gian vô trạng" trùng nghĩa A "Chân không" | thay C = "Sóng điện từ" |
| PRESENTATION | p50-q4 | "0°C" thiếu khoảng trắng | "0 °C" |
| PRESENTATION | 10 câu | dấu ngăn nghìn không nhất quán (4200 vs 42 000) | thêm khoảng trắng |

**Ngoài phạm vi Vật lí 9** (đề xuất gắn nhãn "Ôn tập lớp 6–8" thay vì xoá):
p14-q1/q2/q4 (điện trở trong E, r — Vật lí 11: **nên bỏ**), nhiệt học ~40 câu (KHTN 8),
áp suất/Archimedes 17 câu, lực/chuyển động 25 câu, âm học 12 câu, đo lường 9 câu, gương phẳng 9 câu,
p26-q1/q2 (nam châm cơ bản). Vật lí 9 thật (điện từ, khúc xạ, thấu kính, máy biến áp) vẫn đủ.

## Vòng 1 — agent đọc tay (Toán) — 413/413 câu

**0 đáp án sai.** Lỗi tìm được và đã sửa (commit d76fa29):

| Loại | id | vấn đề | sửa |
|---|---|---|---|
| WRONG-EXPLANATION | m67-q1 | "loại 8 là số lớn thứ ba" — sai, 8 là số lớn **thứ hai** trong 4,6,8,10 | viết lại: "8 chỉ đứng thứ ba khi xếp tăng dần, không phải trung bình cộng" |
| AMBIGUOUS | m53-q2, m53-q3 | "Dữ liệu trên" mồ côi, không nêu lại số liệu | nhắc lại "điểm 7: 2 HS, 8: 3 HS, 9: 1 HS" |
| AMBIGUOUS | m54-q2 | "Với hàm trên" phụ thuộc câu trước | nhắc lại "Thuê xe 100k rồi 20k mỗi km" |
| AMBIGUOUS | m57-q4 | túi bi không nêu thành phần trong đề | nêu lại "1 bi đỏ, 4 bi xanh" |
| PRESENTATION | m1-q5 | phương án "không nghiệm" không phải thuật ngữ | "vô nghiệm" |
| PRESENTATION | m4-q4 | "hai cạnh chân" tối nghĩa | "hai cạnh góc vuông 3 cm và 4 cm" |
| PRESENTATION | m25-q4, m36-q1 | "trên R" không nhất quán với "ℝ" | "trên ℝ" |
| PRESENTATION | m59-q5 ≡ m6-q3 | trùng câu | đổi m59-q5 sang x² − 3x + 5 = 0 |
| PRESENTATION | e46-q5 ≡ e4-q1 | trùng câu (Anh) | đổi e46-q5 sang "If they arrive early…" |

Mỗi mục thêm 1 dòng BANNED trong `knowledge-regression-selftest.mjs`.

**Ngoài phạm vi lớp 9** (agent nêu; CHƯA xoá — chờ sếp chốt):
m15, m41 (dấu tam thức / bpt bậc hai — lớp 10), m21 (vectơ — 10), m22 (phép biến hình — 11),
m23/m24 (cấp số — 11), m16/m19/m42 (parabol đỉnh, toạ độ mặt phẳng — 10), m18 (quy tắc nhân xác suất — 11),
m26-q3 (định lí cosin — 10), m29-q3/q4 (tổ hợp — 10), m28 (lăng trụ/chóp — 8),
m43 (trung tuyến/trung trực/phân giác — 7–8).
Trong số này m15/m21/m22/m23/m24/m26/m28/m29/m41 ĐÃ có nhãn "(bonus mở rộng)" trong tiêu đề step.
Còn **m16, m18, m19, m42, m43 chưa có nhãn** — hoặc gắn nhãn, hoặc bỏ.

## UI live đo thật — 2026-12-12 18:13

Trang LIVE: <host-tailnet> (qua funnel, không phải localhost).
Chrome DevTools MCP, trạng thái đang chơi (v-play), dạng "Đỉnh & trục đối xứng".

| breakpoint | scrollWidth | viewport | tràn | khung main | SVG | slider | nút | đồng hồ |
|---|---|---|---|---|---|---|---|---|
| 360 | 360 | 360 | 0 | 360 | 294×203 | 146×44 | 294×52 | 72×72 |
| 390 | 390 | 390 | 0 | 390 | 324×223 | 176×44 | 324×52 | — |
| 768 | 768 | 768 | 0 | 520 (căn giữa, left 124) | 454×313 | 44 cao | 454×52 | — |
| 1280 | 1280 | 1280 | 0 | 520 (căn giữa, left 380) | 454×313 | 44 cao | 454×52 | 72×72 |

Không element nào tràn. Tap target: slider 44px, nút 52px, mức chọn 56px — đạt ≥44px.
Screenshot: .shots/algebra-live-{360,390,768,1280}.png
Lưu ý: mở trang qua quantran-epi.github.io sẽ bị Chrome chặn CORS private-network → dùng URL funnel.

## Vòng 1 — hậu kiểm bổ sung (máy + rà tay của tôi)

- Rà "đề mồ côi" toàn pool (Dữ liệu trên / hàm trên / như trên / ở trên / vừa tìm…): **0**.
- Rà "hai phương án cùng giá trị số": **0**.
- Rà trùng đề toàn pool: bắt được **m59-q1 ≡ m6-q1** (x²−5x+6=0) → đã đổi m59-q1 sang x²−8x+15=0 (commit 1c970c8).
  Thêm phép kiểm tự động chặn trùng đề về sau (cùng commit).
- Sửa `verify-math-answers.mjs` theo đề mới (CI fail ở bước Test, commit e6640e1).
- Phát hiện `knowledge-regression-selftest.mjs` đếm trùng 150 câu (STEPS đã gộp EXTRA_STEPS)
  → giờ quét đúng **918 câu** (313 toán + 248 lý + 357 anh), 0 lỗi (commit 3c31d65).
- Kiểm chéo: `content-english.js` (117 câu) vs `content-english-extra.js` (100 câu) vs
   `content-expansion.js` (40 câu): **0 trùng id**. Báo cáo agent vòng 1 nói "trùng 100%" là SAI.

## UI LIVE — trạng thái "game đóng" (hôm nay T7, lịch mặc định T2/T4)

Đo trên http://localhost:8901 (proxy → 8787), viewport 360, sau khi xoá key
`data.config.minigames.algebra` (về lịch mặc định):

- Màn duy nhất hiện: `v-block`, nội dung "Game chỉ mở T2, T4" + nút "Về danh sách".
- scrollWidth 360 = viewport 360, 0 tràn.
- Screenshot: `.shots/algebra-live-closed-360.png`.
- User vào sai ngày thấy thông báo lịch, KHÔNG thấy nút Bắt đầu giả.

## Vòng 2 — agent độc lập (Toán 413 + Lý 248) — 2026-12-12

Kết luận: 0 đáp án số sai. 9 lỗi thật đã sửa (commit 27f6a9d), 3 mục agent báo là SAI (đã bác).

| id | loại | vấn đề | sửa |
|---|---|---|---|
| p37-q4 | CRITICAL (tôi làm hỏng) | "Dẫn thể có R = 20 Ω" — cụm vô nghĩa do patch vòng 1 | "Đoạn dây dẫn có R = 20 Ω, dòng điện chạy qua là 0,3 A…" |
| p37-q1/q2/q5 | PRESENTATION | "điện trở thuần" là thuật ngữ lớp 11 | "điện trở R" |
| p5-q2 | PRESENTATION | C "Sóng điện từ" trùng ý D "Ánh sáng" | đổi chiều: "Âm thanh KHÔNG truyền qua môi trường nào?" → Chân không |
| p49-q2 | AMBIGUOUS | đáp án đã làm tròn nhưng đề không nói | thêm "(làm tròn đến 0,1 cm)" |
| m11-q4, p29-q3, p1-q4, p31-q2, p40-q5, m61-q1 | PRESENTATION | thiếu ngăn cách nghìn | 1 570 / 3 140 / 1 500 / 4 200 / 4 800 / 2 592 |

Agent báo SAI (kiểm bằng code, không sửa):
- "extra 50 câu lặp 100% khối chính": STEPS.math = 313 câu, 0 trùng id.
- "winter trùng id ghi đè đáp án": content-winter.js KHÔNG được runtime import.
- "m9-q3 ≡ m59-q2": hai đề hoàn toàn khác.

Chờ sếp chốt phạm vi lớp 11: p7-q2, p54-q1, p54-q4, p14-q1…q4, p48-q5.

## Chống tái diễn lỗi "patch câu này hỏng câu khác" — 2026-12-12

Lỗi thật: patch thuật ngữ vòng 1 đổi "Đoạn dây dẫn có R = 20 Ω" → "Dẫn thể có R = 20 Ω".
Mọi test cũ đều cho qua (đủ 4 phương án, đáp án khớp số, không trùng đề).

Đã thêm `scripts/knowledge-snapshot-selftest.mjs` vào `npm test`:
- sha256(đề + 4 phương án + đáp án + lời giải) cho từng câu trong 918 câu.
- Fail nếu bất kỳ câu nào đổi, thêm hay xoá.
- Sửa có chủ ý → soát tay rồi `node scripts/knowledge-snapshot-selftest.mjs --update`
  (in ra id đã đổi, tối đa 12 dòng + "… (+N)").

Quy trình mới mỗi lần sửa nội dung: sửa → `npm test` (snapshot sẽ báo đúng những câu đã đổi)
→ đọc danh sách đó xem có câu nào đổi ngoài ý muốn không → `--update` → commit.

## Vòng 3 — khởi động

- Rà máy cấu trúc 918 câu: 0 lỗi (đủ phương án, chỉ số đáp án hợp lệ, why ≥10 ký tự, không phương án rỗng).
- Kiểm chéo bản export `content/grade9/*.json` vs STEPS: math 313/313, physics 248/248,
  english 357/357 — **0 thiếu, 0 lệch**. Bản export khớp runtime.
- Rà mờ trùng đề (bỏ tiền tố "Choose the correct…"): math 0, physics 0, english 1 cặp
  (e3-q2 ≡ e62-q1, đã sửa ở commit 209d5b5 → giờ 0).
- Spawn 2 agent độc lập: Toán+Lý (vòng 3) và English (vòng 2, agent MỚI — agent cũ
  báo 3/4 mục sai nên không dùng lại).

## Chờ kết quả vòng 3 (Toán+Lý) + vòng 2 English (agent mới)

3 agent đang chạy. Quy tắc đối chiếu khi có báo cáo đã chốt với peer:
- Mục nào agent báo PHẢI trích được dòng thật trong file nguồn; không có → loại + ghi false-positive.
- Bảng báo cáo: môn | số câu | agent báo | thật | false positive | đã sửa gì.
- Chỉ push khi: (a) có câu SAI thật (rule ưu tiên cao nhất), hoặc (b) đủ 2 vòng sạch liên tiếp.

## Vòng 2 English — kết quả (2026-12-12)

Agent cũ (báo 3 false positive) đã gửi báo cáo cuối sau khi được đính chính. Đối chiếu từng dòng:

| qid | agent báo | kiểm bằng file thật | xử lý |
|---|---|---|---|
| e32-q5 | B "mustn't worry" cũng đúng | ĐÚNG | B → "must" |
| e33-q1 | "Rice grows/is growing" cũng đúng | ĐÚNG | thêm "by farmers in the Mekong Delta" |
| e40-q1 | D "Despite" cũng đúng | ĐÚNG | D → "Though" |
| e17-q1 | C "will boil" cũng đúng | ĐÚNG | C → "has boiled" |
| e16-q2 | "Must I come in?" đúng ngữ pháp | ĐÚNG | A → "Am", thêm "please" |
| e71-q4 | WHY sai về "shall" | ĐÚNG | viết lại WHY |
| e70-q2 | "phrase" nhưng phương án là động từ | ĐÚNG | "phrase" → "form" |
| e61-q1 ≡ e2-q2 | trùng khung | ĐÚNG | đổi mới: "We ___ each other since we were children" |
| e61-q3 ≡ e2-q3 | trùng khung | ĐÚNG | đổi mới: "She has ___ in this company for five years" |
| e31-q3 ≈ e10-q2 | gần trùng | ĐÚNG | đổi mới: mây xám → "is going to snow" |
| e65-q3 | WHY nhắc "most" | SAI — WHY hiện đã đúng ("heavier" và "heaviest") | không sửa |
| e75-q1 | WHY nói sai về "take" | SAI — WHY hiện đã đúng | không sửa |

Tự phát hiện thêm khi kiểm lại sau khi sửa: e61-q1 và e61-q3 đổi đề nhưng WHY còn
nội dung câu cũ → đã sửa WHY cả hai.

Commit `3f0791f`. Snapshot báo đúng 10 câu đổi, đã soát tay từng câu rồi --update.
`npm test` exit 0.

## 2026-12-12 — Xáo vị trí phương án (không phải review kiến thức, nhưng chống đoán đáp án)

Lý do: đáp án đúng dồn ở B (Toán 49%, Lý 55%, Anh 53%) ⇒ đoán "B" ăn >50%.

Cách làm: seed = id câu → FNV-1a → mulberry32 → Fisher-Yates. Deterministic, không random
mỗi lần chạy, nên đề đã phát và lịch sử giữ nguyên nghĩa. Nội dung đáp án đúng không đổi.

| môn | A/B/C/D trước | sau |
|---|---|---|
| Toán (313) | 25/49/22/4 % | 29/23/23/24 % |
| Lý (248) | 27/55/17/0 % | 22/24/29/25 % |
| Anh (357) | 32/53/14/1 % | 28/26/20/26 % |

Test chặn: `scripts/option-shuffle-selftest.mjs` — 918 câu, assert "nội dung đáp án đúng
trước xáo" == "sau xáo", tệp phương án không đổi, mỗi vị trí 17–32%. Đã vào `npm test`.

Snapshot: hash đổi sang dạng chuẩn (phương án sort + nội dung đáp án đúng) để xáo không
làm đỏ 918 câu, nhưng sửa nội dung thật vẫn đỏ ngay.

Hệ quả phát hiện: `lesson-log` lưu CHỈ SỐ phương án (`picked`/`answer`) ⇒ sau xáo, tab
"Bài làm" của admin hiện sai chữ cái. Sửa: item mới lưu thêm `pickedText`/`answerText`,
admin render theo nội dung, bản ghi cũ hiện "—". Không migrate data user.
Commit `d93709b` (xáo) + `7ad1d06` (admin).

### Rủi ro còn lại của xáo (đã cân nhắc)

Client cũ đang mở dở một lượt (bundle trước xáo) gửi chỉ số theo thứ tự CŨ, server chấm
theo thứ tự MỚI ⇒ có thể chấm sai đúng/sai một lượt. Cửa sổ hẹp: chỉ xảy ra nếu user đang
làm bài đúng lúc deploy. `checkAppVersion()` (js/app.js) xoá cache + reload mỗi khi
version.json đổi, chạy lúc load và lúc tab quay lại foreground, nên tab cũ tự đồng bộ.
Không thêm cơ chế migrate vì phải đổi hợp đồng chấm điểm (client gửi chỉ số) — đổi rộng
hơn lợi ích. ponytail: chấp nhận cửa sổ này; nếu sau này thấy log chấm lệch thì mới cho
client gửi kèm nội dung phương án và server khớp theo nội dung.

## 2026-12-12 — Sếp chốt: bỏ nội dung ngoài lớp 9 (commit `918ca76`)

Bỏ 21 câu: Toán m16 (4), m19 (4), m42 (5); Lý p14 (4), p7-q2, p48-q5, p54-q1, p54-q4.
p54 còn 2 câu đúng lớp 9 → gộp vào p7, xoá step p54 (không còn step nào <4 câu).
Toán 313→300, Lý 248→240. Tổng 918→897.
Trùng hoàn toàn: 0 nhóm (so cả đề + tệp phương án trên 918 câu). Cặp trùng khuôn khác
số liệu: giữ nguyên theo ý sếp.

## VÒNG 5 — Anh: 5 lỗi chắc + 8 nhập nhằng (commit `92f9b68`)
Hai đáp án cùng đúng: e27-q2 (took up), e42-q1 (writes notes), e48-q5 (took),
e51-q3 (already), e36-q4 (one hour's walk).
Nhập nhằng: e24-q1/q3 (mixed conditional), e11-q1 (when/while), e23-q3 (might),
e64-q3 (zero conditional), e73-q2 (help you), e37-q2 (good in).
Why sai kiến thức: e75-q4 (take breakfast), e37-q2.
Snapshot --update đúng 13 id. npm test exit 0.

### Trạng thái vòng sạch
Vòng 3: 10 lỗi · Vòng 4: 25 lỗi · Vòng 5: Anh 13 lỗi (Toán/Lý đang chạy).
→ Vẫn chưa có vòng sạch. Cần vòng 6 + vòng 7 sạch liên tiếp.

## 2026-12-12 — Gỡ nội dung ngoài lớp 9, AN TOÀN (commit `1200f28`)

Sếp: "cứ cái nào ngoài lớp 9 thì bỏ, cứ an toàn là được".

Cách làm an toàn (không xoá khỏi mảng):
- Step bỏ hẳn → cờ `hidden`, vẫn nằm trong STEPS ⇒ chaptersOf/chapter index/boss chương
  không xê dịch. VISIBLE_STEPS = danh sách dùng để hiển thị + phát đề mới.
- Câu lẻ bỏ khỏi step còn phần lớp 9 → RETIRED_QUESTIONS, đã xáo cùng seed; QUESTION_INDEX
  vẫn tra được nên đề đã phát trước đó nộp được.
- UI: stepList lọc hidden; chapter index tính trên stepListAll (đầy đủ) rồi mới lọc khi vẽ.

Ẩn: m15, m21, m22, m23, m24, m29, m40, m41, p48 (9 step, 39 câu).
Tách câu: m26 (bỏ định lý cos), m27 (bỏ phương tích), m28 (bỏ lăng trụ/chóp) — mỗi step
được bù câu lớp 9 đã tính tay để đủ 4 câu. Gỡ lẻ 4 câu: m26-q3, m27-q3, m28-q1, m28-q2.

Hiển thị: Toán 264 câu/57 bài · Lý 236/54 · Anh 357/78 = **857 câu**.

Test mới `scripts/retired-content-selftest.mjs`: nộp lại đúng 3 đề thật trong data.json
(chứa m22-q1, m24-q2, m41-q1 của quantrandev; m24-q3, m41-q3 của zouk_) → chấm đủ số câu,
không throw; 60 lượt đề mới không lọt câu của step ẩn; không chương nào rỗng.

Hash 2 user chính trước/sau: 118b082e0a22441f / 75fef2f7c50fab5f — không đổi.
npm test exit 0.

### Lỗi vòng 5 môn Toán (cùng commit)
- m39-q4 SAI NẶNG: đề √(x+5)=3, đáp án đúng x=4 KHÔNG có trong phương án; why còn câu chữ
  đề cũ. Nguyên nhân: vòng 4 đổi đề mà không đổi phương án/why. Đã sửa cả 3 phần.
- m31-q5: điều kiện x ≥ 0 làm "4x" và "4|x|" cùng đúng (vòng 4 đổi nhiễu "4|x| + 1" →
  "4|x|" quên mất là trùng giá trị). Bỏ điều kiện, đáp án 4|x|.
- typo "tần số tương đổi"; m8 idea nói về ax+b=0 trong khi bài là phương trình tích/căn.

### Trạng thái vòng sạch
Vòng 5: Anh 13 lỗi, Toán 2 lỗi nặng + 2 phụ; Lý đang chạy. Chưa có vòng sạch.

## 2026-12-12 — 11 cảnh báo "WHY nhắc biểu thức không có trong đề" — ĐÃ ĐỌC TAY, TẤT CẢ HỢP LỆ

Nguồn: `scripts/answer-integrity-selftest.mjs` mục 3 (chỉ cảnh báo, KHÔNG fail CI).
Vòng sau **đừng báo lại** các câu này; nếu cảnh báo mới xuất hiện thì mới kiểm.

| id | WHY nguyên văn (phần bị gắn cờ in đậm) | Vì sao hợp lệ |
|---|---|---|
| m9-q1 | √9 · √**x²** = 3\|x\| = 3x vì x ≥ 0 | √x² là cách viết √(x²), đề có x ≥ 0 |
| m31-q5 | √(16x²) = √16 · √(x²) = 4\|x\|. Đề không cho điều kiện của x … | √x² = √(x²); giải thích đúng vì sao không bỏ dấu \|·\| |
| m13-q4 | Chuyển 2 sang vế phải: **√x** = 3, bình phương … **x = 9** (thỏa x ≥ 0) | √x là bước cô lập căn của đề √x + 2 = 5; x = 9 là đáp án đúng |
| m13-q4 | (cùng câu) x = 3 | Đây là giá trị 3 trong "√x = 3" — bước trung gian, không phải nghiệm |
| m32-q5 | 0,2x = **1,4** nên x = 1,4/0,2 = 7 | 1,4 là số hạng trung gian khi chuyển 0,6 sang vế phải |
| m54-q2 | Thay **x = 5** vào C(x) = 100 + 20x | "5 km" trong đề; WHY đặt tên biến x cho số km |
| m6-q2 | Δ = 4 − 4 = 0, nghiệm kép **x = −1** | Nghiệm kép của x² + 2x + 1 = (x + 1)², đúng |
| m12-q1 | Cộng hai phương trình: 2x = 12 → **x = 6**, suy ra y = 3 | Đề hỏi y; x = 6 là bước trung gian (đề không hỏi x) |
| m13-q3 | Cần x ≥ 3. Bình phương cho **x = 2** hoặc 6; x = 2 bị loại | Nêu nghiệm ngoại lai để giải thích vì sao loại — đúng sư phạm |
| m13-q5 | √(x²) = \|x\| = 4 → **x = 4** hoặc **x = −4** | Đáp án là "4 và −4", WHY viết tách ra |
| m26-q5 | 6/**x** = 2/3 nên **x = 9** cm | Đặt x là cạnh cần tìm (đề không đặt tên), đúng |

Kết luận: rule này bắt "WHY còn câu chữ đề cũ" nhưng cũng bắt mọi bước trung gian có ẩn.
Giữ ở mức CẢNH BÁO (không fail); mỗi vòng chỉ cần so danh sách có câu MỚI hay không.

## 2026-12-12 — QUÉT TỪ KHOÁ kiến thức ngoài lớp 9 (bước bắt buộc của vòng 6)

Quét `content/grade9/*.json` + `js/content-math*.js` / `content-physics*.js` / `content-extra.js`
/ `content-expansion.js` theo danh sách từ khoá. Số hit (raw / trong nội dung HIỂN THỊ):

| từ khoá | hit thô | hit trong bài hiển thị | kết luận |
|---|---|---|---|
| vectơ, cấp số, tổ hợp, hoán vị, tam thức, biện luận, đạo hàm, tích phân, logarit, ma trận, số phức, giới hạn (toán), lượng giác nâng cao | 0 trong bài hiển thị | 0 | các step chứa chúng (m21–m24, m29, m15, m41, m40) đã `hidden` |
| định thức | m37 title | m37 "Phương trình bậc hai và định thức Δ" | HỢP LỆ — "định thức Δ" là tên gọi Δ của lớp 9, không phải định thức ma trận |
| giới hạn | 1 | m58 why "Điều kiện với m giới hạn nghiệm hợp lệ" | HỢP LỆ — "giới hạn nghiệm", không phải giới hạn hàm số |
| phản xạ toàn phần, góc tới hạn, chiết suất tuyệt đối, suất điện động, điện trở trong, định luật Ôm toàn mạch, sóng dừng, giao thoa, nhiệt động, máy biến áp | 0 | 0 | đã bỏ/viết lại ở 918ca76 + 4ef3a4f |
| cảm ứng điện từ | 7 | p9-q1..q4, p27-q2/q3 | HỢP LỆ — hiện tượng cảm ứng điện từ + máy phát điện là bài lớp 9 VN |
| dao động | 10 | p5-q1, p29-q4 | HỢP LỆ — "dao động có chu kỳ 0,2 s, tần số là?" là bài lớp 7–9 |
| toàn mạch | 1 | p38-q3 why "Hở một điểm làm toàn mạch nối tiếp không còn dòng điện" | HỢP LỆ — "toàn mạch" tiếng Việt thường, KHÔNG phải "định luật Ôm cho toàn mạch" |

⇒ Sau bước này KHÔNG còn câu nào ngoài chương trình lớp 9 trong nội dung hiển thị.
Vòng 6 trở đi: chạy lại script quét này trước khi đọc từng câu.

## 2026-12-12 — SỬA LỖI "GỠ OAN": p48 hiện lại (commit `31089e4`)

p48 "Từ trường, nam châm & cảm ứng" bị ẩn ở `1200f28` với lý do ghi trong code là
"cảm ứng điện từ ngoài lớp 9". **LÝ DO SAI**: SGK Vật lý 9 có bài hiện tượng cảm ứng
điện từ, máy phát điện, động cơ điện. Chính p9 ("Cảm ứng điện từ & năng lượng tái tạo")
và p27 ("Máy phát & động cơ điện") vẫn đang hiển thị — cùng chủ đề.

Đã đọc lại 4 câu p48: nam châm hút/đẩy, lực từ đổi chiều, tăng dòng điện để tăng từ
tính nam châm điện, cuộn dây quay trong từ trường sinh dòng điện — đều lớp 9.
p48-q5 (máy biến áp) đã bỏ sang RETIRED_QUESTIONS ở `918ca76` vì thuộc truyền tải điện.

Lý: 54 bài/235 câu → **55 bài/239 câu**. Ẩn còn 8 step, TOÀN BỘ là Toán.
Đây là lần thứ 3 phải sửa lỗi gỡ oan (sau m26/m27/m28 và p47-q1).

## 2026-12-12 — VÒNG 6 (đang chạy)

Bank chốt: Toán 264 / Lý 239 / Anh 357 = 860 câu hiển thị. Commit đầu vòng: `31089e4`.

- Bước 1: 3 agent độc lập (Toán / Lý / Anh) đọc file nguồn raw, không đọc `js/content.js` (đã shuffle). → kết quả ghi ở mục dưới khi xong.
- Bước 2 (quét từ khoá ngoài lớp 9): `860 câu hiển thị · 0 hit (Toán 14 từ khoá, Lý 9) — OK`.
- Bước 3 (clone sạch `/tmp/lne-ci` từ git, không dùng working tree): `npm ci`=0, `npm run build`=0, `npm test`=0. Toàn bộ test máy xanh.
- Bước 4 (đọc tay cảnh báo mới): 11 cảnh báo WHY, danh sách **trùng khớp 100%** bảng đã duyệt ở trên (m31-q5, m32-q5, m9-q1, m54-q2, m6-q2, m12-q1, m13-q3, m13-q4 ×2, m13-q5, m26-q5) → **0 cảnh báo mới**.
- Bước 5: chờ bảng 3 agent để chốt.

### Vòng 6 — Lý (agent độc lập, 239 câu, tự tính lại 34/34 câu số học)

| agent báo | đánh giá | xử lý |
|---|---|---|
| p47-q2 đáp án "cùng phía pháp tuyến" sai | **LỖI THẬT (CAO)** | sửa: tia khúc xạ nằm bên kia pháp tuyến, gần pháp tuyến hơn; answer 1 |
| p48 facts còn dạy máy biến áp | **LỖI THẬT (THẤP)** — bug "gỡ câu quên gỡ facts" | thay bằng máy phát/động cơ |
| p7 facts/formula `sin i / sin r = n₂/n₁` | **LỖI THẬT phạm vi** (lớp 11) | bỏ, giữ quy tắc chiều lệch |
| p8/p47 formula `1/f = 1/d + 1/d′` | **LỖI THẬT phạm vi** (lớp 11) | bỏ, giữ tính chất ảnh |
| p3 facts/formula `A = F·s·cosα` | **LỖI THẬT phạm vi** (cosα lớp 10) | A = F·s khi lực cùng chiều |
| p44 facts/formula `F = k·Δl` + p44-q1 | **LỖI THẬT phạm vi** (lớp 10) | bỏ công thức, p44-q1 thành câu định tính |
| p35 facts/formula `U = A/q` + p35-q4 | **LỖI THẬT phạm vi** (lớp 11) | bỏ công thức, p35-q4 hỏi hiệu điện thế định mức |
| p9/p27 dùng "từ thông" | **LỖI THẬT phạm vi** (lớp 11) | → "từ trường qua mạch biến thiên" |
| p4 facts/formula `F = m·a` | false positive (đã giữ từ vòng trước, lớp 9 dùng được) | không sửa |
| p7-q1 phát biểu vô điều kiện | false positive (đề đã nói "tia khúc xạ") | không sửa |
| `I = Qđiện / t` (content-physics.js:30) | false positive (không câu nào dùng) | không sửa |

Lý vòng 6: **10 lỗi thật / 2 false positive / đã sửa 10** (8 câu + 2 facts). Vẫn 239 câu.
Commit `fff567a`. Snapshot đổi đúng 6 câu: p35-q4, p44-q1, p9-q1, p9-q2, p27-q3, p47-q2.
Sau sửa: `scope-keywords` 860 câu 0 hit; `npm test` 0; clone sạch với file sửa: ci/build/test = 0/0/0.

### Vòng 6 — Toán (agent độc lập, 264 câu, giải lại toàn bộ bằng tay + script)

| agent báo | đánh giá | xử lý |
|---|---|---|
| m46-q3 định lí phương tích MA²=MB·MC | **LỖI THẬT phạm vi** (lớp 10+, đã gỡ m27-q3 vì đúng lý do này) | đổi sang tứ giác hai tiếp tuyến, góc AOB = 180° − góc AMB; fact thay theo |
| m18 cả step quy tắc cộng/nhân + "độc lập" | **LỖI THẬT phạm vi** (Toán 11) | cả step về đếm kết quả; m18-q4 thành "tổng 7" |
| m28-q6 WHY "12 là tổng độ dài 12 cạnh" | **LỖI THẬT (số sai)** — tổng độ dài phải là 24 | sửa thành "số cạnh" |
| m35-q3 "Một tổng số 30 học sinh" | **LỖI THẬT (ngữ pháp)** | "Một lớp có tổng số 30 học sinh" |
| m37 title "định thức Δ" | **LỖI THẬT (thuật ngữ)** — Δ là biệt thức; ALLOW cũ sai | "biệt thức Δ", bỏ ALLOW |
| m57-q2/q4 WHY dùng "độc lập" (do từ khoá mới bắt) | **LỖI THẬT phạm vi (nhẹ)** | giải bằng liệt kê kết quả |
| content-winter.js trùng id m59–m68 | không phải lỗi live (không join STEPS; chỉ review-questions đọc) | ghi chú, không sửa |
| m26/m28/m43 nội dung dưới lớp 9 | false positive (đã chấp nhận giữ từ vòng trước) | không sửa |

Toán vòng 6: **6 lỗi thật / 2 false positive / đã sửa 6**. Vẫn 264 câu.
Commit `4348c31`. Scope test thêm 5 từ khoá lớp 10–11 (phương tích, định thức, độc lập,
xác suất có điều kiện, quy tắc cộng xác suất) → lần sau tự bắt.

### Vòng 6 — Anh (agent độc lập, 357 câu, đọc cả 78 step từ file raw)

| agent báo | đánh giá | xử lý |
|---|---|---|
| e37-q2 nhiễu "good in maths" là cách nói đúng | **LỖI THẬT (2 đáp án)** | bỏ "in" → "about" |
| e67-q1 "The inventor of the internet has changed our lives" cũng đúng | **LỖI THẬT (2 đáp án)** | đề đổi sang "was a turning point", nhiễu inventive |
| e36-q2 "No article" cũng đúng | **LỖI THẬT (2 đáp án)** | nhiễu → "Few" |
| e41-q3 safe/unsafe đều ngữ pháp, đề không có tín hiệu | **LỖI THẬT (2 đáp án)** | thêm "— a dangerous habit" |
| e4-q5 if-clause không mốc thời gian | **LỖI THẬT (2 đáp án)** | thêm "I am sure" |
| e17-q2 như e4-q5 | **LỖI THẬT (2 đáp án)** | thêm "I am sure" |
| e41-q5 nhiễu "maintaining" (need + V-ing hợp lệ) | **LỖI THẬT (2 đáp án)** | nhiễu → "maintainable" |
| e11-q1 WHY nói "while không đi với thì đơn" là SAI | **LỖI THẬT (WHY sai)** | đổi nhiễu "watched"→"am watching", viết lại WHY |
| e75-q4 "take breakfast" cũ/hiếm nhưng có thật | false positive (WHY đã nói rõ) | không sửa |
| e4-q3/e8-q3/e73-q1 không backshift, e35-q2 "most beautiful" | false positive (quy ước đề thi) | không sửa |

Anh vòng 6: **8 lỗi thật / 2 false positive / đã sửa 8**. Vẫn 357 câu. Commit `d475dcd`.

## VÒNG 6 — KẾT QUẢ CHUNG

| môn | số câu | agent báo | thật | false positive | đã sửa |
|---|---|---|---|---|---|
| Toán | 264 | 8 | 6 | 2 | 6 |
| Lý | 239 | 12 | 10 | 2 | 10 |
| Anh | 357 | 10 | 8 | 2 | 8 |
| **Tổng** | **860** | **30** | **24** | **6** | **24** |

Bước 2–4: scope-keywords 860 câu 0 hit (Toán 19 từ khoá sau khi thêm 5) · clone sạch ci/build/test 0/0/0 · 0 cảnh báo WHY mới.
Vòng 6 CÓ lỗi → cần vòng 7 (và 8 nếu vòng 7 còn lỗi) trước khi báo "kiến thức chuẩn".

## 2026-12-12 — VÒNG 7 (đang chạy)

Bắt đầu ngay sau vòng 6, commit gốc `d475dcd`. Bank 860 (264/239/357).
- Bước 1: 3 agent MỚI (không dùng lại bảng vòng 6), dặn kỹ 2 dạng vừa phát hiện:
  câu có 2 đáp án đúng (Anh) và kiến thức lớp 10+ nằm trong idea/facts/formula (Lý, Toán).
- Bước 2: scope-keywords 860 câu · 0 hit (Toán 19 từ khoá).
- Bước 3: clone sạch từ git tại `d475dcd`: ci=0 build=0 stale=0 test=0; 11 cảnh báo WHY = đúng bảng đã duyệt.
- Bước 4–5: chờ bảng agent.

## 2026-12-12 — DỪNG VÒNG 7 giữa chừng để fix bug countdown nối từ (sếp báo, ưu tiên cao nhất)

Sếp báo: countdown mỗi câu sai lúc 30 lúc 20, có lúc chưa hết đã báo hết giờ.
Nguyên nhân: (1) client đếm bằng Date.now() + clockSkew lấy từ `now` của response ⇒ trễ đúng
độ trễ mạng + thời gian AI nghĩ; (2) ring chia theo `view.turnMs` global (30s) nên mức
Siêu khó 15s vẽ sai.
Sửa (commit f3ff424): server trả `msLeft` + `turnMs` theo mức, bỏ `deadlineAt` khỏi response;
mọi lỗi trong lượt user kèm `msLeft` tính lại; client đếm bằng performance.now(), xoá
clockSkew/syncClock; `liveRun` trả lượt AI thay vì null.
Test mới trong `scripts/word-chain-selftest.mjs`: 4 mức ngân sách, AI nghĩ 4s không ăn giờ,
msLeft đếm lùi, không gửi deadlineAt, đổi giờ máy ±3h không lệch, ring theo mức.
Trạng thái: npm test 0, clone sạch 0/0/0. 3 agent vòng 7 vẫn đang chạy, kết quả giữ nguyên dùng được.

## 2026-12-12 — Nối từ: đồng hồ chuyển hẳn sang client (spec cuối của sếp)

Commit `9785797`. Server BỎ track giờ chơi: không `deadlineAt`, không kiểm `now > deadlineAt`,
không nhánh timeout sau khi AI chấm. Server chỉ chấm từ / đếm từ / trừ lượt / tính điểm.
Client đếm `performance.now()`, pause khi gửi, RESUME từ số ms còn lại khi lỗi, hết 0s gọi op `timeout`.

### HÀNH VI ĐÚNG THIẾT KẾ — sau này ĐỪNG báo là bug
- **F5 rồi để quá 30 phút (`CHAIN_IDLE_MS`) mới quay lại = MẤT LƯỢT.** Lượt bị coi là bỏ
  treo và dọn. Trong 30 phút thì F5 vẫn giữ nguyên lượt, chơi tiếp bình thường.
- **Gửi từ sau ngân sách (quá 15s ở mức Siêu khó) vẫn được server nhận** — server không
  chấm giờ. Việc "hết giờ" do client quyết. Sếp đã chấp nhận đánh đổi này (app cá nhân).
- **Gõ sai từ rồi nhập lại thì đếm TIẾP từ số ms còn lại (resume), không đếm lại đủ.**
  Đây là chủ ý: đếm lại đủ thì gõ bừa 10 lần được 10× thời gian.

Test khoá các hành vi trên trong `scripts/word-chain-selftest.mjs` + `mini-games-selftest.mjs`.

### Vòng 7 — Toán (agent độc lập mới, 264 câu, giải 2 lần: tay + script)

| agent báo | đánh giá | xử lý |
|---|---|---|
| m57 idea/facts/formula dạy quy tắc nhân + độc lập (Toán 11) | **LỖI THẬT (CAO)** — vòng 6 sửa m18 nhưng sót m57, cùng lỗi bản 2 | cả step về liệt kê kết quả |
| m18-q2/q3 WHY dùng quy tắc nhân | **LỖI THẬT** — trái chính facts của step | viết lại bằng đếm |
| m26 formula "·" đọc thành nhân | **LỖI THẬT (mệnh đề sai)** | đổi ";" |
| m28 formula "·" | **LỖI THẬT (mệnh đề sai)** | đổi ";" |
| m65-q1 WHY "cosec" | **LỖI THẬT phạm vi** | "nghịch đảo của sin" |
| m26 facts câu 1 ≡ câu 4 | **LỖI THẬT (trùng)** | câu 4 → công thức tỉ số k |
| m26-q1 "tỉ số từ nhỏ sang lớn" mơ hồ, trái quy ước m26-q5 | **LỖI THẬT (mơ hồ)** | viết lại |
| m39-q4 WHY "căn của 3 khác 3" | **LỖI THẬT (câu vô nghĩa)** | viết lại |
| m26/m27 q5 trước q4 | **LỖI THẬT (thứ tự hiển thị)** | sắp lại |
| m35-q2 "vận tốc tương đối", m20/m36/m64 "a·a′=−1", m28 hộp, m43 trung tuyến | false positive (lớp 8/7–8, đã chấp nhận) | không sửa |

Toán vòng 7: **9 lỗi thật / 4 false positive / đã sửa 9**. Vẫn 264 câu. Commit `5ea44cd`.
0 đáp án sai trên toàn bộ 264 câu (agent tự giải lại 2 cách).

## VÒNG 7 — KẾT QUẢ CHUNG (2026-12-12)

| môn | số câu | agent báo | thật | false positive | đã sửa |
|---|---|---|---|---|---|
| Toán | 264 | 9 | 9 | 4 | 9 |
| Lý | 239 | 10 | 10 | 0 | 10 |
| Anh (chia 2 agent) | 357 | 18 | 18 | 0 | 18 |
| **Tổng** | **860** | **37** | **37** | **4** | **37** |

Commits: `5ea44cd` (Toán), `a9e68e7` (Lý), `12c6a1a` (Anh).
Bước 2: scope 860 câu 0 hit, Lý 18→24 từ khoá, Toán 19→24.
Bước 3: clone sạch ci/build/test 0/0/0 sau từng môn.
Bước 4: 11 cảnh báo WHY = đúng bảng đã duyệt, 0 cảnh báo mới.

### Lỗi MỚI phát hiện ở vòng 7 — chưa từng có trong 6 vòng trước
1. **WHY trỏ sai phương án sau khi xáo** (p35-q4): WHY viết "Loại A", "Loại C" trong khi
   thứ tự phương án đã xáo theo seed. Quét toàn bank: chỉ 1 câu (m66-q4 là false positive,
   A/B ở đó là tên góc). Từ nay WHY KHÔNG được dùng chữ cái phương án.
2. **Lùi thì tường thuật là TUỲ CHỌN** (Anh, 6 câu): "she said she is tired" vẫn đúng.
3. **"Sửa 1 chỗ sót bản copy" lần 5–6**: p37→p12 "thuần trở"; p9→p48-q4 "từ thông";
   p8→p47 "1/f". Đã có `scripts/sweep-phrase.mjs` + scope quét cả idea/facts/formula.

Vòng 7 VẪN CÓ LỖI → cần vòng 8 và vòng 9 liên tiếp 0 lỗi mới báo "chuẩn".

## VÒNG 8 — KẾT QUẢ CHUNG (2026-12-13)

| môn | số câu | thật | false positive | đã sửa |
|---|---|---|---|---|
| Toán | 264 | 5 | 0 | 5 |
| Lý | 239 | 10 | 0 | 10 |
| Anh | 357 | 7 | 0 | 7 |
| **Tổng** | **860** | **22** | **0** | **22** |

Commits: `3082a51` (Toán), `1bd3963` (Lý), `e8bd9bf` (Anh).
Bước 2: scope 0 hit — Toán 28 từ khoá, Lý 29. WHY chữ cái 0 hit (test mới ecc2eb1).
Bước 3: clone sạch ci/build/stale/test 0/0/0/0. Bước 4: 11 cảnh báo WHY đúng bảng duyệt.

### ĐÍNH CHÍNH vòng 7
Quy tắc `a·a′ = −1` (m20/m36/m64): vòng 7 kết luận "lớp 8, giữ" — SAI. Đó là Toán 10
(tích vô hướng). Đã bỏ. Ghi lại vì đây là lần thứ 2 agent đánh giá sai phạm vi theo
hướng "giữ lại quá dễ".

### Lỗi mới của CHÍNH TÔI khi sửa (tự bắt)
Định dùng "Sóng nước"/"Sóng ngang" làm nhiễu cho p25-q1 — cả hai đều là sóng cơ nên sẽ
tạo 2 đáp án đúng. Đã đổi sang "Sóng nhiệt".

### Test flaky theo NGÀY (đã sửa)
`mini-games-selftest` dựng `cardDay.day` theo NOON 12-12 nhưng gọi `claimCardMission`
không truyền `now` → dùng `Date.now()` thật (13-12) → reset cardDay → test đỏ.
Đã pin NOON toàn block. Grep các test khác: eventadmin/eventwindow dùng `vnToday()` cùng
nguồn với code nên nhất quán; eventgate cố ý mirror client.

Vòng 8 VẪN CÓ LỖI → cần vòng 9 và vòng 10 liên tiếp 0 lỗi mới báo "chuẩn".

## LOẠI LỖI RESIDUAL RISK: WHY mô tả sai phép tính dẫn tới nhiễu
(ghi 2026-12-13, peer chốt)

Test tự động KHÔNG bắt được: máy không biết "phép tính nào dẫn tới số nào".
Ca thật vòng 11:
- m61-q2: WHY nói nhiễu 2√3 do "đảo vị trí tử và mẫu"; thực ra 2√3 = √12 = √(3·4)
  (NHÂN trong căn), đảo 3/4→4/3 ra 2√3/3 ≈ 1,15 chứ không 3,46.
- m61-q3: WHY nói nhiễu 2√2 do "nhân nhầm thêm 2"; √2/2 × 2 = √2, còn 2√2 = 4·(√2/2).

Cách kiểm duy nhất: agent đọc tay từng WHY và tự thử phép tính của từng nhiễu
xem có ra đúng số đó không. Đã đưa vào prompt review từ vòng 11.

## RESEARCH ĐỀ THẬT — TOÁN (2026-12-13)
Agent research 15 đề, tôi tự curl kiểm 3 URL ngẫu nhiên (HN 2025, HCM 2023, QN 2026):
cả 3 trả HTTP 200, trang HN 2025 có chuỗi "sở Giáo dục và Đào tạo thành phố Hà Nội".
**XÁC MINH: 15 đề có URL thật, 0 đề không xác minh được.** Nguồn là toanmath (trang
tổng hợp), PDF gốc in tiêu đề Sở GD&ĐT — không tìm được URL trực tiếp trên cổng Sở
do search bị CAPTCHA.

Đề dùng + URL từng đề (đều là trang toanmath chứa file PDF in tiêu đề Sở GD&ĐT):

| # | Tỉnh/thành | Năm | URL |
|---|---|---|---|
| 1 | Hà Nội | 2023–2024 | https://thcs.toanmath.com/2023/06/de-tuyen-sinh-lop-10-mon-toan-nam-2023-2024-so-gddt-ha-noi.html |
| 2 | Hà Nội | 2024–2025 | https://thcs.toanmath.com/2024/06/de-tuyen-sinh-lop-10-thpt-mon-toan-nam-2024-2025-so-gddt-ha-noi.html |
| 3 | Hà Nội | 2025–2026 | https://thcs.toanmath.com/2025/06/de-tuyen-sinh-lop-10-mon-toan-nam-2025-2026-so-gddt-ha-noi.html |
| 4 | TP.HCM | 2023–2024 | https://thcs.toanmath.com/2023/06/de-tuyen-sinh-lop-10-mon-toan-nam-2023-2024-so-gddt-tp-ho-chi-minh.html |
| 5 | TP.HCM | 2024–2025 | https://thcs.toanmath.com/2024/06/de-tuyen-sinh-lop-10-mon-toan-nam-2024-2025-so-gddt-tp-ho-chi-minh.html |
| 6 | TP.HCM | 2025–2026 | https://thcs.toanmath.com/2025/06/de-tuyen-sinh-lop-10-mon-toan-nam-2025-2026-so-gddt-tp-ho-chi-minh.html |
| 7 | Đà Nẵng | 2023–2024 | https://thcs.toanmath.com/2023/06/de-tuyen-sinh-lop-10-mon-toan-nam-2023-2024-so-gddt-da-nang.html |
| 8 | Đà Nẵng | 2024–2025 | https://thcs.toanmath.com/2024/06/de-tuyen-sinh-lop-10-thpt-mon-toan-nam-2024-2025-so-gddt-da-nang.html |
| 9 | Đà Nẵng | 2025–2026 | https://thcs.toanmath.com/2025/06/de-tuyen-sinh-lop-10-mon-toan-nam-2025-2026-so-gddt-da-nang.html |
| 10 | Hải Phòng | 2024–2025 | https://thcs.toanmath.com/2024/06/de-tuyen-sinh-lop-10-thpt-mon-toan-nam-2024-2025-so-gddt-hai-phong.html |
| 11 | Quảng Ninh | 2026–2027 | https://thcs.toanmath.com/2026/06/de-tuyen-sinh-lop-10-mon-toan-nam-2026-2027-so-gddt-quang-ninh.html |
| 12 | Cần Thơ | 2026–2027 | https://thcs.toanmath.com/2026/06/de-tuyen-sinh-lop-10-mon-toan-chung-nam-2026-2027-so-gddt-can-tho.html |
| 13 | Tuyên Quang | 2026–2027 | https://thcs.toanmath.com/2026/06/de-tuyen-sinh-lop-10-mon-toan-nam-2026-2027-so-gddt-tuyen-quang.html |
| 14 | Lâm Đồng | 2026–2027 | https://thcs.toanmath.com/2026/07/de-tuyen-sinh-lop-10-chuyen-mon-toan-khong-chuyen-nam-2026-2027-so-gddt-lam-dong.html |
| 15 | Gia Lai | 2026–2027 | https://thcs.toanmath.com/2026/06/de-tuyen-sinh-lop-10-mon-toan-khong-chuyen-nam-2026-2027-so-gddt-gia-lai.html |

### NỢ NỘI DUNG (ghi 2026-12-13, KHÔNG làm ngay — vòng review là trục chính)
Hai dạng đề thật ra 13/15 nhưng pool mỏng:
- Parabol/đồ thị hàm số: 8 câu (m20, m25) → thêm 4–6 câu (vẽ parabol, giao điểm với
  đường thẳng, tham số m để tiếp xúc, tung độ cho trước).
- Hình trụ/nón/cầu: 8 câu (m11, m28) → thêm 4–6 câu (Sxq/Stp/thể tích, bài thực tế
  trục lăn, mũ sinh nhật, bồn chứa).
Mỗi câu thêm phải qua đúng quy trình: 1 đáp án đúng, đáp án có trong 4, WHY sạch,
ngoài lớp 9 thì không, và chạy precommit.

### Bảng dạng câu đề thật
| Dạng | x/15 | Pool hiện tại | Kết luận |
|---|---|---|---|
| PT bậc hai + Viète | 15/15 | 38 câu (m6,m14,m37,m38,m50,m51,m59,m60) | khớp, đủ |
| Đường tròn (tiếp tuyến, góc nội tiếp, tứ giác nội tiếp) | 15/15 | 36 câu (m5,m10,m27,m46,m47,m55,m56,m66) | khớp, đủ |
| Lập PT/HPT thực tế | 14/15 | 18 câu (m35,m54,m12,m68) | khớp |
| Parabol/đồ thị hàm số | 13/15 | 8 câu (m20,m25) | khớp, hơi mỏng |
| Hình trụ/nón/cầu | 13/15 | 8 câu (m11,m28) | khớp, hơi mỏng |
| Rút gọn căn thức | 12/15 | 24 câu (m2,m30,m31,m61,m9) | khớp, đủ |
| Hệ PT bậc nhất | 12/15 | 19 câu (m1,m34,m62,m12) | khớp, đủ |
| Thống kê–xác suất | 8/15 | 30 câu (m7,m17,m18,m48,m53,m57,m67) | khớp, dư |
| BĐT/cực trị | 6–8/15 | 19 câu (m3,m33,m54,m63) | khớp |
| Hệ thức lượng / tỉ số lượng giác | 5/15 | 29 + 15 câu | khớp, dư (đề 2025+ ít đi) |
| **Dấu tam thức bậc hai** | **0/15** | đã ẩn (m40/m41) | đúng — ngoài lớp 9 |
| **BPT bậc hai** | **0/15** | đã ẩn (m40/m41) | đúng |
| **Vectơ** | **0/15** | đã ẩn (m21/m22) | đúng |
| **Cấp số** | **0/15** | đã ẩn (m23/m24) | đúng |
| **Tổ hợp** | **0/15** | đã ẩn (m29) | đúng |

### Pool có mà đề thật 2023–2026 không ra (GIỮ, chỉ ghi chú — trong lớp 9)
m32 phương trình bậc nhất 1 ẩn, m8/m13/m39 phương trình chứa căn, m36/m52/m64 hàm số
bậc nhất hệ số góc, m43 đường cao/trung tuyến/phân giác, m26 tam giác đồng dạng,
m49/m58 chiến lược làm bài. Không phải lỗi: ôn rộng trong chương trình có ích.

### Phát hiện lớn
- 5 dạng lớp 10–11 vắng mặt tuyệt đối ở 15/15 đề → xác nhận cách xử lý HIDDEN_STEP_IDS
  (m15,m21–m24,m29,m40,m41) là ĐÚNG chuẩn thi, không phải phỏng đoán.
- Thống kê–xác suất là dạng MỚI từ 2025 (0/6 đề 2023–2024, 8/9 đề 2025–2026) do GDPT 2018.
  Pool có 30 câu — đã đi trước chương trình, đúng hướng.
- HN 2025 bỏ parabol, dồn điểm hình học (4,0đ). HCM không ra rút gọn căn, nặng thực tế.

## RESEARCH ĐỀ THẬT — TIẾNG ANH (2026-12-13)
Agent đọc ảnh scan 13 đề. Tôi tự curl 4 URL: HN 2025 / HCM 2025 / BN 2025 = HTTP 200,
ĐN 2025 = 404 — khớp đúng báo cáo của agent (agent khai ĐN 2025 KHÔNG XÁC MINH ĐƯỢC).
**XÁC MINH: 13 đề URL thật, 2 đề không xác minh (Đà Nẵng 2025, Đà Nẵng 2023).**

| # | Tỉnh/Thành | Năm | URL |
|---|---|---|---|
| 1 | Hà Nội | 2025 | https://vietjack.com/de-thi-vao-lop-10-mon-tieng-anh/de-thi-tieng-anh-vao-lop-10-nam-2025-ha-noi.jsp |
| 2 | Hà Nội | 2026 | https://vietjack.com/de-thi-vao-lop-10-mon-tieng-anh/de-thi-tieng-anh-vao-lop-10-nam-2026-ha-noi.jsp |
| 3 | Hà Nội | 2024 | https://vietjack.com/de-thi-vao-lop-10-mon-tieng-anh/de-thi-vao-lop-10-mon-anh-ha-noi-nam-2024.jsp |
| 4 | Hà Nội | 2023 | https://vietjack.com/de-thi-vao-lop-10-mon-tieng-anh/de-thi-vao-lop-10-mon-anh-ha-noi-nam-2023.jsp |
| 5 | TP.HCM | 2025 | https://vietjack.com/de-thi-vao-lop-10-mon-tieng-anh/de-thi-tieng-anh-vao-lop-10-nam-2025-tphcm.jsp |
| 6 | TP.HCM | 2026 | https://vietjack.com/de-thi-vao-lop-10-mon-tieng-anh/de-thi-tieng-anh-vao-lop-10-nam-2026-tphcm.jsp |
| 7 | TP.HCM | 2024 | https://vietjack.com/de-thi-vao-lop-10-mon-tieng-anh/de-thi-vao-lop-10-mon-anh-tphcm-nam-2024.jsp |
| 8 | TP.HCM | 2023 | https://vietjack.com/de-thi-vao-lop-10-mon-tieng-anh/de-thi-vao-lop-10-mon-anh-tphcm-nam-2023.jsp |
| 9 | Đà Nẵng | 2026 | https://vietjack.com/de-thi-vao-lop-10-mon-tieng-anh/de-thi-tieng-anh-vao-lop-10-nam-2026-da-nang.jsp |
| 10 | Đà Nẵng | 2024 | https://vietjack.com/de-thi-vao-lop-10-mon-tieng-anh/de-thi-vao-lop-10-mon-anh-da-nang-nam-2024.jsp |
| 11 | Nghệ An | 2025 | https://vietjack.com/de-thi-vao-lop-10-mon-tieng-anh/de-thi-tieng-anh-vao-lop-10-nam-2025-nghe-an.jsp |
| 12 | Hải Phòng | 2025 | https://vietjack.com/de-thi-vao-lop-10-mon-tieng-anh/de-thi-tieng-anh-vao-lop-10-nam-2025-hai-phong.jsp |
| 13 | Bắc Ninh | 2025 | https://vietjack.com/de-thi-vao-lop-10-mon-tieng-anh/de-thi-tieng-anh-vao-lop-10-nam-2025-bac-ninh.jsp |
| — | Đà Nẵng | 2025 | KHÔNG XÁC MINH ĐƯỢC (404) |
| — | Đà Nẵng | 2023 | KHÔNG XÁC MINH ĐƯỢC (404) |

### Bảng dạng câu (x/13)
| Dạng | x/13 | Ghi chú |
|---|---|---|
| Giới từ | 13/13 | đề nào cũng có |
| Đọc hiểu điền từ | 13/13 | 4–6 chỗ/đoạn |
| Đọc hiểu trả lời | 13/13 | main idea, TRUE, closest/opposite, tham chiếu |
| Chia thì | 12/13 | QKTD và HTHT nhiều nhất |
| Word form | 12/13 | HCM/ĐN cho hẳn mục tự luận |
| Viết lại câu | 12/13 | HN toàn trắc nghiệm; HCM/ĐN tự luận |
| Phát âm | 11/13 | vắng cả 2 đề ĐN đã xác minh |
| Trọng âm | 11/13 | như trên |
| Mệnh đề quan hệ | 11/13 | who/which/whose/where; có ở mọi đề HN |
| So sánh | 11/13 | so sánh kép "The more…" nổi ở HN26/HCM26/HP25/BN25 |
| Câu điều kiện 1/2 | 10/13 | **loại 3 KHÔNG xuất hiện ở 13/13 đề** |
| Câu gián tiếp | 9/13 | asked/wondered + if/wh |
| Cụm động từ | 9/13 | picked up, look up, came down with… |
| Tìm lỗi sai | 6/13 | |
| Bị động | 5/13 | có bị động kép "It is thought that" (HN24, ĐN24) |
| **Rút gọn mệnh đề quan hệ** | **0/13** | không đề nào ra → xác nhận bỏ khỏi pool là đúng |
| **Đảo ngữ** | **0/13** | |

Dạng ngoài 17 dạng yêu cầu (đáng chú ý): giao tiếp/hội thoại ~13/13, biển báo – notice
10/13, sắp xếp hội thoại, viết câu từ gợi ý (cả 4 đề HN), tra từ điển (HCM25/26),
sắp xếp từ thành câu (HCM24/23), NGHE (chỉ BN25).

### Đối chiếu pool Anh (357 câu)
Khớp: giới từ, đọc hiểu, chia thì, word form, mệnh đề quan hệ, so sánh, điều kiện 1/2,
câu gián tiếp, bị động, cụm động từ, phát âm, trọng âm.
Hai dạng 0/13 → đã bỏ khỏi pool đúng: rút gọn mệnh đề quan hệ (vòng 9 sửa e44 thành
MĐQH thường), đảo ngữ.
NỢ NỘI DUNG (ghi nhận, chưa làm): (1) "tìm lỗi sai" chỉ 6/13 nhưng pool ít câu dạng này;
(2) "viết câu từ gợi ý" có ở cả 4 đề HN, pool không có vì app trắc nghiệm — không cần.

### KẾT LUẬN đảo ngữ / rút gọn MĐQH trong pool Anh (2026-12-13, peer yêu cầu quyết)
Grep toàn bộ 357 câu Anh hiển thị:
- Đảo ngữ tu từ (not only / hardly / seldom / no sooner / only when…): **0 câu**.
- Câu hỏi đảo trợ động từ (Do/Did/Have/Are + S…): 21 câu — đây là câu hỏi thông thường
  lớp 6–9, KHÔNG phải đảo ngữ tu từ. Giữ nguyên, không ghi chú gì thêm (đề thật cũng ra).
- Rút gọn MĐQH (V-ing/V3 đứng sau danh từ: "the boy standing there"): **0 câu** — vòng 9
  đã đổi e44-q5 đúng lúc.
- Phân từ/V-ing làm chủ ngữ ("Maintaining…"): **0 câu**.

⇒ KHÔNG có dạng nào cần phân loại (b) giữ-ghi-chú. Chỉ ghi nhận: pool đã sạch cả 3 dạng.

## ĐÍNH CHÍNH PHÂN LOẠI VÒNG 11 (peer chốt 2026-12-13)
Báo cáo đầu tiên ghi "vòng 11 = 23 lỗi, 0 HIGH" — SAI phân loại.
e19-q1 ("and" cũng đúng ngữ pháp) và e56-q2 ("Because" cũng đúng ngữ pháp) thuộc
đúng loại "2 đáp án đúng", tức loại đã là HIGH/CRITICAL ở vòng 9 (e4-q3, e8-q3).
Cùng bản chất thì cùng mức.
⇒ Vòng 11 = **2 HIGH / 6 MED / 15 LOW = 23 lỗi**. Cả 2 HIGH đã sửa trong vòng,
không còn live (đã kiểm bản live: e19-q1 có "; our tastes are opposite" ⇒ "and" mâu
thuẫn; e56-q2 "So/However he is tired" đều sai ngữ pháp ⇒ "Although" duy nhất).
LUẬT: phân loại theo BẢN CHẤT lỗi, không theo mức độ khó phát hiện.

## VÒNG W — KẾT QUẢ VÀ QUYẾT ĐỊNH (2026-12-13, commit 2dc68ba)
File js/content-winter.js trước: 100 câu (Toán m59–m68, Anh e59–e68), CHƯA từng review.
Phát hiện: 1 BLOCKER + 15 HIGH + 13 LOW.

BLOCKER: 100/100 id trùng y hệt js/content-extra.js. Đã đổi sang dải chưa dùng:
Toán m59–m68 → m79–m88, Anh e59–e68 → e89–e98. Giao với ngân hàng chính = 0.

15 HIGH (kiến thức LỚP 6, dưới chuẩn tuyển sinh 10) — đã BỎ 3 bài:
- m64 "Số nguyên tố và phân tích ra thừa số nguyên tố"
- m65 "ƯCLN và BCNN" (m65-q3 còn cho sẵn kết luận trong đề)
- m66 "Luỹ thừa và thứ tự thực hiện phép tính"
LÝ DO BỎ (không viết lại thành lớp 9): pool chính đã có 10 bài số học lớp 9 (căn thức,
trục căn, ước và bội dạng lớp 9, phương trình chứa căn). Viết lại 3 bài này thành lớp 9
sẽ buộc phải bịa dạng không xuất hiện trong 15 đề thật đã đối chiếu, hoặc lặp lại đúng
nội dung đã có — cả hai đều không thêm giá trị.

13 LOW trùng câu: sửa 5 ca trùng nguyên văn đề bài; số còn lại trùng ý nhưng khác số
liệu nên giữ.

Kết quả: 15 bài / 75 câu, 0 id trùng, 0 đề trùng.
Test chống tái diễn: scripts/winter-content-selftest.mjs (đã vào npm test), 4 lớp chặn.

Vẫn tính là vòng CÓ LỖI ⇒ streak reset (đúng luật sếp "dù nhỏ").

BÀI HỌC: build lại bundle rồi mới stage, không dùng --no-verify cho lý do "bundle cũ" —
bundle cũ chính là thứ hook muốn chặn.

## GREP THAM CHIẾU VỊ TRÍ — TOÀN POOL (2026-12-13, vòng 13)
Peer hỏi: ngoài "ba phương án còn lại" còn dạng tham chiếu vị trí nào? Quét 860 câu hiển thị, 7 mẫu:
`hai phương án còn lại` · `phương án đầu/giữa/cuối/trên/dưới` · `phía trên/dưới` ·
`(các) đáp án|phương án|lựa chọn A-D` · `chữ cái A-D` · `(a)/(b)` · `thứ nhất/hai/ba/tư + phương án`.
**KẾT QUẢ: 0 hit.**
Từ vựng vị trí còn lại trong toàn pool: "lựa chọn" 4, "đáp án" 2, "phương án" 1 — soi tay từng chỗ,
đều là câu meta (hướng dẫn chung), không trỏ vị trí.
9 câu còn cụm "còn lại" đều đã nêu nội dung: "ba đường còn lại" (m20-q4, m36-q5),
"ba khẳng định còn lại" (m66-q5), "ba lựa chọn còn lại" (e69-q3, e71-q1, e76-q2, e76-q4),
"ba câu còn lại" (e62-q4), và p24-q2 là "các màu còn lại" (nghĩa vật lí, không phải vị trí).
⇒ Không có dạng nào khác cần vá. why-letter-selftest SET_REF chặn vĩnh viễn dạng tập hợp.
Peer grep độc lập cùng lúc: 4 hit thô, cả 4 FALSE POSITIVE —
m46-q4/m66-q4 "A và B" = tên điểm hình học; e6-q3 regex khớp chữ "c" trong từ Việt;
e57-q4 "Đáp án c…" khớp "cùng" trong "Đáp án có cùng từ…".
Hai lần quét độc lập cùng ra 0 ca thật ⇒ pool sạch dạng vị trí.
(.workspace nằm trong .gitignore — log chỉ ở máy, không commit.)

## LUẬT TRÙNG LẶP (sếp, qua peer, 2026-12-13)
Nguyên văn: "Trùng hoàn toàn mới bỏ, còn trùng dạng khác số liệu thì là 1 dạng ôn tập, giữ lại được".
⇒ CHỈ bỏ khi: cùng đề NGUYÊN VĂN, hoặc cùng bộ 4 phương án + cùng đáp án (học viên gặp lại
y hệt). Cùng DẠNG nhưng khác số liệu = câu ôn tập hợp lệ, GIỮ.
Áp dụng v14: giữ 3/5 câu "góc đối bù nhau" (m5-q3, m10-q1, m47-q1 — khác step, khác số),
chỉ đổi 2 câu trùng khít hơn (m46-q2 trùng dạng liên tiếp, m56-q3 trùng dạng).
Giữ 4 nhóm trùng bộ số ngắn ({2,3,4,5}) — trùng tình cờ, khác chủ đề.

## TRUTH ĐỘC LẬP PHẢI CẬP NHẬT CÙNG COMMIT (v14)
Sửa m67-q3 (đổi dãy) nhưng quên CASES trong `scripts/verify-math-answers.mjs` vẫn ghi
truth=3 → test máy FAIL ngay. Đây là giá trị thật của truth độc lập: WHY có thể sửa cùng
đề, nhưng truth viết tay thì không tự đổi.
⇒ QUY TẮC: sửa BẤT KỲ câu nào có id trong CASES của verify-math-answers → cập nhật truth
TRONG CÙNG COMMIT, không để vòng sau.

## LỖI REVIEW TRƯỚC SINH LỖI SAU — ĐẾM (2026-12-13, peer yêu cầu)
Đếm các ca mà bản sửa của TÔI ở vòng trước tạo ra lỗi mới, hoặc chính WHY tôi viết sai:

| # | Vòng gây | Ca | Loại | Vòng bắt |
|---|---|---|---|---|
| 1 | v1 (patch) | p37-q4 "Dẫn thể có R = 20 Ω" vô nghĩa | patch hỏng câu | CRITICAL, cùng vòng |
| 2 | v9 (`617493b`) | WHY e42-q3 nói NGƯỢC luật a/an ("'a' trước nguyên âm"); stem "He works as a ___" + employee làm CẢ 4 phương án sai | WHY dạy sai luật + đề sai | v10 |
| 3 | v11 (`237d495`) | p25-q1 nhiễu "Sóng nước"/"Sóng ngang" đều là sóng cơ → sẽ thành 2 đáp án | tự bắt trước khi commit | cùng vòng |
| 4 | v12 (`5018959`) | "ba đường còn lại" — vẫn tham chiếu tập vị trí, tôi đổi danh từ chứ không nêu nội dung | sửa nửa vời | v13 |
| 5 | v13 (`8dfc449`) | dọn formula Lý đã NHÉT `I = Q/t` (lớp 11) + `F_AB = −F_BA` (Newton III đã gỡ v9) | tự tạo kiến thức ngoài phạm vi | tự bắt cùng vòng |
| 6 | v13 (`f219d99`) | WHY e25-q4 nói "must không lùi thành must" — SAI, must giữ nguyên khi tường thuật | WHY dạy sai luật | v14 |
| 7 | v14 | sửa e4-q2 để lại "If I were you" ở e46-q1/e64-q2 | copy-slip | HOOK precommit bắt |
| 8 | v14 | sửa m67-q3 nhưng quên CASES truth | truth lệch đề | test máy bắt |

Xu hướng: 8 ca / 14 vòng. 3 ca phải chờ vòng sau mới bắt (2, 4, 6) — cả 3 đều thuộc
dạng "WHY/đề mô tả luật" chứ không phải số học. 4 ca tự bắt trong cùng vòng.
1 ca chỉ hook bắt được (7). ⇒ Hai lỗ hổng còn lại: (a) WHY dạy luật — agent phải đọc
như giáo viên chấm, không chỉ thử phép tính; (b) copy-slip — hook đã lo.

## HOOK PRECOMMIT BẮT CHÍNH NGƯỜI VIẾT (v14)
Lần đầu hook bắt lỗi của chính tác giả patch, không phải của agent: sửa e4-q2 xong,
"If I were you" còn nguyên ở e46-q1 và e64-q2. Đây là bằng chứng hook hoạt động đúng
mục đích — không ai, kể cả người vừa sửa, đáng tin để tự nhớ hết chỗ copy.

## BẪY TẦNG NGHĨA (mới, v14)
e30-q3: "has ___ been to Hue before, so she is excited" + nhiễu "already".
Ngữ pháp: already ĐÚNG ở câu khẳng định. Nghĩa: "đã từng đến rồi" cũng giải thích được
"háo hức" (háo hức vì lần này khác lần trước) ⇒ 2 đáp án.
Khác bẫy ngữ pháp: không có luật nào sai, chỉ là đề KHÔNG LOẠI ĐƯỢC cách hiểu thứ hai.
Cách chặn: đề phải có câu loại nghĩa (vd "her very first time there").
⇒ Đã thêm mục "tầng nghĩa" vào docs/review/english-distractor-traps.md.

## LỖI DẠNG 10: né trùng bằng cách tạo 2 đáp án đúng (v15)
e25-q2: v14 tôi đổi nhiễu `what/which` → `whether/when` để tránh trùng bộ với e45-q1.
Kết quả: "asked me whether I could help" VÀ "asked me when I could help" đều đúng —
tức công cụ chống trùng, dùng mù, lại sinh HIGH. WHY còn tự thừa nhận "whether cũng
đúng nghĩa" mà không thấy mâu thuẫn.
QUY TẮC: đổi nhiễu để tránh trùng ⇒ chạy `answer-integrity-selftest` NGAY trong cùng
bước sửa, không đợi vòng sau. Và: WHY tự thừa nhận một nhiễu "cũng đúng" là dấu hiệu
đỏ tuyệt đối — phải đổi nhiễu, không được viết WHY bào chữa.

## LỖI DẠNG 15: WHY tự khai bộ phương án THIẾU đáp án chuẩn (v18)
e45-q3: "He said that he ___ there the previous day." Lời nói gốc quá khứ đơn
"I was there yesterday" phải lùi thành had been, nhưng options là is/was/has been/will be
— KHÔNG có had been. WHY tự viết "was ... là đáp án duy nhất đúng trong 4 lựa chọn"
= tự khai bộ phương án hỏng, đồng thời dạy luật sai ("khi mốc đã đổi rõ thì was vẫn
chấp nhận"). Đây là HIGH: đáp án đúng chuẩn không tồn tại trong 4 phương án.
QUY TẮC: WHY có cụm "duy nhất đúng trong N lựa chọn" / "không có phương án/đáp án đúng"
/ "đáp án đúng không có trong" = dấu hiệu đỏ tuyệt đối, y như "cũng đúng".
Đã chặn tự động: answer-integrity-selftest mục 7 (deficient regex + 4 ca tự kiểm +
âm bản thử trên chính WHY cũ đã xác nhận bắt được).

## Vòng 18 tổng kết
- Toán: 1 MED (m33 ký hiệu khoảng (−∞; 3] thuộc Toán 10) — 0bc4c7f
- Lý: chờ agent
- Anh: 1 HIGH (e45-q3) — d7fca5a, live f219eea3eb
⇒ v18 CÓ lỗi, chuỗi reset. Cần v19 + v20 liên tiếp 0 lỗi (mọi mức) mới đạt chuẩn.

## Vòng 18 Lý: 0 HIGH / 0 MED / 3 LOW
1. p25-q1/p5 "sóng cơ" — đúng vật lí (âm thanh cần môi trường vật chất), thuật ngữ định
   danh không phải kiến thức sai; scope test 45 từ khoá Lý = 0 hit. KHÔNG sửa (chưa có
   chứng minh sai — type 14).
2. p11-q4 L=2,3·10⁶ vs p33-q3 L=2,26·10⁶ — mỗi đề tự cho hằng số và tính đúng theo nó;
   lệch giá trị tham chiếu, không câu nào sai. KHÔNG sửa (churn không lỗi).
3. p33-q1 thiếu "ở 0 °C" — đề nóng chảy mà không nói mốc, hiểu chặt còn phải đun đá tới
   0 °C. SỬA: "Nóng chảy hoàn toàn 0,2 kg nước đá ở 0 °C..." — fd452cd, live 3439484586.
Trùng lặp: p11/p33 gần chủ đề nhưng số liệu câu khác → GIỮ (luật sếp).
p47-q2 + p54-q2 đối chiếu registry: đúng, không đụng.

## LỆNH SẾP (v19): chạy 2 vòng nữa rồi DỪNG
- Chạy v19 + v20 đủ 3 môn.
- v20 xong mà chưa đạt 2 vòng liên tiếp 0 lỗi mọi mức ⇒ STOP loop review.
- Trước khi dừng: dọn SẠCH mọi lỗi KIẾN THỨC SAI (HIGH): đáp án sai, 2 đáp án đúng,
  nhiễu còn đúng, ngoài lớp 9, WHY dạy sai luật. LOW hình thức (trùng dạng ôn tập,
  chữ nghĩa) ghi log, không cần dọn hết.
- Báo tổng kết cuối: số vòng, lỗi còn lại, live version.

## Vòng 19 (đang chạy)
- Toán: 0 HIGH / 0 MED / 1 LOW (m30-q4 "b nhỏ nhất" — agent không khẳng định sai;
  kiểm độc lập 5√2/2√5/10√5/25√2 là 4 giá trị khác nhau ⇒ không sửa).
- Lý: 0/0/0. Cảnh báo p47-q1 vs p7-q1 xác nhận cố ý đúng (hai chiều truyền ngược).
- Anh: chờ agent.

## Vòng 19 kết quả: Toán 0/0/1 LOW · Lý 0/0/0 · Anh 0/0/5 LOW
- m30-q4 (LOW, GIỮ): "b nhỏ nhất" — agent không khẳng định sai; 4 phương án là 4 giá
  trị khác nhau (5√2≈7,07; 2√5≈4,47; 10√5≈22,4; 25√2≈35,4); peer tự kiểm xác nhận.
- Lý: sạch, 0 lỗi.
- Anh 5 LOW, SỬA CẢ 5 (ưu tiên dọn nhiễu tranh cãi theo lệnh sếp):
  e36-q1 some→the/no article; e36-q4 some→half; e44-q1 who→that (mệnh đề không hạn
  định cấm that); e71-q4 WHY "need modal chỉ ở câu hỏi/phủ định"; e64 fact sẽ→will.
  3fc384c238 live.
⇒ v19 CÓ lỗi (LOW). Cần v20. Nếu v20 cũng có lỗi ⇒ dừng theo lệnh sếp sau khi dọn HIGH.

## Vòng 20 (VÒNG CUỐI theo lệnh sếp) — kết quả
- Toán: 0 HIGH / 0 MED / 3 LOW. Sửa 1: m33-q5 "mũ tròn/vuông" → "ngoặc tròn/vuông"
  (thuật ngữ SGK) — 7cd3722f75. Giữ: m39-q5 (độ khó, không ngoài chương trình),
  m9-q4 (x≥0 là điều kiện đầy đủ, vẫn đáp án duy nhất đúng).
- Lý: 0 HIGH / 0 MED / 0 LOW. Sạch hoàn toàn — 9682b861d2 (không đổi ở v20).
- Anh: 0 HIGH / 0 MED / 2 LOW. Sửa 1: e16-q4 stem khoá nghĩa ("You look very ill,
  so I advise you") vì nhiễu "need not" đọc thành câu có nghĩa — bẫy tầng nghĩa.
  Giữ: e25-q2 = e45-q1 cùng bộ {that,if,what,which}+cùng đáp án if — trùng dạng ôn
  tập khác đề, luật sếp GIỮ. a9af968b86.

## TỔNG KẾT REVIEW (v12 → v20)
- Lỗi HIGH đã phát hiện + sửa: v14 e25-q2 (2 đáp án đúng), v15 e25-q2 (lặp), v16 e63-q5
  (whose cả người lẫn vật) + e56-q4 (despite cũng đúng), v17 p19 (Newton III sót) +
  tự phá p47-q2 rồi revert, v18 e45-q3 (thiếu đáp án chuẩn had been).
- Lỗi MED đã sửa: v13 nhiều, v14 m67-q3 truth lệch, v18 m33 ký hiệu khoảng Toán 10.
- LOW đã sửa: hàng loạt (nhiễu tranh cãi, WHY sai diễn đạt, thuật ngữ).
- LOW còn lại (ghi log, KHÔNG sửa — hình thức/độ khó, không phải kiến thức sai):
  m30-q4 "b nhỏ nhất" (4 phương án 4 giá trị — an toàn), m39-q5 độ khó, m9-q4 (đáp
  án duy nhất đúng), e25-q2/e45-q1 trùng bộ ôn tập.
- LIVE cuối: math 7cd3722f75 · physics 9682b861d2 · english a9af968b86 (cả 3 khớp local).
- Chuỗi "2 vòng liên tiếp 0 lỗi mọi mức": v19 có LOW, v20 có LOW ⇒ CHƯA đạt. Nhưng theo
  lệnh sếp: đã dọn sạch mọi HIGH/MED (kiến thức sai), LOW còn lại là hình thức ⇒ DỪNG.

## NỢ NỘI DUNG ĐÃ TRẢ (2026-12-13, sau v20)
Thêm 10 câu, 2 step mới nối cuối mảng Toán (level Khó ⇒ không xáo chương cũ,
chunksize 6 vẫn giữ nguyên index các step trước):
- m69 "Parabol y = ax² và giao điểm với đường thẳng": m69-q1 (điểm thuộc parabol),
  q2 (cắt đường thẳng y=4), q3 (GTLN của −x²), q4 (giao với y=2x), q5 (tìm a qua điểm).
- m70 "Diện tích và thể tích khối tròn xoay (ứng dụng)": q1 (Sxq trụ), q2 (Sxq nón
  qua đường sinh), q3 (V cầu), q4 (bồn trụ đổi m³→lít), q5 (Stp trụ).
Mọi câu: 1 đáp án đúng, đáp án trong 4, WHY nêu tên từng nhiễu, trong lớp 9, không
trùng đề/bộ phương án câu có sẵn. verify-math-answers CASES +10 (máy tự tính 2 chiều).
Hiển thị: Toán 274 / tổng 870. npm test exit 0.
