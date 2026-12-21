function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** Two side cannons + a centre pop; canvas-confetti skips itself under reduced motion. Done in ~1.4s. */
export async function fireConfetti(colors: string[], scale = 1) {
  const { default: confetti } = await import('canvas-confetti')
  const base = { colors, disableForReducedMotion: true, ticks: 140, gravity: 1.1, scalar: 0.95 }
  void confetti({ ...base, particleCount: Math.round(70 * scale), spread: 70, origin: { y: 0.65 }, startVelocity: 42 })
  void confetti({ ...base, particleCount: Math.round(40 * scale), angle: 60, spread: 55, origin: { x: 0, y: 0.75 } })
  void confetti({ ...base, particleCount: Math.round(40 * scale), angle: 120, spread: 55, origin: { x: 1, y: 0.75 } })
}

/** Full-screen colour flash that never blocks taps (pointer-events: none) and removes itself. */
export function flashScreen(color: string, peak = 0.55) {
  if (typeof document === 'undefined') return
  const el = document.createElement('div')
  el.setAttribute('aria-hidden', 'true')
  el.style.cssText = `position:fixed;inset:0;z-index:60;pointer-events:none;background:radial-gradient(circle at 50% 45%, ${color}, transparent 70%);opacity:0;`
  document.body.appendChild(el)
  const reduce = prefersReducedMotion()
  const anim = el.animate(
    [{ opacity: 0 }, { opacity: reduce ? peak * 0.4 : peak, offset: 0.12 }, { opacity: 0 }],
    { duration: reduce ? 400 : 650, easing: 'ease-out' },
  )
  anim.onfinish = () => el.remove()
  anim.oncancel = () => el.remove()
}
