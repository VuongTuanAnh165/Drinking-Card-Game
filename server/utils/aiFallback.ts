import { randomUUID } from 'node:crypto'
import { GoogleGenAI, ThinkingLevel } from '@google/genai'
import {
  AiGeneratedCardsArraySchema,
  CardSchema,
  unwrapKnownPlayerNameTags,
} from '#shared/schemas/gameSchemas'
import type { Card, CardType, VibeLevel } from '#shared/types/game'
import { DECKS_BY_VIBE, isCardCompatibleWithContext } from '~~/app/data/decks'

export type AiSource = 'gemini' | 'groq' | 'openrouter'
export type AiPurpose = 'opening' | 'director' | 'hot_card' | 'studio'
export type AiTableMode = 'local' | 'online_room' | 'online_video'

export interface AiPlayerProfile {
  name: string
  gender?: 'male' | 'female' | 'other'
  personaTags?: string[]
  secretNote?: string
  isNonAlcohol?: boolean
}

export interface AiRequest {
  purpose: AiPurpose
  vibe: VibeLevel
  prompt: string
  playerNames?: string[]
  players?: AiPlayerProfile[]
  tableMode?: AiTableMode
  count: number
}

/** One step of the cascade: returns the provider's raw text (JSON expected). Injectable so tests never hit the network. */
export interface AiProviderStep {
  name: string
  source: AiSource
  timeoutMs: number
  call: (messages: { system: string; user: string }, signal: AbortSignal) => Promise<string>
}

export interface AiKeys {
  geminiApiKey: string
  geminiModel: string
  groqApiKey: string
  openrouterApiKey: string
}

export const GEMINI_LITE_MODEL = 'gemini-3.5-flash-lite'
/** Default cascade budget; full 3-Act `director` screenplays (18-24 cards) get a larger 14s budget on Vercel. */
export const AI_BUDGET_MS = 6500
export const AI_DIRECTOR_BUDGET_MS = 14_000
const MIN_STEP_MS = 400

function openAiCompatible(url: string, apiKey: string, model: string, extra: Record<string, unknown>): AiProviderStep['call'] {
  return async ({ system, user }, signal) => {
    const res = await fetch(url, {
      method: 'POST',
      signal,
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        temperature: 0.92,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
        ...extra,
      }),
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const data: unknown = await res.json()
    const content =
      typeof data === 'object' && data !== null && 'choices' in data && Array.isArray(data.choices)
        ? (data.choices[0] as { message?: { content?: unknown } } | undefined)?.message?.content
        : undefined
    if (typeof content !== 'string') throw new Error('Phản hồi không có nội dung')
    return content
  }
}

function gemini(apiKey: string, model: string): AiProviderStep['call'] {
  // Gemini 3.x models default to multi-second thinking; LOW keeps wit sharp while cutting latency ~60%
  const useLowThinking = /gemini-3/i.test(model) && !/lite/i.test(model)
  return async ({ system, user }, signal) => {
    const res = await new GoogleGenAI({ apiKey }).models.generateContent({
      model,
      contents: user,
      config: {
        systemInstruction: system,
        responseMimeType: 'application/json',
        temperature: 0.92,
        ...(useLowThinking ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {}),
        abortSignal: signal,
      },
    })
    return res.text ?? ''
  }
}

