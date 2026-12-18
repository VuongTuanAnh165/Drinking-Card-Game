import type { PenaltyType, Player } from '~~/shared/types/game'

export interface PenaltyOption {
  id: string
  category: PenaltyType
  label: string
  shortText: string
  weight: 1 | 2 | 3
  icon: string
}

export const PENALTY_PRESETS: PenaltyOption[] = [
  // ==================== ALCOHOL 25% (10 biến thể) ====================
  {
    id: 'alc25-01',
    category: 'alcohol_25',
    label: 'Nhấp Môi Khởi Động',
    shortText: 'Nhấp môi gọn lẹ 25% ly trong 3 giây.',
    weight: 1,
    icon: '🍻',
  },
  {
    id: 'alc25-02',
    category: 'alcohol_25',
    label: 'Cụng Ly Quý Tộc',
    shortText: 'Cụng ly với người bên phải rồi nhấp đúng 25% ly.',
    weight: 1,
    icon: '🍻',
  },
  {
    id: 'alc25-03',
    category: 'alcohol_25',
    label: 'Tay Trái Vào Việc',
    shortText: 'Dùng tay không thuận nâng ly nhấp nhẹ 25% ly.',
    weight: 1,
    icon: '🍻',
  },
  {
    id: 'alc25-04',
    category: 'alcohol_25',
    label: 'Ánh Mắt Giao Thoa',
    shortText: 'Nhìn thẳng mắt người đối diện và nhấp 25% ly không chớp mắt.',
    weight: 1,
    icon: '🍻',
  },
  {
    id: 'alc25-05',
    category: 'alcohol_25',
    label: 'Chúc Tụng Cả Bàn',
    shortText: 'Hô "Dzô một cái lấy hên!" rồi nhấp 25% ly cùng cả bàn.',
    weight: 2,
    icon: '🍻',
  },
  {
    id: 'alc25-06',
    category: 'alcohol_25',
    label: 'Một Ngụm Tĩnh Tâm',
    shortText: 'Uống 25% ly với gương mặt lạnh lùng như tổng tài.',
    weight: 2,
    icon: '🍻',
  },
  {
    id: 'alc25-07',
    category: 'alcohol_25',
    label: 'Kính Trên Nhường Dưới',
    shortText: 'Mời người ngồi đối diện gật đầu xác nhận rồi nhấp 25% ly.',
    weight: 2,
    icon: '🍻',
  },
  {
    id: 'alc25-08',
    category: 'alcohol_25',
    label: 'Nhấp Hai Nhịp',
    shortText: 'Nhấp 25% ly kèm 2 cái gật gù tán thưởng đối thủ.',
    weight: 3,
    icon: '🍻',
  },
  {
    id: 'alc25-09',
    category: 'alcohol_25',
    label: 'Đá Mắt Đưa Tình',
    shortText: 'Nháy mắt với người vừa bóc phốt mình rồi uống 25% ly.',
    weight: 3,
    icon: '🍻',
  },
  {
    id: 'alc25-10',
    category: 'alcohol_25',
    label: 'Chốt Hạ Nhẹ Nhàng',
    shortText: 'Uống 25% ly và đặt ly xuống không phát ra tiếng động.',
    weight: 3,
    icon: '🍻',
  },

  // ==================== ALCOHOL 50% (10 biến thể) ====================
  {
    id: 'alc50-01',
    category: 'alcohol_50',
    label: 'Nửa Ly Tiêu Chuẩn',
    shortText: 'Xử gọn 50% ly một hơi không nghỉ giữa chừng.',
    weight: 1,
    icon: '🍻',
  },
  {
    id: 'alc50-02',
    category: 'alcohol_50',
    label: 'Nửa Ly Có Cảm Xúc',
    shortText: 'Uống 50% ly rồi khen đồ uống ngon như quảng cáo.',
    weight: 1,
    icon: '🍻',
  },
  {
    id: 'alc50-03',
    category: 'alcohol_50',
    label: 'Giao Kèo Tay Trái',
    shortText: 'Cầm ly bằng tay không thuận uống tròn 50% ly.',
    weight: 1,
    icon: '🍻',
  },
  {
    id: 'alc50-04',
    category: 'alcohol_50',
    label: 'Mời Hàng Xóm',
    shortText: 'Cụng ly với hai người ngồi sát hai bên rồi uống 50% ly.',
    weight: 1,
    icon: '🍻',
  },
  {
    id: 'alc50-05',
    category: 'alcohol_50',
    label: 'Không Nhăn Mặt',
    shortText: 'Uống 50% ly và giữ nguyên nụ cười tươi suốt 5 giây.',
    weight: 2,
    icon: '🍻',
  },
  {
    id: 'alc50-06',
    category: 'alcohol_50',
    label: 'Khoác Tay Giao Bôi',
    shortText: 'Móc tay cùng người bên trái để uống trọn 50% ly.',
    weight: 2,
    icon: '🍻',
  },
  {
    id: 'alc50-07',
    category: 'alcohol_50',
    label: 'Chào Cờ Đứng Uống',
    shortText: 'Đứng dậy nghiêm chỉnh uống gọn 50% ly rồi mới được ngồi.',
    weight: 2,
    icon: '🍻',
  },
  {
    id: 'alc50-08',
    category: 'alcohol_50',
    label: 'Tăng Nhiệt Nửa Ly',
    shortText: 'Cả bàn đếm 1-2-3 để bạn nốc gọn 50% ly trong một nhịp.',
    weight: 3,
    icon: '🍻',
  },
  {
    id: 'alc50-09',
    category: 'alcohol_50',
    label: 'Hào Khí Bàn Tiệc',
    shortText: 'Đọc to "Thua keo này ta bày keo khác!" rồi uống 50% ly.',
    weight: 3,
    icon: '🍻',
  },
  {
    id: 'alc50-10',
    category: 'alcohol_50',
    label: 'Chống Đỡ Hết Mình',
    shortText: 'Một tay đặt lên vai người kế bên, tay còn lại uống hết 50% ly.',
    weight: 3,
    icon: '🍻',
  },

  // ==================== ALCOHOL 100% (10 biến thể) ====================
  {
    id: 'alc100-01',
    category: 'alcohol_100',
    label: 'Cạn Ly Uy Tín',
    shortText: 'Uống cạn 100% ly, dốc ngược ly chứng minh độ uy tín.',
    weight: 1,
    icon: '🍻',
  },
  {
    id: 'alc100-02',
    category: 'alcohol_100',
    label: 'Một Hơi Tới Bến',
    shortText: 'Xử sạch 100% ly trong đúng một hơi thở không dừng.',
    weight: 1,
    icon: '🍻',
  },
  {
    id: 'alc100-03',
    category: 'alcohol_100',
    label: 'Chạm Ly Toàn Bàn',
    shortText: 'Chạm ly một vòng với tất cả mọi người rồi cạn sạch 100% ly.',
    weight: 1,
    icon: '🍻',
  },
  {
    id: 'alc100-04',
    category: 'alcohol_100',
    label: 'Đứng Lên Cạn Ly',
    shortText: 'Đứng dậy tuyên bố lý do bị phạt rồi uống sạch 100% ly.',
    weight: 1,
    icon: '🍻',
  },
  {
    id: 'alc100-05',
    category: 'alcohol_100',
    label: 'Cạn Ly Tay Nghịch',
    shortText: 'Dùng tay không thuận dứt điểm toàn bộ 100% ly.',
    weight: 2,
    icon: '🍻',
  },
  {
    id: 'alc100-06',
    category: 'alcohol_100',
    label: 'Tỉnh Bơ Như Không',
    shortText: 'Uống hết 100% ly mà không được nhăn mặt hay xuýt xoa.',
    weight: 2,
    icon: '🍻',
  },
  {
    id: 'alc100-07',
    category: 'alcohol_100',
    label: 'Đồng Thanh 100%',
    shortText: 'Cả bàn hô "1-2-3 Dzô!" làm nhạc nền cho bạn cạn 100% ly.',
    weight: 2,
    icon: '🍻',
  },
  {
    id: 'alc100-08',
    category: 'alcohol_100',
    label: 'Trùm Cuối Xử Ly',
    shortText: 'Nâng ly ngang tầm mắt, gật đầu chào cả bàn rồi dứt sạch 100% ly.',
    weight: 3,
    icon: '🍻',
  },
  {
    id: 'alc100-09',
    category: 'alcohol_100',
    label: 'Bão Cạn Ly',
    shortText: 'Uống hết 100% ly trong 5 giây dưới tiếng đếm ngược của cả bàn.',
    weight: 3,
    icon: '🍻',
  },
  {
    id: 'alc100-10',
    category: 'alcohol_100',
    label: 'Khép Ván Huy Hoàng',
    shortText: 'Chốt hạ 100% ly và úp ly lên lòng bàn tay để xác nhận sạch đáy.',
    weight: 3,
    icon: '🍻',
  },

  // ==================== NON ALCOHOL (10 biến thể) ====================
  {
    id: 'nonalc-01',
    category: 'non_alcohol',
    label: 'Ngụm Nước Mát Lòng',
    shortText: 'Uống 1 hơi đầy nước lọc mát trong 3 giây.',
    weight: 1,
    icon: '🥤',
  },
  {
    id: 'nonalc-02',
    category: 'non_alcohol',
    label: 'Trà Sữa Vào Việc',
    shortText: 'Hút 2 hơi trà sữa hoặc nước ngọt thật sâu (tính luôn topping).',
    weight: 1,
    icon: '🥤',
  },
  {
    id: 'nonalc-03',
    category: 'non_alcohol',
    label: 'Ngụm Nước Có Ga',
    shortText: 'Làm 1 ngụm lớn nước ngọt có ga và giữ không ợ trong 10 giây.',
    weight: 1,
    icon: '🥤',
  },
  {
    id: 'nonalc-04',
    category: 'non_alcohol',
    label: 'Trà Đá Giải Nhiệt',
    shortText: 'Nâng cốc trà đá chạm ly với cả bàn rồi uống hết nửa cốc.',
    weight: 1,
    icon: '🥤',
  },
  {
    id: 'nonalc-05',
    category: 'non_alcohol',
    label: 'Chanh Muối Đậm Đà',
    shortText: 'Uống 1 ngụm lớn chanh muối hoặc trà chanh chua ngọt.',
    weight: 2,
    icon: '🥤',
  },
  {
    id: 'nonalc-06',
    category: 'non_alcohol',
    label: 'Cắn Lát Chanh Tươi',
    shortText: 'Cắn trọn 1 lát chanh tươi (hoặc nhấp nước cốt chanh) mà không nhăn mặt.',
    weight: 2,
    icon: '🥤',
  },
  {
    id: 'nonalc-07',
    category: 'non_alcohol',
    label: 'Cạn Nửa Ly Nước Lọc',
    shortText: 'Uống liền một mạch nửa ly nước lọc to cho tỉnh táo cả người.',
    weight: 2,
    icon: '🥤',
  },
  {
    id: 'nonalc-08',
    category: 'non_alcohol',
    label: 'Đại Tiệc Không Cồn',
    shortText: 'Xử sạch 100% ly nước hiện tại trên tay trong một hơi dài.',
    weight: 3,
    icon: '🥤',
  },
  {
    id: 'nonalc-09',
    category: 'non_alcohol',
    label: 'Combo Chua Ngọt',
    shortText: 'Uống 1 hơi nước ngọt rồi cắn thêm 1 miếng chanh tráng miệng.',
    weight: 3,
    icon: '🥤',
  },
  {
    id: 'nonalc-10',
    category: 'non_alcohol',
    label: 'Cụng Nước Siêu Cấp',
    shortText: 'Đứng dậy uống cạn 1 ly nước lọc đầy theo nhịp đếm của cả bàn.',
    weight: 3,
    icon: '🥤',
  },

  // ==================== DARE PENALTY / VẬN ĐỘNG & TROLL (10 biến thể) ====================
  {
    id: 'dare-01',
    category: 'dare_penalty',
    label: 'Hít Đất Tức Thì',
    shortText: 'Hít đất 5 cái ngay tại chỗ cho nóng người.',
    weight: 1,
    icon: '🏋️',
  },
  {
    id: 'dare-02',
    category: 'dare_penalty',
    label: 'Squat Nhịp Nhàng',
    shortText: 'Đứng lên squat đúng chuẩn 8 cái trước sự giám sát của cả bàn.',
    weight: 1,
    icon: '🏋️',
  },
  {
    id: 'dare-03',
    category: 'dare_penalty',
    label: 'Gương Mặt Biểu Cảm',
    shortText: 'Làm một gương mặt siêu xấu giữ nguyên 5 giây cho cả bàn chụp lại.',
    weight: 1,
    icon: '🏋️',
  },
  {
    id: 'dare-04',
    category: 'dare_penalty',
    label: 'Đổi Giọng Vùng Miền',
    shortText: 'Nói giọng một vùng miền khác suốt trọn 1 vòng chơi kế tiếp.',
    weight: 1,
    icon: '🏋️',
  },
  {
    id: 'dare-05',
    category: 'dare_penalty',
    label: 'Hát Chay Một Câu',
    shortText: 'Hát chay thật truyền cảm 1 câu hit ngẫu nhiên hoặc bolero.',
    weight: 2,
    icon: '🏋️',
  },
  {
    id: 'dare-06',
    category: 'dare_penalty',
    label: 'Thăng Bằng Một Chân',
    shortText: 'Đứng bằng 1 chân và vỗ tay 12 cái không được chạm đất.',
    weight: 2,
    icon: '🏋️',
  },
  {
    id: 'dare-07',
    category: 'dare_penalty',
    label: 'Plank Thử Lửa',
    shortText: 'Chống khuỷu tay Plank giữ thẳng lưng trong 15 giây.',
    weight: 2,
    icon: '🏋️',
  },
  {
    id: 'dare-08',
    category: 'dare_penalty',
    label: 'Combo Hít Đất Kép',
    shortText: 'Hít đất 10 cái liên tục hoặc thụt dầu 15 cái cực gắt.',
    weight: 3,
    icon: '🏋️',
  },
  {
    id: 'dare-09',
    category: 'dare_penalty',
    label: 'Sàn Diễn Thời Trang',
    shortText: 'Đi catwalk 1 vòng quanh bàn kèm tạo dáng chốt hạ 3 giây.',
    weight: 3,
    icon: '🏋️',
  },
  {
    id: 'dare-10',
    category: 'dare_penalty',
    label: 'Rap Freestyle Troll',
    shortText: 'Bắn một đoạn rap 4 câu tự bịa để tự thú tội lỗi vừa mắc phải.',
    weight: 3,
    icon: '🏋️',
  },
]

