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
