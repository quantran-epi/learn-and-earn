# Learn and Earn

PWA học mà chơi (Toán, Vật lý, Tiếng Anh), mobile-first: làm bài, tích điểm, đổi quà thật. Giao diện chạy trên GitHub Pages; điểm/tiến trình/quà và AI cần server local qua Cloudflare Tunnel.

## Chạy local

```sh
python3 -m http.server 8000
# mở http://localhost:8000
```

Cần serve qua HTTP (ES modules + service worker), không mở trực tiếp `file://`.

## Tính năng

- 173 bài học xếp từ dễ → khó, 768 câu trắc nghiệm trong bài học: Toán (58/263), Vật lý (57/248), Tiếng Anh (58/257). Thêm 12 đề cố định / 180 câu (mỗi môn 4 đề × 15 câu), bám chuyên đề và dạng thức thi vào 10. Mỗi bài 4–5 câu: đọc kiến thức → quiz giải thích đáp án → ăn điểm.
- Thi thử: đề do server trộn ngẫu nhiên (tối đa 20% trùng đề trước) hoặc 12 đề cố định 15 câu; mỗi câu có nút Copy và 🤖 AI (chỉ hiện sau khi đã kiểm tra đáp án). Lịch sử kết quả, streak, điểm ✦, đổi quà tiền mặt/truyện/sticker/quần áo/giày dép. AI chạy trên máy bạn, không lộ localhost.
- Cấp chăm chỉ (js/levels.js): số ngày có học (hoặc streak — lấy số lớn hơn) quyết định cấp 1–6, mỗi cấp mở khoá quà tới một mức giá. 🌱 0 ngày → 300✦, 🐣 7 → 800✦, ⚡ 21 → 1500✦, 🌟 45 → 3000✦, 🏅 60 → 5000✦, 👑 90 → 9000✦. Quà trên trần hiện mờ + khoá, server chặn đổi nên không nhờ app sửa được. Hộp bí ẩn cũng chỉ ra quà trong trần cấp hiện tại.
- Vòng chơi (js/progress.js, server tự chấm): combo x1.1–1.25 khi đúng liên tiếp (chỉ đề thi); nhiệm vụ 3 tầng — 3 nhiệm vụ **ngày** (1 dễ + 1 vừa + 1 khó, 21 loại, ba nhiệm vụ luôn khác metric nhau, thưởng 15–40✦), 1 nhiệm vụ **tuần** (reset thứ Hai, 110–140✦) và 1 nhiệm vụ **tháng** (reset đầu tháng, 400–450✦), nhận 1 lần mỗi kỳ; boss mỗi chương 6 bài (cần ≥1 sao mỗi bài mới mở, ≥80% mới hạ, thưởng 40✦ **chỉ lần đầu** — chơi lại chỉ để luyện, không cộng điểm/nhiệm vụ).
- Bộ sưu tập thẻ (rank): 6 bộ chia 3 rank — 🌱 Dễ: 12 con giáp, Doraemon & bạn bè (+60✦/bộ); ⭐ Trung bình: Đại dương, Thể thao (+100✦); 🔥 Khó: Khủng long, Vũ trụ (+150✦). Làm đúng **100%** một bài sẽ mở **ngẫu nhiên 1 thẻ** thuộc rank của bài, có hiệu ứng mở hộp như mở quà; mỗi bài chỉ rơi 1 lần. Ưu tiên tuyệt đối thẻ chưa sở hữu trong rank — chỉ khi gom đủ cả rank mới rơi thẻ trùng. Đổi bộ tiêu 1 bản mỗi loại (bản trùng giữ cho lần đổi sau, `cardCopies`/`spentCards` trên server). Sưu tầm đủ **cả 6 bộ** mở **Hộp đổi đời** một lần — hộp quay ra **một món quà thật** (không cộng điểm), vào thẳng giỏ quà. Trang Bộ sưu tập hiện rank từng bộ, tiến độ, thẻ thiếu, hộp đổi đời và danh sách bài của môn đang chọn; Home, Luyện, Bài học, Giỏ quà đều có lối vào.
- Quà top bí mật: điện thoại (9000✦, 120 ngày), máy tính bảng (6000✦, 105 ngày), tiền mặt 1.5tr (4500✦, 90 ngày) — hiện thẻ + giá + cấp cần nhưng giấu món là gì, và **không bao giờ** rơi từ hộp bí ẩn. Đổi quà có modal xác nhận; quà chưa giao bán lại được hoàn 60% (trừ quà mở từ hộp).
- Bài học đọc offline sau lần tải đầu (service worker `sw.js`) và cache nội dung theo `version` trong IndexedDB. Điểm, streak, tiến trình và quà đã đổi nằm trên server local — server là nguồn thật, tự chấm từ nội dung.
- Splash screen hiện khi tải dữ liệu từ server lần đầu (tự ẩn sau khi xong, chốt an toàn 6s). App khoá pinch-zoom/double-tap zoom để giữ bố cục mobile ổn định (vẫn cuộn bình thường).
- Đăng ký bằng **username** ngay trong app (3–20 ký tự `a-z 0-9 _`), không cần Telegram, không cần mã. Server cấp token riêng cho mỗi tài khoản; đăng ký lại đúng tên trên máy khác là thấy tiến trình cũ. User chưa đăng ký: sau 20 giây dùng app sẽ có popup mời đăng ký (tắt được, để sau), kèm nút đăng ký cố định trên Home và trong Cá nhân. App chỉ lưu locally Server URL + token. Làm bài cần mạng để ghi điểm lên server. Mỗi đề luyện được cộng điểm 5 lượt/tháng (reset đầu tháng VN) và mỗi môn tối đa 3 lượt luyện/ngày; đề thi thử 2 đề/môn/ngày; boss 1 lượt/ngày.

