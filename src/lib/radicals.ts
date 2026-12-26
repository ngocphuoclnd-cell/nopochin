// 60 Bộ thủ chữ Hán cốt lõi nhất cho người Việt (chiếm >90% chữ Hán trong lộ trình HSK 1–9).
import type { CharInfo } from "@/lib/types";

export type RadicalGroup =
  | "Con người & Cơ thể"
  | "Hành động & Tay chân"
  | "Thiên nhiên & Nguyên tố"
  | "Cây cối & Động vật"
  | "Nhà cửa & Đồ vật"
  | "Văn hóa & Trừu tượng";

export interface RadicalItem {
  id: string;
  glyph: string;       // dạng gốc
  variant?: string;    // biến thể khi ghép chữ
  strokes: number;     // số nét cơ bản của bộ thủ
  match: string[];     // các ký hiệu bộ thủ trong chars.json
  hv: string;          // âm Hán Việt
  viName: string;      // tên quen thuộc tiếng Việt
  meaning: string;     // nghĩa gốc
  tip: string;         // mẹo nhớ nhanh
  examples: string[];  // chữ tiêu biểu
  group: RadicalGroup;
}

export const RADICAL_GROUPS: RadicalGroup[] = [
  "Con người & Cơ thể",
  "Hành động & Tay chân",
  "Thiên nhiên & Nguyên tố",
  "Cây cối & Động vật",
  "Nhà cửa & Đồ vật",
  "Văn hóa & Trừu tượng",
];

