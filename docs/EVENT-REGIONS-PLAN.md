# Event "Vùng đất báu vật" — kế hoạch + handoff

Cập nhật: 2026-12-08. Đọc file này trước khi làm tiếp; mọi đường dẫn đều là đường dẫn thật trên đĩa.

---

## 1. Thiết kế sếp đã chốt

- **Không có nhân vật, không có cốt truyện tuyến tính.** Người chơi khám phá các vùng đất, giải đố để nhặt báu vật.
- Mỗi **vùng đất** có **một bản đồ 3D riêng**, trong đó có **5–8 địa danh**.
- Mỗi **địa danh** có:
  1. **Bộ câu đố 5–8 câu** — là câu hỏi Toán / Lý / Anh **lấy từ ngân hàng câu hỏi của chính app**, không phải câu đố về địa danh.
  2. **Câu chuyện ẩn** — chỉ mở khi giải hết bộ đố. Phải là **sự thật kiểm chứng được**, có nguồn.
  3. **Báu vật nhỏ** — điểm (+30) kèm một món quà shop.
  4. **Bộ mảnh ghép** của riêng địa danh đó (5–8 mảnh). Ghép đủ → mở **bức tranh bí ẩn** của địa danh → **quà đặc biệt** và +20 điểm.
- KHÔNG phải bộ sưu tập thẻ. Mảnh ghép gắn với địa danh, không dùng chung hệ thẻ hiện có.
- Mỗi địa danh một phong cách: thơ mộng / hùng vĩ / hơi kinh dị / bí ẩn / kỳ ảo / khó tin.
- **Event mở dần theo vùng**: map tổng chỉ hiện vùng đã mở; vùng chưa mở là khung khoá, **không lộ tên, không lộ hình**.
- Làm từng vùng một. Vùng 1 trước.

## 2. Luật thưởng (chốt)
| Hạng mục | Điểm | Ghi chú |
|---|---|---|
| Mở câu chuyện địa danh | **+30** | mỗi địa danh 1 lần |
| Ghép đủ tranh bí ẩn | **+20** | mỗi địa danh 1 lần |
| Tổng 1 vùng (6 địa danh) | **300** | 6×30 + 6×20 |

- Quà đặc biệt cuối mỗi địa danh: **vật phẩm shop < 2000 điểm**, không cộng XP.
- Không có thưởng cấp vùng ngoài 300 điểm trên.
- 300 điểm/vùng so với quà top hiện tại (điện thoại 20.760, tablet 19.100) ≈ 1,4%: không phá cân bằng. Nhiệm vụ định kỳ hiện cho 4.565 điểm nên event không lấn át.

## 3. Dữ liệu & nguồn câu hỏi

- Ngân hàng câu hỏi thật: `/tmp/lae-proto/bank.json` — **758 câu** (math 272, physics 257, english 229), trích từ `js/content-math.js`, `js/content-physics.js`, `js/content-english.js` + các file `-extra` bằng `extract.js` (eval object literal; regex thuần KHÔNG đủ vì file có template string nhiều dòng).
- Mỗi câu: `{id, q, options[], answer(index), why}`. `answer` là index, khớp cách server chấm.
- Bộ 37 câu đã gán cho vùng 1: `/tmp/lae-proto/qsets.json`.
- **Nếu /tmp bị dọn**: chạy lại `node /tmp/lae-proto/extract.js` là có lại `bank.json`; script đọc trực tiếp từ `js/content-*.js` trong repo. Nội dung 37 câu của vùng 1 đã nằm trong `js/vung1.js` nên không mất.
- Sinh lại khối dữ liệu địa danh: `/tmp/lae-proto/rebuild.js` (đừng patch tay bằng regex — đã 1 lần làm hỏng file).

## 4. Sáu vùng đất

| # | Tên vùng | Trạng thái |
|---|---|---|
| 1 | Đất Việt Huyền Ký | đã dựng, đã commit, lên prod |
| 2 | Đá Nghìn Năm | đã dựng, đã commit, lên prod |
| 3 | Đất Thép | đã dựng, đã commit, lên prod |
| 4 | Mắt Biển | chưa có dữ liệu (chỉ tên) |
| 5 | Non Nước | chưa có dữ liệu (chỉ tên) |
| 6 | Thế Giới | chưa có dữ liệu (chỉ tên) |

### Vùng 1 — Đất Việt Huyền Ký (6 địa danh, 37 câu)

