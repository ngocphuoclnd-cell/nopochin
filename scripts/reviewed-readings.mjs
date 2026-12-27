// Apply AFTER selection so changing one reading cannot move other examples or lesson IDs.
function example(tokens, py, vi, end = "。") {
  const tk = tokens.split(" ");
  const zh = tk.join("") + end;
  if ([...zh].length !== py.split(" ").length + 1) throw new Error(zh);
  return { zh, py: py + " " + end, vi, tk };
}

const senses = {
  只: { tr: "隻", py: "zhī", pn: "zhi1", vi: ["lượng từ cho động vật và một số vật thành đôi", "con, chiếc"], en: ["classifier for animals and individual items of a pair"], pos: ["q"] },
  教: { pos: ["v"], ex: [
    example("老师 教 我们 汉语", "lǎo shī jiāo wǒ men hàn yǔ", "Thầy giáo dạy chúng tôi tiếng Trung."),
    example("姐姐 教 我 唱歌", "jiě jie jiāo wǒ chàng gē", "Chị gái dạy tôi hát."),
    example("你 能 教 我 怎么 填 这 份 表格 吗", "nǐ néng jiāo wǒ zěn me tián zhè fèn biǎo gé ma", "Bạn có thể dạy tôi cách điền mẫu đơn này không?", "？"),
  ] },
  为: { vi: ["vì, cho", "để"], en: ["for", "in order to"], pos: ["p"], ex: [
    example("我 为 你 感到 高兴", "wǒ wèi nǐ gǎn dào gāo xìng", "Tôi mừng cho bạn."),
    example("他 为 她 工作", "tā wèi tā gōng zuò", "Anh ấy làm việc cho cô ấy."),
    example("奶牛 为 我们 提供 牛奶", "nǎi niú wèi wǒ men tí gōng niú nǎi", "Bò sữa cung cấp sữa cho chúng ta."),
  ] },
  行: { vi: ["được, ổn", "có thể chấp nhận được"], en: ["OK", "acceptable"], pos: ["a"], ex: [
    example("这个 办法 行 吗", "zhè ge bàn fǎ xíng ma", "Cách này có được không?", "？"),
    example("坐 地铁 也 行", "zuò dì tiě yě xíng", "Đi tàu điện ngầm cũng được."),
    example("我们 明天 去 行 吗", "wǒ men míng tiān qù xíng ma", "Ngày mai chúng ta đi có được không?", "？"),
  ] },
  假: { vi: ["giả, không thật"], en: ["fake", "false"], pos: ["a"], ex: [
    example("这 条 消息 是 假 的", "zhè tiáo xiāo xi shì jiǎ de", "Tin này là tin giả."),
    example("他 用 了 一个 假 名字", "tā yòng le yí ge jiǎ míng zi", "Anh ấy đã dùng tên giả."),
  ] },
  便: { vi: ["liền, bèn", "thì"], en: ["then", "thereupon"], pos: ["d"], ex: [
    example("他 听 完 便 走 了", "tā tīng wán biàn zǒu le", "Nghe xong anh ấy liền đi."),
    example("我 一 看 便 明白 了", "wǒ yí kàn biàn míng bai le", "Vừa nhìn tôi đã hiểu ngay."),
    example("天 一 亮 他 便 出发 了", "tiān yí liàng tā biàn chū fā le", "Trời vừa sáng anh ấy liền lên đường."),
  ] },
  朝: { hv: "triều", vi: ["về phía, hướng về", "triều đại"], en: ["towards", "dynasty"], pos: ["p", "n"],
    ex: [example("她 朝 我 挥 了 挥手", "tā cháo wǒ huī le huī shǒu", "Cô ấy vẫy tay về phía tôi.")] },
  折: { vi: ["mức chiết khấu, giảm giá", "gấp, bẻ"], en: ["discount", "fold"], pos: ["n", "v"] },
  故: { vi: ["vì vậy, do đó", "nguyên nhân", "cố ý"], en: ["therefore", "cause", "deliberately"] },
  得: { vi: ["trợ từ nối động từ với bổ ngữ chỉ mức độ"], pos: ["u"], ex: [
    example("他 汉字 写 得 非常 好", "tā hàn zì xiě de fēi cháng hǎo", "Anh ấy viết chữ Hán rất đẹp."),
    example("她 跑 得 很 快", "tā pǎo de hěn kuài", "Cô ấy chạy rất nhanh."),
    example("你 说 得 很 清楚", "nǐ shuō de hěn qīng chu", "Bạn nói rất rõ."),
  ] },
  干: { vi: ["làm, làm việc"], en: ["to do", "to work"], ex: [
    example("他 昨天 干 了 一 天 活儿", "tā zuó tiān gàn le yì tiān huó er", "Hôm qua anh ấy làm việc cả ngày."),
    example("你 在 干 什么", "nǐ zài gàn shén me", "Bạn đang làm gì?", "？"),
    example("这 件 事 我 自己 干", "zhè jiàn shì wǒ zì jǐ gàn", "Việc này tôi tự làm."),
  ] },
  倒: { vi: ["rót, đổ ra", "đảo ngược"], ex: [
    example("请 给 我 倒 杯 水", "qǐng gěi wǒ dào bēi shuǐ", "Làm ơn rót cho tôi một cốc nước."),
    example("她 把 牛奶 倒 进 杯子 里", "tā bǎ niú nǎi dào jìn bēi zi lǐ", "Cô ấy rót sữa vào cốc."),
    example("我 把 旧 水 倒 掉 了", "wǒ bǎ jiù shuǐ dào diào le", "Tôi đã đổ nước cũ đi."),
  ] },
  量: { py: "liáng", pn: "liang2", vi: ["đo, đo lường"], en: ["measure"], pos: ["v"], ex: [
    example("我 每 六 小时 量 一 次 体温", "wǒ měi liù xiǎo shí liáng yí cì tǐ wēn", "Cứ sáu tiếng tôi lại đo thân nhiệt một lần."),
    example("请 量 一下 桌子 的 长度", "qǐng liáng yí xià zhuō zi de cháng dù", "Hãy đo chiều dài của bàn."),
    example("护士 正在 给 我 量 血压", "hù shi zhèng zài gěi wǒ liáng xuè yā", "Y tá đang đo huyết áp cho tôi."),
  ] },
  调: { vi: ["điều chuyển, thuyên chuyển"], en: ["transfer"], pos: ["v"], ex: [
    example("他 被 调 到 了 北京", "tā bèi diào dào le běi jīng", "Anh ấy được điều đến Bắc Kinh."),
    example("公司 把 她 调 到 了 总部", "gōng sī bǎ tā diào dào le zǒng bù", "Công ty điều cô ấy về trụ sở chính."),
    example("经理 从 上海 调 来 两 名 同事", "jīng lǐ cóng shàng hǎi diào lái liǎng míng tóng shì", "Quản lý điều hai đồng nghiệp từ Thượng Hải đến."),
  ] },
  尽: { py: "jìn", pn: "jin4", vi: ["dốc hết, làm hết sức"], en: ["exert to the full"], pos: ["v"] },
  卷: { vi: ["cuộn lại, cuốn vào"], ex: [
    example("她 把 地图 卷 了 起来", "tā bǎ dì tú juǎn le qǐ lái", "Cô ấy cuộn tấm bản đồ lại."),
    example("请 把 袖子 卷 起来", "qǐng bǎ xiù zi juǎn qǐ lái", "Hãy xắn tay áo lên."),
    example("他 被 卷 进 了 这 场 争论", "tā bèi juǎn jìn le zhè chǎng zhēng lùn", "Anh ấy bị cuốn vào cuộc tranh luận này."),
  ] },
  曲: { py: "qǔ", pn: "qu3", tr: "曲", vi: ["bản nhạc, khúc nhạc"], en: ["tune"], pos: ["n"],
    ex: [example("这 首 曲 是 谁 写 的", "zhè shǒu qǔ shì shéi xiě de", "Ai sáng tác bản nhạc này?", "？")] },
  应: { vi: ["nên, cần phải"], en: ["should"], pos: ["v"],
    ex: [example("我们 应 尊重 别人 的 选择", "wǒ men yīng zūn zhòng bié ren de xuǎn zé", "Chúng ta nên tôn trọng lựa chọn của người khác.")] },
  勒: { ex: [
    example("背包 的 带子 勒 得 我 肩膀 疼", "bēi bāo de dài zi lēi de wǒ jiān bǎng téng", "Quai ba lô siết làm tôi đau vai."),
    example("绳子 勒 得 太 紧 了", "shéng zi lēi de tài jǐn le", "Dây thừng siết quá chặt."),
  ] },
  佛: { py: "fó", pn: "fo2", ex: [example("寺 里 供 着 一 尊 佛", "sì lǐ gòng zhe yì zūn fó", "Trong chùa thờ một tượng Phật.")] },
  晃: { ex: [example("阳光 晃 得 我 睁 不 开 眼", "yáng guāng huǎng de wǒ zhēng bu kāi yǎn", "Nắng chói đến mức tôi không mở nổi mắt.")] },
  壳: { py: "ké", pn: "ke2", ex: [example("这 种 坚果 的 壳 很 硬", "zhè zhǒng jiān guǒ de ké hěn yìng", "Vỏ loại hạt này rất cứng.")] },
  剥: { py: "bāo", pn: "bao1", ex: [
    example("她 在 厨房 剥 蒜", "tā zài chú fáng bāo suàn", "Cô ấy đang bóc tỏi trong bếp."),
    example("他 给 孩子 剥 了 一个 橘子", "tā gěi hái zi bāo le yí ge jú zi", "Anh ấy bóc một quả quýt cho con."),
  ] },
};