export const RADICALS: RadicalItem[] = [
  // 1. Con người & Cơ thể
  { id: "nhan", glyph: "人", variant: "亻", strokes: 2, match: ["亻", "人"], hv: "nhân", viName: "Nhân / Nhân đứng", meaning: "con người", tip: "Dáng người đứng nghiêng bên trái chữ (亻): 你 (bạn), 他 (anh ấy), 休 (nghỉ ngơi = người tựa gốc cây).", examples: ["你", "他", "们", "休", "住"], group: "Con người & Cơ thể" },
  { id: "nu", glyph: "女", strokes: 3, match: ["女"], hv: "nữ", viName: "Bộ nữ", meaning: "phụ nữ, con gái", tip: "Hình người phụ nữ khoanh tay dịu dàng: 妈 (mẹ), 姐 (chị), 好 (tốt đẹp = mẹ và con).", examples: ["妈", "姐", "妹", "好", "姓"], group: "Con người & Cơ thể" },
  { id: "tu", glyph: "子", strokes: 3, match: ["子"], hv: "tử", viName: "Bộ tử", meaning: "đứa trẻ, con cái", tip: "Em bé quấn tã giơ hai tay: 孩 (trẻ em), 学 (học), 字 (chữ = đứa trẻ dưới mái nhà).", examples: ["字", "学", "孩", "孙", "季"], group: "Con người & Cơ thể" },
  { id: "nhi", glyph: "儿", strokes: 2, match: ["儿"], hv: "nhi", viName: "Bộ nhi", meaning: "đôi chân người, trẻ nhỏ", tip: "Hai nét chân bước đi bên dưới chữ: 先 (trước), 兄 (anh trai), 元 (đầu tiên).", examples: ["先", "兄", "元", "亮", "光"], group: "Con người & Cơ thể" },
  { id: "khau", glyph: "口", strokes: 3, match: ["口"], hv: "khẩu", viName: "Bộ khẩu", meaning: "cái miệng, lời nói, ăn uống", tip: "Hình cái miệng mở vuông vắn — xuất hiện trong mọi chữ chỉ ăn uống, gọi hỏi, trợ từ: 吃, 喝, 叫, 吗.", examples: ["吃", "喝", "叫", "听", "吗"], group: "Con người & Cơ thể" },
  { id: "tam", glyph: "心", variant: "忄", strokes: 4, match: ["忄", "心"], hv: "tâm", viName: "Tâm / Tâm đứng", meaning: "trái tim, tâm tư, cảm xúc", tip: "Đứng bên trái gọi là tâm đứng (忄), nằm dưới là tâm (心): 想 (nhớ/nghĩ), 忙 (bận = tâm vong), 快 (vui/nhanh).", examples: ["想", "忙", "快", "怕", "忘"], group: "Con người & Cơ thể" },
  { id: "muc", glyph: "目", strokes: 5, match: ["目"], hv: "mục", viName: "Bộ mục", meaning: "con mắt, cái nhìn", tip: "Hình con mắt dựng đứng có hai tròng bên trong: 看 (nhìn = che tay trên mắt), 睡 (ngủ = mí mắt sụp xuống), 眼睛 (đôi mắt).", examples: ["看", "眼", "睛", "睡", "省"], group: "Con người & Cơ thể" },
  { id: "nhuc", glyph: "肉", variant: "月/⺼", strokes: 6, match: ["⺼", "肉"], hv: "nhục", viName: "Nhục (trăng thịt)", meaning: "cơ thể, bộ phận thân thể", tip: "Khi ghép chữ viết giống chữ 月 (nguyệt): 脸 (mặt), 腿 (chân), 脚 (bàn chân), 胖 (béo), 脑 (não).", examples: ["脸", "腿", "脚", "胖", "脑"], group: "Con người & Cơ thể" },
  { id: "nhi-tai", glyph: "耳", strokes: 6, match: ["耳"], hv: "nhĩ", viName: "Bộ nhĩ", meaning: "cái tai, lắng nghe", tip: "Hình vành tai có dái tai: 聪 (thông minh = biết dùng tai nghe), 取 (lấy), 联 (liên kết).", examples: ["耳", "聪", "取", "职", "联"], group: "Con người & Cơ thể" },
  { id: "hiet", glyph: "页", strokes: 6, match: ["页"], hv: "hiệt", viName: "Bộ hiệt", meaning: "cái đầu, khuôn mặt, trang giấy", tip: "Hình cái đầu người trên cổ — chỉ đầu mặt hoặc trang sách: 题 (đề), 颜 (nhan sắc), 顶 (đỉnh đầu).", examples: ["题", "顶", "顺", "预", "领"], group: "Con người & Cơ thể" },
  { id: "nach", glyph: "疒", strokes: 5, match: ["疒"], hv: "nạch", viName: "Bộ nạch (bệnh)", meaning: "ốm đau, bệnh tật", tip: "Hình chiếc giường bệnh có người nằm đổ mồ hôi: 病 (bệnh), 疼 (đau), 痛 (đau nhức), 瘦 (gầy).", examples: ["病", "疼", "痛", "瘦", "疯"], group: "Con người & Cơ thể" },
  { id: "thi", glyph: "尸", strokes: 3, match: ["尸"], hv: "thi", viName: "Bộ thi", meaning: "thân người nằm/ngồi, ngôi nhà", tip: "Dáng người ngồi hoặc mái tầng: 居 (cư trú), 层 (tầng), 屋 (căn phòng), 局 (cục/sở).", examples: ["居", "层", "屋", "局", "尺"], group: "Con người & Cơ thể" },

  // 2. Hành động & Tay chân
  { id: "thu", glyph: "手", variant: "扌", strokes: 4, match: ["扌", "手"], hv: "thủ", viName: "Thủ / Tài gãy", meaning: "bàn tay, động tác tay", tip: "Bộ thủ xuất hiện nhiều số 1 trong HSK! Bên trái viết là tài gãy (扌): 打 (đánh), 找 (tìm), 把 (cầm), 拿 (lấy).", examples: ["打", "找", "把", "拿", "接"], group: "Hành động & Tay chân" },
  { id: "xuoc", glyph: "辶", strokes: 3, match: ["辶"], hv: "sước", viName: "Quai xước", meaning: "bước đi, con đường, di chuyển", tip: "Nét lượn như con đường chạy dưới chân chữ: 送 (tiễn), 近 (gần), 远 (xa), 进 (tiến vào), 选 (chọn).", examples: ["这", "那", "远", "近", "进"], group: "Hành động & Tay chân" },
  { id: "tuc", glyph: "足", strokes: 7, match: ["足"], hv: "túc", viName: "Bộ túc", meaning: "bàn chân, chạy nhảy", tip: "Mọi hoạt động của đôi chân: 跑 (chạy), 跳 (nhảy), 路 (con đường), 跟 (đi theo/gót chân), 踢 (đá bóng).", examples: ["跑", "路", "跳", "跟", "踢"], group: "Hành động & Tay chân" },
  { id: "xich", glyph: "彳", strokes: 3, match: ["彳"], hv: "xích", viName: "Nhân kép", meaning: "bước chân trái, đi lại trên phố", tip: "Hai nét phẩy như dấu chân bước trên đường: 行 (đi), 往 (hướng tới), 待 (đợi), 律 (luật lệ), 很 (rất).", examples: ["很", "行", "往", "得", "待"], group: "Hành động & Tay chân" },
  { id: "tau", glyph: "走", strokes: 7, match: ["走"], hv: "tẩu", viName: "Bộ tẩu", meaning: "đi, chạy nhanh", tip: "Người vung tay sải bước trên mặt đất (土): 起 (đứng dậy), 超 (vượt qua), 越 (vượt/càng).", examples: ["走", "起", "超", "越", "趣"], group: "Hành động & Tay chân" },
  { id: "luc", glyph: "力", strokes: 2, match: ["力"], hv: "lực", viName: "Bộ lực", meaning: "sức mạnh, gân cốt", tip: "Hình bắp tay gồng lên hoặc lưỡi cày: 动 (chuyển động), 办 (làm), 努 (nỗ lực), 加 (thêm sức + lời).", examples: ["动", "办", "加", "努", "助"], group: "Hành động & Tay chân" },
  { id: "phac", glyph: "攵", strokes: 4, match: ["攵"], hv: "phộc", viName: "Bộ phộc (văn đánh)", meaning: "cầm gậy gõ nhẹ, thúc đẩy", tip: "Tay cầm que chỉ dạy/làm việc: 教 (dạy học), 放 (thả/đặt), 改 (sửa đổi), 故 (cố/cũ), 收 (thu nhận).", examples: ["教", "放", "改", "收", "故"], group: "Hành động & Tay chân" },
  { id: "huu", glyph: "又", strokes: 2, match: ["又"], hv: "hựu", viName: "Bộ hựu", meaning: "bàn tay phải, lặp lại", tip: "Hình bàn tay nắm lấy: 友 (bạn bè = hai bàn tay nắm nhau), 取 (lấy = tay cầm tai), 受 (nhận).", examples: ["又", "友", "双", "受", "发"], group: "Hành động & Tay chân" },
  { id: "khiet", glyph: "欠", strokes: 4, match: ["欠"], hv: "khiếm", viName: "Bộ khiếm", meaning: "há miệng thở, thiếu nợ, cảm thán", tip: "Người há miệng hít thở hoặc ca hát: 欢 (hoan hỉ), 歌 (ca hát), 次 (lần), 吹 (thổi).", examples: ["欢", "歌", "次", "软", "饮"], group: "Hành động & Tay chân" },
  { id: "lap", glyph: "立", strokes: 5, match: ["立"], hv: "lập", viName: "Bộ lập", meaning: "đứng thẳng, thiết lập", tip: "Người dạng hai chân đứng vững trên mặt đất: 站 (đứng/nhà ga), 章 (chương), 端 (ngay ngắn).", examples: ["立", "站", "章", "童", "竞"], group: "Hành động & Tay chân" },

  // 3. Thiên nhiên & Nguyên tố
  { id: "thuy", glyph: "水", variant: "氵", strokes: 4, match: ["氵", "水"], hv: "thủy", viName: "Thủy / Chấm thủy", meaning: "nước, sông biển, chất lỏng", tip: "Ba chấm nước (氵) bên trái cực kỳ phổ biến: 洗 (rửa), 河 (sông), 海 (biển), 汤 (canh), 渴 (khát = thiếu nước).", examples: ["水", "洗", "海", "河", "汤"], group: "Thiên nhiên & Nguyên tố" },
  { id: "hoa", glyph: "火", variant: "灬", strokes: 4, match: ["火", "灬"], hv: "hỏa", viName: "Hỏa / Hỏa bốn chấm", meaning: "ngọn lửa, sức nóng, nấu nướng", tip: "Ở dưới chữ biến thành 4 chấm lửa (灬): 热 (nóng), 烧 (đốt/nướng), 烤 (nướng), 点 (đốt đèn/điểm).", examples: ["火", "热", "点", "烧", "灯"], group: "Thiên nhiên & Nguyên tố" },
  { id: "tho", glyph: "土", strokes: 3, match: ["土"], hv: "thổ", viName: "Bộ thổ", meaning: "đất đai, nơi chốn, nền móng", tip: "Mầm cây mọc lên từ mặt đất: 地 (đất), 坐 (ngồi = hai người trên đất), 场 (sân bãi), 城 (thành phố).", examples: ["地", "在", "坐", "场", "城"], group: "Thiên nhiên & Nguyên tố" },
  { id: "kim", glyph: "金", variant: "钅", strokes: 8, match: ["钅", "金"], hv: "kim", viName: "Bộ kim", meaning: "kim loại, tiền bạc, sắc bén", tip: "Giản thể ở bên trái thành 钅: 钱 (tiền), 银 (bạc/ngân hàng), 铁 (sắt/tàu điện), 钟 (đồng hồ), 错 (sai).", examples: ["钱", "银", "铁", "钟", "错"], group: "Thiên nhiên & Nguyên tố" },
  { id: "nhat", glyph: "日", strokes: 4, match: ["日"], hv: "nhật", viName: "Bộ nhật", meaning: "mặt trời, ngày, thời gian, ánh sáng", tip: "Hình mặt trời tỏa sáng: 明 (sáng = nhật + nguyệt), 时 (thời gian), 早 (buổi sáng = mặt trời lên trên ngọn cỏ), 晴 (trời nắng).", examples: ["日", "明", "时", "早", "晚"], group: "Thiên nhiên & Nguyên tố" },
  { id: "nguyet", glyph: "月", strokes: 4, match: ["月"], hv: "nguyệt", viName: "Bộ nguyệt", meaning: "mặt trăng, tháng, kỳ hạn", tip: "Hình trăng lưỡi liềm: 期 (kỳ hạn), 朝 (buổi sớm), 望 (ngắm trăng rằm/hy vọng). Lưu ý phân biệt với bộ Nhục (⺼) chỉ cơ thể.", examples: ["月", "期", "望", "朝", "朗"], group: "Thiên nhiên & Nguyên tố" },
  { id: "son", glyph: "山", strokes: 3, match: ["山"], hv: "sơn", viName: "Bộ sơn", meaning: "núi non, hòn đảo", tip: "Hình 3 đỉnh núi nhấp nhô: 岛 (hòn đảo = chim đậu trên núi giữa biển), 岁 (tuổi), 岸 (bờ).", examples: ["山", "岁", "岛", "岸", "峰"], group: "Thiên nhiên & Nguyên tố" },
  { id: "thach", glyph: "石", strokes: 5, match: ["石"], hv: "thạch", viName: "Bộ thạch", meaning: "đá, cứng rắn, khoáng chất", tip: "Tảng đá dưới vách núi: 破 (vỡ), 硬 (cứng), 碗 (bát sứ), 研 (nghiên cứu = mài đá).", examples: ["石", "破", "碗", "硬", "研"], group: "Thiên nhiên & Nguyên tố" },
  { id: "bang", glyph: "冫", strokes: 2, match: ["冫"], hv: "băng", viName: "Hai chấm băng", meaning: "băng giá, lạnh lẽo", tip: "Ít hơn chấm thủy 1 giọt vì nước đã đông thành băng: 冷 (lạnh), 凉 (mát), 冰 (băng), 准 (chuẩn).", examples: ["冷", "凉", "冰", "准", "决"], group: "Thiên nhiên & Nguyên tố" },
  { id: "vu", glyph: "雨", strokes: 8, match: ["雨"], hv: "vũ", viName: "Bộ vũ", meaning: "mưa, hiện tượng thời tiết", tip: "Bốn hạt mưa rơi từ tầng mây xuống: 雪 (tuyết), 零 (số 0/mưa lẻ), 雾 (sương mù), 雷 (sấm).", examples: ["雨", "雪", "零", "雷", "需"], group: "Thiên nhiên & Nguyên tố" },
  { id: "phu-ap", glyph: "阝", strokes: 2, match: ["阝"], hv: "phụ / ấp", viName: "Bộ phụ (trái) / ấp (phải)", meaning: "trái = gò đồi, bậc thang; phải = thành ấp, vùng đất", tip: "Mẹo vàng: 阝 đứng TRÁI là gò đất/tầng bậc (院 sân, 阳 mặt trời trên đồi, 际 ranh giới); 阝 đứng PHẢI là đô ấp (都 đô thị, 部 bộ phận, 郊 ngoại ô).", examples: ["院", "阳", "阴", "都", "部"], group: "Thiên nhiên & Nguyên tố" },
  { id: "dien", glyph: "田", strokes: 5, match: ["田"], hv: "điền", viName: "Bộ điền", meaning: "ruộng đất, khu vực chia ô", tip: "Thửa ruộng chia bờ vuông vức: 男 (đàn ông = người bỏ sức 力 ngoài đồng 田), 留 (lưu lại), 画 (bức tranh).", examples: ["田", "男", "留", "画", "界"], group: "Thiên nhiên & Nguyên tố" },

  // 4. Cây cối & Động vật
  { id: "moc", glyph: "木", strokes: 4, match: ["木"], hv: "mộc", viName: "Bộ mộc", meaning: "cây cối, gỗ, đồ gỗ", tip: "Cành lá vươn trên, rễ bám dưới: 树 (cây), 林 (rừng = 2 cây), 森 (rừng rậm = 3 cây), 桌 (cái bàn gỗ).", examples: ["木", "树", "林", "桌", "椅"], group: "Cây cối & Động vật" },
  { id: "thao", glyph: "艸", variant: "艹", strokes: 3, match: ["艹"], hv: "thảo", viName: "Thảo đầu", meaning: "cỏ cây, hoa lá, rau trà", tip: "Hai mầm cỏ mọc trên đầu chữ: 花 (hoa), 草 (cỏ), 茶 (trà), 菜 (rau/món ăn), 药 (thuốc thảo dược).", examples: ["花", "草", "茶", "菜", "药"], group: "Cây cối & Động vật" },
  { id: "truc", glyph: "竹", variant: "⺮", strokes: 6, match: ["⺮", "竹"], hv: "trúc", viName: "Bộ trúc", meaning: "tre trúc, thẻ tre viết chữ, đồ đan", tip: "Ngày xưa người Hoa viết sách trên thẻ tre và đan vật dụng bằng tre: 笔 (bút lông cán tre), 笑 (cười), 答 (trả lời), 篮 (cái giỏ).", examples: ["笔", "笑", "答", "第", "箱"], group: "Cây cối & Động vật" },
  { id: "hoa-lua", glyph: "禾", strokes: 5, match: ["禾"], hv: "hòa", viName: "Bộ hòa (lúa)", meaning: "cây lúa, mùa màng", tip: "Bông lúa trĩu hạt cúi đầu ở nét phẩy trên cùng: 秋 (mùa thu = lúa chín vàng như lửa), 种 (trồng/hạt giống), 香 (thơm mùi lúa mới).", examples: ["秋", "种", "香", "租", "称"], group: "Cây cối & Động vật" },
  { id: "me", glyph: "米", strokes: 6, match: ["米"], hv: "mễ", viName: "Bộ mễ", meaning: "hạt gạo, lương thực nhỏ mịn", tip: "Bốn hạt gạo quanh bông lúa (cũng là hình ô 米字格 tập viết!): 饭, 粉 (bột/bún phở), 糖 (đường kẹo), 精 (tinh hoa).", examples: ["米", "粉", "糖", "精", "糕"], group: "Cây cối & Động vật" },
  { id: "khuyen", glyph: "犬", variant: "犭", strokes: 4, match: ["犭", "犬"], hv: "khuyển", viName: "Bộ khuyển (chó)", meaning: "chó, thú bốn chân", tip: "Bên trái viết cong như lưng thú (犭): 狗 (chó), 猫 (mèo), 猪 (lợn), 猴 (khỉ), 猜 (đoán).", examples: ["狗", "猫", "猪", "猜", "独"], group: "Cây cối & Động vật" },
  { id: "ma", glyph: "马", strokes: 3, match: ["马"], hv: "mã", viName: "Bộ mã", meaning: "con ngựa, cưỡi chạy nhanh", tip: "Dáng ngựa phi bờm tung bay: 骑 (cưỡi), 驾 (lái xe), 验 (kiểm nghiệm), 骂 (mắng = hai cái miệng trên lưng ngựa).", examples: ["马", "骑", "驾", "验", "骄"], group: "Cây cối & Động vật" },
  { id: "trung", glyph: "虫", strokes: 6, match: ["虫"], hv: "trùng", viName: "Bộ trùng", meaning: "côn trùng, loài bò sát/nhuyễn thể", tip: "Xuất hiện trong tên sâu bọ, ong bướm, tôm cua: 蜂 (ong), 虾 (tôm), 蛇 (rắn), 蛋 (trứng).", examples: ["蛋", "虾", "蜂", "蛇", "蝶"], group: "Cây cối & Động vật" },
  { id: "dieu", glyph: "鸟", strokes: 5, match: ["鸟"], hv: "điểu", viName: "Bộ điểu", meaning: "chim chóc, gia cầm", tip: "Hình chú chim có chấm mắt và đuôi: 鸡 (gà), 鸭 (vịt), 鹅 (ngỗng), 鸽 (bồ câu).", examples: ["鸟", "鸡", "鸭", "鹅", "鸣"], group: "Cây cối & Động vật" },

  // 5. Nhà cửa & Đồ vật
  { id: "mien", glyph: "宀", strokes: 3, match: ["宀"], hv: "miên", viName: "Mái nhà (miên)", meaning: "mái nhà, không gian trong nhà", tip: "Mái ngói che chở bên trên: 家 (nhà), 安 (bình an = người phụ nữ ở trong nhà), 室 (phòng), 宿 (ký túc).", examples: ["家", "安", "室", "完", "客"], group: "Nhà cửa & Đồ vật" },
  { id: "nghiem", glyph: "广", strokes: 3, match: ["广"], hv: "nghiễm", viName: "Bộ nghiễm", meaning: "mái hiên rộng, tòa nhà, cửa hiệu", tip: "Mái nhà mở một bên tường: 店 (cửa hàng), 床 (cái giường gỗ dưới mái nhà), 座 (chỗ ngồi), 度 (độ).", examples: ["店", "床", "座", "庭", "度"], group: "Nhà cửa & Đồ vật" },
  { id: "han", glyph: "厂", strokes: 2, match: ["厂"], hv: "hán", viName: "Bộ hán (sườn núi/xưởng)", meaning: "vách đá nhô ra, nhà xưởng", tip: "Không có chấm trên đầu (khác bộ Nghiễm 广): 原 (nguyên bản = suối chảy từ vách núi), 厨 (nhà bếp), 厚 (dày).", examples: ["厂", "原", "厨", "厚", "历"], group: "Nhà cửa & Đồ vật" },
  { id: "mon", glyph: "门", strokes: 3, match: ["门"], hv: "môn", viName: "Bộ môn", meaning: "cánh cửa hai cánh", tip: "Khung cửa mở ra vào: 问 (hỏi = mở miệng ở cửa), 间 (khoảng giữa = ánh nắng lọt qua khe cửa), 闻 (nghe thấy = ghé tai vào cửa).", examples: ["门", "问", "间", "闻", "闹"], group: "Nhà cửa & Đồ vật" },
  { id: "huyet", glyph: "穴", strokes: 5, match: ["穴"], hv: "huyệt", viName: "Bộ huyệt", meaning: "hang động, khoảng trống, cửa sổ", tip: "Mái vòm có hai vách hang: 窗 (cửa sổ), 空 (trống rỗng/bầu trời), 穿 (xuyên qua/mặc đồ).", examples: ["空", "穿", "窗", "突", "穷"], group: "Nhà cửa & Đồ vật" },
  { id: "ty", glyph: "糸", variant: "纟", strokes: 6, match: ["纟", "糸"], hv: "mịch", viName: "Bộ mịch (tơ)", meaning: "sợi tơ, dây nối, màu sắc, dệt may", tip: "Cuộn tơ xoắn bên trái chữ (纟): 红 (màu đỏ), 绿 (xanh lá), 纸 (giấy), 线 (sợi dây/tuyến), 经 (kinh qua).", examples: ["红", "纸", "线", "经", "给"], group: "Nhà cửa & Đồ vật" },
  { id: "y", glyph: "衣", variant: "衤", strokes: 6, match: ["衤", "衣"], hv: "y", viName: "Bộ y (áo)", meaning: "quần áo, trang phục", tip: "Chú ý có 2 chấm bên phải (衤, khác bộ Thị 礻 chỉ có 1 chấm!): 衫 (áo sơ mi), 裤 (quần), 裙 (váy), 被 (chăn/bị).", examples: ["衣", "裤", "衫", "被", "袋"], group: "Nhà cửa & Đồ vật" },
  { id: "can", glyph: "巾", strokes: 3, match: ["巾"], hv: "cân", viName: "Bộ cân (khăn)", meaning: "khăn vải, lều bạt", tip: "Tấm vải treo xuống: 帽 (cái mũ), 帮 (giúp đỡ), 带 (dây đai/mang theo), 师 (thầy giáo).", examples: ["师", "带", "帮", "帽", "幅"], group: "Nhà cửa & Đồ vật" },
  { id: "thuc", glyph: "食", variant: "饣", strokes: 9, match: ["饣", "食"], hv: "thực", viName: "Bộ thực", meaning: "thức ăn, bữa cơm, nuôi dưỡng", tip: "Bên trái giản thể thành 饣: 饭 (cơm), 馆 (quán ăn), 饿 (đói), 饱 (no), 饺 (sủi cảo), 饼 (bánh).", examples: ["饭", "饿", "饱", "馆", "饼"], group: "Nhà cửa & Đồ vật" },
  { id: "dau-ruou", glyph: "酉", strokes: 7, match: ["酉"], hv: "dậu", viName: "Bộ dậu (bình rượu)", meaning: "rượu, lên men, y dược", tip: "Hình vò ủ rượu có nắp (khác chữ 西 không có gạch ngang bên trong!): 酒 (rượu = nước + vò rượu), 醉 (say), 酸 (chua), 醒 (tỉnh).", examples: ["酒", "酸", "醉", "醒", "配"], group: "Nhà cửa & Đồ vật" },
  { id: "xa", glyph: "车", strokes: 4, match: ["车"], hv: "xa", viName: "Bộ xa", meaning: "xe cộ, bánh xe, vận tải", tip: "Hình trục và bánh xe nhìn từ trên xuống: 辆 (chiếc xe), 轻 (nhẹ), 较 (so sánh), 转 (xoay chuyển).", examples: ["车", "辆", "轻", "较", "转"], group: "Nhà cửa & Đồ vật" },
  { id: "dao", glyph: "刀", variant: "刂", strokes: 2, match: ["刂", "刀"], hv: "đao", viName: "Đao / Đao đứng", meaning: "con dao, cắt gọt, phân chia", tip: "Đứng bên phải chữ biến thành 2 nét thẳng sắc gọn (刂): 到 (đến), 别 (chia biệt), 刻 (khắc), 利 (sắc bén/có lợi).", examples: ["刀", "分", "到", "别", "刻"], group: "Nhà cửa & Đồ vật" },
  { id: "minh", glyph: "皿", strokes: 5, match: ["皿"], hv: "mãnh", viName: "Bộ mãnh", meaning: "bát đĩa, chậu đựng", tip: "Đế bát đĩa nằm dưới đáy chữ: 盒 (cái hộp), 盘 (cái đĩa), 盆 (cái chậu), 盐 (muối đựng trong đĩa).", examples: ["盒", "盘", "盐", "益", "盖"], group: "Nhà cửa & Đồ vật" },

  // 6. Văn hóa & Trừu tượng
  { id: "ngon", glyph: "言", variant: "讠", strokes: 7, match: ["讠", "言"], hv: "ngôn", viName: "Bộ ngôn", meaning: "lời nói, ngôn ngữ, giao tiếp", tip: "Giản thể bên trái thành 讠 — gặp chữ nào có 讠 là liên quan tới nói/viết: 说 (nói), 话 (lời), 语 (ngôn ngữ), 请 (mời), 谢 (cảm ơn), 读 (đọc).", examples: ["说", "话", "语", "请", "谢"], group: "Văn hóa & Trừu tượng" },
  { id: "boi", glyph: "贝", strokes: 4, match: ["贝"], hv: "bối", viName: "Bộ bối (vỏ sò)", meaning: "tiền tệ, tài sản, buôn bán", tip: "Người xưa dùng vỏ sò làm tiền — mọi chữ kinh tế/mua bán đều có 贝: 买 (mua), 卖 (bán), 贵 (đắt), 货 (hàng hóa), 费 (chi phí).", examples: ["买", "卖", "贵", "货", "费"], group: "Văn hóa & Trừu tượng" },
  { id: "thi-le", glyph: "示", variant: "礻", strokes: 5, match: ["礻", "示"], hv: "thị", viName: "Bộ thị (lễ phúc)", meaning: "thần linh, nghi lễ, may mắn", tip: "Chỉ có 1 chấm bên phải (礻, đừng nhầm với bộ Y áo 衤 có 2 chấm!): 祝 (chúc mừng), 福 (hạnh phúc), 礼 (lễ phép), 视 (nhìn xem).", examples: ["祝", "福", "礼", "神", "社"], group: "Văn hóa & Trừu tượng" },
  { id: "vi", glyph: "囗", strokes: 3, match: ["囗"], hv: "vi", viName: "Bộ vi (vây quanh)", meaning: "bao vây, biên giới khép kín", tip: "Khung lớn bao trọn chữ bên trong (to hơn chữ 口 cái miệng!): 国 (đất nước = ngọc quý trong bờ cõi), 园 (khu vườn), 图 (bản đồ), 回 (quay về).", examples: ["国", "回", "园", "图", "困"], group: "Văn hóa & Trừu tượng" },
];