| id | Địa danh | Phong cách | Môn | Mảnh ghép |
|---|---|---|---|---|
| `sondoong` | Hang Sơn Đoòng | HÙNG VĨ | Toán | 8 |
| `sapa` | Bãi Đá Cổ Sa Pa | BÍ ẨN | Vật lý | 7 |
| `thanhho` | Thành Nhà Hồ | KHÓ TIN | Toán | 6 |
| `ghenh` | Gành Đá Đĩa | KỲ ẢO | Vật lý | 5 |
| `babie` | Hồ Ba Bể | THƠ MỘNG | Tiếng Anh | 6 |
| `bautrang` | Bàu Trắng | LẠ KỲ | Toán | 5 |

Nguồn câu chuyện (đã kiểm): vi.wikipedia.org — Hang Sơn Đoòng, Bãi đá cổ Sa Pa, Thành nhà Hồ, Gành Đá Đĩa, Hồ Ba Bể, Bàu Trắng.

### Vùng 2 — Đá Nghìn Năm (đã dựng; danh sách nháp cũ đã thay)

| id | Địa danh | Phong cách | Môn | Mảnh ghép |
|---|---|---|---|---|
| `v2dongvan` | Cao nguyên đá Đồng Văn | HÙNG VĨ | Toán | 7 |
| `v2mapileng` | Đèo Mã Pí Lèng | KHÓ TIN | Vật lý | 6 |
| `v2lungcu` | Cột cờ Lũng Cú | THIÊNG LIÊNG | Toán | 5 |
| `v2vuong` | Dinh thự họ Vương | BÍ ẨN | Vật lý | 6 |
| `v2saphin` | Bãi đá Sà Phìn | KỲ ẢO | Tiếng Anh | 5 |

### Vùng 3 — Đất Thép (đã dựng)

| id | Địa danh | Phong cách | Môn | Mảnh ghép |
|---|---|---|---|---|
| `v3cuchi` | Địa đạo Củ Chi | KHÓ TIN | Toán | 6 |
| `v3quangtri` | Thành cổ Quảng Trị | BI TRÁNG | Vật lý | 5 |
| `v3dongloc` | Ngã ba Đồng Lộc | XÚC ĐỘNG | Tiếng Anh | 5 |
| `v3longbien` | Cầu Long Biên | HOÀI NIỆM | Vật lý | 6 |
| `v3pacbo` | Hang Pác Bó | THIÊNG LIÊNG | Toán | 5 |

Nguồn bí mật vùng 3 (đã đối chiếu): vi.wikipedia.org — Địa đạo Củ Chi, Thành cổ Quảng Trị,
Ngã ba Đồng Lộc, Cầu Long Biên, Hang Pác Bó. Mọi con số trong `secret` đều lấy từ câu gốc
của bài; chỗ bài không có số liệu thì không viết (ví dụ số tấn bom ở Đồng Lộc).

### Vùng 4–6 — danh sách nháp, **phải research lại từng bí mật trước khi dựng**

> Chỉ có tên địa danh là thật. Mọi "bí mật" phải tìm nguồn (Wikipedia / báo lớn / hồ sơ di sản), không được bịa.

- **Vùng 4 · Mắt Biển** (biển đảo): Cù Lao Chàm, Côn Đảo, Lý Sơn, Phú Quốc, Vịnh Nha Trang.
- **Vùng 5 · Non Nước** (di sản, tâm linh): Kinh thành Huế, Phố cổ Hội An, Thánh địa Mỹ Sơn, Chùa Một Cột, Hoàng thành Thăng Long.
- **Vùng 6 · Thế Giới** (kỳ quan thế giới): Kim tự tháp Giza, Vạn Lý Trường Thành, Taj Mahal, Machu Picchu, Stonehenge, Grand Canyon.

> Vùng 2 và 3 đã dựng xong — danh sách thật ở hai bảng phía trên, không dùng danh sách nháp nữa.

## 5. Cơ chế ẩn / mở khoá vùng

