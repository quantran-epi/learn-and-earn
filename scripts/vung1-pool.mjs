// SINH TỰ ĐỘNG bởi scripts/gen-vung1-pool.mjs — đừng sửa tay.
// Bản server của js/vung1-pool.js: chấm điểm vùng đất, không tin bộ câu client gửi.
export const VUNG1_POOL = {
  sondoong: {
    sub: 'math', pieces: 8,
    qs: [
    {id:"m1-q4",q:"Giải hệ {2x + y = 7; x − y = 2}. Tìm x.",a:["2","3","4","5"],i:1,why:"Từ x − y = 2 suy ra y = x − 2. Thay vào: 2x + x − 2 = 7 → 3x = 9 → x = 3."},
    {id:"m1-q5",q:"Hai đường thẳng song song thì hệ tương ứng có?",a:["1 nghiệm","vô số nghiệm","không nghiệm","2 nghiệm"],i:2,why:"Hai đường thẳng song song không cắt nhau nên hệ vô nghiệm."},
    {id:"m2-q1",q:"Giá trị của √25 là bao nhiêu?",a:["4","5","±5","6,25"],i:1,why:"Ký hiệu √ chỉ căn không âm, nên √25 = 5 (−5 cũng là căn bậc hai của 25)."},
    {id:"m32-q3",q:"Phương trình 0x = 4 có bao nhiêu nghiệm?",a:["0","1","2","Vô số"],i:0,why:"0x luôn bằng 0, không thể bằng 4 nên vô nghiệm."},
    {id:"m32-q4",q:"Giải (x + 1)/2 = (2x − 1)/3.",a:["x = 3","x = 4","x = 5","x = 6"],i:2,why:"Nhân chéo: 3(x + 1) = 2(2x − 1) → 3x + 3 = 4x − 2 → x = 5."},
    {id:"m37-q4",q:"Phương trình nào vô nghiệm thực?",a:["x² − 3x + 2 = 0","x² + 2x + 1 = 0","x² + x + 2 = 0","x² − 4 = 0"],i:2,why:"Ở phương trình x² + x + 2 = 0, Δ = 1 − 8 = −7 < 0."},
    {id:"m39-q2",q:"Giải phương trình √(3x − 2) = x − 2.",a:["x = 1","x = 2","x = 4","x = 6"],i:3,why:"Cần x ≥ 2. Bình phương: 3x − 2 = (x − 2)² → x = 1 hoặc 6; x = 1 bị loại, x = 6 thỏa mãn."},
    {id:"m5-q5",q:"Đường thẳng cách tâm 5, bán kính 4. Đường thẳng đó?",a:["cắt đường tròn","tiếp xúc","không cắt","nằm trong"],i:2,why:"Khoảng cách 5 > bán kính 4 nên không cắt."},
    {id:"m6-q4",q:"Theo Viète, tổng nghiệm của 2x² − 6x + 3 = 0 là?",a:["3","−3","6","1,5"],i:0,why:"x₁ + x₂ = −b/a = 6/2 = 3."},
    {id:"m13-q4",q:"Giải √x + 2 = 5.",a:["3","7","9","25"],i:2,why:"√x = 3 → x = 9."},
    {id:"m16-q2",q:"Parabol y = −x² + 4x có bề lõm?",a:["Lên","Xuống","Ngang","Không xác định"],i:1,why:"a = −1 < 0 nên parabol lõm xuống."},
    {id:"m22-q1",q:"Tịnh tiến theo vectơ (2; −1), điểm A(3; 5) thành?",a:["(5; 4)","(1; 6)","(5; 6)","(1; 4)"],i:0,why:"Cộng tọa độ: (3 + 2 ; 5 − 1) = (5; 4)."},
    {id:"m24-q4",q:"Tích bốn số hạng 1; 2; 4; 8 bằng?",a:["15","16","32","64"],i:3,why:"1·2·4·8 = 64."},
    {id:"m26-q3",q:"Tam giác ABC có b = c = 5 và góc A = 60°. Cạnh a bằng?",a:["5","6","8","10"],i:0,why:"a² = 25 + 25 − 2·5·5·0,5 = 25 → a = 5."},
    {id:"m41-q4",q:"Tam thức 2x² − 3x + 5 có dấu gì với mọi x?",a:["Luôn dương","Luôn âm","Đổi dấu","Bằng 0 tại hai điểm"],i:0,why:"Δ = 9 − 40 < 0 và a = 2 > 0 nên tam thức luôn dương."},
    {id:"m46-q1",q:"Trên đường tròn (O), góc nội tiếp chắn cung AB đo 130°. Góc đó bằng?",a:["50°","65°","130°","260°"],i:1,why:"Góc nội tiếp bằng nửa số đo cung: 130°/2 = 65°."},
    {id:"m48-q3",q:"Dãy 3; 4; 4; 6; 6; 6; 8 có mốt là?",a:["3","4","6","8"],i:2,why:"Giá trị 6 xuất hiện 3 lần, nhiều nhất."},
    {id:"m1-q1",q:"Cặp (2; 1) là nghiệm của phương trình nào?",a:["x + y = 4","x + 2y = 4","2x − y = 5","x − y = 0"],i:1,why:"Thay x = 2, y = 1: 2 + 2·1 = 4. Đúng."},
    {id:"m7-q4",q:"Tần số ứng với các giá trị là 5; 2; 7; 10. Cỡ mẫu là?",a:["10","24","5","7"],i:1,why:"Cỡ mẫu = tổng tần số = 5 + 2 + 7 + 10 = 24."},
    {id:"m31-q5",q:"Rút gọn √(16x²) với x ≥ 0.",a:["4x","−4x","16x","4|x| + 1"],i:0,why:"√(16x²) = 4|x| = 4x vì x ≥ 0."},
    {id:"m50-q2",q:"Tính Δ của x² − 4x + 4 = 0.",a:["0","4","16","32"],i:0,why:"Δ = (−4)² − 4·1·4 = 16 − 16 = 0."},
    {id:"m3-q1",q:"Giải 3x > 6.",a:["x > 2","x < 2","x > 3","x < 6"],i:0,why:"Chia cả hai vế cho 3 > 0, không đổi chiều: x > 2."},
    {id:"m9-q1",q:"Rút gọn √(9x²) với x ≥ 0.",a:["3x","−3x","9x","−3x + 6"],i:0,why:"√9 · √x² = 3|x| = 3x vì x ≥ 0."},
    {id:"m34-q2",q:"Giải hệ {y = 2x; x + y = 12}. Tìm x.",a:["2","3","4","6"],i:2,why:"Thay y = 2x vào x + y = 12: 3x = 12 nên x = 4."}
    ]
  },
  sapa: {
    sub: 'physics', pieces: 7,
    qs: [
    {id:"p1-q4",q:"Đun 1 kg nước từ 20 °C lên 100 °C cần bao nhiêu nhiệt lượng? (c = 4200 J/(kg·K))",a:["84 000 J","336 000 J","42 000 J","4 200 J"],i:1,why:"Q = 1·4200·(100 − 20) = 336 000 J."},
    {id:"p2-q1",q:"Đơn vị đo cường độ dòng điện là?",a:["Vôn","Ampe","Ôm","Oát"],i:1,why:"Cường độ dòng điện đo bằng ampe (A)."},
    {id:"p10-q4",q:"Vật liệu nào cách nhiệt tốt hơn?",a:["Đồng","Nhôm","Xốp","Sắt"],i:2,why:"Xốp chứa nhiều không khí nên dẫn nhiệt kém, dùng làm cách nhiệt."},
    {id:"p19-q4",q:"Lực đàn hồi xuất hiện khi nào?",a:["Vật đứng yên","Vật bị biến dạng","Vật không có khối lượng","Vật ở chân không"],i:1,why:"Lò xo, dây chun bị biến dạng thì sinh lực đàn hồi."},
    {id:"p36-q1",q:"Dây đồng giữ nguyên tiết diện nhưng dài gấp đôi. Điện trở thay đổi thế nào?",a:["Giảm còn một nửa","Tăng gấp đôi","Không thay đổi","Tăng gấp bốn"],i:1,why:"R tỉ lệ thuận với chiều dài L."},
    {id:"p38-q2",q:"Trong mạch nối tiếp, điện áp tổng bằng gì?",a:["Hiệu điện thế trên một điện trở","Tổng các điện áp thành phần","Hiệu các điện áp thành phần","Dòng điện nhân thời gian"],i:1,why:"Tổng độ giảm điện thế dọc mạch bằng điện áp nguồn."},
    {id:"p43-q2",q:"Giữ nguyên hợp lực, tăng khối lượng vật lên gấp đôi thì gia tốc?",a:["Tăng gấp đôi","Giảm còn một nửa","Không đổi","Tăng gấp bốn"],i:1,why:"a = F/m nên khi m tăng gấp đôi thì a giảm một nửa."},
    {id:"p14-q4",q:"(Nâng cao) Điện trở trong r càng lớn thì với cùng E và R, dòng điện?",a:["Càng lớn","Càng nhỏ","Không đổi","Bằng không"],i:1,why:"Tổng điện trở R + r tăng nên I giảm."},
    {id:"p27-q3",q:"Để tăng dòng cảm ứng trong máy phát có thể?",a:["Quay chậm hơn","Tăng tốc độ quay","Giảm số vòng dây","Bỏ nam châm"],i:1,why:"Tốc độ quay lớn làm từ thông biến thiên nhanh hơn, sinh dòng lớn hơn."},
    {id:"p28-q4",q:"Điện mặt trời chuyển hóa năng lượng gì thành điện năng?",a:["Quang năng","Nhiệt năng","Cơ năng","Hóa năng"],i:0,why:"Tấm pin quang điện hấp thụ ánh sáng và sinh điện trực tiếp."},
    {id:"p48-q3",q:"Làm thế nào để tăng từ tính của nam châm điện?",a:["Giảm số vòng cuộn dây","Tăng dòng điện qua cuộn dây","Ngắt dòng điện qua cuộn","Thay dây đồng bằng dây nhựa"],i:1,why:"Từ trường tỉ lệ với số vòng dây và cường độ dòng điện."},
    {id:"p1-q1",q:"20 °C bằng bao nhiêu Kelvin?",a:["253 K","293 K","273 K","320 K"],i:1,why:"T = t + 273 = 20 + 273 = 293 K."},
    {id:"p11-q1",q:"Công thức nhiệt lượng nóng chảy là?",a:["Q = m·c·Δt","Q = m·λ","Q = m·L","Q = P·t"],i:1,why:"λ là nhiệt nóng chảy riêng; Q = m·λ."},
    {id:"p16-q3",q:"Việc làm an toàn khi dùng điện là?",a:["Chạm vào dây hở","Rút phích bằng tay ướt","Tắt điện trước khi sửa mạch","Đấu nối tùy ý"],i:2,why:"Ngắt điện trước khi sửa giúp tránh giật điện."},
    {id:"p29-q1",q:"Dụng cụ nào dùng để đo chiều dài của chiếc bàn?",a:["Thước dây","Cân tiểu ly","Nhiệt kế","Ampe kế"],i:0,why:"Thước dây đo chiều dài; các dụng cụ kia đo khối lượng, nhiệt độ và dòng điện."},
    {id:"p31-q1",q:"Đơn vị của nhiệt dung riêng là gì?",a:["J/(kg·K)","J/kg","W/(m·K)","N/m"],i:0,why:"c có đơn vị năng lượng trên khối lượng và độ chênh nhiệt độ; J/(kg·K) tương đương J/(kg·°C) khi nói về độ chênh."},
    {id:"p33-q1",q:"Nóng chảy 0,2 kg nước đá cần bao nhiêu nhiệt lượng? (λ = 3,34·10⁵ J/kg)",a:["6,68·10⁴ J","3,34·10⁴ J","6,68·10⁵ J","1,67·10⁴ J"],i:0,why:"Q = m·λ = 0,2·3,34·10⁵ = 6,68·10⁴ J."},
    {id:"p35-q1",q:"Đơn vị đo hiệu điện thế là gì?",a:["Vôn","Ampe","Ôm","J"],i:0,why:"Ký hiệu của vôn là V, ghi trên thang vôn kế."},
    {id:"p52-q2",q:"Đẩy nhẹ hộp nhưng hộp vẫn đứng yên. Ma sát tác dụng?",a:["Bằng 0","Bằng lực đẩy, ngược chiều","Lớn hơn lực đẩy","Cùng chiều lực đẩy"],i:1,why:"Ma sát nghỉ cân bằng lực đẩy."},
    {id:"p56-q4",q:"Thêm điện trở song song vào mạch thì tổng điện trở?",a:["Tăng","Giảm","Không đổi","Bằng 0"],i:1,why:"Song song tạo thêm đường dẫn nên tổng điện trở giảm."},
    {id:"p3-q1",q:"Tia tới hợp với pháp tuyến góc 30°. Góc phản xạ bằng?",a:["30°","60°","90°","15°"],i:0,why:"Theo định luật phản xạ, góc phản xạ bằng góc tới."},
    {id:"p13-q3",q:"Trong mạch nối tiếp, đại lượng nào bằng nhau ở các điện trở?",a:["Hiệu điện thế","Cường độ dòng điện","Điện trở","Công suất"],i:1,why:"Không có điểm nhánh nên cùng một dòng điện chạy qua các điện trở."},
    {id:"p19-q1",q:"Theo định luật III Niu-tơn, lực tác dụng và phản tác dụng?",a:["Cùng hướng, bằng nhau","Ngược hướng, bằng nhau","Cùng vật, triệt tiêu","Không liên quan"],i:1,why:"Hai lực bằng nhau nhưng ngược hướng, tác dụng lên hai vật khác nhau."},
    {id:"p22-q4",q:"Đá chìm xuống đáy bể vì?",a:["Không chịu lực đẩy","Trọng lượng lớn hơn lực đẩy","Nước không có áp suất","Thể tích quá lớn"],i:1,why:"Với đá, trọng lượng lớn hơn lực đẩy Ác-si-mét."}
    ]
  },
  thanhho: {
    sub: 'math', pieces: 6,
    qs: [
    {id:"m1-q2",q:"Hệ {x + y = 5; x − y = 1} có nghiệm là?",a:["(2; 3)","(3; 2)","(4; 1)","(1; 4)"],i:1,why:"Cộng hai phương trình: 2x = 6 → x = 3, y = 2."},
    {id:"m30-q1",q:"Khẳng định nào đúng về √36?",a:["√36 = 6","√36 = −6","√36 = ±6","√36 không có nghĩa"],i:0,why:"Ký hiệu √ chỉ căn không âm, nên √36 = 6."},
    {id:"m32-q2",q:"Nghiệm của 3(x − 2) = 2x + 1 là?",a:["x = 5","x = 7","x = −7","x = 3"],i:1,why:"3x − 6 = 2x + 1 suy ra x = 7."},
    {id:"m52-q1",q:"Đường thẳng y = 5x − 4 cắt trục tung tại điểm nào?",a:["(0; 5)","(0; −4)","(5; 0)","(4; 0)"],i:1,why:"Đặt x = 0 thì y = −4."},
    {id:"m3-q4",q:"Số nhỏ nhất thỏa mãn 2x − 1 ≥ 5 là?",a:["2","3","4","5"],i:1,why:"2x ≥ 6 → x ≥ 3; số nhỏ nhất thỏa mãn là 3."},
    {id:"m4-q1",q:"Tam giác vuông ABC tại B. sin A bằng?",a:["AB/AC","BC/AC","AB/BC","AC/BC"],i:1,why:"Đối góc A là BC, cạnh huyền là AC."},
    {id:"m35-q2",q:"Hai xe đi ngược hướng từ cùng một bến, vận tốc 40 km/h và 50 km/h. Sau 2 giờ chúng cách nhau bao nhiêu km?",a:["90","100","180","200"],i:2,why:"Vận tốc tương đối là 40 + 50 = 90 km/h; sau 2 giờ cách 180 km."},
    {id:"m37-q2",q:"Phương trình 2x² − 4x + 2 = 0 có mấy nghiệm thực?",a:["0","1","2","Vô số"],i:1,why:"Δ = 16 − 16 = 0 nên có nghiệm kép x = 1."},
    {id:"m39-q4",q:"Giải √x + 4 = 9.",a:["x = 5","x = 13","x = 25","x = 81"],i:2,why:"Cô lập căn: √x = 5 → x = 25."},
    {id:"m44-q4",q:"Tam giác vuông ABC tại B có sin A = 5/13. Tính cos A.",a:["5/12","8/13","12/13","13/5"],i:2,why:"cos² A = 1 − 25/169 = 144/169 nên cos A = 12/13."},
    {id:"m51-q4",q:"Biểu thức nào dùng Viète được ngay?",a:["x₁ + 2x₂","x₁² + x₂²","3x₁ − x₂","x₁/x₂"],i:1,why:"x₁² + x₂² đối xứng qua hai nghiệm nên biểu được theo S, P."},
    {id:"m5-q2",q:"Góc ở tâm chắn cung 100°. Góc nội tiếp chắn cung đó bằng?",a:["50°","100°","200°","80°"],i:0,why:"Góc nội tiếp = nửa góc ở tâm = 50°."},
    {id:"m11-q4",q:"Lon hình trụ r = 5 cm, h = 10 cm chứa bao nhiêu ml? (π ≈ 3,14)",a:["250 ml","785 ml","1570 ml","3140 ml"],i:1,why:"V = π·5²·10 ≈ 785 cm³ = 785 ml."},
    {id:"m13-q2",q:"Giải √(x + 4) = 5.",a:["1","9","21","29"],i:2,why:"x + 4 = 25 → x = 21."},
    {id:"m15-q3",q:"Tam thức x² + x + 1 có dấu gì với mọi x?",a:["Luôn dương","Luôn âm","Đổi dấu","Bằng 0 tại một điểm"],i:0,why:"Δ = −3 < 0 và a = 1 > 0 nên f(x) > 0 với mọi x."},
    {id:"m18-q1",q:"Gieo hai xúc xắc, xác suất tổng bằng 2 là?",a:["1/36","1/18","1/6","1/12"],i:0,why:"Chỉ có kết quả (1; 1) trong 36 kết quả."},
    {id:"m20-q3",q:"Đường thẳng nào song song với y = 3x + 1?",a:["y = 3x − 2","y = −3x + 1","y = (1/3)x + 1","y = −x + 3"],i:0,why:"Song song thì cùng hệ số góc a = 3."},
    {id:"m23-q2",q:"Số hạng thứ 10 của dãy 2; 5; 8; ... là?",a:["26","29","30","32"],i:1,why:"u₁₀ = 2 + 9·3 = 29."},
    {id:"m26-q1",q:"Hai tam giác đồng dạng có tỉ số từ tam giác nhỏ sang lớn bằng 2. Chu vi tam giác nhỏ là 12 thì chu vi tam giác lớn là?",a:["14","18","24","48"],i:2,why:"Chu vi tỉ lệ theo tỉ số đồng dạng: 12·2 = 24."},
    {id:"m28-q4",q:"Khối lập phương cạnh 3 có diện tích toàn phần là?",a:["18","27","36","54"],i:3,why:"S = 6·3² = 54."},
    {id:"m40-q5",q:"Cho x² − (m + 1)x + m = 0. Tính tổng hai nghiệm theo m.",a:["m + 1","−m − 1","m","−m"],i:0,why:"Tổng hai nghiệm bằng −b/a = m + 1."},
    {id:"m46-q2",q:"ABCD là tứ giác nội tiếp (O). Biết góc A = 72°. Tính góc C.",a:["72°","108°","144°","18°"],i:1,why:"Tứ giác nội tiếp có hai góc đối bổ sung: 180° − 72° = 108°."},
    {id:"m48-q2",q:"Dãy 4; 9; 2; 7; 5 có trung vị là?",a:["4","5","7","9"],i:1,why:"Sắp xếp: 2; 4; 5; 7; 9; giá trị giữa là 5."},
    {id:"m55-q3",q:"Hai tiếp tuyến từ M chạm tại A, B. MA = 9 thì MB bằng?",a:["9","18","81","Không xác định"],i:0,why:"Hai tiếp tuyến từ cùng một điểm ngoài bằng nhau nên MB = MA = 9."}
    ]
  },
  ghenh: {
    sub: 'physics', pieces: 5,
    qs: [
    {id:"p1-q2",q:"Công thức tính nhiệt lượng làm nóng vật là?",a:["Q = m·c·Δt","Q = m/t","Q = c/m","Q = m·v"],i:0,why:"Nhiệt lượng tỉ lệ với khối lượng, nhiệt dung riêng và độ tăng nhiệt độ."},
    {id:"p11-q3",q:"Quá trình nào nhả nhiệt cho môi trường?",a:["Nóng chảy","Hóa hơi","Ngưng tụ","Đun nóng"],i:2,why:"Hơi nước ngưng tụ thành nước lỏng thì nhả nhiệt."},
    {id:"p17-q1",q:"Đọc nhiệt kế nên đặt mắt như thế nào?",a:["Trên mức chất lỏng","Ngang mức chất lỏng","Dưới mức chất lỏng","Nghiêng 45°"],i:1,why:"Mắt ngang mức chất lỏng để tránh sai số thị sai."},
    {id:"p29-q4",q:"Đếm được 10 dao động trong 4,0 s. Chu kỳ dao động là?",a:["0,25 s","0,40 s","2,5 s","40 s"],i:1,why:"T = t/N = 4,0/10 = 0,40 s."},
    {id:"p31-q4",q:"Nung 0,5 kg đồng lên 20 K cần bao nhiêu nhiệt lượng? (c = 380 J/(kg·K))",a:["380 J","3 800 J","7 600 J","19 000 J"],i:1,why:"Q = 0,5·380·20 = 3 800 J."},
    {id:"p33-q4",q:"Hóa hơi là quá trình chuyển trạng thái nào?",a:["Lỏng sang khí và thu nhiệt","Khí sang lỏng và nhả nhiệt","Rắn sang lỏng và nhả nhiệt","Lỏng sang rắn và thu nhiệt"],i:0,why:"Chất lỏng cần nhận nhiệt để trở thành hơi."},
    {id:"p35-q5",q:"Kim vôn kế lệch ngược khi đo điện áp giữa hai đầu đèn. Cần làm gì?",a:["Đổi hai đầu dây nối đồng hồ","Tăng thang đo","Giảm thang đo","Mắc thêm một điện trở"],i:0,why:"Đấu nhầm cực làm kim lệch ngược, cần đổi đầu dây."},
    {id:"p55-q2",q:"Chất nào sau đây truyền được âm thanh?",a:["Thép","Chân không","Ánh sáng","Từ trường"],i:0,why:"Âm là sóng cơ cần môi trường vật chất; thép truyền âm được, chân không thì không."},
    {id:"p57-q4",q:"Thiết bị ghi 220 V nên dùng với nguồn nào?",a:["220 V","12 V","380 V","Bất kỳ"],i:0,why:"Dùng đúng điện áp định mức để thiết bị hoạt động an toàn."},
    {id:"p4-q3",q:"Vật 2 kg nhận gia tốc 3 m/s². Lực tác dụng là?",a:["1 N","5 N","6 N","0,67 N"],i:2,why:"F = m·a = 2·3 = 6 N."},
    {id:"p18-q1",q:"Vôn kế phải mắc vào mạch thế nào?",a:["Nối tiếp","Song song","Thay dây dẫn","Nối vào một cực pin"],i:1,why:"Vôn kế đo hiệu điện thế giữa hai điểm nên mắc song song."},
    {id:"p20-q4",q:"Hợp lực bằng 0 thì vật?",a:["Luôn chuyển động nhanh dần","Giữ nguyên trạng thái chuyển động","Dừng ngay lập tức","Chuyển động tròn"],i:1,why:"Theo định luật quán tính, vật đứng yên tiếp tục đứng yên, đang chuyển động tiếp tục đều."},
    {id:"p25-q3",q:"Âm có tần số thấp thì cao độ của nó?",a:["Cao hơn","Thấp hơn","To hơn","Không đổi"],i:1,why:"Tần số thấp cho cao độ thấp, âm trầm."},
    {id:"p36-q5",q:"Dây đồng dài 2 m, tiết diện 0,5 mm² có ρ = 1,7·10⁻⁸ Ω·m. Điện trở là?",a:["0,068 Ω","0,68 Ω","6,8 Ω","3,4 Ω"],i:0,why:"R = 1,7·10⁻⁸·2/(0,5·10⁻⁶) = 0,068 Ω."},
    {id:"p38-q5",q:"Hai điện trở mắc nối tiếp, cùng dòng chạy qua. Điện trở nào tỏa công suất lớn hơn?",a:["Điện trở lớn hơn","Điện trở nhỏ hơn","Cả hai bằng nhau","Điện trở nhỏ hơn luôn nóng hơn"],i:0,why:"P = I²R, khi I bằng nhau thì R lớn cho công suất lớn hơn."},
    {id:"p40-q5",q:"Thay đèn 40 W bằng đèn LED 8 W, dùng 5 giờ mỗi ngày trong 30 ngày thì tiết kiệm?",a:["1,6 kWh","4,8 kWh","6 kWh","48 kWh"],i:1,why:"Tiết kiệm (40 − 8) W·5·30 h = 4800 Wh = 4,8 kWh."},
    {id:"p42-q4",q:"Hai xe cùng xuất phát một điểm, cùng chiều, vận tốc 4 m/s và 6 m/s. Sau 10 giây hai xe cách nhau?",a:["2 m","10 m","20 m","100 m"],i:2,why:"Hiệu vận tốc 2 m/s nhân 10 s được 20 m."},
    {id:"p44-q4",q:"Lực đàn hồi của lò xo hướng như thế nào?",a:["Ngược chiều biến dạng, về dạng ban đầu","Cùng chiều biến dạng","Thẳng đứng xuống","Theo chiều vật đang chuyển động"],i:0,why:"Lò xo luôn có xu hướng khôi phục hình dạng cũ."},
    {id:"p50-q4",q:"Trong lúc nước sôi ở 100 °C, nhiệt độ của nước?",a:["Tăng tiếp","Giảm","Không đổi","Bằng 0°C"],i:2,why:"Nhiệt lượng dùng để hóa hơi, nhiệt độ giữ không đổi."},
    {id:"p7-q1",q:"Ánh sáng đi từ không khí vào nước thì tia khúc xạ?",a:["Lệch xa pháp tuyến","Lệch về pháp tuyến","Không đổi hướng","Dừng hẳn"],i:1,why:"Nước có chiết suất lớn hơn không khí nên tia lệch về pháp tuyến."},
    {id:"p5-q2",q:"Âm thanh truyền được qua môi trường nào?",a:["Chân không","Không khí","Không gian vô trạng","Ánh sáng"],i:1,why:"Âm thanh cần môi trường vật chất, có thể truyền qua không khí."},
    {id:"p23-q1",q:"Thành phần của cơ năng là gì?",a:["Nhiệt năng và điện năng","Động năng và thế năng","Áp suất và thể tích","Công suất và thời gian"],i:1,why:"Cơ năng gồm động năng và thế năng."},
    {id:"p28-q3",q:"Biện pháp tiết kiệm điện hợp lý là?",a:["Để đèn sáng cả ngày","Tắt thiết bị khi không dùng","Luôn mở cửa khi dùng điều hòa","Dùng công suất lớn nhất"],i:1,why:"Tắt thiết bị khi không cần giúp giảm điện năng tiêu thụ."},
    {id:"p47-q4",q:"Vật đặt cách thấu kính hội tụ 5 cm, tiêu cự 10 cm. Ảnh có đặc điểm gì?",a:["Thật, ngược chiều","Ảo, cùng chiều, phóng đại","Thật, nhỏ hơn","Không có ảnh"],i:1,why:"Vật nằm trong tiêu cự nên các tia không hội tụ thật."}
    ]
  },
  babie: {
    sub: 'english', pieces: 6,
    qs: [
    {id:"e6-q4",q:"Từ boxes có âm -s đọc là?",a:["/s/","/z/","/ɪz/","/d/"],i:2,why:"Sau /s/, /z/, /tʃ/, /dʒ/ thì -s đọc /ɪz/: boxES."},
    {id:"e13-q4",q:"My house is twice ___ yours.",a:["as big as","bigger","as big","more big"],i:0,why:"Gấp đôi → twice as big as."},
    {id:"e35-q1",q:"This exercise is ___ than the previous one.",a:["easy","easier","easiest","more easier"],i:1,why:"easy là tính từ ngắn → easier than; không viết more easier."},
    {id:"e42-q3",q:"He works as a ___ in a large company.",a:["employ","employee","employment","employer"],i:1,why:"works as + danh từ chỉ người làm thuê → employee."},
    {id:"e23-q1",q:"The lights are on. She ___ be at home.",a:["must","must not","may","can not"],i:0,why:"Đèn sáng là bằng chứng mạnh → must be."},
    {id:"e6-q1",q:"Từ nào có cách phát âm -ed khác với các từ còn lại?",a:["worked","washed","wanted","liked"],i:2,why:"wanted đọc /ɪd/; ba từ kia đọc /t/. Mẹo: sau âm /t/, /d/ thì -ed đọc /ɪd/."},
    {id:"e10-q3",q:"This box is heavy. I ___ help you.",a:["will","am going to","was","have"],i:0,why:"Quyết định ngay lúc nói → will, không phải kế hoạch cũ."},
    {id:"e29-q1",q:"My brother ___ to music every evening after dinner.",a:["listen","listens","listened","is listening"],i:1,why:"every evening là thói quen; ngôi 3 số ít nên thêm -s: listens."},
    {id:"e31-q1",q:"Everything is booked: we ___ to Hue on Friday.",a:["are flying","will fly","flew","flies"],i:0,why:"Everything is booked → lịch đã xếp cụ thể → are flying."},
    {id:"e49-q2",q:"___ your sister work at the weekend?",a:["Do","Does","Is","Are"],i:1,why:"Câu hỏi ngôi thứ ba số ít dùng Does."},
    {id:"e53-q4",q:"My bag is ___ than yours.",a:["heavy","heavier","heaviest","more heavier"],i:1,why:"Heavy là tính từ ngắn, so sánh hơn là heavier."},
    {id:"e2-q2",q:"She ___ in this city since 2020.",a:["lives","lived","has lived","is living"],i:2,why:"since + mốc thời gian → present perfect: has lived."},
    {id:"e3-q4",q:"She sings very ___.",a:["beautiful","beauty","beautifully","beautifull"],i:2,why:"Cần trạng từ bổ nghĩa cho động từ sings → beautifully."},
    {id:"e15-q2",q:"The problem has ___ by the team.",a:["solve","solved","been solved","being solved"],i:2,why:"Hiện tại hoàn thành bị động → has been solved."},
    {id:"e17-q4",q:"Call me if you ___ any problems.",a:["have","will have","had","having"],i:0,why:"Mệnh đề if dùng have, dù câu chính là mệnh lệnh."},
    {id:"e20-q2",q:"A person who designs buildings is an ___.",a:["engineer","architect","accountant","artist"],i:1,why:"architect = kiến trúc sư, người thiết kế công trình."},
    {id:"e33-q5",q:"This song ___ by millions of people last year.",a:["listened","was listened to","is listened to","listens"],i:1,why:"last year → quá khứ; listen to có giới từ, bị động vẫn giữ to: was listened to."},
    {id:"e36-q1",q:"I saw ___ eagle flying over the lake.",a:["a","an","the","no article"],i:1,why:"eagle bắt đầu bằng âm /iː/ → an eagle."},
    {id:"e38-q1",q:"This pen is not mine. It is ___.",a:["her","hers","she","herself"],i:1,why:"Đứng một mình, không có danh từ sau → đại từ sở hữu hers."},
    {id:"e40-q2",q:"He stayed at home ___ he had a fever.",a:["because","because of","due to","owing to"],i:0,why:"Sau chỗ trống là mệnh đề có chủ ngữ và động từ → because."},
    {id:"e42-q2",q:"You have ___ great progress this term.",a:["made","done","taken","got"],i:0,why:"make progress = tiến bộ; hiện tại hoàn thành → made."},
    {id:"e52-q4",q:"Sau will dùng dạng nào?",a:["V-ing","V-ed","V nguyên mẫu","to V"],i:2,why:"will + động từ nguyên mẫu không có to."},
    {id:"e57-q2",q:"Bài đọc: \"Lan goes to school at 6.30.\" Câu hỏi: What time does Lan go to school? Đáp án là?",a:["At 6.00","At 6.30","At 7.00","At 8.00"],i:1,why:"Thông tin trực tiếp trong bài là 6.30."},
    {id:"e8-q4",q:"Câu nào có mệnh đề quan hệ KHÔNG định nghĩa?",a:["The girl who sits next to me is Ann.","My sister, who lives in Hanoi, is a nurse.","The book which you gave me is great.","I know a man who can help."],i:1,why:"Có dấu phẩy hai bên → mệnh đề không định nghĩa."}
    ]
  },
  bautrang: {
    sub: 'math', pieces: 5,
    qs: [
    {id:"m1-q3",q:"Phương trình x + 2y = 4 có bao nhiêu nghiệm?",a:["1","2","vô số","0"],i:2,why:"Mỗi giá trị x cho một giá trị y tương ứng."},
    {id:"m30-q2",q:"Tính √((−9)²).",a:["−9","9","−81","81"],i:1,why:"√(a²) = |a| = |−9| = 9."},
    {id:"m32-q5",q:"Giá trị x thỏa mãn 0,2x + 0,6 = 2 là?",a:["7","9","10","13"],i:0,why:"0,2x = 1,4 nên x = 1,4/0,2 = 7."},
    {id:"m52-q2",q:"Hàm số y = −5x + 2 đồng biến hay nghịch biến?",a:["Đồng biến","Nghịch biến","Không đổi","Không xác định"],i:1,why:"Hệ số góc a = −5 < 0 nên hàm nghịch biến."},
    {id:"m3-q5",q:"Giải −x + 3 < 1.",a:["x < 2","x > 2","x < 4","x > 4"],i:1,why:"−x < −2, nhân −1 đổi chiều: x > 2."},
    {id:"m4-q2",q:"Biết sin A = 0,6 và cạnh huyền 10. Cạnh đối góc A dài?",a:["4","6","8","16"],i:1,why:"Cạnh đối = 10 · 0,6 = 6."},
    {id:"m35-q3",q:"Một tổng số 30 học sinh chia thành 2 nhóm, nhóm này nhiều hơn nhóm kia 4 em. Nhóm ít có bao nhiêu em?",a:["11","13","15","17"],i:1,why:"Gọi nhóm ít là x: x + (x + 4) = 30 → x = 13."},
    {id:"m37-q3",q:"Nghiệm kép của x² + 6x + 9 = 0 là?",a:["x = 3","x = −3","x = 9","x = −9"],i:1,why:"x² + 6x + 9 = (x + 3)² nên nghiệm kép là x = −3."},
    {id:"m39-q5",q:"Giải phương trình √(x + 1) + √(x + 6) = 5.",a:["x = −1","x = 0","x = 3","x = 8"],i:2,why:"Đặt a = √(x + 1), b = √(x + 6). Có b² − a² = 5 và a + b = 5 nên b − a = 1; suy ra b = 3, a = 2, do đó x = 3."},
    {id:"m44-q5",q:"ABC vuông tại A, AH vuông góc BC, BH = 3 và BC = 12. Tính AB.",a:["4","6","8","36"],i:1,why:"AB² = BH·BC = 3·12 = 36 nên AB = 6."},
    {id:"m54-q1",q:"Thuê xe 100k rồi 20k mỗi km. Hàm chi phí theo x km là?",a:["100 + 20x","20 + 100x","120x","100x + 20"],i:0,why:"Cố định 100k, mỗi km thêm 20k."},
    {id:"m5-q3",q:"Tứ giác nội tiếp có một góc 70°. Góc đối diện bằng?",a:["70°","110°","20°","140°"],i:1,why:"Hai góc đối bổ sung: 180° − 70° = 110°."},
    {id:"m6-q1",q:"Phương trình x² − 5x + 6 = 0 có hai nghiệm là?",a:["1 và 6","2 và 3","−2 và −3","0 và 5"],i:1,why:"Tích 6, tổng 5 → 2 và 3."},
    {id:"m13-q3",q:"Giải √(2x − 3) = x − 3.",a:["2","3","6","2 và 6"],i:2,why:"Cần x ≥ 3. Bình phương cho x = 2 hoặc 6; x = 2 làm vế phải âm nên bị loại."},
    {id:"m15-q4",q:"Giải −x² + 4 > 0.",a:["x < −2 hoặc x > 2","−2 < x < 2","x > 2","x < −2"],i:1,why:"Tương đương x² < 4 → −2 < x < 2."},
    {id:"m18-q2",q:"Gieo hai xúc xắc, xác suất có ít nhất một mặt 6 là?",a:["1/36","5/36","11/36","1/6"],i:2,why:"1 − P(cả hai không ra 6) = 1 − (5/6)² = 11/36."},
    {id:"m20-q4",q:"Đường thẳng vuông góc với y = 2x có hệ số góc là?",a:["2","−2","1/2","−1/2"],i:3,why:"Tích hai hệ số góc bằng −1 nên hệ số cần tìm là −1/2."},
    {id:"m23-q3",q:"Tổng 10 số hạng đầu của dãy 1; 3; 5; ... là?",a:["50","81","100","121"],i:2,why:"u₁₀ = 19, S₁₀ = 10(1 + 19)/2 = 100."},
    {id:"m26-q2",q:"Tỉ số đồng dạng là 3, diện tích tam giác nhỏ là 5. Diện tích tam giác lớn là?",a:["8","45","15","135"],i:1,why:"Diện tích tỉ lệ theo bình phương: 5·3² = 45."},
    {id:"m28-q5",q:"Chóp có thể tích 40 và đáy diện tích 8. Chiều cao là?",a:["5","10","15","20"],i:2,why:"40 = (1/3)·8·h → h = 15."},
    {id:"m41-q1",q:"Giải bất phương trình x² − x − 6 < 0.",a:["x < −2 hoặc x > 3","−2 < x < 3","x > 3","x < −2"],i:1,why:"Hai nghiệm là −2 và 3; a > 0 nên tam thức âm giữa hai nghiệm."},
    {id:"m46-q3",q:"Từ điểm M ngoài (O) kẻ tiếp tuyến MA (A là điểm tiếp xúc) và cát tuyến MBC với MB = 3, MC = 12. Tính MA.",a:["4","6","9","36"],i:1,why:"MA² = MB·MC = 36 nên MA = 6."},
    {id:"m48-q4",q:"Dãy 10; 12; 14; 16 có trung vị bằng?",a:["12","13","14","15"],i:1,why:"Có chẵn giá trị nên trung vị là (12 + 14)/2 = 13."},
    {id:"m55-q4",q:"Khoảng cách từ O đến một tiếp tuyến của (O; 4) là?",a:["2","4","8","16"],i:1,why:"Tiếp tuyến cách tâm đúng một bán kính."}
    ]
  }
};

// Rút bộ câu chơi được: seed = userId + '|' + địa danh + '|' + số lần đã thử.
// PHẢI khớp từng dòng với scripts/vung1-pool.mjs (server chấm bằng đúng bộ này).
function vung1seed(s) {
  var h = 2166136261 >>> 0;
  for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
}
function vung1shuffle(ids, seed) {
  var a = vung1seed(seed), out = ids.slice();
  function rnd() {
    a = (a + 0x6D2B79F5) >>> 0;
    var t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  for (var i = out.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)); var tmp = out[i]; out[i] = out[j]; out[j] = tmp; }
  return out;
}
function vung1pick(pool, count, seed) { return vung1shuffle(pool, seed).slice(0, count); }

export const regionSeed = (userId, id, tries) => `${userId}|${id}|${Math.max(0, Math.floor(Number(tries) || 0))}`;
export const regionSet = (userId, id, tries) => {
  const pool = VUNG1_POOL[id];
  if (!pool) return [];
  return vung1pick(pool.qs.map((q) => q.id), pool.pieces, regionSeed(userId, id, tries));
};
export const REGION_PASS = 0.7;
export const passMark = (total) => Math.ceil(total * REGION_PASS);
