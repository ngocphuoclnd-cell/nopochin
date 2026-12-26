// Kho Phân biệt Từ đồng nghĩa / Gần nghĩa (近义词辨析) & Bảng nâng cấp Khẩu ngữ -> Văn viết (书面语) HSK 3–9.

export interface SynonymWord {
  hz: string;
  py: string;
  pos: string;
  nuanceVi: string;
  collocations: string[];
}

export interface SynonymGroup {
  id: string;
  level: number; // 3..7 (7 = HSK 7–9)
  title: string;
  coreRuleVi: string;
  words: SynonymWord[];
  compare: { right: string; wrong: string; noteVi: string };
  quiz: {
    sentence: string;
    options: string[];
    answer: string;
    explainVi: string;
  };
}

export interface WrittenUpgrade {
  level: number;
  oral: string;
  oralPy: string;
  written: string;
  writtenPy: string;
  meaningVi: string;
  exampleZh: string;
  exampleVi: string;
}

export const SYNONYM_GROUPS: SynonymGroup[] = [
  {
    id: "shihe-heshi",
    level: 3,
    title: "适合 vs 合适 (phù hợp)",
    coreRuleVi: "适合 là ĐỘNG TỪ (mang tân ngữ phía sau); 合适 là TÍNH TỪ (không mang tân ngữ, hay có 很/非常 phía trước).",
    words: [
      { hz: "适合", py: "shì hé", pos: "Động từ", nuanceVi: "thích hợp với (ai/việc gì)", collocations: ["适合我", "适合初学者", "适合做…"] },
      { hz: "合适", py: "hé shì", pos: "Tính từ", nuanceVi: "phù hợp, vừa vặn", collocations: ["很合适", "合适的人选", "时间不合适"] },
    ],
    compare: { right: "这件衣服很适合你。/ 这个时间很合适。", wrong: "这件衣服很合适你。", noteVi: "Không đặt tân ngữ 你 trực tiếp sau tính từ 合适." },
    quiz: { sentence: "这套教材非常___零基础的越南学习者。", options: ["适合", "合适"], answer: "适合", explainVi: "Phía sau có tân ngữ “零基础的越南学习者” → bắt buộc dùng động từ 适合." },
  },
  {
    id: "liaojie-lijie",
    level: 3,
    title: "了解 vs 理解 (hiểu)",
    coreRuleVi: "了解 là biết rõ thông tin/tình hình (do tìm hiểu, tiếp xúc); 理解 là thấu hiểu bản chất, đạo lý hoặc cảm thông tâm trạng.",
    words: [
      { hz: "了解", py: "liǎo jiě", pos: "Động từ", nuanceVi: "nắm rõ thông tin, tìm hiểu tình hình", collocations: ["了解情况", "了解中国文化", "据我了解"] },
      { hz: "理解", py: "lǐ jiě", pos: "Động từ", nuanceVi: "hiểu thấu lý lẽ, thông cảm", collocations: ["理解你的感受", "深刻理解", "难以理解"] },
    ],
    compare: { right: "谢谢你能理解我的难处。", wrong: "谢谢你能了解我的难处。", noteVi: "Cảm thông cho nỗi khó khăn dùng 理解." },
    quiz: { sentence: "在签约之前，我们需要先深入___当地的市场环境。", options: ["了解", "理解"], answer: "了解", explainVi: "Tìm hiểu thông tin, tình hình thực tế → dùng 了解." },
  },
  {
    id: "tongguo-jingguo",
    level: 3,
    title: "通过 vs 经过 (thông qua / trải qua)",
    coreRuleVi: "通过 nhấn mạnh PHƯƠNG TIỆN/CÁCH THỨC đạt mục đích (và nghĩa đỗ/thông qua); 经过 nhấn mạnh QUÁ TRÌNH thời gian hoặc đi ngang qua địa điểm.",
    words: [
      { hz: "通过", py: "tōng guò", pos: "Giới từ / ĐT", nuanceVi: "nhờ cách thức/kênh nào đó; vượt qua kỳ thi/dự luật", collocations: ["通过努力", "通过考试", "通过微信联系"] },
      { hz: "经过", py: "jīng guò", pos: "Giới từ / ĐT", nuanceVi: "trải qua quá trình; đi ngang qua", collocations: ["经过三个月的训练", "经过思考", "经过公园"] },
    ],
    compare: { right: "我每天上班都经过这家咖啡馆。", wrong: "我每天上班都通过这家咖啡馆。", noteVi: "Đi ngang qua địa điểm dùng 经过; đi xuyên qua (đường hầm, cầu) mới dùng 通过." },
    quiz: { sentence: "___长达半年的谈判，双方终于达成了合作共识。", options: ["经过", "通过"], answer: "经过", explainVi: "Nhấn mạnh quá trình kéo dài nửa năm → dùng 经过." },
  },
  {
    id: "ouran-ouer",
    level: 4,
    title: "偶然 vs 偶尔 (tình cờ vs thỉnh thoảng)",
    coreRuleVi: "偶然 chỉ tính NGẪU NHIÊN (trái với tất yếu 必然); 偶尔 là phó từ chỉ TẦN SUẤT ít ỏi (“thỉnh thoảng”, trái với 经常).",
    words: [
      { hz: "偶然", py: "ǒu rán", pos: "Tính từ", nuanceVi: "ngẫu nhiên, tình cờ (đối lập với 必然)", collocations: ["偶然的机会", "并非偶然", "偶然发现"] },
      { hz: "偶尔", py: "ǒu ěr", pos: "Phó từ", nuanceVi: "thỉnh thoảng, lâu lâu một lần", collocations: ["偶尔失眠", "偶尔去一次", "偶尔联系"] },
    ],
    compare: { right: "我平时很少喝咖啡，只是偶尔喝一杯。", wrong: "我只是偶然喝一杯咖啡。", noteVi: "Diễn tả tần suất thỉnh thoảng làm gì dùng 偶尔." },
    quiz: { sentence: "这次突破绝非___，而是团队十年积累的结果。", options: ["偶然", "偶尔"], answer: "偶然", explainVi: "Cụm cố định 绝非偶然 (tuyệt đối không phải ngẫu nhiên)." },
  },
  {
    id: "juran-jingran",
    level: 4,
    title: "居然 vs 竟然 (vậy mà lại…)",
    coreRuleVi: "Cả hai đều diễn tả sự ngạc nhiên ngoài dự đoán, nhưng 居然 khẩu ngữ và nhấn mạnh sự khó tin cực độ (lẽ ra không thể), còn 竟然 trung tính và dùng rộng rãi trong văn viết.",
    words: [
      { hz: "居然", py: "jū rán", pos: "Phó từ", nuanceVi: "vậy mà lại (ngạc nhiên mạnh, sắc thái khẩu ngữ/chỉ trích nhẹ)", collocations: ["居然忘了", "他居然答应了", "居然能做到"] },
      { hz: "竟然", py: "jìng rán", pos: "Phó từ", nuanceVi: "không ngờ lại (dùng tốt cả văn nói lẫn văn viết)", collocations: ["竟然如此", "竟然发现", "竟然成功了"] },
    ],
    compare: { right: "这么基础的常识，他居然都不知道！", wrong: "他居然每天七点起床。(chuyện bình thường)", noteVi: "Cả hai chỉ dùng khi kết quả thật sự ngoài dự kiến." },
    quiz: { sentence: "令人惊讶的是，这项被普遍看衰的方案___在测试中取得了最佳成绩。", options: ["竟然", "偶尔"], answer: "竟然", explainVi: "Văn viết bày tỏ kết quả bất ngờ → 竟然 chuẩn xác nhất." },
  },
  {
    id: "bixu-bixu",
    level: 4,
    title: "必须 vs 必需 (bắt buộc phải vs thiết yếu)",
    coreRuleVi: "必须 là PHÓ TỪ đứng trước động từ (“nhất định phải làm gì”); 必需 là ĐỘNG TỪ/TÍNH TỪ mang nghĩa “không thể thiếu” (thường tạo danh từ 必需品).",
    words: [
      { hz: "必须", py: "bì xū", pos: "Phó từ", nuanceVi: "bắt buộc phải (+ Động từ)", collocations: ["必须遵守", "必须完成", "必须指出"] },
      { hz: "必需", py: "bì xū", pos: "Động từ / TT", nuanceVi: "thiết yếu, cần thiết (+ Danh từ / làm định ngữ)", collocations: ["生活必需品", "人体必需的维生素", "发展所必需"] },
    ],
    compare: { right: "水是人类生存所必需的资源。", wrong: "水是人类生存所必须的资源。", noteVi: "Bổ nghĩa cho danh từ “tài nguyên thiết yếu” phải dùng 必需 (có bộ thảo 艹)." },
    quiz: { sentence: "台风来临前，居民纷纷采购饮用水等生活___品。", options: ["必需", "必须"], answer: "必需", explainVi: "生活必需品 (nhu yếu phẩm) luôn dùng 必需." },
  },
  {
    id: "fanying-fanying",
    level: 4,
    title: "反应 vs 反映 (phản ứng vs phản ánh)",
    coreRuleVi: "反应 là phản ứng (hóa học, sinh lý, tâm lý, tốc độ xử lý); 反映 là phản ánh (sự thật, vấn đề, ý kiến lên cấp trên).",
    words: [
      { hz: "反应", py: "fǎn yìng", pos: "Danh từ / ĐT", nuanceVi: "phản ứng lại tác động bên ngoài", collocations: ["化学反应", "过敏反应", "反应很快"] },
      { hz: "反映", py: "fǎn yìng", pos: "Động từ", nuanceVi: "phản ánh tình hình, truyền đạt ý kiến", collocations: ["反映问题", "反映现实", "向领导反映"] },
    ],
    compare: { right: "这部电影真实反映了当代年轻人的焦虑。", wrong: "这部电影真实反应了当代年轻人的焦虑。", noteVi: "Tác phẩm nghệ thuật phản ánh đời sống dùng 反映 (chữ 映 = chiếu bóng)." },
    quiz: { sentence: "客服部门已将用户集中___的卡顿问题提交给技术团队。", options: ["反映", "反应"], answer: "反映", explainVi: "Phản ánh vấn đề lên nhóm kỹ thuật → 反映." },
  },
  {
    id: "gaishan-gaijin-gaibian",
    level: 4,
    title: "改善 vs 改进 vs 改变 (cải thiện / cải tiến / thay đổi)",
    coreRuleVi: "改善 đi với điều kiện sống/mối quan hệ/môi trường; 改进 đi với kỹ thuật/phương pháp/quy trình; 改变 là thay đổi căn bản (thái độ, thói quen, cục diện).",
    words: [
      { hz: "改善", py: "gǎi shàn", pos: "Động từ", nuanceVi: "làm tốt lên (đời sống, quan hệ, chất lượng)", collocations: ["改善生活", "改善关系", "改善空气质量"] },
      { hz: "改进", py: "gǎi jìn", pos: "Động từ", nuanceVi: "cải tiến tiến bộ hơn (công nghệ, phương pháp, quy trình)", collocations: ["改进技术", "改进工作方法", "改进工艺"] },
      { hz: "改变", py: "gǎi biàn", pos: "Động từ", nuanceVi: "thay đổi sang trạng thái khác", collocations: ["改变观念", "改变主意", "改变命运"] },
    ],
    compare: { right: "我们需要不断改进生产工艺，同时改善员工的工作环境。", wrong: "我们需要改进员工的生活水平。", noteVi: "Mức sống/môi trường đi với 改善; công nghệ/phương pháp đi với 改进." },
    quiz: { sentence: "研发团队通过___算法模型，将识别准确率提升了五个百分点。", options: ["改进", "改善", "改变"], answer: "改进", explainVi: "Nâng cấp kỹ thuật/thuật toán → 改进." },
  },
  {
    id: "congci-conger",
    level: 5,
    title: "从此 vs 从而 (từ đó về sau vs qua đó / nhờ vậy)",
    coreRuleVi: "从此 chỉ MỐC THỜI GIAN (“kể từ lúc đó trở đi”); 从而 nối PHƯƠNG PHÁP → KẾT QUẢ (“qua đó mà đạt được…”) trong văn viết.",
    words: [
      { hz: "从此", py: "cóng cǐ", pos: "Phó từ", nuanceVi: "từ thời điểm đó trở về sau", collocations: ["从此以后", "从此改变", "从此告别"] },
      { hz: "从而", py: "cóng ér", pos: "Liên từ", nuanceVi: "từ đó mà, qua đó dẫn tới kết quả (văn viết)", collocations: ["从而提高效率", "从而实现目标", "从而降低成本"] },
    ],
    compare: { right: "企业优化了供应链，从而大幅降低了物流成本。", wrong: "企业优化了供应链，从此大幅降低了物流成本。", noteVi: "Chỉ quan hệ phương pháp → kết quả dùng 从而." },
    quiz: { sentence: "自动化分拣系统大幅缩短了出库时间，___显著提升了客户满意度。", options: ["从而", "从此"], answer: "从而", explainVi: "Nối biện pháp ở vế trước với kết quả ở vế sau → 从而." },
  },
  {
    id: "duguo-duguo",
    level: 5,
    title: "度过 vs 渡过 (trải qua thời gian vs vượt qua khó khăn/sông)",
    coreRuleVi: "度过 dùng cho THỜI GIAN/NGÀY LỄ (度过周末, 度过童年); 渡过 (có bộ thủy 氵) dùng cho SÔNG BIỂN hoặc KHÓ KHĂN/KHỦNG HOẢNG (渡过难关).",
    words: [
      { hz: "度过", py: "dù guò", pos: "Động từ", nuanceVi: "trải qua khoảng thời gian, kỳ nghỉ, giai đoạn đời", collocations: ["度过假期", "度过愉快的一天", "度过青春"] },
      { hz: "渡过", py: "dù guò", pos: "Động từ", nuanceVi: "vượt qua sông nước hoặc giai đoạn khó khăn, khủng hoảng", collocations: ["渡过难关", "渡过危机", "渡过长江"] },
    ],
    compare: { right: "全公司上下齐心协力，终于渡过了资金难关。", wrong: "终于度过了资金难关。", noteVi: "Vượt qua cửa ải khó khăn/khủng hoảng dùng 渡过 (bộ thủy 氵 = qua sông)." },
    quiz: { sentence: "在政策扶持与团队努力下，这家中小企业顺利___了疫情危机。", options: ["渡过", "度过"], answer: "渡过", explainVi: "Vượt qua khủng hoảng → 渡过危机." },
  },
  {
    id: "kaocha-kaocha",
    level: 5,
    title: "考察 vs 考查 (khảo sát thực địa vs kiểm tra đánh giá)",
    coreRuleVi: "考察 (chữ 察 = quan sát) dùng cho khảo sát thực tế/nghiên cứu hiện trường; 考查 (chữ 查 = kiểm tra) dùng cho thi cử, chấm điểm kiến thức/năng lực.",
    words: [
      { hz: "考察", py: "kǎo chá", pos: "Động từ", nuanceVi: "khảo sát thực địa, nghiên cứu thực tế", collocations: ["实地考察", "商务考察", "科学考察"] },
      { hz: "考查", py: "kǎo chá", pos: "Động từ", nuanceVi: "kiểm tra, đánh giá năng lực/kiến thức trong bài thi", collocations: ["考查语法", "重点考查", "考查综合能力"] },
    ],
    compare: { right: "这道题主要考查学生对近义词的辨析能力。", wrong: "这道题主要考察学生的辨析能力。", noteVi: "Đề thi kiểm tra kiến thức phải dùng 考查." },
    quiz: { sentence: "HSK 7–9 级作文题重点___考生的逻辑论证与书面表达能力。", options: ["考查", "考察"], answer: "考查", explainVi: "Đề thi đánh giá năng lực thí sinh → 考查." },
  },
  {
    id: "zhubu-zhujian",
    level: 5,
    title: "逐步 vs 逐渐 (từng bước có kế hoạch vs dần dần tự nhiên)",
    coreRuleVi: "逐步 (bộ = bước) nhấn mạnh tiến trình CÓ Ý THỨC, CÓ KẾ HOẠCH của con người/tổ chức; 逐渐 nhấn mạnh sự biến đổi TỰ NHIÊN theo thời gian.",
    words: [
      { hz: "逐步", py: "zhú bù", pos: "Phó từ", nuanceVi: "từng bước một (có lộ trình, chủ động)", collocations: ["逐步推进", "逐步完善", "逐步放宽"] },
      { hz: "逐渐", py: "zhú jiàn", pos: "Phó từ", nuanceVi: "dần dần (diễn biến tự nhiên hoặc khách quan)", collocations: ["逐渐变冷", "逐渐适应", "逐渐消失"] },
    ],
    compare: { right: "进入十月后，天气逐渐转凉。", wrong: "天气逐步转凉。", noteVi: "Thời tiết chuyển lạnh là diễn biến tự nhiên → không dùng 逐步." },
    quiz: { sentence: "政府计划在未来五年内___完善新能源充电基础设施。", options: ["逐步", "逐渐"], answer: "逐步", explainVi: "Kế hoạch triển khai có lộ trình chủ động → 逐步." },
  },
  {
    id: "mingxian-xianzhu",
    level: 5,
    title: "明显 vs 显著 (rõ ràng vs nổi bật vượt trội)",
    coreRuleVi: "明显 dùng rộng rãi cho mọi sự việc dễ nhận thấy; 显著 mang sắc thái văn viết mạnh hơn, nhấn mạnh thành quả/chênh lệch ĐÁNG KỂ, NỔI BẬT.",
    words: [
      { hz: "明显", py: "míng xiǎn", pos: "Tính từ", nuanceVi: "rõ rệt, dễ thấy (khẩu ngữ & văn viết)", collocations: ["很明显", "明显好转", "没有明显变化"] },
      { hz: "显著", py: "xiǎn zhù", pos: "Tính từ", nuanceVi: "nổi bật, rất đáng kể (thành tựu, hiệu quả, thống kê)", collocations: ["成效显著", "显著提升", "显著差异"] },
    ],
    compare: { right: "经过半年治理，当地生态修复成效显著。", wrong: "他脸上有一个显著的红点。", noteVi: "Chi tiết sinh hoạt nhỏ dùng 明显; kết quả nghiên cứu/chính sách dùng 显著." },
    quiz: { sentence: "临床数据显示，新疗法在缩短康复周期方面具有___优势。", options: ["显著", "明显"], answer: "显著", explainVi: "Văn phong báo cáo khoa học/thống kê ưu thế nổi bật → 显著." },
  },
  {
    id: "qifa-qishi",
    level: 5,
    title: "启发 vs 启示 (gợi mở tư duy vs bài học/sự khai sáng)",
    coreRuleVi: "启发 là ĐỘNG TỪ (gợi mở cho ai đó tự suy nghĩ ra); 启示 hay dùng làm DANH TỪ (“bài học rút ra, điều gợi mở sâu sắc”).",
    words: [
      { hz: "启发", py: "qǐ fā", pos: "Động từ / DT", nuanceVi: "khơi gợi, dẫn dắt người khác nghĩ ra", collocations: ["启发学生思考", "受到启发", "启发式教学"] },
      { hz: "启示", py: "qǐ shì", pos: "Danh từ / ĐT", nuanceVi: "bài học sâu sắc, gợi ý lớn từ một sự kiện/lịch sử", collocations: ["深刻的启示", "历史启示", "给我们带来启示"] },
    ],
    compare: { right: "这段历史给后人留下了深刻的启示。", wrong: "老师正在启示学生回答问题。", noteVi: "Giáo viên gợi mở trực tiếp cho học sinh dùng 启发." },
    quiz: { sentence: "这项跨国企业的失败案例，给国内创业者带来了哪些深刻___？", options: ["启示", "启发"], answer: "启示", explainVi: "Bài học sâu sắc rút ra từ một vụ việc → 深刻启示." },
  },
  {
    id: "weichi-weihu",
    level: 5,
    title: "维持 vs 维护 (duy trì mức hiện có vs bảo vệ giữ gìn)",
    coreRuleVi: "维持 là giữ cho trạng thái tiếp tục tồn tại không bị gián đoạn/suy giảm; 维护 là BẢO VỆ khỏi bị xâm hại (quyền lợi, hòa bình, hệ thống).",
    words: [
      { hz: "维持", py: "wéi chí", pos: "Động từ", nuanceVi: "duy trì tiếp diễn (trật tự, sinh kế, mức giá)", collocations: ["维持现状", "维持生计", "维持秩序"] },
      { hz: "维护", py: "wéi hù", pos: "Động từ", nuanceVi: "bảo vệ, bảo trì (quyền lợi, hòa bình, hệ thống)", collocations: ["维护合法权益", "维护和平", "系统维护"] },
    ],
    compare: { right: "消费者应当学会运用法律武器维护自身权益。", wrong: "维持自身权益。", noteVi: "Quyền lợi, chủ quyền, hòa bình, hệ thống máy chủ đi với 维护." },
    quiz: { sentence: "在国际贸易摩擦中，企业必须依托合规体系___自身的合法权益。", options: ["维护", "维持"], answer: "维护", explainVi: "Bảo vệ quyền lợi hợp pháp → 维护合法权益." },
  },
  {
    id: "jiezhi-jiezhi",
    level: 7,
    title: "截止 vs 截至 (hết hạn / đóng sổ vs tính đến thời điểm…)",
    coreRuleVi: "截止 (chỉ = dừng lại) đứng CUỐI mệnh đề hoặc làm định ngữ hạn chót (KHÔNG mang trực tiếp mốc thời gian ngay sau nó); 截至 (chí = tới) BẮT BUỘC đi kèm mốc thời gian ngay phía sau!",
    words: [
      { hz: "截止", py: "jié zhǐ", pos: "Động từ", nuanceVi: "kết thúc, hết hạn nhận (không đặt trực tiếp ngày tháng ngay sau)", collocations: ["报名已截止", "截止日期", "到本月30日截止"] },
      { hz: "截至", py: "jié zhì", pos: "Giới từ", nuanceVi: "tính đến thời điểm (+ Mốc thời gian ngay phía sau)", collocations: ["截至目前", "截至去年年底", "截至发稿时"] },
    ],
    compare: { right: "截至今年十月底，报名人数已突破五万。（报名将于下周五截止。）", wrong: "截止今年十月底，报名人数已突破五万。", noteVi: "Lỗi kinh điển ngay cả người bản xứ hay viết nhầm: trước mốc thời gian luôn phải là 截至!" },
    quiz: { sentence: "___2026年第三季度末，该平台累计注册用户已超过两百万。", options: ["截至", "截止"], answer: "截至", explainVi: "Ngay phía sau là mốc thời gian “2026年第三季度末” → bắt buộc dùng 截至." },
  },
  {
    id: "ezhi-yizhi",
    level: 7,
    title: "遏制 vs 抑制 (ngăn chặn quyết liệt vs kìm hãm/ức chế)",
    coreRuleVi: "遏制 mang lực mạnh, dùng cho xu hướng XẤU/NGUY HIỂM (lạm phát, tham nhũng, ô nhiễm); 抑制 là kìm nén, ức chế (cảm xúc, tế bào, sự tăng trưởng — dùng cả trong sinh học/kinh tế).",
    words: [
      { hz: "遏制", py: "è zhì", pos: "Động từ", nuanceVi: "chặn đứng, ngăn ngừa xu thế tiêu cực lan rộng", collocations: ["遏制腐败", "遏制蔓延", "有效遏制通胀"] },
      { hz: "抑制", py: "yì zhì", pos: "Động từ", nuanceVi: "kìm nén cảm xúc; ức chế hoạt động sinh học/kinh tế", collocations: ["抑制不住激动", "抑制癌细胞生长", "抑制消费需求"] },
    ],
    compare: { right: "他抑制不住内心的喜悦，热泪盈眶。", wrong: "他遏制不住内心的喜悦。", noteVi: "Kìm nén cảm xúc cá nhân hoặc ức chế sinh học luôn dùng 抑制." },
    quiz: { sentence: "多部门联合出台严厉监管举措，旨在迅速___虚假广告的蔓延势头。", options: ["遏制", "抑制"], answer: "遏制", explainVi: "Ngăn chặn mạnh xu hướng xấu lan rộng (蔓延势头) → 遏制." },
  },
  {
    id: "shenshi-ningshi",
    level: 7,
    title: "审视 vs 凝视 (xem xét đánh giá kỹ vs nhìn chăm chú)",
    coreRuleVi: "审视 mang tính TƯ DUY PHÊ PHÁN/ĐÁNH GIÁ sâu sắc (vấn đề, chính sách, bản thân); 凝视 chỉ hành động MẮT nhìn tập trung, thường giàu cảm xúc văn chương.",
    words: [
      { hz: "审视", py: "shěn shì", pos: "Động từ", nuanceVi: "soi xét, đánh giá kỹ lưỡng từ góc độ lý tính", collocations: ["重新审视", "审视自我", "以长远眼光审视"] },
      { hz: "凝视", py: "níng shì", pos: "Động từ", nuanceVi: "nhìn chằm chằm, đăm đăm đầy cảm xúc", collocations: ["静静地凝视", "凝视远方", "凝视着照片"] },
    ],
    compare: { right: "人工智能的崛起迫使人类重新审视工作的意义。", wrong: "迫使人类重新凝视工作的意义。", noteVi: "Nhìn nhận lại một khái niệm/vấn đề trừu tượng dùng 审视." },
    quiz: { sentence: "面对行业剧变，管理层必须跳出惯性思维，冷静___现有的商业模式。", options: ["审视", "凝视"], answer: "审视", explainVi: "Đánh giá lại mô hình kinh doanh một cách lý tính → 审视." },
  },
  {
    id: "fuyu-jiyu",
    level: 7,
    title: "赋予 vs 给予 (trao cho sứ mệnh/ý nghĩa vs dành cho hỗ trợ/đánh giá)",
    coreRuleVi: "赋予 (phú dư) trang trọng, dùng với đối tượng LỚN/TRỪU TƯỢNG (sứ mệnh, quyền hạn pháp lý, ý nghĩa thời đại); 给予 (cấp dư) dùng rộng hơn cho sự giúp đỡ, ủng hộ, phê bình.",
    words: [
      { hz: "赋予", py: "fù yǔ", pos: "Động từ", nuanceVi: "giao phó sứ mệnh, trao quyền lực/ý nghĩa mới", collocations: ["赋予重任", "赋予新内涵", "法律赋予的权利"] },
      { hz: "给予", py: "jǐ yǔ", pos: "Động từ", nuanceVi: "trao cho, dành cho (sự giúp đỡ, quan tâm, đánh giá)", collocations: ["给予支持", "给予高度评价", "给予帮助"] },
    ],
    compare: { right: "数字技术为古老的非遗文化赋予了全新的生命力。", wrong: "非常感谢您赋予我的帮助。", noteVi: "Cảm ơn sự giúp đỡ/ủng hộ dùng 给予; trao sinh lực/ý nghĩa/sứ mệnh dùng 赋予." },
    quiz: { sentence: "这项法案明确___消费者随时撤回个人数据授权的权利。", options: ["赋予", "给予"], answer: "赋予", explainVi: "Pháp luật trao quyền hạn (法律赋予…权利) → 赋予." },
  },
  {
    id: "tuxian-zhangxian",
    level: 7,
    title: "凸显 vs 彰显 (làm lộ rõ vấn đề/tầm quan trọng vs làm rạng rỡ phẩm chất tốt)",
    coreRuleVi: "凸显 (đột hiển) trung tính — dùng được cho cả VẤN ĐỀ/MÂU THUẪN lẫn vai trò nổi lên rõ rệt; 彰显 (chương hiển) thiên tích cực — làm tỏa sáng giá trị, bản lĩnh, sức hấp dẫn.",
    words: [
      { hz: "凸显", py: "tū xiǎn", pos: "Động từ", nuanceVi: "bộc lộ rõ nét (mâu thuẫn, thách thức, tầm quan trọng)", collocations: ["矛盾日益凸显", "凸显重要性", "短板凸显"] },
      { hz: "彰显", py: "zhāng xiǎn", pos: "Động từ", nuanceVi: "làm nổi bật, tôn vinh (bản sắc, sức mạnh, tinh thần)", collocations: ["彰显文化自信", "彰显大国担当", "彰显个性"] },
    ],
    compare: { right: "人口老龄化带来的养老压力正在日益凸显。", wrong: "养老压力正在日益彰显。", noteVi: "Không dùng 彰显 (sắc thái tôn vinh) cho áp lực/mâu thuẫn tiêu cực!" },
    quiz: { sentence: "极端气候事件频发，进一步___了建设韧性城市基础设施的紧迫性。", options: ["凸显", "彰显"], answer: "凸显", explainVi: "Làm nổi rõ tính cấp bách trước thách thức → 凸显." },
  },
  {
    id: "shixing-shishi",
    level: 6,
    title: "实行 vs 实施 (thực hiện chế độ/chính sách vs triển khai kế hoạch/luật cụ thể)",
    coreRuleVi: "实行 đi với khái niệm rộng (chế độ, cải cách, miễn phí); 实施 nhấn mạnh tổ chức thực thi có bước cụ thể (phương án, pháp luật, dự án, chiến lược).",
    words: [
      { hz: "实行", py: "shí xíng", pos: "Động từ", nuanceVi: "áp dụng rộng rãi (chính sách, chế độ)", collocations: ["实行改革开放", "实行弹性工作制", "实行免签"] },
      { hz: "实施", py: "shí shī", pos: "Động từ", nuanceVi: "triển khai thi hành cụ thể (luật, kế hoạch, dự án)", collocations: ["实施新法规", "实施战略", "项目进入实施阶段"] },
    ],
    compare: { right: "该项环保新法将于明年一月一日起正式实施。", wrong: "项目进入实行阶段。", noteVi: "Văn bản pháp luật có hiệu lực hoặc dự án vào giai đoạn triển khai → 实施." },
    quiz: { sentence: "经董事会批准，这份数字化升级方案将于下季度正式投入___。", options: ["实施", "实行"], answer: "实施", explainVi: "Triển khai phương án/dự án cụ thể → 实施." },
  },
  {
    id: "shenke-shenru",
    level: 6,
    title: "深刻 vs 深入 (sâu sắc về ấn tượng/bản chất vs đi sâu vào thực tế/chi tiết)",
    coreRuleVi: "深刻 là TÍNH TỪ mô tả mức độ chạm tới bản chất hoặc in đậm trong tâm trí (ấn tượng, bài học, biến đổi); 深入 có thể làm ĐỘNG TỪ/TRẠNG NGỮ chỉ việc đi sâu vào bên trong.",
    words: [
      { hz: "深刻", py: "shēn kè", pos: "Tính từ", nuanceVi: "sâu sắc, thấu đáo, in sâu", collocations: ["印象深刻", "深刻变革", "深刻反思"] },
      { hz: "深入", py: "shēn rù", pos: "Động từ / TT", nuanceVi: "đi sâu vào, nghiên cứu cặn kẽ", collocations: ["深入调研", "深入基层", "深入浅出"] },
    ],
    compare: { right: "研究团队深入偏远山区开展了为期两周的调研。", wrong: "研究团队深刻偏远山区。", noteVi: "Đi sâu vào địa bàn/lĩnh vực chỉ dùng động từ 深入." },
    quiz: { sentence: "这次交流不仅增进了彼此了解，还就前沿技术展开了___探讨。", options: ["深入", "深刻"], answer: "深入", explainVi: "Thảo luận đi sâu vào chi tiết chuyên môn → 深入探讨." },
  },
  {
    id: "yange-yanli",
    level: 5,
    title: "严格 vs 严厉 (nghiêm ngặt chuẩn mực vs nghiêm khắc/gay gắt)",
    coreRuleVi: "严格 nói về tuân thủ TIÊU CHUẨN, KỶ LUẬT (tích cực/trung tính); 严厉 mang thái độ CỨNG RẮN, PHÊ BÌNH/TRỪNG PHẠT mạnh tay.",
    words: [
      { hz: "严格", py: "yán gé", pos: "Tính từ", nuanceVi: "nghiêm ngặt, đúng quy chuẩn", collocations: ["严格要求", "严格把关", "严格遵守"] },
      { hz: "严厉", py: "yán lì", pos: "Tính từ", nuanceVi: "gay gắt, nghiêm khắc (phê bình, trừng phạt)", collocations: ["严厉批评", "严厉打击", "神情严厉"] },
    ],
    compare: { right: "监管部门严厉打击制假售假行为，同时对食品安全实行严格把关。", wrong: "我们对产品质量进行严厉把关。", noteVi: "Kiểm soát chất lượng theo chuẩn dùng 严格; trừng trị/phê bình gay gắt dùng 严厉." },
    quiz: { sentence: "为了保障药品安全，出厂前每一批次都必须经过___的质量检测。", options: ["严格", "严厉"], answer: "严格", explainVi: "Kiểm định theo quy chuẩn cao → 严格." },
  },
  {
    id: "kuanrong-baorong",
    level: 6,
    title: "宽容 vs 包容 (khoan dung lỗi lầm vs bao dung chấp nhận khác biệt)",
    coreRuleVi: "宽容 nhấn mạnh sự tha thứ, không chấp nhặt KHUYẾT ĐIỂM/LỖI LẦM; 包容 rộng lớn hơn — chấp nhận và dung nạp cả SỰ KHÁC BIỆT về văn hóa, quan điểm, bản sắc.",
    words: [
      { hz: "宽容", py: "kuān róng", pos: "Tính từ / ĐT", nuanceVi: "rộng lượng tha thứ lỗi lầm", collocations: ["宽容待人", "宽容别人的过错", "宽容的心态"] },
      { hz: "包容", py: "bāo róng", pos: "Động từ / TT", nuanceVi: "dung nạp sự đa dạng, bao dung khác biệt", collocations: ["多元包容", "开放包容的城市", "包容不同观点"] },
    ],
    compare: { right: "一座富有活力的国际都市，往往以开放包容的文化氛围著称。", wrong: "开放宽容的生态。", noteVi: "Đa dạng văn hóa, tính cởi mở của xã hội/thành phố luôn dùng 开放包容." },
    quiz: { sentence: "真正的学术自由需要一种能够___不同学派观点的对话环境。", options: ["包容", "宽容"], answer: "包容", explainVi: "Dung nạp các trường phái quan điểm khác nhau → 包容." },
  },
];

