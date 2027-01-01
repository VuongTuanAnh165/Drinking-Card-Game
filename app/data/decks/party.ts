import type { Card } from '~~/shared/types/game'

export const PARTY_CARDS: Card[] = [
  // =========================================================================
  // TRUTH (26 lá: party-001 -> party-026) | Lv1: 7, Lv2: 12, Lv3: 7
  // =========================================================================
  {
    id: 'party-001',
    type: 'truth',
    vibe: 'party',
    intensity: 1,
    title: 'Cứu Ai Bỏ Ai',
    content:
      'Nếu rớt xuống sông chỉ kịp kéo 1 người lên bờ giữa {nextPlayer} và {randomPlayer}, {player} cứu ai và bỏ lại ai? Chỉ mặt ngay hoặc uống phạt!',
    penaltyWeight: 1,
    minPlayers: 3,
  },
  {
    id: 'party-002',
    type: 'truth',
    vibe: 'party',
    intensity: 1,
    title: 'Lịch sử tìm kiếm',
    content:
      '{player} vừa tìm kiếm từ khóa ngớ ngẩn hoặc khó hiểu nhất nào trên Google trong tuần này? Kể ngay cho cả bàn nghe!',
    penaltyWeight: 1,
    requiresVote: true,
  },
  {
    id: 'party-003',
    type: 'truth',
    vibe: 'party',
    intensity: 1,
    title: 'Kẻ chuyên bùng kèo',
    content:
      'Trong bàn này, {player} thấy ai hay lấy lý do "bận đột xuất" để trốn kèo nhiều nhất? Chỉ mặt điểm tên ngay!',
    penaltyWeight: 1,
    minPlayers: 3,
  },
  {
    id: 'party-004',
    type: 'truth',
    vibe: 'party',
    intensity: 1,
    title: 'Ảnh dìm trong máy',
    content:
      '{player} đang giữ bao nhiêu tấm ảnh dìm hàng của {randomPlayer} trong album điện thoại? Khai số thật kẻo bị cả bàn soi!',
    penaltyWeight: 1,
    requiresVote: true,
  },
  {
    id: 'party-005',
    type: 'truth',
    vibe: 'party',
    intensity: 1,
    title: 'Gõ Chữ Cái Lộ Người Quen',
    content:
      '{player} mở ô tìm kiếm tin nhắn, gõ chữ cái đầu tên của {randomPlayer}: người đầu tiên hiện ra là ai và tin nhắn cuối nói gì? Khai thật hoặc uống!',
    penaltyWeight: 1,
  },
  {
    id: 'party-006',
    type: 'truth',
    vibe: 'party',
    intensity: 1,
    title: 'Than Nghèo Nhưng Sống Sang',
    content:
      'Trong bàn này, {player} nghi ai hay than hết tiền trốn kèo bạn bè nhưng khuya vẫn âm thầm chốt đơn trà sữa, đồ hiệu đều tay nhất? Chỉ thẳng tên!',
    penaltyWeight: 1,
    minPlayers: 3,
  },
  {
    id: 'party-007',
    type: 'truth',
    vibe: 'party',
    intensity: 1,
    title: 'Sao Kê Chuyển Khoản Cuối',
    content:
      '{player} mở app ngân hàng hoặc ví điện tử, đọc to số tiền và nội dung giao dịch chuyển đi gần nhất! Ngại công khai thì tự giác chịu phạt.',
    penaltyWeight: 1,
  },
  {
    id: 'party-008',
    type: 'truth',
    vibe: 'party',
    intensity: 2,
    title: 'Nói xấu sau lưng',
    content:
      '{player} đã từng vào nhóm chat riêng không có {randomPlayer} để bàn tán về một pha xử lý cồng kềnh của bạn ấy chưa?',
    penaltyWeight: 2,
    requiresVote: true,
  },
  {
    id: 'party-009',
    type: 'truth',
    vibe: 'party',
    intensity: 2,
    title: 'Lúc say hay làm gì?',
    content:
      'Khi đã ngà ngà, {player} thường biến thành phiên bản nào: triết gia, ca sĩ bất đắc dĩ hay người thích nhắn tin cho người cũ?',
    penaltyWeight: 2,
    requiresVote: true,
  },
  {
    id: 'party-010',
    type: 'truth',
    vibe: 'party',
    intensity: 2,
    title: 'Kẹt Thang Máy Định Mệnh',
    content:
      'Nếu bị nhốt chung thang máy mất điện 2 tiếng với người yêu cũ gần nhất hoặc sếp khó tính nhất, {player} chọn ai và câu đầu tiên mở lời là gì?',
    penaltyWeight: 2,
  },
  {
    id: 'party-011',
    type: 'truth',
    vibe: 'party',
    intensity: 2,
    title: 'Vay tiền quên trả',
    content:
      '{player} có đang giữ món đồ mượn hoặc khoản nợ lặt vặt nào của ai trong bàn quá 3 tháng chưa trả không? Tự giác khai báo!',
    penaltyWeight: 2,
  },
  {
    id: 'party-012',
    type: 'truth',
    vibe: 'party',
    intensity: 2,
    title: 'Đánh giá độ lầy',
    content:
      'Nếu phải đi du lịch xa 5 ngày chỉ với 1 người trong bàn, {player} sẽ né {nextPlayer} hay chọn {nextPlayer}? Giải thích trong 10 giây!',
    penaltyWeight: 2,
    timerSeconds: 10,
    minPlayers: 3,
  },
  {
    id: 'party-013',
    type: 'truth',
    vibe: 'party',
    intensity: 2,
    title: 'Crush hụt khó quên',
    content:
      '{player} từng tự tin tưởng người ta thích mình lắm, cuối cùng phát hiện chỉ là "bạn thân khác giới" chưa? Kể chi tiết pha quê đó!',
    penaltyWeight: 2,
    requiresVote: true,
  },
  {
    id: 'party-014',
    type: 'truth',
    vibe: 'party',
    intensity: 2,
    title: 'Từ Khóa Nhạy Cảm Trong Chat',
    content:
      '{player} gõ chữ "nhớ" hoặc "xin lỗi" vào thanh tìm kiếm tin nhắn: đọc nguyên văn câu gần nhất hiện ra và nói rõ gửi cho ai, hoặc chịu phạt!',
    penaltyWeight: 2,
  },
  {
    id: 'party-015',
    type: 'truth',
    vibe: 'party',
    intensity: 2,
    title: 'Bí mật ví tiền',
    content:
      'Số dư thấp nhất từng khiến {player} đứng hình trước quầy tính tiền hoặc lúc quẹt thẻ là bao nhiêu? Kể bối cảnh lúc đó!',
    penaltyWeight: 2,
  },
  {
    id: 'party-016',
    type: 'truth',
    vibe: 'party',
    intensity: 2,
    title: 'Lần cúp học cúp làm',
    content:
      '{player} từng bịa lý do bá đạo nhất nào để xin nghỉ học hoặc nghỉ làm chỉ để đi chơi hoặc ngủ nướng?',
    penaltyWeight: 2,
    requiresVote: true,
  },
  {
    id: 'party-017',
    type: 'truth',
    vibe: 'party',
    intensity: 2,
    title: 'Ấn tượng đầu tiên',
    content:
      'Lần đầu gặp {oppositeGender}, {player} nghĩ người này là kiểu người thế nào so với bây giờ? Nói thật lòng xem có quay xe không!',
    penaltyWeight: 2,
  },
  {
    id: 'party-018',
    type: 'truth',
    vibe: 'party',
    intensity: 2,
    title: 'Chuyên gia tư vấn mõm',
    content:
      '{player} đã từng nhiệt tình khuyên bạn bè bỏ người yêu trong khi bản thân lại lén quay lại với bồ cũ chưa?',
    penaltyWeight: 2,
    requiresVote: true,
  },
  {
    id: 'party-019',
    type: 'truth',
    vibe: 'party',
    intensity: 2,
    title: 'Tin nhắn gửi nhầm',
    content:
      'Tai nạn gửi nhầm tin nhắn hoặc chụp màn hình gửi lại cho chính nhân vật chính đáng nhớ nhất của {player} là gì?',
    penaltyWeight: 2,
  },
  {
    id: 'party-020',
    type: 'truth',
    vibe: 'party',
    intensity: 3,
    title: 'Sự thật mất lòng',
    content:
      'Nếu được thẳng thắn góp ý 1 tật xấu khó đỡ nhất của {randomPlayer} khi đi chung hội, {player} sẽ nói điều gì?',
    penaltyWeight: 3,
    requiresVote: true,
  },
  {
    id: 'party-021',
    type: 'truth',
    vibe: 'party',
    intensity: 3,
    title: 'Kèo bóc phốt tại trận',
    content:
      '{player} từng làm chuyện gì hơi "tội lỗi" với nhóm bạn mà tới tận hôm nay chưa ai biết? Khai thật hoặc chịu phạt nặng!',
    penaltyWeight: 3,
    requiresVote: true,
  },
  {
    id: 'party-022',
    type: 'truth',
    vibe: 'party',
    intensity: 3,
    title: 'Người yêu cũ quay xe',
    content:
      'Nếu người yêu cũ của {player} nhắn tin rủ đi cà phê tâm sự ngay tối nay, {player} sẽ trả lời sao? Đọc nguyên văn câu trả lời!',
    penaltyWeight: 3,
    requiresVote: true,
  },
  {
    id: 'party-023',
    type: 'truth',
    vibe: 'party',
    intensity: 3,
    title: 'So sánh phũ phàng',
    content:
      'Trong bàn này, {player} thấy ai dễ bị lừa tình nhất và ai mỏ hỗn nhưng sống tình cảm nhất? Phải chỉ rõ cả 2 người!',
    penaltyWeight: 3,
    minPlayers: 3,
  },
  {
    id: 'party-024',
    type: 'truth',
    vibe: 'party',
    intensity: 3,
    title: 'Pha tự hủy đỉnh cao',
    content:
      'Kể lại màn thể hiện bản thân trước mặt crush của {player} nhưng cuối cùng lại thành thảm họa cười ra nước mắt.',
    penaltyWeight: 3,
    requiresVote: true,
  },
  {
    id: 'party-025',
    type: 'truth',
    vibe: 'party',
    intensity: 3,
    title: 'Kiểm tra lòng tin',
    content:
      'Nếu {player} đổi điện thoại mở khóa cho {nextPlayer} giữ 2 phút, thứ gì trong máy khiến {player} toát mồ hôi nhất?',
    penaltyWeight: 3,
  },
  {
    id: 'party-026',
    type: 'truth',
    vibe: 'party',
    intensity: 3,
    title: 'Đứng giữa hai đầu',
    content:
      'Giữa việc mất 1 tháng lương và việc công khai toàn bộ tin nhắn gần đây với {oppositeGender}, {player} chọn mất gì?',
    penaltyWeight: 3,
    requiresVote: true,
  },

  // =========================================================================
  // DARE (28 lá: party-027 -> party-054) | Lv1: 7, Lv2: 13, Lv3: 8
  // =========================================================================
  {
    id: 'party-027',
    type: 'dare',
    vibe: 'party',
    intensity: 1,
    title: 'Phát thanh viên bất đắc dĩ',
    content:
      '{player} đọc to 3 tin nhắn gần nhất trong hộp thư đến bằng giọng MC thời sự thật trang trọng.',
    penaltyWeight: 1,
    requiresVote: true,
  },
  {
    id: 'party-028',
    type: 'dare',
    vibe: 'party',
    intensity: 1,
    title: 'Bắt Bệnh Red Flag 15 Giây',
    content:
      'Trong 15 giây, {player} phải chỉ ra đúng 3 điểm "cờ đỏ" của {nextPlayer} mà ai yêu vào cũng phải dè chừng. Ấp úng không đủ 3 ý là phạt!',
    penaltyWeight: 1,
    timerSeconds: 15,
  },
  {
    id: 'party-029',
    type: 'dare',
    vibe: 'party',
    intensity: 1,
    title: 'Khen không chớp mắt',
    content:
      '{player} nhìn thẳng vào mắt {randomPlayer} và khen 5 câu hoa mỹ liên tiếp mà không được bật cười trong 15 giây.',
    penaltyWeight: 1,
    timerSeconds: 15,
    requiresVote: true,
  },
  {
    id: 'party-030',
    type: 'dare',
    vibe: 'party',
    intensity: 1,
    title: 'Diễn Cảnh Chia Tay Văn Vở',
    content:
      '{player} nhìn thẳng vào {randomPlayer} và nhập vai nói lời chia tay kinh điển "Anh/em rất tốt nhưng mình không hợp" sao cho đối phương không nhịn được cười!',
    penaltyWeight: 1,
    requiresVote: true,
  },
  {
    id: 'party-031',
    type: 'dare',
    vibe: 'party',
    intensity: 1,
    title: 'Đổi giọng lồng tiếng',
    content:
      'Trong 1 lượt tới, {player} phải nói chuyện bằng giọng lồng tiếng phim kiếm hiệp hoặc phim bộ Hồng Kông khi giao tiếp với cả bàn.',
    penaltyWeight: 1,
  },
  {
    id: 'party-032',
    type: 'dare',
    vibe: 'party',
    intensity: 1,
    title: 'Giải Trình Ảnh Chụp Màn Hình',
    content:
      '{player} mở mục Ảnh chụp màn hình (Screenshots), giơ tấm ảnh gần thứ 2 lên 5 giây và giải trình chụp để làm gì, gửi đi đâu!',
    penaltyWeight: 1,
    timerSeconds: 20,
  },
  {
    id: 'party-033',
    type: 'dare',
    vibe: 'party',
    intensity: 1,
    title: 'Công Tố Viên Bàn Nhậu',
    content:
      '{player} làm công tố viên: nêu 1 "tội" có thật của {nextPlayer} với hội trong tháng này kèm bằng chứng. Cả bàn nghe xong thấy vu khống thì {player} tự chịu phạt!',
    penaltyWeight: 1,
    requiresVote: true,
  },
  {
    id: 'party-034',
    type: 'dare',
    vibe: 'party',
    intensity: 2,
    title: 'Nhắn tin câu tò mò',
    content:
      '{player} nhắn cho 1 người bạn thân ngoài bàn câu "Tao mới trúng kèo thơm, lát kể" rồi úp điện thoại 5 phút không giải thích.',
    penaltyWeight: 2,
  },
  {
    id: 'party-035',
    type: 'dare',
    vibe: 'party',
    intensity: 2,
    title: 'Ai Bị Bơ Trước',
    content:
      '{player} và {nextPlayer} cùng lúc gọi loa ngoài cho 1 người bạn ngoài bàn. Ai được bắt máy sau (hoặc bị bơ luôn) thì chịu phạt và khai vì sao bị bơ!',
    penaltyWeight: 2,
  },
  {
    id: 'party-036',
    type: 'dare',
    vibe: 'party',
    intensity: 2,
    title: 'Đổi ảnh đại diện lầy',
    content:
      '{player} cho phép {randomPlayer} chụp 1 tấm ảnh góc chết rồi đặt làm ảnh đại diện nhóm chat của hội trong 24 giờ.',
    penaltyWeight: 2,
    requiresVote: true,
  },
  {
    id: 'party-037',
    type: 'dare',
    vibe: 'party',
    intensity: 2,
    title: 'Tự Luyến Mặt Lạnh 15 Giây',
    content:
      '{player} nhìn thẳng cả bàn (hoặc ống kính) tự tâng bốc nhan sắc và độ đào hoa của bản thân 4 câu cực lố mà cấm được nhếch mép cười!',
    penaltyWeight: 2,
    timerSeconds: 15,
    requiresVote: true,
  },
  {
    id: 'party-038',
    type: 'dare',
    vibe: 'party',
    intensity: 2,
    title: 'Livestream Rao Bán Bạn Thân',
    content:
      '{player} chốt đơn giới thiệu "xả kho" {randomPlayer} cho hội độc thân trong 15 giây: phải nêu đủ cả ưu điểm lẫn 1 lỗi nhà sản xuất!',
    penaltyWeight: 2,
    timerSeconds: 15,
    requiresVote: true,
  },
  {
    id: 'party-039',
    type: 'dare',
    vibe: 'party',
    intensity: 2,
    title: 'Thử thách không chớp mắt',
    content:
      '{player} và {oppositeGender} nhìn chằm chằm vào mắt nhau trong 20 giây; ai chớp mắt hoặc cười trước thì chịu phạt!',
    penaltyWeight: 2,
    timerSeconds: 20,
  },
  {
    id: 'party-040',
    type: 'dare',
    vibe: 'party',
    intensity: 2,
    title: 'Lướt Mù Danh Bạ',
    content:
      '{player} nhắm mắt lướt danh bạ tới khi {nextPlayer} hô "Dừng!". Trúng ai thì khai thật lần cuối liên lạc với người đó là vì chuyện gì, né là chịu phạt!',
    penaltyWeight: 2,
  },
  {
    id: 'party-041',
    type: 'dare',
    vibe: 'party',
    intensity: 2,
    title: 'Vua đọc rap chế',
    content:
      '{player} phải rap freestyle 4 câu có đủ tên của 3 người bất kỳ trên bàn trên nền nhịp vỗ tay của cả nhóm.',
    penaltyWeight: 2,
    requiresVote: true,
    minPlayers: 3,
  },
  {
    id: 'party-042',
    type: 'dare',
    vibe: 'party',
    intensity: 2,
    title: 'Diễn Lại Bạn Lúc Say',
    content:
      '{player} có 15 giây diễn lại đúng dáng vẻ của {nextPlayer} lúc ngà ngà say. Giống tới mức ai cũng phá lên cười thì thoát, diễn nhạt thì chịu phạt!',
    penaltyWeight: 2,
    timerSeconds: 15,
    requiresVote: true,
  },
  {
    id: 'party-043',
    type: 'dare',
    vibe: 'party',
    intensity: 2,
    title: 'Tri ân bất ngờ',
    content:
      '{player} đi vòng quanh bàn bắt tay từng người và nói thật nghiêm túc "Cảm ơn vì đã trả nợ cho tôi" trước mặt cả quán.',
    penaltyWeight: 2,
    inPersonOnly: true,
    minPlayers: 3,
  },
  {
    id: 'party-044',
    type: 'dare',
    vibe: 'party',
    intensity: 2,
    title: 'Voice Note Thử Lòng Bạn Thân',
    content:
      '{player} bấm ghi âm gửi 1 đứa bạn ngoài bàn câu: "Ê tao lỡ nghe hết chuyện hôm bữa của mày rồi nha" và cho cả bàn hóng tin nhắn trả lời!',
    penaltyWeight: 2,
    requiresVote: true,
  },
  {
    id: 'party-045',
    type: 'dare',
    vibe: 'party',
    intensity: 2,
    title: 'Lời Thề Chống Lươn',
    content:
      '{player} tuyên thệ bỏ 1 tật xấu của mình; nếu bất kỳ ai trên bàn bóc mẽ được bằng chứng bạn vừa tái phạm trong 7 ngày qua thì {player} phạt gấp đôi!',
    penaltyWeight: 2,
  },
  {
    id: 'party-046',
    type: 'dare',
    vibe: 'party',
    intensity: 2,
    title: 'Đọc Chính Tả Chết Người',
    content:
      '{nextPlayer} đọc chính tả 1 câu (không xúc phạm ai), {player} phải gửi nguyên văn cho người vừa nhắn tin gần nhất. Không dám bấm gửi thì chịu phạt!',
    penaltyWeight: 2,
  },
  {
    id: 'party-047',
    type: 'dare',
    vibe: 'party',
    intensity: 3,
    title: 'Story bí ẩn 30 phút',
    content:
      '{player} đăng một tấm ảnh chụp góc bàn lên Story kèm dòng chữ "Đoán xem ai sắp bao chầu này?" và giữ ít nhất 30 phút.',
    penaltyWeight: 3,
    requiresVote: true,
  },
  {
    id: 'party-048',
    type: 'dare',
    vibe: 'party',
    intensity: 3,
    title: 'Tin nhắn xin lỗi vu vơ',
    content:
      '{player} nhắn cho người bạn thân nhất ngoài bàn câu "Xin lỗi vì chuyện hôm bữa nha" rồi để cả bàn đọc câu trả lời của họ.',
    penaltyWeight: 3,
    requiresVote: true,
  },
  {
    id: 'party-049',
    type: 'dare',
    vibe: 'party',
    intensity: 3,
    title: 'Soi giỏ hàng bí mật',
    content:
      '{player} mở sẵn app mua sắm cho {randomPlayer} xem giỏ hàng trong 20 giây và đọc to 3 món kỳ lạ nhất trong đó!',
    penaltyWeight: 3,
    timerSeconds: 20,
  },
  {
    id: 'party-050',
    type: 'dare',
    vibe: 'party',
    intensity: 3,
    title: 'Tỏ tình kịch tính',
    content:
      '{player} quỳ một gối trước {oppositeGender}, cầm chiếc thìa hoặc khăn giấy như bó hoa và đọc lời cầu hôn sến nhất có thể.',
    penaltyWeight: 3,
    requiresVote: true,
    inPersonOnly: true,
  },
  {
    id: 'party-051',
    type: 'dare',
    vibe: 'party',
    intensity: 3,
    title: 'Gọi điện mượn tiền giả',
    content:
      '{player} gọi loa ngoài cho 1 đứa bạn thân ngoài bàn hỏi mượn 500 ngàn gấp trong 10 phút rồi chốt hạ "Tao thử lòng mày thôi!".',
    penaltyWeight: 3,
    requiresVote: true,
  },
  {
    id: 'party-052',
    type: 'dare',
    vibe: 'party',
    intensity: 3,
    title: 'Màn catwalk giữa bàn',
    content:
      '{player} đi catwalk một vòng quanh khu vực bàn ngồi với thần thái siêu mẫu, kết thúc bằng cú xoay người tạo dáng.',
    penaltyWeight: 3,
    requiresVote: true,
    inPersonOnly: true,
  },
  {
    id: 'party-053',
    type: 'dare',
    vibe: 'party',
    intensity: 3,
    title: 'Xin vía thắng kèo',
    content:
      '{player} quay sang bàn bên cạnh hoặc nhân viên quán xin một cái đập tay khích lệ kèm câu "Chúc tôi thắng ván bài này đi!".',
    penaltyWeight: 3,
    requiresVote: true,
    inPersonOnly: true,
  },
  {
    id: 'party-054',
    type: 'dare',
    vibe: 'party',
    intensity: 3,
    title: 'Bản kiểm điểm công khai',
    content:
      '{player} gửi một tin nhắn thoại dài 10 giây vào nhóm chat chung của hội tự thú 1 tật xấu khó bỏ của bản thân.',
    penaltyWeight: 3,
    requiresVote: true,
  },

  // =========================================================================
  // FUNCTION (9 lá: party-055 -> party-063) | shield x3, reverse x3, soulmate x3
  // Lv1: 2, Lv2: 4, Lv3: 3
  // =========================================================================
  {
    id: 'party-055',
    type: 'function',
    vibe: 'party',
    intensity: 1,
    title: 'Kim Bài Né Kèo',
    content:
      '{player} nhận ngay 1 Khiên Miễn Tử! Lần tới bị ép phạt hoặc dính kèo gắt, bật khiên lên để thoát nạn ngoạn mục.',
    functionEffect: 'shield',
  },
  {
    id: 'party-056',
    type: 'function',
    vibe: 'party',
    intensity: 2,
    title: 'Bùa Hộ Mệnh Bàn Nhậu',
    content:
      '{player} bỏ túi 1 Khiên Bảo Vệ! Dùng để né 1 hình phạt bất kỳ khi cả hội đang dồn ép bạn vào thế bí.',
    functionEffect: 'shield',
  },
  {
    id: 'party-057',
    type: 'function',
    vibe: 'party',
    intensity: 3,
    title: 'Thẻ Vàng Lật Kèo',
    content:
      '{player} nhận 1 Khiên Cực Phẩm! Giữ chặt lá bùa này để lật kèo phút chót khi gặp pha phạt nặng nhất đêm nay.',
    functionEffect: 'shield',
  },
  {
    id: 'party-058',
    type: 'function',
    vibe: 'party',
    intensity: 1,
    title: 'Quay Xe Gấp',
    content:
      'Vòng chơi lập tức đảo chiều! Ai vừa cười hả hê tưởng sắp thoát lượt thì chuẩn bị tinh thần đón kèo đi là vừa.',
    functionEffect: 'reverse',
  },
  {
    id: 'party-059',
    type: 'function',
    vibe: 'party',
    intensity: 2,
    title: 'Cú Bẻ Lái Gắt',
    content:
      'Đảo ngược chiều xoay bàn tiệc ngay lập tức! {nextPlayer} tưởng sắp tới lượt thì hụt, người vừa xong lượt trước {player} quay lại đón sóng.',
    functionEffect: 'reverse',
  },
  {
    id: 'party-060',
    type: 'function',
    vibe: 'party',
    intensity: 3,
    title: 'Lật Ngược Thế Cờ',
    content:
      'Chiều lượt chơi đảo ngược hoàn toàn! Mọi tính toán gài bẫy từ nãy tới giờ coi như tan thành mây khói.',
    functionEffect: 'reverse',
  },
  {
    id: 'party-061',
    type: 'function',
    vibe: 'party',
    intensity: 2,
    title: 'Cặp Bài Trùng',
    content:
      '{player} và {randomPlayer} chính thức thành Cạ Cứng trong 4 lượt! Một người chịu phạt thì người kia phải đồng cam cộng khổ.',
    functionEffect: 'soulmate',
    durationTurns: 4,
  },
  {
    id: 'party-062',
    type: 'function',
    vibe: 'party',
    intensity: 2,
    title: 'Sợi Dây Định Mệnh',
    content:
      'Trong 4 lượt tới, {player} bị khóa cặp cùng {oppositeGender}! Bất kỳ ai dính phạt đều kéo người kia xuống chung thuyền.',
    functionEffect: 'soulmate',
    durationTurns: 4,
  },
  {
    id: 'party-063',
    type: 'function',
    vibe: 'party',
    intensity: 3,
    title: 'Đồng Sinh Cộng Tử',
    content:
      '{player} và {nextPlayer} kết nghĩa Cạ Cứng suốt 4 lượt! Kẻ khóc người cười đã hết, từ giờ có phúc cùng hưởng có phạt cùng chia.',
    functionEffect: 'soulmate',
    durationTurns: 4,
  },

  // =========================================================================
  // GLOBAL RULE (9 lá: party-064 -> party-072) | durationTurns 3..5
  // Lv1: 2, Lv2: 4, Lv3: 3
  // =========================================================================
  {
    id: 'party-064',
    type: 'global_rule',
    vibe: 'party',
    intensity: 1,
    title: 'Cấm Cầm Điện Thoại',
    content:
      'Trong 3 lượt tới, ai tự ý chạm vào điện thoại khi không tới lượt thao tác game sẽ chịu phạt ngay lập tức!',
    durationTurns: 3,
    penaltyWeight: 1,
  },
  {
    id: 'party-065',
    type: 'global_rule',
    vibe: 'party',
    intensity: 1,
    title: 'Xưng Huynh Gọi Đệ',
    content:
      'Suốt 4 lượt tiếp theo, cả bàn phải gọi nhau bằng "Huynh" và "Đệ" thật lễ phép; ai quên mất 1 lần phạt 1 lượt!',
    durationTurns: 4,
    penaltyWeight: 1,
  },
  {
    id: 'party-066',
    type: 'global_rule',
    vibe: 'party',
    intensity: 2,
    title: 'Luật Cấm Nói Có-Không',
    content:
      'Trong 4 lượt tới, ai buột miệng nói chữ "Có" hoặc "Không" khi trả lời câu hỏi sẽ bị tính phạt tại chỗ!',
    durationTurns: 4,
    penaltyWeight: 2,
  },
  {
    id: 'party-067',
    type: 'global_rule',
    vibe: 'party',
    intensity: 2,
    title: 'Thánh Bắt Chước',
    content:
      'Suốt 3 lượt tới, mỗi khi {player} chống cằm hoặc khoanh tay, cả bàn phải làm theo trong 3 giây; ai chậm nhất chịu phạt!',
    durationTurns: 3,
    penaltyWeight: 2,
  },
  {
    id: 'party-068',
    type: 'global_rule',
    vibe: 'party',
    intensity: 2,
    title: 'Cấm Nhắc Tên Thật',
    content:
      'Trong 5 lượt tới, tuyệt đối không gọi tên thật của ai trên bàn mà chỉ được dùng biệt danh hoặc "bạn ấy". Ai lỡ miệng chịu phạt!',
    durationTurns: 5,
    penaltyWeight: 2,
  },
  {
    id: 'party-069',
    type: 'global_rule',
    vibe: 'party',
    intensity: 2,
    title: 'Đệ Tử Ngón Út',
    content:
      'Trong 4 lượt tới, mỗi lần cầm ly uống nước hay đồ uống, mọi người đều phải vểnh ngón út thật kiêu sa; ai quên chịu phạt!',
    durationTurns: 4,
    penaltyWeight: 2,
  },
  {
    id: 'party-070',
    type: 'global_rule',
    vibe: 'party',
    intensity: 3,
    title: 'Luật Cấm Cười Thành Tiếng',
    content:
      'Trong 3 lượt tới, tất cả phải giữ mặt lạnh như băng dù bài bựa tới đâu; ai bật cười thành tiếng lập tức nhận phạt!',
    durationTurns: 3,
    penaltyWeight: 3,
  },
  {
    id: 'party-071',
    type: 'global_rule',
    vibe: 'party',
    intensity: 3,
    title: 'Khóa Miệng Tiếng Anh',
    content:
      'Suốt 5 lượt tới, ai chêm bất kỳ từ tiếng Anh nào (kể cả "ok", "sorry", "chill", "deadline") sẽ chịu phạt ngay lập tức!',
    durationTurns: 5,
    penaltyWeight: 2,
  },
  {
    id: 'party-072',
    type: 'global_rule',
    vibe: 'party',
    intensity: 3,
    title: 'Kẻ Độc Tài Bàn Tiệc',
    content:
      'Trong 4 lượt tới, trước khi thực hiện hình phạt, người bị phạt phải hô to "Chúc mừng {player} đẹp nhất bàn" mới được nhận kèo!',
    durationTurns: 4,
    penaltyWeight: 3,
  },

  // =========================================================================
  // GROUP (8 lá: party-073 -> party-080) | Lv1: 2, Lv2: 4, Lv3: 2
  // =========================================================================
  {
    id: 'party-073',
    type: 'group',
    vibe: 'party',
    intensity: 1,
    title: 'Cược 1-2-3: Đọc Trộm Hay Bị Đọc',
    content:
      'Đếm 1-2-3 cùng giơ 1 ngón nếu "thà lén đọc tin nhắn người yêu", 2 ngón nếu "thà để người yêu đọc hết tin nhắn của mình". Phe ít hơn chịu phạt, hòa thì cùng uống!',
    penaltyWeight: 1,
  },
  {
    id: 'party-074',
    type: 'group',
    vibe: 'party',
    intensity: 1,
    title: 'Truy Tìm Kẻ Ngầm Lụy Tình',
    content:
      'Đếm 1-2-3 cả bàn cùng gọi tên người bên ngoài tỏ vẻ bất cần nhưng thực chất lụy tình nhất! Ai bị gọi tên nhiều nhất chịu phạt (hòa thì cùng uống)!',
    penaltyWeight: 1,
    minPlayers: 3,
  },
  {
    id: 'party-075',
    type: 'group',
    vibe: 'party',
    intensity: 2,
    title: 'Bỏ Phiếu Kẻ Mỏ Hỗn',
    content:
      'Cả bàn đếm 1-2-3 rồi đồng loạt gọi tên hoặc chỉ vào người hay cà khịa nhất hội. Ai nhận nhiều phiếu nhất chịu phạt!',
    penaltyWeight: 2,
    minPlayers: 3,
  },
  {
    id: 'party-076',
    type: 'group',
    vibe: 'party',
    intensity: 2,
    title: 'Đua Tin Nhắn Trả Lời',
    content:
      'Cả bàn cùng nhắn "Đang làm gì đó?" cho 1 người ngoài bàn ngay bây giờ. Ai được trả lời sớm nhất thì thoát, người bị bơ lâu nhất sau 2 phút chịu phạt!',
    penaltyWeight: 2,
  },
  {
    id: 'party-077',
    type: 'group',
    vibe: 'party',
    intensity: 2,
    title: 'Cược 1-2-3: 2 Tỷ Hay Chân Ái',
    content:
      'Đếm 1-2-3 cùng giơ 1 ngón nếu chọn "Nhận 2 tỷ nhưng độc thân 3 năm", giơ 2 ngón nếu chọn "Gặp đúng chân ái ngay tháng sau". Phe thiểu số uống (hòa uống chung)!',
    penaltyWeight: 2,
  },
  {
    id: 'party-078',
    type: 'group',
    vibe: 'party',
    intensity: 2,
    title: 'Ba Chuyện Một Chuyện Bịa',
    content:
      '{player} kể 3 chuyện về mình, trong đó đúng 1 chuyện bịa. Đếm 1-2-3 cả bàn giơ ngón tay đoán chuyện số mấy: ai đoán sai chịu phạt, tất cả đoán trúng thì {player} uống!',
    penaltyWeight: 2,
  },
  {
    id: 'party-079',
    type: 'group',
    vibe: 'party',
    intensity: 3,
    title: 'Truy Tìm Kẻ Lắm Mối',
    content:
      'Cả bàn cùng mở màn hình khóa: ai có nhiều tin nhắn chờ từ người khác giới chưa đọc nhất chịu phạt nặng!',
    penaltyWeight: 3,
  },
  {
    id: 'party-080',
    type: 'group',
    vibe: 'party',
    intensity: 3,
    title: 'Quán Quân Hứa Hẹn',
    content:
      'Đồng loạt gọi tên người hay nhận kèo "để tao lo" rồi sủi mất tăm nhất nhóm. Người nhận nhiều phiếu nhất chịu phạt x2!',
    penaltyWeight: 3,
    minPlayers: 3,
  },

  // =========================================================================
  // DUEL (8 lá: party-081 -> party-088) | Lv1: 2, Lv2: 4, Lv3: 2
  // =========================================================================
  {
    id: 'party-081',
    type: 'duel',
    vibe: 'party',
    intensity: 1,
    title: 'Oẳn Tù Tì Lật Kèo',
    content:
      '{player} thách đấu {nextPlayer} oẳn tù tì 3 ván chạm 2. Kẻ thua trận chịu phạt ngay trước sự chứng kiến của cả bàn!',
    penaltyWeight: 1,
  },
  {
    id: 'party-082',
    type: 'duel',
    vibe: 'party',
    intensity: 1,
    title: 'Đua Bóc Mẽ',
    content:
      '{player} và {randomPlayer} thay phiên kể 1 pha "quê độ" có thật của đối phương. Ai hết vốn trước hoặc đỏ mặt xin dừng trước thì chịu phạt!',
    penaltyWeight: 1,
  },
  {
    id: 'party-083',
    type: 'duel',
    vibe: 'party',
    intensity: 2,
    title: 'Đấu Trí Nối Từ Siêu Tốc',
    content:
      '{player} đấu 1-1 với {randomPlayer} trò nối từ 2 tiếng bắt đầu bằng "Bàn nhậu". Ai bí quá 4 giây chịu phạt!',
    penaltyWeight: 2,
  },
  {
    id: 'party-084',
    type: 'duel',
    vibe: 'party',
    intensity: 2,
    title: 'Ai Hiểu Ai Hơn',
    content:
      '{player} và {oppositeGender} đếm 1-2-3 rồi cùng nói to điều đối phương sợ bị cả bàn biết nhất. Ai đoán trật chịu phạt, trật cả đôi thì cùng uống!',
    penaltyWeight: 2,
  },
  {
    id: 'party-085',
    type: 'duel',
    vibe: 'party',
    intensity: 2,
    title: 'Đại Chiến Ngón Cái',
    content:
      '{player} chọn một đối thủ ngang tài ngang sức trên bàn để đấu vật ngón cái 1 hiệp duy nhất. Ai bị đè ngón cái chịu phạt!',
    penaltyWeight: 2,
    inPersonOnly: true,
  },
  {
    id: 'party-086',
    type: 'duel',
    vibe: 'party',
    intensity: 2,
    title: 'Cân Não Tin Chưa Đọc',
    content:
      '{player} và {nextPlayer} đoán xem mình có nhiều hay ít tin nhắn chưa đọc hơn đối phương, rồi cùng lật máy đếm. Ai đoán sai chịu phạt!',
    penaltyWeight: 2,
  },
  {
    id: 'party-087',
    type: 'duel',
    vibe: 'party',
    intensity: 3,
    title: 'Tâm Linh Tương Thông',
    content:
      '{player} bắt cặp đấu cùng {randomPlayer}: cả bàn hô 1 chủ đề, hai bạn phải hô cùng 1 đáp án sau 3 tiếng đếm; lệch là cả hai chịu phạt!',
    penaltyWeight: 3,
  },
  {
    id: 'party-088',
    type: 'duel',
    vibe: 'party',
    intensity: 3,
    title: 'Cân Não Đếm Số Bí Mật',
    content:
      '{player} và {nextPlayer} thi đếm từ 1 đến 20 xen kẽ; ai lỡ đọc trúng số 13 hoặc chậm quá 2 giây chịu phạt gấp đôi!',
    penaltyWeight: 3,
  },

  // =========================================================================
  // TIME BOMB (8 lá: party-089 -> party-096) | timerSeconds 15..30
  // Lv1: 2, Lv2: 3, Lv3: 3
  // =========================================================================
  {
    id: 'party-089',
    type: 'time_bomb',
    vibe: 'party',
    intensity: 1,
    title: 'Bom Red Flag Khi Yêu',
    content:
      'Xoay vòng kể nhanh 1 dấu hiệu "cờ đỏ" nguy hiểm khi mới tìm hiểu một người! Bí ý hoặc lặp lại lúc bom nổ là chịu phạt ngay.',
    timerSeconds: 18,
    penaltyWeight: 1,
  },
  {
    id: 'party-090',
    type: 'time_bomb',
    vibe: 'party',
    intensity: 1,
    title: 'Bom Văn Vở Chia Tay',
    content:
      'Mỗi người đọc nhanh 1 câu lý do chia tay sáo rỗng kinh điển (VD: "Anh bận lo sự nghiệp") rồi đẩy lượt! Ai giữ lượt lúc bom nổ chịu phạt.',
    timerSeconds: 20,
    penaltyWeight: 1,
  },
  {
    id: 'party-091',
    type: 'time_bomb',
    vibe: 'party',
    intensity: 2,
    title: 'Bom Lời Nói Dối Quen Miệng',
    content:
      'Nói nhanh 1 câu nói dối ai cũng từng thốt ra (VD: "Đang ra tới đầu ngõ rồi") rồi chuyền lượt gấp! Không trùng ý, nổ ở ai người ấy uống.',
    timerSeconds: 22,
    penaltyWeight: 2,
  },
  {
    id: 'party-092',
    type: 'time_bomb',
    vibe: 'party',
    intensity: 2,
    title: 'Bom Câu Thả Thính Sến',
    content:
      'Mỗi người phải tuôn ra 1 câu thả thính thật sến rồi đẩy bom sang người kế bên! Hết giờ ở tay ai chịu phạt tức thì.',
    timerSeconds: 25,
    penaltyWeight: 2,
  },
  {
    id: 'party-093',
    type: 'time_bomb',
    vibe: 'party',
    intensity: 2,
    title: 'Bom Tên Crush Hoặc Bồ Cũ',
    content:
      'Kể nhanh một chữ cái đầu tên người từng thích hoặc một biệt danh dễ thương rồi chuyền ngay! Bom nổ trúng ai người đó chịu phạt.',
    timerSeconds: 16,
    penaltyWeight: 2,
  },
  {
    id: 'party-094',
    type: 'time_bomb',
    vibe: 'party',
    intensity: 3,
    title: 'Bom Tật Xấu Của Hội',
    content:
      'Chỉ tay sang 1 người trên bàn và kể nhanh 1 tật xấu khó đỡ của họ để tống bom đi! Ai giữ bom lúc nổ chịu phạt nặng.',
    timerSeconds: 24,
    penaltyWeight: 3,
  },
  {
    id: 'party-095',
    type: 'time_bomb',
    vibe: 'party',
    intensity: 3,
    title: 'Bom Lời Hứa Suông',
    content:
      'Đọc to một câu hứa suông hay nói nhất (VD: "Mai tao giảm cân") rồi chuyền lượt gấp! Bom nổ ở tay ai thì nhận phạt x2.',
    timerSeconds: 28,
    penaltyWeight: 3,
  },
  {
    id: 'party-096',
    type: 'time_bomb',
    vibe: 'party',
    intensity: 3,
    title: 'Bom Thủ Phạm Cháy Túi',
    content:
      'Mỗi người khai nhanh 1 thứ làm mình bay sạch lương mỗi tháng rồi đẩy bom tiếp! Chậm tay để bom nổ là nhận phạt gấp đôi!',
    timerSeconds: 25,
    penaltyWeight: 3,
  },
]
