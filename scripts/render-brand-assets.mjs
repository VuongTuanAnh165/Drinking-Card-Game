// Renders the LẬT KÈO brand assets into public/ with zero dependencies (node:zlib PNG encoder + SDF rasterizer).
// Run: node scripts/render-brand-assets.mjs — outputs are committed, so this only runs when the logo changes.
import { writeFileSync } from 'node:fs'
import { crc32, deflateSync } from 'node:zlib'

const OUT = new URL('../public/', import.meta.url)

const BG = [9, 9, 11]
const PINK = [236, 72, 153]
const CYAN = [34, 211, 238]
const WHITE = [250, 250, 250]

// ---------- Geometry (icon space 512x512) ----------
const BACK_CARD = { cx: 292, cy: 236, w: 220, h: 304, r: 30, angle: 14, stroke: CYAN, fill: [20, 24, 30] }
const FRONT_CARD = { cx: 226, cy: 270, w: 236, h: 320, r: 32, angle: -9, stroke: PINK, fill: [30, 16, 36] }
const CARD_STROKE = 12
// "LK" monogram, in the front card's own (rotated) frame
const MONOGRAM = [
  [[-78, -62], [-78, 62], [-24, 62]],
  [[8, -62], [8, 62]],
  [[74, -62], [12, 6]],
  [[34, -18], [78, 62]],
]
const MONO_WIDTH = 26

// Stroke font for the OG title, cap height 140, y down
function ring(cx, cy, rx, ry, n = 32) {
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = (i / n) * Math.PI * 2
    return [cx + rx * Math.cos(t), cy + ry * Math.sin(t)]
  })
}
const GLYPHS = {
  L: { w: 70, lines: [[[0, 0], [0, 140], [70, 140]]] },
  Ậ: {
    w: 96,
    lines: [[[0, 140], [48, 0], [96, 140]], [[20, 92], [76, 92]], [[26, -22], [48, -44], [70, -22]], [[48, 176], [48, 176]]],
  },
  T: { w: 92, lines: [[[0, 0], [92, 0]], [[46, 0], [46, 140]]] },
  K: { w: 84, lines: [[[0, 0], [0, 140]], [[80, 0], [4, 82]], [[30, 54], [84, 140]]] },
  È: { w: 72, lines: [[[72, 0], [0, 0], [0, 140], [72, 140]], [[0, 70], [60, 70]], [[18, -46], [44, -20]]] },
  O: { w: 104, lines: [ring(52, 70, 52, 70)] },
}

// ---------- SDF helpers ----------
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)

function toLocal(x, y, card) {
  const a = (-card.angle * Math.PI) / 180
  const dx = x - card.cx
  const dy = y - card.cy
  return [dx * Math.cos(a) - dy * Math.sin(a), dx * Math.sin(a) + dy * Math.cos(a)]
}

function roundRectDist(px, py, hw, hh, r) {
  const qx = Math.abs(px) - (hw - r)
  const qy = Math.abs(py) - (hh - r)
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r
}

function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax
  const dy = by - ay
  const len2 = dx * dx + dy * dy
  const t = len2 === 0 ? 0 : clamp(((px - ax) * dx + (py - ay) * dy) / len2, 0, 1)
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t))
}

function polylinesDist(px, py, lines) {
  let d = Infinity
  for (const line of lines) {
    for (let i = 0; i < line.length - 1; i++) {
      d = Math.min(d, segDist(px, py, line[i][0], line[i][1], line[i + 1][0], line[i + 1][1]))
    }
  }
  return d
}

/** Layer `color` over `base` where the sample is inside, plus a soft neon glow outside. */
function neon(base, color, dist, glow, glowStrength = 0.55) {
  if (dist <= 0) return color
  return mix(base, color, glowStrength * Math.exp(-dist / glow))
}

