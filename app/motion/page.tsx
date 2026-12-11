'use client'
// Every motion and loading state in Overlay on one page, each on the surface
// it lives on, with five ways to play it. A is what ships today; E is Emil Kowalski's way.
import { useEffect, useRef, useState } from 'react'
import { C, GLOBAL_CSS, MONO, themeCSS } from '../../src/overlay/tokens'
import type { Ctx, Spec } from './kit'
import { SHIPS, SPECS } from './specs'

type Theme = 'light' | 'dark'
const L = ['A', 'B', 'C', 'D', 'E']
const GROUPS = [...new Set(SPECS.map((s) => s.group))]
const SPEEDS: [number, string][] = [
  [1, '1×'],
  [0.5, '½×'],
  [0.25, '¼×'],
]
const KEY = 'overlay.motion'

export default function MotionPage() {
  const [theme, setTheme] = useState<Theme>('light')
  const [speed, setSpeed] = useState(1)
  const [rm, setRm] = useState(false)
  const [picks, setPicks] = useState<Record<string, number>>({})
  const [copied, setCopied] = useState<null | boolean>(null)
  const loaded = useRef(false)
  useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem(KEY) ?? '{}')
      if (v.theme) setTheme(v.theme)
      if (v.picks) setPicks(v.picks)
    } catch {}
    loaded.current = true
  }, [])
  useEffect(() => {
    if (!loaded.current) return
    try {
      localStorage.setItem(KEY, JSON.stringify({ theme, picks }))
    } catch {}
  }, [theme, picks])

  const picked = Object.keys(picks).length
  const copy = async () => {
    const lines = SPECS.map((s) => {
      const i = picks[s.id]
      return i === undefined ? `${s.id}: not picked (A stays)` : `${s.id}: ${L[i]} · ${s.opts[i].name}`
    })
    let ok = false
    try {
      await navigator.clipboard.writeText(`Motion picks\n${lines.join('\n')}`)
      ok = true
    } catch {}
    setCopied(ok)
    setTimeout(() => setCopied(null), 1400)
  }

  return (
    <div data-overlay-root data-rm={rm || undefined} style={{ minHeight: '100vh', background: C.panel, color: C.text, padding: '0 24px 120px' }}>
      <style>{themeCSS(theme) + GLOBAL_CSS + PAGE_CSS}</style>
      <header style={{ position: 'sticky', top: 0, zIndex: 10, margin: '0 -24px 8px', padding: '14px 24px', background: C.panel, boxShadow: `0 1px 0 ${C.hairline}`, display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
        <div style={{ marginRight: 'auto', minWidth: 220 }}>
          <div>Overlay motion</div>
          <div style={{ color: C.text2 }}>
            {SPECS.length} motions, five ways each. A is how it was; the one marked Ships is in the overlay now. E is Emil Kowalski’s way. Click a stage to play it, again to reverse.
          </div>
        </div>
        <Seg label="Theme" value={theme} options={[['light', 'Light'], ['dark', 'Dark']]} onChange={(v) => setTheme(v as Theme)} />
        <Seg label="Speed" value={String(speed)} options={SPEEDS.map(([n, l]) => [String(n), l])} onChange={(v) => setSpeed(Number(v))} />
        <Seg label="Reduce Motion" value={rm ? 'on' : 'off'} options={[['off', 'Full motion'], ['on', 'Reduce Motion']]} onChange={(v) => setRm(v === 'on')} />
        <button onClick={copy} style={{ height: 28, padding: '0 12px', borderRadius: 14, background: C.primary, color: C.onPrimary }}>
          <span style={{ display: 'inline-grid' }}>
            {['Copy picks (00)', 'Copied', 'Copy failed'].map((l, k) => (
              <span key={l} style={{ gridArea: '1/1', visibility: (k === 0 && copied === null) || (k === 1 && copied === true) || (k === 2 && copied === false) ? 'visible' : 'hidden' }}>
                {k === 0 ? `Copy picks (${picked})` : l}
              </span>
            ))}
          </span>
        </button>
      </header>

      {GROUPS.map((g) => (
        <section key={g} style={{ maxWidth: 1180, margin: '0 auto' }}>
          <h2 style={{ font: 'inherit', color: C.text2, margin: '32px 0 0' }}>{g}</h2>
          {SPECS.filter((s) => s.group === g).map((s) => (
            <div key={s.id} id={s.id} style={{ marginTop: 20 }}>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'baseline' }}>
                <span>{s.title}</span>
                <span style={{ color: C.text2 }}>{s.what}</span>
              </div>
              <div data-grid style={{ display: 'grid', gap: 12, marginTop: 8 }}>
                {s.opts.map((_, i) => (
                  <Tile key={i} spec={s} i={i} speed={speed} rm={rm} theme={theme} picked={picks[s.id] === i} onPick={() => setPicks((p) => (p[s.id] === i ? omit(p, s.id) : { ...p, [s.id]: i }))} />
                ))}
              </div>
            </div>
          ))}
        </section>
      ))}
    </div>
  )
}

