import { z } from 'zod'
import { ROOM_CODE_REGEX } from '../utils/room'

export const ALLOWED_CARD_TAGS = ['player', 'nextPlayer', 'randomPlayer', 'oppositeGender'] as const

const TAG_NORMALIZATION_MAP: Record<string, (typeof ALLOWED_CARD_TAGS)[number]> = {
  player: 'player',
  nextplayer: 'nextPlayer',
  next_player: 'nextPlayer',
  randomplayer: 'randomPlayer',
  random_player: 'randomPlayer',
  oppositegender: 'oppositeGender',
  opposite_gender: 'oppositeGender',
}

const EXPLICIT_OR_PROFANE_PATTERNS: RegExp[] = [
  /(?<![\p{L}\p{N}_])(địt|đụ|lồn|cặc|buồi|dái|đéo|vãi\s*lồn|vãi\s*cặc|đm|đmm|vcl|vl|cc)(?![\p{L}\p{N}_])/iu,
  /(?<![\p{L}\p{N}_])(hiếp\s*dâm|cưỡng\s*hiếp|ấu\s*dâm|loạn\s*luân|kích\s*dục|khiêu\s*dâm)(?![\p{L}\p{N}_])/iu,
  /(?<![\p{L}\p{N}_])(porn|pornography|hentai|blowjob|handjob|rape|incest|masturbat\w*|orgasm|nude\s*pic|dick\s*pic)(?![\p{L}\p{N}_])/iu,
  /(?<![\p{L}\p{N}_])(khỏa\s*thân|lột\s*đồ|cởi\s*truồng|quan\s*hệ\s*tình\s*dục|làm\s*tình|chịch|xoạc|nứng)(?![\p{L}\p{N}_])/iu,
]

/**
 * Checks whether Vietnamese/English card text contains explicit sexual or vulgar profanity.
 */
export function containsProfanityOrExplicit(text: string): boolean {
  const normalized = text.normalize('NFC').trim()
  if (!normalized) return false
  return EXPLICIT_OR_PROFANE_PATTERNS.some((pattern) => pattern.test(normalized))
}

/**
 * Sanitizes card text: removes HTML/control chars, collapses whitespace, and normalizes
 * dynamic player placeholder tags so only supported `{player}`, `{nextPlayer}`,
 * `{randomPlayer}`, `{oppositeGender}` tags remain.
 */
export function sanitizeVietnameseCardText(raw: string): string {
  const sentinelPrefix = '__LATKEO_TAG_'
  const sentinels: string[] = []

  const withSentinels = raw
    .normalize('NFC')
    .replace(/<[^>]*>/g, '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\{([^{}]+)\}/g, (_match, inner: string) => {
      const key = inner.trim().toLowerCase()
      const canonical = TAG_NORMALIZATION_MAP[key]
      if (!canonical) return ''
      const index = sentinels.push(`{${canonical}}`) - 1
      return `${sentinelPrefix}${index}__`
    })
    .replace(/[{}]/g, '')

  const collapsed = withSentinels.replace(/\s+/g, ' ').trim()

  return collapsed.replace(new RegExp(`${sentinelPrefix}(\\d+)__`, 'g'), (_m, idxStr: string) => {
    const idx = Number(idxStr)
    return sentinels[idx] ?? ''
  })
}

/**
 * Unwraps `{RealName}` -> `RealName` when an AI model accidentally wraps a known player's real name
 * in curly braces, while leaving unknown `{hacker}` tags intact so `sanitizeVietnameseCardText` strips them.
 */
export function unwrapKnownPlayerNameTags(raw: string, knownPlayerNames: readonly string[] = []): string {
  if (!knownPlayerNames.length) return raw
  const lookup = new Map<string, string>()
  for (const name of knownPlayerNames) {
    const clean = name.normalize('NFC').trim()
    if (clean) lookup.set(clean.toLowerCase(), clean)
  }
  if (lookup.size === 0) return raw
  return raw.replace(/\{([^{}]+)\}/g, (full, inner: string) => {
    const key = inner.normalize('NFC').trim().toLowerCase()
    if (key in TAG_NORMALIZATION_MAP) return full
    const matchedName = lookup.get(key)
    return matchedName ?? full
  })
}

export const TableTypeSchema = z.enum(['deck', 'kings_cup'], {
  error: 'Kiểu bàn chơi không hợp lệ.',
})

export const DeckFilterSchema = z.enum(['classic', 'truth_or_drink', 'do_or_drink'], {
  error: 'Bộ lọc lối chơi không hợp lệ.',
})

export const VibeLevelSchema = z.enum(['chill', 'party', 'couple', 'spicy_18'], {
  error: 'Cấp độ Vibe không hợp lệ.',
})