export const QUICK_NON_ALCOHOL_OPTIONS: string[] = [
  'Uống 1 ngụm nước lọc mát',
  'Uống 2 hơi trà sữa / nước ngọt',
  'Làm 1 ngụm nước chanh muối',
  'Cắn 1 lát chanh tươi tỉnh bơ',
  'Uống nửa ly trà đá ngay lập tức',
  'Hít đất 5 cái tại chỗ',
  'Squat 8 cái trước cả bàn',
  'Hát chay 1 câu bolero hoặc rap',
  'Làm mặt xấu giữ 5 giây',
  'Nói giọng miền khác hết 1 lượt',
]

const EXERCISE_KEYWORDS = [
  'hít đất',
  'chống đẩy',
  'squat',
  'plank',
  'thụt dầu',
  'đứng',
  'nhảy',
  'chạy',
  'hát',
  'rap',
  'mặt xấu',
  'giọng',
  'catwalk',
  'vỗ tay',
]

function inferNonAlcoholIcon(text: string): '🥤' | '🏋️' {
  const normalized = text.toLowerCase()
  return EXERCISE_KEYWORDS.some((keyword) => normalized.includes(keyword)) ? '🏋️' : '🥤'
}

function pickFromPool(pool: PenaltyOption[], seedIndex: number): PenaltyOption {
  const normalizedIndex = Math.abs(Math.floor(seedIndex)) % pool.length
  return pool[normalizedIndex]!
}

