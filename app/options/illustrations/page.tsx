'use client'
// TEMPORARY design options page: painted illustrations for empty and start
// screens. Static mocks only: nothing here ships. Pick a letter.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { C, GLOBAL_CSS, MONO, R, SP, T, TAB, themeCSS } from '../../../src/overlay/tokens'
import { paint, paintIn, type Draw, type Pal, type PaintOpts } from '../../../src/overlay/paint'
import { SCENES, withField, type SceneId } from '../../../src/overlay/scenes'
import { compPal } from '../../../src/overlay/Illustration'

type Theme = 'light' | 'dark'

// Tokens only, made opaque so strokes can mix: the mono ramp, the default skill
// hue for pins, green for "all clear".
const MONO_PAL: Record<Theme, Pal> = {
  light: { ink: MONO[800], mid: MONO[700], soft: MONO[500], faint: MONO[400], accent: '#0088FF', good: '#34C759', ring: MONO[0], paper: MONO[200] },
  dark: { ink: MONO[400], mid: MONO[600], soft: MONO[700], faint: '#2C2C31', accent: '#0091FF', good: '#30D158', ring: MONO[900], paper: '#222226' },
}
// Closer to the reference's colour: a blue and gold study. Gold sits near the
// suggestion yellow, so it's here to judge, not a default.
// The reference's own colours: cornflower blue, gold and olive on cream. Green
// stays for all clear: orange would read as a warning.
const REF_PAL: Record<Theme, Pal> = {
  light: { ink: '#7A6A1E', mid: '#3F8DE0', soft: '#E9C33A', faint: '#F2DC8C', accent: '#2F7BDB', good: '#3BA84E', ring: '#FBF8F1', paper: '#F6F2E8' },
  dark: { ink: '#C2A63E', mid: '#4F9BEA', soft: '#D9B232', faint: '#5A4C1E', accent: '#5AA2F0', good: '#30D158', ring: '#18181B', paper: '#26241F' },
}
const VIVID_PAL: Record<Theme, Pal> = {
  light: { ink: '#1F4FB8', mid: '#3D8BE0', soft: '#E3BC3A', faint: '#F1DE96', accent: '#1F4FB8', good: '#2E9E4F', ring: '#FAF7F0', paper: '#F5F2EA' },
  dark: { ink: '#7FB2FF', mid: '#3D8BE0', soft: '#B8922A', faint: '#4A4026', accent: '#7FB2FF', good: '#30D158', ring: '#18181B', paper: '#26241F' },
}

type Opt = {
  tune?: boolean
  /** A swatch pair per screen instead of one palette. */
  comp?: boolean
  letter: string; title: string; why: string; pal: Record<Theme, Pal>; o: PaintOpts; w: number | 'full'; h: number; field?: boolean; paintIn?: boolean; drawMs?: number }

const OPTS: Opt[] = [
  {
    letter: 'A',
    title: 'Painted, straight on the panel',
    why: 'The same small sketches, in mono brush strokes with a little relief. No card: it sits on the panel like an icon would.',
    pal: MONO_PAL,
    o: { grid: 6, len: 1.4, wid: 0.62, relief: 1.1, dry: 0.3, variation: 0.14, density: 0.85 },
    w: 168,
    h: 100,
  },
  {
    letter: 'B',
    title: 'On a paper card, strokes overhang',
    why: 'Closest to the reference: a grained card a shade off the panel, with paint running past its edges.',
    pal: MONO_PAL,
    o: { grid: 7, len: 1.5, wid: 0.62, relief: 1.4, dry: 0.4, variation: 0.16, paper: 14 },
    w: 208,
    h: 124,
  },
  {
    letter: 'C',
    title: 'Colour study',
    why: 'Blue and gold, as in the reference. Warmer and more of a moment, but it brings colour the rest of the overlay keeps for meaning.',
    pal: VIVID_PAL,
    o: { grid: 7, len: 1.5, wid: 0.65, relief: 1.4, dry: 0.4, variation: 0.22, paper: 14 },
    w: 208,
    h: 124,
  },
  {
    letter: 'D',
    title: 'Wide field, full width',
    why: 'Strokes fill the top of the panel and the subject sits in them. Biggest and calmest; costs height on a compact panel.',
    pal: MONO_PAL,
    o: { grid: 8, len: 1.7, wid: 0.55, relief: 1.2, dry: 0.45, variation: 0.12, angle: 0.5, density: 0.9 },
    w: 'full',
    h: 132,
    field: true,
  },
  {
    letter: 'E',
    title: 'Painting itself in, a colour pair per screen',
    why: 'Each picture gets its own pair of Apple system swatches, the ones the overlay already uses. Red, orange and yellow stay out, since they mean error, warning and suggestion; so does pink, which reads as red at this size. Strokes land over 2.4s the first time a screen shows.',
    pal: REF_PAL,
    comp: true,
    o: { grid: 6, len: 1.4, wid: 0.62, relief: 1.2, dry: 0.35, variation: 0.2, density: 0.85 },
    w: 168,
    h: 100,
    drawMs: 2400,
    tune: true,
    paintIn: true,
  },
]

