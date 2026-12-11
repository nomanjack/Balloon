'use client'
// Motion page kit: how an option plays, and the small stand-ins for the
// overlay's surfaces it plays on. Not part of the overlay.
import type { CSSProperties, ReactNode } from 'react'
import { C, MONO, TIP_SHADOW, tint } from '../../src/overlay/tokens'

export type Ctx = {
  /** The state this play moves to (a second click plays it back). */
  on: boolean
  /** Reduce Motion preview: nothing travels, scales or blurs; fades stay. */
  rm: boolean
  /** A duration at the page's speed. */
  t: (ms: number) => number
  later: (fn: () => void, ms: number) => void
  /** Back to the first frame (remounts the stage). */
  reset: () => void
  root: HTMLElement
}
export type Opt = { name: string; note: string; tag?: string; play?: (c: Ctx) => void }
export type Spec = {
  id: string
  group: string
  title: string
  what: string
  h: number
  /** click toggles, hover follows the pointer, loop runs on its own, seq plays once and locks for `seq` ms. */
  trigger?: 'click' | 'hover' | 'loop' | 'seq'
  seq?: number
  stage: (i: number) => ReactNode
  opts: Opt[]
}

// ── Playing ─────────────────────────────────────────────────────────────────
type KF = Record<string, string | number>
const runs = new WeakMap<Element, Map<string, Animation>>()

/**
 * Animates `el` to `to`. Interruptible: when the last move on the same
 * properties hasn't finished, it starts from what's on screen now.
 */
export function go(el: Element | null | undefined, to: KF, o: { ms: number; ease?: string; delay?: number; from?: KF }) {
  if (!el) return
  const keys = Object.keys(to)
  const sig = [...keys].sort().join()
  let m = runs.get(el)
  if (!m) runs.set(el, (m = new Map()))
  const prev = m.get(sig)
  let from = o.from
  if (!from || (prev && prev.playState !== 'finished')) {
    const cs = getComputedStyle(el) as unknown as Record<string, string>
    from = Object.fromEntries(keys.map((k) => [k, cs[k]]))
  }
  prev?.cancel()
  const a = el.animate([from as Keyframe, to as Keyframe], { duration: Math.max(1, o.ms), easing: o.ease ?? EASE, delay: o.delay ?? 0, fill: 'both' })
  m.set(sig, a)
  return a
}

const slots = new WeakMap<Element, Record<string, Animation>>()
/** Any keyframes, one animation per slot on an element. */
export function raw(el: Element | null | undefined, frames: KF[], o: { ms: number; ease?: string; delay?: number; iterations?: number; fill?: FillMode }, slot = 'a') {
  if (!el) return
  const s = slots.get(el) ?? {}
  slots.set(el, s)
  s[slot]?.cancel()
  s[slot] = el.animate(frames as Keyframe[], { duration: Math.max(1, o.ms), easing: o.ease ?? EASE, delay: o.delay ?? 0, iterations: o.iterations ?? 1, fill: o.fill ?? 'both' })
  return s[slot]
}
export const stop = (el: Element | null | undefined, slot = 'a') => el && slots.get(el)?.[slot]?.cancel()

const EASE = 'cubic-bezier(0.23, 1, 0.32, 1)'
export const $ = (c: Ctx, k: string) => c.root.querySelector<HTMLElement>(`[data-k="${k}"]`)
export const $$ = (c: Ctx, k: string) => [...c.root.querySelectorAll<HTMLElement>(`[data-k="${k}"]`)]
/** [leaving, arriving] for a two-state swap. */
export const pair = (c: Ctx, a: string, b: string) => (c.on ? [$(c, a), $(c, b)] : [$(c, b), $(c, a)]) as [HTMLElement, HTMLElement]
/** A colour role's current value (keyframes can't hold var()). */
export const v = (c: Ctx, role: string) => getComputedStyle(c.root).getPropertyValue(`--ov-${role}`).trim()

// Reduce Motion forms: travel, scale and blur drop out; fades stay.
export const ty = (c: Ctx, px: number) => (c.rm ? 'translateY(0px)' : `translateY(${px}px)`)
export const tx = (c: Ctx, px: number | string) => (c.rm ? 'translateX(0px)' : `translateX(${typeof px === 'number' ? `${px}px` : px})`)
export const sc = (c: Ctx, n: number) => (c.rm ? 'scale(1)' : `scale(${n})`)
export const bl = (c: Ctx, px: number) => (c.rm ? 'blur(0px)' : `blur(${px}px)`)
export const T0 = 'translateY(0px)'
export const X0 = 'translateX(0px)'
export const B0 = 'blur(0px)'
/** A fade's duration: Reduce Motion keeps it, at 150ms at most. */
export const d = (c: Ctx, ms: number) => c.t(c.rm ? Math.min(ms, 150) : ms)
/** A move's duration: Reduce Motion makes it instant. */
export const mo = (c: Ctx, ms: number) => (c.rm ? 1 : c.t(ms))

// ── Stand-ins ───────────────────────────────────────────────────────────────
export const LAYER: CSSProperties = { position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, whiteSpace: 'nowrap' }
export const LINKISH: CSSProperties = { textDecorationLine: 'underline', textDecorationColor: C.icon, textUnderlineOffset: 3 }
export const PIN_RING = `0 0 0 1.5px ${MONO[0]}, 0 1px 3px ${tint(MONO[900], 18)}`