const readings = [
  [/只(?=知道|睡|写|住|需要|剩下|需填|追求|隔着|得跟|关心|迈|抄|种有机|凭|盯|告诉|受到|可能|掉了)/gu, "zhǐ"],
  [/(?<=土)地(?=目的|上要教)/gu, "dì"],
  [/(?<=只)得(?=跟随)/gu, "dé"],
  [/教(?=我|你|世界语|书|课)/gu, "jiāo"],
  [/教(?=教我)/gu, "jiāo"],
  [/(?<=[放休]一天)假|(?<=休)假/gu, "jià"],
  [/(?<=考试时间)为/gu, "wéi"],
  [/干(?=了一天|也行|得正|这项|这一行)|(?<=工作没)干/gu, "gàn"],
  [/粘(?=了口香糖|到他)/gu, "zhān"],
  [/夹(?=黄油|到手指)/gu, "jiā"],
  [/(?<=认真)相(?=信)/gu, "xiāng"],
  [/供(?=孩子们玩乐)/gu, "gōng"],
];

export function correctReading(e) {
  if (e.zh === "我今天做了四个考试.") {
    Object.assign(e, example("我 今天 参加 了 四 场 考试", "wǒ jīn tiān cān jiā le sì chǎng kǎo shì", "Hôm nay tôi đã dự bốn kỳ thi."));
  } else if (e.zh === "我现在非常集中的学习。") {
    Object.assign(e, example("我 现在 能 集中 注意力 了", "wǒ xiàn zài néng jí zhōng zhù yì lì le", "Bây giờ tôi có thể tập trung được rồi."));
  }
  const syllables = e.py.split(" ");
  if (syllables.length !== e.zh.length) return;
  for (const [pattern, py] of readings) {
    for (const match of e.zh.matchAll(pattern)) syllables[match.index] = py;
  }
  e.py = syllables.join(" ");
}

export function applyReadings(words) {
  for (const w of words) {
    if (Object.hasOwn(senses, w.hz)) Object.assign(w, senses[w.hz]);
    for (const e of w.ex ?? []) correctReading(e);
  }
}
