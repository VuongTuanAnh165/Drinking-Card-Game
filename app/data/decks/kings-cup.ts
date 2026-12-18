import type {
  Card,
  CardRank,
  CardSuit,
  CardType,
  FunctionEffect,
  KingsCupRuleConfig,
} from '~~/shared/types/game'

export const SUIT_ORDER: CardSuit[] = ['spades', 'hearts', 'diamonds', 'clubs']

export const SUIT_LABELS: Record<
  CardSuit,
  { symbol: string; name: string; color: 'red' | 'light' }
> = {
  spades: { symbol: '♠', name: 'Bích', color: 'light' },
  hearts: { symbol: '♥', name: 'Cơ', color: 'red' },
  diamonds: { symbol: '♦', name: 'Rô', color: 'red' },
  clubs: { symbol: '♣', name: 'Chuồn', color: 'light' },
}

export const DEFAULT_KINGS_CUP_RULES: KingsCupRuleConfig[] = [
  {
    rank: 'A',
    title: 'Thác Đổ',
    content:
      'Cả bàn cùng nâng ly uống nối đuôi bắt đầu từ {player}! Người ngồi trước chưa hạ ly thì người ngồi sau tuyệt đối chưa được dừng lại.',
    action: 'everyone',
  },
  {
    rank: '2',
    title: 'Chỉ Định',
    content:
      '{player} được toàn quyền chỉ thẳng mặt 1 người bất kỳ trên bàn để nhận thay 1 hình phạt ngay lập tức!',
    action: 'pick_one',
  },
  {
    rank: '3',
    title: 'Tự Phạt',
    content:
      'Không né đi đâu được — {player} tự giác nhận ngay 1 hình phạt cho tròn bổn phận!',
    action: 'self',
  },
  {
    rank: '4',
    title: 'Chạm Bàn',
    content:
      'Tất cả úp lòng bàn tay chạm xuống mặt bàn ngay lập tức! Ai phản xạ chậm nhất sẽ phải nhận 1 hình phạt.',
    action: 'pick_one',
  },
  {
    rank: '5',
    title: 'Anh Em',
    content:
      'Toàn bộ cánh mày râu trên bàn đồng loạt nâng ly chịu phạt cùng nhau — anh em cây khế có phạt cùng chia!',
    action: 'guys',
  },
  {
    rank: '6',
    title: 'Chị Em',
    content:
      'Hội chị em trên bàn đồng loạt nâng ly nhận phạt! Hôm nay không ai được đứng ngoài cuộc vui.',
    action: 'girls',
  },
  {
    rank: '7',
    title: 'Bầu Trời',
    content:
      'Cả bàn đồng loạt giơ ngón tay chỉ thẳng lên trời! Ai giơ chậm nhất hoặc quên giơ phải chịu ngay 1 hình phạt.',
    action: 'pick_one',
  },
  {
    rank: '8',
    title: 'Cạ Cứng',
    content:
      '{player} chọn ngay 1 người trên bàn làm Cạ Cứng trong 4 lượt tới: một người nhận phạt thì người kia tự động chịu phạt liên đới!',
    action: 'mate',
  },
  {
    rank: '9',
    title: 'Nối Từ',
    content:
      '{player} hô to 1 từ tiếng Việt 2 tiếng để cả bàn nối vòng theo chữ cuối — ai bí hoặc lặp từ quá 5 giây chịu phạt ngay!',
    action: 'pick_one',
  },
  {
    rank: '10',
    title: 'Chủ Đề',
    content:
      '{player} chọn 1 chủ đề bất kỳ (VD: hãng xe, món nhậu, lý do chia tay...) và xoay vòng kể tên — ai khựng lại hoặc nói trùng sẽ chịu phạt!',
    action: 'pick_one',
  },
  {
    rank: 'J',
    title: 'Luật Vua',
    content:
      '{player} trở thành Vua Tạm Thời và đặt 1 luật mới ghim trên bàn suốt 5 lượt. Bất kỳ ai phạm luật lập tức nhận phạt!',
    action: 'new_rule',
  },
  {
    rank: 'Q',
    title: 'Thánh Hỏi',
    content:
      '{player} giữ danh hiệu Thánh Hỏi trong 3 lượt tới! Ai lỡ miệng trả lời trực tiếp câu hỏi của người này thay vì hỏi ngược lại sẽ bị phạt.',
    action: 'question_master',
  },
  {
    rank: 'K',
    title: 'Cốc Vua',
    content:
      'Lá K thứ 1–3: rót thêm một phần vào Cốc Vua giữa bàn. Nếu đây là lá K thứ 4, Cốc Vua phát nổ — {player} xử trọn Cốc Vua và khép lại ván đấu!',
    action: 'king_cup',
  },
]

