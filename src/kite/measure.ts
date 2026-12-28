// What Kite can measure by itself, with no agent: where a page breaks between
// phone and desktop, and how fast this one came up. It would rather miss
// something than be wrong. Nothing leaves the machine.
import { isOverlayNode, selectorFor } from '../overlay/dom'
import { EASE_OUT, M, MONO, NOTCH_H, SLOW, Z, reduced } from '../overlay/tokens'
import { find, kindName, markup, nameOf, setStage, show, takesSince, type Drawn } from './page'

export interface Found {
  rule: string
  severity: 'error' | 'warning' | 'suggestion'
  message: string
  detail: string
  selector: string
  label: string
  html: string
  /** Where it's worst, to go and see it. */
  width?: number
}

// ── Every width ─────────────────────────────────────────────────────────────

export const WIDTHS = [320, 390, 768, 1024, 1440]
/** On the frame a page is measured in: Kite stays out of it. */
const FRAME = 'data-kite-frame'
export const inFrame = () => {
  try {
    return typeof window !== 'undefined' && !!window.frameElement?.hasAttribute(FRAME)
  } catch {
    return false
  }
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
/** Waits until nothing has changed for a moment, or it's been long enough. */
async function settled(doc: Document, quiet = 350, most = 4000) {
  let last = performance.now()
  const seen = new MutationObserver(() => (last = performance.now()))
  seen.observe(doc, { subtree: true, childList: true, attributes: true })
  const end = last + most
  while (performance.now() < end && performance.now() - last < quiet) await wait(50)
  seen.disconnect()
}

/** How tall a screen this wide usually is. */
const tall = (w: number) => (w <= 430 ? 844 : w <= 1024 ? 1180 : 4000)
/** The air around it. */
const EDGE = 24
const SEE = 'data-kite-see'

/**
 * Your page again, at any width. Out of sight it's only measured; `seen`, it's
 * put in front of you to use, with an edge to drag. `onDrag` as you do.
 */
export async function openFrame(seen?: { width?: number; onDrag: (w: number, letGo?: boolean) => void }) {
  const el = document.createElement('iframe')
  el.setAttribute(FRAME, '')
  el.title = 'Your page at another width'
  let width = seen?.width ?? WIDTHS[0]
  let aside = 0
  let closed = false
  let pointing = false
  const box = document.createElement('div')
  box.setAttribute('data-overlay', 'frame')
  // The paper your page is on. It fills the stage and is clipped to the page's
  // size, so a new width is one transition: it turns round from wherever it is,
  // and your page is laid out once, not on every frame.
  const paper = document.createElement('div')
  const edge = document.createElement('div')
  if (seen) {
    box.style.cssText = `all:initial;position:fixed;inset:0;z-index:${Z - 2};background:${MONO[400]};display:block`
    paper.style.cssText = 'all:initial;position:absolute;inset:0;display:block;background:#fff'
    el.style.cssText = 'all:initial;position:absolute;left:0;top:0;display:block;background:#fff;transform-origin:0 0;opacity:0'
    edge.setAttribute('data-kite-edge', '')
    edge.title = 'Drag to change the width'
    // 44px to grab, 4 to see.
    edge.style.cssText = `all:initial;position:absolute;left:0;top:0;width:44px;cursor:ew-resize;touch-action:none;background:linear-gradient(${MONO[600]},${MONO[600]}) 8px center / 4px 40px no-repeat`
    paper.append(el)
    box.append(paper, edge)
  } else {
    // On screen but see-through: a page that's hidden for real never loads its lazy parts.
    box.style.cssText = 'all:initial;position:fixed;left:0;top:0;z-index:-1;opacity:0;pointer-events:none'
    el.style.cssText = 'all:initial;display:block;height:900px'
    box.setAttribute('aria-hidden', 'true')
    box.inert = true
    box.append(el)
  }
  /** Where the page is on the stage: left, width as drawn, and its scale. */
  let now = { left: 0, w: 0, k: 1 }
  /** The paper, the page on it and the edge move as one. */
  const move = (glide: boolean) => {
    const how = glide && !reduced() ? `${M.resizeMs * SLOW}ms ${M.resize.slice(M.resize.indexOf(' ') + 1)}` : ''
    paper.style.transition = how && `clip-path ${how}`
    el.style.transition = edge.style.transition = how && `transform ${how}`
    const h = Math.min(window.innerHeight - NOTCH_H - EDGE * 2, tall(width) * now.k)
    el.style.width = `${width}px`
    el.style.height = `${h / now.k}px`
    el.style.transform = `translate(${now.left}px, ${EDGE}px) scale(${now.k})`
    paper.style.clipPath = `inset(${EDGE}px ${document.documentElement.clientWidth - now.left - now.w}px ${window.innerHeight - EDGE - h}px ${now.left}px round 12px)`
    edge.style.height = `${h}px`
    edge.style.transform = `translate(${now.left + now.w}px, ${EDGE}px)`
  }
  const place = (glide = false) => {
    if (!seen) return void (el.style.width = `${width}px`)
    const vw = document.documentElement.clientWidth
    const k = Math.min(1, (vw - EDGE * 2 - 20) / width)
    const w = width * k
    // A narrow one steps to the left of the open panel; a wide one can't.
    now = { k, w, left: aside && w + 32 <= (vw - aside) / 2 ? ((vw - aside) / 2 - w - 20) / 2 : (vw - w) / 2 }
    move(glide)
  }
  place()
  const resized = () => place()
  window.addEventListener('resize', resized)
  let finger: number | null = null
  edge.onpointerdown = (e) => {
    // One finger at a time.
    if (finger !== null) return
    finger = e.pointerId
    edge.setPointerCapture(e.pointerId)
    e.preventDefault()
    // From where it is right now, even halfway through a move.
    const x = new DOMMatrix(getComputedStyle(edge).transform).e
    const from = { x: e.clientX, edge: x, mid: now.left + now.w / 2, k: now.k }
    el.style.pointerEvents = 'none'
    const most = Math.min(1920, (document.documentElement.clientWidth - EDGE * 2 - 20) / from.k)
    edge.onpointermove = (m) => {
      if (m.pointerId !== finger) return
      // The edge is the finger: no easing, and the same scale until it's let go.
      const raw = ((from.edge + m.clientX - from.x - from.mid) * 2) / from.k
      const held = Math.min(most, Math.max(240, raw))
      // Past the end it gives a little instead of stopping dead.
      width = Math.round(held + (raw - held) * 0.2)
      now = { k: from.k, w: width * from.k, left: from.mid - (width * from.k) / 2 }
      move(false)
      seen?.onDrag(Math.round(held))
    }
    edge.onpointerup = edge.onpointercancel = (u) => {
      if (u.pointerId !== finger) return
      finger = null
      edge.onpointermove = null
      el.style.pointerEvents = pointing ? 'none' : ''
      width = Math.round(Math.min(most, Math.max(240, width)))
      place(true)
      seen?.onDrag(width, true)
    }
  }
  if (seen) {
    box.animate([{ opacity: 0 }, { opacity: 1 }], { duration: M.pageInMs * SLOW, easing: EASE_OUT })
    if (!reduced()) paper.animate([{ scale: 0.97 }, { scale: 1 }], { duration: M.pageInMs * SLOW, easing: EASE_OUT })
  }
  // The page behind stays put. While you point, the wheel scrolls the one in front.
  box.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      const by = (e.deltaMode ? 16 : 1) / now.k
      if (pointing) el.contentWindow?.scrollBy({ left: e.deltaX * by, top: e.deltaY * by, behavior: 'instant' })
    },
    { passive: false },
  )
  // Kite's keys work from inside it too, and a press there closes an open card like one on the page does.
  const pass = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' && e.key !== 'Alt' && !(e.altKey && /^Key[KRH]$/.test(e.code)) && e.code !== 'KeyK') return
    if (e.key === 'Escape' || e.altKey) e.preventDefault()
    window.dispatchEvent(new KeyboardEvent(e.type, { key: e.key, code: e.code, altKey: e.altKey, metaKey: e.metaKey, ctrlKey: e.ctrlKey, shiftKey: e.shiftKey, repeat: e.repeat, bubbles: true, cancelable: true }))
  }
  el.addEventListener('load', () => {
    if (!seen) return
    el.contentWindow?.addEventListener('keydown', pass, true)
    el.contentWindow?.addEventListener('keyup', pass, true)
    el.contentWindow?.addEventListener('mousedown', () => box.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })), true)
  })
  el.src = window.location.href
  document.body.append(box)
  /** `now`: from the keyboard, so nothing plays. */
  const close = (now = false) => {
    if (closed) return
    closed = true
    if (seen) setStage(null)
    window.removeEventListener('resize', resized)
    if (!seen || now) return box.remove()
    // Your own page takes clicks again at once, not when this has faded.
    box.style.pointerEvents = el.style.pointerEvents = edge.style.pointerEvents = paper.style.pointerEvents = 'none'
    box.animate([{ opacity: getComputedStyle(box).opacity }, { opacity: 0 }], { duration: M.pageOutMs * SLOW, easing: EASE_OUT, fill: 'forwards' }).onfinish = () => box.remove()
  }
  try {
    await Promise.race([
      new Promise((ok) => el.addEventListener('load', ok, { once: true })),
      wait(20_000).then(() => {
        throw new Error('The page took too long to load')
      }),
    ])
    // A page that refuses to be framed loads the browser's own error page, which can't be read.
    const doc = el.contentDocument
    if (!doc?.body?.childElementCount || doc.location.href === 'about:blank') throw new Error('This app won’t load in a frame, so other widths can’t be shown')
    if (doc.location.pathname !== window.location.pathname) throw new Error('The page sent itself somewhere else')
    await settled(doc)
    // Not a white sheet that turns into a page: it comes up once it's there.
    if (seen) {
      if (!closed) setStage(el)
      el.style.opacity = '1'
      el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: M.pageInMs * SLOW, easing: EASE_OUT })
    }
    return {
      /** Read again each time: the page in it may reload. */
      get doc() {
        return el.contentDocument ?? doc
      },
      get width() {
        return width
      },
      get open() {
        return !closed
      },
      /** `quick`: from the keyboard, so it's there at once. */
      async size(w: number, quick = false) {
        width = w
        place(!quick)
        await wait(60)
        await settled(this.doc, 120, 1200)
      },
      /** The panel is open, this wide: keep clear of it when there's room. */
      beside(panel: number) {
        if (aside === panel) return
        aside = panel
        if (finger === null) place(true)
      },
      /** Pointing: your clicks and keys are Kite's, not the page's. */
      point(on: boolean) {
        pointing = on
        if (finger === null) el.style.pointerEvents = on ? 'none' : ''
        if (on && document.activeElement === el) {
          el.blur()
          window.focus()
        }
      },
      close,
    }
  } catch (e) {
    close()
    throw e
  }
}
export type Frame = Awaited<ReturnType<typeof openFrame>>

