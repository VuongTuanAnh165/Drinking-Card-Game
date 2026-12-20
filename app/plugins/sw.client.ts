/** Offline shell (public/sw.js): production only, so dev HMR is never served from a stale cache. */
export default defineNuxtPlugin(() => {
  if (import.meta.dev || !('serviceWorker' in navigator)) return
  // A new build id = a new worker script URL, so each deploy re-precaches and drops the old cache
  const { buildId } = useRuntimeConfig().app
  onNuxtReady(() => {
    navigator.serviceWorker.register(`/sw.js?v=${encodeURIComponent(buildId)}`, { scope: '/' }).catch(() => {
      // In-app browsers (Zalo/Messenger) may block service workers: the site still works online
    })
  })
})