export const JACK_SUGGESTED_RULES: string[] = [
  'Cấm dùng đại từ nhân xưng "Tao/Mày" và cấm gọi tên thật — lỡ miệng là phạt ngay.',
  'Trước khi uống hoặc nâng ly lên, bắt buộc phải chạm tay lên chóp mũi 1 cái.',
  'Ai lỡ miệng chêm bất kỳ từ tiếng Anh nào vào câu nói sẽ bị phạt tại chỗ.',
  'Cấm nói 3 từ "Không", "Uống", "Phạt" — vi phạm tự động nhận thêm 1 lượt phạt.',
  'Mọi người chỉ được phép cầm ly bằng tay không thuận cho đến khi hết hiệu lực.',
  'Ai cười thành tiếng khi người khác đang đọc bài sẽ phải chịu phạt chung.',
  'Trước khi nói bất cứ câu gì, phải mở đầu bằng cụm "Báo cáo sếp...".',
  'Cấm nhìn thẳng vào mắt người ngồi bên phải mình — chạm ánh mắt là dính phạt.',
  'Ai lén check điện thoại hoặc lướt tin nhắn khi không phải lượt mình bị phạt ngay.',
  'Khi nói chuyện với bất kỳ ai trên bàn, phải xưng "Em" và gọi đối phương là "Đại ca".',
  'Không được chống cằm hay khoanh tay trước ngực — ai quên tư thế là nhận phạt.',
  'Mỗi lần có người bị phạt, cả bàn phải đồng thanh hô "Chúc mừng!" kèm vỗ tay 3 cái.',
]

interface KingsCupRankMeta {
  type: CardType
  intensity: 1 | 2 | 3
  penaltyWeight: 1 | 2 | 3
  functionEffect?: FunctionEffect
  durationTurns?: number
  timerSeconds?: number
}

const RANK_META: Record<CardRank, KingsCupRankMeta> = {
  A: { type: 'group', intensity: 3, penaltyWeight: 2 },
  '2': { type: 'dare', intensity: 1, penaltyWeight: 1 },
  '3': { type: 'dare', intensity: 1, penaltyWeight: 1 },
  '4': { type: 'dare', intensity: 1, penaltyWeight: 1 },
  '5': { type: 'group', intensity: 2, penaltyWeight: 1 },
  '6': { type: 'group', intensity: 2, penaltyWeight: 1 },
  '7': { type: 'dare', intensity: 1, penaltyWeight: 1 },
  '8': {
    type: 'function',
    intensity: 3,
    penaltyWeight: 1,
    functionEffect: 'soulmate',
    durationTurns: 4,
  },
  '9': { type: 'dare', intensity: 2, penaltyWeight: 1, timerSeconds: 5 },
  '10': { type: 'dare', intensity: 2, penaltyWeight: 1 },
  J: { type: 'global_rule', intensity: 3, penaltyWeight: 2, durationTurns: 5 },
  Q: { type: 'global_rule', intensity: 2, penaltyWeight: 1, durationTurns: 3 },
  K: { type: 'dare', intensity: 3, penaltyWeight: 3 },
}

export function buildKingsCupDeck(
  customRules?: Partial<Record<CardRank, Pick<KingsCupRuleConfig, 'title' | 'content'>>>,
): Card[] {
  const deck: Card[] = []

  for (const rule of DEFAULT_KINGS_CUP_RULES) {
    const meta = RANK_META[rule.rank]
    const override = customRules?.[rule.rank]
    const title = override?.title?.trim() || rule.title
    const content = override?.content?.trim() || rule.content

    for (const suit of SUIT_ORDER) {
      deck.push({
        id: `kc-${rule.rank}-${suit}`,
        type: meta.type,
        vibe: 'party',
        intensity: meta.intensity,
        title,
        content,
        penaltyWeight: meta.penaltyWeight,
        ...(meta.timerSeconds !== undefined ? { timerSeconds: meta.timerSeconds } : {}),
        ...(meta.durationTurns !== undefined ? { durationTurns: meta.durationTurns } : {}),
        ...(meta.functionEffect !== undefined ? { functionEffect: meta.functionEffect } : {}),
        suit,
        rank: rule.rank,
        kingsCupAction: rule.action,
      })
    }
  }

  return deck
}