/** Outlines what breaks at the width it's at now, and says it in a few words. */
export function live(f: Frame): { n: number; text: string } {
  const doc = f.doc
  if (!doc?.body) return { n: 0, text: '' }
  const list = breaks(doc)
  const seen = new Set<string>()
  const each = list.filter((b) => {
    const key = `${b.rule} ${alike(selectorFor(b.el))}`
    return !seen.has(key) && seen.add(key)
  })
  let st = doc.getElementById('kite-see')
  if (!st) {
    st = doc.createElement('style')
    st.id = 'kite-see'
    st.textContent = `[${SEE}] { outline: 2px solid #ff3b4e !important; outline-offset: -2px !important; }`
    doc.head.append(st)
  }
  const now = new Set<Element>(list.flatMap((b) => (b.on ? [b.el, b.on] : [b.el])))
  doc.querySelectorAll(`[${SEE}]`).forEach((el) => !now.has(el) && el.removeAttribute(SEE))
  now.forEach((el) => !el.hasAttribute(SEE) && el.setAttribute(SEE, ''))
  return { n: each.length, text: !each.length ? 'everything fits' : each.length === 1 ? sayBreak(each[0]) : `${each.length} things break` }
}
const sayBreak = (b: Break) =>
  ({
    wide: `${b.row && kindName(b.el) === 'Block' ? 'Row' : kindName(b.el)} runs off the screen`,
    over: `${kindName(b.el)} overlaps ${b.on ? kindName(b.on).toLowerCase() : 'something'}`,
    cut: 'Text is cut off',
    tap: `${b.el.tagName === 'A' ? 'Link' : b.el.tagName === 'SELECT' ? 'Field' : 'Button'} is too small to tap`,
  })[b.rule]