export const WRITTEN_UPGRADES: WrittenUpgrade[] = [
  { level: 5, oral: "觉得 / 想", oralPy: "jué de", written: "认为 / 主张", writtenPy: "rèn wéi / zhǔ zhāng", meaningVi: "cho rằng / chủ trương", exampleZh: "不少学者主张建立更透明的评估机制。", exampleVi: "Không ít học giả chủ trương xây dựng cơ chế đánh giá minh bạch hơn." },
  { level: 5, oral: "很重要", oralPy: "hěn zhòng yào", written: "至关重要", writtenPy: "zhì guān zhòng yào", meaningVi: "tối quan trọng, mang tính quyết định", exampleZh: "前期沟通对项目成败至关重要。", exampleVi: "Trao đổi giai đoạn đầu tối quan trọng đối với thành bại dự án." },
  { level: 5, oral: "越来越多", oralPy: "yuè lái yuè duō", written: "日益增多 / 屡见不鲜", writtenPy: "rì yì zēng duō", meaningVi: "ngày càng nhiều / thấy không ít", exampleZh: "跨境远程办公模式如今已日益增多。", exampleVi: "Mô hình làm việc từ xa xuyên biên giới ngày nay đã ngày càng phổ biến." },
  { level: 5, oral: "因为", oralPy: "yīn wèi", written: "鉴于 / 源于", writtenPy: "jiàn yú / yuán yú", meaningVi: "xét thấy / bắt nguồn từ", exampleZh: "这一分歧源于双方对风险的不同评估。", exampleVi: "Bất đồng này bắt nguồn từ đánh giá khác nhau của hai bên về rủi ro." },
  { level: 5, oral: "所以", oralPy: "suǒ yǐ", written: "因而 / 由此可见", writtenPy: "yīn ér / yóu cǐ kě jiàn", meaningVi: "do đó / từ đó có thể thấy", exampleZh: "由此可见，单一指标难以全面衡量教育质量。", exampleVi: "Từ đó có thể thấy, một chỉ tiêu đơn lẻ khó đo lường toàn diện chất lượng giáo dục." },
  { level: 6, oral: "但是", oralPy: "dàn shì", written: "然而 / 殊不知", writtenPy: "rán ér / shū bù zhī", meaningVi: "tuy nhiên / nào ngờ đâu", exampleZh: "表面看似节省了成本，殊不知埋下了长期隐患。", exampleVi: "Bề ngoài tưởng như tiết kiệm chi phí, nào ngờ đã gieo mầm rủi ro dài hạn." },
  { level: 6, oral: "如果", oralPy: "rú guǒ", written: "倘若 / 若", writtenPy: "tǎng ruò / ruò", meaningVi: "nếu như, giả sử", exampleZh: "倘若缺乏长远规划，短期红利终将消退。", exampleVi: "Nếu thiếu quy hoạch dài hạn, lợi ích ngắn hạn cuối cùng sẽ phai nhạt." },
  { level: 6, oral: "帮助", oralPy: "bāng zhù", written: "助力 / 赋能", writtenPy: "zhù lì / fù néng", meaningVi: "tiếp sức / trao quyền năng", exampleZh: "开放数据平台正为中小企业数字化赋能。", exampleVi: "Nền tảng dữ liệu mở đang tiếp sức số hóa cho doanh nghiệp nhỏ và vừa." },
  { level: 6, oral: "解决", oralPy: "jiě jué", written: "化解 / 攻克", writtenPy: "huà jiě / gōng kè", meaningVi: "hóa giải (mâu thuẫn) / chinh phục (bài toán khó)", exampleZh: "科研团队历经三年终于攻克了核心材料难题。", exampleVi: "Đội ngũ nghiên cứu sau ba năm cuối cùng đã giải quyết được bài toán vật liệu lõi." },
  { level: 6, oral: "大家都知道", oralPy: "dà jiā dōu zhī dào", written: "众所周知", writtenPy: "zhòng suǒ zhōu zhī", meaningVi: "như mọi người đều biết", exampleZh: "众所周知，语言与思维方式密不可分。", exampleVi: "Như mọi người đều biết, ngôn ngữ và phương thức tư duy gắn bó mật thiết." },
  { level: 6, oral: "总的来说", oralPy: "zǒng de lái shuō", written: "综上所述", writtenPy: "zōng shàng suǒ shù", meaningVi: "tổng hợp những điều trên", exampleZh: "综上所述，推进产学研融合势在必行。", exampleVi: "Tổng hợp những điều trên, thúc đẩy gắn kết doanh nghiệp – nhà trường – viện nghiên cứu là tất yếu." },
  { level: 7, oral: "必须马上做", oralPy: "bì xū mǎ shàng zuò", written: "刻不容缓 / 势在必行", writtenPy: "kè bù róng huǎn", meaningVi: "cấp bách từng giây / tất yếu phải làm", exampleZh: "加强个人隐私保护已到了刻不容缓的地步。", exampleVi: "Tăng cường bảo vệ quyền riêng tư cá nhân đã tới mức cấp bách không thể chậm trễ." },
  { level: 7, oral: "发展很快", oralPy: "fā zhǎn hěn kuài", written: "迅猛发展 / 突飞猛进", writtenPy: "xùn měng fā zhǎn", meaningVi: "phát triển thần tốc, tiến vượt bậc", exampleZh: "过去十年间，绿色能源技术突飞猛进。", exampleVi: "Trong mười năm qua, công nghệ năng lượng xanh tiến bộ vượt bậc." },
  { level: 7, oral: "互相帮助都受益", oralPy: "hù xiāng bāng zhù", written: "互利共赢 / 相得益彰", writtenPy: "hù lì gòng yíng", meaningVi: "đôi bên cùng thắng / bổ trợ nhau tỏa sáng", exampleZh: "区域产业链协作有助于实现互利共赢。", exampleVi: "Hợp tác chuỗi cung ứng khu vực giúp hiện thực hóa đôi bên cùng có lợi." },
  { level: 7, oral: "引起 / 导致", oralPy: "yǐn qǐ", written: "引发 / 催生", writtenPy: "yǐn fā / cuī shēng", meaningVi: "châm ngòi / sản sinh xu hướng mới", exampleZh: "生成式技术的普及催生了一大批新型职业。", exampleVi: "Sự phổ cập của công nghệ tạo sinh đã sản sinh ra hàng loạt ngành nghề mới." },
  { level: 7, oral: "彻底改变", oralPy: "chè dǐ gǎi biàn", written: "深刻重塑 / 革新", writtenPy: "shēn kè chóng sù", meaningVi: "tái định hình sâu sắc / cách tân", exampleZh: "移动支付深刻重塑了零售行业的消费习惯。", exampleVi: "Thanh toán di động đã tái định hình sâu sắc thói quen tiêu dùng ngành bán lẻ." },
  { level: 7, oral: "放弃旧的", oralPy: "fàng qì", written: "摒弃", writtenPy: "bìng qì", meaningVi: "loại bỏ dứt khoát (tư duy/thói quen lạc hậu)", exampleZh: "推动创新必须勇于摒弃僵化的旧思维。", exampleVi: "Thúc đẩy đổi mới phải dũng cảm loại bỏ tư duy cũ cứng nhắc." },
  { level: 7, oral: "换句话说", oralPy: "huàn jù huà shuō", written: "换言之", writtenPy: "huàn yán zhī", meaningVi: "nói cách khác", exampleZh: "换言之，效率提升不应以牺牲公平为代价。", exampleVi: "Nói cách khác, nâng cao hiệu suất không nên đánh đổi bằng sự công bằng." },
];

/** Tìm các nhóm phân biệt từ đồng nghĩa có chứa từ `hz` (dùng để liên kết chéo ngay trong Từ điển) */
export function synonymsForWord(hz: string): SynonymGroup[] {
  const clean = hz.trim();
  if (!clean) return [];
  return SYNONYM_GROUPS.filter((g) => g.words.some((w) => w.hz === clean));
}
