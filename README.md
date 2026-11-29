# Lên 10 Quest

PWA ôn thi vào lớp 10 (Toán, Vật lý, Tiếng Anh), mobile-first, chơi mà học. Chạy hoàn toàn trên GitHub Pages, không cần server ứng dụng.

## Chạy local

```sh
python3 -m http.server 8000
# mở http://localhost:8000
```

Cần serve qua HTTP (ES modules + service worker), không mở trực tiếp `file://`.

## Tính năng

- 145 bài học xếp từ dễ → khó, 656 câu trắc nghiệm trong bài học: Toán (49/227), Vật lý (48/212), Tiếng Anh (48/217). Thêm 9 đề cố định / 135 câu (mỗi môn 3 đề × 15 câu), bám chuyên đề và dạng thức thi vào 10. Mỗi bài 4–5 câu: đọc kiến thức → quiz giải thích đáp án → ăn điểm.
- Thi thử 10 câu ngẫu nhiên + 9 đề cố định 15 câu; mỗi câu có nút Copy và 🤖 AI. Lịch sử kết quả, streak, điểm ✦, đổi quà ảo (huy hiệu/theme/bạn đồng hành). AI chạy trên máy bạn qua bot cầu nối, không lộ localhost.
- Bài học nằm trong app, đọc offline sau lần tải đầu (service worker `sw.js`). Điểm, streak, tiến trình và quà đã đổi nằm trên Worker/KV — server là nguồn thật.
- Đăng nhập bằng mã từ bot Telegram (`/login`); mỗi user có `userId` riêng. App chỉ lưu locally Worker URL + userId. Làm bài cần mạng để ghi điểm lên server.

## Deploy GitHub Pages

1. Tạo repo GitHub rồi push nhánh `main`.
2. Settings → Pages → Build and deployment → Source: **GitHub Actions**. Workflow `.github/workflows/deploy.yml` đã có sẵn, tự deploy mỗi lần push `main`.
3. Truy cập `https://<user>.github.io/<repo>/`.

App dùng đường dẫn tương đối nên chạy cả ở subpath. Kiểm tra trước khi push: `node scripts/selftest.js`.

## Telegram + Cloudflare Worker