export const PenaltyTypeSchema = z.enum(
  ['alcohol_25', 'alcohol_50', 'alcohol_100', 'non_alcohol', 'dare_penalty'],
  { error: 'Hình phạt mặc định không hợp lệ.' },
)

export const CardTypeSchema = z.enum(
  ['truth', 'dare', 'function', 'global_rule', 'group', 'duel', 'time_bomb'],
  { error: 'Loại thẻ bài không hợp lệ.' },
)

export const FunctionEffectSchema = z.enum(['shield', 'reverse', 'soulmate'])
export const CardSuitSchema = z.enum(['spades', 'hearts', 'diamonds', 'clubs'])
export const CardRankSchema = z.enum([
  'A',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  '10',
  'J',
  'Q',
  'K',
])
export const KingsCupActionSchema = z.enum([
  'everyone',
  'pick_one',
  'self',
  'guys',
  'girls',
  'mate',
  'new_rule',
  'question_master',
  'king_cup',
])

const SafeTextSchema = z
  .string()
  .transform((val) => sanitizeVietnameseCardText(val))
  .refine((val) => !containsProfanityOrExplicit(val), {
    message: 'Nội dung chứa từ ngữ thô tục hoặc nhạy cảm không phù hợp.',
  })

export const CardSchema = z.object({
  id: z.string().trim().min(1, 'Thiếu mã thẻ.').max(80, 'Mã thẻ quá dài.'),
  type: CardTypeSchema,
  vibe: VibeLevelSchema,
  intensity: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  title: SafeTextSchema.pipe(
    z.string().min(1, 'Tiêu đề thẻ không được để trống.').max(60, 'Tiêu đề thẻ tối đa 60 ký tự.'),
  ),
  content: SafeTextSchema.pipe(
    z
      .string()
      .min(5, 'Nội dung thẻ phải có ít nhất 5 ký tự.')
      .max(250, 'Nội dung thẻ tối đa 250 ký tự.'),
  ),
  penaltyWeight: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
  requiresVote: z.boolean().optional(),
  timerSeconds: z.number().int().min(3).max(120).optional(),
  durationTurns: z.number().int().min(1).max(10).optional(),
  functionEffect: FunctionEffectSchema.optional(),
  isAiGenerated: z.boolean().optional(),
  minPlayers: z.number().int().min(2).max(16).optional(),
  inPersonOnly: z.boolean().optional(),
  suit: CardSuitSchema.optional(),
  rank: CardRankSchema.optional(),
  kingsCupAction: KingsCupActionSchema.optional(),
})

export const CustomDeckImportSchema = z.object({
  id: z.string().trim().min(1).max(80).optional(),
  shareCode: z
    .string()
    .trim()
    .regex(ROOM_CODE_REGEX, 'Mã chia sẻ phải gồm 6 ký tự hợp lệ.')
    .optional(),
  sharedAt: z.number().int().nonnegative().optional(),
  sharedHash: z.string().trim().max(16).optional(),
  name: SafeTextSchema.pipe(
    z
      .string()
      .min(2, 'Tên bộ bài phải có ít nhất 2 ký tự.')
      .max(50, 'Tên bộ bài tối đa 50 ký tự.'),
  ),
  description: SafeTextSchema.pipe(
    z.string().max(160, 'Mô tả bộ bài tối đa 160 ký tự.'),
  ).default(''),
  vibe: VibeLevelSchema,
  cards: z
    .array(CardSchema)
    .min(1, 'Bộ bài phải có ít nhất 1 lá.')
    .max(60, 'Bộ bài tối đa 60 lá.'),
  createdAt: z.number().int().nonnegative().optional(),
}).strict()

export const HostProfileInputSchema = z.object({
  name: SafeTextSchema.pipe(
    z.string().min(1, 'Vui lòng nhập tên hiển thị.').max(24, 'Tên tối đa 24 ký tự.'),
  ),
  avatar: z.string().trim().min(1, 'Vui lòng chọn avatar.').max(32),
  gender: z.enum(['male', 'female', 'other']).optional(),
  isNonAlcohol: z.boolean().default(false),
  customPenaltyText: SafeTextSchema.pipe(z.string().max(80)).optional(),
  personaTags: z
    .array(SafeTextSchema.pipe(z.string().min(1).max(36)))
    .max(3, 'Chọn tối đa 3 nhãn trạng thái.')
    .optional(),
  secretNote: SafeTextSchema.pipe(z.string().max(160, 'Mật báo tối đa 160 ký tự.')).optional(),
}).strict()

