import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const SW_SOURCE = readFileSync(resolve(process.cwd(), 'public/sw.js'), 'utf8')
const ORIGIN = 'https://latkeo.test'

type Listener = (event: { request?: Request; respondWith?: (r: Promise<Response>) => void; waitUntil: (p: Promise<unknown>) => void }) => void

/** Runs public/sw.js against an in-memory Cache Storage and a fake network. */
function bootWorker(network: (url: string) => Response | null) {
  const store = new Map<string, Response>()
  const key = (req: RequestInfo | URL) => new URL(typeof req === 'string' ? req : req instanceof URL ? req.href : req.url, ORIGIN).href
  const cache = {
    match: async (req: RequestInfo) => store.get(key(req))?.clone(),
    put: async (req: RequestInfo, res: Response) => void store.set(key(req), res),
    add: async (req: RequestInfo) => {
      const res = await fakeFetch(req)
      store.set(key(req), res)
    },
  }
  const fakeFetch = async (req: RequestInfo | URL) => {
    const res = network(key(req))
    if (!res) throw new TypeError('Failed to fetch')
    return res
  }
  const listeners: Record<string, Listener> = {}
  const self = {
    location: { href: `${ORIGIN}/sw.js?v=build1`, origin: ORIGIN },
    addEventListener: (type: string, fn: Listener) => (listeners[type] = fn),
    skipWaiting: async () => {},
    clients: { claim: async () => {} },
  }
  const caches = { open: async () => cache, keys: async () => [], delete: async () => true, match: cache.match }
  new Function('self', 'caches', 'fetch', 'Response', SW_SOURCE)(self, caches, fakeFetch, Response)

  async function install() {
    let done: Promise<unknown> = Promise.resolve()
    listeners.install!({ waitUntil: (p) => (done = p) })
    await done
  }
  function request(path: string, mode: RequestMode = 'no-cors', origin = ORIGIN): Promise<Response> | null {
    let responded: Promise<Response> | null = null
    const request = { url: `${origin}${path}`, method: 'GET', mode } as Request
    listeners.fetch!({ request, respondWith: (r) => (responded = r), waitUntil: () => {} })
    return responded
  }
  return { store, install, request }
}

const page = (body: string) => new Response(body, { status: 200, headers: { 'Content-Type': 'text/html' } })

describe('Service worker offline', () => {
  it('cài đặt: lưu trang khung + JS/CSS/font woff2 mà trang tham chiếu', async () => {
    const sw = bootWorker((url) => {
      if (url.endsWith('/play/local')) return page('<link rel="modulepreload" href="/_nuxt/play.abc.js"><link rel="stylesheet" href="/_nuxt/entry.x.css">')
      if (url.endsWith('.css')) return new Response('@font-face{src:url(/_nuxt/f.woff2),url(/_nuxt/f.woff)}')
      return new Response('ok')
    })
    await sw.install()
    const keys = [...sw.store.keys()].map((k) => k.replace(ORIGIN, ''))
    expect(keys).toEqual(expect.arrayContaining(['/', '/play/local', '/_nuxt/play.abc.js', '/_nuxt/entry.x.css', '/_nuxt/f.woff2', '/manifest.webmanifest']))
    expect(keys).not.toContain('/_nuxt/f.woff')
  })

  it('mất mạng: trang đã lưu mở từ cache, trang lạ ra màn "Mất mạng rồi"', async () => {
    let online = true
    const sw = bootWorker((url) => (online ? page(`page ${new URL(url).pathname}`) : null))
    await sw.install()
    online = false
    expect(await (await sw.request('/setup?mode=room', 'navigate'))!.text()).toBe('page /setup')
    expect(await (await sw.request('/room/ABCDEF', 'navigate'))!.text()).toContain('Mất mạng rồi')
  })

  it('không bao giờ chặn /api, sw.js hay request ra Firebase/Google/Cloudflare', () => {
    const sw = bootWorker(() => new Response('ok'))
    expect(sw.request('/api/ai/generate-deck')).toBeNull()
    expect(sw.request('/sw.js')).toBeNull()
    expect(sw.request('/_nuxt/builds/latest.json')).toBeNull()
    expect(sw.request('/v1/accounts:signUp', 'cors', 'https://identitytoolkit.googleapis.com')).toBeNull()
    expect(sw.request('/turnstile/v0/api.js', 'cors', 'https://challenges.cloudflare.com')).toBeNull()
  })
})
