import type { RtcIceServer } from '#shared/types/call'

export const DEFAULT_STUN_SERVERS: RtcIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
]

const CACHE_TTL_MS = 10 * 60 * 1000
let cachedEntry: { key: string; expiresAt: number; servers: RtcIceServer[] } | null = null

export function clearTurnCache() {
  cachedEntry = null
}

function isValidIceEntry(entry: unknown): entry is RtcIceServer {
  if (typeof entry !== 'object' || entry === null || !('urls' in entry)) return false
  const urls = (entry as { urls: unknown }).urls
  const urlsOk =
    typeof urls === 'string' ||
    (Array.isArray(urls) && urls.length > 0 && urls.every((u) => typeof u === 'string'))
  if (!urlsOk) return false
  const rec = entry as Record<string, unknown>
  if (rec.username !== undefined && typeof rec.username !== 'string') return false
  if (rec.credential !== undefined && typeof rec.credential !== 'string') return false
  return true
}

/**
 * Fetches dynamic TURN credentials from Metered.ca Free (500MB/mo TURN + unlimited STUN),
 * cached for 10 minutes on warm serverless instances. Always merges/falls back to Google STUN.
 */
export async function getTurnIceServers(params: {
  meteredAppName?: string
  meteredApiKey?: string
  now?: number
  timeoutMs?: number
  fetchImpl?: typeof fetch
}): Promise<RtcIceServer[]> {
  const appName = params.meteredAppName?.trim() ?? ''
  const apiKey = params.meteredApiKey?.trim() ?? ''
  if (!appName || !apiKey) return [...DEFAULT_STUN_SERVERS]

  const now = params.now ?? Date.now()
  const cacheKey = `${appName}:${apiKey.slice(0, 8)}`
  if (cachedEntry && cachedEntry.key === cacheKey && cachedEntry.expiresAt > now) {
    return cachedEntry.servers
  }

  const fetchFn = params.fetchImpl ?? fetch
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), params.timeoutMs ?? 2000)
  try {
    const safeApp = encodeURIComponent(appName)
    const safeKey = encodeURIComponent(apiKey)
    const res = await fetchFn(
      `https://${safeApp}.metered.live/api/v1/turn/credentials?apiKey=${safeKey}`,
      { method: 'GET', signal: controller.signal },
    )
    if (!res.ok) return [...DEFAULT_STUN_SERVERS]

    const data: unknown = await res.json()
    if (!Array.isArray(data)) return [...DEFAULT_STUN_SERVERS]

    const valid = data.filter(isValidIceEntry)
    if (valid.length === 0) return [...DEFAULT_STUN_SERVERS]

    const merged: RtcIceServer[] = [...DEFAULT_STUN_SERVERS, ...valid]
    cachedEntry = { key: cacheKey, expiresAt: now + CACHE_TTL_MS, servers: merged }
    return merged
  } catch {
    return [...DEFAULT_STUN_SERVERS]
  } finally {
    clearTimeout(timer)
  }
}