const omit = (p: Record<string, number>, k: string) => {
  const n = { ...p }
  delete n[k]
  return n
}

function Tile({ spec, i, speed, rm, theme, picked, onPick }: { spec: Spec; i: number; speed: number; rm: boolean; theme: Theme; picked: boolean; onPick: () => void }) {
  const opt = spec.opts[i]
  const trigger = spec.trigger ?? 'click'
  const [key, setKey] = useState(0)
  const stage = useRef<HTMLDivElement>(null)
  const on = useRef(false)
  const timers = useRef<number[]>([])
  const busyUntil = useRef(0)
  const clear = () => {
    timers.current.forEach(clearTimeout)
    timers.current = []
  }
  const reset = () => {
    clear()
    on.current = false
    busyUntil.current = 0
    setKey((k) => k + 1)
  }
  useEffect(() => clear, [])
  // A new speed or Reduce Motion starts every stage from its first frame.
  const first = useRef(true)
  useEffect(() => {
    if (first.current) return void (first.current = false)
    reset()
  }, [speed, rm, theme]) // eslint-disable-line react-hooks/exhaustive-deps

  // Loops: run at the page's speed, and only while on screen.
  useEffect(() => {
    const el = stage.current
    if (!el) return
    el.getAnimations({ subtree: true }).forEach((a) => {
      if ('animationName' in a) a.playbackRate = speed
    })
    if (trigger !== 'loop') return
    const io = new IntersectionObserver(([e]) => el.toggleAttribute('data-off', !e.isIntersecting))
    io.observe(el)
    return () => io.disconnect()
  }, [speed, key, trigger])

  const play = (next?: boolean) => {
    const root = stage.current
    if (!opt.play || !root) return
    const now = performance.now()
    if (trigger === 'seq') {
      if (now < busyUntil.current) return
      busyUntil.current = now + (spec.seq ?? 0) / speed
    }
    const n = next ?? !on.current
    if (next !== undefined && n === on.current) return
    on.current = n
    clear()
    const c: Ctx = {
      on: n,
      rm,
      root,
      t: (ms) => ms / speed,
      later: (fn, ms) => void timers.current.push(window.setTimeout(fn, ms)),
      reset,
    }
    opt.play(c)
  }

  const hover = trigger === 'hover'
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: 8, borderRadius: 16, background: C.hover, boxShadow: picked ? `inset 0 0 0 1.5px ${C.text}` : undefined }}>
      <div
        ref={stage}
        key={key}
        role={opt.play ? 'button' : undefined}
        tabIndex={opt.play ? 0 : undefined}
        aria-label={opt.play ? `Play ${spec.title}, ${L[i]}: ${opt.name === 'Current' ? 'Before' : opt.name}` : undefined}
        data-stage
        onClick={() => play()}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' && e.key !== ' ') return
          e.preventDefault()
          play()
        }}
        onPointerEnter={hover ? (e) => e.pointerType === 'mouse' && play(true) : undefined}
        onPointerLeave={hover ? (e) => e.pointerType === 'mouse' && play(false) : undefined}
        style={{ position: 'relative', height: spec.h, borderRadius: 10, overflow: 'hidden', cursor: opt.play ? 'pointer' : 'default', boxShadow: `inset 0 0 0 1px ${MONO[300]}`, isolation: 'isolate' }}
      >
        {spec.stage(i)}
      </div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start', padding: '0 4px 4px' }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', gap: 6, alignItems: 'baseline', flexWrap: 'wrap' }}>
            <span style={{ color: C.text2, fontVariantNumeric: 'tabular-nums' }}>{L[i]}</span>
            <span>{opt.name === 'Current' ? 'Before' : opt.name}</span>
            {SHIPS[spec.id] === i && <span style={{ color: C.onPrimary, background: C.primary, borderRadius: 6, padding: '0 6px' }}>Ships</span>}
            {opt.tag && <span style={{ color: C.text2, background: C.fill, borderRadius: 6, padding: '0 6px' }}>{opt.tag}</span>}
          </div>
          <div style={{ color: C.text2, marginTop: 2 }}>{opt.note}</div>
        </div>
        <button onClick={onPick} aria-pressed={picked} style={{ flex: '0 0 auto', height: 24, padding: '0 10px', borderRadius: 12, background: picked ? C.primary : C.fill, color: picked ? C.onPrimary : C.text }}>
          <span style={{ display: 'inline-grid' }}>
            <span style={{ gridArea: '1/1', visibility: picked ? 'hidden' : 'visible' }}>Pick</span>
            <span style={{ gridArea: '1/1', visibility: picked ? 'visible' : 'hidden' }}>Picked</span>
          </span>
        </button>
      </div>
    </div>
  )
}