/** `row`: its parts don't fit side by side. `on`: what it's on top of. */
type Break = { rule: 'wide' | 'over' | 'cut' | 'tap'; el: HTMLElement; by: number; size?: string; row?: boolean; on?: HTMLElement }

interface Piece { el: Element; l: number; t: number; r: number; b: number; h: number }
const CONTROL = 'button, input:not([type=hidden]), select, textarea, [role=button]'
/**
 * Things in the page's own flow that land on each other: a button on the text
 * beside it. What's placed on purpose is left alone: anything positioned, moved
 * by a transform or a negative margin, or put in the same grid cell.
 */
function overlaps(doc: Document, all: HTMLElement[]): Break[] {
  const win = doc.defaultView!
  const styles = new Map<Element, CSSStyleDeclaration>()
  const css = (el: Element) => styles.get(el) ?? (styles.set(el, win.getComputedStyle(el)), styles.get(el)!)
  /** What can be seen of anything inside `el`. Null: nothing. */
  type Area = { l: number; t: number; r: number; b: number }
  const areas = new Map<Element, Area | null>()
  const area = (el: Element | null): Area | null => {
    if (!el || el === doc.documentElement) return { l: -1e6, t: -1e6, r: 1e6, b: 1e6 }
    const had = areas.get(el)
    if (had !== undefined) return had
    let a = area(el.parentElement)
    const cs = css(el)
    if (a && (cs.visibility === 'hidden' || cs.opacity === '0')) a = null
    if (a && el !== doc.body && (cs.overflowX !== 'visible' || cs.overflowY !== 'visible')) {
      const r = el.getBoundingClientRect()
      a = { l: Math.max(a.l, r.left), t: Math.max(a.t, r.top), r: Math.min(a.r, r.right), b: Math.min(a.b, r.bottom) }
    }
    areas.set(el, a)
    return a
  }
  const pieces: Piece[] = []
  // `trim`: a line of text is taller than its letters, so lines that only touch don't count.
  const add = (el: Element, r: DOMRect, within: Element | null, trim: number) => {
    const a = area(within)
    if (!a || r.width < 4 || r.height < 4) return
    const p = { el, l: Math.max(a.l, r.left + 1), t: Math.max(a.t, r.top + trim), r: Math.min(a.r, r.right - 1), b: Math.min(a.b, r.bottom - trim), h: r.height }
    if (p.r - p.l > 2 && p.b - p.t > 2) pieces.push(p)
  }
  const range = doc.createRange()
  for (const el of all) {
    if (pieces.length > 3000) break
    if (el.matches(`${CONTROL}, img, video, canvas`)) add(el, el.getBoundingClientRect(), el.parentElement, 1)
    let bare = !el.childElementCount
    for (const n of el.childNodes) {
      if (n.nodeType === 3 && n.textContent?.trim()) {
        bare = false
        range.selectNodeContents(n)
        for (const r of range.getClientRects()) add(el, r, el, r.height * 0.28)
      } else if (n.nodeName.toLowerCase() === 'svg') add(n as Element, (n as Element).getBoundingClientRect(), el, 1)
    }
    // An empty block with a fill: a wireframe's bar, a swatch.
    if (bare && !el.matches(`${CONTROL}, img, video, canvas`) && css(el).backgroundColor !== 'rgba(0, 0, 0, 0)') add(el, el.getBoundingClientRect(), el.parentElement, 1)
  }
  /** Put where it is by hand, somewhere between it and what they share. */
  const placed = (el: Element, top: Element) => {
    for (let p: Element | null = el; p && p !== top; p = p.parentElement) {
      const cs = css(p)
      if (/absolute|fixed|sticky/.test(cs.position) || (cs.position === 'relative' && [cs.left, cs.top, cs.right, cs.bottom].some((v) => v !== 'auto' && v !== '0px')) || cs.transform !== 'none' || cs.translate !== 'none' || cs.float !== 'none') return true
      if ([cs.marginLeft, cs.marginTop, cs.marginRight, cs.marginBottom].some((v) => v.startsWith('-'))) return true
    }
    return false
  }
  const under = (el: Element, top: Element) => {
    while (el.parentElement && el.parentElement !== top) el = el.parentElement
    return el
  }
  const stacked = (a: Element, b: Element, top: Element) => {
    if (!css(top).display.includes('grid')) return false
    const [x, y] = [css(under(a, top)), css(under(b, top))]
    return x.gridRowStart !== 'auto' && x.gridColumnStart !== 'auto' && x.gridRowStart === y.gridRowStart && x.gridColumnStart === y.gridColumnStart
  }
  const html = (el: Element) => ('offsetWidth' in el ? el : el.parentElement) as HTMLElement
  const out = new Map<Element, Break>()
  pieces.sort((a, b) => a.t - b.t)
  for (let i = 0; i < pieces.length; i++) {
    const a = pieces[i]
    for (let k = i + 1; k < pieces.length && pieces[k].t < a.b - 3; k++) {
      const b = pieces[k]
      const w = Math.min(a.r, b.r) - Math.max(a.l, b.l)
      const h = Math.min(a.b, b.b) - b.t
      if (w < 4 || h < 3 || a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el)) continue
      let top: Element = a.el
      while (!top.contains(b.el)) top = top.parentElement!
      // Words in one sentence, or a word in a control that's already counted.
      if (placed(a.el, top) || placed(b.el, top) || stacked(a.el, b.el, top)) continue
      if (a.el.parentElement?.closest(CONTROL) || b.el.parentElement?.closest(CONTROL)) continue
      // Said of the button, not of the text it's on; else of the one that's drawn last.
      const [ca, cb] = [a.el.matches(CONTROL), b.el.matches(CONTROL)]
      const later = !!(a.el.compareDocumentPosition(b.el) & 4)
      const [el, on] = (ca !== cb ? cb : later) ? [html(b.el), html(a.el)] : [html(a.el), html(b.el)]
      const by = Math.round(Math.min(w, h))
      if (el !== on && by > (out.get(el)?.by ?? 0)) out.set(el, { rule: 'over', el, on, by })
    }
  }
  return [...out.values()]
}