/** Lọc tất cả chữ Hán trong chars.json thuộc một bộ thủ */
export function charsForRadical(rad: RadicalItem, chars: Record<string, CharInfo>): { ch: string; info: CharInfo }[] {
  const set = new Set(rad.match);
  const out: { ch: string; info: CharInfo }[] = [];
  for (const [ch, info] of Object.entries(chars)) {
    if (info.rad && set.has(info.rad)) out.push({ ch, info });
  }
  // Ưu tiên chữ tiêu biểu lên đầu
  const exIdx = new Map(rad.examples.map((c, i) => [c, i]));
  out.sort((a, b) => (exIdx.get(a.ch) ?? 999) - (exIdx.get(b.ch) ?? 999) || a.ch.localeCompare(b.ch));
  return out;
}

/** Tra thông tin bộ thủ tiếng Việt từ ký hiệu bộ thủ trong chars.json */
export function findRadicalVi(rad?: string): RadicalItem | undefined {
  if (!rad) return undefined;
  return RADICALS.find((r) => r.glyph === rad || r.variant === rad || r.match.includes(rad));
}

export interface RadicalQuestion {
  mode: "meaning" | "char";
  prompt: string;
  subPrompt?: string;
  options: { id: string; label: string }[];
  answerId: string;
  radical: RadicalItem;
}

