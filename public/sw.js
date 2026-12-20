// LẬT KÈO offline service worker (hand-written, no dependencies).
// Registered as /sw.js?v=<buildId>: every deploy installs a fresh worker and the old build's cache is dropped.
const VERSION = new URL(self.location.href).searchParams.get('v') || 'dev'
const CACHE = `latkeo-${VERSION}`
const SHELL_PAGES = ['/', '/setup', '/play/local', '/studio']
const SHELL_FILES = ['/manifest.webmanifest', '/icon.svg', '/icon-192.png', '/icon-512.png', '/favicon.ico']
const NUXT_ASSET = /\/_nuxt\/[^"'()\s]+/g

const OFFLINE_HTML = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#09090B"><title>Mất mạng rồi — LẬT KÈO</title>
<style>body{margin:0;min-height:100dvh;display:flex;align-items:center;justify-content:center;background:#09090b;color:#fafafa;font-family:system-ui,sans-serif;text-align:center;padding:24px;box-sizing:border-box}a{display:flex;align-items:center;justify-content:center;min-height:56px;margin-top:12px;border-radius:16px;font-weight:800;text-decoration:none;color:#09090b;background:linear-gradient(90deg,#22d3ee,#ec4899)}a+a{background:#27272a;color:#fafafa}</style></head>
<body><main style="max-width:360px;width:100%"><p style="font-size:56px;margin:0">📴</p><h1>Mất mạng rồi!</h1><p style="color:#a1a1aa">Trang này cần Internet. Chơi 1 máy thì vẫn chạy offline ngon lành.</p><a href="/play/local">🃏 Chơi tiếp 1 máy</a><a href="/">🏠 Về trang chủ</a></main></body></html>`

async function precacheShell() {
  const cache = await caches.open(CACHE)
  const assets = new Set(SHELL_FILES)
  // Each shell page lists its own JS/CSS chunks (modulepreload / stylesheet); CSS lists the fonts
  await Promise.allSettled(
    SHELL_PAGES.map(async (path) => {
      const res = await fetch(path, { cache: 'no-cache' })
      if (!res.ok) return
      const html = await res.clone().text()
      await cache.put(path, res)
      for (const url of html.match(NUXT_ASSET) || []) assets.add(url)
    }),
  )
  const css = [...assets].filter((url) => url.endsWith('.css'))
  await Promise.allSettled(
    css.map(async (url) => {
      const res = await fetch(url)
      if (!res.ok) return
      for (const font of (await res.clone().text()).match(NUXT_ASSET) || []) assets.add(font)
      await cache.put(url, res)
    }),
  )
  // Legacy .woff twins are skipped: every browser that runs a service worker uses .woff2
  const rest = [...assets].filter((url) => !url.endsWith('.css') && !url.endsWith('.woff'))
  await Promise.allSettled(rest.map((url) => cache.add(url)))
}

self.addEventListener('install', (event) => {
  event.waitUntil(precacheShell().then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('latkeo-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

async function networkFirstPage(request) {
  const cache = await caches.open(CACHE)
  const path = new URL(request.url).pathname
  try {
    const res = await fetch(request)
    if (res.ok && SHELL_PAGES.includes(path)) await cache.put(path, res.clone())
    return res
  } catch {
    const cached = await cache.match(path)
    return cached || new Response(OFFLINE_HTML, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE)
  const cached = await cache.match(request)
  if (cached) return cached
  const res = await fetch(request)
  if (res.ok) await cache.put(request, res.clone())
  return res
}

async function networkWithCacheFallback(request) {
  try {
    return await fetch(request)
  } catch {
    const cached = await caches.match(request)
    if (cached) return cached
    throw new Error('offline')
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  // Firebase, Google, Cloudflare Turnstile and every other origin go straight to the network
  if (url.origin !== self.location.origin) return
  // Live data and deploy-update checks are never served from cache
  if (url.pathname.startsWith('/api/') || url.pathname === '/sw.js' || url.pathname.startsWith('/_nuxt/builds/latest')) return

  if (request.mode === 'navigate') {
    event.respondWith(networkFirstPage(request))
  } else if (url.pathname.startsWith('/_nuxt/')) {
    event.respondWith(cacheFirst(request))
  } else {
    event.respondWith(networkWithCacheFallback(request))
  }
})
