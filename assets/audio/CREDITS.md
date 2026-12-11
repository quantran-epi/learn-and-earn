# Nguồn âm thanh

## `tet-theme.m4a` — nhạc nền Phiên Chợ Cuối Năm

- **Bài gốc:** "Múa Lân 2"
- **Tác giả:** SieuAmThanh (Freesound)
- **Nguồn:** https://freesound.org/people/SieuAmThanh/sounds/546488
- **Giấy phép:** CC0 1.0 Universal (Public Domain Dedication)
  https://creativecommons.org/publicdomain/zero/1.0/
  → Không bắt buộc ghi công, được dùng thương mại, được biến đổi. Ghi ở đây để truy vết.
- **Biến đổi:** cắt 103,0–143,0 s từ bản gốc 147,9 s, trộn về mono 44,1 kHz, chuẩn hoá đỉnh −1,5 dBFS,
  crossfade 150 ms ở điểm nối để loop liền, encode AAC 96 kbps (`afconvert -f m4af -d aac -b 96000`).
- **Kích thước:** 474,8 KB · 40,0 s · mono · 96 kbps
  (điểm nối êm nhất trong 4 bản CC0 đã thử: năng lượng 2 đầu 0,0183; sếp chốt 2026-12-12)
- **Dùng trong:** `docs/tet-market-ui.html` nút 🔊. Nếu file lỗi/không tải được, trang tự rơi về
  bản nhạc tổng hợp Web Audio (`js/tet-audio.js`) nên không bao giờ mất tiếng.

Bản tổng hợp trong `js/tet-audio.js` là sáng tác gốc bằng Web Audio (không lấy mẫu của bài nào).
