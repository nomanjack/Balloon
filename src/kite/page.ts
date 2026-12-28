// Everything Kite does to the page itself: reading an element for the
// designers, and standing a take in for it.
import { isOverlayNode, selectorFor } from '../overlay/dom'
import { EASE_OUT, M, SLOW } from '../overlay/tokens'

const TAKE = 'data-kite-take'
const HIDDEN = 'data-kite-hidden'

export interface Context {
  path: string
  width: number
  viewport: number
  html: string
  around: string
  rules: string
  vocabulary: string
}

// ── The page you're pointing at ─────────────────────────────────────────────
// Usually the one Kite is on. With another width in front of you (measure.ts
// puts it there), it's the page in that frame, and everything below works on
// it the same way: an element knows which page it belongs to.

let stage: HTMLIFrameElement | null = null
export const setStage = (el: HTMLIFrameElement | null) => void (stage = el)
const stageDoc = () => stage?.contentDocument ?? null
/** Still on a page that's still there. A frame that's gone keeps its elements, but not its window. */
export const alive = (el: HTMLElement) => el.isConnected && !!el.ownerDocument.defaultView
/** In the frame, not on the page itself. */
export const framed = (el: HTMLElement) => el.ownerDocument !== document

interface Box { left: number; top: number; width: number; height: number }
const NOWHERE: Box = { left: 0, top: 0, width: 0, height: 0 }
/** Where an element is in the window. In the frame, only the part you can see: scrolled away, it's nowhere. */
export function boxOf(el: HTMLElement): Box {
  if (!framed(el)) return el.getBoundingClientRect()
  if (!stage || !alive(el) || el.ownerDocument !== stageDoc()) return NOWHERE
  const f = stage.getBoundingClientRect()
  const k = f.width / stage.offsetWidth
  const r = el.getBoundingClientRect()
  const left = Math.max(f.left, f.left + r.left * k)
  const top = Math.max(f.top, f.top + r.top * k)
  const width = Math.min(f.right, f.left + r.right * k) - left
  const height = Math.min(f.bottom, f.top + r.bottom * k) - top
  return width > 0 && height > 0 ? { left, top, width, height } : NOWHERE
}
/** What you'd mean at a point in the window. */
export function at(x: number, y: number): HTMLElement | null {
  const doc = stageDoc()
  if (!stage || !doc) return pickable(document.elementFromPoint(x, y))
  const f = stage.getBoundingClientRect()
  if (x < f.left || x >= f.right || y < f.top || y >= f.bottom) return null
  const k = f.width / stage.offsetWidth
  return pickable(doc.elementFromPoint((x - f.left) / k, (y - f.top) / k))
}
/** Under a pointer that hasn't moved. */
export function resting(): HTMLElement | null {
  const el = [...document.querySelectorAll(':hover')].at(-1) ?? null
  return pickable(el && el === stage ? ([...(stageDoc()?.querySelectorAll(':hover') ?? [])].at(-1) ?? null) : el)
}

// ── Takes on the page ───────────────────────────────────────────────────────

export interface Drawn {
  id: string
  html: string
  css: string
}

const URL_ATTRS = new Set(['href', 'src', 'xlink:href', 'action', 'formaction', 'poster', 'data', 'srcset'])
const DROP = 'script, iframe, object, embed, link, meta, base, style, noscript, template'

