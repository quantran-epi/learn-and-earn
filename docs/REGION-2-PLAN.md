# Vùng 2 · Đá Nghìn Năm — kế hoạch

Trạng thái: **đã dựng xong, đã commit + lên prod** (2026-12-08). File này giữ làm bản ghi
research/thiết kế; trạng thái thật của code xem `docs/EVENT-REGIONS-PLAN.md` mục 7.
Nằm trong loại event `treasure_land`; mở bằng admin (chọn loại → chọn `v2` → tick user).

## 1. 5 địa danh

| id (đề xuất) | Địa danh | Phong cách | Môn | Mảnh ghép | Điểm câu chuyện / tranh |
|---|---|---|---|---|---|
| `v2dongvan` | Cao nguyên đá Đồng Văn | HÙNG VĨ | Toán | 7 | 30 / 20 |
| `v2mapileng` | Đèo Mã Pí Lèng | KHÓ TIN | Vật lý | 6 | 30 / 20 |
| `v2lungcu` | Cột cờ Lũng Cú | THIÊNG LIÊNG | Toán | 5 | 30 / 20 |
| `v2vuong` | Dinh thự họ Vương | BÍ ẨN | Vật lý | 6 | 30 / 20 |
| `v2saphin` | Bãi đá Sà Phìn | KỲ ẢO | Tiếng Anh | 5 | 30 / 20 |

Ngưỡng đạt: 70% như vùng 1 → 7:5, 6:5, 5:4. Tổng cả vùng 5×(30+20) = 250 điểm; quà đặc biệt < 2000đ.

Id có tiền tố `v2` để `state.regions` (khoá phẳng theo địa danh) không đụng vùng 1 — **không phải migrate dữ liệu cũ**.
Server tự suy vùng từ id (`REGION_OF[id]`), client không gửi thêm trường.

## 2. Bí mật + nguồn (đã kiểm, chỉ dùng số liệu có trong nguồn)

**Cao nguyên đá Đồng Văn** — 2.265,7 km², cao trung bình 1.200–1.400 m, đá vôi karst tuổi Devon–Pecmi,
hóa thạch 700–900 triệu năm; **Công viên địa chất toàn cầu UNESCO 3/10/2010** — danh hiệu đầu tiên của
Việt Nam. ~360.000 người, 19 dân tộc. Mùa khô tháng 10–4 thiếu nước vì nước chui hết xuống lòng đá.
Nguồn: `vi.wikipedia.org/wiki/Cao_nguyên_đá_Đồng_Văn`.

**Đèo Mã Pí Lèng** — khởi công 10/9/1959, hoàn thành 15/6/1965: 6 năm, **2.946.321 lượt ngày công**,
đục **2.899.638 m³ đá** bằng thủ công. Tên H'Mông nghĩa "sống mũi ngựa". Một bên là hẻm vực Tu Sản
và sông Nho Quế. Di tích danh lam thắng cảnh quốc gia 16/11/2009; thuộc "tứ đại đỉnh đèo" miền Bắc.
Nguồn: `vi.wikipedia.org/wiki/Đèo_Mã_Pí_Lèng`.

**Cột cờ Lũng Cú** — đỉnh núi Rồng cao ~1.470 m, cách cực Bắc Việt Nam 3,3 km đường chim bay.
Cột hiện tại khánh thành **25/9/2010**: tổng cao 33,15 m, thân bát giác đường kính 3,8 m, 8 phù điêu
hoa văn trống đồng Đông Sơn, cán cờ 12,9 m, **lá cờ 54 m²** (= 54 dân tộc). **839 bậc đá** lên đỉnh.
Gió mạnh nên khoảng 1 tuần phải thay cờ một lần.
Nguồn: `vi.wikipedia.org/wiki/Cột_cờ_Lũng_Cú`.

**Dinh thự họ Vương** — khởi công 1898, xong 1907, do Vương Chính Đức cho xây, thợ gốc Nam Định.
Gần 3.000 m², **64 buồng**, tường đá xanh 2 tầng, 4 nhà ngang + 6 nhà dọc, bể nước đá 300 m³ phía sau.
Chi phí "15 vạn đồng bạc trắng Đông Dương". Di tích quốc gia 23/7/1993.
Nguồn: `vi.wikipedia.org/wiki/Dinh_thự_họ_Vương`.

**Bãi đá Sà Phìn** — mẫu địa hình karst trên đá vôi của cao nguyên đá: đá tai mèo, **hố sụt (sinkhole)**,
hang karst nhỏ giữ nước hiếm hoi mùa khô. Xã 83,5 km², giáp Trung Quốc.
Nguồn: `vi.wikipedia.org/wiki/Sà_Phìn` + chú thích ảnh "Bãi đá mặt trăng — mẫu địa hình karst, Sà Phìn"
trong `Cao_nguyên_đá_Đồng_Văn`.
→ Bí mật viết quanh **hố sụt + nước mất hút xuống lòng đá**, không bịa thêm số liệu.

Lưu ý địa danh: sếp chốt **giữ địa chỉ cũ** — copy ghi "Hà Giang", không ghi
"Tuyên Quang (trước là Hà Giang)" dù từ 12/6/2025 Hà Giang đã sáp nhập (NQ 202/2025/QH15).

## 3. Việc code cần làm (khi được duyệt)

1. **Dữ liệu**: `js/vung-data-v1.js` (đổi tên từ `vung1-data.js`) + `js/vung-data-v2.js`; mỗi file gán
   `window.VUNG_REGION = {id, name, tagline}` + `window.VUNG1_DATA` (giữ tên biến để bản 2D không phải sửa).
   `js/vung1-boot.js` dynamic-import file theo `hooks.region`.
2. **3D**: 5 hàm dựng hình trong `js/vung1.js` (cao nguyên karst nhiều sống đá; đường đèo bám vách +
   hẻm vực sông; cột cờ bát giác + 839 bậc; dinh chữ U tường đá 2 tầng 64 buồng; bãi đá tai mèo có hố sụt).
3. **Pool**: thêm 5 landmark vào `PLAN` của `scripts/gen-vung1-pool.mjs` (24 câu/địa danh), sinh lại 2 file.
4. **Server**: `REGION_V1` → `REGIONS = { v1: {...}, v2: {...} }` + `REGION_OF`; action `region` suy vùng
   từ id và kiểm `events.treasure_land.data.regions[region]` tương ứng (không đổi payload).
5. **Admin**: `REGIONS_FOR_TYPE.treasure_land = ['v1','v2']` — UI tự hiện thêm vùng, không sửa trang.
6. **App**: `openVung1(regionId)`, map tổng mở vùng 2 khi `regionDone('v1')`; `REGIONS[1]` có mô tả.
7. **sw.js**: thêm 2 file dữ liệu; chạy `stamp-sw` + `build-legacy`.

Không đụng: schema `state.events`, ngưỡng 70%, xoay bộ câu, admin route `event`.

## 4. Test khi làm

- `region-selftest`: chấm vùng 2 (id `v2*`), trượt sang bộ khác, vùng 2 tắt thì chặn dù vùng 1 mở.
- Browser: vào vùng 2 từ map tổng, 5 địa danh, giải 1 địa danh → truyện → tranh, tràn ngang 0 ở 390.
- `npm test` + `build-legacy` không `import(`.