/** What doesn't hold at the width the frame has now. `root`: only that, and what's in it. */
export function breaks(doc: Document, root?: Element | null): Break[] {
  const win = doc.defaultView!
  const page = doc.documentElement.clientWidth
  const out: Break[] = []
  const all = (root ? [root, ...root.querySelectorAll('*')] : [...doc.body.querySelectorAll('*')]).slice(0, 5000).filter((n) => !isOverlayNode(n) && 'offsetWidth' in n && n.checkVisibility()) as HTMLElement[]
  const past = (el: Element) => el.getBoundingClientRect().right - page
  /** Inside something that scrolls or crops on purpose: a carousel, a wide table in its own scroller. */
  const held = (el: Element) => {
    for (let p = el.parentElement; p && p !== doc.body && p !== doc.documentElement; p = p.parentElement) if (win.getComputedStyle(p).overflowX !== 'visible') return true
    return false
  }
  /** Small enough by itself, but pushed off by what's beside it: then it's the row that doesn't fit. */
  const rowOf = (el: HTMLElement) => {
    const p = el.parentElement
    if (el === root || !p || p === doc.body || p === doc.documentElement || el.getBoundingClientRect().width > page) return null
    const across = /flex|grid/.test(win.getComputedStyle(p).display)
    const r = el.getBoundingClientRect()
    return across && [...p.children].some((n) => n !== el && n.getBoundingClientRect().width > 1 && n.getBoundingClientRect().right <= r.left + 1 && n.getBoundingClientRect().bottom > r.top && n.getBoundingClientRect().top < r.bottom) ? p : null
  }
  const rows = new Map<HTMLElement, Break>()
  const wide = doc.documentElement.scrollWidth > page + 1 || doc.body.scrollWidth > page + 1
  for (const el of all) {
    const r = el.getBoundingClientRect()
    if (r.width < 2 || r.height < 2) continue
    const cs = win.getComputedStyle(el)
    if (cs.visibility === 'hidden' || cs.display === 'contents') continue
    if (wide && past(el) > 1 && r.left < page && cs.position !== 'fixed' && !(el !== root && el.parentElement && el.parentElement !== doc.body && past(el.parentElement) > 1) && !held(el)) {
      const by = Math.round(past(el))
      const row = rowOf(el)
      const had = row && rows.get(row)
      if (had) had.by = Math.max(had.by, by)
      else {
        const b: Break = row ? { rule: 'wide', el: row, by, row: true } : { rule: 'wide', el, by }
        if (row) rows.set(row, b)
        out.push(b)
      }
    }
    const words = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent?.trim())
    if (words && /hidden|clip/.test(cs.overflowX) && cs.textOverflow !== 'ellipsis' && el.scrollWidth > el.clientWidth + 2) out.push({ rule: 'cut', el, by: el.scrollWidth - el.clientWidth })
    // A link in a sentence is as tall as its line: that's allowed.
    if (page <= 430 && el.matches('a, button, select, [role=button]') && cs.display !== 'inline' && Math.min(r.width, r.height) < 24 && !el.closest('[aria-hidden=true], [inert]')) out.push({ rule: 'tap', el, by: Math.round(24 - Math.min(r.width, r.height)), size: `${Math.round(r.width)} × ${Math.round(r.height)}px` })
  }
  return [...out, ...overlaps(doc, all)]
}