- Map tổng = màn `#screen-map`, phần `#map-world`. Mỗi vùng một card.
- Vùng đang mở: hiện tên + mô tả ngắn + nút "Khám phá".
- Vùng chưa mở: card mờ, chỉ có 🔒 và chữ "Chưa mở khoá", **không có tên, không có ảnh, không có số địa danh**.
- **Event KHÔNG phải tính năng thường trực.** Không có menu/tab cố định. Chỉ user được admin bật mới thấy.
- Nguồn sự thật: `state.events = { <loại>: { on: ts, data: {...} } }` của **từng user** trên server. App đọc qua `/state` → `getState().events`.
  - Danh mục loại nằm ở `EVENT_TYPES` trong `scripts/local-state.mjs` — thêm loại mới chỉ sửa danh mục, không đổi schema.
  - `events.treasure_land.on` có → trang chủ hiện thẻ "Vùng đất báu vật đang mở", vào được `#screen-map`.
  - Không có → **không thẻ, không màn, không dấu vết**. `show('map')` tự đá về `home`, `#map` gõ tay cũng vậy.
  - Admin tắt giữa chừng → lần hydrate/ping kế tiếp app tự `leaveVung1()` + về home.
- Admin bật/tắt: tab **Event** → chọn loại (+ vùng với `treasure_land`) → tick user → "Bật/Tắt cho user đã chọn"
  → `POST /admin/api/event {type, region?, userIds[], on}`. Route bump `configV` nên app thấy ngay ở ping 15s.
- Server chặn cả action: `applyAction` trả lỗi `Sự kiện chưa mở cho tài khoản này` nếu không có `events.treasure_land.on`
  (cả `scripts/local-state.mjs` lẫn `worker/worker.js`). Client không tự bật được.
- Hết event: admin bấm Tắt. Điểm đã cộng giữ nguyên; `state.regions` giữ nguyên để bật lại là chơi tiếp.
- Mở vùng kế tiếp: thêm id vào `events.treasure_land.data.regions` (ví dụ `v2`) — cùng đường admin, UI đọc vùng từ server.

## 6. Kiến trúc kỹ thuật (ĐÃ LÀM — đọc để hiểu, không phải làm lại)

### 6.1 three.js: nạp lười, KHÔNG bundle

- `index.html` có `<script type="importmap">` trỏ `three` + `three/addons/` tới jsDelivr `0.170.0`. Importmap không tải gì cả; nó chỉ để OrbitControls phân giải `import ... from 'three'`.
- `js/vung1.js` tự `import()` three.js khi được mount.
- **Ràng buộc:** `scripts/build-legacy.mjs` chặn mọi `import(` trong bundle legacy ⇒ `js/app.js` KHÔNG được chứa `import()`. Vì vậy app chèn `<script type="module" src="./js/vung1-boot.js">` bằng DOM. WebView cũ bỏ qua thẻ `type="module"` hoàn toàn.
- **Thiếu importmap thì OrbitControls chết** với `Failed to resolve module specifier "three"` (đã gặp thật).

### 6.2 File

| File | Vai trò |
|---|---|
| `js/vung1-data.js` | 6 địa danh: tên, toạ độ, câu chuyện + nguồn, tranh. Script thường, gán `window.VUNG1_DATA`. |
| `js/vung1-pool.js` | **Sinh tự động** — 144 câu hỏi xoay vòng (24/địa danh) + hàm rút bộ theo seed. Chạy `node scripts/gen-vung1-pool.mjs`. |
| `scripts/vung1-pool.mjs` | Bản server của pool trên, cùng generator sinh ra. Server chấm bằng đúng bộ này. |
| `js/vung1.js` | Bản 3D. `export function mountVung1(root, hooks)` → trả `{start, stop, back}`. Đọc `window.VUNG1_DATA`. |
| `js/vung1-boot.js` | Cầu nối module: `import './vung1-data.js'` + `import { mountVung1 }`, đọc `window.__vung1Hooks`, mount vào `#vung1-root`, đặt `window.__vung1Handle` + `window.__vung1Ready`. |
| `js/vung1-lite.js` | Bản 2D ES5 cho máy không chạy WebGL / không có module / CDN bị chặn. `window.mountVung1Lite(root, hooks)` → `{start, stop, back}`. |
| `css/vung1.css` | Style bản đồ, sheet đố/truyện/tranh, `.region-*` cho map tổng, `.v1-lite` cho bản 2D, và `body.is-map` ẩn topbar/nav. **MỌI selector phải nằm dưới `.vung1-root` / `.map-world` / `.region-*` / `.v1-lite` / `#screen-map` / `body.is-map`** — file nạp toàn cục, selector trần sẽ đè cả app. |
| `docs/EVENT-REGIONS-PLAN.md` | File này. |

### 6.3 Tích hợp trong app (đã xong)

