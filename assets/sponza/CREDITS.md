# CREDITS — tài nguyên bên thứ ba

Cập nhật: 2026-12-10

## Cảnh Sponza (`assets/sponza/Sponza.glb`)

Mô hình: **Sponza** — Crytek.
Nguồn: Khronos glTF Sample Assets — https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/Sponza
Giấy phép mô hình: **CC BY 3.0** — https://creativecommons.org/licenses/by/3.0/

Bản trong repo đã được xử lý lại bằng `@gltf-transform/cli`:
- texture thu về WebP 256 px (từ ~52.7 MB xuống 2.5 MB)
- hình học nén meshopt (`EXT_meshopt_compression`)
- giữ nguyên hình dáng, tỉ lệ, UV, tên material
Đây là bản biến đổi của tác phẩm gốc, vẫn theo CC BY 3.0.

## three.js (mã thư viện, nạp từ CDN)

three.js r186 — MIT License — https://github.com/mrdoob/three.js

Các module dùng trực tiếp: `FirstPersonControls`, `GLTFLoader`, `MeshoptDecoder`,
`Sky`, `SunLight`, `LightProbeGridWebGL` (nạp qua importmap từ jsDelivr).

## Địa hình DEM (`docs/tex/*_dem.json`)

**AWS Terrain Tiles** (`elevation-tiles-prod`, định dạng terrarium) — Mapzen / AWS Open Data.
Nguồn: https://registry.opendata.aws/terrain-tiles/
Giấy phép: **CC0 1.0** (public domain).

## Ảnh vệ tinh Trái Đất (`docs/tex/earth_color.jpg`, `earth_clouds.png`)

NASA Blue Marble, phân phối kèm three.js examples
(`examples/textures/planets/earth_atmos_2048.jpg`, `earth_clouds_1024.png`).
Nguồn gốc ảnh: NASA Earth Observatory (public domain); bản phân phối trong three.js theo MIT.

## Texture đá (`docs/tex/rock030_*.jpg`)

ambientCG — **Rock030** — CC0 1.0 — https://ambientcg.com/view?id=Rock030
