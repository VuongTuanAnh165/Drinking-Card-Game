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
    title: 'Báo thức buổi sáng',
    content:
      '{player} đặt bao nhiêu cái báo thức mỗi sáng mà vẫn đi làm hoặc đi học trễ như thường? Nếu từ chối khai thật, chịu phạt!',
    penaltyWeight: 1,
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
    title: 'Chúa tể bom tin nhắn',
    content:
      '{player} có hay đọc tin nhắn trên thông báo rồi giả vờ chưa xem để lười trả lời không? Nếu có, lần lâu nhất là bao lâu?',
    penaltyWeight: 1,
  },
  {
    id: 'party-006',
    type: 'truth',
    vibe: 'party',
    intensity: 1,
    title: 'Món ăn kỳ dị',
    content:
      'Kể tên một món ăn hoặc cách kết hợp đồ ăn quái đản nhất mà {player} cực mê nhưng cả hội thấy khó hiểu.',
    penaltyWeight: 1,
  },
  {
    id: 'party-007',
    type: 'truth',
    vibe: 'party',
    intensity: 1,
    title: 'Chi tiêu vô tri',
    content:
      'Món đồ vô dụng nhất mà {player} từng chốt đơn lúc nửa đêm vì bị quảng cáo dụ là gì? Giá bao nhiêu?',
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
    title: 'Biệt danh thời trẻ trâu',
    content:
      '{player} từng đặt tên nick Yahoo, Facebook hoặc game thời học sinh sến rện hay ngầu lòi tới mức nào? Đọc to cho cả bàn nghe!',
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
    title: 'Nghệ thuật sống ảo',
    content:
      'Tấm ảnh gần nhất {player} đăng lên mạng xã hội mất bao nhiêu lần chụp và chỉnh mấy app mới dám bấm đăng?',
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
    title: 'Tạo dáng bìa tạp chí',
    content:
      '{player} phải tạo 3 dáng chụp ảnh high-fashion cực ngầu ngay tại chỗ để {nextPlayer} chụp lại làm kỷ niệm.',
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
    title: 'Ca sĩ quán nhậu',
    content:
      '{player} chọn một bài hát đang hot và hát chay đoạn điệp khúc với biểu cảm đau khổ tột độ.',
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
    title: 'Thử thách giữ thăng bằng',
    content:
      '{player} đứng co 1 chân, nhắm mắt và đếm ngược từ 15 về 1 mà không bị loạng choạng.',
    penaltyWeight: 1,
    timerSeconds: 20,
  },
  {
    id: 'party-033',
    type: 'dare',
    vibe: 'party',
    intensity: 1,
    title: 'Bình luận viên thể thao',
    content:
      '{player} tường thuật trực tiếp cảnh {nextPlayer} cầm ly lên uống như đang bình luận chung kết World Cup.',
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
    title: 'Gọi điện hỏi thăm vô tri',
    content:
      '{player} gọi điện cho 1 người quen ngoài bàn, hỏi đúng câu "Tối nay trời có mưa không?" rồi cảm ơn cúp máy cực lịch sự.',
    penaltyWeight: 2,
    requiresVote: true,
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
    title: 'Diễn xuất không lời',
    content:
      '{player} chỉ dùng ngôn ngữ cơ thể để diễn tả câu "Hết tiền nhưng vẫn thích sĩ diện" trong 20 giây cho cả bàn đoán.',
    penaltyWeight: 2,
    timerSeconds: 20,
    requiresVote: true,
  },
  {
    id: 'party-038',
    type: 'dare',
    vibe: 'party',
    intensity: 2,
    title: 'Lồng tiếng quảng cáo',
    content:
      '{player} cầm món đồ bất kỳ trên bàn và diễn cảnh chốt đơn bán hàng livestream trong 15 giây thật mượt mà.',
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
    title: 'Gửi icon khó hiểu',
    content:
      '{player} gửi liền 3 biểu tượng quả chuối hoặc con lươn cho người thứ 4 trong danh sách tin nhắn gần đây và không giải thích.',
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
  },
  {
    id: 'party-042',
    type: 'dare',
    vibe: 'party',
    intensity: 2,
    title: 'Múa phụ họa nhiệt tình',
    content:
      '{nextPlayer} ngân nga một giai điệu bất kỳ trong 15 giây, {player} phải nhảy minh họa thật nhập tâm không được ngượng.',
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
  },
  {
    id: 'party-044',
    type: 'dare',
    vibe: 'party',
    intensity: 2,
    title: 'Kể chuyện ma hài hước',
    content:
      '{player} kể một câu chuyện ma trong 20 giây nhưng phải chèn ít nhất 3 tên món ăn trên bàn vào tình tiết chính.',
    penaltyWeight: 2,
    timerSeconds: 20,
    requiresVote: true,
  },
  {
    id: 'party-045',
    type: 'dare',
    vibe: 'party',
    intensity: 2,
    title: 'Đội trưởng cổ vũ',
    content:
      '{player} đứng lên hô vang khẩu hiệu "Hôm nay không vui không về, ai về trước khao cả bàn!" bằng giọng hào sảng nhất.',
    penaltyWeight: 2,
  },
  {
    id: 'party-046',
    type: 'dare',
    vibe: 'party',
    intensity: 2,
    title: 'Thử thách tay nghịch',
    content:
      '{player} phải dùng tay không thuận để rót nước, gắp đồ ăn hoặc cầm ly trong suốt 2 vòng tới; làm rơi là chịu phạt!',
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
      'Đảo ngược chiều xoay bàn tiệc ngay lập tức! {nextPlayer} tạm nghỉ, người phía sau {player} chuẩn bị nhận sóng.',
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
    title: 'Ai Đến Muộn Nhất',
    content:
      'Điểm danh hội cao su! Người có mặt trễ nhất trong buổi tụ họp hôm nay tự giác nhận 1 hình phạt khai vị.',
    penaltyWeight: 1,
  },
  {
    id: 'party-074',
    type: 'group',
    vibe: 'party',
    intensity: 1,
    title: 'Pin Yếu Dưới 30%',
    content:
      'Kiểm tra pin điện thoại ngay! Ai đang để pin dưới 30% chứng tỏ sống bất chấp, chịu phạt chung cho tỉnh táo.',
    penaltyWeight: 1,
  },
  {
    id: 'party-075',
    type: 'group',
    vibe: 'party',
    intensity: 2,
    title: 'Bỏ Phiếu Kẻ Mỏ Hỗn',
    content:
      'Cả bàn đếm 1-2-3 rồi đồng loạt chỉ tay vào người hay cà khịa nhất hội. Ai nhận nhiều ngón tay nhất chịu phạt!',
    penaltyWeight: 2,
  },
  {
    id: 'party-076',
    type: 'group',
    vibe: 'party',
    intensity: 2,
    title: 'Kể Tên Món Nhậu Cấp Tốc',
    content:
      'Bắt đầu từ {player}, cả bàn xoay vòng kể tên các món ăn vặt hoặc đồ nhắm; ai bí quá 5 giây hoặc lặp lại thì chịu phạt!',
    penaltyWeight: 2,
  },
  {
    id: 'party-077',
    type: 'group',
    vibe: 'party',
    intensity: 2,
    title: 'Team Đồ Đen Điểm Danh',
    content:
      'Hội "hệ tâm linh" mặc áo hoặc quần màu đen đâu rồi! Tất cả thành viên đang diện sắc đen cùng chịu phạt chung.',
    penaltyWeight: 2,
  },
  {
    id: 'party-078',
    type: 'group',
    vibe: 'party',
    intensity: 2,
    title: 'Phản Xạ Chạm Mũi',
    content:
      'Ngay khi {player} đọc xong câu này, cả bàn phải chạm tay vào mũi mình; người chậm nhất nhận ngay 1 lượt phạt!',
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
      'Đồng loạt chỉ tay vào người hay nhận kèo "để tao lo" rồi sủi mất tăm nhất nhóm. Người nhận nhiều phiếu nhất chịu phạt x2!',
    penaltyWeight: 3,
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
    title: 'Đua Đọc Líu Lưỡi',
    content:
      '{player} và {randomPlayer} thi đọc câu "Nồi đồng nấu ốc nồi đất nấu ếch" 3 lần liên tiếp; ai vấp trước chịu phạt!',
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
    title: 'Thách Đấu Nhịn Cười',
    content:
      '{player} và {oppositeGender} thay phiên kể 1 câu chuyện nhạt nhẽo nhất trong 20 giây; ai bật cười trước là thua!',
    penaltyWeight: 2,
    timerSeconds: 20,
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
  },
  {
    id: 'party-086',
    type: 'duel',
    vibe: 'party',
    intensity: 2,
    title: 'Đọ Độ Dài Hơi',
    content:
      '{player} và {nextPlayer} cùng hít sâu rồi ngân âm "Aaaa" không ngắt hơi; ai hết hơi trước lập tức chịu phạt!',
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
    title: 'Bom Hãng Trà Sữa',
    content:
      'Chuyền vòng kể tên các hãng trà sữa hoặc cà phê tại Việt Nam! Hết giờ ở lượt ai người đó chịu phạt ngay.',
    timerSeconds: 18,
    penaltyWeight: 1,
  },
  {
    id: 'party-090',
    type: 'time_bomb',
    vibe: 'party',
    intensity: 1,
    title: 'Bom Món Ăn Đường Phố',
    content:
      'Kể tên các món ăn vặt vỉa hè bắt đầu bằng chữ B trước khi bom nổ! Ai đang cầm lượt lúc nổ thì chịu phạt.',
    timerSeconds: 20,
    penaltyWeight: 1,
  },
  {
    id: 'party-091',
    type: 'time_bomb',
    vibe: 'party',
    intensity: 2,
    title: 'Bom Lý Do Đi Muộn',
    content:
      'Nói nhanh 1 lý do kinh điển để giải thích vì sao đến trễ rồi chuyền lượt! Không được trùng ý, bom nổ tay ai người ấy chịu phạt.',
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
    title: 'Bom Kèo Chốt Đơn Cuối',
    content:
      'Mỗi người khai 1 địa điểm ăn chơi muốn đi nhất cùng hội rồi đẩy bom tiếp! Chậm tay để bom nổ là chịu phạt thay cả bàn!',
    timerSeconds: 30,
    penaltyWeight: 3,
  },
]
