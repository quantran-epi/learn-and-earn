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
  },
  v2dongvan: {
    sub: 'math', pieces: 7,
    qs: [
    {id:"m2-q2",q:"√((−7)²) bằng bao nhiêu?",a:["−7","7","49","Không xác định"],i:1,why:"√(a²) = |a| = |−7| = 7."},
    {id:"m30-q3",q:"Với x < 0, rút gọn √(x²).",a:["x","−x","x²","Không xác định"],i:1,why:"Vì x âm nên |x| = −x, do đó √(x²) = −x > 0."},
    {id:"m33-q1",q:"Tập nghiệm của 4x ≥ 12 là?",a:["x ≥ 3","x ≤ 3","x > 3","x < 3"],i:0,why:"Chia cho 4 > 0 nên giữ chiều: x ≥ 3."},
    {id:"m52-q3",q:"Đường thẳng y = ax + 3 đi qua (2; 9). Tìm a.",a:["2","3","5","7"],i:1,why:"9 = 2a + 3 nên a = 3."},
    {id:"m8-q1",q:"Giải (x − 2)(x + 3) = 0.",a:["x = 2","x = −3","x = 2 hoặc x = −3","x = 6"],i:2,why:"Tích bằng 0 khi một thừa số bằng 0."},
    {id:"m4-q3",q:"Nếu sin A = 3/5 thì cos A bằng?",a:["3/4","4/5","5/3","2/5"],i:1,why:"cos² = 1 − 9/25 = 16/25 → cos A = 4/5."},
    {id:"m35-q4",q:"Một cửa hàng bán áo 200 nghìn và quần 150 nghìn. Bạn Lan mua tổng 5 món hết 900 nghìn. Lan mua mấy áo?",a:["1","2","3","4"],i:2,why:"Gọi áo x, quần y: x + y = 5, 200x + 150y = 900 → x = 3."},
    {id:"m37-q5",q:"Biết x = 2 là nghiệm của x² + kx − 10 = 0. Tìm k.",a:["2","3","5","−3"],i:1,why:"Thay x = 2: 4 + 2k − 10 = 0 → 2k = 6 → k = 3."},
    {id:"m43-q1",q:"Trong tam giác ABC, M là trung điểm của BC. AM được gọi là gì?",a:["Đường cao","Đường phân giác","Đường trung tuyến","Đường trung trực"],i:2,why:"Đoạn nối đỉnh A với trung điểm cạnh đối là đường trung tuyến."},
    {id:"m45-q1",q:"Tam giác ABC vuông tại B. Tỉ số nào bằng cos A?",a:["BC/AC","AB/AC","BC/AB","AC/AB"],i:1,why:"Cạnh kề góc A là AB, cạnh huyền là AC."},
    {id:"m54-q2",q:"Với hàm trên, đi 5 km hết bao nhiêu?",a:["100k","120k","200k","220k"],i:2,why:"100 + 20·5 = 200k."},
    {id:"m5-q4",q:"Chu vi đường tròn bán kính 3 là?",a:["3π","6π","9π","12π"],i:1,why:"C = 2πr = 6π."},
    {id:"m6-q2",q:"Δ của x² + 2x + 1 bằng?",a:["0","1","4","8"],i:0,why:"Δ = 4 − 4 = 0, nghiệm kép x = −1."},
    {id:"m13-q5",q:"Giải √(x²) = 4.",a:["4","−4","4 và −4","16"],i:2,why:"√(x²) = |x| = 4 → x = 4 hoặc x = −4."},
    {id:"m15-q5",q:"Tập nghiệm của (x − 1)² > 0 là?",a:["mọi x","x ≠ 1","x > 1","vô nghiệm"],i:1,why:"Bình phương không âm và chỉ bằng 0 tại x = 1."},
    {id:"m18-q3",q:"Túi có 4 bi đỏ, 6 bi xanh. Rút có hoàn lại hai lần, xác suất cả hai đều đỏ là?",a:["2/5","4/25","1/5","8/25"],i:1,why:"(4/10) · (4/10) = 4/25."},
    {id:"m21-q1",q:"Vectơ AB với A(1; 2), B(4; 6) có tọa độ là?",a:["(3; 4)","(5; 8)","(−3; −4)","(4; 6)"],i:0,why:"AB = (4 − 1 ; 6 − 2) = (3; 4)."},
    {id:"m23-q4",q:"Dãy nào là cấp số cộng?",a:["2; 4; 8; 16","1; 3; 6; 10","5; 10; 15; 20","1; 1; 2; 3"],i:2,why:"Hiệu giữa các số hạng liên tiếp đều bằng 5."},
    {id:"m26-q4",q:"Dấu hiệu nào đủ để kết luận hai tam giác đồng dạng?",a:["Một góc bằng nhau","Chu vi bằng nhau","Ba cạnh tỉ lệ","Hai cạnh bằng nhau"],i:2,why:"Ba cạnh tỉ lệ là dấu hiệu đồng dạng cạnh–cạnh–cạnh."},
    {id:"m29-q1",q:"Có 3 áo và 4 quần. Chọn một bộ gồm một áo và một quần có mấy cách?",a:["7","12","9","24"],i:1,why:"Theo quy tắc nhân: 3·4 = 12 cách."},
    {id:"m41-q2",q:"Tập nghiệm của x² + 4x + 4 ≥ 0 là?",a:["x ≠ −2","Mọi x","x ≥ −2","x ≤ −2"],i:1,why:"x² + 4x + 4 = (x + 2)² ≥ 0 với mọi x."},
    {id:"m46-q4",q:"Hai tiếp tuyến từ M chạm (O) tại A và B. Biết MA = 7 thì MB bằng?",a:["3,5","7","14","49"],i:1,why:"Hai tiếp tuyến từ cùng một điểm ngoài đường tròn có độ dài bằng nhau."},
    {id:"m48-q5",q:"Trong bảng tần số, giá trị 8 xuất hiện 6 lần trong mẫu 30. Tần số tương đối là?",a:["0,2","0,3","0,6","5"],i:0,why:"6/30 = 0,2, tức 20%."},
    {id:"m56-q1",q:"Góc nội tiếp chắn cung 150°. Số đo góc là?",a:["75°","150°","300°","37,5°"],i:0,why:"150/2 = 75°."}
    ]
  },
  v2mapileng: {
    sub: 'physics', pieces: 6,
    qs: [
    {id:"p1-q3",q:"Nước có c = 4200 J/(kg·K). Con số 4200 cho biết gì?",a:["1 kg nước nóng lên 1 K cần 4200 J","1 kg nước nóng lên 1 K cần 4200 W","1 lít nước luôn có 4200 J","Nước sôi ở 4200 °C"],i:0,why:"Nhiệt dung riêng là nhiệt lượng cần để 1 kg chất nóng lên 1 K."},
    {id:"p11-q4",q:"Đốt cháy 0,5 kg củi (nhiệt trị xấp xỉ 1,5·10⁷ J/kg) tỏa nhiệt lượng xấp xỉ bao nhiêu?",a:["7,5·10⁶ J","5·10⁶ J","1,5·10⁷ J","7,5·10⁷ J"],i:0,why:"Q = m·q ≈ 0,5·1,5·10⁷ = 7,5·10⁶ J."},
    {id:"p17-q2",q:"Khi đo nhiệt độ nước, bầu nhiệt kế không nên?",a:["Chạm vào nước","Chạm thành cốc","Nằm trong nước","Đứng yên"],i:1,why:"Chạm thành cốc sẽ đo nhiệt độ của cốc thay vì của nước."},
    {id:"p29-q5",q:"Cách nào giúp giảm sai số khi đo chiều dài nhiều lần?",a:["Chỉ đo đúng một lần","Lấy trung bình các lần đo","Đặt thước hơi xiên","Đọc từ đầu thước đã mòn"],i:1,why:"Trung bình cộng làm sai số ngẫu nhiên nhỏ đi."},
    {id:"p31-q5",q:"Hai vật đã đạt cân bằng nhiệt thì điều gì đúng?",a:["Nhiệt vẫn chảy từ vật này sang vật kia mãi","Không còn truyền nhiệt ròng giữa chúng","Nhiệt độ cả hai tăng mãi","Nhiệt lượng của hai vật bằng không"],i:1,why:"Cân bằng nhiệt khi nhiệt độ hai vật bằng nhau."},
    {id:"p33-q5",q:"Quần ướt khô nhanh hơn khi phơi nơi gió và có nắng vì?",a:["Gió làm tăng tốc độ bay hơi","Gió làm chậm bay hơi","Nắng làm nước đông lại","Gió làm nước sôi"],i:0,why:"Gió thổi hơi nước đi và nắng cung cấp nhiệt, nên bay hơi nhanh hơn."},
    {id:"p49-q1",q:"Thước có vạch nhỏ nhất 1 mm. Kết quả đọc nào hợp lệ?",a:["12 cm","12,5 cm","12,53 cm","125 m"],i:1,why:"Đọc được đến vạch nhỏ nhất 1 mm = 0,1 cm; 12,53 cm vượt quá độ chia của thước."},
    {id:"p55-q3",q:"Độ to của âm tăng khi?",a:["Tần số tăng","Biên độ tăng","Chu kỳ tăng","Nhiệt độ tăng"],i:1,why:"Biên độ càng lớn thì cường độ âm càng lớn."},
    {id:"p6-q1",q:"Lực 20 N kéo vật đi 5 m cùng hướng. Công của lực là?",a:["4 J","25 J","100 J","400 J"],i:2,why:"A = F·s = 20·5 = 100 J vì lực cùng hướng chuyển động."},
    {id:"p4-q4",q:"Định luật I Niu-tơn còn gọi là định luật nào?",a:["Quán tính","Tác dụng – phản tác dụng","Bảo toàn năng lượng","Khúc xạ"],i:0,why:"Định luật I khẳng định mọi vật có quán tính."},
    {id:"p18-q2",q:"Kim đồng hồ đẩy ngược chiều thì cần làm gì?",a:["Đổi cực hai đầu đồng hồ","Tăng thang đo","Giảm thang đo","Để nguyên"],i:0,why:"Đấu nhầm cực làm kim lệch ngược, cần đổi hai đầu dây."},
    {id:"p22-q1",q:"Lực đẩy Ác-si-mét phụ thuộc vào đại lượng nào?",a:["Khối lượng vật","Thể tích phần nhúng","Chiều cao bình","Nhiệt độ nước"],i:1,why:"Fđ = d·V, tỉ lệ với thể tích phần vật nằm trong chất lỏng."},
    {id:"p25-q4",q:"Âm thanh truyền nhanh nhất trong môi trường nào?",a:["Chân không","Không khí","Nước","Thép"],i:3,why:"Chất rắn như thép truyền âm nhanh hơn chất lỏng và chất khí."},
    {id:"p37-q1",q:"Điện áp đặt vào một dẫn thể thuần trở tăng gấp ba. Dòng điện?",a:["Giảm còn một phần ba","Tăng gấp ba","Không đổi","Tăng gấp chín"],i:1,why:"I tỉ lệ thuận với U khi R không đổi."},
    {id:"p39-q1",q:"Hai điện trở 6 Ω và 3 Ω mắc song song cho tổng điện trở là?",a:["9 Ω","4,5 Ω","2 Ω","1 Ω"],i:2,why:"1/R = 1/6 + 1/3 = 1/2 nên R = 2 Ω."},
    {id:"p41-q1",q:"Vì sao không nên cắm điện khi tay ướt?",a:["Nước làm dòng điện yếu đi","Nước làm pin hết nhanh hơn","Nước tăng dẫn điện, dễ gây giật","Tay ướt làm đèn mờ đi"],i:2,why:"Da ướt dẫn điện tốt hơn nên dòng qua cơ thể lớn hơn."},
    {id:"p42-q5",q:"Đồ thị quãng đường theo thời gian của chuyển động thẳng đều là gì?",a:["Đường thẳng xiên","Đường cong","Đường nằm ngang","Đường thẳng đứng"],i:0,why:"Vì s = v·t với v không đổi nên đồ thị là đường thẳng."},
    {id:"p44-q5",q:"Vật trượt đều trên mặt nhám dưới lực kéo ngang 15 N. Lực ma sát trượt bằng?",a:["0 N","7,5 N","15 N","30 N"],i:2,why:"Chuyển động đều nên hợp lực bằng 0, ma sát cân bằng lực kéo."},
    {id:"p51-q1",q:"Công thức áp suất chất lỏng theo độ sâu là?",a:["p = d·h","p = F/S","p = m·g","p = V/h"],i:0,why:"Áp suất tăng theo trọng lượng riêng và độ sâu."},
    {id:"p7-q2",q:"Công thức chiết suất n = c/v cho biết gì?",a:["Nhiệt độ môi trường","Tỉ số tốc độ ánh sáng trong chân không và môi trường","Độ to của âm","Khối lượng vật"],i:1,why:"n là tỉ số giữa tốc độ ánh sáng trong chân không và trong môi trường."},
    {id:"p5-q3",q:"Âm có tần số 500 Hz so với âm 250 Hz thì nghe như thế nào?",a:["Cao hơn","Trầm hơn","To hơn","Nhỏ hơn"],i:0,why:"Tần số càng lớn thì cao độ càng cao; 500 Hz nghe cao hơn 250 Hz."},
    {id:"p23-q2",q:"Vật rơi tự do, bỏ qua ma sát. Động năng của vật?",a:["Tăng dần","Giảm dần","Không đổi","Bằng không"],i:0,why:"Vận tốc tăng dần nên động năng tăng dần."},
    {id:"p46-q1",q:"Góc tới được đo so với đường nào?",a:["Mặt gương","Pháp tuyến tại điểm tới","Tia phản xạ","Đường nằm ngang"],i:1,why:"Theo quy ước, góc tới là góc giữa tia tới và pháp tuyến."},
    {id:"p47-q5",q:"Để thu ảnh thật lớn hơn vật bằng thấu kính hội tụ, cần đặt vật ở đâu?",a:["Trong tiêu cự","Giữa tiêu điểm và hai lần tiêu cự","Xa hơn hai lần tiêu cự","Đúng tại tiêu điểm"],i:1,why:"Khi f < d < 2f thì ảnh thật, ngược chiều và lớn hơn vật."}
    ]
  },
  v2lungcu: {
    sub: 'math', pieces: 5,
    qs: [
    {id:"m2-q3",q:"Rút gọn √12.",a:["2√3","3√2","4√3","6"],i:0,why:"√12 = √(4·3) = 2√3."},
    {id:"m30-q4",q:"Rút gọn √50 về dạng a√b với b nhỏ nhất.",a:["5√2","2√5","10√5","25√2"],i:0,why:"√50 = √(25·2) = 5√2."},
    {id:"m33-q2",q:"Giải −3x < 9.",a:["x < −3","x > −3","x < 3","x > 3"],i:1,why:"Chia cho −3 < 0 nên đổi chiều: x > −3."},
    {id:"m52-q4",q:"Hai đường thẳng y = 2x + 1 và y = 2x − 4 có vị trí nào?",a:["Cắt nhau","Song song","Trùng nhau","Vuông góc"],i:1,why:"Cùng hệ số góc 2, khác hệ số tự do nên song song."},
    {id:"m8-q2",q:"Điều kiện xác định của 1/(x − 3) là?",a:["x ≠ 3","x > 3","x = 3","mọi x"],i:0,why:"Mẫu x − 3 phải khác 0."},
    {id:"m4-q4",q:"Tam giác vuông có hai cạnh chân 3 và 4. Cạnh huyền?",a:["5","6","7","12"],i:0,why:"Theo Py-ta-go: √(9 + 16) = 5."},
    {id:"m35-q5",q:"Trong bài toán lập hệ, việc kiểm tra nghiệm nhằm mục đích gì?",a:["Tăng số ẩn","Loại nghiệm không phù hợp thực tế","Đổi hệ số góc","Rút gọn căn thức"],i:1,why:"Nghiệm toán học có thể âm hoặc không nguyên, không phù hợp với số đồ vật, số người."},
    {id:"m38-q1",q:"Cho x² − 8x + 15 = 0 có hai nghiệm x₁, x₂. Tính x₁ + x₂.",a:["−8","8","15","−15"],i:1,why:"Theo Viète, x₁ + x₂ = −b/a = 8."},
    {id:"m43-q2",q:"Trọng tâm G của tam giác ABC chia trung tuyến AM với AG:GM bằng bao nhiêu?",a:["1:1","2:1","3:1","1:2"],i:1,why:"Trọng tâm cách đỉnh một đoạn gấp đôi đoạn tới trung điểm cạnh."},
    {id:"m45-q2",q:"Biết tan A = 3/4 với A nhọn. Tính sin A.",a:["3/5","4/5","3/4","5/3"],i:0,why:"Đối : kề : huyền = 3 : 4 : 5 nên sin A = 3/5."},
    {id:"m54-q3",q:"Có 220k thì đi được tối đa bao nhiêu km?",a:["5","6","7","11"],i:1,why:"100 + 20x ≤ 220 → x ≤ 6."},
    {id:"m10-q1",q:"Tứ giác nội tiếp có góc A = 80°. Góc C bằng?",a:["80°","100°","20°","160°"],i:1,why:"A + C = 180° → C = 100°."},
    {id:"m6-q3",q:"Phương trình x² + x + 1 = 0 có mấy nghiệm thực?",a:["2","1","0","vô số"],i:2,why:"Δ = 1 − 4 = −3 < 0, vô nghiệm."},
    {id:"m14-q1",q:"Phương trình x² − 7x + 12 = 0 có hai nghiệm là?",a:["2 và 6","3 và 4","−3 và −4","1 và 12"],i:1,why:"Tích 12, tổng 7 → 3 và 4."},
    {id:"m16-q1",q:"Đỉnh của parabol y = x² − 2x + 3 là?",a:["(1; 2)","(−1; 2)","(1; 3)","(2; 1)"],i:0,why:"x = −b/2a = 1, y = 1 − 2 + 3 = 2."},
    {id:"m18-q4",q:"P(A) = 0,4; P(B) = 0,3; A và B độc lập. P(A và B) bằng?",a:["0,1","0,12","0,7","0,42"],i:1,why:"0,4 · 0,3 = 0,12."},
    {id:"m21-q2",q:"Độ dài của vectơ (3; 4) là?",a:["7","12","25","5"],i:3,why:"|(3; 4)| = √(3² + 4²) = 5."},
    {id:"m24-q1",q:"Cấp số nhân 2; 6; 18; ... có công bội là?",a:["2","3","6","12"],i:1,why:"6/2 = 3 và 18/6 = 3."},
    {id:"m27-q1",q:"Góc nội tiếp chắn cung 120° bằng?",a:["60°","120°","240°","30°"],i:0,why:"Góc nội tiếp bằng nửa số đo cung: 120°/2 = 60°."},
    {id:"m29-q2",q:"Gieo một xúc xắc hai lần. Số kết quả có thứ tự là?",a:["6","12","36","64"],i:2,why:"Mỗi lần có 6 kết quả: 6·6 = 36."},
    {id:"m41-q3",q:"Giải −x² + 9 ≤ 0.",a:["−3 ≤ x ≤ 3","x ≤ −3 hoặc x ≥ 3","x ≥ 3","Mọi x"],i:1,why:"Tương đương x² ≥ 9 nên x ≤ −3 hoặc x ≥ 3."},
    {id:"m46-q5",q:"Đường thẳng d cách tâm O một đoạn bằng bán kính R. d là gì của đường tròn?",a:["Cát tuyến","Tiếp tuyến","Đường kính","Không cắt"],i:1,why:"Khoảng cách từ tâm đến đường thẳng bằng bán kính thì đường thẳng tiếp xúc đường tròn."},
    {id:"m49-q1",q:"Khi làm bài trắc nghiệm, bước nên làm đầu tiên là gì?",a:["Đoán đáp án","Đọc kỹ đề và xác định dữ kiện","Chọn đáp án dài nhất","Bỏ qua câu khó"],i:1,why:"Hiểu đúng đề và dữ kiện giúp tránh chọn nhầm phương án dù biết công thức."},
    {id:"m56-q2",q:"Góc ở tâm chắn cung 80°. Số đo góc nội tiếp chắn cùng cung là?",a:["20°","40°","80°","160°"],i:1,why:"Góc nội tiếp bằng nửa góc ở tâm cùng cung: 80/2 = 40°."}
    ]
  },
  v2vuong: {
    sub: 'physics', pieces: 6,
    qs: [
    {id:"p2-q2",q:"Dụng cụ đo hiệu điện thế là?",a:["Ampe kế","Vôn kế","Nhiệt kế","Cân"],i:1,why:"Vôn kế mắc song song với đoạn mạch cần đo hiệu điện thế."},
    {id:"p12-q1",q:"Dây có R = 10 Ω, đặt dưới U = 20 V. Dòng điện chạy là?",a:["0,5 A","2 A","10 A","30 A"],i:1,why:"I = U/R = 20/10 = 2 A."},
    {id:"p17-q3",q:"Nước từ 25 °C lên 70 °C thì Δt là?",a:["25 °C","45 °C","70 °C","95 °C"],i:1,why:"Δt = 70 − 25 = 45 °C."},
    {id:"p30-q1",q:"Đơn vị nhiệt độ trong hệ SI là gì?",a:["Kelvin","Ampe","Pa","J"],i:0,why:"Kelvin (K) là đơn vị gốc của nhiệt độ trong hệ SI."},
    {id:"p32-q1",q:"Nước trong ấm nóng lên chủ yếu nhờ cách truyền nhiệt nào?",a:["Dẫn nhiệt trong nước","Đối lưu trong nước","Bức xạ qua thành ấm","Ma sát chất lỏng"],i:1,why:"Phần nước nóng nhẹ hơn đi lên, phần lạnh xuống dưới tạo đối lưu."},
    {id:"p34-q1",q:"Điều kiện để có dòng điện chạy trong dây dẫn là gì?",a:["Có nguồn điện và mạch dẫn kín","Dây được nung nóng","Dây đặt gần nam châm","Dây có màu đồng"],i:0,why:"Cần có nguồn điện tạo hiệu điện thế và mạch dẫn phải kín."},
    {id:"p49-q2",q:"Ba lần đo 10,2 cm; 10,4 cm; 10,1 cm. Giá trị trung bình là?",a:["10,1 cm","10,2 cm","10,23 cm","10,4 cm"],i:1,why:"(10,2 + 10,4 + 10,1)/3 ≈ 10,23 cm; làm tròn đến 0,1 cm là 10,2 cm."},
    {id:"p55-q4",q:"Cách bảo vệ thính giác khi nghe nhạc to?",a:["Tăng volume","Giảm volume và nghỉ ngơi","Nghe liên tục","Đặt tai gần loa"],i:1,why:"Giảm cường độ và thời gian tiếp xúc giúp bảo vệ tai."},
    {id:"p6-q2",q:"Động năng của vật 2 kg chuyển động với v = 3 m/s là?",a:["3 J","6 J","9 J","18 J"],i:2,why:"Wđ = ½·2·3² = 9 J."},
    {id:"p13-q1",q:"Hai điện trở 2 Ω và 3 Ω mắc nối tiếp cho tổng điện trở?",a:["1 Ω","1,2 Ω","5 Ω","6 Ω"],i:2,why:"Nối tiếp: R = 2 + 3 = 5 Ω."},
    {id:"p18-q3",q:"Nên chọn thang đo thế nào khi chưa biết giá trị cần đo?",a:["Thang nhỏ nhất","Thang lớn nhất","Thang bất kỳ","Không cần chọn"],i:1,why:"Chọn thang lớn trước để tránh quá tải, rồi chỉnh nhỏ dần."},
    {id:"p22-q2",q:"Vật nhúng hoàn toàn thì thể tích dùng trong công thức là?",a:["Thể tích toàn bộ vật","Một nửa thể tích","Thể tích bình","Bằng không"],i:0,why:"Nhúng hoàn toàn thì V chính là thể tích toàn bộ vật."},
    {id:"p26-q1",q:"Hai cực cùng tên của nam châm thì?",a:["Hút nhau","Đẩy nhau","Không tác dụng","Triệt tiêu"],i:1,why:"Cùng cực đẩy nhau, khác cực hút nhau."},
    {id:"p37-q2",q:"Đồ thị I theo U của dẫn thể thuần trở là đường thẳng đi qua điểm nào?",a:["Gốc tọa độ","Điểm (1 A; 0 V)","Điểm (0 A; 1 V)","Điểm (1 A; 1 V)"],i:0,why:"U = 0 thì I = 0 nên đồ thị luôn qua gốc tọa độ."},
    {id:"p39-q2",q:"Điện áp 12 V đặt vào hai nhánh song song 4 Ω và 6 Ω. Dòng qua nhánh 4 Ω là?",a:["2 A","3 A","5 A","12 A"],i:1,why:"Mỗi nhánh có U = 12 V nên I₁ = 12/4 = 3 A."},
    {id:"p41-q2",q:"Aptomat tự động ngắt khi nào?",a:["Dòng điện vượt giá trị định mức","Điện áp giảm nhẹ","Có người đứng trong phòng","Đèn sáng yếu"],i:0,why:"Aptomat bảo vệ mạch khi quá tải hoặc chạm mát."},
    {id:"p43-q1",q:"Vật 4 kg nhận gia tốc 2,5 m/s². Hợp lực tác dụng là?",a:["6,5 N","10 N","1,6 N","40 N"],i:1,why:"F = m·a = 4·2,5 = 10 N."},
    {id:"p45-q1",q:"Lực 200 N tác dụng lên diện tích 0,02 m². Áp suất là?",a:["4 Pa","100 Pa","10 000 Pa","200 000 Pa"],i:2,why:"p = F/S = 200/0,02 = 10 000 Pa."},
    {id:"p51-q2",q:"Chất lỏng có d = 8000 N/m³ ở độ sâu 1,5 m gây áp suất bằng?",a:["8000 Pa","12000 Pa","16000 Pa","120000 Pa"],i:1,why:"p = d·h = 8000·1,5 = 12000 Pa."},
    {id:"p7-q3",q:"Hiện tượng ánh sáng trắng tách thành nhiều màu gọi là?",a:["Phản xạ","Tán xạ","Tán sắc","Dẫn nhiệt"],i:2,why:"Tán sắc làm các màu khúc xạ khác nhau và tách ra."},
    {id:"p5-q4",q:"Tiếng động phát ra cách người nghe 340 m. Nghe thấy sau bao lâu?",a:["0,1 s","1 s","3,4 s","34 s"],i:1,why:"t = s/v = 340/340 = 1 s."},
    {id:"p23-q3",q:"Vật 2 kg ở cao 5 m (g = 10) có thế năng là?",a:["10 J","50 J","100 J","200 J"],i:2,why:"Wt = mgh = 2·10·5 = 100 J."},
    {id:"p46-q2",q:"Tia tới hợp với mặt gương góc 20°. Góc phản xạ bằng?",a:["20°","70°","140°","110°"],i:1,why:"Góc tới tính với pháp tuyến là 90° − 20° = 70°."},
    {id:"p48-q1",q:"Đặt cực Bắc của kim nam châm nhỏ gần cực Nam của một nam châm thẳng. Cực Bắc của kim hướng về đâu?",a:["Về cực Bắc của nam châm","Về cực Nam của nam châm","Luôn hướng lên trời","Không xác định được"],i:1,why:"Cực Bắc của kim theo chiều từ trường, hướng vào cực S của nam châm."}
    ]
  },
  v2saphin: {
    sub: 'english', pieces: 5,
    qs: [
    {id:"e6-q2",q:"Trọng âm của từ enjoy rơi vào âm tiết nào?",a:["1","2","3","Không có"],i:1,why:"enJOY — nhấn âm tiết thứ 2. Đọc thử: en-JOY!"},
    {id:"e10-q4",q:"Our flight ___ at 6 p.m. according to the timetable.",a:["leaves","will leave","left","is left"],i:0,why:"Lịch trình cố định dùng present simple: leaves."},
    {id:"e29-q3",q:"Which word is a clear signal for the past simple?",a:["Yesterday","Now","Tomorrow","Always"],i:0,why:"Yesterday chỉ thời điểm đã xong; now là hiện tại tiếp diễn, always là thói quen."},
    {id:"e31-q3",q:"Look at those dark clouds! It ___ rain soon.",a:["will","is going to","was going to","rained"],i:1,why:"Có bằng chứng nhìn thấy trước → is going to rain."},
    {id:"e49-q4",q:"Which word signals a habit?",a:["yesterday","every day","tomorrow","now"],i:1,why:"every day chỉ thói quen lặp lại."},
    {id:"e55-q2",q:"This gift is from ___.",a:["I","me","my","mine"],i:1,why:"Sau giới từ from dùng đại từ tân ngữ me."},
    {id:"e2-q5",q:"They have lived here ___ 5 years.",a:["since","for","from","during"],i:1,why:"for + khoảng thời gian (5 years); since + mốc (2020)."},
    {id:"e13-q1",q:"This book is ___ than that one.",a:["interesting","more interesting","most interesting","interestinger"],i:1,why:"interesting dài → more interesting than."},
    {id:"e16-q1",q:"You ___ wear a helmet when riding a motorbike.",a:["must","might","can","would"],i:0,why:"Đội mũ bảo hiểm là bắt buộc → must."},
    {id:"e18-q3",q:"It is ___ to walk alone at night. (danger)",a:["dangerously","endanger","danger","dangerous"],i:3,why:"Sau It is cần tính từ → dangerous."},
    {id:"e21-q2",q:"I bought a new ___ to charge my laptop.",a:["charging","charged","charger","charge"],i:2,why:"Cần danh từ chỉ vật → charger (sạc)."},
    {id:"e34-q3",q:"The road ___ at the moment, so please take another route.",a:["repairs","is repairing","is being repaired","was repaired"],i:2,why:"at the moment + bị động tiếp diễn → is being repaired."},
    {id:"e36-q5",q:"Which noun is uncountable?",a:["Advice","Suggestion","Applicant","Interview"],i:0,why:"advice là danh từ không đếm được; không nói \"an advice\"."},
    {id:"e38-q5",q:"The bag belongs to Tom. It is ___.",a:["him","his","he","himself"],i:1,why:"belongs to Tom → chiếc túi là của anh ấy → his."},
    {id:"e41-q1",q:"His advice was very ___. (use)",a:["use","useful","usefully","usefulness"],i:1,why:"Sau very cần tính từ → useful."},
    {id:"e51-q2",q:"Our school has been here ___ 2005.",a:["for","since","in","at"],i:1,why:"Since đi với mốc thời gian bắt đầu."},
    {id:"e56-q1",q:"The match was cancelled ___ the field was flooded.",a:["because","because of","although","however"],i:0,why:"Sau because là một mệnh đề có chủ ngữ và động từ."},
    {id:"e4-q3",q:"Yesterday he said that he ___ busy.",a:["is","was","will be","are"],i:1,why:"Có mốc quá khứ Yesterday và tường thuật lùi thì: is → was."},
    {id:"e5-q5",q:"Từ however trong bài đọc báo hiệu điều gì?",a:["Nguyên nhân","Đối lập","Thời gian","Ví dụ"],i:1,why:"However giống but: chuyển hướng ý đang nói."},
    {id:"e23-q2",q:"He ___ be at the library; I saw him at the gym.",a:["must","can't","may","should"],i:1,why:"Bạn vừa thấy ở phòng gym → chắc chắn không ở thư viện."},
    {id:"e25-q4",q:"He said yesterday, 'I am busy.' → He said he ___ busy.",a:["is","was","has been","will be"],i:1,why:"Có mốc quá khứ yesterday; lùi thì am → was."},
    {id:"e28-q1",q:"Which opening suits a formal email?",a:["Hi mate,","Dear Mr. Smith,","Yo!","Hey there,"],i:1,why:"Dear + họ/tên là cách mở đầu trang trọng."},
    {id:"e44-q2",q:"This is the village ___ I was born.",a:["which","where","who","that"],i:1,why:"Chỉ nơi sinh ra và không có giới từ → where."},
    {id:"e46-q1",q:"If I ___ you, I would apologise.",a:["am","were","was","will be"],i:1,why:"Câu điều kiện loại 2 dùng were cho mọi ngôi: If I were you."}
    ]
  },
  v3cuchi: {
    sub: 'math', pieces: 6,
    qs: [
    {id:"m2-q4",q:"Tính √18 − √8.",a:["√10","√2","2√2","10"],i:1,why:"√18 = 3√2, √8 = 2√2, hiệu bằng √2."},
    {id:"m30-q5",q:"Giá trị của ∛(−27) là bao nhiêu?",a:["3","−3","Không tồn tại","−9"],i:1,why:"(−3)³ = −27 nên ∛(−27) = −3."},
    {id:"m33-q3",q:"Tập nghiệm của 2x + 5 > 1 là?",a:["x > −2","x < −2","x > 3","x < 3"],i:0,why:"2x > −4 nên x > −2."},
    {id:"m53-q1",q:"Biểu đồ ghi điểm 7: 2 học sinh, 8: 3 học sinh, 9: 1 học sinh. Tổng số học sinh là?",a:["5","6","7","8"],i:1,why:"2 + 3 + 1 = 6 học sinh."},
    {id:"m8-q3",q:"Giải (2x − 1)/(x + 2) = 0.",a:["x = 1/2","x = −2","x = 0","vô nghiệm"],i:0,why:"Tử bằng 0: 2x − 1 = 0 → x = 1/2, thỏa điều kiện x ≠ −2."},
    {id:"m4-q5",q:"tan A = 1 với góc nhọn A khi A bằng?",a:["30°","45°","60°","90°"],i:1,why:"tan 45° = 1."},
    {id:"m36-q1",q:"Hàm số y = −2x + 3 đồng biến hay nghịch biến trên R?",a:["Đồng biến","Nghịch biến","Không đổi","Tùy thuộc x"],i:1,why:"Hệ số a = −2 < 0 nên hàm nghịch biến."},
    {id:"m38-q2",q:"Cho 3x² + 6x − 7 = 0. Tính tích hai nghiệm.",a:["7/3","−7/3","2","−2"],i:1,why:"x₁x₂ = c/a = −7/3."},
    {id:"m43-q3",q:"Tam giác có đáy 8 cm và đường cao tương ứng 5 cm. Diện tích là?",a:["13 cm²","20 cm²","40 cm²","80 cm²"],i:1,why:"S = ½·8·5 = 20 cm²."},
    {id:"m45-q3",q:"Giá trị của sin 30° là?",a:["1/2","√2/2","√3/2","1"],i:0,why:"Trong tam giác vuông có góc 30°, cạnh đối góc đó bằng nửa cạnh huyền."},
    {id:"m54-q4",q:"Chi phí 100k cố định cộng 20k mỗi km, thu 50k cho mỗi km đi được (kể cả km đầu). Cần ít nhất bao nhiêu km để có lãi?",a:["3 km","4 km","5 km","6 km"],i:1,why:"Doanh thu 50x lớn hơn chi phí 100 + 20x khi x > 10/3, nên số km nguyên nhỏ nhất là 4."},
    {id:"m10-q2",q:"Đa giác đều 6 cạnh có góc ở tâm bằng?",a:["30°","60°","90°","120°"],i:1,why:"360°/6 = 60°."},
    {id:"m6-q5",q:"Đồ thị y = −2x² có bề lõm?",a:["Lên","Xuống","Ngang","Không phải parabol"],i:1,why:"a = −2 < 0 nên parabol quay bề lõm xuống."},
    {id:"m14-q2",q:"Δ của phương trình 2x² − 4x + 1 bằng?",a:["4","8","12","16"],i:1,why:"Δ = (−4)² − 4·2·1 = 16 − 8 = 8."},
    {id:"m16-q3",q:"Trục đối xứng của y = 2x² + 8x + 1 là?",a:["x = 2","x = −2","x = 4","x = −4"],i:1,why:"x = −8/(2·2) = −2."},
    {id:"m19-q1",q:"Khoảng cách giữa A(1; 2) và B(4; 6) là?",a:["3","4","5","7"],i:2,why:"AB = √(3² + 4²) = √25 = 5."},
    {id:"m21-q3",q:"Cho a = (1; 2) và b = (3; −1). Tổng a + b là?",a:["(4; 1)","(2; 3)","(−2; 3)","(3; −2)"],i:0,why:"Cộng tọa độ: (1 + 3 ; 2 − 1) = (4; 1)."},
    {id:"m24-q2",q:"Số hạng thứ 5 của dãy 3; 6; 12; ... là?",a:["24","36","48","96"],i:2,why:"u₅ = 3·2⁴ = 48."},
    {id:"m27-q2",q:"Góc nội tiếp chắn một đường kính bằng?",a:["45°","60°","90°","180°"],i:2,why:"Đường kính chắn cung 180°, nửa cung là 90°."},
    {id:"m29-q3",q:"Chọn 2 bạn trong 4 bạn, không kể thứ tự. Có mấy cách?",a:["4","6","8","12"],i:1,why:"C(4; 2) = 4·3/(2·1) = 6."},
    {id:"m41-q5",q:"Giải (x − 1)(x + 4) > 0.",a:["−4 < x < 1","x < −4 hoặc x > 1","x > 1","x < −4"],i:1,why:"Hai nghiệm là 1 và −4, hệ số x² dương nên tam thức dương ngoài hai nghiệm."},
    {id:"m47-q1",q:"Tứ giác ABCD nội tiếp có góc B = 115°. Tính góc D.",a:["55°","65°","115°","230°"],i:1,why:"B + D = 180° nên D = 180° − 115° = 65°."},
    {id:"m49-q2",q:"Giải phương trình có ẩn ở mẫu, việc bắt buộc là?",a:["Bình phương hai vế","Tìm điều kiện xác định","Nhân cả hai vế với x","Bỏ qua nghiệm lạ"],i:1,why:"Mẫu phải khác 0, nên phải đặt điều kiện xác định trước khi giải."},
    {id:"m56-q3",q:"Tứ giác ABCD nội tiếp, góc B = 110°. Góc D bằng?",a:["70°","110°","140°","20°"],i:0,why:"Hai góc đối bổ sung: 180° − 110° = 70°."}
    ]
  },
  v3quangtri: {
    sub: 'physics', pieces: 5,
    qs: [
    {id:"p2-q3",q:"Chiều dòng điện quy ước đi từ đâu đến đâu?",a:["Âm sang dương","Dương sang âm","Dưới lên trên","Tùy chiều dây dẫn"],i:1,why:"Quy ước chiều dòng điện là từ cực dương sang cực âm ngoài nguồn."},
    {id:"p12-q2",q:"Đơn vị đo điện trở là?",a:["A","V","Ω","W"],i:2,why:"Điện trở đo bằng ôm, ký hiệu Ω."},
    {id:"p17-q4",q:"Thang đo của nhiệt kế y tế nằm trong khoảng nào?",a:["0–100 °C","35–42 °C","−10–10 °C","20–30 °C"],i:1,why:"Nhiệt kế y tế đo nhiệt độ cơ thể người, khoảng 35–42 °C."},
    {id:"p30-q2",q:"Nhiệt độ −10 °C tương ứng với bao nhiêu kelvin?",a:["263 K","283 K","383 K","−263 K"],i:0,why:"T = t + 273 = −10 + 273 = 263 K."},
    {id:"p32-q2",q:"Cán gỗ của chảo nóng không gây bỏng vì gỗ?",a:["Dẫn nhiệt kém","Dẫn nhiệt rất tốt","Phản xạ nhiệt","Không hấp thụ nhiệt"],i:0,why:"Gỗ dẫn nhiệt kém nên nhiệt truyền rất chậm tới tay."},
    {id:"p34-q2",q:"Trong dây kim loại, ê-lê-trôn tự do chuyển động theo chiều nào?",a:["Từ cực dương sang cực âm ngoài nguồn","Từ cực âm sang cực dương ngoài nguồn","Không có hướng xác định","Theo chiều kim đồng hồ"],i:1,why:"Ê-lê-trôn mang điện âm nên chuyển động ngược chiều dòng điện quy ước."},
    {id:"p49-q3",q:"Một trong năm lần đo cho 15,2 cm, bốn lần còn lại quanh 10,2 cm. Nên xử lý thế nào?",a:["Giữ nguyên và lấy trung bình cả năm","Bỏ lần đo lệch rồi lấy trung bình bốn lần còn lại","Chọn lần lớn nhất","Chọn lần nhỏ nhất"],i:1,why:"Lần đo lệch hẳn là sai số thô, cần loại trước khi lấy trung bình."},
    {id:"p56-q1",q:"Hai điện trở 3 Ω và 6 Ω nối tiếp vào nguồn 18 V. Dòng qua mỗi điện trở là?",a:["1 A","2 A","3 A","6 A"],i:1,why:"Tổng điện trở 9 Ω, I = 18/9 = 2 A; mạch nối tiếp có cùng dòng."},
    {id:"p6-q3",q:"Thế năng của vật 1 kg ở cao 10 m là? (lấy g = 10 m/s²)",a:["10 J","50 J","100 J","1000 J"],i:2,why:"Wt = mgh = 1·10·10 = 100 J."},
    {id:"p13-q2",q:"Hai điện trở 6 Ω mắc song song cho tổng điện trở?",a:["12 Ω","6 Ω","3 Ω","1 Ω"],i:2,why:"Hai điện trở bằng nhau mắc song song: R = 6/2 = 3 Ω."},
    {id:"p18-q4",q:"Ampe kế có thang 0–3 A, kim ở vạch giữa. Kết quả là?",a:["0,5 A","1 A","1,5 A","3 A"],i:2,why:"Vạch giữa của thang 0–3 A là 1,5 A."},
    {id:"p22-q3",q:"Vật nổi cân bằng trên mặt nước khi?",a:["P > Fđ","P = Fđ","P < Fđ","Fđ = 0"],i:1,why:"Ở trạng thái nổi cân bằng, trọng lực bằng lực đẩy."},
    {id:"p26-q2",q:"Ngoài nam châm, đường sức từ đi?",a:["Từ N sang S","Từ S sang N","Theo chiều kim đồng hồ","Không có chiều"],i:0,why:"Quy ước đường sức từ đi ra cực N và vào cực S."},
    {id:"p37-q3",q:"Đèn ghi 6 V – 3 W sáng bình thường. Dòng định mức của đèn là?",a:["0,5 A","2 A","3 A","18 A"],i:0,why:"I = P/U = 3/6 = 0,5 A."},
    {id:"p39-q3",q:"Trong mạch song song, dòng tổng bằng gì?",a:["Hiệu dòng các nhánh","Tổng dòng các nhánh","Dòng lớn nhất trong mạch","Điện áp chia cho thời gian"],i:1,why:"Dòng điện chia ở điểm nhánh rồi hợp lại, nên I = ΣIᵢ."},
    {id:"p41-q3",q:"Dây dẫn bị hở vỏ thì cần xử lý thế nào?",a:["Dùng băng keo rồi tiếp tục cắm điện","Ngắt điện rồi bọc kín hoặc thay dây","Chạm thử để kiểm tra","Tiếp tục dùng nếu đèn vẫn sáng"],i:1,why:"Phải ngắt nguồn trước khi sửa để tránh chạm dây điện."},
    {id:"p43-q3",q:"Tay đẩy vào tường. Lực tường tác dụng lại tay có độ lớn thế nào?",a:["Nhỏ hơn lực tay đẩy","Bằng lực tay đẩy và ngược hướng","Cùng hướng với lực tay","Bằng 0"],i:1,why:"Đó là cặp lực tác dụng – phản tác dụng theo định luật III Niu-tơn."},
    {id:"p45-q2",q:"Áp suất do nước gây ra ở độ sâu 2 m là? (d = 10⁴ N/m³)",a:["2·10³ Pa","2·10⁴ Pa","5·10³ Pa","2·10⁵ Pa"],i:1,why:"p = d·h = 10⁴·2 = 2·10⁴ Pa."},
    {id:"p51-q3",q:"Hai điểm cùng độ sâu trong cùng một chất lỏng có áp suất?",a:["Bằng nhau","Bình rộng lớn hơn","Bình hẹp lớn hơn","Không so sánh được"],i:0,why:"Áp suất không phụ thuộc hình dạng bình."},
    {id:"p7-q4",q:"(Nâng cao) Điều kiện để có phản xạ toàn phần là ánh sáng đi từ?",a:["n nhỏ sang n lớn","n lớn sang n nhỏ","Chân không sang nước","Khí sang chất rắn"],i:1,why:"Cần đi từ môi trường chiết suất lớn sang nhỏ và góc tới đủ lớn."},
    {id:"p9-q1",q:"Hiện tượng cảm ứng điện từ là gì?",a:["Dòng điện sinh nhiệt","Từ trường biến thiên sinh dòng điện","Ánh sáng sinh điện","Vật nóng sinh điện"],i:1,why:"Từ thông biến thiên qua mạch sinh dòng điện cảm ứng."},
    {id:"p23-q4",q:"Khi có ma sát, cơ năng của hệ?",a:["Luôn tăng","Giảm do hóa nhiệt","Không đổi","Bằng động năng"],i:1,why:"Ma sát biến một phần cơ năng thành nhiệt năng."},
    {id:"p46-q3",q:"Vật cách gương phẳng 0,5 m. Khoảng cách giữa vật và ảnh là?",a:["0,25 m","0,5 m","1 m","1,5 m"],i:2,why:"Ảnh cũng cách gương 0,5 m phía sau nên vật và ảnh cách nhau 1 m."},
    {id:"p48-q2",q:"Dây có dòng điện đặt trong từ trường chịu lực. Cách nào làm đổi chiều lực đó?",a:["Đổi chiều dòng điện hoặc chiều từ trường","Làm dây dài hơn","Giảm cường độ dòng điện","Đổi màu vỏ dây"],i:0,why:"Chiều lực phụ thuộc chiều dòng và chiều từ trường."}
    ]
  },
  v3dongloc: {
    sub: 'english', pieces: 5,
    qs: [
    {id:"e6-q3",q:"Câu hỏi ngữ âm thường kiểm tra điều gì?",a:["Ngữ pháp","Phát âm & trọng âm","Từ vựng chuyên ngành","Viết đoạn"],i:1,why:"Ngữ âm hỏi cách đọc và chỗ nhấn âm, không hỏi thì động từ."},
    {id:"e11-q1",q:"I ___ TV when the power went off.",a:["watch","was watching","have watched","watched"],i:1,why:"Hành động đang dở thì mất điện → was watching."},
    {id:"e29-q4",q:"He ___ up at six o’clock every morning.",a:["get","gets","got","is getting"],i:1,why:"every morning là thói quen; He là ngôi 3 số ít → gets up."},
    {id:"e31-q4",q:"The conference ___ at 9 a.m. tomorrow according to the programme.",a:["starts","will start","started","is starting"],i:0,why:"Theo chương trình/lịch trình cố định dùng hiện tại đơn: starts."},
    {id:"e50-q1",q:"The team ___ the report last Friday.",a:["finish","finished","finishes","are finishing"],i:1,why:"last Friday là dấu hiệu quá khứ đơn."},
    {id:"e55-q3",q:"___ name is Lan.",a:["She","Her","Hers","Him"],i:1,why:"Trước danh từ name dùng tính từ sở hữu Her."},
    {id:"e7-q1",q:"Từ nào chỉ di sản?",a:["heritage","habit","harvest","horizon"],i:0,why:"heritage = di sản; đừng nhầm với habit = thói quen."},
    {id:"e13-q2",q:"Mount Everest is ___ mountain in the world.",a:["high","higher","the highest","highest"],i:2,why:"So sánh nhất có the: the highest."},
    {id:"e16-q2",q:"___ I come in?",a:["Must","May","Will","Should"],i:1,why:"Xin phép lịch sự → May I come in?"},
    {id:"e18-q4",q:"He spoke ___ during the meeting. (polite)",a:["polite","politely","politeness","impolite"],i:1,why:"Trạng từ sửa động từ spoke → politely."},
    {id:"e21-q3",q:"You should wash your hands to prevent ___.",a:["infection","infect","infectious","infecting"],i:0,why:"Sau prevent cần danh từ → infection."},
    {id:"e34-q4",q:"By next month, the new library ___.",a:["will finish","will be finished","has finished","finished"],i:1,why:"Mốc tương lai By next month + bị động → will be finished."},
    {id:"e37-q1",q:"She is interested ___ learning Vietnamese.",a:["in","on","at","with"],i:0,why:"Cụm cố định: interested in + V-ing."},
    {id:"e39-q1",q:"___ he is young, he has a lot of experience.",a:["Although","Because","So","Therefore"],i:0,why:"Trẻ nhưng giàu kinh nghiệm → nhượng bộ → Although."},
    {id:"e41-q2",q:"The ___ of the new road has reduced traffic jams. (construct)",a:["construct","construction","constructive","constructively"],i:1,why:"Sau The và trước of cần danh từ → construction."},
    {id:"e51-q3",q:"Have you cleaned your room ___?",a:["already","yet","still","ago"],i:1,why:"Yet đứng cuối câu hỏi/phủ định."},
    {id:"e56-q2",q:"___ he is tired, he keeps working.",a:["Because","Although","However","Because of"],i:1,why:"Câu mang nghĩa nhượng bộ: dù mệt nhưng vẫn làm việc."},
    {id:"e4-q4",q:"Do you know where ___?",a:["is he","he is","he was is","was he"],i:1,why:"Câu hỏi gián tiếp: chủ ngữ trước, động từ sau → he is."},
    {id:"e9-q1",q:"Cách đọc để tìm thông tin cụ thể (ngày, tên) là gì?",a:["Skimming","Scanning","Listening","Drafting"],i:1,why:"Scanning \"quét\" tìm chi tiết như mắt tìm số điện thoại."},
    {id:"e23-q3",q:"This ___ be Tom's bag — his name is on it.",a:["can't","might","must","need not"],i:2,why:"Có tên trên túi → must be, gần như chắc chắn."},
    {id:"e26-q1",q:"The woman ___ car was stolen called the police.",a:["who","which","whose","where"],i:2,why:"car thuộc về người phụ nữ → whose car."},
    {id:"e28-q2",q:"Which sentence closes a formal email best?",a:["See ya!","Yours sincerely,","Bye now!","Take care!"],i:1,why:"Yours sincerely, là lời kết trang trọng, các câu kia thân mật."},
    {id:"e44-q3",q:"The office, ___ windows face the park, is quiet.",a:["who","whose","which","whom"],i:1,why:"windows thuộc về văn phòng → whose windows."},
    {id:"e46-q2",q:"If she took the bus, she ___ late.",a:["isn’t","wouldn’t be","won’t be","wasn’t"],i:1,why:"Điều kiện loại 2: If + V2, would + V → wouldn’t be."}
    ]
  },
  v3longbien: {
    sub: 'physics', pieces: 6,
    qs: [
    {id:"p2-q4",q:"Cách mắc ampe kế vào mạch đúng là?",a:["Song song","Nối tiếp","Mắc vào hai cực pin","Không cần mắc"],i:1,why:"Ampe kế mắc nối tiếp để dòng cần đo chạy qua nó."},
    {id:"p12-q3",q:"Điện trở tăng khi nào?",a:["Dây dài hơn với cùng vật liệu và tiết diện","Dây ngắn hơn","Tiết diện lớn hơn","Điện áp nhỏ hơn"],i:0,why:"R = ρL/S; giữ ρ, S không đổi thì L tăng làm R tăng."},
    {id:"p21-q1",q:"Đơn vị đo áp suất là?",a:["N","J","Pa","W"],i:2,why:"Áp suất đo bằng pa (Pa) = N/m²."},
    {id:"p30-q3",q:"Khi nào nên đọc kết quả trên nhiệt kế?",a:["Ngay khi vừa nhúng vào nước","Khi cột chất lỏng đã đứng yên","Ngay sau khi lấy nhiệt kế ra","Khi bầu chạm đáy cốc"],i:1,why:"Cần đợi cột chất lỏng ổn định mới đọc."},
    {id:"p32-q3",q:"Áo màu đen khi phơi dưới nắng nóng hơn áo trắng vì?",a:["Hấp thụ bức xạ nhiều hơn","Phản xạ bức xạ nhiều hơn","Không hấp thụ bức xạ","Tự phát ra nhiệt"],i:0,why:"Màu đen hấp thụ phần lớn bức xạ tới."},
    {id:"p34-q3",q:"Hạt mang điện chuyển dời trong dây kim loại là gì?",a:["Ê-lê-trôn tự do","Prô-tôn","Nơ-trôn","Phân tử nước"],i:0,why:"Kim loại có ê-lê-trôn tự do di chuyển khi có điện trường."},
    {id:"p49-q4",q:"Độ dài 0,025 m bằng bao nhiêu cm?",a:["0,25 cm","2,5 cm","25 cm","250 cm"],i:1,why:"1 m = 100 cm nên 0,025 m = 2,5 cm."},
    {id:"p56-q2",q:"Hai nhánh song song 3 Ω và 6 Ω đặt dưới 18 V. Dòng qua nhánh 6 Ω là?",a:["1 A","2 A","3 A","6 A"],i:2,why:"Nhánh song song chịu 18 V nên I = 18/6 = 3 A."},
    {id:"p6-q4",q:"Máy sinh công 600 J trong 30 s. Công suất là?",a:["20 W","30 W","570 W","18 000 W"],i:0,why:"P = A/t = 600/30 = 20 W."},
    {id:"p13-q4",q:"Trong mạch song song, đại lượng nào bằng nhau ở hai nhánh?",a:["Cường độ dòng điện","Hiệu điện thế","Điện trở","Nhiệt độ"],i:1,why:"Hai nhánh mắc giữa cùng hai điểm nên có cùng hiệu điện thế."},
    {id:"p19-q2",q:"Trọng lực của vật hướng về đâu?",a:["Thẳng đứng xuống","Thẳng đứng lên","Theo chiều chuyển động","Ngang"],i:0,why:"Trọng lực là lực hút của Trái Đất, luôn hướng thẳng đứng xuống."},
    {id:"p24-q1",q:"Dụng cụ tách ánh sáng trắng thành dải màu là?",a:["Gương phẳng","Lăng kính","Thấu kính lõm","Ampe kế"],i:1,why:"Lăng kính làm các màu khúc xạ khác nhau nên tách ra."},
    {id:"p26-q3",q:"Dòng điện chạy trong dây dẫn sinh ra gì?",a:["Từ trường","Âm thanh","Ánh sáng","Trọng lực"],i:0,why:"Dòng điện luôn sinh từ trường quanh dây dẫn."},
    {id:"p37-q4",q:"Dẫn thể có R = 20 Ω chạy dòng 0,3 A. Điện áp giữa hai đầu là?",a:["0,015 V","6 V","60 V","20,3 V"],i:1,why:"U = I·R = 0,3·20 = 6 V."},
    {id:"p39-q4",q:"Một nhánh trong mạch song song bị hở. Chuyện gì xảy ra với nhánh còn lại?",a:["Cũng ngừng hoạt động","Vẫn hoạt động như cũ","Dòng tăng gấp đôi","Điện áp giảm còn 0"],i:1,why:"Mỗi nhánh là một đường riêng giữa hai điểm của nguồn."},
    {id:"p41-q4",q:"Tiếp địa cho vỏ kim loại của thiết bị nhằm mục đích gì?",a:["Làm thiết bị đẹp hơn","Dẫn dòng rò xuống đất, tránh giật","Tăng công suất thiết bị","Giảm điện trở của dây dẫn"],i:1,why:"Dòng rò đi qua dây tiếp địa thay vì đi qua người."},
    {id:"p43-q4",q:"Vật 5 kg nằm yên trên sàn ngang. Phản lực của sàn lớn bằng bao nhiêu? (g = 10 m/s²)",a:["5 N","10 N","50 N","500 N"],i:2,why:"Vật cân bằng nên phản lực bằng trọng lực mg = 50 N."},
    {id:"p45-q3",q:"Vật thể tích 0,002 m³ nhúng hoàn toàn vào nước. Lực đẩy là? (d = 10⁴ N/m³)",a:["2 N","20 N","200 N","5 N"],i:1,why:"Fđ = d·V = 10⁴·0,002 = 20 N."},
    {id:"p51-q4",q:"Độ sâu tăng gấp đôi thì áp suất chất lỏng?",a:["Giảm một nửa","Tăng gấp đôi","Không đổi","Tăng gấp bốn"],i:1,why:"p tỉ lệ thuận với h."},
    {id:"p8-q1",q:"Vật đặt ngoài tiêu cự thấu kính hội tụ cho ảnh nào?",a:["Ảo","Thật","Không có ảnh","Luôn nhỏ hơn vật"],i:1,why:"Ngoài tiêu cự thì các tia hội tụ thật phía sau thấu kính."},
    {id:"p9-q2",q:"Máy phát điện hoạt động dựa trên nguyên lý nào?",a:["Quán tính","Cảm ứng điện từ","Đối lưu","Khúc xạ"],i:1,why:"Quay cuộn dây trong từ trường làm từ thông biến thiên và sinh điện."},
    {id:"p27-q1",q:"Máy phát điện chuyển hóa năng lượng nào thành điện năng?",a:["Nhiệt năng","Cơ năng","Hóa năng","Quang năng"],i:1,why:"Quay roto (cơ năng) trong từ trường sinh dòng điện."},
    {id:"p46-q4",q:"Vật tiến lại gần gương phẳng 10 cm. Ảnh của vật thay đổi thế nào?",a:["Cũng tiến lại gần gương 10 cm","Lùi xa gương 10 cm","Không dịch chuyển","Phóng đại gấp đôi"],i:0,why:"Ảnh luôn đối xứng với vật qua gương nên dịch cùng một đoạn."},
    {id:"p48-q4",q:"Cuộn dây quay trong từ trường sinh ra dòng điện. Đó là hiện tượng gì?",a:["Cảm ứng điện từ","Phản xạ ánh sáng","Dẫn nhiệt","Quán tính"],i:0,why:"Từ thông qua cuộn biến thiên nên xuất hiện dòng cảm ứng."}
    ]
  },
  v3pacbo: {
    sub: 'math', pieces: 5,
    qs: [
    {id:"m2-q5",q:"Giá trị của ∛(−8) là?",a:["2","−2","không tồn tại","−4"],i:1,why:"(−2)³ = −8 nên ∛(−8) = −2."},
    {id:"m31-q1",q:"Rút gọn √48.",a:["4√3","3√4","16√3","8√3"],i:0,why:"√48 = √(16·3) = 4√3."},
    {id:"m33-q4",q:"Số nguyên nhỏ nhất thỏa mãn −x + 4 ≤ 7 là?",a:["−4","−3","3","4"],i:1,why:"−x ≤ 3 nên x ≥ −3; số nguyên nhỏ nhất là −3."},
    {id:"m53-q2",q:"Dữ liệu trên, điểm trung bình làm tròn đến một chữ số thập phân là?",a:["7,5","7,8","8,0","8,2"],i:1,why:"(7·2 + 8·3 + 9·1)/6 = 47/6 ≈ 7,83, làm tròn 7,8."},
    {id:"m8-q4",q:"Nghiệm của x² − 9 = 0 là?",a:["3","−3","3 và −3","9"],i:2,why:"x² − 9 = (x − 3)(x + 3) = 0."},
    {id:"m34-q1",q:"Cặp số nào là nghiệm của hệ {x + y = 6; x − y = 2}?",a:["(4; 2)","(2; 4)","(3; 3)","(5; 1)"],i:0,why:"Cộng hai phương trình được 2x = 8 nên x = 4, suy ra y = 2."},
    {id:"m36-q2",q:"Đường thẳng y = 4x − 8 cắt trục Ox tại điểm nào?",a:["(0; −8)","(2; 0)","(−2; 0)","(0; 2)"],i:1,why:"Đặt y = 0: 4x − 8 = 0 → x = 2."},
    {id:"m38-q3",q:"Biết S = x₁ + x₂ = 6 và P = x₁x₂ = 5. Tính x₁² + x₂².",a:["26","31","36","46"],i:0,why:"S² − 2P = 36 − 10 = 26."},
    {id:"m43-q4",q:"Phân giác góc A cắt BC tại D. Nếu AB = 6, AC = 3 thì BD:DC bằng?",a:["1:2","2:1","3:1","6:1"],i:1,why:"Theo định lý phân giác, BD/DC = AB/AC = 6/3 = 2."},
    {id:"m45-q4",q:"Nếu cos A = 0,8 và A nhọn thì sin A bằng?",a:["0,2","0,4","0,6","1,2"],i:2,why:"sin² A = 1 − 0,64 = 0,36 nên sin A = 0,6."},
    {id:"m57-q1",q:"Gieo xúc xắc công bằng, xác suất mặt 6 là?",a:["1/2","1/3","1/6","6"],i:2,why:"Có 6 mặt đồng khả năng nên P = 1/6."},
    {id:"m10-q3",q:"Góc trong của tam giác đều bằng?",a:["60°","90°","120°","180°"],i:0,why:"(3 − 2)·180°/3 = 60°."},
    {id:"m12-q1",q:"Giải hệ {x + y = 9; x − y = 3}. Tìm y.",a:["3","6","9","12"],i:0,why:"Cộng hai phương trình: 2x = 12 → x = 6, suy ra y = 3."},
    {id:"m14-q3",q:"Theo Viète, tích nghiệm của 3x² + 6x − 5 = 0 là?",a:["5/3","−5/3","2","−2"],i:1,why:"x₁x₂ = c/a = −5/3."},
    {id:"m16-q4",q:"Đồ thị y = x² − 4 cắt trục Ox tại?",a:["(2; 0) và (−2; 0)","(4; 0) và (−4; 0)","(0; −4)","không cắt"],i:0,why:"x² − 4 = 0 → x = ±2."},
    {id:"m19-q2",q:"Trung điểm của A(2; 3) và B(6; 7) là?",a:["(4; 5)","(3; 4)","(8; 10)","(2; 2)"],i:0,why:"((2 + 6)/2 ; (3 + 7)/2) = (4; 5)."},
    {id:"m21-q4",q:"Vectơ nào cùng hướng với (2; 3)?",a:["(3; 2)","(−2; −3)","(4; 6)","(2; −3)"],i:2,why:"(4; 6) = 2·(2; 3) nên cùng hướng."},
    {id:"m24-q3",q:"Dãy nào là cấp số nhân?",a:["1; 2; 3; 4","2; 4; 8; 16","1; 4; 9; 16","3; 6; 9; 12"],i:1,why:"Tỉ giữa hai số hạng liên tiếp luôn bằng 2."},
    {id:"m27-q3",q:"Tiếp tuyến MA = 6, cát tuyến qua M cắt đường tròn tại B, C với MB = 4. Tính MC.",a:["8","9","10","12"],i:1,why:"MA² = MB·MC → 36 = 4·MC → MC = 9."},
    {id:"m29-q4",q:"Dùng các chữ số 1; 2; 3 để lập số có ba chữ số khác nhau. Có mấy số?",a:["3","6","9","27"],i:1,why:"Số hoán vị của 3 chữ số là 3! = 6."},
    {id:"m42-q1",q:"Tìm tọa độ đỉnh của parabol y = x² − 4x + 7.",a:["(2; 3)","(−2; 3)","(2; 7)","(4; 7)"],i:0,why:"x = −(−4)/(2·1) = 2, y = 4 − 8 + 7 = 3."},
    {id:"m47-q2",q:"Đa giác đều 12 cạnh có góc ở tâm bằng?",a:["12°","24°","30°","60°"],i:2,why:"360°/12 = 30°."},
    {id:"m49-q3",q:"Sau khi bình phương để giải phương trình chứa căn, cần làm gì tiếp?",a:["Kết luận ngay","Kiểm tra nghiệm trong phương trình ban đầu","Cộng thêm một nghiệm","Đổi dấu tất cả nghiệm"],i:1,why:"Bình phương có thể sinh nghiệm lạ không thỏa phương trình ban đầu."},
    {id:"m56-q4",q:"Góc tạo bởi tiếp tuyến và dây cung chắn cung 100°. Góc đó bằng?",a:["50°","100°","200°","25°"],i:0,why:"Góc tiếp tuyến–dây cung bằng nửa số đo cung chắn."}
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

export const regionOf = (id) => { const m = /^v(\d)/.exec(String(id)); return VUNG1_POOL[id] ? (m ? 'v' + m[1] : 'v1') : ''; };
export const regionSeed = (userId, id, tries) => `${userId}|${id}|${Math.max(0, Math.floor(Number(tries) || 0))}`;
export const regionSet = (userId, id, tries) => {
  const pool = VUNG1_POOL[id];
  if (!pool) return [];
  return vung1pick(pool.qs.map((q) => q.id), pool.pieces, regionSeed(userId, id, tries));
};
export const REGION_PASS = 0.7;
export const passMark = (total) => Math.ceil(total * REGION_PASS);