// ---------- Scenes ----------
function background(x, y, w, h) {
  // Two faint neon glows on the near-black table
  const pink = Math.exp(-(((x - w * 0.15) / (w * 0.55)) ** 2 + ((y - h * 0.1) / (h * 0.55)) ** 2))
  const cyan = Math.exp(-(((x - w * 0.9) / (w * 0.55)) ** 2 + ((y - h * 0.95) / (h * 0.55)) ** 2))
  return mix(mix(BG, [60, 14, 42], pink * 0.8), [8, 48, 60], cyan * 0.7)
}

function drawCard(base, x, y, card) {
  const [lx, ly] = toLocal(x, y, card)
  const d = roundRectDist(lx, ly, card.w / 2, card.h / 2, card.r)
  let c = d <= 0 ? mix(card.fill, [0, 0, 0], clamp((ly + card.h / 2) / card.h, 0, 1) * 0.35) : base
  c = neon(c, card.stroke, Math.abs(d) - CARD_STROKE / 2, 14, d > 0 ? 0.6 : 0.25)
  return c
}

/** Logo in icon space (512). */
function logo(base, x, y) {
  let c = drawCard(base, x, y, BACK_CARD)
  c = drawCard(c, x, y, FRONT_CARD)
  const [lx, ly] = toLocal(x, y, FRONT_CARD)
  const d = polylinesDist(lx, ly, MONOGRAM) - MONO_WIDTH / 2
  const t = clamp((lx + 80) / 160, 0, 1)
  return neon(c, d <= 0 ? WHITE : mix(CYAN, PINK, t), d, 10, 0.7)
}

function iconScene(size, contentScale) {
  return (x, y) => {
    const ix = (x / size - 0.5) * (512 / contentScale) + 256
    const iy = (y / size - 0.5) * (512 / contentScale) + 256
    return logo(background(x, y, size, size), ix, iy)
  }
}

const TITLE = ['L', 'Ậ', 'T', ' ', 'K', 'È', 'O']
function layoutTitle(x0, y0, scale) {
  const lines = []
  let x = x0
  for (const ch of TITLE) {
    if (ch === ' ') {
      x += 56 * scale
      continue
    }
    const g = GLYPHS[ch]
    for (const line of g.lines) lines.push(line.map(([px, py]) => [x + px * scale, y0 + py * scale]))
    x += (g.w + 34) * scale
  }
  return { lines, width: x - x0 - 34 * scale }
}

function ogScene() {
  const W = 1200
  const H = 630
  // Logo (icon space scaled to 400px) + title, centered as one group
  const logoScale = 512 / 400
  const ox = 53
  const oy = 115
  const titleX = ox + 370
  const titleScale = 0.8
  const title = layoutTitle(titleX, 259, titleScale)
  const barY = 259 + 205 * titleScale
  return (x, y) => {
    let c = background(x, y, W, H)
    c = logo(c, (x - ox) * logoScale, (y - oy) * logoScale)
    const d = polylinesDist(x, y, title.lines) - 10
    const t = clamp((x - titleX) / title.width, 0, 1)
    c = neon(c, d <= 0 ? mix(WHITE, [255, 214, 236], t) : mix(CYAN, PINK, t), d, 11, 0.75)
    const bd = segDist(x, y, titleX + 6, barY, titleX + title.width, barY) - 4
    c = neon(c, mix(CYAN, PINK, t), bd, 9, 0.7)
    return c
  }
}

// ---------- Raster + PNG ----------
function render(w, h, scene, ss = 3) {
  const px = Buffer.alloc(w * h * 4)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let r = 0
      let g = 0
      let b = 0
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const c = scene(x + (sx + 0.5) / ss, y + (sy + 0.5) / ss)
          r += c[0]
          g += c[1]
          b += c[2]
        }
      }
      const n = ss * ss
      const i = (y * w + x) * 4
      px[i] = Math.round(r / n)
      px[i + 1] = Math.round(g / n)
      px[i + 2] = Math.round(b / n)
      px[i + 3] = 255
    }
  }
  return px
}

