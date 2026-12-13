# Quy trình soát kiến thức — biện pháp cơ học

Bắt đầu từ v15. Mục đích: đổi từ "cố gắng soát kỹ hơn" sang bước kiểm được, vì đếm
14 vòng cho thấy 3/8 ca lỗi tự gây phải chờ vòng SAU mới bắt — cả 3 đều là WHY/đề
MÔ TẢ LUẬT, không ca nào là số học.

## Với MỌI WHY nêu một luật
1. Viết trước một câu: `LUẬT ĐÚNG LÀ: ...` (tự mình phát biểu, không chép từ WHY).
2. So WHY với câu đó. Khác nhau ở đâu là lỗi ở đó.
3. Không viết được luật → đánh dấu `CẦN REVIEW TAY`, không được bỏ qua.

Ví dụ ca đã lọt (e25-q4, v14): WHY viết "must không lùi thành must".
Luật đúng: "must GIỮ NGUYÊN khi tường thuật; lý do loại must là ĐỔI NGHĨA, không phải
không lùi". Viết câu luật trước thì khác biệt lộ ra ngay.

## Từ khoá điểm nóng
WHY chứa: `luôn`, `lần lượt`, `theo luật`, `quy luật`, `không lùi`, `không đổi`,
`luôn đúng`, `bắt buộc` → soát gấp đôi.
Hiện có **34 WHY** khớp (đếm 2026-12-13). Đây là nơi luật bị phát biểu, nên là nơi
luật bị phát biểu SAI.

## Vì sao không dựa vào "soát kỹ hơn"
Số học có phản hồi: thử lại là biết đúng sai. Luật thì không — WHY sai luật đọc vẫn
trôi chảy, và tự người viết càng khó thấy vì họ đã tin luật đó đúng.

## CHUỐI CÔNG CỤ ĐÃ ĐỦ (chốt 2026-12-13) — KHÔNG THÊM NỮA
| Công cụ | Chặn gì |
|---|---|
| `law-registry-selftest` | WHY nêu luật mà lệch bộ luật đã chốt / thiếu khỏi registry |
| `scope-keywords-selftest` | Thuật ngữ kiến thức ngoài lớp 9 (Toán 31 / Lý 45 / Anh 7) |
| `why-letter-selftest` | WHY trỏ vị trí phương án (chữ cái, hoặc cả tập mà không nêu tên) |
| `answer-integrity-selftest` | 2 đáp án cùng đúng, mạo từ a/an theo âm, trùng bộ phương án |
| `verify-math-answers` | Truth độc lập cho câu Toán trong CASES |
| `knowledge-snapshot-selftest` | Câu bị đổi nội dung mà không cập nhật có chủ đích |
| `precommit-content-check` | Copy-slip khi sửa; lộ dữ liệu riêng trong docs/ |
| `winter-content-selftest` | Trùng id/đề của content-winter |

Vòng 15 trở đi dùng đúng chuỗi này. Muốn thêm công cụ phải có ca thật lọt qua cả chuỗi.

## HAI BƯỚC CHẠY NGAY SAU MỖI LẦN SỬA NỘI DUNG (chốt 2026-12-13)
Giai đoạn SỬA LỖI là lúc dễ sinh lỗi phạm vi nhất: 2 vòng liên tiếp (v14, v15) việc
sửa đã định đưa kiến thức lớp 11 vào (I=Q/t, F_AB, phản xạ toàn phần, góc tới hạn).

Sau MỖI lần sửa nội dung, chạy NGAY — không đợi vòng sau:
1. `node scripts/scope-keywords-selftest.mjs` — chặn kiến thức ngoài phạm vi vừa lọt vào.
2. Script quét trùng bộ phương án + cùng đáp án — vì "đã đổi X" trong log không có nghĩa
   cặp trùng đã hết (v14 đổi m56-q3 nhưng m66-q4 vẫn trùng khít).
Cả hai đều rẻ, cả hai đều đã bắt được lỗi thật.

## REGISTRY LỆCH KHI SỬA CÂU (ca thật v16, agent Lý bắt)
Sửa p54-q2 ở v15 (nước→không khí ⇒ truyền vuông góc) nhưng registry vẫn ghi luật CŨ.
`law-registry-selftest` KHÔNG bắt được — nó chỉ kiểm id tồn tại + coverage từ khoá điểm
nóng, không đọc được luật có còn khớp nội dung câu hay không.
⇒ Khi sửa nội dung một câu có trong registry: cập nhật dòng registry TRONG CÙNG COMMIT.
Không tự động hoá được (phải hiểu luật), nên đưa vào prompt agent: "câu nào có trong
registry thì đối chiếu cả luật registry với nội dung hiện tại".

## KHÔNG TỰ ĐỘNG HOÁ CHECK "LUẬT VĂN XUÔI CÓ ĐÚNG KHÔNG" (peer chốt 2026-12-13)
Mọi nỗ lực regex hoá việc kiểm luật văn xuôi sẽ tạo FP nhiều hơn lỗi bắt được. Giới hạn
này là THẬT, không phải thiếu sót cần khắc phục.
Biện pháp thay thế (đã có, đủ): prompt agent "câu có trong registry → đối chiếu luật
registry với nội dung hiện tại".

## DẠNG 14 (NẶNG NHẤT): sửa theo report mà không tự kiểm
Ca live v17: agent báo MED p47-q2, tôi "sửa" thành "tia phản xạ ở CÙNG phía pháp tuyến"
— SAI — rồi push live. Đây là ngược chiều mọi tiến bộ: mỗi vòng sửa là cơ hội PHÁ nội
dung đúng.

QUY TẮC (áp cho MỌI report, không chỉ hình học):
1. Trước khi đụng file, viết 1 câu CHỨNG MINH ĐỘC LẬP rằng bản hiện tại sai. Không viết
   được → KHÔNG sửa, chỉ ghi nhận.
2. Agent report phải kèm: "đáp án/WHY hiện tại là X, tôi cho rằng sai vì Y" — buộc agent
   tự phản biện thay vì chỉ nói "câu này sai".
