// Dữ liệu các vùng đất của event "Vùng đất báu vật" — NGUỒN DUY NHẤT, dùng chung cho bản 3D
// (js/vung1.js) và bản 2D cho máy cũ (js/vung1-lite.js). Script thường để máy cũ nạp được.
// Thêm vùng mới: thêm một khoá dưới đây + khai mảnh ghép ở REGION_PIECES (scripts/local-state.mjs)
// + viết hàm dựng hình trong js/vung1.js. KHÔNG phải đổi schema state.
// Câu đố KHÔNG nằm ở đây: bộ xoay vòng do scripts/gen-vung1-pool.mjs sinh (qs chỉ là dự phòng).
window.VUNG_REGIONS = {
  v1: {
    id: 'v1', name: 'Đất Việt Huyền Ký',
    tagline: 'Kéo xoay · chụm 2 ngón zoom · chạm địa danh để giải đố',
    scenery: 'dat-viet',   // js/vung1.js dựng cảnh núi đá vôi phủ rừng + hồ + biển + đồi cát
    landmarks: [
{
  id:'sondoong', name:'Hang Sơn Đoòng', style:'HÙNG VĨ', accent:'#7FE0FF',
  x:-10, z:-13.5, pad:5.9, pieces:8, sub:'math',
  subLabel:'TOÁN', subIcon:'📐',
  paintingNote:'Bức tranh vẽ hang lúc hai giếng trời cùng chiếu nắng xuống khu rừng non.',
  secret:'Năm 1991, anh Hồ Khanh vào rừng trú mưa, tình cờ thấy cửa hang rồi <b>quên mất đường về</b>. Mười tám năm sau ông mới tìm lại được. Khi đoàn hang động Anh đo, hang dài ~9 km, có chỗ cao hơn 200 m — lọt cả toà nhà 40 tầng, lớn hơn hang Deer của Malaysia vốn giữ kỷ lục trước đó. Bên trong có sông ngầm 2,5 km và một khu rừng nguyên sinh mọc dưới hai giếng trời, dân địa phương gọi là <b>“vườn Adam”</b>.',
  src:'vi.wikipedia.org/wiki/Hang_Sơn_Đoòng',
  treasure:{ic:'💡', txt:'<b>+30 điểm</b> và 1 vé mở hộp bí ẩn'},
  qs:[
    {q:'Giải hệ {2x + y = 7; x − y = 2}. Tìm x.', a:['2','3','4','5'], i:1, why:'Từ x − y = 2 suy ra y = x − 2. Thay vào: 2x + x − 2 = 7 → 3x = 9 → x = 3.'},
    {q:'Đường thẳng cách tâm 5, bán kính 4. Đường thẳng đó?', a:['cắt đường tròn','tiếp xúc','không cắt','nằm trong'], i:2, why:'Khoảng cách 5 > bán kính 4 nên không cắt.'},
    {q:'Parabol y = −x² + 4x có bề lõm?', a:['Lên','Xuống','Ngang','Không xác định'], i:1, why:'a = −1 < 0 nên parabol lõm xuống.'},
    {q:'Tích bốn số hạng 1; 2; 4; 8 bằng?', a:['15','16','32','64'], i:3, why:'1·2·4·8 = 64.'},
    {q:'Phương trình 0x = 4 có bao nhiêu nghiệm?', a:['0','1','2','Vô số'], i:0, why:'0x luôn bằng 0, không thể bằng 4 nên vô nghiệm.'},
    {q:'Giải phương trình √(3x − 2) = x − 2.', a:['x = 1','x = 2','x = 4','x = 6'], i:3, why:'Cần x ≥ 2. Bình phương: 3x − 2 = (x − 2)² → x = 1 hoặc 6; x = 1 bị loại, x = 6 thỏa mãn.'},
    {q:'Trên đường tròn (O), góc nội tiếp chắn cung AB đo 130°. Góc đó bằng?', a:['50°','65°','130°','260°'], i:1, why:'Góc nội tiếp bằng nửa số đo cung: 130°/2 = 65°.'},
    {q:'Điểm kiểm tra của 5 học sinh: 7; 8; 8; 9; 8. Điểm mốt là?', a:['7','8','9','8,5'], i:1, why:'Điểm 8 xuất hiện 3 lần, nhiều nhất → mốt là 8.'}
  ],
},
{
  id:'sapa', name:'Bãi Đá Cổ Sa Pa', style:'BÍ ẨN', accent:'#C7A8FF',
  x:10, z:-13.5, pad:5, pieces:7, sub:'physics',
  subLabel:'VẬT LÝ', subIcon:'⚡',
  paintingNote:'Bức tranh vẽ bãi đá khi những hình khắc còn rõ — trước khi mưa bào mòn thêm.',
  secret:'Hơn 200 khối đá khắc hình bậc thang, đường dẫn và vòng tròn như mặt trời, phát hiện năm 1925 nhưng <b>gần một thế kỷ sau vẫn chưa ai giải mã</b>. Người H’Mông gọi đó là “cuốn sách của tổ tiên”. Giả thuyết “người H’Mông khắc” bị loại vì họ chỉ đến Đông Dương khoảng thế kỷ 17–18, muộn hơn tuổi dự đoán của các hình. Năm 1997 Việt Nam trình UNESCO công nhận nhưng bị từ chối — và mưa vẫn đang bào mòn các hình khắc mỗi năm.',
  src:'vi.wikipedia.org/wiki/Bãi_đá_cổ_Sa_Pa',
  treasure:{ic:'🎨', txt:'<b>+30 điểm</b> và bộ sticker bí ẩn'},
  qs:[
    {q:'Đun 1 kg nước từ 20 °C lên 100 °C cần bao nhiêu nhiệt lượng? (c = 4200 J/(kg·K))', a:['84 000 J','336 000 J','42 000 J','4 200 J'], i:1, why:'Q = 1·4200·(100 − 20) = 336 000 J.'},
    {q:'Vật liệu nào cách nhiệt tốt hơn?', a:['Đồng','Nhôm','Xốp','Sắt'], i:2, why:'Xốp chứa nhiều không khí nên dẫn nhiệt kém, dùng làm cách nhiệt.'},
    {q:'Lực đàn hồi xuất hiện khi nào?', a:['Vật đứng yên','Vật bị biến dạng','Vật không có khối lượng','Vật ở chân không'], i:1, why:'Lò xo, dây chun bị biến dạng thì sinh lực đàn hồi.'},
    {q:'Điện mặt trời chuyển hóa năng lượng gì thành điện năng?', a:['Quang năng','Nhiệt năng','Cơ năng','Hóa năng'], i:0, why:'Tấm pin quang điện hấp thụ ánh sáng và sinh điện trực tiếp.'},
    {q:'Dây đồng giữ nguyên tiết diện nhưng dài gấp đôi. Điện trở thay đổi thế nào?', a:['Giảm còn một nửa','Tăng gấp đôi','Không thay đổi','Tăng gấp bốn'], i:1, why:'R tỉ lệ thuận với chiều dài L.'},
    {q:'Giữ nguyên hợp lực, tăng khối lượng vật lên gấp đôi thì gia tốc?', a:['Tăng gấp đôi','Giảm còn một nửa','Không đổi','Tăng gấp bốn'], i:1, why:'a = F/m nên khi m tăng gấp đôi thì a giảm một nửa.'},
    {q:'Đèn 12 V – 24 W sáng bình thường. Điện trở của đèn lúc đó là?', a:['2 Ω','6 Ω','12 Ω','24 Ω'], i:1, why:'R = U²/P = 144/24 = 6 Ω.'}
  ],
},
{
  id:'thanhho', name:'Thành Nhà Hồ', style:'KHÓ TIN', accent:'#FFC86B',
  x:-10, z:1.5, pad:5.2, pieces:6, sub:'math',
  subLabel:'TOÁN', subIcon:'📐',
  paintingNote:'Bức tranh vẽ bức thành lúc mới xong, ba tháng sau khi khởi công.',
  secret:'Bức thành đá khổng lồ dài gần 900 m mỗi cạnh được xây xong chỉ trong <b>khoảng 3 tháng</b> năm 1397. Đá nặng 10–16 tấn mỗi khối, khối lớn nhất 26,7 tấn, phiến cổng nam dài tới 7 m — xếp khít <b>không dùng một chút vữa nào</b>. Không một tài liệu nào ghi lại họ đã cắt, chở và nâng đá bằng cách gì. Đây là thành đá duy nhất còn nguyên kiểu này ở Đông Nam Á.',
  src:'vi.wikipedia.org/wiki/Thành_nhà_Hồ',
  treasure:{ic:'🔑', txt:'<b>+30 điểm</b> và móc khoá đá'},
  qs:[
    {q:'Hai đường thẳng song song thì hệ tương ứng có?', a:['1 nghiệm','vô số nghiệm','không nghiệm','2 nghiệm'], i:2, why:'Hai đường thẳng song song không cắt nhau nên hệ vô nghiệm.'},
    {q:'Theo Viète, tổng nghiệm của 2x² − 6x + 3 = 0 là?', a:['3','−3','6','1,5'], i:0, why:'x₁ + x₂ = −b/a = 6/2 = 3.'},
    {q:'Tịnh tiến theo vectơ (2; −1), điểm A(3; 5) thành?', a:['(5; 4)','(1; 6)','(5; 6)','(1; 4)'], i:0, why:'Cộng tọa độ: (3 + 2 ; 5 − 1) = (5; 4).'},
    {q:'Giải (x + 1)/2 = (2x − 1)/3.', a:['x = 3','x = 4','x = 5','x = 6'], i:2, why:'Nhân chéo: 3(x + 1) = 2(2x − 1) → 3x + 3 = 4x − 2 → x = 5.'},
    {q:'Tam thức 2x² − 3x + 5 có dấu gì với mọi x?', a:['Luôn dương','Luôn âm','Đổi dấu','Bằng 0 tại hai điểm'], i:0, why:'Δ = 9 − 40 < 0 và a = 2 > 0 nên tam thức luôn dương.'},
    {q:'Hệ {3x + y = 10; x − y = 2} có nghiệm là?', a:['(2; 4)','(3; 1)','(4; 2)','(1; 3)'], i:1, why:'Cộng hai phương trình: 4x = 12 → x = 3, suy ra y = 1.'}
  ],
},
{
  id:'ghenh', name:'Gành Đá Đĩa', style:'KỲ ẢO', accent:'#5AE0C8',
  x:10, z:1.5, pad:5.4, pieces:5, sub:'physics',
  subLabel:'VẬT LÝ', subIcon:'⚡',
  paintingNote:'Bức tranh vẽ gành đá khi nham thạch vừa nguội, trước khi sóng bẻ thành từng lát.',
  secret:'Hàng nghìn cột bazan lục giác xếp lớp như chồng đĩa, do dung nham núi lửa nguội co lại nứt thành cột, rồi sóng biển bẻ ngang qua hàng triệu năm. Cả thế giới chỉ có vài nơi cùng dạng: Giant’s Causeway (Ireland), Fingal’s Cave (Scotland), Jusangjeolli (Hàn Quốc). Ngư dân kể đó là <b>“mâm cỗ của thần biển để lại”</b>; ngay rìa gành có miếu thờ Cá Ông dựng từ thời Tự Đức. Gành được công nhận di tích quốc gia đặc biệt năm 2020.',
  src:'vi.wikipedia.org/wiki/Gành_Đá_Đĩa',
  treasure:{ic:'🔖', txt:'<b>+30 điểm</b> và bộ bookmark'},
  qs:[
    {q:'Đơn vị đo cường độ dòng điện là?', a:['Vôn','Ampe','Ôm','Oát'], i:1, why:'Cường độ dòng điện đo bằng ampe (A).'},
    {q:'(Nâng cao) Điện trở trong r càng lớn thì với cùng E và R, dòng điện?', a:['Càng lớn','Càng nhỏ','Không đổi','Bằng không'], i:1, why:'Tổng điện trở R + r tăng nên I giảm.'},
    {q:'Để tăng dòng cảm ứng trong máy phát có thể?', a:['Quay chậm hơn','Tăng tốc độ quay','Giảm số vòng dây','Bỏ nam châm'], i:1, why:'Tốc độ quay lớn làm từ thông biến thiên nhanh hơn, sinh dòng lớn hơn.'},
    {q:'Trong mạch nối tiếp, điện áp tổng bằng gì?', a:['Hiệu điện thế trên một điện trở','Tổng các điện áp thành phần','Hiệu các điện áp thành phần','Dòng điện nhân thời gian'], i:1, why:'Tổng độ giảm điện thế dọc mạch bằng điện áp nguồn.'},
    {q:'Làm thế nào để tăng từ tính của nam châm điện?', a:['Giảm số vòng cuộn dây','Tăng dòng điện qua cuộn dây','Ngắt dòng điện qua cuộn','Thay dây đồng bằng dây nhựa'], i:1, why:'Từ trường tỉ lệ với số vòng dây và cường độ dòng điện.'}
  ],
},
{
  id:'babie', name:'Hồ Ba Bể', style:'THƠ MỘNG', accent:'#6FD6A0',
  x:-10, z:16, pad:5.8, pieces:6, sub:'english',
  subLabel:'TIẾNG ANH', subIcon:'🔤',
  paintingNote:'Bức tranh vẽ hồ Ba Bể lúc chưa có lũ — bản đồ cổ gọi là “ba cái hồ”.',
  secret:'Truyền thuyết Tày kể một bà giao long hoá thành người ăn mày đi thử lòng dân làng trong ngày lễ; <b>chỉ một bà goá nghèo cho ăn</b>. Bà dặn rắc tro quanh nhà và cho hai vỏ trấu thành thuyền. Đêm đó lũ dâng, cả làng chìm thành ba hồ; hòn đảo giữa hồ mang tên <b>“Bà Góa”</b>. Thật ra hồ hình thành hơn 200 triệu năm trước, là hồ nước ngọt tự nhiên lớn nhất Việt Nam, dài 8 km, là vườn di sản ASEAN từ 2004.',
  src:'vi.wikipedia.org/wiki/Hồ_Ba_Bể',
  treasure:{ic:'🧋', txt:'<b>+30 điểm</b> và một ly trà sữa size L'},
  qs:[
    {q:'Từ boxes có âm -s đọc là?', a:['/s/','/z/','/ɪz/','/d/'], i:2, why:'Sau /s/, /z/, /tʃ/, /dʒ/ thì -s đọc /ɪz/: boxES.'},
    {q:'My house is twice ___ yours.', a:['as big as','bigger','as big','more big'], i:0, why:'Gấp đôi → twice as big as.'},
    {q:'The lights are on. She ___ be at home.', a:['must','must not','may','can not'], i:0, why:'Đèn sáng là bằng chứng mạnh → must be.'},
    {q:'This exercise is ___ than the previous one.', a:['easy','easier','easiest','more easier'], i:1, why:'easy là tính từ ngắn → easier than; không viết more easier.'},
    {q:'He works as a ___ in a large company.', a:['employ','employee','employment','employer'], i:1, why:'works as + danh từ chỉ người làm thuê → employee.'},
    {q:'Our teacher asked us ___ quiet.', a:['be','to be','being','been'], i:1, why:'Mệnh lệnh gián tiếp → asked us to be quiet.'}
  ],
},
{
  id:'bautrang', name:'Bàu Trắng', style:'LẠ KỲ', accent:'#FFE07A',
  x:10, z:16, pad:5.4, pieces:5, sub:'math',
  subLabel:'TOÁN', subIcon:'📐',
  paintingNote:'Bức tranh vẽ Bàu Trắng trước khi đồi cát chạy ngang chia hồ làm đôi.',
  secret:'Một hồ nước ngọt nằm giữa đồi cát trắng, bị đúng <b>một đồi cát chạy ngang chia đôi</b> thành Bàu Ông và Bàu Bà. Cách nhau một con đê cát mà nước khác hẳn: Bàu Bà rộng hơn, sâu tới 19 m mùa mưa, nước ngọt; Bàu Ông cạn hơn, nước không ngọt bằng. Người Chăm dựng đền thờ nữ thần Yana ở rìa hồ, tin thần mang nước cho người và thú rừng mùa khô.',
  src:'vi.wikipedia.org/wiki/Bàu_Trắng',
  treasure:{ic:'📸', txt:'<b>+30 điểm</b> và album ảnh polaroid'},
  qs:[
    {q:'Giá trị của √25 là bao nhiêu?', a:['4','5','±5','6,25'], i:1, why:'Ký hiệu √ chỉ căn không âm, nên √25 = 5 (−5 cũng là căn bậc hai của 25).'},
    {q:'Giải √x + 2 = 5.', a:['3','7','9','25'], i:2, why:'√x = 3 → x = 9.'},
    {q:'Tam giác ABC có b = c = 5 và góc A = 60°. Cạnh a bằng?', a:['5','6','8','10'], i:0, why:'a² = 25 + 25 − 2·5·5·0,5 = 25 → a = 5.'},
    {q:'Phương trình nào vô nghiệm thực?', a:['x² − 3x + 2 = 0','x² + 2x + 1 = 0','x² + x + 2 = 0','x² − 4 = 0'], i:2, why:'Ở phương trình x² + x + 2 = 0, Δ = 1 − 8 = −7 < 0.'},
    {q:'Dãy 3; 4; 4; 6; 6; 6; 8 có mốt là?', a:['3','4','6','8'], i:2, why:'Giá trị 6 xuất hiện 3 lần, nhiều nhất.'}
  ],
},
    ],
  },
  v2: {
    id: 'v2', name: 'Đá Nghìn Năm',
    tagline: 'Đá vôi, đèo đá, dinh đá, bãi đá — chạm địa danh để giải đố',
    scenery: 'cao-nguyen-da',   // js/vung1.js dựng cảnh núi đá tai mèo + sông Nho Quế + ruộng bậc thang
    landmarks: [

{
  id:'v2dongvan', name:'Cao nguyên đá Đồng Văn', style:'HÙNG VĨ', accent:'#A9D8FF',
  x:-11, z:-8.5, pad:5.2, pieces:7, sub:'math',
  subLabel:'TOÁN', subIcon:'📐',
  secret:'Một cao nguyên đá vôi rộng <b>2.265,7 km²</b>, cao trung bình 1.200–1.400 m, đá có tuổi từ kỷ Devon đến Pecmi và hoá thạch tìm thấy tuổi <b>700–900 triệu năm</b>. Ngày 3/10/2010 nơi đây thành <b>Công viên địa chất toàn cầu UNESCO đầu tiên của Việt Nam</b>. Khoảng 360.000 người, 19 dân tộc cùng sống trên mặt đá. Mùa khô tháng 10–4, nước mưa không chảy trên mặt mà <b>chui hết xuống lòng đá</b> — người ta phải trữ nước trong hốc đá và mái nhà.',
  src:'vi.wikipedia.org/wiki/Cao_nguyên_đá_Đồng_Văn',
  reward:'Áo khoác tuỳ chọn (320đ)',
  paintingNote:'Bức tranh vẽ cao nguyên đá lúc mùa khô, nước còn đọng trong hốc đá.',
  treasure:{ic:'🧣', txt:'<b>+30 điểm</b> và một món đồ ấm'},
  qs:[]},
{
  id:'v2mapileng', name:'Đèo Mã Pí Lèng', style:'KHÓ TIN', accent:'#FFC98A',
  x:11, z:-8.5, pad:5.2, pieces:6, sub:'physics',
  subLabel:'VẬT LÝ', subIcon:'⚡',
  secret:'Con đường đèo men theo vách đá được làm <b>hoàn toàn bằng tay</b>: khởi công 10/9/1959, xong 15/6/1965 — 6 năm, <b>2.946.321 lượt ngày công</b>, đục <b>2.899.638 m³ đá</b>. Đoạn khó nhất là 17 thanh niên “Đội Cơ Dũng” treo mình trên vách đá 11 tháng. Tên gọi theo tiếng H’Mông nghĩa là <b>“sống mũi ngựa”</b>. Một bên đèo là hẻm vực Tu Sản, dưới đáy là sông Nho Quế. Năm 2009 đèo được xếp hạng di tích danh lam thắng cảnh quốc gia.',
  src:'vi.wikipedia.org/wiki/Đèo_Mã_Pí_Lèng',
  reward:'Balo đi học (240đ)',
  paintingNote:'Bức tranh vẽ đèo lúc đoàn thanh niên còn treo mình trên vách đá.',
  treasure:{ic:'🎒', txt:'<b>+30 điểm</b> và một chiếc balo'},
  qs:[]},
{
  id:'v2lungcu', name:'Cột cờ Lũng Cú', style:'THIÊNG LIÊNG', accent:'#FF6B6B',
  x:0, z:2.5, pad:4.6, pieces:5, sub:'math',
  subLabel:'TOÁN', subIcon:'📐',
  secret:'Cột cờ đứng trên đỉnh núi Rồng cao <b>~1.470 m</b>, chỉ cách điểm cực Bắc của Việt Nam <b>3,3 km</b> đường chim bay. Cột hiện tại khánh thành đúng ngày <b>25/9/2010</b>: cao 33,15 m, thân hình bát giác đường kính 3,8 m, chân có 8 phù điêu đá mô phỏng <b>hoa văn trống đồng Đông Sơn</b>, cán cờ 12,9 m và lá cờ rộng <b>54 m²</b> — tượng trưng 54 dân tộc. Muốn lên tới cột phải leo <b>839 bậc đá</b>; gió trên đỉnh mạnh tới mức khoảng một tuần phải thay lá cờ mới.',
  src:'vi.wikipedia.org/wiki/Cột_cờ_Lũng_Cú',
  reward:'Set vòng tay dễ thương (170đ)',
  paintingNote:'Bức tranh vẽ cột cờ lúc lá cờ vừa được thay, đỏ rực trên đỉnh núi Rồng.',
  treasure:{ic:'🎗️', txt:'<b>+30 điểm</b> và một món quà nhỏ'},
  qs:[]},
{
  id:'v2vuong', name:'Dinh thự họ Vương', style:'BÍ ẨN', accent:'#D9B98A',
  x:-10.5, z:12, pad:5.2, pieces:6, sub:'physics',
  subLabel:'VẬT LÝ', subIcon:'⚡',
  secret:'Dinh thự được <b>Vương Chính Đức</b> cho khởi công năm <b>1898</b>, xong năm <b>1907</b>, thợ gốc Nam Định, tốn “15 vạn đồng bạc trắng Đông Dương”. Rộng gần <b>3.000 m²</b> với <b>64 buồng</b>, 4 nhà ngang và 6 nhà dọc, tường đá xanh dày hai tầng, mái ngói đất nung, phía sau có bể nước đá <b>300 m³</b>. Năm 1923 vua Khải Định ban hoành phi “Biên Chính Khả Phong”. Dinh được xếp hạng di tích quốc gia ngày 23/7/1993.',
  src:'vi.wikipedia.org/wiki/Dinh_thự_họ_Vương',
  reward:'Bộ 3 cuốn truyện tranh (210đ)',
  paintingNote:'Bức tranh vẽ dinh thự lúc mới xong, tường đá xanh còn chưa bám rêu.',
  treasure:{ic:'📚', txt:'<b>+30 điểm</b> và một bộ truyện'},
  qs:[]},
{
  id:'v2saphin', name:'Bãi đá Sà Phìn', style:'KỲ ẢO', accent:'#B8C4D8',
  x:10.5, z:12, pad:5.2, pieces:5, sub:'english',
  subLabel:'TIẾNG ANH', subIcon:'🔤',
  secret:'Một bãi đá vôi lởm chởm như <b>mặt trăng</b>: đá tai mèo sắc nhọn, những <b>hố sụt</b> khoét xuống lòng đất và các hang nhỏ giữ lại chút nước hiếm hoi cho mùa khô. Đá vôi bị mưa hoà tan dần qua hàng triệu năm, nước chảy theo vết nứt khoét thành hang rồi sập xuống thành hố — đó là lý do cả vùng đất đá này <b>giữ được rất ít nước</b> dù mưa nhiều. Bãi đá nằm ở xã Sà Phìn, sát biên giới Trung Quốc.',
  src:'vi.wikipedia.org/wiki/Sà_Phìn · Cao_nguyên_đá_Đồng_Văn',
  reward:'Bộ flashcard tự làm (80đ)',
  paintingNote:'Bức tranh vẽ bãi đá lúc hố sụt còn đầy nước mùa mưa.',
  treasure:{ic:'🗂️', txt:'<b>+30 điểm</b> và bộ flashcard'},
  qs:[]},

    ],
  },
  v3: {
    id: 'v3', name: 'Đất Thép',
    tagline: 'Địa đạo, thành cổ, ngã ba, cầu thép, hang núi — chạm địa danh để giải đố',
    scenery: 'dat-thep',   // js/vung1.js dựng cảnh đồi đất đỏ, luỹ tre, ruộng lúa, sương chiến khu
    landmarks: [

{
  id:'v3cuchi', name:'Địa đạo Củ Chi', style:'KHÓ TIN', accent:'#E0A05C',
  x:-11, z:-8.5, pad:5.2, pieces:6, sub:'math',
  subLabel:'TOÁN', subIcon:'📐',
  secret:'Những đường hầm đầu tiên chỉ là đoạn ngắn, đào từ năm <b>1948</b> bởi quân dân hai xã Tân Phú Trung và Phước Vĩnh An. Đến <b>1961–1965</b> các xã phía bắc Củ Chi nối thành tuyến trục, rồi cả vùng thành một hệ thống <b>3 tầng</b>: tầng trên sâu ~3 m, tầng giữa 5–8 m, tầng dưới cùng sâu hơn <b>12 m</b>. Tổng chiều dài toàn tuyến trên <b>200 km</b>, tới 1965 đã đào khoảng 200 km và hiện còn khoảng <b>120 km</b> được bảo vệ. Tầng giữa chống được bom cỡ nhỏ, cả hệ thống chịu được đạn pháo và sức nặng xe tăng. Đây cũng là nơi xuất phát của nhiều mũi tiến công Tết Mậu Thân 1968 vào Sài Gòn.',
  src:'vi.wikipedia.org/wiki/Địa_đạo_Củ_Chi',
  reward:'Bộ vở + bút đẹp (90đ)',
  paintingNote:'Bức tranh vẽ địa đạo lúc mới đào một tầng, miệng hầm còn che lá khô.',
  treasure:{ic:'🕯️', txt:'<b>+30 điểm</b> và một bộ vở bút'},
  qs:[]},
{
  id:'v3quangtri', name:'Thành cổ Quảng Trị', style:'BI TRÁNG', accent:'#D96A5E',
  x:11, z:-8.5, pad:5.2, pieces:5, sub:'physics',
  subLabel:'VẬT LÝ', subIcon:'⚡',
  secret:'Thành được vua <b>Gia Long</b> cho dời đến xã Thạch Hãn năm <b>1809</b>, lúc đầu đắp bằng đất; đến năm <b>1837</b> vua Minh Mạng cho xây lại bằng gạch. Tường thành chu vi hơn <b>2.000 m</b>, cao hơn 4 m, chân dày hơn <b>12 m</b>, thành trổ <b>4 cửa</b> ở bốn phía và bốn góc là 4 pháo đài nhô hẳn ra ngoài. Năm 1972 nơi đây diễn ra trận <b>81 ngày đêm</b>, và tới nay toàn bộ thành cổ gần như bị san phẳng — chỉ còn <b>một cửa hướng Đông</b> tương đối nguyên hình. Thập niên 90 thành được tôn tạo: phục chế vài đoạn tường, làm lại 4 cổng, dựng đài tưởng niệm.',
  src:'vi.wikipedia.org/wiki/Thành_cổ_Quảng_Trị',
  reward:'Truyện tranh (1 cuốn) (80đ)',
  paintingNote:'Bức tranh vẽ thành lúc tường gạch còn đủ bốn cửa, chưa có vết đạn pháo.',
  treasure:{ic:'📕', txt:'<b>+30 điểm</b> và một cuốn truyện tranh'},
  qs:[]},
{
  id:'v3dongloc', name:'Ngã ba Đồng Lộc', style:'XÚC ĐỘNG', accent:'#C9A8E8',
  x:0, z:2.5, pad:4.6, pieces:5, sub:'english',
  subLabel:'TIẾNG ANH', subIcon:'🔤',
  secret:'Ngã ba nằm ở giao điểm <b>quốc lộ 15A và tỉnh lộ 2</b> Hà Tĩnh, đúng chỗ đường mòn Hồ Chí Minh xuyên qua dãy Trường Sơn — vì thế nó thành một trong những trọng yếu điểm bị ném bom nhiều nhất ác liệt nhất. Chiều <b>16 giờ ngày 24/7/1968</b>, một quả bom trúng hầm của tiểu đội thanh niên xung phong: <b>Tiểu đội 4</b> của chị <b>Võ Thị Tần</b> có 12 người, hai người vắng mặt (một đi lấy gỗ về làm hầm, một bị ốm), <b>10 người còn lại ra đường đều hy sinh</b> — người nhỏ tuổi nhất 17, lớn nhất 24. Năm 2013 khu di tích được xếp hạng Di tích quốc gia đặc biệt.',
  src:'vi.wikipedia.org/wiki/Ngã_ba_Đồng_Lộc',
  reward:'Bộ bookmark dễ thương (60đ)',
  paintingNote:'Bức tranh vẽ ngã ba lúc con đường mòn còn in dấu bánh xe đạp thồ.',
  treasure:{ic:'🔖', txt:'<b>+30 điểm</b> và bộ bookmark'},
  qs:[]},
{
  id:'v3longbien', name:'Cầu Long Biên', style:'HOÀI NIỆM', accent:'#8FB8D9',
  x:-10.5, z:12, pad:5.2, pieces:6, sub:'physics',
  subLabel:'VẬT LÝ', subIcon:'⚡',
  secret:'Lễ khởi công diễn ra <b>12/9/1898</b>, công trình hoàn thành sau đúng <b>3 năm 9 tháng</b>, do công ty <b>Daydé &amp; Pillé</b> thi công với hạng mục thầu 5.390.794 franc — thực chi lên tới <b>6.200.000 franc</b>. Cầu dài <b>2.290 m</b> qua sông cộng 896 m cầu dẫn, gồm <b>19 nhịp dầm thép</b> đặt trên <b>20 trụ cao hơn 40 m</b>; vật liệu gồm 30.000 m³ đá, 5.600 tấn thép cán, 137 tấn gang, 165 tấn sắt và 7 tấn chì, do hơn <b>3.000 công nhân bản xứ</b> cùng khoảng 40 kỹ sư, đốc công người Pháp làm. (Không phải cầu Eiffel: Gustave Eiffel đã rời công ty từ 1893.) Thời chiến cầu bị ném bom <b>10 lần</b>, hỏng 7 nhịp và 4 trụ lớn; năm 1972 bị đánh 4 lần, phá 1.500 m cầu.',
  src:'vi.wikipedia.org/wiki/Cầu_Long_Biên',
  reward:'Bút máy luyện chữ (110đ)',
  paintingNote:'Bức tranh vẽ cầu lúc 19 nhịp còn nguyên, đoàn tàu vừa vào cầu.',
  treasure:{ic:'🖋️', txt:'<b>+30 điểm</b> và một cây bút máy'},
  qs:[]},
{
  id:'v3pacbo', name:'Hang Pác Bó', style:'THIÊNG LIÊNG', accent:'#7FD8B4',
  x:10.5, z:12, pad:5.2, pieces:5, sub:'math',
  subLabel:'TOÁN', subIcon:'📐',
  secret:'Hang nằm ở bản Pác Bó, xã Trường Hà, tỉnh Cao Bằng, và là <b>km 0 của đường Hồ Chí Minh</b>. Tên <b>Cốc Bó</b> theo tiếng địa phương nghĩa là <b>“đầu nguồn”</b>; cửa hang có một con suối lớn chảy ngầm từ trong núi đá ra, nguồn ở phía bắc thuộc lãnh thổ Trung Quốc. Ngày <b>28/1/1941</b>, khi về nước, Hồ Chí Minh sống và làm việc trong hang này, đặt tên dòng suối trước cửa hang là <b>suối Lê-nin</b> và ngọn núi có hang là <b>núi Các Mác</b>. Năm 1979 hang bị nổ mìn phá hoại, nay đã được khôi phục một phần; khu di tích xếp hạng Di tích quốc gia đặc biệt ngày <b>10/5/2012</b>.',
  src:'vi.wikipedia.org/wiki/Hang_Pác_Bó',
  reward:'Bộ flashcard tự làm (80đ)',
  paintingNote:'Bức tranh vẽ cửa hang lúc suối còn chảy sát phiến đá kê làm bàn.',
  treasure:{ic:'🪨', txt:'<b>+30 điểm</b> và bộ flashcard'},
  qs:[]},

    ],
  },
  v4: {
    id: 'v4', name: 'Mắt Biển',
    tagline: 'Đảo ngọc, đảo tỏi, vịnh san hô, hang đá cổ — chạm địa danh để giải đố',
    scenery: 'mat-bien',   // js/vung1.js dựng cảnh đảo đá, rạn san hô, sóng biển, hải âu
    landmarks: [

{
  id:'v4culaocham', name:'Cù Lao Chàm', style:'HOANG SƠ', accent:'#6FE3D0',
  x:-11, z:-8.5, pad:5.2, pieces:6, sub:'math',
  subLabel:'TOÁN', subIcon:'📐',
  secret:'Cụm <b>8 hòn đảo</b> ngoài khơi, cách bờ biển Cửa Đại <b>18 km</b>; Hòn Lao lớn nhất rộng <b>13,82 km²</b>, đỉnh cao <b>517 m</b>. Khu bảo tồn thiên nhiên thành lập <b>tháng 10/2003</b>, là một trong 15 khu bảo tồn biển của Việt Nam. Ngày <b>29/5/2009</b>, tại phiên họp thứ 21 ở đảo Jeju (Hàn Quốc), nơi đây được UNESCO công nhận là <b>Khu dự trữ sinh quyển thế giới</b>. Đảo là phần kéo dài của khối granit Bạch Mã – Hải Vân – Sơn Trà, tuổi Trias sớm, và còn dấu của văn hoá Sa Huỳnh, Chăm Pa.',
  src:'vi.wikipedia.org/wiki/Cù_Lao_Chàm',
  reward:'Set vòng tay dễ thương (170đ)',
  paintingNote:'Bức tranh vẽ tám hòn đảo lúc thuỷ triều rút, rạn san hô ven Hòn Lao còn phơi đá.',
  treasure:{ic:'🐚', txt:'<b>+30 điểm</b> và một set vòng tay'},
  qs:[]},
{
  id:'v4condao', name:'Côn Đảo', style:'THIÊNG LIÊNG', accent:'#8FC8FF',
  x:11, z:-8.5, pad:5.2, pieces:5, sub:'physics',
  subLabel:'VẬT LÝ', subIcon:'⚡',
  secret:'Quần đảo <b>16 hòn đảo</b>, tổng diện tích <b>75,79 km²</b>; đảo Côn Sơn lớn nhất rộng <b>51,52 km²</b>, đỉnh núi Thánh Giá cao <b>577 m</b>. Vườn quốc gia Côn Đảo thành lập năm <b>1993</b>, gồm <b>6.000 ha</b> rừng và <b>14.000 ha</b> mặt nước, phủ 14 đảo. Đây là nơi có <b>nhiều rùa biển nhất Việt Nam</b> và quần thể <b>dugong</b> duy nhất còn sống cùng các thảm cỏ biển. Vùng biển ghi nhận <b>1.383 loài</b>, trong đó <b>219 loài san hô</b>, độ phủ san hô trung bình <b>42,6%</b>.',
  src:'vi.wikipedia.org/wiki/Côn_Đảo',
  reward:'Áo thun tuỳ chọn (180đ)',
  paintingNote:'Bức tranh vẽ bãi cát đêm, rùa mẹ lên đẻ trứng dưới chân núi Thánh Giá.',
  treasure:{ic:'🐢', txt:'<b>+30 điểm</b> và một chiếc áo thun'},
  qs:[]},
{
  id:'v4lyson', name:'Lý Sơn', style:'LỬA NÚI', accent:'#FFB86B',
  x:0, z:2.5, pad:4.6, pieces:5, sub:'math',
  subLabel:'TOÁN', subIcon:'📐',
  secret:'Đảo rộng <b>10,40 km²</b>, dân số <b>25.639 người</b> (31/12/2024) — mật độ <b>2.465 người/km²</b>, dày nhất trong các đảo của bài. Cách cảng Sa Kỳ khoảng <b>15 hải lý</b>. Đây là tàn dư của một ngọn núi lửa với <b>5 miệng núi / núi đá</b>, hình thành cách nay <b>25–30 triệu năm</b>; đất bazan núi lửa ở phía nam và nước ngọt chủ yếu giữ trong năm khối núi ấy. Người dân sống bằng nghề cá và trồng <b>tỏi, hành</b> — đảo được gọi là <b>“vương quốc tỏi”</b>.',
  src:'vi.wikipedia.org/wiki/Lý_Sơn',
  reward:'Bộ 3 cuốn truyện tranh (210đ)',
  paintingNote:'Bức tranh vẽ miệng núi lửa đã ngủ, ruộng tỏi xếp hàng trên đất bazan.',
  treasure:{ic:'🧄', txt:'<b>+30 điểm</b> và bộ 3 cuốn truyện tranh'},
  qs:[]},
{
  id:'v4phuquoc', name:'Phú Quốc', style:'NGỌC BIẾC', accent:'#FFD98A',
  x:-10.5, z:12, pad:5.2, pieces:6, sub:'physics',
  subLabel:'VẬT LÝ', subIcon:'⚡',
  secret:'Đảo rộng <b>580 km²</b>, dài <b>49 km</b> — đảo lớn nhất trong vùng biển này; cả vùng có <b>22 hòn đảo</b> lớn nhỏ và <b>99 ngọn núi đồi</b>. Eo biển ngăn cụm An Thới với mũi nam đảo sâu <b>hơn 60 m</b>. Cách Rạch Giá <b>120 km</b>, cách Hà Tiên <b>45 km</b>. Năm <b>2006</b>, khu dự trữ sinh quyển ven biển và biển đảo Kiên Giang (gồm vùng này) được công nhận là <b>khu dự trữ sinh quyển thế giới</b>.',
  src:'vi.wikipedia.org/wiki/Phú_Quốc',
  reward:'Balo đi học (240đ)',
  paintingNote:'Bức tranh vẽ bãi Sao lúc chiều muộn, cát trắng chạy dài tới mũi nam.',
  treasure:{ic:'🌴', txt:'<b>+30 điểm</b> và một chiếc balo đi học'},
  qs:[]},
{
  id:'v4nhathang', name:'Vịnh Nha Trang', style:'TRONG XANH', accent:'#7FE3FF',
  x:10.5, z:12, pad:5.2, pieces:5, sub:'english',
  subLabel:'TIẾNG ANH', subIcon:'🔤',
  secret:'Vịnh rộng <b>24.965 ha</b> (249,65 km²): <b>21.185 ha</b> mặt biển và <b>3.780 ha</b> đảo — lớn thứ hai Khánh Hoà sau Vịnh Vân Phong. Trong vịnh có <b>19 hòn đảo</b>, lớn nhất Hòn Tre <b>3.250 ha</b>, nhỏ nhất Hòn Nọc <b>4 ha</b>. Năm <b>2003</b>, vịnh trở thành thành viên thứ <b>29</b> của Câu lạc bộ những vịnh đẹp nhất thế giới (không phải danh hiệu UNESCO). Khu bảo tồn biển rộng <b>trên 16.000 ha</b>, phủ <b>9 đảo</b>; vịnh có <b>trên 350 loài san hô</b> và <b>528 loài cá rạn</b>.',
  src:'vi.wikipedia.org/wiki/Vịnh_Nha_Trang',
  reward:'Tai nghe có dây (300đ)',
  paintingNote:'Bức tranh vẽ vịnh lúc nắng sớm, mười chín hòn đảo in bóng xuống mặt nước xanh.',
  treasure:{ic:'🐠', txt:'<b>+30 điểm</b> và một chiếc tai nghe'},
  qs:[]},

    ],
  },
};
// Bản 2D cũ đọc VUNG1_DATA: giữ trỏ tới vùng 1 để không phải sửa từng máy.
window.VUNG1_DATA = window.VUNG_REGIONS.v1.landmarks;