/** What holds both: to part two things, you need to see them together. */
const shared = (a: Element, b: Element) => {
  let p = a
  while (!p.contains(b)) p = p.parentElement!
  return p
}
const at = (ws: number[]) => (ws.length === 1 ? `At ${ws[0]}px` : `At ${ws.slice(0, -1).join(', ')} and ${ws.at(-1)}px`)
/** Rows, cards and list items made alike are one problem, not five. */
const alike = (selector: string) => selector.replace(/:nth-of-type\(\d+\)/g, '')

const quoted = (el?: HTMLElement) => {
  const words = el && (el.getAttribute('aria-label') ?? el.textContent ?? '').replace(/\s+/g, ' ').trim()
  return words ? `“${words.length > 40 ? `${words.slice(0, 39).trimEnd()}…` : words}”` : `the ${el ? kindName(el).toLowerCase() : 'part'} beside it`
}

/** What breaks between phone and desktop. `onWidth` as each is done. */
export async function checkWidths(onWidth: (i: number) => void = () => {}, frame?: Frame): Promise<Found[]> {
  const f = frame ?? (await openFrame())
  try {
    const seen = new Map<string, { b: Break; at: number; found: Found; widths: Set<number>; same: Set<string> }>()
    for (const [i, w] of WIDTHS.entries()) {
      onWidth(i)
      await f.size(w)
      // Long enough to see, when you're watching.
      if (frame) await wait(350)
      for (const b of breaks(f.doc)) {
        const selector = selectorFor(b.el)
        const key = `${b.rule} ${alike(selector)}`
        const had = seen.get(key)
        if (had) {
          had.widths.add(w)
          had.same.add(selector)
          if (b.by > had.b.by) (had.b = { ...b, el: had.b.el }), (had.at = w)
        } else
          seen.set(key, {
            b,
            at: w,
            widths: new Set([w]),
            same: new Set([selector]),
            found: { rule: b.rule, severity: b.rule === 'wide' || b.rule === 'over' ? 'error' : 'warning', message: sayBreak(b), detail: '', selector, label: nameOf(b.el), html: markup(b.on ? shared(b.el, b.on) : b.el, 8000) },
          })
      }
    }
    const rank = { wide: 0, over: 1, cut: 2, tap: 3 }
    return [...seen.values()]
      .sort((a, b) => rank[a.b.rule] - rank[b.b.rule] || b.b.by - a.b.by)
      .slice(0, 8)
      .map(({ b, at: worst, found, widths, same }) => {
        const ws = [...widths]
        const more = same.size > 1 ? ` ${same.size - 1} more like it.` : ''
        const what = { wide: `it runs ${ws.length > 1 ? 'up to ' : ''}${b.by}px past the edge.`, over: `it’s on top of ${quoted(b.on)}.`, cut: `${b.by}px of its text is hidden.`, tap: `it’s ${b.size}. Fingers need 24 × 24.` }[b.rule]
        return { ...found, width: worst, detail: `${at(ws)}, ${what}${more}` }
      })
  } finally {
    if (!frame) f.close()
  }
}