/** The take's one root element, with anything that could run or load from elsewhere taken out. */
export function toElement(doc: Document, html: string): HTMLElement | SVGElement | null {
  // A template's content is inert: nothing in it loads or runs while it's cleaned.
  const t = doc.createElement('template')
  t.innerHTML = html
  t.content.querySelectorAll(DROP).forEach((el) => el.remove())
  for (const el of t.content.querySelectorAll('*'))
    for (const a of [...el.attributes]) {
      const name = a.name.toLowerCase()
      const v = a.value.replace(/[\u0000-\u0020]/g, '').toLowerCase()
      const link = el.tagName === 'A' && name === 'href'
      if (name.startsWith('on') || name === 'srcdoc') el.removeAttribute(a.name)
      else if (URL_ATTRS.has(name) && (/^(javascript|vbscript):/.test(v) || (!link && offsite(v)) || (link && v.startsWith('data:')))) el.removeAttribute(a.name)
      else if (name === 'style' && /url\(/i.test(a.value)) el.setAttribute('style', cleanCss(a.value))
    }
  // SVG animation can write a link after it's been checked.
  t.content.querySelectorAll('set, animate').forEach((el) => /href/i.test(el.getAttribute('attributeName') ?? '') && el.remove())
  const roots = [...t.content.children]
  if (!roots.length) return null
  if (roots.length === 1) return doc.importNode(roots[0], true) as HTMLElement
  const wrap = doc.createElement('div')
  wrap.append(...roots.map((r) => doc.importNode(r, true)))
  return wrap
}
const offsite = (v: string) => /^(https?:)?\/\//.test(v) && !v.startsWith(window.location.origin.toLowerCase())
const cleanCss = (css: string) => css.replace(/@import[^;]+;?/gi, '').replace(/url\(\s*(['"]?)(.*?)\1\s*\)/gi, (m, _q, u: string) => (offsite(u.toLowerCase()) ? 'none' : m))

/** The take's css, held inside its root. */
export function scoped(id: string, css: string): string {
  // Keyframes and other named rules are document-wide by nature: they move out of the scope.
  const named: string[] = []
  const rest = cleanCss(css).replace(/@(?:-webkit-)?(?:keyframes|property|counter-style)\s+[^{]+\{(?:[^{}]|\{[^{}]*\})*\}/g, (m) => {
    named.push(m)
    return ''
  })
  return `${named.join('\n')}\n@scope ([${TAKE}="${id}"]) {\n${rest}\n}`
}

/** When the page stopped being only yours: what moves after this may be Kite's doing. */
let firstTake = Infinity
export const takesSince = () => firstTake

const originalOf = new WeakMap<Element, HTMLElement>()

function styleFor(doc: Document, key: string): HTMLStyleElement {
  const at = `kite-${key}`
  let st = doc.getElementById(at) as HTMLStyleElement | null
  if (!st) {
    st = doc.createElement('style')
    st.id = at
    doc.head.append(st)
  }
  return st
}

/**
 * Stands `take` in for `original`, or puts the original back (null). The
 * original stays where React put it, only hidden, so the app keeps working
 * and nothing is lost whatever a take does.
 */
export function show(doc: Document, key: string, original: HTMLElement | null, take: Drawn | null, fade = false) {
  const current = doc.querySelector<HTMLElement>(`[${TAKE}][data-kite-job="${key}"]`)
  if (current && take && current.getAttribute(TAKE) === take.id && originalOf.get(current) === original) return
  if (current) {
    originalOf.get(current)?.removeAttribute(HIDDEN)
    current.remove()
  }
  if (!take || !original) {
    if (fade && current && original?.isConnected) arrive(original)
    return void doc.getElementById(`kite-${key}`)?.remove()
  }
  const el = toElement(doc, take.html)
  if (!el) return
  if (doc === document) firstTake = Math.min(firstTake, performance.now())
  el.setAttribute(TAKE, take.id)
  el.setAttribute('data-kite-job', key)
  styleFor(doc, 'base').textContent = `[${HIDDEN}] { display: none !important; }`
  styleFor(doc, key).textContent = scoped(take.id, take.css)
  originalOf.set(el, original)
  original.setAttribute(HIDDEN, '')
  original.after(el)
  if (fade) arrive(el)
}
/** Another version in the same place: a short fade says it changed. Opacity only, so a take's own layout is never touched. */
const arrive = (el: Element) => el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: M.pageInMs * SLOW, easing: EASE_OUT })

/** Runs `fn` with every take lifted out, so selectors count the app's own elements only. */
function without<V>(doc: Document, fn: () => V): V {
  const out = [...doc.querySelectorAll<HTMLElement>(`[${TAKE}]`)].map((el) => {
    const at = doc.createComment('')
    el.replaceWith(at)
    return () => at.replaceWith(el)
  })
  try {
    return fn()
  } finally {
    out.forEach((back) => back())
  }
}

export function find(doc: Document, selector: string): HTMLElement | null {
  try {
    return doc.querySelector(`[${TAKE}]`) ? without(doc, () => doc.querySelector<HTMLElement>(selector)) : doc.querySelector<HTMLElement>(selector)
  } catch {
    return null
  }
}

/** What's standing in an element's place right now: a take, or itself. */
const standing = (el: HTMLElement | null) => (el?.hasAttribute(HIDDEN) ? ([...el.ownerDocument.querySelectorAll<HTMLElement>(`[${TAKE}]`)].find((t) => originalOf.get(t) === el) ?? el) : el)
/** Ties a pin to an element, or to the take standing in for it. Selectors that count siblings slip when a take stands next to them; a mark doesn't. */
export const mark = (key: string, original: HTMLElement | null) => {
  if (original && framed(original)) return spot(key, standing(original))
  unspot(key)
  const el = standing(original)
  const at = `data-kite-at-${key}`
  const had = document.querySelector(`[${at}]`)
  if (had === el) return
  had?.removeAttribute(at)
  el?.setAttribute(at, '')
}
export const markOf = (key: string) => `[data-kite-at-${key}]`

// Balloons are tied to elements of the page Kite is on. For one in the frame, an
// empty box follows it from outside, and the balloon, its outline and its card
// are tied to that.
const spots = new Map<string, { el: HTMLElement | null; box: HTMLElement; was: string }>()
let layer: HTMLElement | null = null
let following = 0
let kept: string | null = null
/** The one whose card is open: scrolled away, it waits where it was, so its card stays. */
export const keepSpot = (key: string | null) => void (kept = key)
/** `el` null: it's not on the frame's page (or that page isn't up yet), so its balloon isn't either. */
export function spot(key: string, el: HTMLElement | null) {
  let s = spots.get(key)
  if (!s) {
    const name = `data-kite-at-${key}`
    document.querySelector(`[${name}]`)?.removeAttribute(name)
    if (!layer?.isConnected) {
      layer = document.createElement('div')
      layer.setAttribute('data-kite-spots', '')
      layer.setAttribute('aria-hidden', 'true')
      layer.style.cssText = 'all:initial;position:absolute;left:0;top:0;width:0;height:0;pointer-events:none'
      document.body.append(layer)
    }
    const box = document.createElement('div')
    box.setAttribute(name, '')
    s = { el, box, was: '' }
    spots.set(key, s)
    layer.append(box)
  }
  s.el = el
  if (!following) follow()
}
function unspot(key: string) {
  spots.get(key)?.box.remove()
  spots.delete(key)
}
function follow() {
  following = spots.size ? requestAnimationFrame(follow) : 0
  if (!following || !layer) return void layer?.remove()
  const o = layer.getBoundingClientRect()
  for (const [key, s] of spots) {
    const b = s.el ? boxOf(s.el) : NOWHERE
    if (!b.width && s.el && alive(s.el) && key === kept && s.was) continue
    const now = `position:absolute;left:${b.width ? b.left - o.left : 0}px;top:${b.width ? b.top - o.top : 0}px;width:${b.width}px;height:${b.height}px`
    if (now !== s.was) s.box.style.cssText = s.was = now
  }
}

/** The job whose take this element is part of. */
export const jobAt = (el: Element) => el.closest(`[${TAKE}]`)?.getAttribute('data-kite-job') ?? null

// ── Picking ─────────────────────────────────────────────────────────────────

/** The element to design for a point on the page: the nearest one with enough to it. */
export function pickable(el: Element | null): HTMLElement | null {
  let cur = el
  const doc = el?.ownerDocument
  while (cur && cur !== doc?.body && cur !== doc?.documentElement) {
    if (isOverlayNode(cur)) return null
    // Inside an icon, the icon's owner is what you mean.
    // Not instanceof: an element in the frame is another window's.
    if ('offsetWidth' in cur && !['BR', 'SPAN', 'B', 'I', 'EM', 'STRONG', 'OPTION'].includes(cur.tagName)) return cur as HTMLElement
    cur = cur.parentElement
  }
  return null
}

/** One step out, past wrappers that are the same box. */
export function wider(el: HTMLElement): HTMLElement | null {
  const a = el.getBoundingClientRect()
  let p = el.parentElement
  while (p && p !== el.ownerDocument.body) {
    const b = p.getBoundingClientRect()
    if (b.width - a.width > 2 || b.height - a.height > 2) return p
    p = p.parentElement
  }
  return null
}

const ROLE: Record<string, string> = { A: 'Link', BUTTON: 'Button', NAV: 'Navigation', HEADER: 'Header', FOOTER: 'Footer', MAIN: 'Whole page', SECTION: 'Section', ARTICLE: 'Card', ASIDE: 'Sidebar', FORM: 'Form', SELECT: 'Field', TEXTAREA: 'Field', TABLE: 'Table', UL: 'List', OL: 'List', LI: 'List item', TR: 'Row', TD: 'Cell', TH: 'Column heading', TBODY: 'Table rows', IMG: 'Image', INPUT: 'Field', H1: 'Heading', H2: 'Heading', H3: 'Heading', P: 'Text' }
/** What kind of thing it is, never its words: a problem is with "Text", not with "Amara Osei". */
export const kindName = (el: Element) => (el.tagName === 'MAIN' ? 'The page' : (ROLE[el.tagName] ?? (!el.children.length && el.textContent?.trim() ? 'Text' : 'Block')))
/** What a person would call it: "Section: Needs your review". */
export function nameOf(el: HTMLElement): string {
  const role = ROLE[el.tagName]
  // Its own title, else the heading just above it, else its words when it's only words.
  let above = el.previousElementSibling
  while (above && !/^H[1-6]$/.test(above.tagName)) above = above.previousElementSibling
  const own = el.getAttribute('aria-label') || el.querySelector('h1, h2, h3, h4, caption, legend')?.textContent || (el.children.length ? '' : el.textContent) || (['P', 'BUTTON', 'A'].includes(el.tagName) ? el.textContent : above?.textContent) || el.firstElementChild?.textContent || ''
  const words = own.replace(/\s+/g, ' ').trim()
  const short = words.length > 32 ? `${words.slice(0, 31).trimEnd()}…` : words
  if (el.tagName === 'MAIN') return 'Whole page'
  return [role ?? (short ? '' : 'Block'), short].filter(Boolean).join(': ')
}

// ── What a designer needs to know ───────────────────────────────────────────

export function markup(el: Element, max: number): string {
  const copy = el.cloneNode(true) as Element
  copy.querySelectorAll('script, style, noscript').forEach((n) => n.remove())
  for (const n of [copy, ...copy.querySelectorAll('*')])
    for (const a of [...n.attributes]) {
      if (a.name.startsWith('data-kite')) n.removeAttribute(a.name)
      // What someone typed is theirs: only the field goes along, not its value.
      else if (a.name === 'value' && n.tagName === 'INPUT') n.removeAttribute(a.name)
      else if (a.value.length > 400) n.setAttribute(a.name, `${a.value.slice(0, 120)}…`)
    }
  const s = copy.outerHTML
  return s.length > max ? `${s.slice(0, max)}\n<!-- cut here: the rest repeats or continues like this -->` : s
}

/** The page's own rules that touch the element or anything in it, media queries kept. */
function rulesFor(el: Element, max: number): string {
  const all = [el, ...el.querySelectorAll('*')].slice(0, 1500)
  const out: string[] = []
  let size = 0
  const hits = (sel: string) => {
    // Hover, focus and ::before belong to what they're on.
    const plain = sel.replace(/::?(hover|focus-visible|focus-within|focus|active|before|after|placeholder|marker|visited|disabled|checked)\b(\([^)]*\))?/g, '').trim() || '*'
    if (plain === '*') return false
    try {
      return all.some((n) => n.matches(plain))
    } catch {
      return false
    }
  }
  const win = el.ownerDocument.defaultView!
  const walk = (rules: CSSRuleList, wrap: (s: string) => string) => {
    for (const r of rules) {
      if (size > max) return
      if (r instanceof win.CSSStyleRule) {
        if (!hits(r.selectorText)) continue
        const s = wrap(r.cssText)
        out.push(s)
        size += s.length
      } else if ('cssRules' in r && !(r instanceof win.CSSKeyframesRule)) {
        const head = r.cssText.slice(0, r.cssText.indexOf('{')).trim()
        walk((r as unknown as CSSGroupingRule).cssRules, (s) => wrap(`${head} { ${s} }`))
      }
    }
  }
  for (const sheet of el.ownerDocument.styleSheets) {
    if ((sheet.ownerNode as Element | null)?.id?.startsWith('kite-')) continue
    try {
      walk(sheet.cssRules, (s) => s)
    } catch {
      // Another site's stylesheet: the browser won't show it.
    }
  }
  return out.join('\n').slice(0, max)
}

/** The page's palette, type, corners and spacing, by how often each is used. */
function vocabulary(doc: Document): string {
  const win = doc.defaultView!
  const seen: Record<string, Map<string, number>> = {}
  const add = (k: string, v: string) => {
    if (!v || v === 'none' || v === 'normal' || v === '0px' || v === 'rgba(0, 0, 0, 0)') return
    const m = (seen[k] ??= new Map())
    m.set(v, (m.get(v) ?? 0) + 1)
  }
  for (const el of [...doc.querySelectorAll('body *')].slice(0, 1500)) {
    if (isOverlayNode(el) || el.closest(`[${TAKE}]`)) continue
    const r = el.getBoundingClientRect()
    if (!r.width || !r.height) continue
    const cs = win.getComputedStyle(el)
    if ([...el.childNodes].some((n) => n.nodeType === 3 && n.textContent?.trim())) {
      add('text colour', cs.color)
      add('type (size/line weight tracking)', `${cs.fontSize}/${cs.lineHeight} ${cs.fontWeight} ${cs.letterSpacing}`)
      add('font', cs.fontFamily)
    }
    add('background', cs.backgroundColor)
    if (cs.borderTopWidth !== '0px') add('border', `${cs.borderTopWidth} ${cs.borderTopStyle} ${cs.borderTopColor}`)
    add('radius', cs.borderTopLeftRadius)
    add('shadow', cs.boxShadow)
    add('padding', cs.padding)
    add('gap', cs.gap)
  }
  const vars: string[] = []
  for (const sheet of doc.styleSheets) {
    try {
      for (const r of sheet.cssRules)
        if (r instanceof win.CSSStyleRule && /(^|,)\s*(:root|html|body)\b/.test(r.selectorText)) for (const p of r.style) if (p.startsWith('--')) vars.push(`${p}: ${r.style.getPropertyValue(p).trim()}`)
    } catch {}
  }
  const top = Object.entries(seen).map(([k, m]) => `${k}: ${[...m].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([v, n]) => `${v} (${n})`).join(' | ')}`)
  return [...top, vars.length ? `CSS variables:\n${[...new Set(vars)].slice(0, 100).join('\n')}` : ''].join('\n')
}

export function describe(el: HTMLElement): { selector: string; label: string; context: Context } {
  const doc = el.ownerDocument
  return without(doc, () => {
    const p = el.parentElement
    const cs = p && doc.defaultView!.getComputedStyle(p)
    const kids = p ? [...p.children].filter((n) => n !== el && !isOverlayNode(n)).map((n) => `<${n.tagName.toLowerCase()}${n.className && typeof n.className === 'string' ? ` class="${n.className}"` : ''}> ${(n.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 100)}`) : []
    return {
      selector: selectorFor(el),
      label: nameOf(el),
      context: {
        path: window.location.pathname,
        width: Math.round(el.getBoundingClientRect().width),
        viewport: doc.documentElement.clientWidth,
        html: markup(el, 50_000),
        around: [`Page title: ${doc.title}`, p ? `Parent: <${p.tagName.toLowerCase()} class="${p.className}">, display ${cs?.display}, columns ${cs?.gridTemplateColumns}, gap ${cs?.gap}` : '', kids.length ? `Next to it:\n${kids.slice(0, 20).join('\n')}` : ''].filter(Boolean).join('\n'),
        rules: rulesFor(el, 50_000),
        vocabulary: vocabulary(doc),
      },
    }
  })
}

/** Something they pointed at to borrow from. */
export const reference = (el: HTMLElement, word: string) => ({ word, label: nameOf(el), html: markup(el, 10_000), rules: rulesFor(el, 10_000) })

export const wholePage = (doc = stageDoc() ?? document) => doc.querySelector<HTMLElement>('main') ?? doc.body.querySelector<HTMLElement>(':scope > :not([data-overlay], script, style)')