`index.html`
- `<script type="importmap">` trong `<head>`.
- `<link rel="stylesheet" href="./css/vung1.css">`.
- `#screen-map` chứa `#map-world` (map tổng) và `#vung1-root` (bản đồ vùng, `hidden`). **Không có nút nav.**
  Chỉ vào được qua thẻ event ở trang chủ (chỉ hiện khi server đã bật cho user).

`js/app.js`
- `screens` có `'map'`.
- `show()`: **không** xoá `innerHTML` của `#screen-map` (dựng WebGL đắt); rời `'map'` thì `stop()` vòng vẽ + gỡ `body.is-map`.
- `render()` → `renderMap()`: vẽ 6 card, vùng chưa mở chỉ là khung 🔒 (không tên, không ảnh).
- `eventOpen()` = `!!getState().events?.treasure_land?.on`; `eventRegionOpen(id)` = `!!...data?.regions?.[id]`.
  `renderMap` đọc `getState().events` (không còn hằng `OPEN_REGIONS`).
- `eventHomeCard()` vẽ thẻ vào event ở trang chủ, chỉ khi `eventOpen()`.
- `checkEventNews()` tra bảng `EVENT_NEWS` theo loại (thêm loại mới = thêm 1 dòng), báo popup 1 lần/user
  qua `state.eventSeen` + action `ackEvent`.
- `openVung1()`: đặt `window.__vung1Hooks = {uid, regions, back, award}` → nếu đã có handle thì `start()`; không có module → `openVung1Lite()`; còn lại chèn `vung1-boot.js`, 8s chưa `__vung1Ready` thì chuyển bản nhẹ.
- `leaveVung1()`: `stop()`, gỡ `is-map`, hiện lại `#map-world`.
- `openVung1Lite()`: nạp `vung1-data.js` → `vung1-lite.js` → mount; lỗi thì toast + về map (không kẹt màn trắng).

`js/store.js`
- `state.regions = {}` + `state.events = {}` trong default state; `applyServer` copy `server.regions`, `server.events`,
  `server.eventSeen`, `server.regionTry`.

### 6.4 Server — action `region` (đã xong, cả 2 nơi)

`scripts/local-state.mjs` (server thật đang chạy ở cổng 8787) và `worker/worker.js`:

```js
REGION_V1 = { sondoong:8, sapa:7, thanhho:6, ghenh:5, babie:6, bautrang:5 };
// a.type === 'region', kind = 'story' | 'painting'
// painting: +20, khoá landmarkId+'painting', không cần câu hỏi.
// story  : client gửi a.answers = { câuId: chỉ số đáp án đã chọn }.
//          Server rút LẠI ĐÚNG bộ câu của lượt này: regionSet(userId, id, state.regionTry[id]).
//          Lệch bộ -> "Bộ câu trả lời không khớp lượt chơi này".
//          correct >= passMark(total) (ceil 70%) -> rec.story = ts, +30;
//          trượt -> regionTry[id]++ (lượt sau bộ câu khác), không cộng điểm.
```

- Bộ câu sinh bằng `scripts/gen-vung1-pool.mjs` → `js/vung1-pool.js` (client) + `scripts/vung1-pool.mjs` (server).
  **Hai file phải sinh cùng lúc**; thuật toán seed/shuffle nằm trong generator, đừng sửa tay 1 bên.
- `worker/worker.js` KHÔNG có ngân hàng câu hỏi nên từ chối `kind:'story'` ("cần server local"), chỉ nhận painting.
- Admin bật event: `POST /admin/api/event {type, region?, userIds[], on}` → `events[type]` (với `treasure_land` là
  `data.regions[region]`) + bump `configV`. Bật hết vùng cuối cùng bị tắt thì bỏ hẳn loại khỏi state.
- Migrate: `state.event = {v1: ts}` cũ → `events.treasure_land` lúc `readState`; server ghi lại đĩa 1 lần khi boot.
- Thông báo mở event 1 lần/user: server giữ `state.eventSeen` (action `ackEvent`), app so `getState().eventSeen`.

### 6.5 Fallback máy cũ

Ba đường dẫn tới bản 2D, đều đã test:
1. `!('noModule' in script)` (WebView không hiểu module) → `openVung1Lite()` ngay.
2. `<script type="module">` báo `onerror` → `openVung1Lite()`.
3. 8 giây không có `window.__vung1Ready` (mạng chặn cdn.jsdelivr.net) → `openVung1Lite()`.