/** Measured again, after a fix: whether that same problem is still there. The fix may have wrapped or moved it, so its name counts too. */
export async function stillBreaks(rule: string, selector: string, label: string): Promise<Found | undefined> {
  return (await checkWidths()).find((f) => f.rule === rule && (alike(f.selector) === alike(selector) || f.label === label))
}

export interface Fit {
  ok: boolean
  text: string
}
/** Whether each take holds, stood in for its element at every width. */
export async function fitTakes(key: string, selector: string, takes: Drawn[]): Promise<Record<string, Fit>> {
  const f = await openFrame()
  const out: Record<string, Fit> = {}
  try {
    for (const t of takes) {
      const el = find(f.doc, selector)
      if (!el) break
      show(f.doc, key, el, t)
      const root = f.doc.querySelector(`[data-kite-job="${key}"]`)
      let worst: { w: number; by: number } | null = null
      let cut = 0
      let over = ''
      for (const w of WIDTHS) {
        await f.size(w)
        for (const b of breaks(f.doc, root)) {
          if (b.rule === 'wide' && b.by > (worst?.by ?? 0)) worst = { w, by: b.by }
          if (b.rule === 'cut') cut ||= w
          if (b.rule === 'over') over ||= `At ${w}px ${kindName(b.el).toLowerCase()} overlaps ${kindName(b.on!).toLowerCase()}`
        }
      }
      out[t.id] = worst ? { ok: false, text: `At ${worst.w}px it runs ${worst.by}px past the edge` } : over ? { ok: false, text: over } : cut ? { ok: false, text: `At ${cut}px some text is cut off` } : { ok: true, text: `Holds from ${WIDTHS[0]} to ${WIDTHS.at(-1)}px` }
      show(f.doc, key, null, null)
    }
    return out
  } finally {
    f.close()
  }
}