/** Sinh câu hỏi trắc nghiệm bộ thủ (có thể truyền hàm ngẫu nhiên để kiểm thử đơn vị) */
export function buildRadicalQuestion(r: () => number = Math.random): RadicalQuestion {
  const target = RADICALS[Math.floor(r() * RADICALS.length)];
  const mode: "meaning" | "char" = r() < 0.5 ? "meaning" : "char";
  const distractors: RadicalItem[] = [];
  const pool = [...RADICALS].filter((x) => x.id !== target.id);
  while (distractors.length < 3 && pool.length) {
    const idx = Math.floor(r() * pool.length);
    distractors.push(pool.splice(idx, 1)[0]);
  }
  const choices = [target, ...distractors];
  for (let i = choices.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [choices[i], choices[j]] = [choices[j], choices[i]];
  }

  if (mode === "meaning") {
    return {
      mode,
      prompt: target.variant ? `${target.glyph} (${target.variant})` : target.glyph,
      subPrompt: "Chọn nghĩa gốc tương ứng với bộ thủ trên",
      options: choices.map((c) => ({ id: c.id, label: c.meaning })),
      answerId: target.id,
      radical: target,
    };
  }

  const sampleChar = target.examples[Math.floor(r() * target.examples.length)] ?? target.examples[0];
  return {
    mode,
    prompt: sampleChar,
    subPrompt: "Chữ này mang bộ thủ nào và liên quan tới ý nghĩa gì?",
    options: choices.map((c) => ({
      id: c.id,
      label: `${c.variant ?? c.glyph} (${c.viName}) — ${c.meaning}`,
    })),
    answerId: target.id,
    radical: target,
  };
}