/** The user's page: always light, as most sites are. */
export function Site({ children }: { children?: ReactNode }) {
  const bar = (w: string, h: number, top: number, left = 14, bg: string = MONO[300]) => <span style={{ position: 'absolute', left, top, width: w, height: h, borderRadius: h / 2, background: bg }} />
  return (
    <div style={{ position: 'absolute', inset: 0, background: MONO[100] }}>
      {bar('46%', 10, 16, 14, MONO[400])}
      {bar('70%', 6, 36)}
      {bar('58%', 6, 48)}
      <span style={{ position: 'absolute', left: 14, right: 14, top: 66, height: 46, borderRadius: 6, background: MONO[200], boxShadow: `inset 0 0 0 1px ${MONO[300]}` }} />
      {bar('40%', 6, 124)}
      {bar('62%', 6, 136)}
      {children}
    </div>
  )
}

export function Notch({ w, k = 'n', children, style }: { w: number; k?: string; children?: ReactNode; style?: CSSProperties }) {
  return (
    <div
      data-k={k}
      style={{ position: 'absolute', left: '50%', translate: '-50% 0', bottom: 0, width: w, height: 32, background: C.notch, color: C.text, borderRadius: '16px 16px 0 0', filter: 'var(--ov-notch-shadow)', overflow: 'hidden', ...style }}
    >
      {children}
    </div>
  )
}

export function Panel({ k = 'p', w = 228, children, style }: { k?: string; w?: number; children?: ReactNode; style?: CSSProperties }) {
  return (
    <div data-k={k} style={{ position: 'absolute', left: '50%', translate: '-50% 0', width: w, background: C.panel, color: C.text, borderRadius: 16, boxShadow: C.shadow, overflow: 'hidden', ...style }}>
      {children}
    </div>
  )
}

export function Popup({ k, children, style }: { k?: string; children?: ReactNode; style?: CSSProperties }) {
  return (
    <div data-k={k} style={{ position: 'absolute', width: 132, padding: '8px 10px', background: C.popup, color: C.text, borderRadius: 12, boxShadow: 'var(--ov-pop-shadow)', ...style }}>
      {children}
    </div>
  )
}

export const Dot = ({ c, s = 7 }: { c: string; s?: number }) => <span style={{ width: s, height: s, borderRadius: '50%', background: c, flex: `0 0 ${s}px` }} />

export function Num({ n, c, k, style }: { n: ReactNode; c: string; k?: string; style?: CSSProperties }) {
  return (
    <span data-k={k} style={{ width: 18, height: 18, flex: '0 0 18px', borderRadius: '50%', background: c, color: C.onHue, fontSize: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', fontVariantNumeric: 'tabular-nums', ...style }}>
      {n}
    </span>
  )
}

export function Row({ n, c = C.orange, text, k, right, style }: { n?: ReactNode; c?: string; text: string; k?: string; right?: ReactNode; style?: CSSProperties }) {
  return (
    <div data-k={k} style={{ height: 32, display: 'flex', alignItems: 'center', gap: 8, padding: '0 10px', whiteSpace: 'nowrap', overflow: 'hidden', ...style }}>
      {n !== undefined && <Num n={n} c={c} />}
      <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>{text}</span>
      {right}
    </div>
  )
}

export const Head = ({ children, style }: { children: ReactNode; style?: CSSProperties }) => <div style={{ height: 32, padding: '10px 10px 0', ...style }}>{children}</div>

export function Pin({ n, x, y, c, k = 'pin', style, children }: { n: ReactNode; x: string | number; y: number; c: string; k?: string; style?: CSSProperties; children?: ReactNode }) {
  return (
    <span
      data-k={k}
      data-c={c}
      style={{ position: 'absolute', left: x, top: y, translate: '-50% -50%', width: 22, height: 22, borderRadius: '50%', background: c, color: C.onHue, fontSize: 11, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: PIN_RING, fontVariantNumeric: 'tabular-nums', ...style }}
    >
      {n}
      {children}
    </span>
  )
}

export const Tip = ({ children, style }: { children: ReactNode; style?: CSSProperties }) => (
  <span data-k="tip" style={{ position: 'absolute', left: '50%', translate: '-50% 0', bottom: 38, padding: '4px 8px', borderRadius: 8, background: C.notch, color: C.text, boxShadow: TIP_SHADOW, whiteSpace: 'nowrap', transformOrigin: 'bottom center', ...style }}>
    {children}
  </span>
)

export const Check = ({ s = 10 }: { s?: number }) => (
  <svg width={s} height={s} viewBox="0 0 10 10" aria-hidden>
    <path d="M2 5.2 4.2 7.4 8 2.8" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)
export const Chev = () => (
  <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden>
    <path d="M2.5 3.8 5 6.3l2.5-2.5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)
/** A placeholder line of text. */
export const Bar = ({ w, h = 7, o = 1 }: { w: number | string; h?: number; o?: number }) => <span style={{ display: 'block', width: w, height: h, borderRadius: h / 2, background: C.fill2, opacity: o }} />