// ── Speed ───────────────────────────────────────────────────────────────────

interface Shift extends PerformanceEntry {
  value: number
  hadRecentInput: boolean
  sources?: { node?: Node | null }[]
}
type Paint = PerformanceEntry & { element?: Element | null }
type Press = PerformanceEntry & { target?: Node | null; processingStart: number }

const seen = { lcp: null as { at: number; el: Element | null } | null, shifts: [] as { at: number; by: number; el: Element | null }[], press: null as { ms: number; el: Element | null } | null }
const pageEl = (n?: Node | null) => {
  const el = n instanceof HTMLElement ? n : (n?.parentElement ?? null)
  return el && !isOverlayNode(el) && !el.closest('[data-kite-take]') ? el : null
}
/** Reads what the browser has kept since the page loaded, and goes on listening. Returns the end of it. */
export function watchSpeed() {
  const on = (type: string, fn: (e: PerformanceEntry) => void, more = {}) => {
    try {
      const o = new PerformanceObserver((l) => l.getEntries().forEach(fn))
      o.observe({ type, buffered: true, ...more } as PerformanceObserverInit)
      return () => o.disconnect()
    } catch {
      return () => {}
    }
  }
  const ends = [
    on('largest-contentful-paint', (e) => {
      const el = (e as Paint).element ?? null
      // Kite's own words count too, but come without their element: only what's surely your page is kept.
      if (el && !isOverlayNode(el) && e.startTime < takesSince()) seen.lcp = { at: e.startTime, el }
    }),
    on('layout-shift', (e) => {
      const s = e as Shift
      const el = s.sources?.map((x) => pageEl(x.node)).find(Boolean) ?? null
      // Only as it loads: later moves here are mostly takes coming and going, or your own edits reloading.
      if (!s.hadRecentInput && el && s.startTime < takesSince() && s.startTime < 10_000) seen.shifts.push({ at: s.startTime, by: s.value, el })
    }),
    on('event', (e) => {
      const p = e as Press
      const el = pageEl(p.target)
      if (el && /^(click|keydown|pointerup)$/.test(p.name) && p.duration > (seen.press?.ms ?? 0)) seen.press = { ms: p.duration, el }
    }, { durationThreshold: 40 }),
  ]
  return () => {
    ends.forEach((end) => end())
    seen.shifts = []
  }
}

/** The worst second or so of movement, as the browser vendors count it. */
function moved() {
  let worst = { by: 0, el: null as Element | null }
  let now = { by: 0, from: 0, last: -9999, top: 0, el: null as Element | null }
  for (const s of seen.shifts) {
    if (s.at - now.last > 1000 || s.at - now.from > 5000) now = { by: 0, from: s.at, last: s.at, top: 0, el: null }
    now.by += s.by
    now.last = s.at
    if (s.by > now.top) (now.top = s.by), (now.el = s.el)
    if (now.by > worst.by) worst = { by: now.by, el: now.el }
  }
  return worst
}