/** Steps [1]–[5] of spec 2.2, in order; providers without a key are skipped. */
export function buildProviderSteps(keys: AiKeys, purpose?: AiPurpose): AiProviderStep[] {
  const isDirector = purpose === 'director'
  const budget = isDirector ? AI_DIRECTOR_BUDGET_MS : AI_BUDGET_MS
  const steps: AiProviderStep[] = []
  if (keys.geminiApiKey) {
    const primary = keys.geminiModel || 'gemini-3.8-flash'
    steps.push({
      name: primary,
      source: 'gemini',
      timeoutMs: isDirector ? 7500 : 4500,
      call: gemini(keys.geminiApiKey, primary),
    })
    steps.push({
      name: GEMINI_LITE_MODEL,
      source: 'gemini',
      timeoutMs: isDirector ? 3800 : 1200,
      call: gemini(keys.geminiApiKey, GEMINI_LITE_MODEL),
    })
  }
  if (keys.groqApiKey) {
    const groqUrl = 'https://api.groq.com/openai/v1/chat/completions'
    const groqExtra = { response_format: { type: 'json_object' }, reasoning_effort: 'low' }
    steps.push({
      name: 'openai/gpt-oss-120b',
      source: 'groq',
      timeoutMs: isDirector ? 6000 : 3500,
      call: openAiCompatible(groqUrl, keys.groqApiKey, 'openai/gpt-oss-120b', groqExtra),
    })
    steps.push({
      name: 'openai/gpt-oss-20b',
      source: 'groq',
      timeoutMs: isDirector ? 4000 : 2500,
      call: openAiCompatible(groqUrl, keys.groqApiKey, 'openai/gpt-oss-20b', groqExtra),
    })
  }
  if (keys.openrouterApiKey) {
    steps.push({
      name: 'openrouter/free',
      source: 'openrouter',
      timeoutMs: budget,
      call: openAiCompatible('https://openrouter.ai/api/v1/chat/completions', keys.openrouterApiKey, 'openrouter/free', {}),
    })
  }
  return steps
}

const VIBE_GUIDE: Record<VibeLevel, string> = {
  chill: 'Chill Sắc Sảo: làm quen thông minh, bóc nhẹ thói quen ngầm, kèo chọn 1 trong 2 gây tò mò — tuyệt đối KHÔNG hỏi nhạt kiểu ăn uống/báo thức.',
  party: 'Party Bùng Nổ: lầy lội, bóc phốt bạn thân, cược tâm lý 1-2-3, phone-roulette, gài bẫy ngôn từ khiến cả bàn cười nghiêng ngả.',
  couple: 'Couple Sâu & Cuốn: thả thính, thử độ hiểu ý, ghen ngầm, những câu hỏi chạm đúng rung động hoặc góc khuất tình cảm.',
  spicy_18: 'Spicy 18+ Táo Bạo: quyến rũ, đỏ mặt, mập mờ, tình cũ/situationship tinh tế. TUYỆT ĐỐI không thô tục, không từ ngữ khiêu dâm.',
}

const SYSTEM_PROMPT = [
  'Bạn là Đạo Diễn Bàn Tiệc ("Showrunner") sắc sảo bậc nhất Việt Nam, thiết kế kịch bản thẻ bài cho game "LẬT KÈO".',
  'MỤC TIÊU TỐI THƯỢNG: Mỗi lá bài lật lên phải tạo tiếng "Ồ!", tiếng cười phá lên hoặc sự im lặng hồi hộp — đặt người chơi vào thế TIẾN THOÁI LƯỠNG NAN (khai thật chuyện nhạy cảm / chỉ mặt điểm tên / đưa bằng chứng sống — hoặc chịu phạt!).',
  'TUYỆT ĐỐI CẤM các câu hỏi/thử thách nhạt nhẽo kiểu khảo sát học sinh (cấm hỏi trà sữa, món ăn yêu thích, đặt mấy báo thức, đứng co 1 chân, hát vu vơ lệch chủ đề).',
  'CÁCH DÙNG TÊN & BIẾN:',
  '- Nếu đề bài có danh sách người chơi cụ thể: HÃY GỌI THẲNG TÊN THẬT (viết tên trần như Tuấn, Hà — KHÔNG bọc ngoặc nhọn quanh tên thật) ở ~55% số lá để đánh thẳng vào hồ sơ/tâm lý của họ; ~45% số lá còn lại dùng biến động {player} (người đang bốc), {nextPlayer}, {randomPlayer}, {oppositeGender} (chỉ dùng đúng 4 biến ngoặc nhọn này, cấm tự chế biến khác).',
  '- Nếu có "Mật báo ẩn danh": hãy chế thành kèo "Có nguồn tin mật báo rằng..." hoặc câu hỏi gài trúng tim đen, TUYỆT ĐỐI KHÔNG tiết lộ ai là người mật báo.',
  'AN TOÀN: Không miệt thị ngoại hình, vùng miền, tôn giáo; không xúi giục hành vi nguy hiểm hay ép uống quá sức.',
  'ĐỊNH DẠNG TRẢ VỀ: DUY NHẤT JSON {"cards":[...]}. Mỗi phần tử gồm:',
  '- "type": "truth" | "dare" | "group" | "duel" | "global_rule" | "time_bomb"',
  '- "intensity": 1 (Châm ngòi) | 2 (Gài bẫy & Va chạm) | 3 (Cao trào Lật Kèo)',
  '- "penaltyWeight": 1 | 2 | 3 (tương ứng độ gắt của kèo)',
  '- "title": Tiêu đề giật gân, đắt giá (<= 45 ký tự)',
  '- "content": Nội dung rõ luật thắng/thua ngay trong 1 lần đọc (35–220 ký tự)',
  '- Tùy chọn: "timerSeconds" (10–45, bắt buộc với time_bomb), "requiresVote" (true nếu cần bàn chấm điểm thực hiện), "durationTurns" (4–6 cho global_rule).',
].join('\n')

