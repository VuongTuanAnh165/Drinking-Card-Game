import type { Firestore } from 'firebase-admin/firestore'
import { describe, expect, it, vi } from 'vitest'
import { ALLOWED_CARD_TAGS } from '~~/shared/schemas/gameSchemas'
import type { Card } from '~~/shared/types/game'
import {
  type AiProviderStep,
  type AiRequest,
  GEMINI_LITE_MODEL,
  buildProviderSteps,
  extractCardArray,
  runAiCascade,
  sanitizeAiCards,
  staticSmartMatch,
} from '~~/server/utils/aiFallback'
import {
  AI_DEVICE_DAILY_LIMIT,
  AI_IP_DAILY_LIMIT,
  HOT_CARD_COOLDOWN_MS,
  consumeDeviceQuota,
  consumeIpQuota,
  decodeDeviceCookie,
  encodeDeviceCookie,
  hashIp,
  quotaDay,
} from '~~/server/utils/rateLimit'
import { advanceTurn, createPlayerEntity, createInitialGameState, flipCurrentCard, injectHotCard, resolveCurrentCard } from '~/composables/useGameEngine'

const SECRET = 'test-secret-not-real'
const NOW = 1_800_000_000_000

const goodCard = (i: number) => ({
  type: i % 2 ? 'truth' : 'dare',
  intensity: 2,
  title: `Kèo số ${i}`,
  content: `{player} kể một kỷ niệm đáng nhớ nhất với {nextPlayer} lần thứ ${i} nhé!`,
})
const goodJson = (n: number) => JSON.stringify({ cards: Array.from({ length: n }, (_, i) => goodCard(i)) })

const req = (over: Partial<AiRequest> = {}): AiRequest => ({ purpose: 'opening', vibe: 'party', prompt: 'Họp lớp cấp 3', count: 10, ...over })

function step(source: AiProviderStep['source'], call: AiProviderStep['call'], timeoutMs = 1000): AiProviderStep {
  return { name: source, source, timeoutMs, call }
}

function errStatus(fn: () => unknown): number | undefined {
  try {
    fn()
  } catch (err) {
    return typeof err === 'object' && err !== null && 'statusCode' in err ? Number(err.statusCode) : -1
  }
  return undefined
}

describe('Zod Validator & Safety Sanitizer [6]', () => {
  it('đọc được JSON bọc code-fence và lời dẫn', () => {
    const raw = 'Đây là bài của bạn:\n```json\n' + goodJson(3) + '\n```\nChúc vui!'
    expect(extractCardArray(raw)).toHaveLength(3)
    expect(extractCardArray('[' + JSON.stringify(goodCard(1)) + ']')).toHaveLength(1)
    expect(extractCardArray('không phải json')).toBeNull()
  })

  it('loại thẻ thiếu field, loại hàm, từ cấm; sửa tag lạ; gán id/vibe/isAiGenerated mới', () => {
    const raw = JSON.stringify([
      goodCard(1),
      { type: 'dare', intensity: 2, title: 'Thiếu nội dung' },
      { type: 'function', intensity: 1, title: 'Khiên', content: 'Nhận khiên miễn tử dùng sau nhé' },
      { type: 'dare', intensity: 2, title: 'Bậy', content: '{player} nói câu vcl thật to lên' },
      { type: 'truth', intensity: '9', title: 'Tag lạ', content: '{PLAYER} hỏi {hacker} và {random_player} một câu', id: 'evil', vibe: 'couple', rank: 'K' },
    ])
    const cards = sanitizeAiCards(raw, 'chill', 10, 1)
    expect(cards).not.toBeNull()
    expect(cards).toHaveLength(2)
    const tagged = cards!.find((c) => c.title === 'Tag lạ')!
    expect(tagged.content).toBe('{player} hỏi và {randomPlayer} một câu')
    expect(tagged.intensity).toBe(3)
    expect(tagged.rank).toBeUndefined()
    for (const c of cards!) {
      expect(c.vibe).toBe('chill')
      expect(c.isAiGenerated).toBe(true)
      expect(c.id).toMatch(/^ai-/)
      for (const tag of c.content.match(/\{([^}]+)\}/g) ?? []) {
        expect(ALLOWED_CARD_TAGS as readonly string[]).toContain(tag.slice(1, -1))
      }
    }
  })

  it('thẻ time_bomb luôn có đồng hồ; quá ít thẻ hợp lệ thì bước đó coi như thất bại', () => {
    const bomb = sanitizeAiCards(JSON.stringify([{ type: 'time_bomb', intensity: 1, title: 'Bom', content: 'Kể tên các loại bia Việt Nam!' }]), 'party', 1, 1)
    expect(bomb?.[0]?.timerSeconds).toBe(30)
    expect(sanitizeAiCards(goodJson(3), 'party', 10, 6)).toBeNull()
  })
})

