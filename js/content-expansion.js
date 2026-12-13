// Bài học và đề bổ sung đợt mở rộng 2026. ID mới cố định, không sửa ID cũ.
// Nguồn định hướng: Chương trình GDPT 2018 (cập nhật Thông tư 17/2025), đề kiểm tra Hà Nội/TP.HCM 2024-2026.

export const EXPANSION_STEPS = {
  math: [
    {
      id: 'm50', title: 'Phương trình bậc hai: nhận dạng nhanh hệ số', emoji: '🧮', level: 'Dễ',
      idea: 'Đưa phương trình về dạng ax² + bx + c = 0 rồi mới tính Δ. Nhầm dấu hệ số là lỗi phổ biến nhất.',
      facts: [
        'Δ = b² − 4ac; với a ≠ 0.',
        'Δ > 0 cho hai nghiệm phân biệt; Δ = 0 cho nghiệm kép; Δ < 0 vô nghiệm.',
        'Nếu thiếu số hạng thì hệ số đó bằng 0, ví dụ x² − 5 = 0 có b = 0.',
      ],
      formula: 'Δ = b² − 4ac',
      questions: [
        { id: 'm50-q1', q: 'Phương trình x² − 9x + 20 = 0 có các hệ số a, b, c là?', options: ['1; 9; 20', '1; −9; 20', '1; −9; −20', '0; −9; 20'], answer: 1, why: 'Dạng ax² + bx + c = 0 nên a = 1, b = −9, c = 20.' },
        { id: 'm50-q2', q: 'Tính Δ của x² − 4x + 4 = 0.', options: ['0', '4', '16', '32'], answer: 0, why: 'Δ = (−4)² − 4·1·4 = 16 − 16 = 0.' },
        { id: 'm50-q3', q: 'Phương trình 2x² + 3x = 0 có c bằng bao nhiêu?', options: ['3', '2', '0', '−3'], answer: 2, why: 'Viết 2x² + 3x + 0 = 0 nên c = 0.' },
        { id: 'm50-q4', q: 'Phương trình 2x² + 3x + 4 = 0 có mấy nghiệm thực?', options: ['2', '1', '0', 'Không xác định'], answer: 2, why: 'Δ = 9 − 4·2·4 = −23 < 0 nên vô nghiệm thực.' },
      ],
    },
    {
      id: 'm51', title: 'Biểu thức đối xứng theo Viète', emoji: '🔁', level: 'Trung bình',
      idea: 'Không cần giải từng nghiệm: dùng tổng S và tích P của hai nghiệm để tính biểu thức đối xứng.',
      facts: [
        'Với x² + bx + c = 0: S = x₁ + x₂ = −b, P = x₁x₂ = c (nếu hệ số a = 1).',
        'x₁² + x₂² = S² − 2P.',
        '1/x₁ + 1/x₂ = S/P khi P ≠ 0.',
      ],
      formula: 'S = −b; P = c; x₁² + x₂² = S² − 2P',
      questions: [
        { id: 'm51-q1', q: 'Hai nghiệm của x² − 7x + 10 = 0 có tổng và tích là?', options: ['7; 10', '−7; 10', '7; −10', '10; 7'], answer: 0, why: 'S = −b = 7, P = c = 10.' },
        { id: 'm51-q2', q: 'Với S = 7, P = 10, tính x₁² + x₂².', options: ['19', '29', '39', '49'], answer: 1, why: 'x₁² + x₂² = S² − 2P = 49 − 20 = 29.' },
        { id: 'm51-q3', q: 'Cho phương trình x² − 3x − 4 = 0. Tính 1/x₁ + 1/x₂.', options: ['−3/4', '3/4', '4/3', '−4/3'], answer: 0, why: 'S = 3, P = −4 nên S/P = −3/4.' },
        { id: 'm51-q4', q: 'Biểu thức nào dùng Viète được ngay?', options: ['x₁ + 2x₂', 'x₁² + x₂²', '3x₁ − x₂', 'x₁/x₂'], answer: 1, why: 'x₁² + x₂² đối xứng qua hai nghiệm nên biểu được theo S, P.' },
      ],
    },
    {
      id: 'm52', title: 'Hàm số bậc nhất: hệ số góc', emoji: '📈', level: 'Dễ',
      idea: 'Hệ số góc a cho biết đường thẳng tăng hay giảm; điểm cắt trục tung là (0; b).',
      facts: [
        'y = ax + b cắt trục tung tại (0; b).',
        'a > 0 thì hàm đồng biến; a < 0 thì hàm nghịch biến.',
        'Đường thẳng đi qua (x₀; y₀) khi y₀ = ax₀ + b.',
      ],
      formula: 'y = ax + b',
      questions: [
        { id: 'm52-q1', q: 'Đường thẳng y = 5x − 4 cắt trục tung tại điểm nào?', options: ['(0; 5)', '(0; −4)', '(5; 0)', '(4; 0)'], answer: 1, why: 'Đặt x = 0 thì y = −4.' },
        { id: 'm52-q2', q: 'Hàm số y = −5x + 2 đồng biến hay nghịch biến?', options: ['Đồng biến', 'Nghịch biến', 'Không đổi', 'Không xác định'], answer: 1, why: 'Hệ số góc a = −5 < 0 nên hàm nghịch biến.' },
        { id: 'm52-q3', q: 'Đường thẳng y = ax + 3 đi qua (2; 9). Tìm a.', options: ['2', '3', '5', '7'], answer: 1, why: '9 = 2a + 3 nên a = 3.' },
        { id: 'm52-q4', q: 'Hai đường thẳng y = 2x + 1 và y = 2x − 4 có vị trí nào?', options: ['Cắt nhau', 'Song song', 'Trùng nhau', 'Vuông góc'], answer: 1, why: 'Cùng hệ số góc 2, khác hệ số tự do nên song song.' },
      ],
    },
    {
      id: 'm53', title: 'Thống kê: đọc biểu đồ cột', emoji: '📊', level: 'Dễ',
      idea: 'Đọc biểu đồ cột: nhìn chiều cao cột, cộng đúng số liệu rồi mới tính trung bình hoặc tỉ lệ.',
      facts: [
        'Tần số là số lần xuất hiện của một giá trị.',
        'Trung bình = tổng các giá trị có trọng số chia cho tổng tần số.',
        'Tỉ lệ = tần số của nhóm chia cho tổng số quan sát.',
      ],
      formula: 'x̄ = (Σ xᵢnᵢ)/(Σ nᵢ)',
      questions: [
        { id: 'm53-q1', q: 'Biểu đồ ghi điểm 7: 2 học sinh, 8: 3 học sinh, 9: 1 học sinh. Tổng số học sinh là?', options: ['5', '6', '7', '8'], answer: 1, why: '2 + 3 + 1 = 6 học sinh.' },
        { id: 'm53-q2', q: 'Biểu đồ ghi điểm 7: 2 học sinh, 8: 3 học sinh, 9: 1 học sinh. Điểm trung bình làm tròn đến một chữ số thập phân là?', options: ['7,5', '7,8', '8,0', '8,2'], answer: 1, why: '(7·2 + 8·3 + 9·1)/6 = 47/6 ≈ 7,83, làm tròn 7,8.' },
        { id: 'm53-q3', q: 'Biểu đồ ghi điểm 7: 2 học sinh, 8: 3 học sinh, 9: 1 học sinh. Mốt của bảng điểm là?', options: ['7', '8', '9', 'Không có'], answer: 1, why: 'Điểm 8 có tần số 3, cao nhất.' },
        { id: 'm53-q4', q: 'Biểu đồ ghi điểm 7: 2 học sinh, 8: 3 học sinh, 9: 1 học sinh. Tỉ lệ học sinh đạt 9 điểm là?', options: ['1/6', '1/3', '1/2', '2/3'], answer: 0, why: 'Có 1 học sinh đạt 9 trong tổng 6 em nên tỉ lệ 1/6.' },
      ],
    },
    {
      id: 'm54', title: 'Bài toán thực tế: hàm và chi phí', emoji: '🛒', level: 'Trung bình',
      idea: 'Chuyển lời văn thành hàm: chi phí cố định + đơn giá · số lượng, rồi giải phương trình/bất phương trình.',
      facts: [
        'Gọi x là số lượng, x thường là số nguyên không âm.',
        'Chi phí = cố định + đơn giá · x.',
        'Điểm hòa vốn là nơi doanh thu bằng chi phí.',
      ],
      formula: 'C(x) = a + bx',
      questions: [
        { id: 'm54-q1', q: 'Thuê xe 100k rồi 20k mỗi km. Hàm chi phí theo x km là?', options: ['100 + 20x', '20 + 100x', '120x', '100x + 20'], answer: 0, why: 'Cố định 100k, mỗi km thêm 20k.' },
        { id: 'm54-q2', q: 'Thuê xe 100k rồi 20k mỗi km. Đi 5 km hết bao nhiêu?', options: ['100k', '120k', '200k', '220k'], answer: 2, why: 'Thay x = 5 vào C(x) = 100 + 20x: 100 + 100 = 200k.' },
        { id: 'm54-q3', q: 'Thuê xe 100k rồi 20k mỗi km. Có 220k thì đi được tối đa bao nhiêu km?', options: ['5', '6', '7', '11'], answer: 1, why: '100 + 20x ≤ 220 → x ≤ 6.' },
        { id: 'm54-q4', q: 'Chi phí 100k cố định cộng 20k mỗi km, thu 50k cho mỗi km đi được (kể cả km đầu). Cần ít nhất bao nhiêu km để có lãi?', options: ['3 km', '4 km', '5 km', '6 km'], answer: 1, why: 'Doanh thu 50x lớn hơn chi phí 100 + 20x khi x > 10/3, nên số km nguyên nhỏ nhất là 4.' },
      ],
    },
    {
      id: 'm55', title: 'Đường tròn: tiếp tuyến và khoảng cách', emoji: '⭕', level: 'Khó',
      idea: 'Tiếp tuyến vuông góc với bán kính tại điểm tiếp xúc; tính chất này mở đường cho định lí Py-ta-go.',
      facts: [
        'Nếu MA là tiếp tuyến tại A thì MA ⊥ OA.',
        'Hai tiếp tuyến từ một điểm ngoài đường tròn có độ dài bằng nhau.',
        'Khoảng cách từ tâm đến tiếp tuyến bằng bán kính.',
      ],
      formula: 'OM² = OA² + MA²',
      questions: [
        { id: 'm55-q1', q: 'MA tiếp xúc đường tròn (O) tại A. Góc OAM bằng bao nhiêu?', options: ['30°', '60°', '90°', '180°'], answer: 2, why: 'Bán kính OA vuông góc tiếp tuyến AM.' },
        { id: 'm55-q2', q: 'Đường tròn bán kính 5, điểm M cách O là 13. Độ dài tiếp tuyến MA là?', options: ['8', '12', '13', '18'], answer: 1, why: 'MA = √(13² − 5²) = √144 = 12.' },
        { id: 'm55-q3', q: 'Hai tiếp tuyến từ M chạm tại A, B. MA = 9 thì MB bằng?', options: ['9', '18', '81', 'Không xác định'], answer: 0, why: 'Hai tiếp tuyến từ cùng một điểm ngoài bằng nhau nên MB = MA = 9.' },
        { id: 'm55-q4', q: 'Khoảng cách từ O đến một tiếp tuyến của (O; 4) là?', options: ['2', '4', '8', '16'], answer: 1, why: 'Tiếp tuyến cách tâm đúng một bán kính.' },
      ],
    },
    {
      id: 'm56', title: 'Góc với đường tròn: tổng hợp', emoji: '🧭', level: 'Khó',
      idea: 'Góc nội tiếp bằng nửa cung chắn; góc tạo bởi tiếp tuyến và dây cung cũng bằng nửa cung chắn.',
      facts: [
        'Góc nội tiếp = 1/2 số đo cung chắn.',
        'Góc ở tâm = số đo cung chắn.',
        'Tứ giác nội tiếp có hai góc đối bổ sung.',
      ],
      formula: 'góc nội tiếp = cung/2',
      questions: [
        { id: 'm56-q1', q: 'Góc nội tiếp chắn cung 150°. Số đo góc là?', options: ['75°', '150°', '300°', '37,5°'], answer: 0, why: 'Góc nội tiếp bằng nửa số đo cung bị chắn: 150° : 2 = 75°.' },
        { id: 'm56-q2', q: 'Góc ở tâm chắn cung 80°. Số đo góc nội tiếp chắn cùng cung là?', options: ['20°', '40°', '80°', '160°'], answer: 1, why: 'Góc nội tiếp bằng nửa góc ở tâm cùng cung: 80/2 = 40°.' },
        { id: 'm56-q3', q: 'Tứ giác ABCD nội tiếp đường tròn. Khẳng định nào luôn đúng?', options: ['A + B = 180°', 'A + C = 180°', 'AB = CD', 'AC = BD'], answer: 1, why: 'Chỉ hai góc ĐỐI mới bù nhau: A + C = 180° và B + D = 180°. Loại A + B: A và B là hai góc kề; loại AB = CD và AC = BD: tứ giác nội tiếp bất kỳ không bảo đảm các cạnh hay đường chéo bằng nhau.' },
        { id: 'm56-q4', q: 'Góc tạo bởi tiếp tuyến và dây cung chắn cung 100°. Góc đó bằng?', options: ['50°', '100°', '200°', '25°'], answer: 0, why: 'Góc tiếp tuyến–dây cung bằng nửa số đo cung chắn.' },
      ],
    },
    {
      id: 'm57', title: 'Xác suất: liệt kê kết quả', emoji: '🌳', level: 'Trung bình',
      idea: 'Liệt kê đủ mọi kết quả đồng khả năng của phép thử rồi đếm số kết quả thuận lợi; xác suất = số thuận lợi / tổng số kết quả.',
      facts: [
        'Gieo hai lần thì liệt kê theo cặp: đồng xu có 2 · 2 = 4 kết quả, xúc xắc có 6 · 6 = 36 kết quả.',
        'Rút bi có hoàn lại: lần hai vẫn đủ số bi như lần đầu, nên túi 5 bi rút 2 lần có 5 · 5 = 25 kết quả.',
        '0 ≤ P(E) ≤ 1; tổng xác suất của mọi kết quả bằng 1.',
      ],
      formula: 'P(E) = số kết quả thuận lợi / tổng số kết quả',
      questions: [
        { id: 'm57-q1', q: 'Gieo xúc xắc công bằng, xác suất mặt 6 là?', options: ['1/2', '1/3', '1/6', '6'], answer: 2, why: 'Có 6 mặt đồng khả năng nên P = 1/6.' },
        { id: 'm57-q2', q: 'Gieo đồng xu 2 lần. Xác suất cả hai lần đều mặt sấp là?', options: ['1/2', '1/3', '1/4', '1/8'], answer: 2, why: 'Hai lần gieo có 2 · 2 = 4 kết quả đồng khả năng: SS, SN, NS, NN. Chỉ SS là thuận lợi nên xác suất 1/4.' },
        { id: 'm57-q3', q: 'Túi có 1 bi đỏ, 4 bi xanh. Rút ngẫu nhiên 1 bi, xác suất bi xanh là?', options: ['1/5', '2/5', '3/5', '4/5'], answer: 3, why: 'Có 4 bi xanh trên tổng 5 bi.' },
        { id: 'm57-q4', q: 'Túi có 1 bi đỏ, 4 bi xanh. Rút 1 bi rồi hoàn lại, rút thêm 1 bi. Xác suất cả hai lần đều đỏ là?', options: ['1/25', '6/25', '3/5', '1/5'], answer: 0, why: 'Vì có hoàn lại, mỗi lần đều có 5 khả năng nên cả hai lần có 5 · 5 = 25 kết quả đồng khả năng. Chỉ 1 kết quả là đỏ rồi đỏ, nên xác suất 1/25.' },
      ],
    },
    {
      id: 'm58', title: 'Chiến lược bài tập cuối đề', emoji: '🧠', level: 'Khó',
      idea: 'Bài cuối thường ghép nhiều ý: tách từng yêu cầu, ghi điều kiện, kiểm tra nghiệm trước khi kết luận.',
      facts: [
        'Đọc kỹ "tìm giá trị" hay "chứng minh" để trả lời đúng yêu cầu.',
        'Với phương trình chứa căn, kiểm tra nghiệm sau khi bình phương.',
        'Với bài hình, vẽ lại hình và ghi rõ giả thiết lên hình.',
      ],
      formula: 'Điều kiện → biến đổi → kiểm tra → kết luận',
      questions: [
        { id: 'm58-q1', q: 'Bài có nhiều ý nhỏ, cách trình bày để lấy điểm tối đa là gì?', options: ['Chỉ ghi đáp án cuối', 'Ghi rõ điều kiện và lập luận cho từng ý', 'Bỏ các ý trung gian', 'Viết thật dài không cần đúng'], answer: 1, why: 'Điểm nằm ở lập luận từng ý, không chỉ kết quả cuối.' },
        { id: 'm58-q2', q: 'Bài toán có tham số m, bước đầu nên làm gì?', options: ['Thay ngay m = 0', 'Xác định điều kiện với m', 'Bỏ qua tham số', 'Chọn m tùy ý'], answer: 1, why: 'Điều kiện với m giới hạn nghiệm hợp lệ.' },
        { id: 'm58-q3', q: 'Hỏi "chứng minh ba điểm thẳng hàng", cần làm gì?', options: ['Chỉ cần nhìn hình', 'Chứng minh góc bằng 180° hoặc cùng nằm trên một đường thẳng', 'Đo bằng thước', 'Chọn ngẫu nhiên'], answer: 1, why: 'Phải có lập luận, không dựa vào hình vẽ.' },
        { id: 'm58-q4', q: 'Khi còn 5 phút cho bài cuối mà chưa xong, nên làm gì?', options: ['Bỏ trắng bài cuối', 'Ghi các ý đã làm được và kiểm tra lại điều kiện', 'Đoán một đáp án rồi nộp', 'Xóa các ý đã viết'], answer: 1, why: 'Ghi được ý nào chắc giúp lấy điểm từng phần, đừng bỏ trắng.' },
      ],
    },
  ],
  physics: [
    {
      id: 'p49', title: 'Đo và ước lượng trong phòng thí nghiệm', emoji: '📏', level: 'Dễ',
      idea: 'Đọc kết quả đo phải kèm đơn vị và ghi đúng đến vạch nhỏ nhất của dụng cụ.',
      facts: [
        'Thước có độ chia nhỏ nhất 1 mm thì kết quả được ghi đến 1 mm.',
        'Sai số có thể giảm bằng cách lặp phép đo và lấy trung bình.',
        'Đơn vị hợp lệ phải đi kèm số đo, ví dụ 12,5 cm.',
      ],
      formula: 'giá trị trung bình = tổng các lần đo / số lần đo',
      questions: [
        { id: 'p49-q1', q: 'Dùng thước có độ chia nhỏ nhất 1 mm đo được 12,5 cm. Cách ghi nào đúng quy tắc ghi kết quả đo?', options: ['12,5 cm', '12,55 cm', '12,53 cm', '13 cm'], answer: 0, why: 'Vạch chia 1 mm = 0,1 cm nên ghi tới 0,1 cm: 12,5 cm. Loại 12,55 và 12,53 vì chi tiết hơn độ chia của thước; loại 13 vì làm tròn mất số đo.' },
        { id: 'p49-q2', q: 'Ba lần đo 10,2 cm; 10,4 cm; 10,1 cm. Giá trị trung bình (làm tròn đến 0,1 cm) là?', options: ['10,1 cm', '10,2 cm', '10,23 cm', '10,4 cm'], answer: 1, why: '(10,2 + 10,4 + 10,1)/3 ≈ 10,23 cm; làm tròn đến 0,1 cm là 10,2 cm.' },
        { id: 'p49-q3', q: 'Một trong năm lần đo cho 15,2 cm, bốn lần còn lại quanh 10,2 cm. Nên xử lý thế nào?', options: ['Giữ nguyên và lấy trung bình cả năm', 'Bỏ lần đo lệch rồi lấy trung bình bốn lần còn lại', 'Chọn lần lớn nhất', 'Chọn lần nhỏ nhất'], answer: 1, why: 'Lần đo lệch hẳn là sai số thô, cần loại trước khi lấy trung bình.' },
        { id: 'p49-q4', q: 'Độ dài 0,025 m bằng bao nhiêu cm?', options: ['0,25 cm', '2,5 cm', '25 cm', '250 cm'], answer: 1, why: '1 m = 100 cm nên 0,025 m = 2,5 cm.' },
      ],
    },
    {
      id: 'p50', title: 'Nhiệt lượng và cân bằng nhiệt', emoji: '🌡️', level: 'Trung bình',
      idea: 'Vật nóng nhường nhiệt cho vật lạnh cho đến khi cùng nhiệt độ; nhiệt lượng thu bằng nhiệt lượng nhường (bỏ qua hao phí).',
      facts: [
        'Q = mcΔT với c là nhiệt dung riêng.',
        'Nếu không hao phí: Q_thu = Q_nhường.',
        'Nhiệt độ không đổi trong lúc chuyển pha.',
      ],
      formula: 'Q = mcΔT',
      questions: [
        { id: 'p50-q1', q: 'Cùng khối lượng, cùng tăng 10 °C, nước hay sắt cần nhiệt lượng lớn hơn? (nhiệt dung riêng của nước lớn hơn của sắt)', options: ['Sắt', 'Nước', 'Bằng nhau', 'Không so sánh được'], answer: 1, why: 'Q = mcΔT; cùng m và ΔT thì chất có nhiệt dung riêng lớn cần nhiệt lượng lớn hơn.' },
        { id: 'p50-q2', q: '2 kg nước (c = 4 200 J/(kg·K)) nóng thêm 5 °C cần nhiệt lượng là?', options: ['8 400 J', '21 000 J', '42 000 J', '84 000 J'], answer: 2, why: 'Q = 2·4 200·5 = 42 000 J.' },
        { id: 'p50-q3', q: 'Đặt cục nước đá vào cốc nước ấm. Chiều truyền nhiệt ban đầu là?', options: ['Từ nước đá sang nước ấm', 'Từ nước ấm sang nước đá', 'Không có truyền nhiệt', 'Từ cả hai sang không khí'], answer: 1, why: 'Nhiệt truyền từ vật nóng sang vật lạnh cho đến khi cân bằng nhiệt.' },
        { id: 'p50-q4', q: 'Ở áp suất khí quyển bình thường (1 atm), nước sôi ở nhiệt độ nào?', options: ['0 °C', '37 °C', '100 °C', '212 °C'], answer: 2, why: 'Ở 1 atm nước sôi ở 100 °C. Hạ áp suất thì nhiệt độ sôi giảm, tăng áp suất thì nhiệt độ sôi tăng.' },
      ],
    },
    {
      id: 'p51', title: 'Áp suất chất lỏng theo độ sâu', emoji: '💧', level: 'Trung bình',
      idea: 'Áp suất do trọng lực chất lỏng tăng theo độ sâu và trọng lượng riêng, không phụ thuộc hình dạng bình.',
      facts: [
        'p = d·h (d là trọng lượng riêng, h là độ sâu).',
        'Cùng độ sâu, áp suất như nhau dù bình rộng hay hẹp.',
        'Đơn vị áp suất là niu-tơn trên mét vuông (Pa).',
      ],
      formula: 'p = d·h',
      questions: [
        { id: 'p51-q1', q: 'Công thức áp suất chất lỏng theo độ sâu là?', options: ['p = d·h', 'p = F/S', 'p = m·g', 'p = V/h'], answer: 0, why: 'Áp suất tăng theo trọng lượng riêng và độ sâu.' },
        { id: 'p51-q2', q: 'Chất lỏng có d = 8 000 N/m³ ở độ sâu 1,5 m gây áp suất bằng?', options: ['8 000 Pa', '12 000 Pa', '16 000 Pa', '120 000 Pa'], answer: 1, why: 'p = d·h = 8 000·1,5 = 12 000 Pa.' },
        { id: 'p51-q3', q: 'Hai điểm cùng độ sâu trong cùng một chất lỏng có áp suất?', options: ['Bằng nhau', 'Bình rộng lớn hơn', 'Bình hẹp lớn hơn', 'Không so sánh được'], answer: 0, why: 'Áp suất không phụ thuộc hình dạng bình.' },
        { id: 'p51-q4', q: 'Độ sâu tăng gấp đôi thì áp suất chất lỏng?', options: ['Giảm một nửa', 'Tăng gấp đôi', 'Không đổi', 'Tăng gấp bốn'], answer: 1, why: 'p tỉ lệ thuận với h.' },
      ],
    },
    {
      id: 'p52', title: 'Cân bằng lực và ma sát', emoji: '⚖️', level: 'Dễ',
      idea: 'Vật đứng yên hoặc chuyển động thẳng đều khi tổng các lực bằng không; ma sát chống lại xu hướng trượt.',
      facts: [
        'Cân bằng lực: tổng hợp lực bằng 0.',
        'Ma sát nghỉ có độ lớn bằng lực đẩy, tăng dần tới một giá trị lớn nhất; vượt giá trị đó vật bắt đầu trượt.',
        'Ma sát trượt tăng khi vật ép chặt hơn vào bề mặt tiếp xúc.',
      ],
      formula: 'ΣF = 0',
      questions: [
        { id: 'p52-q1', q: 'Xe chuyển động thẳng đều. Nhận xét nào đúng về hợp lực?', options: ['Hợp lực khác 0', 'Hợp lực bằng 0', 'Chỉ có trọng lực', 'Chỉ có ma sát'], answer: 1, why: 'Chuyển động thẳng đều là trạng thái cân bằng nên hợp lực bằng 0.' },
        { id: 'p52-q2', q: 'Đẩy nhẹ hộp nhưng hộp vẫn đứng yên. Ma sát tác dụng?', options: ['Bằng 0', 'Bằng lực đẩy, ngược chiều', 'Lớn hơn lực đẩy', 'Cùng chiều lực đẩy'], answer: 1, why: 'Ma sát nghỉ cân bằng lực đẩy.' },
        { id: 'p52-q3', q: 'Ma sát trượt tăng khi nào?', options: ['Giảm lực ép', 'Tăng lực ép', 'Giảm diện tích tiếp xúc', 'Tăng vận tốc của vật'], answer: 1, why: 'Ép vật chặt hơn vào mặt bàn thì lực ma sát trượt lớn hơn.' },
        { id: 'p52-q4', q: 'Lực nào giữ vật không trượt xuống khi đặt nghiêng?', options: ['Trọng lực', 'Ma sát', 'Lực đẩy Ác-si-mét', 'Lực điện'], answer: 1, why: 'Ma sát ngược xu hướng trượt xuống mặt nghiêng.' },
      ],
    },
    {
      id: 'p53', title: 'Công suất và hiệu suất máy', emoji: '⚙️', level: 'Khó',
      idea: 'Công suất là công sinh ra trong một đơn vị thời gian; hiệu suất so sánh công ích với công đầu vào.',
      facts: [
        'P = A/t, đơn vị là oát (W).',
        'Hiệu suất H = A_ích/A_vào · 100%.',
        'Không máy nào có hiệu suất vượt 100% trong thực tế.',
      ],
      formula: 'P = A/t; H = (A_ích/A_vào)·100%',
      questions: [
        { id: 'p53-q1', q: 'Công 1 200 J sinh ra trong 30 s. Công suất là?', options: ['30 W', '40 W', '1 200 W', '36 000 W'], answer: 1, why: 'Công suất là công chia thời gian: P = A/t = 1 200/30 = 40 W.' },
        { id: 'p53-q2', q: 'Máy tiêu thụ 2 500 J, sinh ích 2 000 J. Hiệu suất là?', options: ['20%', '70%', '80%', '125%'], answer: 2, why: 'H = (2 000/2 500)·100% = 80%.' },
        { id: 'p53-q3', q: 'Công suất 1 W có nghĩa là gì?', options: ['Sinh công 1 J trong 1 s', 'Sinh công 1 J trong 1 phút', 'Tiêu thụ 1 J trong 1 giờ', 'Sinh công 1 000 J trong 1 s'], answer: 0, why: '1 W = 1 J/s: sinh công 1 joule trong 1 giây.' },
        { id: 'p53-q4', q: 'Cùng một công, thời gian ngắn hơn thì công suất?', options: ['Nhỏ hơn', 'Lớn hơn', 'Không đổi', 'Bằng 0'], answer: 1, why: 'P tỉ lệ nghịch với thời gian khi công không đổi.' },
      ],
    },
    {
      id: 'p55', title: 'Âm thanh: độ to và sức khỏe', emoji: '🔊', level: 'Dễ',
      idea: 'Độ to phụ thuộc biên độ dao động; tiếng quá lớn có hại cho thính giác.',
      facts: [
        'Cao độ phụ thuộc tần số; độ to phụ thuộc biên độ.',
        'Âm thanh không truyền trong chân không.',
        'Tiếng ồn lớn kéo dài có thể gây hại tai.',
      ],
      formula: 'f = 1/T',
      questions: [
        { id: 'p55-q1', q: 'Âm 256 Hz và âm 512 Hz. So sánh chu kỳ của hai âm?', options: ['Âm 512 Hz có chu kỳ lớn gấp đôi', 'Âm 512 Hz có chu kỳ bằng một nửa chu kỳ âm 256 Hz', 'Hai chu kỳ bằng nhau', 'Âm 512 Hz có chu kỳ bằng một phần tư chu kỳ âm 256 Hz'], answer: 1, why: 'T = 1/f nên tần số gấp đôi thì chu kỳ giảm một nửa.' },
        { id: 'p55-q2', q: 'Môi trường nào sau đây truyền được âm thanh?', options: ['Thép', 'Chân không', 'Không gian vũ trụ', 'Từ trường'], answer: 0, why: 'Âm là sóng cơ cần môi trường vật chất; thép truyền âm được, còn chân không và khoảng không vũ trụ thì không.' },
        { id: 'p55-q3', q: 'Độ to của âm tăng khi?', options: ['Tần số tăng', 'Biên độ tăng', 'Chu kỳ tăng', 'Nhiệt độ tăng'], answer: 1, why: 'Biên độ càng lớn thì âm càng to.' },
        { id: 'p55-q4', q: 'Cách bảo vệ thính giác khi nghe nhạc to?', options: ['Tăng volume', 'Giảm volume và nghỉ ngơi', 'Nghe liên tục', 'Đặt tai gần loa'], answer: 1, why: 'Giảm âm lượng (độ to) và thời gian nghe giúp bảo vệ tai.' },
      ],
    },
    {
      id: 'p56', title: 'Mạch điện: nhận biết nối tiếp và song song', emoji: '🔌', level: 'Dễ',
      idea: 'Nối tiếp có cùng dòng điện; song song có cùng hiệu điện thế giữa hai đầu mỗi nhánh.',
      facts: [
        'Nối tiếp: I như nhau, U chia theo điện trở.',
        'Song song: U như nhau, I chia theo điện trở.',
        'Một thiết bị hỏng trong mạch nối tiếp làm cả mạch đứt.',
      ],
      formula: 'nối tiếp: I₁ = I₂; song song: U₁ = U₂',
      questions: [
        { id: 'p56-q1', q: 'Hai điện trở 3 Ω và 6 Ω nối tiếp vào nguồn 18 V. Dòng qua mỗi điện trở là?', options: ['1 A', '2 A', '3 A', '6 A'], answer: 1, why: 'Tổng điện trở 9 Ω, I = 18/9 = 2 A; mạch nối tiếp có cùng dòng.' },
        { id: 'p56-q2', q: 'Hai nhánh song song 3 Ω và 6 Ω đặt dưới 18 V. Dòng qua nhánh 6 Ω là?', options: ['1 A', '2 A', '3 A', '6 A'], answer: 2, why: 'Nhánh song song chịu 18 V nên I = 18/6 = 3 A.' },
        { id: 'p56-q3', q: 'Một dây dẫn trong mạch nối tiếp bị đứt. Dòng điện trong mạch?', options: ['Tăng', 'Giảm', 'Bằng 0', 'Không đổi'], answer: 2, why: 'Mạch nối tiếp chỉ có một đường dẫn, đứt dây thì mạch hở.' },
        { id: 'p56-q4', q: 'Thêm điện trở song song vào mạch thì tổng điện trở?', options: ['Tăng', 'Giảm', 'Không đổi', 'Bằng 0'], answer: 1, why: 'Song song tạo thêm đường dẫn nên tổng điện trở giảm.' },
      ],
    },
    {
      id: 'p57', title: 'An toàn điện và sử dụng thiết bị', emoji: '🛡️', level: 'Dễ',
      idea: 'Không chạm vào dây trần, dùng thiết bị đúng điện áp và ngắt điện khi sửa chữa.',
      facts: [
        'Chạm dây dẫn hở có thể gây điện giật.',
        'Cầu chì ngắt mạch khi dòng quá lớn.',
        'Không dùng tay ướt khi cắm/rút thiết bị điện.',
      ],
      formula: 'ngắt điện → kiểm tra → sửa chữa',
      questions: [
        { id: 'p57-q1', q: 'Khi cắm thiết bị vào ổ cắm, thao tác nào đúng?', options: ['Cắm khi tay ướt', 'Cắm đúng điện áp định mức', 'Chạm vào dây trần', 'Cắm quá tải'], answer: 1, why: 'Dùng đúng điện áp định mức giúp thiết bị an toàn.' },
        { id: 'p57-q2', q: 'Dây chảy trong cầu chì báo hiệu điều gì?', options: ['Dòng quá lớn', 'Điện áp nhỏ', 'Đèn sáng yếu', 'Pin hết'], answer: 0, why: 'Cầu chì chảy khi dòng quá lớn, bảo vệ mạch.' },
        { id: 'p57-q3', q: 'Khi đang cắm thiết bị mà tay bị ướt, thao tác an toàn là?', options: ['Cắm nhanh rồi lau tay', 'Lau khô tay trước khi cắm', 'Dùng hai tay để cắm chắc', 'Cắm qua lớp vải ướt'], answer: 1, why: 'Phải lau khô tay trước khi chạm vào phích cắm để tránh điện giật.' },
        { id: 'p57-q4', q: 'Thiết bị ghi 220 V nên dùng với nguồn nào?', options: ['220 V', '12 V', '380 V', 'Bất kỳ'], answer: 0, why: 'Dùng đúng điện áp định mức để thiết bị hoạt động an toàn.' },
      ],
    },
  ],
  english: [
    {
      id: 'e49', title: 'Present simple: thói quen và sự thật', emoji: '🔁', level: 'Dễ',
      idea: 'Present simple dùng cho thói quen, lịch trình và sự thật; ngôi thứ ba số ít thêm -s/-es.',
      facts: [
        'She/He/It + động từ thêm -s: works, goes, watches.',
        'Phủ định và câu hỏi dùng does + động từ nguyên mẫu.',
        'Dấu hiệu: always, usually, every day, on Mondays.',
      ],
      formula: 'S + V(s/es) · Does + S + V?',
      questions: [
        { id: 'e49-q1', q: 'My brother ___ football every weekend.', options: ['play', 'plays', 'playing', 'has played'], answer: 1, why: 'Ngôi thứ ba số ít hiện tại đơn thêm -s: plays. “has played” là hiện tại hoàn thành, không hợp với “every weekend”.' },
        { id: 'e49-q2', q: '___ your sister work at the weekend?', options: ['Do', 'Does', 'Is', 'Are'], answer: 1, why: 'Câu hỏi ngôi thứ ba số ít dùng Does.' },
        { id: 'e49-q3', q: 'We don\'t ___ TV on school nights.', options: ['watches', 'watch', 'watching', 'watched'], answer: 1, why: 'Sau don\'t dùng động từ nguyên mẫu.' },
        { id: 'e49-q4', q: 'Which word signals a habit?', options: ['yesterday', 'every day', 'tomorrow', 'now'], answer: 1, why: 'every day chỉ thói quen lặp lại.' },
      ],
    },
    {
      id: 'e50', title: 'Past simple: hành động quá khứ', emoji: '⏮️', level: 'Dễ',
      idea: 'Past simple kể hành động đã xảy ra và kết thúc tại một thời điểm trong quá khứ.',
      facts: [
        'Động từ thường thêm -ed; động từ bất quy tắc cần học riêng.',
        'Phủ định/hỏi dùng did + động từ nguyên mẫu.',
        'Dấu hiệu: yesterday, last week, in 2020, two days ago.',
      ],
      formula: 'S + V-ed · Did + S + V?',
      questions: [
        { id: 'e50-q1', q: 'The team ___ the report last Friday.', options: ['finish', 'finished', 'finishes', 'are finishing'], answer: 1, why: 'last Friday là dấu hiệu quá khứ đơn.' },
        { id: 'e50-q2', q: 'He didn\'t ___ his homework yesterday.', options: ['do', 'did', 'does', 'doing'], answer: 0, why: 'Sau didn\'t dùng động từ nguyên mẫu.' },
        { id: 'e50-q3', q: '___ you visit Hue last summer?', options: ['Do', 'Did', 'Was', 'Have'], answer: 1, why: 'Câu hỏi về thời điểm quá khứ dùng Did. “Was” không đi với động từ thường; “Do” là hiện tại; “Have” là hiện tại hoàn thành.' },
        { id: 'e50-q4', q: 'Quá khứ của "eat" là?', options: ['eated', 'ate', 'eaten', 'eats'], answer: 1, why: 'Eat là động từ bất quy tắc: eat – ate – eaten.' },
      ],
    },
    {
      id: 'e51', title: 'Present perfect: kinh nghiệm và kết quả', emoji: '✅', level: 'Trung bình',
      idea: 'Present perfect nối quá khứ với hiện tại: have/has + V3, nhấn kết quả hoặc kinh nghiệm.',
      facts: [
        'Dấu hiệu: already, yet, ever, never, since, for.',
        'She has lived here for 5 years = bắt đầu 5 năm trước và vẫn ở đây.',
        'Không dùng present perfect với mốc quá khứ cụ thể như yesterday.',
      ],
      formula: 'have/has + V3',
      questions: [
        { id: 'e51-q1', q: 'I ___ that museum three times so far.', options: ['visit', 'visited', 'have visited', 'am visiting'], answer: 2, why: 'Nói về trải nghiệm đến nay dùng have visited.' },
        { id: 'e51-q2', q: 'Our school has been here ___ 2005.', options: ['for', 'since', 'in', 'at'], answer: 1, why: 'Since đi với mốc thời gian bắt đầu.' },
        { id: 'e51-q3', q: 'Have you cleaned your room ___?', options: ['ever', 'yet', 'still', 'ago'], answer: 1, why: 'yet đứng cuối câu hỏi/phủ định. Loại “ever” vì ever đứng trước động từ chính (Have you ever cleaned…); “still” và “ago” sai nghĩa và sai vị trí.' },
        { id: 'e51-q4', q: 'Câu nào đúng?', options: ['I have met him last week.', 'I met him last week.', 'I meet him last week.', 'I am meet him last week.'], answer: 1, why: 'Có mốc quá khứ cụ thể last week phải dùng past simple.' },
      ],
    },
    {
      id: 'e52', title: 'Tương lai: will và going to', emoji: '⏭️', level: 'Trung bình',
      idea: 'Will dùng cho quyết định ngay lúc nói hoặc dự đoán; going to dùng cho kế hoạch đã định và dấu hiệu hiện tại.',
      facts: [
        'will + V nguyên mẫu.',
        'be going to + V nguyên mẫu cho kế hoạch.',
        'Look at the clouds! It is going to rain — có dấu hiệu rõ ràng.',
      ],
      formula: 'will V · be going to V',
      questions: [
        { id: 'e52-q1', q: 'The phone is ringing. I ___ answer it.', options: ['will', 'would', 'answered', 'was answering'], answer: 0, why: 'Quyết định ngay lúc nói dùng will.' },
        { id: 'e52-q2', q: 'We ___ visit the museum tomorrow. We already bought the tickets.', options: ['was', 'are going to', 'did', 'have'], answer: 1, why: 'Kế hoạch đã chuẩn bị từ trước dùng going to.' },
        { id: 'e52-q3', q: 'The sky is dark and windy. It ___ soon.', options: ['was storming', 'is going to storm', 'stormed', 'storms'], answer: 1, why: 'Có dấu hiệu hiện tại rõ ràng dùng going to storm.' },
        { id: 'e52-q4', q: 'Sau will dùng dạng nào?', options: ['V-ing', 'V-ed', 'V nguyên mẫu', 'to V'], answer: 2, why: 'will + động từ nguyên mẫu không có to.' },
      ],
    },
    {
      id: 'e53', title: 'So sánh hơn và nhất', emoji: '⚖️', level: 'Dễ',
      idea: 'So sánh More + tính từ + than; so sánh nhất The most + tính từ. Tính từ ngắn thêm -er/-est.',
      facts: [
        'tall → taller → the tallest.',
        'interesting → more interesting → the most interesting.',
        'Bất quy tắc: good → better → the best.',
      ],
      formula: 'more ... than · the most ...',
      questions: [
        { id: 'e53-q1', q: 'My new phone is ___ than my old one.', options: ['expensive', 'more expensive', 'most expensive', 'the most expensive'], answer: 1, why: 'So sánh hơn tính từ dài dùng more ... than.' },
        { id: 'e53-q2', q: 'This is ___ book I have ever read.', options: ['interesting', 'the most interesting', 'more interesting', 'most interesting'], answer: 1, why: 'So sánh nhất tính từ dài dùng the most.' },
        { id: 'e53-q3', q: 'So sánh hơn của "bad" là?', options: ['badder', 'worse', 'more bad', 'worst'], answer: 1, why: 'Bad là bất quy tắc: worse.' },
        { id: 'e53-q4', q: 'This street is ___ than that one.', options: ['noisy', 'noisier', 'noisiest', 'more noisier'], answer: 1, why: 'Noisy tận cùng bằng -y nên so sánh hơn đổi y → ier: noisier; loại noisy: thiếu dạng so sánh, noisiest: so sánh nhất, more noisier: thừa more.' },
      ],
    },
    {
      id: 'e54', title: 'Bị động ở thì hiện tại và quá khứ', emoji: '🔄', level: 'Trung bình',
      idea: 'Câu bị động đưa tân ngữ lên làm chủ ngữ: be đúng thì + V3.',
      facts: [
        'Hiện tại: am/is/are + V3.',
        'Quá khứ: was/were + V3.',
        'Tân ngữ của câu chủ động trở thành chủ ngữ câu bị động.',
      ],
      formula: 'be + V3',
      questions: [
        { id: 'e54-q1', q: 'People grow rice in the fields. → Rice ___ by farmers in the fields.', options: ['is grown', 'has grew', 'is growing', 'grew'], answer: 0, why: 'Có “by farmers” nên chủ ngữ Rice nhận hành động: bị động hiện tại is grown. Loại “has grew” vì sai dạng V3; loại “is growing” là chủ động; loại “grew” vì sai thì và thiếu be.' },
        { id: 'e54-q2', q: 'Someone built this school in 1990. → This school ___ in 1990.', options: ['is built', 'was built', 'builds', 'has built'], answer: 1, why: 'Mốc 1990 → quá khứ bị động: was built.' },
        { id: 'e54-q3', q: 'The windows ___ every morning.', options: ['cleans', 'are cleaned', 'cleaned', 'are cleaning'], answer: 1, why: 'Cửa số được lau → hiện tại bị động: are cleaned.' },
        { id: 'e54-q4', q: 'V3 của "write" là?', options: ['wrote', 'written', 'writing', 'writes'], answer: 1, why: 'write – wrote – written.' },
      ],
    },
    {
      id: 'e55', title: 'Đại từ và từ sở hữu', emoji: '🙋', level: 'Dễ',
      idea: 'Phân biệt đại từ chủ ngữ, tân ngữ, tính từ sở hữu và đại từ sở hữu.',
      facts: [
        'Tính từ sở hữu đứng trước danh từ: my book.',
        'Đại từ sở hữu thay danh từ: mine.',
        'Sau giới từ dùng đại từ tân ngữ: with me, for him.',
      ],
      formula: 'my + noun · mine',
      questions: [
        { id: 'e55-q1', q: 'This bicycle is my sister\'s. It\'s ___.', options: ['mine', 'hers', 'she', 'herself'], answer: 1, why: 'Đại từ sở hữu hers thay cho her bicycle. “mine” là của tôi; “she” là đại từ nhân xưng; “herself” là đại từ phản thân.' },
        { id: 'e55-q2', q: 'This gift is from ___.', options: ['I', 'me', 'my', 'mine'], answer: 1, why: 'Sau giới từ from dùng đại từ tân ngữ me.' },
        { id: 'e55-q3', q: '___ name is Lan.', options: ['She', 'Her', 'Hers', 'Him'], answer: 1, why: 'Trước danh từ name dùng tính từ sở hữu Her.' },
        { id: 'e55-q4', q: 'The pen is ___. Give it to ___.', options: ['my; me', 'mine; me', 'mine; I', 'me; mine'], answer: 1, why: 'mine thay cho cây bút; sau to dùng me.' },
      ],
    },
    {
      id: 'e56', title: 'Liên từ because, although, however', emoji: '🔗', level: 'Trung bình',
      idea: 'Because nêu lý do; although nêu nhượng bộ; however nêu đối lập và thường đứng đầu câu hoặc giữa câu bằng dấu chấm phẩy.',
      facts: [
        'Because + mệnh đề; because of + danh từ/cụm danh từ.',
        'Although + mệnh đề, đứng trước hoặc sau mệnh đề chính.',
        'However không nối trực tiếp hai mệnh đề bằng và.',
      ],
      formula: 'because + clause · although + clause',
      questions: [
        { id: 'e56-q1', q: 'The match was cancelled ___ the field was flooded.', options: ['because', 'because of', 'although', 'however'], answer: 0, why: 'Sau because là một mệnh đề có chủ ngữ và động từ.' },
        { id: 'e56-q2', q: '___ he is tired, he still keeps working.', options: ['Although', 'Because of', 'However', 'So'], answer: 0, why: 'Hai vế tương phản (mệt nhưng vẫn làm) → Although. Loại “Because of” vì sau nó phải là danh từ, đề là mệnh đề; “However” là trạng từ nối, không đứng trước mệnh đề phụ; “So” chỉ kết quả.' },
        { id: 'e56-q3', q: 'The road was closed. ___, we arrived on time.', options: ['Because', 'Although', 'However', 'So'], answer: 2, why: 'However nêu sự đối lập giữa hai câu.' },
        { id: 'e56-q4', q: 'The outdoor concert was called off ___ the heavy storm.', options: ['because', 'because of', 'although', 'though'], answer: 1, why: 'Sau because of là cụm danh từ “the heavy storm”. Loại “because”: cần mệnh đề; loại “although” và “though”: chỉ sự nhượng bộ và cần mệnh đề, sai nghĩa lẫn cấu trúc.' },
      ],
    },
    {
      id: 'e57', title: 'Đọc hiểu: tìm thông tin chi tiết', emoji: '📖', level: 'Trung bình',
      idea: 'Đọc câu hỏi trước, tìm từ khóa trong bài, đối chiếu thông tin quanh từ khóa để chọn đáp án.',
      facts: [
        'Scanning là đọc nhanh để tìm chi tiết cụ thể.',
        'Không chọn đáp án chỉ vì có cùng từ với bài đọc.',
        'Chú ý từ phủ định: not, never, except.',
      ],
      formula: 'question → keyword → scan → check',
      questions: [
        { id: 'e57-q1', q: 'Đọc lướt nhanh để nắm ý chính của cả bài gọi là?', options: ['Scanning', 'Skimming', 'Predicting', 'Drafting'], answer: 1, why: 'Skimming là đọc lướt lấy ý chính; loại Scanning: đọc quét tìm chi tiết, Predicting: đoán nội dung, Drafting: viết nháp.' },
        { id: 'e57-q2', q: 'Bài đọc: "Lan goes to school at 6.30." Câu hỏi: What time does Lan go to school? Đáp án là?', options: ['At 6.00', 'At 6.30', 'At 7.00', 'At 8.00'], answer: 1, why: 'Thông tin trực tiếp trong bài là 6.30.' },
        { id: 'e57-q3', q: 'Nếu câu hỏi có "NOT", bạn nên?', options: ['Chọn câu đúng bài', 'Chọn câu không đúng bài', 'Bỏ qua câu hỏi', 'Chọn câu dài nhất'], answer: 1, why: 'NOT yêu cầu tìm thông tin trái với bài.' },
        { id: 'e57-q4', q: 'Đáp án có cùng từ với bài đọc luôn đúng không?', options: ['Luôn đúng', 'Chưa chắc, cần đối chiếu ngữ cảnh', 'Luôn sai', 'Không cần đọc bài'], answer: 1, why: 'Bài đọc thường dùng bẫy lặp từ nhưng sai ngữ cảnh.' },
      ],
    },
    {
      id: 'e58', title: 'Viết email ngắn cho bạn bè', emoji: '✉️', level: 'Dễ',
      idea: 'Email thân mật có phần chào, nội dung rõ ràng và câu kết đơn giản; đúng thì hiện tại quá khứ.',
      facts: [
        'Mở đầu: Hi/Hi Lan,',
        'Kết: Best wishes,/See you,',
        'Giữ câu ngắn, rõ lý do và thời gian.',
      ],
      formula: 'Greeting → body → closing',
      questions: [
        { id: 'e58-q1', q: 'Cách chào phù hợp cho email gửi bạn thân là?', options: ['Dear Sir', 'Hi Nam,', 'To whom it may concern', 'Respectfully'], answer: 1, why: 'Hi + tên dùng cho bạn bè.' },
        { id: 'e58-q2', q: 'Câu kết thân mật phù hợp là?', options: ['Take care,', 'Sincerely yours', 'Dear you', 'Hello'], answer: 0, why: 'Take care phù hợp email thân mật.' },
        { id: 'e58-q3', q: 'Email nói về chuyến đi tuần trước nên dùng thì nào?', options: ['Present simple', 'Past simple', 'Future simple', 'Present continuous'], answer: 1, why: 'Tuần trước là mốc quá khứ.' },
        { id: 'e58-q4', q: 'Câu nào rõ ràng nhất?', options: ['Tomorrow I go park', 'I will go to the park tomorrow', 'Park tomorrow I', 'Go park tomorrow'], answer: 1, why: 'Câu đúng ngữ pháp và có đủ chủ ngữ, động từ, địa điểm.' },
      ],
    },
  ],
};