function Seg({ label, value, options, onChange }: { label: string; value: string; options: [string, string][]; onChange: (v: string) => void }) {
  return (
    <div role="radiogroup" aria-label={label} style={{ display: 'flex', background: C.fill, borderRadius: 9, padding: 2, gap: 2 }}>
      {options.map(([v, l]) => (
        <button key={v} data-seg role="radio" aria-checked={v === value} onClick={() => onChange(v)} style={{ padding: '3px 8px', borderRadius: 7, color: v === value ? C.text : C.text2, background: v === value ? C.raised : 'transparent', whiteSpace: 'nowrap' }}>
          {l}
        </button>
      ))}
    </div>
  )
}

const PAGE_CSS = `
html, body { background: var(--ov-panel); }
[data-stage]:focus-visible { outline: 2px solid ${MONO[700]}; outline-offset: 2px; }
[data-grid] { grid-template-columns: repeat(5, minmax(0, 1fr)); }
@media (max-width: 1480px) { [data-grid] { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 1100px) { [data-grid] { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 560px) { [data-grid] { grid-template-columns: minmax(0, 1fr); } }
/* Reduce Motion stills loops that travel or grow, as the overlay does; breathing and turning stay. */
[data-rm] [data-still] { animation: none !important; opacity: .8; }
[data-off], [data-off] * { animation-play-state: paused !important; }
[data-shimmer] {
  color: transparent;
  background: linear-gradient(90deg, var(--ov-text2) 0%, var(--ov-text2) 35%, var(--ov-text) 50%, var(--ov-text2) 65%, var(--ov-text2) 100%) 0 0 / 200% 100%;
  -webkit-background-clip: text; background-clip: text;
}
[data-shimmer-bar] {
  display: block;
  background: linear-gradient(90deg, var(--ov-fill2) 0%, var(--ov-fill2) 35%, var(--ov-fill) 50%, var(--ov-fill2) 65%, var(--ov-fill2) 100%) 0 0 / 200% 100%;
  animation: mo-shimmer 1.4s linear infinite;
}
@keyframes mo-spin { to { transform: rotate(360deg) } }
@keyframes mo-pulse { from { transform: scale(1); opacity: 1 } to { transform: scale(1.45); opacity: 0 } }
@keyframes mo-pulse-sm { from { transform: scale(1); opacity: .9 } to { transform: scale(1.25); opacity: 0 } }
@keyframes mo-breathe { 0%, 100% { opacity: 1 } 50% { opacity: .45 } }
@keyframes mo-skel { 0%, 100% { opacity: .5 } 50% { opacity: 1 } }
@keyframes mo-bounce { 0%, 60%, 100% { transform: translateY(0) } 30% { transform: translateY(-2px) } }
@keyframes mo-shimmer { from { background-position: 100% 0 } to { background-position: -100% 0 } }
@keyframes mo-ping { 0% { transform: scale(1); opacity: .9 } 31% { transform: scale(1.3); opacity: 0 } 100% { transform: scale(1.3); opacity: 0 } }
@keyframes mo-late { from { opacity: 0 } to { opacity: 1 } }
@keyframes mo-dot { 0%, 15% { opacity: 0 } 30%, 80% { opacity: 1 } 95%, 100% { opacity: 0 } }
`