export function resolvePlayerPenalty(
  player: Pick<Player, 'isNonAlcohol' | 'customPenaltyText'>,
  defaultPenalty: PenaltyType,
  weight: 1 | 2 | 3 = 1,
  seedIndex = 0,
): { text: string; icon: string; isNonAlcohol: boolean } {
  if (player.isNonAlcohol) {
    const customText = player.customPenaltyText?.trim()
    if (customText) {
      return {
        text: customText,
        icon: inferNonAlcoholIcon(customText),
        isNonAlcohol: true,
      }
    }

    const nonAlcoholPool = PENALTY_PRESETS.filter(
      (item) => item.category === 'non_alcohol' || item.category === 'dare_penalty',
    )
    const weightedPool = nonAlcoholPool.filter((item) => item.weight === weight)
    const chosen = pickFromPool(
      weightedPool.length > 0 ? weightedPool : nonAlcoholPool,
      seedIndex,
    )

    return {
      text: chosen.shortText,
      icon: chosen.icon,
      isNonAlcohol: true,
    }
  }

  const categoryPool = PENALTY_PRESETS.filter((item) => item.category === defaultPenalty)
  const weightedPool = categoryPool.filter((item) => item.weight === weight)
  const fallbackPool = categoryPool.length > 0 ? categoryPool : PENALTY_PRESETS
  const chosen = pickFromPool(
    weightedPool.length > 0 ? weightedPool : fallbackPool,
    seedIndex,
  )

  return {
    text: chosen.shortText,
    icon: chosen.icon,
    isNonAlcohol: defaultPenalty === 'non_alcohol' || defaultPenalty === 'dare_penalty',
  }
}