## Deploy GitHub Pages

1. Tạo repo GitHub rồi push nhánh `main`.
2. Settings → Pages → Build and deployment → Source: **GitHub Actions**. Workflow `.github/workflows/deploy.yml` đã có sẵn, tự deploy mỗi lần push `main`.
3. Truy cập `https://<user>.github.io/<repo>/`.

App dùng đường dẫn tương đối nên chạy cả ở subpath. Kiểm tra trước khi push: `node scripts/selftest.js`.

## Server local + Telegram bot

Không dùng Cloudflare Worker/KV. Mọi thứ chạy trên máy admin: API cho app, bot Telegram quản trị, AI relay và file dữ liệu.

Luồng:

```text
app điện thoại → Cloudflare Tunnel → server local
                                      ├─ Telegram bot (admin): quản lý quà, seed user test, duyệt đơn
                                      ├─ data.json: điểm/tiến trình/quà
                                      └─ 9router: giải thích câu hỏi
```

1. Tạo bot Telegram bằng @BotFather. Lấy bot token và admin chat ID (`getUpdates`). Tạo file `scripts/.env`:

```env
BOT_TOKEN=<token bot admin>
ADMIN_CHAT_ID=<chat id admin>
LOCAL_AI_URL=http://localhost:3000/v1
LOCAL_AI_MODEL=<tên model trong 9router>
LOCAL_AI_KEY=<api key nếu có>
PORT=8787
```

2. Chạy server local (tự đọc `.env`, tự tạo `scripts/data.json`). Script tự bật Tailscale Funnel nếu chưa có:

```sh
./scripts/start.sh
```

3. Tunnel công khai dùng **Tailscale Funnel** — miễn phí, URL cố định, không đổi mỗi lần chạy:

```sh
tailscale funnel --bg --yes 8787
# https://<machine>.<tailnet>.ts.net/
```

Cần bật Funnel và HTTPS certs cho tailnet một lần: chạy `tailscale funnel 8787` ở foreground, mở link nó in ra, rồi chuyển sang `--bg` như trên.

4. Trong app: địa chỉ kết nối mặc định sẵn là `https://quans-mac-mini.tailcf66a2.ts.net` (khai trong `js/store.js` → `DEFAULT_ENDPOINT`); user cài app chỉ cần đặt một tên đăng ký ngay trong app, không phải điền URL. Đổi tunnel thì sửa `DEFAULT_ENDPOINT` (hoặc sửa trong Cá nhân → Địa chỉ kết nối). AI dùng chung địa chỉ này. App báo `⚠ Mất kết nối` ở topbar và cảnh báo trên quiz khi không gọi được server — điểm lúc đó không được lưu.