1. Tạo bot với [@BotFather](https://t.me/BotFather), lấy token. Lấy admin chat ID qua `https://api.telegram.org/bot<TOKEN>/getUpdates`.
2. Tạo KV namespace và sửa `wrangler.toml`:

```sh
cd worker
npm i -g wrangler
wrangler kv namespace create CONFIG
# thay REPLACE_WITH_KV_ID bằng id vừa tạo, rồi bỏ comment 2 dòng [[kv_namespaces]]
# đổi ALLOWED_ORIGIN thành hostname GitHub Pages của bạn
```

3. Đặt secrets rồi deploy:

```sh
wrangler secret put BOT_TOKEN
wrangler secret put ADMIN_CHAT_ID
wrangler secret put TELEGRAM_WEBHOOK_SECRET   # tự đặt chuỗi ngẫu nhiên
wrangler deploy
```

4. Đăng ký webhook (thay `<WORKER_URL>` và `<SECRET>`):

```sh
curl -X POST "https://api.telegram.org/bot<TOKEN>/setWebhook" \
  -H "Content-Type: application/json" \
  -d '{"url":"https://<WORKER_URL>/telegram","secret_token":"<SECRET>"}'
```

5. User nhắn `/login` cho bot, nhận mã 6 chữ số. Trong app: **Cá nhân** → nhập Worker URL + mã → **Đăng nhập**. App gọi `POST /` với `type:'login'` để lấy `userId`; mã dùng 1 lần, hết hạn 10 phút, tối đa 10 lần thử/IP/10 phút.
6. Mỗi lần xong bài/thi hoặc đổi quà, app gọi `type:'action'`. Worker tự tính điểm theo `RATE`, lưu `user:<id>` trong KV và trả state mới — client không gửi điểm/tiến trình để ghi đè. App mở lại gọi `type:'state'`; poll mỗi 5 phút để lấy quà/tỉ lệ mới.

**Lệnh bot**:
- Ai cũng dùng được: `/login`.
- Chỉ admin: `/help`, `/rate`, `/setrate 1.5`, `/rewards`, `/addreward 150 🌿 Theme Bạc hà`, `/delreward <id>`, `/reset`, `/users`, `/user <id>`, `/pending`, `/done <userId> <orderId>`, `/orders`.
- User đủ điểm có thể đổi bất kỳ quà nào; đổi xong vẫn đổi tiếp nếu còn đủ điểm. Mỗi lần đổi tạo một đơn chờ, bot báo ngay cho admin kèm mã đơn.
- `/pending` liệt kê quà chờ chuyển; `/done <userId> <orderId>` chỉ đổi trạng thái đơn thành đã gửi, không khoá quà. `/orders` xem toàn bộ lịch sử; `/user <id>` xem điểm, streak, bài xong, lịch sử thi và đổi quà.
- Admin đổi quà/tỉ lệ lưu vào KV; app nhận ở lần poll tiếp theo.

Token bot **không bao giờ** nằm trong app/GitHub Pages; chỉ nằm trong secret của Worker. Webhook kiểm tra `X-Telegram-Bot-Api-Secret-Token`. Backup biên lai chỉ gửi tới `ADMIN_CHAT_ID` lấy từ secret, không tin client.

### Giải thích bằng AI chạy trên máy local (9router)

App gửi câu hỏi tới Worker → Worker nhắn cho **bot cầu nối** → máy bạn poll bot, gọi 9router `http://localhost:3000/v1` → gửi đáp án về Worker → app lấy kết quả. Điện thoại người khác không cần truy cập localhost; chỉ cần Worker công khai.

1. Tạo bot thứ hai bằng @BotFather. Nhắn một tin nhắn bất kỳ cho bot để có chat, lấy `AI_BRIDGE_CHAT_ID` qua `getUpdates`. Không dán token vào chat/code.
2. Đặt secret Worker rồi deploy lại:

```sh
cd worker
wrangler secret put AI_BRIDGE_BOT_TOKEN
wrangler secret put AI_BRIDGE_CHAT_ID
wrangler secret put AI_BRIDGE_SECRET   # chuỗi ngẫu nhiên, dùng lại ở máy local
wrangler deploy
```

3. Trên máy chạy 9router, đặt biến môi trường rồi chạy bridge (Node 18+, không cần cài dependency):

```sh
export AI_BRIDGE_BOT_TOKEN='...'
export AI_BRIDGE_CHAT_ID='...'
export AI_BRIDGE_SECRET='...'
export AI_WORKER_URL='https://<WORKER_URL>/'
export LOCAL_AI_URL='http://localhost:3000/v1'
export LOCAL_AI_MODEL='<tên model trong 9router>'
node scripts/ai-bridge.mjs
```

Giữ tiến trình này chạy khi muốn dùng nút 🤖 AI trong app. Mỗi user tối đa 20 câu hỏi/giờ; kết quả hết hạn sau 1 giờ. Worker không lưu câu hỏi lâu dài.

## Cập nhật nội dung học

Bổ sung bài học/đề thi trong `js/content-math-extra.js`, `js/content-physics-extra.js`, `js/content-english-extra.js` hoặc `js/content-extra.js`; giữ nguyên mọi id cũ — id là khoá lưu tiến trình, không đổi hay xoá. Có thể sửa nội dung trong `js/content-*-.js` nhưng cũng phải giữ id. Sau đó tăng `CACHE` trong `sw.js` và chạy `node scripts/selftest.js` — test chặn trùng id/text và mất id cũ. `scripts/make-icons.py` tạo lại icon PWA bằng stdlib Python.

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