Bản 2D dùng đúng `vung1-data.js`, đố + câu chuyện + cộng điểm y như bản 3D, chỉ không có 3D và không có tranh vẽ.

### 6.6 Service worker

- `SHELL` += `./css/vung1.css`, `./js/vung1.js`, `./js/vung1-boot.js`, `./js/vung1-data.js`, `./js/vung1-lite.js`.
- **Không** thêm three.js (CDN).
- Sau mọi lần đổi file shell: `node scripts/stamp-sw.mjs` (sinh `CACHE` theo hash + `version.json`).

## 7. Trạng thái (cập nhật 2026-12-08 tối) — vùng 1, 2, 3 ĐÃ COMMIT + ĐÃ LÊN PROD

Ba vùng đã commit và deploy (hash local = hash prod cho `js/app.js`, `js/vung-data.js`,
`js/vung1.js`, `js/vung1-pool.js`, `sw.js`, `version.json`). Bảng đo gốc của vùng 1:

Đã test trên Chrome thật, phục vụ qua `python3 -m http.server 8901`:

| Hạng mục | Kết quả |
|---|---|
| Map tổng 390 / 412 | 6 card, 1 mở + 5 khoá, **không lộ tên/ảnh vùng khoá**, tràn ngang 0 |
| Vào vùng 1 (3D) | 6 địa danh, 209–215 draw call, 42k tam giác |
| FPS 390×844 DPR2 | p50 13,3 ms · p95 13,8 ms (cổng 22 ms) |
| FPS 412×915 | p50 15,4 ms · p95 16,4 ms |
| Tràn ngang khi mở đố / truyện / tranh | 0 ở cả hai cỡ |
| Giải 8 câu Sơn Đoòng → câu chuyện | mở đúng, có nguồn hiển thị |
| Ghép tranh → nhận quà | hiện `+20 điểm · Bộ xếp hình Lego (550đ)` |
| Cộng điểm qua server | `award()` gọi `action {type:'region'}` đúng; server 300/vùng; gọi lại 0 |
| Rời màn → vòng vẽ | `frame` đứng yên (0 frame/700ms), quay lại thì chạy tiếp, KHÔNG dựng lại WebGL |
| Bản 2D (giả lập boot lỗi) | hiện danh sách 6 địa danh, giải đố, mở truyện, cộng điểm đúng |
| Bản 2D boot lỗi hoàn toàn | toast + về map tổng, không kẹt trắng |
| `npm run build` + `npm test` | pass 8/8, `app.legacy.js` 509,2 KB, không còn `import(` |

`npm run build` + `npm test` pass. Ba vùng đã push và lên prod.

### 7.1 Sửa sau lỗi `ffc8a4e` (2026-12-08)

| Việc | Trạng thái |
|---|---|
| CSS rò rỉ đè UI các màn khác | **đã sửa**: bọc toàn bộ dưới `.vung1-root`, bỏ `:root`/`*`/`h1..b` trần, đổi tên keyframes. Đo computed style 6 màn (home/practice/missions/rewards/profile/collection) ở 390 và 412 trước (worktree `ffc8a4e^`) và sau: **0 khác biệt**, tràn ngang 0 |
| Bỏ menu/tab Bản đồ | **đã sửa**: xoá `data-nav="map"`; nav còn 6 mục |
| Event do server bật theo user | **đã sửa**: `state.events` theo loại, tab Event chọn loại + user, chặn action ở server (local + worker), app không thấy gì khi tắt |
| Bản 2D cũng bị chặn như bản 3D | **đã sửa**: cùng `hooks.award` → server từ chối nếu event tắt |
| Test | 3D mở/đóng, 2D fallback, award 30 → lặp 0, tắt event thì award báo lỗi + XP không đổi, `@map` gõ tay bị đá về home, admin tắt giữa chừng → tự về home. `npm test` pass |

## 8. Việc còn lại

1. `npm test` + health check bot (`learn-earn-bot` skill) rồi commit theo **đường dẫn cụ thể**:
   `css/vung1.css js/vung1.js js/vung1-boot.js js/vung1-data.js js/vung1-lite.js index.html js/app.js js/store.js js/app.legacy.js sw.js version.json scripts/local-state.mjs worker/worker.js docs/EVENT-REGIONS-PLAN.md`