export const RoomConfigInputSchema = z.object({
  tableType: TableTypeSchema,
  deckFilter: DeckFilterSchema,
  vibe: VibeLevelSchema,
  deckSize: z.union([z.literal(25), z.literal(40), z.literal(60)]),
  defaultPenalty: PenaltyTypeSchema,
  useCustomDeckOnly: z.boolean().optional(),
  enableVideoCall: z.boolean().optional(),
  scenarioBrief: SafeTextSchema.pipe(z.string().max(500, 'Kịch bản bàn tối đa 500 ký tự.')).optional(),
  aiDirectorOnly: z.boolean().optional(),
  kingsCupCustomRules: z
    .partialRecord(
      CardRankSchema,
      z
        .object({
          title: SafeTextSchema.pipe(z.string().min(1).max(50)),
          content: SafeTextSchema.pipe(z.string().min(5).max(250)),
        })
        .strict(),
    )
    .optional(),
}).strict()

export const RoomCreateInputSchema = z.object({
  hostUid: z.string().trim().min(1, 'Thiếu thông tin định danh Host.').max(128),
  hostProfile: HostProfileInputSchema,
  config: RoomConfigInputSchema,
  customCards: z
    .array(CardSchema)
    .max(60, 'Tối đa 60 lá bài tự tạo trong một phòng.')
    .optional(),
  excludedCardIds: z
    .array(z.string().trim().min(1).max(80))
    .max(240, 'Lịch sử bài đã rút tối đa 240 lá.')
    .optional(),
}).strict()

export const AiPlayerProfileSchema = z.object({
  name: SafeTextSchema.pipe(z.string().min(1).max(24)),
  gender: z.enum(['male', 'female', 'other']).optional(),
  personaTags: z
    .array(SafeTextSchema.pipe(z.string().min(1).max(36)))
    .max(3)
    .optional(),
  secretNote: SafeTextSchema.pipe(z.string().max(160)).optional(),
  isNonAlcohol: z.boolean().optional(),
}).strict()

export const AiGenerateInputSchema = z.object({
  purpose: z.enum(['opening', 'director', 'hot_card', 'studio'], {
    error: 'Mục đích tạo bài AI không hợp lệ.',
  }),
  vibe: VibeLevelSchema,
  prompt: SafeTextSchema.pipe(
    z
      .string()
      .min(2, 'Vui lòng mô tả ngắn bối cảnh bàn tiệc.')
      .max(500, 'Mô tả bối cảnh tối đa 500 ký tự.'),
  ),
  playerNames: z
    .array(SafeTextSchema.pipe(z.string().min(1).max(24)))
    .max(16, 'Tối đa 16 tên người chơi.')
    .optional(),
  players: z
    .array(AiPlayerProfileSchema)
    .max(16, 'Tối đa 16 hồ sơ người chơi.')
    .optional(),
  tableMode: z.enum(['local', 'online_room', 'online_video']).optional(),
  count: z.number().int().min(1).max(24, 'Số lượng thẻ AI mỗi lần tối đa 24 lá.'),
  turnstileToken: z.string().trim().min(1, 'Thiếu xác thực Turnstile.').max(2048),
}).strict()

export const DeckShareInputSchema = z.object({
  name: SafeTextSchema.pipe(
    z
      .string()
      .min(2, 'Tên bộ bài phải có ít nhất 2 ký tự.')
      .max(50, 'Tên bộ bài tối đa 50 ký tự.'),
  ),
  description: SafeTextSchema.pipe(
    z.string().max(160, 'Mô tả bộ bài tối đa 160 ký tự.'),
  ).default(''),
  vibe: VibeLevelSchema,
  authorName: SafeTextSchema.pipe(
    z
      .string()
      .min(1, 'Vui lòng nhập tên tác giả.')
      .max(24, 'Tên tác giả tối đa 24 ký tự.'),
  ),
  cards: z
    .array(CardSchema)
    .min(1, 'Bộ bài phải có ít nhất 1 lá.')
    .max(60, 'Bộ bài chia sẻ tối đa 60 lá.'),
  turnstileToken: z.string().trim().min(1, 'Thiếu xác thực Turnstile.').max(2048),
}).strict()

export const AiGeneratedCardsArraySchema = z
  .array(CardSchema)
  .min(1, 'AI không trả về lá bài hợp lệ nào.')
  .max(25)

export const CallTokenInputSchema = z.object({
  roomCode: z.string().trim().regex(ROOM_CODE_REGEX, 'Mã phòng không hợp lệ.'),
  role: z.enum(['player', 'screen']).default('player'),
  preferFallback: z.boolean().optional(),
}).strict()

export const TtsSpeakInputSchema = z.object({
  text: SafeTextSchema.pipe(
    z
      .string()
      .min(3, 'Nội dung đọc quá ngắn.')
      .max(320, 'Nội dung đọc tối đa 320 ký tự.'),
  ),
}).strict()