export const size = (b: number) => (b >= 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.round(b / 1000)} KB`)
const secs = (ms: number) => `${(ms / 1000).toFixed(1)}s`

export interface Stat {
  name: string
  goal: string
  value: string
  over?: boolean
}
/** How this load of the page went. A number that isn't known yet says so. */
export function speedStats(): Stat[] {
  const files = performance.getEntriesByType('resource') as PerformanceResourceTiming[]
  const of = (re: RegExp, by: string[]) => files.filter((f) => !/127\.0\.0\.1:|localhost:48\d\d/.test(new URL(f.name).host) && (re.test(new URL(f.name).pathname) || by.includes(f.initiatorType))).reduce((n, f) => n + f.encodedBodySize, 0)
  const cls = moved().by
  return [
    { name: 'Main content shows', goal: 'Aim for 2.5s or less', value: seen.lcp ? secs(seen.lcp.at) : 'Not measured', over: !!seen.lcp && seen.lcp.at > 2500 },
    { name: 'Layout moves', goal: 'Aim for 0.1 or less', value: cls.toFixed(2), over: cls > 0.1 },
    { name: 'Slowest response', goal: 'Aim for 200ms or less', value: seen.press ? `${Math.round(seen.press.ms)}ms` : 'None over 40ms', over: !!seen.press && seen.press.ms > 200 },
    { name: 'Images', goal: 'Downloaded on this page', value: size(of(/\.(png|jpe?g|gif|webp|avif|svg)$/i, ['img', 'image'])) },
    { name: 'Scripts', goal: 'Much smaller once built', value: size(of(/\.m?js$/i, ['script'])) },
  ]
}

/** What's slow, tied to the element that is. */
export function checkSpeed(): Found[] {
  const out: (Omit<Found, 'selector' | 'label' | 'html'> & { el: Element | null })[] = []
  const lcp = seen.lcp
  if (lcp && lcp.at > 2500) out.push({ rule: 'lcp', severity: lcp.at > 4000 ? 'error' : 'warning', message: 'The main content shows late', detail: `It took ${secs(lcp.at)} here in development. Aim for 2.5s.`, el: lcp.el })
  const shift = moved()
  if (shift.by > 0.1) out.push({ rule: 'shift', severity: shift.by > 0.25 ? 'error' : 'warning', message: 'This moves while the page loads', detail: `The layout moved by ${shift.by.toFixed(2)}, and this moved most. Aim for 0.1.`, el: shift.el })
  if (seen.press && seen.press.ms > 200) out.push({ rule: 'press', severity: seen.press.ms > 500 ? 'error' : 'warning', message: 'Slow to respond', detail: `It took ${Math.round(seen.press.ms)}ms to answer a click or key here in development. Aim for 200ms.`, el: seen.press.el })
  const bytes = new Map((performance.getEntriesByType('resource') as PerformanceResourceTiming[]).map((f) => [f.name, f.encodedBodySize]))
  const big = [...document.images]
    .filter((i) => i.complete && i.naturalWidth && !isOverlayNode(i) && !i.closest('[data-kite-take]') && !/\.svg($|\?)|^data:image\/svg/i.test(i.currentSrc))
    .map((i) => {
      const r = i.getBoundingClientRect()
      return { i, r, times: Math.min(i.naturalWidth / (r.width * devicePixelRatio), i.naturalHeight / (r.height * devicePixelRatio)), kb: bytes.get(i.currentSrc) ?? 0 }
    })
    .filter(({ i, r, times }) => r.width > 0 && r.height > 0 && times > 2 && i.naturalWidth * i.naturalHeight > 400_000)
    .sort((a, b) => b.kb - a.kb || b.times - a.times)
  for (const { i, r, times, kb } of big) out.push({ rule: 'image', severity: kb > 500_000 ? 'warning' : 'suggestion', message: 'Image is bigger than it’s shown', detail: `${i.naturalWidth} × ${i.naturalHeight}, shown at ${Math.round(r.width)} × ${Math.round(r.height)}: ${times.toFixed(1)}× what this screen needs.${kb ? ` ${size(kb)}.` : ''}`, el: i })
  return out.flatMap(({ el, ...f }) => (el?.isConnected ? [{ ...f, selector: selectorFor(el), label: nameOf(el as HTMLElement), html: markup(el, 8000) }] : [])).slice(0, 8)
}