function genderLabel(g?: AiPlayerProfile['gender']): string {
  if (g === 'male') return 'Nam'
  if (g === 'female') return 'Nữ'
  return 'Khác/Ẩn'
}

function collectKnownNames(req: AiRequest): string[] {
  const fromProfiles = req.players?.map((p) => p.name.trim()).filter(Boolean) ?? []
  const fromNames = req.playerNames?.map((n) => n.trim()).filter(Boolean) ?? []
  return [...new Set([...fromProfiles, ...fromNames])]
}

export function buildUserPrompt(req: AiRequest): string {
  const names = collectKnownNames(req)
  const playerCount = req.players?.length || names.length
  const isRemote = req.tableMode === 'online_video'
  // In a room each note comes from one phone: naming its seat would let the AI give the informant away
  const isSharedPhone = !req.tableMode || req.tableMode === 'local'

  const lines: string[] = [`Vibe chủ đạo: ${VIBE_GUIDE[req.vibe]}`]

  if (req.players && req.players.length > 0) {
    lines.push(`HỒ SƠ NHÂN VẬT TẠI BÀN (${req.players.length} người):`)
    req.players.forEach((p, idx) => {
      const tags = p.personaTags?.length ? ` | Trạng thái: ${p.personaTags.join(', ')}` : ''
      const note = isSharedPhone && p.secretNote?.trim() ? ` | Ghi chú drama: "${p.secretNote.trim()}"` : ''
      const drink = p.isNonAlcohol ? ' | Hệ phạt không cồn' : ''
      lines.push(`  ${idx + 1}. ${p.name} (${genderLabel(p.gender)}${tags}${drink})${note}`)
    })
    const tips = isSharedPhone ? [] : req.players.map((p) => p.secretNote?.trim()).filter((t): t is string => Boolean(t))
    if (tips.length > 0) {
      // Sorted by text, so the list order does not reveal the seats
      lines.push('MẬT BÁO ẨN DANH (không rõ ai gửi):', ...tips.sort().map((t) => `  - "${t}"`))
    }
  } else if (names.length > 0) {
    lines.push(`Người chơi trên bàn (${names.length} người): ${names.join(', ')}.`)
  }

  if (playerCount === 2) {
    lines.push(
      'QUY TẮC BẮT BUỘC BÀN 2 NGƯỜI (1 ĐẤU 1): Thiết kế 100% cho màn đấu trí / tâm sự tay đôi giữa đúng 2 người này! CẤM viết kiểu "cả nhóm bình chọn nhiều phiếu nhất", "mọi người quanh bàn". Thẻ "group" phải viết thành kèo "Đếm 1-2-3 cả hai đồng thanh hô đáp án / giơ số ngón tay đoán ý nhau".',
    )
  } else if (playerCount >= 3) {
    lines.push(
      `QUY TẮC BÀN ${playerCount} NGƯỜI: Tận dụng tối đa kèo chỉ mặt điểm tên, liên minh tạm thời, cược xem ai đoán đúng phản ứng của người kia, và bỏ phiếu phán xử.`,
    )
  }

  if (isRemote) {
    lines.push(
      'BỐI CẢNH CHƠI ONLINE QUA MÀN HÌNH / VIDEO CALL: Mỗi người ngồi một nơi khác nhau! TUYỆT ĐỐI CẤM các thử thách chạm tay, ôm, chuyền 1 chiếc điện thoại vật lý hay đi quanh quán. Mọi thẻ dare/duel/group phải thực hiện cực vui qua CAMERA & MIC (giơ màn hình điện thoại trước Cam 5s, nhìn thẳng Cam không cười 15s, đếm 1-2-3 giơ ngón tay trước Cam, bật loa đọc tin nhắn/ghi âm).',
    )
  }

  if (req.purpose === 'hot_card') {
    lines.push(
      `TÌNH HUỐNG NÓNG VỪA XẢY RA: "${req.prompt}". Hãy đẻ đúng 1 thẻ "Kèo Nóng" (intensity 2 hoặc 3) cà khịa trực diện tình huống này ngay lượt kế tiếp!`,
    )
  } else if (req.purpose === 'director') {
    const [act1, act2, act3] = actQuotas(req.count)
    lines.push(
      `KỊCH BẢN / BỐI CẢNH CHỦ ĐẠO: "${req.prompt}".`,
      `Hãy đạo diễn trọn bộ ${req.count} lá bài ĐỘC BẢN theo đúng TRÌNH TỰ 3 HỒI KỊCH TÍNH:`,
      `- HỒI 1 (${act1} lá đầu, intensity=1, penaltyWeight=1): Châm ngòi sắc sảo đúng vào câu chuyện trên (cấm câu nhạt!), BẮT BUỘC cài 1–2 lá "global_rule" (durationTurns 4–6) cấm từ khóa hoặc gài thói quen đánh thẳng vào tâm lý nhân vật.`,
      `- HỒI 2 (${act2} lá giữa, intensity=2, penaltyWeight=2): Đẩy cao va chạm bằng kèo Khó Xử (truth), Thử thách thực chiến (dare), Đấu trí 1-1 (duel), Bom đếm ngược đúng chủ đề (time_bomb) và khui khéo các mật báo ẩn danh.`,
      `- HỒI 3 (${act3} lá cuối, intensity=3, penaltyWeight=3): Cao trào Lật Kèo — những câu hỏi chạm đáy tim đen, bằng chứng điện thoại, lời thật lòng chưa từng dám nói hoặc kèo lật thế cờ gay cấn nhất!`,
    )
  } else {
    lines.push(
      `BỐI CẢNH / CÂU CHUYỆN CỦA NHÓM: "${req.prompt}". Hãy chế ${req.count} lá bài khác nhau, đa dạng cả 6 loại thẻ (có ít nhất 1 global_rule gài bẫy đúng chủ đề), chia đều 3 mức intensity 1-2-3 và ăn khớp sâu sắc với bối cảnh trên.`,
    )
  }

  return lines.join('\n')
}

