import { randomUUID } from 'node:crypto'
import { GoogleGenAI } from '@google/genai'
import { AiGeneratedCardsArraySchema, CardSchema } from '#shared/schemas/gameSchemas'
import type { Card, CardType, VibeLevel } from '#shared/types/game'
import { DECKS_BY_VIBE } from '~~/app/data/decks'

export type AiSource = 'gemini' | 'groq' | 'openrouter'
export type AiPurpose = 'opening' | 'hot_card' | 'studio'

export interface AiRequest {
  purpose: AiPurpose
  vibe: VibeLevel
  prompt: string
  playerNames?: string[]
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
/** Total time the cascade may spend on providers; with Turnstile + Firestore the API stays under 8s. */
export const AI_BUDGET_MS = 6500
const MIN_STEP_MS = 400

function openAiCompatible(url: string, apiKey: string, model: string, extra: Record<string, unknown>): AiProviderStep['call'] {
  return async ({ system, user }, signal) => {
    const res = await fetch(url, {
      method: 'POST',
      signal,
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        temperature: 0.9,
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
  return async ({ system, user }, signal) => {
    const res = await new GoogleGenAI({ apiKey }).models.generateContent({
      model,
      contents: user,
      config: { systemInstruction: system, responseMimeType: 'application/json', temperature: 0.9, abortSignal: signal },
    })
    return res.text ?? ''
  }
}

/** Steps [1]–[5] of spec 2.2, in order; providers without a key are skipped. */
export function buildProviderSteps(keys: AiKeys): AiProviderStep[] {
  const steps: AiProviderStep[] = []
  if (keys.geminiApiKey) {
    const primary = keys.geminiModel || 'gemini-3.8-flash'
    steps.push({ name: primary, source: 'gemini', timeoutMs: 4500, call: gemini(keys.geminiApiKey, primary) })
    steps.push({ name: GEMINI_LITE_MODEL, source: 'gemini', timeoutMs: 1200, call: gemini(keys.geminiApiKey, GEMINI_LITE_MODEL) })
  }
  if (keys.groqApiKey) {
    const groqUrl = 'https://api.groq.com/openai/v1/chat/completions'
    const groqExtra = { response_format: { type: 'json_object' }, reasoning_effort: 'low' }
    steps.push({ name: 'openai/gpt-oss-120b', source: 'groq', timeoutMs: 3500, call: openAiCompatible(groqUrl, keys.groqApiKey, 'openai/gpt-oss-120b', groqExtra) })
    steps.push({ name: 'openai/gpt-oss-20b', source: 'groq', timeoutMs: 2500, call: openAiCompatible(groqUrl, keys.groqApiKey, 'openai/gpt-oss-20b', groqExtra) })
  }
  if (keys.openrouterApiKey) {
    // Free router picks whichever free model is healthy; it gets whatever budget is left
    steps.push({
      name: 'openrouter/free',
      source: 'openrouter',
      timeoutMs: AI_BUDGET_MS,
      call: openAiCompatible('https://openrouter.ai/api/v1/chat/completions', keys.openrouterApiKey, 'openrouter/free', {}),
    })
  }
  return steps
}

const VIBE_GUIDE: Record<VibeLevel, string> = {
  chill: 'Chill: nhẹ nhàng, thân thiện, kỷ niệm, chuyện công sở/bạn bè, ai cũng chơi được.',
  party: 'Party: náo nhiệt, troll nhau, thử thách vận động, tốc độ, nhiều tương tác cả bàn.',
  couple: 'Couple: lãng mạn, thả thính, thấu hiểu nhau, chơi được cho 1 cặp lẫn nhiều cặp.',
  spicy_18: 'Spicy 18+: táo bạo, đỏ mặt vui vẻ, ẩn ý tinh tế. TUYỆT ĐỐI không thô tục, không khiêu dâm, không mô tả tình dục.',
}

const SYSTEM_PROMPT = [
  'Bạn là MC bàn nhậu/tiệc của người Việt, chế thẻ bài cho game "LẬT KÈO".',
  'Viết tiếng Việt tự nhiên, dí dỏm, đúng chất bàn tiệc Việt, ngắn gọn dễ đọc to.',
  'Không xúc phạm ngoại hình, vùng miền, tôn giáo, giới tính; không nguy hiểm, không ép uống quá mức.',
  'Chỉ dùng các biến {player} (người đang lượt), {nextPlayer}, {randomPlayer}, {oppositeGender}; không dùng biến khác, không ghi tên thật.',
  'Trả về DUY NHẤT JSON dạng {"cards":[...]}; mỗi thẻ có: "type" (truth | dare | group | duel | global_rule | time_bomb),',
  '"intensity" (1 nhẹ, 2 vừa, 3 gắt), "title" (<= 40 ký tự), "content" (20–200 ký tự);',
  'tùy chọn "timerSeconds" (10–60, bắt buộc với time_bomb), "requiresVote" (true nếu cả bàn chấm thử thách), "durationTurns" (3–6 cho global_rule).',
].join('\n')

export function buildUserPrompt(req: AiRequest): string {
  const lines = [
    `Vibe: ${VIBE_GUIDE[req.vibe]}`,
    req.purpose === 'hot_card'
      ? `Tình huống vừa xảy ra tại bàn: "${req.prompt}". Chế đúng 1 thẻ "kèo nóng" troll ngay tình huống này.`
      : `Bối cảnh / câu chuyện của nhóm: "${req.prompt}". Chế ${req.count} thẻ khác nhau, đa dạng loại thẻ, ăn theo bối cảnh này.`,
  ]
  if (req.playerNames?.length) lines.push(`Bàn có ${req.playerNames.length} người chơi (dùng biến thay cho tên).`)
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

/**
 * Step [6]: whitelists fields, assigns fresh ids/vibe/isAiGenerated, then CardSchema sanitizes text, strips unknown
 * {tags} and rejects profanity per card. Returns null if fewer than `minCards` survive (the step counts as failed).
 */
export function sanitizeAiCards(raw: string, vibe: VibeLevel, count: number, minCards: number): Card[] | null {
  const items = extractCardArray(raw)
  if (!items) return null
  const seen = new Set<string>()
  const cards: Card[] = []
  for (const item of items) {
    if (typeof item !== 'object' || item === null) continue
    const r = item as Record<string, unknown>
    const type = typeof r.type === 'string' ? (r.type.trim() as CardType) : undefined
    if (!type || !AI_CARD_TYPES.has(type)) continue
    const timerSeconds = clampInt(r.timerSeconds, 5, 90) ?? (type === 'time_bomb' ? 30 : undefined)
    const durationTurns = clampInt(r.durationTurns, 1, 10)
    const parsed = CardSchema.safeParse({
      id: `ai-${randomUUID()}`,
      type,
      vibe,
      intensity: clampInt(r.intensity, 1, 3) ?? 2,
      title: r.title,
      content: r.content,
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

/**
 * Step [7]: never fails. Ranks the vibe's static cards by keyword overlap with the prompt (ties random),
 * then deals round-robin across card types so the pick stays varied.
 */
export function staticSmartMatch(vibe: VibeLevel, prompt: string, count: number, rand: () => number = Math.random): Card[] {
  const words = new Set(tokenize(prompt))
  const ranked = DECKS_BY_VIBE[vibe]
    .map((card) => ({ card, score: tokenize(`${card.title} ${card.content}`).filter((w) => words.has(w)).length, tie: rand() }))
    .sort((a, b) => b.score - a.score || a.tie - b.tie)

  const byType = new Map<CardType, Card[]>()
  for (const { card } of ranked) byType.set(card.type, [...(byType.get(card.type) ?? []), card])

  const picked: Card[] = []
  while (picked.length < count && byType.size > 0) {
    for (const [type, cards] of byType) {
      const next = cards.shift()
      if (next) picked.push(next)
      if (cards.length === 0) byType.delete(type)
      if (picked.length >= count) break
    }
  }
  return picked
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
  const deadline = now() + (opts.budgetMs ?? AI_BUDGET_MS)
  const messages = { system: SYSTEM_PROMPT, user: buildUserPrompt(req) }

  for (const step of steps) {
    const left = deadline - now()
    if (left < MIN_STEP_MS) break
    const timeout = Math.min(step.timeoutMs, left)
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeout)
    try {
      // Timeout listener registered before the call, so it always wins over a late provider reply
      const timedOut = new Promise<never>((_, reject) => {
        controller.signal.addEventListener('abort', () => reject(new Error('timeout')))
      })
      const raw = await Promise.race([timedOut, step.call(messages, controller.signal)])
      const cards = sanitizeAiCards(raw, req.vibe, req.count, minValidCards(req))
      if (cards) return { cards, source: step.source }
      opts.log?.(`[ai] ${step.name}: JSON/thẻ không hợp lệ`)
    } catch (err) {
      opts.log?.(`[ai] ${step.name}: ${err instanceof Error ? err.message : 'lỗi'}`)
    } finally {
      clearTimeout(timer)
    }
  }
  return { cards: staticSmartMatch(req.vibe, req.prompt, req.count), source: 'static' }
}