2. `admin/index.html` + `admin/admin.js` (bộ lọc user) — xong, đã duyệt ảnh, push riêng được.
3. **Restart server local** để nạp `scripts/local-state.mjs` mới (action `region` mới có hiệu lực sau restart).
4. **Deploy worker** `worker/worker.js` (nếu dùng lại Cloudflare thay server local) để action `region` chạy ở đó.
5. Vùng 2–6: research bí mật thật trước, dựng theo đúng cấu trúc vùng 1.
6. Mở khoá vùng theo tiến độ: hiện là hằng `OPEN_REGIONS`; bước sau chuyển sang `config.regions` trong KV trả qua `/state`.

## 9. Bẫy đã gặp (đừng lặp lại)

- `build-legacy.mjs` fail nếu `js/app.js` có `import(` → chèn thẻ `<script type="module">` bằng DOM.
- `show()` xoá `innerHTML` màn không active → phải loại `'map'`, và phải gọi `stop()` khi rời.
- Thiếu importmap → OrbitControls chết. Đã thêm.
- `renderer.setAnimationLoop(null)` khi rời màn; `boot()` chạy bất đồng bộ nên có cờ `wantLoop` để không tự bật lại.
- Màn Bản đồ `position:fixed` phủ lên topbar/nav → `body.is-map` ẩn chúng; nhớ gỡ class khi rời.
- **ĐÃ TỪNG VỠ UI CẢ APP (commit `ffc8a4e`)**: `css/vung1.css` để selector trần `:root{--gold…}`, `*`, `h1,h2,h3,b`, `.card`, `.btn`, `.chip`, `.story`, `.treasure`, `.loading`, `.tip`… File được `<link>` toàn cục nên chúng đè `css/style.css`: mọi `.card` thành nền tím đậm viền vàng, chữ đậm đổi font, token màu bị thay. Đã bọc hết dưới `.vung1-root`, đổi `@keyframes spin`→`v1spin`, `isup`→`v1isup`, token đổi thành biến cục bộ trên `.vung1-root`. Thêm scope mới thì kiểm bằng:
  `grep -nE "^[^ \t/*@}][^{]*\{" css/vung1.css` — chỉ được ra `.vung1-root…`, `.map-world`, `.region-…`, `.v1-lite`, `#screen-map`, `body.is-map`, `@media`.
- Event phải **server-quyết định theo user** (`state.events[loại]`), không dùng hằng client. Không có nút menu cho event.
- Mọi id trong vùng 1 đã prefix `v1-` (đã kiểm không trùng id với app).
- Đừng patch khối `LANDMARKS` bằng regex (từng làm hỏng file); giờ khối đó nằm trong `js/vung1-data.js` và sinh bằng script.
- Đừng chạy server test thứ 2 trùng bot token (Telegram `Conflict: terminated by other getUpdates`).

### 7.2 Sửa vòng 2 theo phản hồi sếp (2026-12-08, chưa push)

| Việc | Trạng thái |
|---|---|
| Thông báo khi event mở | **xong**: popup `<dialog>` kiểu khuyến mãi, server giữ `eventSeen` + action `ackEvent`, mỗi user 1 lần |
| Bộ câu xoay vòng | **xong**: pool 144 câu sinh từ `js/content-*.js`; seed `userId\|địa danh\|lượt`; client và server rút cùng bộ |
| Nút Quay lại trong vùng + khung đố | **xong**: `#v1-q-back` (góc trên trái), `#v1-p-back`, nút back tổng |
| Hỏi AI ngay tại câu | **xong**: `hooks.askAI` → `askAI(item, subject)` của app, môn theo địa danh |
| Trả lời 1 mạch + Tiếp | **xong**: chốt đáp án là khoá lựa chọn, hiện ✓/✗ + đáp án + giải thích + Hỏi AI + Tiếp |
| Ngưỡng qua ải | **70%** (`passMark = ceil(n*0.7)`): 8→6, 7→5, 6→5, 5→4. Trượt: thông báo + Chơi lại, bộ câu mới |
| Popup xác nhận vào địa danh | **xong**: `<dialog class="v1-confirm">` trong `.vung1-root` (3D), màn confirm riêng (2D) |
| Danh sách vùng | **xong**: 6 vùng; vùng 2–4 hiện tên + disabled; vùng 5–6 chỉ 🔒. ~~Mở dần theo vùng trước đã xong~~ → **đã đổi**: chỉ phụ thuộc admin bật (xem 7.4) |

