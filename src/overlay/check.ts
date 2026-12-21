// The first look: the one check Balloon runs by itself, with no agent, the first
// time it's on your page. It measures what's on screen (text contrast, then tap
// sizes) and returns the one thing most worth fixing, or nothing. It would rather
// miss something than be wrong: text over a picture, a gradient or anything else
// it can't measure is left out. Nothing leaves the page.
import type { NewFinding } from './model'
import { isOverlayNode, selectorFor } from './dom'

/** The source of what it finds. */
export const CHECK = 'balloon'
const MET = 'balloon.met'

/** Whether this browser has been through the first look. */
export function met() {
  try {
    return !!localStorage.getItem(MET)
  } catch {
    return true
  }
}
export function setMet() {
  try {
    localStorage.setItem(MET, '1')
  } catch {}
}

type RGB = [number, number, number]
let ctx: CanvasRenderingContext2D | null = null
/** What these colours look like on top of each other, in order, over white. Any CSS colour, as the browser draws it. */
function paint(layers: string[], top?: { color: string; alpha: number }): RGB {
  ctx ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
  const fill = (c: string, a = 1) => {
    ctx!.globalAlpha = a
    ctx!.fillStyle = c
    ctx!.fillRect(0, 0, 1, 1)
  }
  ctx.clearRect(0, 0, 1, 1)
  fill('#fff')
  layers.forEach((c) => fill(c))
  if (top) fill(top.color, top.alpha)
  const d = ctx.getImageData(0, 0, 1, 1).data
  return [d[0], d[1], d[2]]
}
function alphaOf(c: string) {
  paint([])
  ctx!.clearRect(0, 0, 1, 1)
  ctx!.fillStyle = c
  ctx!.fillRect(0, 0, 1, 1)
  return ctx!.getImageData(0, 0, 1, 1).data[3] / 255
}
const lum = (c: RGB) => {
  const [r, g, b] = c.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a: RGB, b: RGB) => {
  const [x, y] = [lum(a), lum(b)]
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}
const hex = (c: RGB) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`

const DRAWN = new Set(['IMG', 'PICTURE', 'VIDEO', 'CANVAS', 'IFRAME', 'OBJECT', 'EMBED', 'SVG'])
const set = (v: string | undefined) => !!v && v !== 'none' && v !== 'normal'

/** Something on this box that changes what's behind the text in a way colours alone can't say. */
function unclear(el: Element, cs: CSSStyleDeclaration) {
  if (DRAWN.has(el.tagName.toUpperCase()) || set(cs.backgroundImage) || set(cs.filter) || set(cs.backdropFilter) || set(cs.mixBlendMode) || set(cs.maskImage) || /text/.test(cs.backgroundClip)) return true
  return ['::before', '::after'].some((p) => {
    const b = getComputedStyle(el, p)
    return set(b.content) && (set(b.backgroundImage) || alphaOf(b.backgroundColor) > 0)
  })
}

/** The colours behind `el` at a point, lowest first, and how faded the text itself is. Null when it can't be told. */
function behind(el: Element, x: number, y: number): { layers: string[]; fade: number } | null {
  const stack = document.elementsFromPoint(x, y).filter((n) => !isOverlayNode(n))
  const at = stack.indexOf(el)
  // Not there, or under something else.
  if (at < 0 || stack.slice(0, at).some((n) => !el.contains(n))) return null
  const layers: string[] = []
  let fade = 1
  let solid: Element | null = null
  const seen = new Set<Element>()
  for (const n of stack.slice(at)) {
    seen.add(n)
    const cs = getComputedStyle(n)
    if (unclear(n, cs)) return null
    const a = alphaOf(cs.backgroundColor)
    if (a > 0) layers.unshift(cs.backgroundColor)
    const op = Number(cs.opacity)
    if (op < 1) {
      if (layers.length || !n.contains(el)) return null
      fade *= op
    }
    if (a === 1) {
      solid = n
      break
    }
  }
  // Parents the point didn't go through (they ignore the pointer, or it's outside them), and fades further out.
  // Whatever holds the solid colour is behind it, so only its fade matters.
  for (let n = el.parentElement, past = el === solid; n; n = n.parentElement) {
    past ||= !!solid && n.contains(solid)
    if (seen.has(n)) continue
    const cs = getComputedStyle(n)
    if (Number(cs.opacity) < 1 || (!past && (unclear(n, cs) || alphaOf(cs.backgroundColor) > 0))) return null
  }
  // Nothing solid: the browser's own page colour, white unless the page asked for dark.
  if (!solid && /dark/.test(getComputedStyle(document.documentElement).colorScheme)) return null
  return { layers, fade }
}

const off = (el: Element) => !!el.closest('[aria-hidden="true"], [inert], :disabled, [aria-disabled="true"]')
/** On screen, clear of the notch. */
const inView = (r: DOMRect) => r.width > 0 && r.height > 0 && r.top >= 0 && r.left >= 0 && r.right <= document.documentElement.clientWidth && r.bottom <= window.innerHeight - 60

type Found = Omit<NewFinding, 'id' | 'source' | 'label' | 'selector'> & { el: Element; score: number }

function faintText(el: HTMLElement): Found | null {
  const text = [...el.childNodes].find((n) => n.nodeType === 3 && /[\p{L}\p{N}].*[\p{L}\p{N}].*[\p{L}\p{N}]/su.test(n.textContent ?? ''))
  if (!text || !inView(el.getBoundingClientRect()) || off(el)) return null
  const cs = getComputedStyle(el)
  if (cs.visibility !== 'visible' || set(cs.textShadow)) return null
  const range = document.createRange()
  range.selectNodeContents(text)
  const line = [...range.getClientRects()].find((r) => r.width > 8 && r.height > 6)
  if (!line) return null
  const ink = cs.webkitTextFillColor || cs.color
  let worst: { bg: RGB; fg: RGB; ratio: number; fade: number } | null = null
  // At both ends and the middle: on two different backgrounds there's no one answer.
  for (const t of [0.04, 0.5, 0.96]) {
    const b = behind(el, line.left + line.width * t, line.top + line.height / 2)
    if (!b) return null
    const bg = paint(b.layers)
    if (worst && hex(worst.bg) !== hex(bg)) return null
    const fg = paint(b.layers, { color: ink, alpha: b.fade })
    worst = { bg, fg, ratio: contrast(fg, bg), fade: b.fade }
  }
  const size = parseFloat(cs.fontSize)
  const need = size >= 24 || (size >= 18.66 && Number(cs.fontWeight) >= 700) ? 3 : 4.5
  const { bg, fg, ratio, fade } = worst!
  // Under 1.2 it isn't faint, it's hidden on purpose.
  if (ratio >= need - 0.05 || ratio < 1.2) return null
  // The nearest shade of the same colour that reads.
  let after: RGB | undefined
  for (let i = 1; i <= 50 && !after && fade === 1; i++)
    for (const end of lum(fg) < lum(bg) ? [0, 255] : [255, 0]) {
      const c = fg.map((v) => Math.round(v + ((end - v) * i) / 50)) as RGB
      if (!after && contrast(c, bg) >= need + 0.05) after = c
    }
  return {
    el,
    score: need / ratio + Math.min(60, text.textContent!.trim().length) / 60 + (size >= 14 ? 0.3 : 0),
    severity: ratio < 3 ? 'error' : 'warning',
    sourceName: 'Text contrast',
    rule: 'text contrast',
    message: 'Text is hard to read',
    detail: `${(Math.floor(ratio * 10) / 10).toFixed(1)}:1, needs ${need}:1`,
    before: after && alphaOf(ink) === 1 ? `color: ${hex(fg)}` : undefined,
    after: after && `color: ${hex(after)}`,
  }
}

const TARGETS = 'button, a[href], select, summary, input:not([type="hidden"]), [role="button"]'
const MIN = 24
/** Under 24px with another one so close that a tap can land on the wrong one (WCAG 2.5.8). */
function smallTarget(el: HTMLElement, all: HTMLElement[]): Found | null {
  const r = el.getBoundingClientRect()
  // Its own size too: on a zoomed-out canvas everything is small.
  if ((r.width >= MIN && r.height >= MIN) || (el.offsetWidth >= MIN && el.offsetHeight >= MIN)) return null
  if (!inView(r) || off(el) || el.closest('label') || getComputedStyle(el).display === 'inline') return null
  const [cx, cy] = [r.left + r.width / 2, r.top + r.height / 2]
  const hits = (x: number, y: number) => {
    const n = document.elementsFromPoint(x, y).find((e) => !isOverlayNode(e))
    return !!n && el.contains(n)
  }
  if (!hits(cx, cy)) return null
  // A larger area around it already takes the tap.
  if (hits(cx - 11, cy) && hits(cx + 11, cy) && hits(cx, cy - 11) && hits(cx, cy + 11)) return null
  const close = all.some((o) => {
    if (o === el || o.contains(el) || el.contains(o)) return false
    const q = o.getBoundingClientRect()
    if (!q.width || !q.height) return false
    const gap = Math.hypot(Math.max(q.left - cx, 0, cx - q.right), Math.max(q.top - cy, 0, cy - q.bottom))
    return gap < MIN / 2
  })
  if (!close) return null
  const name = el.tagName === 'A' ? 'Link' : el.tagName === 'INPUT' || el.tagName === 'SELECT' ? 'Field' : 'Button'
  return {
    el,
    score: MIN / Math.min(r.width, r.height),
    severity: 'warning',
    sourceName: 'Tap size',
    rule: 'tap size',
    message: `${name} is too small to tap`,
    detail: `${Math.round(r.width)} × ${Math.round(r.height)}px, needs ${MIN} × ${MIN}`,
    after: `min-width: ${MIN}px; min-height: ${MIN}px`,
  }
}

/** The one thing on this screen most worth fixing, or null. */
export function firstLook(label: (el: Element) => string): NewFinding | null {
  const best = (list: (Found | null)[]) => {
    for (const f of (list.filter(Boolean) as Found[]).sort((a, b) => b.score - a.score)) {
      const { el, score: _, ...rest } = f
      const selector = selectorFor(el)
      // It has to lead back to the same element, or the pin would land somewhere else.
      if (document.querySelector(selector) === el) return { ...rest, id: `${CHECK}:${rest.rule}:${selector}`, source: CHECK, selector, label: label(el) }
    }
    return null
  }
  const page = [...document.querySelectorAll<HTMLElement>('body *')].filter((el) => !isOverlayNode(el) && !/^(script|style|noscript|template|option|title)$/i.test(el.tagName))
  const text = best(page.slice(0, 4000).map(faintText))
  if (text) return text
  const targets = page.filter((el) => el.matches(TARGETS))
  return best(targets.slice(0, 500).map((el) => smallTarget(el, targets)))
}