const ORDER: SceneId[] = ['first', 'clear', 'noagent', 'noskills', 'nomatch', 'registry']
const BODY_W = 360

function Picture({ draw, pal, o, w, h, replay, ms }: { draw: Draw; pal: Pal; o: PaintOpts; w: number; h: number; replay: number; ms?: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const played = useRef(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    // A new replay plays the drawing; any other change (a slider) repaints it still.
    if (replay > played.current) {
      played.current = replay
      return paintIn(el, w, h, draw, pal, o, ms)
    }
    paint(el, w, h, draw, pal, o)
  }, [draw, pal, o, w, h, replay, ms])
  return <canvas ref={ref} aria-hidden style={{ width: w, height: h, display: 'block' }} />
}

function Screen({ id, opt, theme, replay }: { id: SceneId; opt: Opt; theme: Theme; replay: number }) {
  const sc = SCENES[id]
  const full = opt.w === 'full'
  const w = full ? BODY_W : (opt.w as number)
  const draw = useMemo(() => (opt.field ? withField(sc.draw) : sc.draw), [opt.field, sc.draw])
  const pal = useMemo(() => (opt.comp ? compPal(id, theme) : opt.pal[theme]), [opt.comp, opt.pal, id, theme])
  return (
    <div style={{ width: BODY_W, height: 300, background: C.panel, borderRadius: R.panel, boxShadow: `inset 0 0 0 1px ${C.hairline}`, overflow: 'hidden', display: 'flex', flexDirection: 'column', flexShrink: 0 }}>
      <div style={{ padding: '12px 16px 0', color: C.text3 }}>{id === 'nomatch' || id === 'noskills' ? 'Skills' : id === 'registry' ? 'skills.sh' : 'Findings'}</div>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: full ? '0 0 16px' : '0 24px 16px' }}>
        <Picture draw={draw} pal={pal} o={opt.o} w={w} h={opt.h} replay={replay} ms={opt.drawMs} />
        <span style={{ marginTop: SP.part }}>{sc.title}</span>
        <span style={{ color: C.text3, marginTop: SP.line, maxWidth: 260 }}>{sc.sub}</span>
        <span style={{ marginTop: SP.block, height: 28, padding: '0 10px', borderRadius: 999, background: C.fill, display: 'inline-flex', alignItems: 'center' }}>{sc.button}</span>
      </div>
    </div>
  )
}

type Tune = { ms: number; grid: number; len: number; wid: number; relief: number; dry: number; density: number; variation: number }
const SLIDERS: [keyof Tune, string, number, number, number][] = [
  ['ms', 'Draw time (ms)', 400, 4000, 100],
  ['grid', 'Stroke size', 4, 10, 0.5],
  ['len', 'Stroke length', 0.8, 2.6, 0.05],
  ['wid', 'Stroke width', 0.35, 0.95, 0.01],
  ['relief', 'Relief', 0, 2.5, 0.05],
  ['dry', 'Dry brush', 0, 1, 0.05],
  ['density', 'Strokes kept', 0.5, 1, 0.01],
  ['variation', 'Tone variation', 0, 0.5, 0.01],
]
function Tuner({ t, set }: { t: Tune; set: (t: Tune) => void }) {
  const code = `{ drawMs: ${t.ms}, grid: ${t.grid}, len: ${t.len}, wid: ${t.wid}, relief: ${t.relief}, dry: ${t.dry}, density: ${t.density}, variation: ${t.variation} }`
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 220px))', gap: `${SP.item}px ${SP.block}px`, background: C.panel, borderRadius: R.popup, padding: SP.part, boxShadow: `inset 0 0 0 1px ${C.hairline}`, maxWidth: 760 }}>
      {SLIDERS.map(([k, label, min, max, step]) => (
        <label key={k} style={{ display: 'flex', flexDirection: 'column', gap: SP.line }}>
          <span style={{ display: 'flex', justifyContent: 'space-between', color: C.text3 }}>
            <span>{label}</span>
            <span style={{ color: C.text, ...TAB }}>{t[k]}</span>
          </span>
          <input type="range" min={min} max={max} step={step} value={t[k]} onChange={(e) => set({ ...t, [k]: Number(e.target.value) })} style={{ accentColor: 'currentColor', color: C.text }} />
        </label>
      ))}
      <textarea readOnly value={code} onFocus={(e) => e.currentTarget.select()} rows={2} style={{ gridColumn: '1 / -1', resize: 'none', border: 0, borderRadius: R.row, background: C.fill, color: C.text2, padding: SP.item, ...T.meta, fontFamily: 'ui-monospace, monospace' }} />
    </div>
  )
}

