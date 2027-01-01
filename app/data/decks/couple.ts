import type { Card } from '~~/shared/types/game'

export const COUPLE_CARDS: Card[] = [
  // =========================================================================
  // TRUTH (25 lá: 7 Lv1, 11 Lv2, 7 Lv3)
  // =========================================================================
  {
    id: 'couple-001',
    type: 'truth',
    vibe: 'couple',
    intensity: 1,
    title: 'Ấn tượng buổi gặp đầu',
    content:
      '{player} hãy kể lại ấn tượng đầu tiên không ngờ nhất của bạn về {randomPlayer} trong lần đầu gặp mặt.',
    penaltyWeight: 1,
  },
  {
    id: 'couple-002',
    type: 'truth',
    vibe: 'couple',
    intensity: 1,
    title: 'Hiểu Sai Lúc Mới Quen',
    content:
      'Hồi mới biết nhau, {player} từng đánh giá sai hoàn toàn điểm nào ở {randomPlayer} mà sau này tiếp xúc gần mới ngỡ ngàng?',
    penaltyWeight: 1,
  },
  {
    id: 'couple-003',
    type: 'truth',
    vibe: 'couple',
    intensity: 1,
    title: 'Thói quen nhỏ dễ thương',
    content:
      '{player} thích thói quen nhỏ nào nhất của {randomPlayer} mà có thể người ấy chưa từng để ý?',
    penaltyWeight: 1,
  },
  {
    id: 'couple-004',
    type: 'truth',
    vibe: 'couple',
    intensity: 1,
    title: 'Biệt danh bí mật',
    content:
      'Trong danh bạ hoặc tin nhắn, {player} đang lưu tên {randomPlayer} là gì? Hay bạn từng muốn đặt biệt danh nào khác?',
    penaltyWeight: 1,
  },
  {
    id: 'couple-005',
    type: 'truth',
    vibe: 'couple',
    intensity: 1,
    title: 'Bản nhạc của hai ta',
    content:
      '{player} thấy bài hát nào giống với không khí giữa bạn và {randomPlayer} nhất lúc này? Kể tên và giải thích ngắn gọn.',
    penaltyWeight: 1,
  },
  {
    id: 'couple-006',
    type: 'truth',
    vibe: 'couple',
    intensity: 1,
    title: 'Câu Hỏi Tò Mò Kìm Nén',
    content:
      'Có câu hỏi nào về chuyện tình cảm hoặc quá khứ của {randomPlayer} mà {player} từng tò mò muốn hỏi nhưng lại sợ hỏi ra hơi vô duyên không?',
    penaltyWeight: 1,
  },
  {
    id: 'couple-007',
    type: 'truth',
    vibe: 'couple',
    intensity: 1,
    title: 'Khoảnh khắc thấy bình yên',
    content:
      '{player} cảm thấy bình yên nhất khi làm điều gì cùng {randomPlayer}, kể cả những lúc chẳng cần nói gì?',
    penaltyWeight: 1,
  },
  {
    id: 'couple-008',
    type: 'truth',
    vibe: 'couple',
    intensity: 2,
    title: 'Lần ghen đáng yêu nhất',
    content:
      '{player} hãy thú thật về lần ghen vu vơ hoặc dỗi nhẹ đáng nhớ nhất liên quan đến {randomPlayer} mà trước giờ bạn giấu.',
    penaltyWeight: 2,
    requiresVote: true,
  },
  {
    id: 'couple-009',
    type: 'truth',
    vibe: 'couple',
    intensity: 2,
    title: 'Khoảnh khắc trúng tiếng sét',
    content:
      'Chính xác là vào giây phút nào {player} nhận ra mình bắt đầu có cảm tình đặc biệt với {randomPlayer}?',
    penaltyWeight: 2,
  },
  {
    id: 'couple-010',
    type: 'truth',
    vibe: 'couple',
    intensity: 2,
    title: 'Tin nhắn xem lại nhiều lần',
    content:
      'Có tin nhắn hay bức ảnh nào của {randomPlayer} khiến {player} từng mở ra xem lại nhiều lần và mỉm cười một mình không?',
    penaltyWeight: 1,
  },
  {
    id: 'couple-011',
    type: 'truth',
    vibe: 'couple',
    intensity: 2,
    title: 'Điểm yếu khi ở cạnh nhau',
    content:
      'Khi ở cạnh {randomPlayer}, {player} dễ bị mềm lòng nhất trước cử chỉ hay câu nói nào của người ấy?',
    penaltyWeight: 2,
  },
  {
    id: 'couple-012',
    type: 'truth',
    vibe: 'couple',
    intensity: 2,
    title: 'Lần hiểu lầm nhớ đời',
    content:
      '{player} từng hiểu lầm hoặc suy diễn quá đà một câu nói vu vơ nào của {randomPlayer} chưa? Kể lại để cả hai cùng cười.',
    penaltyWeight: 2,
  },
  {
    id: 'couple-013',
    type: 'truth',
    vibe: 'couple',
    intensity: 2,
    title: 'Mùi hương gây thương nhớ',
    content:
      '{player} ấn tượng nhất với mùi hương nào trên người {randomPlayer} — nước hoa, dầu gội hay mùi áo khoác quen thuộc?',
    penaltyWeight: 1,
  },
  {
    id: 'couple-014',
    type: 'truth',
    vibe: 'couple',
    intensity: 2,
    title: 'Điều từng ngại mở lời',
    content:
      'Có thói quen nhỏ nào của {randomPlayer} làm {player} hơi bối rối lúc mới quen nhưng giờ lại thấy quen thuộc không?',
    penaltyWeight: 2,
    requiresVote: true,
  },
  {
    id: 'couple-015',
    type: 'truth',
    vibe: 'couple',
    intensity: 2,
    title: 'Buổi hẹn đầu hồi hộp',
    content:
      'Trước buổi đi chơi riêng đầu tiên với {randomPlayer}, {player} đã chuẩn bị kỹ đến mức nào — thử mấy bộ đồ hay tập nói gì?',
    penaltyWeight: 1,
  },
  {
    id: 'couple-016',
    type: 'truth',
    vibe: 'couple',
    intensity: 2,
    title: 'Góc khuất ít người biết',
    content:
      '{player} thấy {randomPlayer} có nét tính cách nào hoàn toàn trái ngược với vẻ ngoài khi người lạ nhìn vào?',
    penaltyWeight: 1,
  },
  {
    id: 'couple-017',
    type: 'truth',
    vibe: 'couple',
    intensity: 2,
    title: 'Khoảnh khắc tự hào ngầm',
    content:
      'Lần gần nhất {player} thấy tự hào hoặc ngưỡng mộ {randomPlayer} trước mặt bạn bè là khi nào?',
    penaltyWeight: 1,
  },
  {
    id: 'couple-018',
    type: 'truth',
    vibe: 'couple',
    intensity: 2,
    title: 'Nếu quay lại ngày đầu',
    content:
      'Nếu được quay lại ngày đầu mới quen {randomPlayer}, {player} muốn thay đổi hoặc làm sớm hơn điều gì?',
    penaltyWeight: 2,
  },
  {
    id: 'couple-019',
    type: 'truth',
    vibe: 'couple',
    intensity: 3,
    title: 'Lời cảm ơn chưa kịp nói',
    content:
      '{player} hãy nói với {randomPlayer} một điều bạn luôn biết ơn người ấy vì đã kiên nhẫn ở bên mình, nhưng chưa từng nói thẳng.',
    penaltyWeight: 2,
    requiresVote: true,
  },
  {
    id: 'couple-020',
    type: 'truth',
    vibe: 'couple',
    intensity: 3,
    title: 'Nỗi sợ thầm kín trong tình cảm',
    content:
      'Trong sự gắn kết với {randomPlayer}, điều gì từng khiến {player} lo lắng hoặc sợ đánh mất nhất?',
    penaltyWeight: 3,
  },
  {
    id: 'couple-021',
    type: 'truth',
    vibe: 'couple',
    intensity: 3,
    title: 'Tín hiệu rung động rõ nhất',
    content:
      '{player} dễ rung động nhất khi {randomPlayer} chạm nhẹ vào đâu — tay, tóc, vai hay ánh mắt nhìn thẳng?',
    penaltyWeight: 2,
  },
  {
    id: 'couple-022',
    type: 'truth',
    vibe: 'couple',
    intensity: 3,
    title: 'Giấc mơ có mặt đối phương',
    content:
      '{player} từng mơ thấy {randomPlayer} lần nào chưa? Kể thật nội dung giấc mơ kỳ lạ hoặc ngọt ngào nhất bạn còn nhớ.',
    penaltyWeight: 2,
  },
  {
    id: 'couple-023',
    type: 'truth',
    vibe: 'couple',
    intensity: 3,
    title: 'Lần suýt bỏ lỡ nhau',
    content:
      'Đã bao giờ {player} suýt giữ khoảng cách hoặc chần chừ trước {randomPlayer} chưa? Điều gì khiến bạn quyết định bước tới?',
    penaltyWeight: 3,
  },
  {
    id: 'couple-024',
    type: 'truth',
    vibe: 'couple',
    intensity: 3,
    title: 'Bức ảnh đẹp nhất trong mắt bạn',
    content:
      'Trong ký ức của {player}, khoảnh khắc nào của {randomPlayer} trông cuốn hút đến mức bạn muốn đóng khung giữ mãi?',
    penaltyWeight: 2,
    requiresVote: true,
  },
  {
    id: 'couple-025',
    type: 'truth',
    vibe: 'couple',
    intensity: 3,
    title: 'Tương lai một năm tới',
    content:
      'Nếu hình dung về cả hai vào đúng ngày này năm sau, {player} mong bạn và {randomPlayer} đang làm điều gì cùng nhau?',
    penaltyWeight: 3,
  },

  // =========================================================================
  // DARE (25 lá: 6 Lv1, 11 Lv2, 8 Lv3)
  // =========================================================================
  {
    id: 'couple-026',
    type: 'dare',
    vibe: 'couple',
    intensity: 1,
    title: 'Khen thật lòng 1 câu',
    content:
      '{player} nhìn thẳng vào {randomPlayer} và nói một lời khen thật lòng không dùng từ chung chung như xinh hay đẹp trai.',
    penaltyWeight: 1,
    requiresVote: true,
  },
  {
    id: 'couple-027',
    type: 'dare',
    vibe: 'couple',
    intensity: 1,
    title: 'Cạn ly kiểu khoác tay',
    content:
      '{player} và {randomPlayer} khoác tay nhau nhấp một ngụm đồ uống như tiệc giao bôi phiên bản dễ thương.',
    penaltyWeight: 1,
    inPersonOnly: true,
  },
  {
    id: 'couple-028',
    type: 'dare',
    vibe: 'couple',
    intensity: 1,
    title: 'Bức ảnh đôi ngẫu hứng',
    content:
      '{player} rủ {randomPlayer} chụp ngay một tấm ảnh selfie tạo dáng ăn ý nhất trong 10 giây.',
    penaltyWeight: 1,
    timerSeconds: 10,
    inPersonOnly: true,
  },
  {
    id: 'couple-029',
    type: 'dare',
    vibe: 'couple',
    intensity: 1,
    title: 'Hát một câu tặng người thương',
    content:
      '{player} hát chay một câu hát tình cảm bất kỳ dành tặng riêng cho {randomPlayer} — sai nhịp vẫn tính nếu đủ tâm!',
    penaltyWeight: 1,
    requiresVote: true,
  },
  {
    id: 'couple-030',
    type: 'dare',
    vibe: 'couple',
    intensity: 1,
    title: 'Đoán Điểm Dễ Dỗi Ngầm',
    content:
      '{player} đoán chính xác 1 tình huống nhỏ nhặt dễ làm {randomPlayer} dỗi hoặc ghen ngầm nhất. Đoán đúng được miễn, sai nhận phạt!',
    penaltyWeight: 1,
  },
  {
    id: 'couple-031',
    type: 'dare',
    vibe: 'couple',
    intensity: 1,
    title: 'Gọi tên bằng giọng ngọt',
    content:
      '{player} gọi tên hoặc biệt danh của {randomPlayer} bằng chất giọng dịu dàng nhất bạn có thể, không được bật cười!',
    penaltyWeight: 1,
    requiresVote: true,
  },
  {
    id: 'couple-032',
    type: 'dare',
    vibe: 'couple',
    intensity: 2,
    title: 'Giao tiếp bằng ánh mắt 15s',
    content:
      '{player} và {randomPlayer} nhìn thẳng vào mắt nhau không nói gì trong 15 giây. Ai cười hoặc quay đi trước chịu phạt!',
    penaltyWeight: 2,
    timerSeconds: 15,
  },
  {
    id: 'couple-033',
    type: 'dare',
    vibe: 'couple',
    intensity: 2,
    title: 'Nắm tay trọn một lượt',
    content:
      '{player} chủ động nắm lấy tay {randomPlayer} thật tự nhiên và giữ nguyên cho đến hết lượt tiếp theo.',
    penaltyWeight: 1,
    inPersonOnly: true,
  },
  {
    id: 'couple-034',
    type: 'dare',
    vibe: 'couple',
    intensity: 2,
    title: 'Đọc tin nhắn đầu tiên',
    content:
      '{player} mở lại tin nhắn đầu tiên từng gửi cho {randomPlayer} hoặc tin nhắn ghim gần nhất và đọc to thành tiếng.',
    penaltyWeight: 2,
  },
  {
    id: 'couple-035',
    type: 'dare',
    vibe: 'couple',
    intensity: 2,
    title: 'Diễn lại lần đầu gặp',
    content:
      '{player} và {randomPlayer} diễn lại biểu cảm hoặc câu nói ngượng ngùng nhất của hai người ở lần hẹn đầu.',
    penaltyWeight: 2,
    requiresVote: true,
  },
  {
    id: 'couple-036',
    type: 'dare',
    vibe: 'couple',
    intensity: 2,
    title: 'Gửi icon thả thính',
    content:
      '{player} gửi ngay cho {randomPlayer} một tin nhắn chỉ gồm 3 emoji mô tả cảm xúc hiện tại của bạn về người ấy.',
    penaltyWeight: 1,
  },
  {
    id: 'couple-037',
    type: 'dare',
    vibe: 'couple',
    intensity: 2,
    title: 'Chỉnh lại tóc cho nhau',
    content:
      '{player} nhẹ nhàng chỉnh lại mái tóc hoặc cổ áo cho {randomPlayer} như cảnh phim lãng mạn, giữ nét mặt nghiêm túc.',
    penaltyWeight: 2,
    inPersonOnly: true,
  },
  {
    id: 'couple-038',
    type: 'dare',
    vibe: 'couple',
    intensity: 2,
    title: 'Tựa vai 15 giây',
    content:
      '{player} tựa đầu lên vai {randomPlayer} trong 15 giây và kể một chuyện nhỏ khiến bạn thấy vui hôm nay.',
    penaltyWeight: 1,
    timerSeconds: 15,
    inPersonOnly: true,
  },
  {
    id: 'couple-039',
    type: 'dare',
    vibe: 'couple',
    intensity: 2,
    title: 'Đoán 3 điều đối phương thích',
    content:
      'Trong 15 giây, {player} liệt kê 3 điều {randomPlayer} thích nhất ở bạn. {randomPlayer} chấm xem có đúng ý không!',
    penaltyWeight: 2,
    timerSeconds: 15,
    requiresVote: true,
  },
  {
    id: 'couple-040',
    type: 'dare',
    vibe: 'couple',
    intensity: 2,
    title: 'Đổi chỗ ngồi gần hơn',
    content:
      '{player} đổi chỗ để ngồi sát cạnh {randomPlayer} trong 3 lượt kế tiếp — nếu đã ngồi cạnh thì xích lại gần thêm chút nữa!',
    penaltyWeight: 1,
    inPersonOnly: true,
  },
  {
    id: 'couple-041',
    type: 'dare',
    vibe: 'couple',
    intensity: 2,
    title: 'Ghi âm lời chúc ngủ ngon',
    content:
      '{player} gửi một tin nhắn thoại dài 5 giây chúc {randomPlayer} ngủ ngon bằng tông giọng ấm áp nhất.',
    penaltyWeight: 2,
  },
  {
    id: 'couple-042',
    type: 'dare',
    vibe: 'couple',
    intensity: 2,
    title: 'Bắt tay kiểu bí mật',
    content:
      '{player} và {randomPlayer} sáng tạo ngay một kiểu chạm tay bí mật chỉ hai người biết và thực hiện ăn ý trong một lần thử.',
    penaltyWeight: 1,
    requiresVote: true,
    inPersonOnly: true,
  },
  {
    id: 'couple-043',
    type: 'dare',
    vibe: 'couple',
    intensity: 3,
    title: 'Thì thầm bí mật vào tai',
    content:
      '{player} ghé sát thì thầm vào tai {randomPlayer} một câu khen hoặc mong muốn nhỏ khiến người ấy phải đỏ mặt.',
    penaltyWeight: 2,
    requiresVote: true,
    inPersonOnly: true,
  },
  {
    id: 'couple-044',
    type: 'dare',
    vibe: 'couple',
    intensity: 3,
    title: 'Ôm thật chặt 15 giây',
    content:
      '{player} trao cho {randomPlayer} một cái ôm thật ấm trong 15 giây không vội buông, để nhịp tim tự nói chuyện.',
    penaltyWeight: 2,
    timerSeconds: 15,
    inPersonOnly: true,
  },
  {
    id: 'couple-045',
    type: 'dare',
    vibe: 'couple',
    intensity: 3,
    title: 'Hôn nhẹ lên mu bàn tay',
    content:
      '{player} nâng nhẹ bàn tay {randomPlayer} và đặt một nụ hôn lịch thiệp lên mu bàn tay kèm một ánh nhìn trìu mến.',
    penaltyWeight: 3,
    inPersonOnly: true,
  },
  {
    id: 'couple-046',
    type: 'dare',
    vibe: 'couple',
    intensity: 3,
    title: 'Lời tỏ tình phiên bản mới',
    content:
      'Giả sử hôm nay hai người chưa chính thức bên nhau, {player} hãy nói một câu tỏ tình chân thành nhất gửi tới {randomPlayer}.',
    penaltyWeight: 3,
    requiresVote: true,
  },
  {
    id: 'couple-047',
    type: 'dare',
    vibe: 'couple',
    intensity: 3,
    title: 'Hôn má hoặc trán dịu dàng',
    content:
      '{player} đặt một nụ hôn nhẹ lên má hoặc trán {randomPlayer} nếu cả hai đồng ý; nếu ngại thì cả hai cùng chịu phạt!',
    penaltyWeight: 3,
    inPersonOnly: true,
  },
  {
    id: 'couple-048',
    type: 'dare',
    vibe: 'couple',
    intensity: 3,
    title: 'Đổi avatar đôi trong 24 giờ',
    content:
      '{player} và {randomPlayer} chọn một tấm ảnh chung dễ thương nhất hoặc vừa chụp để đặt ảnh đại diện chung hết ngày mai.',
    penaltyWeight: 3,
  },
  {
    id: 'couple-049',
    type: 'dare',
    vibe: 'couple',
    intensity: 3,
    title: 'Viết lời hứa bỏ túi',
    content:
      '{player} gõ vào ghi chú của {randomPlayer} một lời hứa nhỏ sẽ làm cho người ấy trong tuần này kèm chữ ký tên mình.',
    penaltyWeight: 2,
    inPersonOnly: true,
  },
  {
    id: 'couple-050',
    type: 'dare',
    vibe: 'couple',
    intensity: 3,
    title: 'Nhịp tim sát gần 10 giây',
    content:
      '{player} áp nhẹ tai vào vai hoặc ngực {randomPlayer} trong 10 giây để lắng nghe nhịp tim của người ấy lúc này.',
    penaltyWeight: 2,
    timerSeconds: 10,
    inPersonOnly: true,
  },

  // =========================================================================
  // FUNCTION (6 lá: 2 shield, 2 reverse, 2 soulmate -> 2 Lv1, 3 Lv2, 1 Lv3)
  // =========================================================================
  {
    id: 'couple-051',
    type: 'function',
    vibe: 'couple',
    intensity: 1,
    title: 'Lá Chắn Chiều Chuộng',
    content:
      '{player} nhận ngay 1 Kim Bài Miễn Tử! Khi sắp bị phạt, bạn có thể dùng lá chắn để tự cứu mình khỏi một kèo khó.',
    penaltyWeight: 1,
    functionEffect: 'shield',
  },
  {
    id: 'couple-052',
    type: 'function',
    vibe: 'couple',
    intensity: 2,
    title: 'Ô Che Mưa Bất Ngờ',
    content:
      '{player} được tặng 1 Kim Bài Miễn Tử giữ làm bùa hộ mệnh — dùng bất cứ lúc nào muốn né một kèo quá căng ở lượt sau.',
    penaltyWeight: 1,
    functionEffect: 'shield',
  },
  {
    id: 'couple-053',
    type: 'function',
    vibe: 'couple',
    intensity: 1,
    title: 'Đảo Chiều Nhịp Đập',
    content:
      'Chiều vòng chơi lập tức đảo ngược! Ai vừa xong lượt trước {player} tưởng được nghỉ thì chuẩn bị đón kèo tiếp theo nhé.',
    penaltyWeight: 1,
    functionEffect: 'reverse',
  },
  {
    id: 'couple-054',
    type: 'function',
    vibe: 'couple',
    intensity: 2,
    title: 'Lật Kèo Phút Chót',
    content:
      'Vòng bàn xoay chiều ngay lập tức! {player} vừa tạo pha bẻ lái bất ngờ — người tiếp theo là {nextPlayer} chuẩn bị tinh thần nhé.',
    penaltyWeight: 1,
    functionEffect: 'reverse',
  },
  {
    id: 'couple-055',
    type: 'function',
    vibe: 'couple',
    intensity: 2,
    title: 'Sợi Chỉ Đỏ Cạ Cứng',
    content:
      '{player} và {randomPlayer} chính thức buộc dây tơ hồng trong 4 lượt tới: một người chịu phạt là người kia cùng chia sẻ ngay!',
    penaltyWeight: 2,
    durationTurns: 4,
    functionEffect: 'soulmate',
  },
  {
    id: 'couple-056',
    type: 'function',
    vibe: 'couple',
    intensity: 3,
    title: 'Đồng Điệu Trái Tim',
    content:
      '{player} kết nối Cạ Cứng cùng {randomPlayer} suốt 4 lượt: mọi hình phạt của một người đều tự động chia sang nửa kia!',
    penaltyWeight: 2,
    durationTurns: 4,
    functionEffect: 'soulmate',
  },

  // =========================================================================
  // GLOBAL_RULE (6 lá, durationTurns 3..5 -> 1 Lv1, 3 Lv2, 2 Lv3)
  // =========================================================================
  {
    id: 'couple-057',
    type: 'global_rule',
    vibe: 'couple',
    intensity: 1,
    title: 'Luật Nói Chữ Thương',
    content:
      'Trong 3 lượt tới, trước khi trả lời hay thực hiện thẻ, mọi người phải mở đầu bằng cụm Thương quá đi mất — quên là chịu phạt!',
    penaltyWeight: 1,
    durationTurns: 3,
  },
  {
    id: 'couple-058',
    type: 'global_rule',
    vibe: 'couple',
    intensity: 2,
    title: 'Luật Xưng Hô Ngọt Ngào',
    content:
      'Trong 4 lượt tới, cấm gọi tên thật hay bạn tôi — chỉ được gọi nhau bằng biệt danh thân mật, lỡ miệng lập tức nhận phạt!',
    penaltyWeight: 2,
    durationTurns: 4,
  },
  {
    id: 'couple-059',
    type: 'global_rule',
    vibe: 'couple',
    intensity: 2,
    title: 'Luật Cấm Rời Mắt',
    content:
      'Trong 4 lượt tới, ai đang nói chuyện với người đối diện phải nhìn vào mắt người đó — vừa nói vừa né ánh mắt là tính thua kèo!',
    penaltyWeight: 2,
    durationTurns: 4,
  },
  {
    id: 'couple-060',
    type: 'global_rule',
    vibe: 'couple',
    intensity: 2,
    title: 'Luật Tay Trong Tay',
    content:
      'Trong 3 lượt tới, mỗi người phải chạm nhẹ tay với {randomPlayer} hoặc người ngồi cạnh bằng một tay — buông giữa chừng chịu phạt!',
    penaltyWeight: 2,
    durationTurns: 3,
    inPersonOnly: true,
  },
  {
    id: 'couple-061',
    type: 'global_rule',
    vibe: 'couple',
    intensity: 3,
    title: 'Luật Cấm Than Ngại',
    content:
      'Trong 5 lượt tới, hễ ai thốt ra từ ngại, xấu hổ hay thôi đừng khi rút trúng thẻ thử thách sẽ bị phạt nhân đôi ngay lập tức.',
    penaltyWeight: 2,
    durationTurns: 5,
  },
  {
    id: 'couple-062',
    type: 'global_rule',
    vibe: 'couple',
    intensity: 3,
    title: 'Luật Không Gian Riêng',
    content:
      'Trong 4 lượt tới, tất cả tạm cất điện thoại úp màn hình xuống bàn trừ máy chơi game — ai lén liếc thông báo là chịu phạt!',
    penaltyWeight: 2,
    durationTurns: 4,
  },

  // =========================================================================
  // GROUP (6 lá -> 1 Lv1, 3 Lv2, 2 Lv3)
  // =========================================================================
  {
    id: 'couple-063',
    type: 'group',
    vibe: 'couple',
    intensity: 1,
    title: 'Cùng Cụng Ly Tươi Cười',
    content:
      'Cả bàn cùng chạm ly thật khẽ và mỗi người nói một điều nhỏ khiến bạn thấy biết ơn ngày hôm nay. Ai bí ý chậm nhất nhận phạt!',
    penaltyWeight: 1,
  },
  {
    id: 'couple-064',
    type: 'group',
    vibe: 'couple',
    intensity: 2,
    title: 'Đo Độ Hiểu Ý Nhau',
    content:
      'Đếm 1-2-3 cùng hô to lựa chọn: Đi biển hay lên núi, Thức khuya hay dậy sớm, Ôm hay nắm tay? Ai lệch tông với {player} chịu phạt nhẹ!',
    penaltyWeight: 2,
  },
  {
    id: 'couple-065',
    type: 'group',
    vibe: 'couple',
    intensity: 2,
    title: 'Kể Một Kỷ Niệm Chung',
    content:
      'Mỗi người lần lượt kể một kỷ niệm vui nhất khi đi chơi cùng bàn này. Ai lặp ý hoặc ngập ngừng quá 5 giây phải chịu phạt.',
    penaltyWeight: 2,
  },
  {
    id: 'couple-066',
    type: 'group',
    vibe: 'couple',
    intensity: 2,
    title: 'Thả Tim Ghép Đôi',
    content:
      'Cả bàn cùng ghép nửa trái tim bằng tay với người bên cạnh hoặc {randomPlayer}. Ai phản ứng chậm hoặc tạo hình lỗi chịu phạt!',
    penaltyWeight: 1,
    inPersonOnly: true,
  },
  {
    id: 'couple-067',
    type: 'group',
    vibe: 'couple',
    intensity: 3,
    title: 'Bí Mật Kỷ Vật Nhỏ',
    content:
      'Ai từng lén giữ một món đồ kỷ niệm nhỏ của người thương như cuống vé phim, tờ giấy nhắn thì giơ tay; ai chưa từng giữ nhận phạt!',
    penaltyWeight: 2,
  },
  {
    id: 'couple-068',
    type: 'group',
    vibe: 'couple',
    intensity: 3,
    title: 'Điều Ước Đặt Tay Chung',
    content:
      'Cả bàn cùng đặt tay chồng lên nhau, nhắm mắt 5 giây nghĩ về một điều tốt đẹp sắp tới — ai mở mắt sớm nhất chịu phạt!',
    penaltyWeight: 2,
    inPersonOnly: true,
  },

  // =========================================================================
  // DUEL (6 lá -> 1 Lv1, 3 Lv2, 2 Lv3)
  // =========================================================================
  {
    id: 'couple-069',
    type: 'duel',
    vibe: 'couple',
    intensity: 1,
    title: 'Đoán Gu Phim Ảnh',
    content:
      '{player} và {randomPlayer} cùng nói ra bộ phim tình cảm hay nhất từng xem; khớp nhau được miễn, lệch thì ai ít thuyết phục hơn thua!',
    penaltyWeight: 1,
  },
  {
    id: 'couple-070',
    type: 'duel',
    vibe: 'couple',
    intensity: 2,
    title: 'Thi Nháy Mắt Thả Thính',
    content:
      '{player} và {randomPlayer} đấu tay đôi: lần lượt nháy mắt tạo dáng quyến rũ nhất trong 10 giây — ai bật cười trước là thua kèo!',
    penaltyWeight: 2,
  },
  {
    id: 'couple-071',
    type: 'duel',
    vibe: 'couple',
    intensity: 2,
    title: 'Đấu Khen Ngợi Không Ngừng',
    content:
      '{player} và {randomPlayer} thay phiên khen điểm đáng yêu của nhau không lặp ý. Ai bí từ quá 5 giây lập tức chịu phạt!',
    penaltyWeight: 2,
  },
  {
    id: 'couple-072',
    type: 'duel',
    vibe: 'couple',
    intensity: 2,
    title: 'Đoán Nhịp Tim Đối Phương',
    content:
      '{player} và {randomPlayer} đặt tay lên cổ tay nhau đoán xem nhịp tim ai đang đập nhanh hơn. Ai đoán sai nhận phạt ngay!',
    penaltyWeight: 2,
    inPersonOnly: true,
  },
  {
    id: 'couple-073',
    type: 'duel',
    vibe: 'couple',
    intensity: 3,
    title: 'Kéo Búa Bao Hứa Hẹn',
    content:
      '{player} và {randomPlayer} oẳn tù tì 3 ván thắng 2: người thua vừa chịu phạt vừa phải mời người thắng một buổi cà phê cuối tuần này!',
    penaltyWeight: 3,
  },
  {
    id: 'couple-074',
    type: 'duel',
    vibe: 'couple',
    intensity: 3,
    title: 'Đứng Gần Không Ngại',
    content:
      '{player} và {randomPlayer} đối diện cách nhau chỉ một gang tay trong 15 giây — ai lùi lại hoặc quay mặt đi trước tính thua!',
    penaltyWeight: 3,
    inPersonOnly: true,
  },

  // =========================================================================
  // TIME_BOMB (6 lá, timerSeconds 15..25 -> 1 Lv1, 3 Lv2, 2 Lv3)
  // =========================================================================
  {
    id: 'couple-075',
    type: 'time_bomb',
    vibe: 'couple',
    intensity: 1,
    title: 'Bom Câu Nói Mềm Lòng',
    content:
      'Xoay vòng đọc nhanh 1 câu nói hoặc hành động làm đối phương dễ xiêu lòng hết giận ngay lập tức — bom nổ ở lượt ai người đó chịu phạt!',
    penaltyWeight: 1,
    timerSeconds: 18,
  },
  {
    id: 'couple-076',
    type: 'time_bomb',
    vibe: 'couple',
    intensity: 2,
    title: 'Bom Nơi Hẹn Hò Lý Tưởng',
    content:
      'Lần lượt kể nhanh các địa điểm muốn đi cùng người thương như quán vỉa hè, rạp phim, công viên trước khi đồng hồ nổ tung!',
    penaltyWeight: 2,
    timerSeconds: 20,
  },
  {
    id: 'couple-077',
    type: 'time_bomb',
    vibe: 'couple',
    intensity: 2,
    title: 'Bom Tật Xấu Dễ Thương',
    content:
      'Thay phiên kể một tật nhỏ đáng yêu như hay quên, ngủ nướng, mê trà sữa của đối phương — ai giữ máy khi bom nổ chịu phạt!',
    penaltyWeight: 2,
    timerSeconds: 22,
  },
  {
    id: 'couple-078',
    type: 'time_bomb',
    vibe: 'couple',
    intensity: 2,
    title: 'Bom Nét Đẹp Khó Quên',
    content:
      'Chuyền vòng kể thật nhanh một nét trên gương mặt đối phương mà bạn thích ngắm nhất — ngập ngừng khi bom nổ là dính phạt!',
    penaltyWeight: 2,
    timerSeconds: 15,
  },
  {
    id: 'couple-079',
    type: 'time_bomb',
    vibe: 'couple',
    intensity: 3,
    title: 'Bom Điều Muốn Làm Chung',
    content:
      'Lần lượt kể một trải nghiệm muốn thử cùng nhau như đón bình minh, tự lái xe đi xa — nổ ở tay ai người đó nhận phạt!',
    penaltyWeight: 3,
    timerSeconds: 25,
  },
  {
    id: 'couple-080',
    type: 'time_bomb',
    vibe: 'couple',
    intensity: 3,
    title: 'Bom Mật Mã Yêu Thương',
    content:
      'Liên tục nói những câu ngọt ngào hoặc lời nhắn nhủ chân thành gửi nửa kia, không lặp ý — bom kêu trên tay ai người đó chịu phạt!',
    penaltyWeight: 3,
    timerSeconds: 20,
  },

  // Lá chơi được qua camera: giữ bàn online đủ ván 40 lá ở mọi bộ lọc
  {
    id: 'couple-081',
    type: 'group',
    vibe: 'couple',
    intensity: 2,
    penaltyWeight: 2,
    title: 'Ai Xin Lỗi Trước',
    content:
      'Đếm 1-2-3, tất cả cùng hô tên người hay xin lỗi trước sau mỗi lần dỗi. Hô lệch nhau thì cùng chịu phạt, trùng nhau thì được miễn!',
  },
  {
    id: 'couple-082',
    type: 'group',
    vibe: 'couple',
    intensity: 3,
    penaltyWeight: 3,
    title: 'Ngón Tay Đếm Lần Dỗi',
    content:
      'Đếm 1-2-3 cùng giơ số ngón tay ứng với số lần hai bạn dỗi nhau tháng này. Ai giơ ít hơn là người vô tư quá mức, chịu phạt; bằng nhau thì miễn!',
  },
  {
    id: 'couple-083',
    type: 'dare',
    vibe: 'couple',
    intensity: 1,
    penaltyWeight: 1,
    requiresVote: true,
    title: 'Ảnh Nền Nói Gì',
    content:
      '{player} giơ ảnh nền điện thoại lên và giải thích vì sao đang để (hoặc chưa để) ảnh {randomPlayer}. Lý do không thuyết phục thì chịu phạt!',
  },
  {
    id: 'couple-084',
    type: 'dare',
    vibe: 'couple',
    intensity: 2,
    penaltyWeight: 2,
    timerSeconds: 30,
    title: 'Bức Ảnh Chụp Lén',
    content:
      '{player} có 30 giây tìm trong máy 1 tấm ảnh chụp {randomPlayer} lúc không để ý rồi giơ lên khoe. Tìm không ra thì chịu phạt!',
  },
  {
    id: 'couple-085',
    type: 'dare',
    vibe: 'couple',
    intensity: 2,
    penaltyWeight: 2,
    requiresVote: true,
    title: 'Phiên Bản Lúc Dỗi',
    content:
      '{player} diễn lại đúng nét mặt và câu cửa miệng của {randomPlayer} lúc đang dỗi. Diễn không giống thì chịu phạt!',
  },
  {
    id: 'couple-086',
    type: 'dare',
    vibe: 'couple',
    intensity: 3,
    penaltyWeight: 3,
    title: 'Lời Hứa Có Ngày Giờ',
    content:
      '{player} hứa với {randomPlayer} 1 việc cụ thể, có ngày giờ rõ ràng, rồi đặt nhắc lịch trong điện thoại ngay. Hứa chung chung thì chịu phạt!',
  },
  {
    id: 'couple-087',
    type: 'dare',
    vibe: 'couple',
    intensity: 3,
    penaltyWeight: 3,
    requiresVote: true,
    title: 'Ba Câu Từ Đáy Lòng',
    content:
      '{player} nói với {randomPlayer} đúng 3 câu: một điều nhớ mãi, một điều thấy tiếc, một điều đang mong. Thiếu câu nào thì chịu phạt!',
  },
  {
    id: 'couple-088',
    type: 'duel',
    vibe: 'couple',
    intensity: 1,
    penaltyWeight: 1,
    title: 'Ai Nhớ Lần Đầu Kỹ Hơn',
    content:
      '{player} và {randomPlayer} thay phiên đố nhau về lần đầu gặp: ngày nào, ở đâu, mặc áo gì. Ai trả lời sai trước thì chịu phạt!',
  },
  {
    id: 'couple-089',
    type: 'duel',
    vibe: 'couple',
    intensity: 2,
    penaltyWeight: 2,
    title: 'Đọc Ý Trong Đầu',
    content:
      '{player} nghĩ 1 điều đang muốn {randomPlayer} làm cho mình, {randomPlayer} có 3 lần đoán. Trúng thì {player} chịu phạt, trật cả 3 thì {randomPlayer} chịu phạt!',
  },
  {
    id: 'couple-090',
    type: 'duel',
    vibe: 'couple',
    intensity: 3,
    penaltyWeight: 3,
    title: 'Câu Hỏi Để Dành',
    content:
      '{player} và {randomPlayer} lần lượt hỏi nhau những câu mình để dành bấy lâu. Ai né trả lời trước thì chịu phạt!',
  },
]