/** Tolerates ```json fences and chatter around the JSON; accepts a bare array or {"cards": [...]}. */
export function extractCardArray(raw: string): unknown[] | null {
  const text = raw.replace(/```(?:json)?/gi, '').trim()
  const tryParse = (s: string): unknown => {
    try {
      return JSON.parse(s)
    } catch {
      return undefined
    }
  }
  let parsed = tryParse(text)
  if (parsed === undefined) {
    const start = text.search(/[[{]/)
    const end = Math.max(text.lastIndexOf(']'), text.lastIndexOf('}'))
    if (start < 0 || end <= start) return null
    parsed = tryParse(text.slice(start, end + 1))
  }
  if (Array.isArray(parsed)) return parsed
  if (typeof parsed === 'object' && parsed !== null && 'cards' in parsed && Array.isArray(parsed.cards)) return parsed.cards
  return null
}

const AI_CARD_TYPES = new Set<CardType>(['truth', 'dare', 'group', 'duel', 'global_rule', 'time_bomb'])

function clampInt(value: unknown, min: number, max: number): number | undefined {
  const n = typeof value === 'string' ? Number(value) : value
  return typeof n === 'number' && Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : undefined
}

export interface SanitizeAiOptions {
  knownPlayerNames?: readonly string[]
}

/**
 * Step [6]: whitelists fields, unwraps accidental `{RealPlayerName}` braces, assigns fresh ids/vibe/isAiGenerated,
 * then CardSchema sanitizes text, strips unknown {tags} and rejects profanity per card.
 */
export function sanitizeAiCards(
  raw: string,
  vibe: VibeLevel,
  count: number,
  minCards: number,
  opts: SanitizeAiOptions = {},
): Card[] | null {
  const items = extractCardArray(raw)
  if (!items) return null
  const knownNames = opts.knownPlayerNames ?? []
  const seen = new Set<string>()
  const cards: Card[] = []
  for (const item of items) {
    if (typeof item !== 'object' || item === null) continue
    const r = item as Record<string, unknown>
    const type = typeof r.type === 'string' ? (r.type.trim() as CardType) : undefined
    if (!type || !AI_CARD_TYPES.has(type)) continue
    const intensity = (clampInt(r.intensity, 1, 3) ?? 2) as 1 | 2 | 3
    const penaltyWeight = (clampInt(r.penaltyWeight, 1, 3) ?? intensity) as 1 | 2 | 3
    const timerSeconds = clampInt(r.timerSeconds, 5, 90) ?? (type === 'time_bomb' ? 30 : undefined)
    const durationTurns = clampInt(r.durationTurns, 1, 10) ?? (type === 'global_rule' ? 4 : undefined)
    const rawTitle = typeof r.title === 'string' ? unwrapKnownPlayerNameTags(r.title, knownNames) : r.title
    const rawContent = typeof r.content === 'string' ? unwrapKnownPlayerNameTags(r.content, knownNames) : r.content
    const parsed = CardSchema.safeParse({
      id: `ai-${randomUUID()}`,
      type,
      vibe,
      intensity,
      penaltyWeight,
      title: rawTitle,
      content: rawContent,
      ...(timerSeconds ? { timerSeconds } : {}),
      ...(r.requiresVote === true ? { requiresVote: true } : {}),
      ...(type === 'global_rule' && durationTurns ? { durationTurns } : {}),
      isAiGenerated: true,
    })
    if (!parsed.success) continue
    const key = parsed.data.content.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    cards.push(parsed.data)
    if (cards.length >= count) break
  }
  if (cards.length < minCards) return null
  const final = AiGeneratedCardsArraySchema.safeParse(cards)
  return final.success ? final.data : null
}

function tokenize(text: string): string[] {
  return text
    .normalize('NFC')
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length >= 2)
}

/** Whole phrases, not lone syllables: "đi", "làm" or "lại" appear in almost every prompt and card. */
const TOPIC_CLUSTERS: ReadonlyArray<readonly string[]> = [
  ['chia tay', 'thất tình', 'người yêu cũ', 'tình cũ', 'người cũ', 'ex', 'lụy', 'quay lại với', 'kỷ niệm', 'mối tình'],
  ['crush', 'thả thính', 'mập mờ', 'tán tỉnh', 'rung động', 'hẹn hò', 'bật đèn xanh', 'ánh mắt', 'người yêu'],
  ['sếp', 'công ty', 'đồng nghiệp', 'deadline', 'lương', 'nghỉ phép', 'văn phòng', 'team building', 'đi làm'],
  ['tiền', 'nợ', 'vay', 'cháy túi', 'giỏ hàng', 'chốt đơn', 'khao', 'chuyển khoản'],
  ['bóc phốt', 'bí mật', 'lươn lẹo', 'tật xấu', 'nhóm chat', 'tin nhắn', 'ảnh dìm', 'nói dối'],
]

function hasPhrase(words: readonly string[], phrase: string): boolean {
  return ` ${words.join(' ')} `.includes(` ${phrase} `)
}

export interface StaticMatchOptions {
  playerCount?: number
  isRemote?: boolean
  preserveArc?: boolean
}

/** Cards per act of a `director` screenplay, shared by the AI prompt and the static fallback. */
function actQuotas(count: number): [number, number, number] {
  const act1 = Math.max(3, Math.round(count * 0.25))
  const act3 = Math.max(4, Math.round(count * 0.3))
  return [act1, Math.max(4, count - act1 - act3), act3]
}

/** Round-robin across card types so the pick stays varied. */
function dealByType(cards: readonly Card[], count: number): Card[] {
  const byType = new Map<CardType, Card[]>()
  for (const card of cards) byType.set(card.type, [...(byType.get(card.type) ?? []), card])
  const picked: Card[] = []
  while (picked.length < count && byType.size > 0) {
    for (const [type, queue] of byType) {
      const next = queue.shift()
      if (next) picked.push(next)
      if (queue.length === 0) byType.delete(type)
      if (picked.length >= count) break
    }
  }
  return picked
}

/**
 * Step [7]: never fails (may return fewer than `count` when the context leaves fewer cards). Ranks the vibe's context-compatible static cards by direct + topic-synonym overlap
 * with the prompt (ties random), then deals round-robin across card types so the pick stays varied.
 */
export function staticSmartMatch(
  vibe: VibeLevel,
  prompt: string,
  count: number,
  rand: () => number = Math.random,
  opts: StaticMatchOptions = {},
): Card[] {
  const promptWords = tokenize(prompt)
  const topics = TOPIC_CLUSTERS.filter((cluster) => cluster.some((phrase) => hasPhrase(promptWords, phrase))).flat()
  const pool = DECKS_BY_VIBE[vibe].filter((card) =>
    isCardCompatibleWithContext(card, { playerCount: opts.playerCount, isRemote: opts.isRemote }),
  )

  const ranked = pool
    .map((card) => {
      const cardWords = tokenize(`${card.title} ${card.content}`)
      const direct = new Set(cardWords.filter((w) => promptWords.includes(w))).size
      const score = direct + 3 * topics.filter((phrase) => hasPhrase(cardWords, phrase)).length
      return { card, score, tie: rand() }
    })
    .sort((a, b) => b.score - a.score || a.tie - b.tie)

  const cards = ranked.map((entry) => entry.card)
  if (!opts.preserveArc) return dealByType(cards, count)

  const [act1, act2, act3] = actQuotas(count)
  const arc = [act1, act2, act3].flatMap((quota, i) => dealByType(cards.filter((c) => c.intensity === i + 1), quota))
  const extra = dealByType(cards.filter((c) => !arc.includes(c)), count - arc.length)
  return [...arc, ...extra].sort((a, b) => a.intensity - b.intensity)
}

export function minValidCards(req: AiRequest): number {
  return req.purpose === 'hot_card' ? 1 : Math.ceil(req.count * 0.6)
}

/** Full 7-step cascade. Every provider gets min(own timeout, budget left) via AbortController. */
export async function runAiCascade(
  req: AiRequest,
  steps: readonly AiProviderStep[],
  opts: { budgetMs?: number; now?: () => number; log?: (msg: string) => void } = {},
): Promise<{ cards: Card[]; source: AiSource | 'static' }> {
  const now = opts.now ?? Date.now
  const defaultBudget = req.purpose === 'director' ? AI_DIRECTOR_BUDGET_MS : AI_BUDGET_MS
  const deadline = now() + (opts.budgetMs ?? defaultBudget)
  const messages = { system: SYSTEM_PROMPT, user: buildUserPrompt(req) }
  const knownNames = collectKnownNames(req)
  const playerCount = req.players?.length || knownNames.length || undefined
  const isRemote = req.tableMode === 'online_video'

  for (const step of steps) {
    const left = deadline - now()
    if (left < MIN_STEP_MS) break
    const timeout = Math.min(step.timeoutMs, left)
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeout)
    try {
      const timedOut = new Promise<never>((_, reject) => {
        controller.signal.addEventListener('abort', () => reject(new Error('timeout')))
      })
      const raw = await Promise.race([timedOut, step.call(messages, controller.signal)])
      const cards = sanitizeAiCards(raw, req.vibe, req.count, minValidCards(req), {
        knownPlayerNames: knownNames,
      })
      if (cards) return { cards, source: step.source }
      opts.log?.(`[ai] ${step.name}: JSON/thẻ không hợp lệ`)
    } catch (err) {
      opts.log?.(`[ai] ${step.name}: ${err instanceof Error ? err.message : 'lỗi'}`)
    } finally {
      clearTimeout(timer)
    }
  }

  const secretContext = req.players
    ?.map((p) => `${p.personaTags?.join(' ') ?? ''} ${p.secretNote ?? ''}`)
    .join(' ') ?? ''
  return {
    cards: staticSmartMatch(req.vibe, `${req.prompt} ${secretContext}`, req.count, Math.random, {
      playerCount,
      isRemote,
      preserveArc: req.purpose === 'director',
    }),
    source: 'static',
  }
}