- Lỗi đã bắt khi test: reload giữa lượt làm bộ câu lệch server vì `tries` chỉ ở server →
  `mountVung1` đọc `hooks.tries` và `award` trả kèm `tries`; `finishRound` dùng số của server.
- Test: `node scripts/region-selftest.mjs` (đã nằm trong `npm test`).

### 7.3 Tổng quát hoá theo loại event (2026-12-08, commit `0e9a4c5`, chưa push)

"Vùng đất báu vật" chỉ là loại event ĐẦU TIÊN. Đã đổi schema để loại mới không phải sửa schema:

| Việc | Trạng thái |
|---|---|
| Schema | `state.events = { <loại>: { on: ts, data: {...} } }` thay `state.event`. Danh mục loại: `EVENT_TYPES` trong `scripts/local-state.mjs` |
| Migration | `state.event = {v1: ts}` → `events.treasure_land`; `readState` migrate khi đọc, server ghi lại đĩa 1 lần lúc boot. Dữ liệu thật của user chính giữ nguyên số vàng, `events.treasure_land.data.regions.v1` đúng |
| Admin | Tab **Event**: chọn loại (kèm số user đang bật) → chọn vùng (danh sách do server trả) → tick user → Bật/Tắt. Payload `{type, region?, userIds[], on}` |
| Client | `eventOpen(type)`, `eventRegionOpen(id)`, popup `EVENT_NEWS[type]` — thêm loại = thêm 1 dòng bảng + 1 nhánh render |
| Test | `region-selftest` (ngưỡng, xoay bộ, chống tự chế đáp án, idempotent, migrate), `admin-actions-selftest` (thiếu/loại lạ/vùng lạ bị chặn, bật 2 user, tắt hết vùng → bỏ loại), browser: popup + map + admin Event tab |

### 7.4 Vùng 3 + đổi cổng mở vùng (2026-12-08 tối)

| Việc | Trạng thái |
|---|---|
| Dữ liệu vùng 3 | `js/vung-data.js` → `VUNG_REGIONS.v3`, 5 địa danh, mỗi `secret` có `src` Wikipedia và chỉ dùng số liệu có trong câu gốc |
| Pool vùng 3 | `scripts/gen-vung1-pool.mjs` PLAN += 5 id; sinh lại 2 file (24 câu/địa danh, 120 câu vùng 3) |
| `regionOf` | bỏ nhánh `startsWith('v2')` → đọc tiền tố `vN` bằng regex, tự đúng cho v3..v6 |
| Server | `REGION_PIECES` (local-state) và `REGION_PIECES`+`regionOfId` (worker) thêm 5 id vùng 3. Worker kiểm vùng theo `regionOfId(id)` thay vì `v2 ? v2 : v1` |
| Admin | `REGIONS_FOR_TYPE.treasure_land = ['v1','v2','v3']` → tab Event tự hiện "Vùng 3" |
| 3D | `js/vung1.js`: 5 hàm dựng (`buildCuChi`, `buildQuangTri`, `buildDongLoc`, `buildLongBien`, `buildPacBo`), theme `v3` (cỏ khô, đất đỏ, tre), cảnh nền `buildSceneryThep` |
| Bản 2D | dùng chung `js/vung-data.js` + pool, không phải sửa `js/vung1-lite.js` |
| **Cổng mở vùng** | **đổi**: `regionUnlocked` giờ chỉ = admin đã bật vùng đó VÀ vùng có dữ liệu địa danh. Bỏ điều kiện "phải xong vùng trước" để admin tự quyết thứ tự mở và mở nhiều vùng cùng lúc |
| Card vùng | vùng chưa có dữ liệu (v4–v6) → 🔒 "Vùng này đang được dựng"; có dữ liệu nhưng admin chưa bật → hiện tên + "Admin chưa mở vùng này" (không bấm được) |
| Test | `region-selftest` thêm case vùng 3 (chặn story+painting khi chưa mở, mở thì +30/+20, tắt event thì chặn) và test đối chiếu `REGION_PIECES` ↔ pool (không lệch số mảnh, không id mồ côi). `npm test` pass |
| Trình duyệt | Chrome thật, server test riêng cổng 8902 + dữ liệu tạm: card vùng 3 mở, vào 3D 404 draw call / 16,1k tam giác, bấm Củ Chi → popup xác nhận → câu hỏi thật ("Giá trị của sin 30° là?"), tràn ngang 0 ở 390×844 |