function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body) >>> 0)
  return Buffer.concat([len, body, crc])
}

function encodePng(w, h, rgba) {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0)
  ihdr.writeUInt32BE(h, 4)
  ihdr.set([8, 6, 0, 0, 0], 8) // 8-bit RGBA
  const raw = Buffer.alloc((w * 4 + 1) * h)
  for (let y = 0; y < h; y++) rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4)
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

/** ICO holding PNG images (supported by every current browser). */
function encodeIco(pngs) {
  const header = Buffer.alloc(6 + pngs.length * 16)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(pngs.length, 4)
  let offset = header.length
  pngs.forEach(({ size, data }, i) => {
    const e = 6 + i * 16
    header[e] = size >= 256 ? 0 : size
    header[e + 1] = size >= 256 ? 0 : size
    header.writeUInt16LE(1, e + 4)
    header.writeUInt16LE(32, e + 6)
    header.writeUInt32LE(data.length, e + 8)
    header.writeUInt32LE(offset, e + 12)
    offset += data.length
  })
  return Buffer.concat([header, ...pngs.map((p) => p.data)])
}

function png(size, contentScale) {
  return encodePng(size, size, render(size, size, iconScene(size, contentScale)))
}

// ---------- SVG (same geometry, vector) ----------
function svgIcon() {
  const card = (c) =>
    `<rect x="${c.cx - c.w / 2}" y="${c.cy - c.h / 2}" width="${c.w}" height="${c.h}" rx="${c.r}" fill="rgb(${c.fill})" stroke="rgb(${c.stroke})" stroke-width="${CARD_STROKE}" transform="rotate(${c.angle} ${c.cx} ${c.cy})" filter="url(#glow)"/>`
  const mono = MONOGRAM.map((l) => `<polyline points="${l.map((p) => p.join(',')).join(' ')}"/>`).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<defs>
<radialGradient id="p" cx="15%" cy="10%" r="60%"><stop offset="0" stop-color="#3c0e2a"/><stop offset="1" stop-color="#09090b" stop-opacity="0"/></radialGradient>
<radialGradient id="c" cx="90%" cy="95%" r="60%"><stop offset="0" stop-color="#08303c"/><stop offset="1" stop-color="#09090b" stop-opacity="0"/></radialGradient>
<linearGradient id="m" x1="0" x2="1"><stop offset="0" stop-color="#22d3ee"/><stop offset="1" stop-color="#ec4899"/></linearGradient>
<filter id="glow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
</defs>
<rect width="512" height="512" rx="96" fill="#09090b"/>
<rect width="512" height="512" rx="96" fill="url(#p)"/>
<rect width="512" height="512" rx="96" fill="url(#c)"/>
${card(BACK_CARD)}
${card(FRONT_CARD)}
<g transform="translate(${FRONT_CARD.cx} ${FRONT_CARD.cy}) rotate(${FRONT_CARD.angle})" fill="none" stroke-linecap="round" stroke-linejoin="round">
<g stroke="url(#m)" stroke-width="${MONO_WIDTH + 10}" opacity=".55" filter="url(#glow)">${mono}</g>
<g stroke="#fafafa" stroke-width="${MONO_WIDTH}">${mono}</g>
</g>
</svg>
`
}

const write = (name, data) => {
  writeFileSync(new URL(name, OUT), data)
  console.log('✓', name, `${(data.length / 1024).toFixed(1)}KB`)
}

write('icon.svg', svgIcon())
write('icon-192.png', png(192, 1))
write('icon-512.png', png(512, 1))
// Maskable: logo inside the 80% safe circle, background bleeds to the edge
write('icon-maskable-512.png', png(512, 0.72))
write('apple-touch-icon.png', png(180, 0.9))
write('favicon.ico', encodeIco([32, 48].map((size) => ({ size, data: png(size, 1.05) }))))
write('og-image.png', encodePng(1200, 630, render(1200, 630, ogScene(), 2)))
