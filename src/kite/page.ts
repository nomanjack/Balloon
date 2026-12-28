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
const standing = (el: HTMLElement | null) => (el?.hasAttribute(HIDDEN) ? ([...document.querySelectorAll<HTMLElement>(`[${TAKE}]`)].find((t) => originalOf.get(t) === el) ?? el) : el)
/** Ties a pin to an element, or to the take standing in for it. Selectors that count siblings slip when a take stands next to them; a mark doesn't. */
export const mark = (key: string, original: HTMLElement | null) => {
  const el = standing(original)
  const at = `data-kite-at-${key}`
  const had = document.querySelector(`[${at}]`)
  if (had === el) return
  had?.removeAttribute(at)
  el?.setAttribute(at, '')
}
export const markOf = (key: string) => `[data-kite-at-${key}]`

/** The job whose take this element is part of. */
export const jobAt = (el: Element) => el.closest(`[${TAKE}]`)?.getAttribute('data-kite-job') ?? null

// ── Picking ─────────────────────────────────────────────────────────────────

/** The element to design for a point on the page: the nearest one with enough to it. */
export function pickable(el: Element | null): HTMLElement | null {
  let cur = el
  while (cur && cur !== document.body && cur !== document.documentElement) {
    if (isOverlayNode(cur)) return null
    // Inside an icon, the icon's owner is what you mean.
    if (cur instanceof HTMLElement && !['BR', 'SPAN', 'B', 'I', 'EM', 'STRONG', 'OPTION'].includes(cur.tagName)) return cur
    cur = cur.parentElement
  }
  return null
}

/** One step out, past wrappers that are the same box. */
export function wider(el: HTMLElement): HTMLElement | null {
  const a = el.getBoundingClientRect()
  let p = el.parentElement
  while (p && p !== document.body) {
    const b = p.getBoundingClientRect()
    if (b.width - a.width > 2 || b.height - a.height > 2) return p
    p = p.parentElement
  }
  return null
}

const ROLE: Record<string, string> = { A: 'Link', BUTTON: 'Button', NAV: 'Navigation', HEADER: 'Header', FOOTER: 'Footer', MAIN: 'Whole page', SECTION: 'Section', ARTICLE: 'Card', ASIDE: 'Sidebar', FORM: 'Form', TABLE: 'Table', UL: 'List', OL: 'List', LI: 'List item', TR: 'Row', TD: 'Cell', TH: 'Column heading', TBODY: 'Table rows', IMG: 'Image', INPUT: 'Field', H1: 'Heading', H2: 'Heading', H3: 'Heading', P: 'Text' }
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
  const walk = (rules: CSSRuleList, wrap: (s: string) => string) => {
    for (const r of rules) {
      if (size > max) return
      if (r instanceof CSSStyleRule) {
        if (!hits(r.selectorText)) continue
        const s = wrap(r.cssText)
        out.push(s)
        size += s.length
      } else if ('cssRules' in r && !(r instanceof CSSKeyframesRule)) {
        const head = r.cssText.slice(0, r.cssText.indexOf('{')).trim()
        walk((r as CSSGroupingRule).cssRules, (s) => wrap(`${head} { ${s} }`))
      }
    }
  }
  for (const sheet of document.styleSheets) {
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
function vocabulary(): string {
  const seen: Record<string, Map<string, number>> = {}
  const add = (k: string, v: string) => {
    if (!v || v === 'none' || v === 'normal' || v === '0px' || v === 'rgba(0, 0, 0, 0)') return
    const m = (seen[k] ??= new Map())
    m.set(v, (m.get(v) ?? 0) + 1)
  }
  for (const el of [...document.querySelectorAll('body *')].slice(0, 1500)) {
    if (isOverlayNode(el) || el.closest(`[${TAKE}]`)) continue
    const r = el.getBoundingClientRect()
    if (!r.width || !r.height) continue
    const cs = getComputedStyle(el)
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
  for (const sheet of document.styleSheets) {
    try {
      for (const r of sheet.cssRules)
        if (r instanceof CSSStyleRule && /(^|,)\s*(:root|html|body)\b/.test(r.selectorText)) for (const p of r.style) if (p.startsWith('--')) vars.push(`${p}: ${r.style.getPropertyValue(p).trim()}`)
    } catch {}
  }
  const top = Object.entries(seen).map(([k, m]) => `${k}: ${[...m].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([v, n]) => `${v} (${n})`).join(' | ')}`)
  return [...top, vars.length ? `CSS variables:\n${[...new Set(vars)].slice(0, 100).join('\n')}` : ''].join('\n')
}

export function describe(el: HTMLElement): { selector: string; label: string; context: Context } {
  return without(document, () => {
    const p = el.parentElement
    const cs = p && getComputedStyle(p)
    const kids = p ? [...p.children].filter((n) => n !== el && !isOverlayNode(n)).map((n) => `<${n.tagName.toLowerCase()}${n.className && typeof n.className === 'string' ? ` class="${n.className}"` : ''}> ${(n.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 100)}`) : []
    return {
      selector: selectorFor(el),
      label: nameOf(el),
      context: {
        path: window.location.pathname,
        width: Math.round(el.getBoundingClientRect().width),
        viewport: document.documentElement.clientWidth,
        html: markup(el, 50_000),
        around: [`Page title: ${document.title}`, p ? `Parent: <${p.tagName.toLowerCase()} class="${p.className}">, display ${cs?.display}, columns ${cs?.gridTemplateColumns}, gap ${cs?.gap}` : '', kids.length ? `Next to it:\n${kids.slice(0, 20).join('\n')}` : ''].filter(Boolean).join('\n'),
        rules: rulesFor(el, 50_000),
        vocabulary: vocabulary(),
      },
    }
  })
}

/** Something they pointed at to borrow from. */
export const reference = (el: HTMLElement, word: string) => ({ word, label: nameOf(el), html: markup(el, 10_000), rules: rulesFor(el, 10_000) })

export const wholePage = () => document.querySelector<HTMLElement>('main') ?? document.body.querySelector<HTMLElement>(':scope > :not([data-overlay], script, style)')
