import { onBeforeUnmount, ref, watch, type Ref } from 'vue'

interface TurnstileApi {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string
  reset: (id: string) => void
  remove: (id: string) => void
}

const TURNSTILE_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'

function turnstileApi(): TurnstileApi | undefined {
  return (window as Window & { turnstile?: TurnstileApi }).turnstile
}

// Turnstile cannot be self-hosted: the official script is loaded lazily, only once a widget is shown
function loadTurnstile(): Promise<TurnstileApi> {
  const ready = turnstileApi()
  if (ready) return Promise.resolve(ready)
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${TURNSTILE_SRC}"]`)
    const script = existing ?? Object.assign(document.createElement('script'), { src: TURNSTILE_SRC, async: true })
    script.addEventListener('load', () => {
      const api = turnstileApi()
      if (api) resolve(api)
      else reject(new Error('turnstile'))
    })
    script.addEventListener('error', () => reject(new Error('turnstile')))
    if (!existing) document.head.appendChild(script)
  })
}

/** Renders the Turnstile widget whenever `el` is mounted and removes it when `el` goes away. */
export function useTurnstile(el: Ref<HTMLElement | null>, opts: { missingKeyMessage: string; onError: (message: string) => void }) {
  const siteKey = useRuntimeConfig().public.turnstileSiteKey
  const token = ref('')
  let widgetId = ''

  async function mount() {
    if (!siteKey) {
      opts.onError(opts.missingKeyMessage)
      return
    }
    try {
      const api = await loadTurnstile()
      if (!el.value || widgetId) return
      widgetId = api.render(el.value, {
        sitekey: siteKey,
        theme: 'dark',
        language: 'vi',
        callback: (t: string) => {
          token.value = t
        },
        'expired-callback': () => {
          token.value = ''
        },
        'error-callback': () => {
          token.value = ''
          opts.onError('Xác minh chống bot lỗi, chờ vài giây để nó tự thử lại nhé.')
        },
      })
    } catch {
      opts.onError('Không tải được ô xác minh chống bot. Kiểm tra mạng rồi mở lại nhé.')
    }
  }

  function unmount() {
    if (widgetId) turnstileApi()?.remove(widgetId)
    widgetId = ''
    token.value = ''
  }

  /** Tokens are single-use: every request needs a fresh one. */
  function reset() {
    token.value = ''
    if (widgetId) turnstileApi()?.reset(widgetId)
  }

  watch(el, (node) => {
    if (node) void mount()
    else unmount()
  })
  onBeforeUnmount(unmount)

  return { token, reset }
}