describe('Chuỗi AI 7 bước', () => {
  it('bỏ qua provider thiếu key và giữ đúng thứ tự + timeout', () => {
    const all = buildProviderSteps({ geminiApiKey: 'g', geminiModel: '', groqApiKey: 'q', openrouterApiKey: 'o' })
    expect(all.map((s) => s.name)).toEqual(['gemini-3.8-flash', GEMINI_LITE_MODEL, 'openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'openrouter/free'])
    expect(all.slice(0, 4).map((s) => s.timeoutMs)).toEqual([4500, 1200, 3500, 2500])
    expect(buildProviderSteps({ geminiApiKey: '', geminiModel: 'x', groqApiKey: '', openrouterApiKey: 'o' }).map((s) => s.source)).toEqual(['openrouter'])
    expect(buildProviderSteps({ geminiApiKey: '', geminiModel: '', groqApiKey: '', openrouterApiKey: '' })).toEqual([])
  })

  it('trượt qua 429, JSON hỏng, timeout rồi dừng ở provider đầu tiên trả hợp lệ', async () => {
    const calls: string[] = []
    const steps = [
      step('gemini', async () => {
        calls.push('429')
        throw new Error('HTTP 429')
      }),
      step('gemini', async () => {
        calls.push('broken')
        return '{"cards": [ hỏng'
      }),
      step('groq', (_m, signal) => {
        calls.push('slow')
        return new Promise((resolve) => signal.addEventListener('abort', () => resolve(goodJson(10))))
      }, 50),
      step('openrouter', async () => {
        calls.push('ok')
        return '```json\n' + goodJson(12) + '\n```'
      }),
    ]
    const out = await runAiCascade(req(), steps)
    expect(calls).toEqual(['429', 'broken', 'slow', 'ok'])
    expect(out.source).toBe('openrouter')
    expect(out.cards).toHaveLength(10)
  })

  it('mọi provider hỏng hoặc không có key → kho tĩnh 10–12 lá đúng vibe, đa dạng loại', async () => {
    for (const count of [10, 12]) {
      const out = await runAiCascade(req({ count, vibe: 'couple' }), [step('gemini', async () => 'xin lỗi')])
      expect(out.source).toBe('static')
      expect(out.cards).toHaveLength(count)
      expect(out.cards.every((c) => c.vibe === 'couple')).toBe(true)
      expect(new Set(out.cards.map((c) => c.type)).size).toBeGreaterThanOrEqual(4)
      expect(new Set(out.cards.map((c) => c.id)).size).toBe(count)
    }
    expect((await runAiCascade(req({ vibe: 'spicy_18', count: 11 }), [])).cards).toHaveLength(11)
  })

  it('hết ngân sách thời gian thì không gọi provider nào nữa', async () => {
    const call = vi.fn(async () => goodJson(10))
    const out = await runAiCascade(req(), [step('gemini', call)], { budgetMs: 100 })
    expect(call).not.toHaveBeenCalled()
    expect(out.source).toBe('static')
  })

  it('Static Smart Matcher ưu tiên thẻ khớp từ khóa', () => {
    const [first] = staticSmartMatch('party', 'trà sữa', 1, () => 0.5)
    expect(`${first?.title} ${first?.content}`.toLowerCase()).toMatch(/trà|sữa/)
  })
})

describe('HMAC Signed Cookie (8 lượt/ngày, cooldown 60s hot_card)', () => {
  it('ký/verify đúng, giả mạo hoặc sai secret bị coi như thiết bị mới', () => {
    const state = { day: quotaDay(NOW), count: 3, lastHotAt: NOW - 1000 }
    const cookie = encodeDeviceCookie(state, SECRET)
    expect(decodeDeviceCookie(cookie, SECRET, NOW)).toEqual(state)

    const [payload, mac] = cookie.split('.')
    const forgedPayload = Buffer.from(JSON.stringify({ ...state, count: 0 })).toString('base64url')
    expect(decodeDeviceCookie(`${forgedPayload}.${mac}`, SECRET, NOW).count).toBe(0)
    expect(decodeDeviceCookie(`${payload}.${mac}x`, SECRET, NOW).lastHotAt).toBe(0)
    expect(decodeDeviceCookie(cookie, 'other-secret', NOW).count).toBe(0)
    expect(decodeDeviceCookie(undefined, SECRET, NOW).count).toBe(0)
  })

  it('cho đúng 8 lượt/ngày rồi 429, sang ngày mới thì reset', () => {
    let state = decodeDeviceCookie(undefined, SECRET, NOW)
    for (let i = 0; i < AI_DEVICE_DAILY_LIMIT; i++) state = consumeDeviceQuota(state, 'opening', NOW)
    expect(state.count).toBe(8)
    expect(errStatus(() => consumeDeviceQuota(state, 'opening', NOW))).toBe(429)

    const tomorrow = NOW + 24 * 3600_000
    expect(decodeDeviceCookie(encodeDeviceCookie(state, SECRET), SECRET, tomorrow).count).toBe(0)
  })

  it('hot_card hồi chiêu 60s, các mục đích khác không bị chặn', () => {
    const state = consumeDeviceQuota(decodeDeviceCookie(undefined, SECRET, NOW), 'hot_card', NOW)
    expect(errStatus(() => consumeDeviceQuota(state, 'hot_card', NOW + 30_000))).toBe(429)
    expect(errStatus(() => consumeDeviceQuota(state, 'opening', NOW + 30_000))).toBeUndefined()
    expect(errStatus(() => consumeDeviceQuota(state, 'hot_card', NOW + HOT_CARD_COOLDOWN_MS))).toBeUndefined()
  })
})

describe('Firestore Daily IP-Hash Quota (20 lượt/IP/ngày)', () => {
  function mockDb() {
    const docs = new Map<string, Record<string, unknown>>()
    const db = {
      collection: (name: string) => ({ doc: (id: string) => ({ path: `${name}/${id}` }) }),
      runTransaction: async <T>(fn: (tx: unknown) => Promise<T>) =>
        fn({
          get: async (ref: { path: string }) => ({ exists: docs.has(ref.path), get: (f: string) => docs.get(ref.path)?.[f] }),
          set: (ref: { path: string }, data: Record<string, unknown>) => docs.set(ref.path, data),
        }),
    }
    return { docs, db: db as unknown as Firestore }
  }

  it('đếm đến 20 rồi 429, doc id = ngày_ipHash không chứa IP thô, TTL +48h', async () => {
    const { docs, db } = mockDb()
    const opts = { ip: '203.113.45.67', secret: SECRET, limit: AI_IP_DAILY_LIMIT, now: NOW, limitMessage: 'hết lượt' }
    let left = -1
    for (let i = 0; i < AI_IP_DAILY_LIMIT; i++) left = await consumeIpQuota(db, opts)
    expect(left).toBe(0)
    await expect(consumeIpQuota(db, opts)).rejects.toMatchObject({ statusCode: 429 })

    const [path, data] = [...docs.entries()][0]!
    expect(path).toBe(`ai_quotas/${quotaDay(NOW)}_${hashIp(opts.ip, SECRET)}`)
    expect(path).not.toContain('203.113')
    expect(data.count).toBe(20)
    expect((data.expiresAt as Date).getTime()).toBe(NOW + 48 * 3600_000)

    // Another IP / another namespace (Task 10 share codes) has its own counter
    expect(await consumeIpQuota(db, { ...opts, ip: '1.2.3.4' })).toBe(19)
    expect(await consumeIpQuota(db, { ...opts, prefix: 'share', limit: 5 })).toBe(4)
  })

  it('ipHash ổn định, phụ thuộc secret và không lộ IP', () => {
    expect(hashIp('10.0.0.1', SECRET)).toBe(hashIp('10.0.0.1', SECRET))
    expect(hashIp('10.0.0.1', SECRET)).not.toBe(hashIp('10.0.0.1', 'khac'))
    expect(hashIp('10.0.0.1', SECRET)).toMatch(/^[0-9a-f]{32}$/)
  })
})

describe('Kèo nóng vào hotCardsQueue', () => {
  it('chèn lúc bài đang ngửa không thay lá đang chơi, lượt kế tiếp rút kèo nóng', () => {
    const players = [createPlayerEntity({ id: 'a', name: 'An', avatar: '🍺', isNonAlcohol: false }), createPlayerEntity({ id: 'b', name: 'Bình', avatar: '🍹', isNonAlcohol: false })]
    let state = createInitialGameState({
      config: { tableType: 'deck', deckFilter: 'classic', vibe: 'party', deckSize: 25, defaultPenalty: 'alcohol_25' },
      players,
      deckSeed: 7,
    })
    const hot: Card = { id: 'ai-hot', type: 'dare', vibe: 'party', intensity: 2, title: 'Kèo nóng', content: '{player} hát một câu', isAiGenerated: true }
    state = flipCurrentCard(state)
    const faceUp = resolveCurrentCard(state)?.card.id
    state = injectHotCard(state, hot)
    expect(resolveCurrentCard(state)?.card.id).toBe(faceUp)
    state = advanceTurn(state)
    expect(resolveCurrentCard(state)?.card.id).toBe('ai-hot')
    state = advanceTurn(flipCurrentCard(state))
    expect(state.hotCardsQueue).toHaveLength(0)
  })
})
