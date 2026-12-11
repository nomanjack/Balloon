// The overlay renders inside one shadow root, so the app's CSS can't restyle
// it and its CSS can't leak onto the app. Anything that looks up overlay
// elements goes through here instead of `document`.

let root: ShadowRoot | null = null

export function setOvRoot(r: ShadowRoot | null) {
  root = r
}

/** Find an overlay element. Page elements are still looked up on `document`. */
export function ovQuery<T extends Element = Element>(sel: string): T | null {
  return (root ?? document).querySelector<T>(sel)
}

/** The element an event really started on. Outside the shadow root, `target` is the host. */
export function origin(e: Event): Element | null {
  const t = e.composedPath()[0] ?? e.target
  return t instanceof Element ? t : null
}

/** Every running animation, the overlay's included. */
export function allAnimations(): Animation[] {
  const set = new Set(document.getAnimations())
  root?.getAnimations().forEach((a) => set.add(a))
  return [...set]
}

/** Hold ⌥: pins and the popup let the page have the pointer. Read by the outside-press handlers. */
export const peek = { on: false }

/** Hidden with ⌥H: nothing of the overlay shows and outside presses change nothing. */
export const hiddenNow = { on: false }

// ── Window width ────────────────────────────────────────────────────────────
// Findings remember the width they were found at, named by the app's own
// breakpoints (the widths its CSS switches at), so a prompt can say "at 1440px,
// the 1280-and-up layout" and the UI can say when that isn't what you see now.

let cuts: number[] | null = null
let sheetCount = -1

/** Widths the app's stylesheets switch layout at, in px. Read again only when stylesheets come or go. */
function breakpoints(): number[] {
  if (cuts && document.styleSheets.length === sheetCount) return cuts
  sheetCount = document.styleSheets.length
  const found = new Set<number>()
  const walk = (rules: CSSRuleList) => {
    for (const r of rules) {
      if (r instanceof CSSMediaRule) {
        const text = r.conditionText
        // Each match is a width where a layout starts.
        const px = (n: string, u: string) => parseFloat(n) * (u === 'px' ? 1 : 16)
        // min-width: 768px starts one; max-width: 767px means the next starts at 768.
        for (const m of text.matchAll(/(min|max)-width\s*:\s*([\d.]+)(px|rem|em)/g)) found.add(Math.round(px(m[2], m[3]) + (m[1] === 'max' ? (m[3] === 'px' ? 1 : 0.32) : 0)))
        // Range syntax (Tailwind v4): width >= 48rem, width < 64rem, 768px <= width.
        for (const m of text.matchAll(/width\s*(>=|>|<=|<)\s*([\d.]+)(px|rem|em)/g)) found.add(Math.round(px(m[2], m[3]) + (m[1] === '>' || m[1] === '<=' ? 1 : 0)))
        for (const m of text.matchAll(/([\d.]+)(px|rem|em)\s*(<=|<|>=|>)\s*width/g)) found.add(Math.round(px(m[1], m[2]) + (m[3] === '<' || m[3] === '>=' ? 1 : 0)))
        walk(r.cssRules)
      } else if ('cssRules' in r && (r as CSSGroupingRule).cssRules) walk((r as CSSGroupingRule).cssRules)
    }
  }
  for (const sh of document.styleSheets) {
    try {
      walk(sh.cssRules)
    } catch {
      // Another origin's stylesheet: can't be read, skipped.
    }
  }
  cuts = [...found].filter((v) => v > 0 && v < 4000).sort((a, b) => a - b)
  return cuts
}

export const windowWidth = () => (typeof document === 'undefined' ? 0 : document.documentElement.clientWidth)

/** The layout range a width falls in, e.g. [768, 1023] or [1280, Infinity]. */
export function rangeOf(w: number): [number, number] {
  const c = breakpoints()
  let lo = 0
  let hi = Infinity
  for (const v of c) {
    if (v <= w) lo = v
    else {
      hi = v - 1
      break
    }
  }
  return [lo, hi]
}

/** "1280px and up", "768–1023px", "up to 767px". Null when the app has no breakpoints. */
export function rangeLabel(w: number): string | null {
  if (!breakpoints().length) return null
  const [lo, hi] = rangeOf(w)
  if (hi === Infinity) return `${lo}px and up`
  if (lo === 0) return `up to ${hi}px`
  return `${lo}–${hi}px`
}

/** Same layout as now? Without breakpoints the layout is fluid: a 15% change counts. */
export function sameLayout(a: number, b: number) {
  if (!breakpoints().length) return Math.abs(a - b) < 0.15 * Math.max(a, b)
  const [lo, hi] = rangeOf(a)
  return b >= lo && b <= hi
}