5. Bot admin: nhắn `/start` để lấy menu nút bấm. Mọi thao tác (duyệt quà, quản lý quà, tỉ lệ, xem user) đều có inline button. Mỗi lần user đổi quà, bot báo kèm nút ✅ Duyệt.

Dữ liệu lưu tại `scripts/data.json` trên máy admin. Backup file này định kỳ. Token bot không nằm trong app/code; chỉ nằm trong `.env` local. Thư mục `worker/` giữ lại để tham khảo nhưng không còn được dùng.

## Cập nhật nội dung học

Nội dung hiện có trong `content/<cap>/<mon>.json`, ví dụ `content/grade9/math.json` (173 bài / 768 câu / 12 đề bổ sung ở đợt 2026.11). Server local phục vụ `/content/manifest` và `/content/<cap>:<mon>`; app tải về, cache trong IndexedDB, dùng offline và tự cập nhật khi `version` đổi. Bundle `js/content*.js` là fallback lần đầu khi chưa có cache. Đề thi thử ngẫu nhiên do server trộn qua `POST /exam`, tối đa 20% câu trùng với đề trước; app không tự tạo đề và không tự báo điểm.

Muốn thêm cấp học: tạo `content/grade8/math.json` (cùng cấu trúc `grade, subject, version, steps`), tăng `version`, restart server. App sẽ hiện tab cấp học mới ở màn Lộ trình. Giữ nguyên id bài/câu cũ; với cấp khác, id nên có tiền tố riêng để không trùng progress. Chạy `node scripts/selftest.js` trước khi deploy. `scripts/export-content.mjs` xuất nội dung bundle hiện tại sang JSON nếu cần khởi tạo lại.

## Nguồn nội dung & giới hạn

Nội dung biên soạn mới từ Chương trình GDPT 2018 (Thông tư 32/2018/TT-BGDĐT, cập nhật đến 11/2026), đối chiếu 3 bộ sách. **Không phải chép nguyên đề thi**; là hệ thống ôn luyện ngắn gọn, có giải thích. Cấu trúc đề năm 2026 do từng Sở GDĐT quy định; đã đối chiếu đề thật 2026/2025 của Hà Nội và TP.HCM. Hà Nội và TP.HCM đều thi Toán, Văn, Ngoại ngữ nhưng thời lượng/khối lượng khác nhau: Toán 5–7 bài tự luận/120 phút, Anh 40 câu/90 phút ở TP.HCM. Vật lý không phải môn thi chung, chỉ là môn chuyên hoặc nằm trong đề KHTN tích hợp của một số địa phương. App dùng trắc nghiệm ngắn để luyện kiến thức, không phải đề chính thức.