function Option({ opt: base, theme }: { opt: Opt; theme: Theme }) {
  const [replay, setReplay] = useState(base.paintIn ? 1 : 0)
  const [t, setT] = useState<Tune>(() => ({ ms: base.drawMs ?? 900, grid: base.o.grid, len: base.o.len, wid: base.o.wid, relief: base.o.relief ?? 1.2, dry: base.o.dry ?? 0.5, density: base.o.density ?? 1, variation: base.o.variation ?? 0.18 }))
  const opt = useMemo<Opt>(() => {
    if (!base.tune) return base
    return { ...base, drawMs: t.ms, o: { ...base.o, grid: t.grid, len: t.len, wid: t.wid, relief: t.relief, dry: t.dry, density: t.density, variation: t.variation } }
  }, [base, t])
  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: SP.part }}>
      <div style={{ display: 'flex', gap: SP.item, alignItems: 'baseline' }}>
        <span>
          {opt.letter} · {opt.title}
        </span>
        {(
          <button onClick={() => setReplay((n) => n + 1)} style={{ border: 0, background: C.fill, color: C.text, borderRadius: 999, height: 24, padding: '0 10px', cursor: 'pointer', ...T.control, fontFamily: 'inherit' }}>
            Replay
          </button>
        )}
      </div>
      <span style={{ color: C.text3, maxWidth: 640, marginTop: -SP.label }}>{opt.why}</span>
      {opt.tune && <Tuner t={t} set={setT} />}
      <div style={{ display: 'flex', gap: SP.part, overflowX: 'auto', paddingBottom: 8 }}>
        {ORDER.map((id) => (
          <Screen key={id} id={id} opt={opt} theme={theme} replay={replay} />
        ))}
      </div>
    </section>
  )
}

export default function OptionsIllustrations(): ReactNode {
  const [theme, setTheme] = useState<Theme>('light')
  const pageBg = theme === 'dark' ? `color-mix(in srgb, ${MONO[900]} 55%, #000)` : MONO[200]
  return (
    <div data-overlay-root style={{ minHeight: '100vh', background: pageBg, color: C.text, padding: '0 32px 120px', ...T.body }}>
      <style>{themeCSS(theme) + GLOBAL_CSS}</style>
      <div style={{ position: 'sticky', top: 0, zIndex: 5, background: pageBg, display: 'flex', alignItems: 'center', gap: SP.block, padding: '16px 0', borderBottom: `1px solid ${C.hairline}` }}>
        <span>Options · Painted illustrations for empty and start screens</span>
        <span style={{ color: C.text3 }}>Temporary page: pick a letter.</span>
        <span style={{ flex: 1 }} />
        <div role="radiogroup" aria-label="Theme" style={{ display: 'flex', background: C.fill, borderRadius: R.seg, padding: 2, gap: 2 }}>
          {(['light', 'dark'] as Theme[]).map((t) => (
            <button key={t} role="radio" aria-checked={theme === t} onClick={() => setTheme(t)} style={{ height: 24, padding: '0 10px', border: 0, borderRadius: R.segInner, background: theme === t ? C.raised : 'transparent', color: theme === t ? C.text : C.text3, cursor: 'pointer', ...T.control, fontFamily: 'inherit' }}>
              {t === 'light' ? 'Light' : 'Dark'}
            </button>
          ))}
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 48, paddingTop: 32 }}>
        {OPTS.map((o) => (
          <Option key={o.letter} opt={o} theme={theme} />
        ))}
      </div>
    </div>
  )
}