- [Chương trình GDPT 2018 môn Toán 9 (PDF)](https://navi.edu.vn/thu-vien/wp-content/uploads/2024/08/chuong-trinh-moi-gdpt-2018-mon-toan-lop-9.pdf)
- [Chương trình GDPT 2018 KHTN 9, phần Vật lý (PDF)](https://storage-edu.vnpt.vn/edu-vtu/4803/2023/Thongtu32/0.-thong-tu-32-2018-tt-bgddt-ban-hanh-chuong-trinh-giao-duc-pt-moi.pdf)
- [Chương trình GDPT 2018 môn Tiếng Anh](https://thcslamsonq6.hcm.edu.vn/hoat-dong-chuyen-mon/chuong-trinh-giao-duc-pho-thong-chuong-trinh-mon-tieng-anh-ban-hanh-kem-theo-th/ctmb/30978/387368)
- [Thông tư 17/2025/TT-BGDĐT (sửa đổi GDPT 2018)](https://xaydungchinhsach.chinhphu.vn/thong-tu-so-17-2025-tt-bgddt-sua-doi-bo-sung-mot-so-noi-dung-trong-chuong-trinh-giao-duc-pho-thong-119250916145653739.htm)
- [Thông tư 30/2024/TT-BGDĐT — quy chế tuyển sinh hiện hành](https://xaydungchinhsach.chinhphu.vn/ly-do-bo-gddt-quy-dinh-tuyen-sinh-thcs-bang-xet-tuyen-tai-thong-tu-30-tt-bgddt-119250110132457957.htm)
- [Dự thảo bỏ môn thi thứ ba (chưa có hiệu lực)](https://baochinhphu.vn/lay-y-kien-ve-phuong-an-thi-vao-lop-10-gom-2-mon-toan-va-van-102260814105621213.htm)
- [Thông tư 30/2024/TT-BGDĐT ( bản PDF, hiệu lực 14/02/2025)](https://hanoi.edu.vn/tai/XcSveQUM988VWgxbhVHa_YkwdCqT2oRh4k1O90ArHTO_hkx24Y-hZuML2nFFiNGm79kGEI2l4AJGM3wlpC3QGFkE4m3liyloY-t0gXbMwV91ayC-5F05497Sbq3bzOn_Iw-YLZdWBCqxWgs8czGAWAllFeuYv9UM9-yqubhQuKqfRFxancDiJeNTrEd8XGwhu6D8hYfa/7BbqWycQcM_c2FfW/302024ttbgddtsigned.pdf) — 3 phần thi bắt buộc, do địa phương chọn môn thứ ba; không có đề chung toàn quốc.
- [Kế hoạch tuyển sinh Hà Nội 2026-2027](https://hanoi.edu.vn/phong-quan-ly-thi-va-kdcl/ha-noi-ban-hanh-ke-hoach-tuyen-sinh-vao-lop-10-trung-hoc-pho-thong-nam-hoc-2026/ctmb/552/16821) — Toán/Văn tự luận 120 phút, ngoại ngữ 60 phút trắc nghiệm; [thông báo môn thứ ba](https://hanoi.edu.vn/phong-quan-ly-thi-va-kdcl/ha-noi-thong-bao-mon-thi-thu-ba-ky-thi-tuyen-sinh-vao-lop-10-thpt-cong-lap-khon/ctmb/552/16762).
- [Cấu trúc đề 3 môn TP.HCM 2026](https://thanhnien.vn/cau-truc-de-3-mon-thi-lop-10-tphcm-nam-2026-xem-tai-day-185251021091720345.htm) — Toán 7 câu tự luận/120 phút, tiếng Anh 40 câu/90 phút.
- [Đề thật 2026 Hà Nội + đáp án (Sở GDĐT Hà Nội)](https://hanoi.edu.vn/phong-quan-ly-thi-va-kdcl/ha-noi-cong-bo-de-thi-va-dap-an-cac-mon-toan-ngu-van-ngoai-ngu-khong-chuyen-ky/ct/552/16984) — Toán 5 bài/120 phút; Anh nhiều mã đề. [Đề thật 2025 Hà Nội](https://hanoi.edu.vn/phong-quan-ly-thi-va-kdcl/ha-noi-cong-bo-de-thi-va-dap-an-cac-mon-toan-ngu-van-ngoai-ngu-khong-chuyen-ky/ctmb/552/16329).
- [Đề thật 2026 TP.HCM Toán/Anh + đáp án](https://dantri.com.vn/giao-duc/so-gddt-tphcm-cong-bo-de-dap-an-chinh-thuc-thi-lop-10-tphcm-nam-2026-20260605171439001.htm) — Toán 7 bài/120 phút, Anh 40 câu/90 phút; [đề 2025](https://tphcm.chinhphu.vn/so-gddt-cong-bo-dap-an-cac-mon-thi-vao-lop-10-nam-2025-101250611163914772.htm), [đề 2024 trên cổng Sở GDĐT TP.HCM](https://hcm.edu.vn/van-phong-so/de-thi-va-dap-an-ky-thi-tuyen-sinh-vao-lop-10-trung-hoc-pho-thong-cong-lap-nam/ctmb/39839/75610).
- [Cấu trúc KHTN/Vật lý 2026 — Tây Ninh](https://thi.tuyensinh247.com/cau-truc-de-thi-vao-lop-10-tay-ninh-2026-c24a88463.html) · [Bắc Ninh](https://thptphuongson.edu.vn/so-gddt-bac-ninh-cong-bo-cau-truc-de-thi-vao-lop-10-trung-hoc-pho-thong-nam-hoc-2026-2027)
- [Tổng hợp đề tiếng Anh vào 10 năm 2026](https://vus.edu.vn/blog-vus/de-thi-tuyen-sinh-lop-10-mon-anh-2026)
- [Telegram Bot API](https://core.telegram.org/bots/api) · [Cloudflare Workers secrets](https://developers.cloudflare.com/workers/platform/environment-variables/)

