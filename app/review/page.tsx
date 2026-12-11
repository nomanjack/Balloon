'use client'
// Prototype review: every overlay state on one page, each in a live frame of
// the demo app, with Agentation on top for comments. Agentation lives only
// here (dev only); the overlay's own code never imports it.
import { useEffect, useRef, useState } from 'react'
import { Agentation } from 'agentation'
import { FRAME_SIZE, SCENARIOS, type Scenario } from '../../src/overlay/scenarios'

type Theme = 'light' | 'dark'
const GROUPS = [...new Set(SCENARIOS.map((s) => s.group))]
const SCALES = [1, 0.75, 0.5] as const

export default function ReviewPage() {
  const [theme, setTheme] = useState<Theme>('light')
  const [scale, setScale] = useState<number>(0.75)
  const [group, setGroup] = useState<string>('All')
  // Remember the controls per browser.
  useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem('overlay.review') ?? '{}')
      if (v.theme) setTheme(v.theme)
      if (v.scale) setScale(v.scale)
      if (v.group) setGroup(v.group)
    } catch {}
  }, [])
  useEffect(() => {
    try {
      localStorage.setItem('overlay.review', JSON.stringify({ theme, scale, group }))
    } catch {}
  }, [theme, scale, group])

  const dark = theme === 'dark'
  const ink = dark ? '#FFFFFF' : '#18181B'
  const mute = dark ? '#999999' : '#525252'
  const line = dark ? '#3a3a3d' : '#ECECEC'
  const shown = GROUPS.filter((g) => group === 'All' || g === group)
  const built = SCENARIOS.filter((s) => !s.missing).length

  return (
    <div style={{ minHeight: '100vh', background: dark ? '#0f0f10' : '#F7F7F7', color: ink, padding: '24px 32px 160px', fontSize: 13, lineHeight: '18px', fontWeight: 500 }}>
      <header style={{ position: 'sticky', top: 0, zIndex: 10, margin: '-24px -32px 24px', padding: '16px 32px', background: dark ? 'rgba(15,15,16,.9)' : 'rgba(247,247,247,.9)', backdropFilter: 'blur(12px)', borderBottom: `1px solid ${line}`, display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center' }}>
        <div style={{ marginRight: 'auto' }}>
          <div>Overlay states</div>
          <div style={{ color: mute }}>
            {built} states{SCENARIOS.length > built ? ` · ${SCENARIOS.length - built} not built yet` : ''} · comment with the Agentation toolbar, bottom right
          </div>
        </div>
        <Seg value={group} options={['All', ...GROUPS]} onChange={setGroup} dark={dark} />
        <Seg value={theme} options={['light', 'dark']} labels={{ light: 'Light', dark: 'Dark' }} onChange={(v) => setTheme(v as Theme)} dark={dark} />
        <Seg value={String(scale)} options={SCALES.map(String)} labels={{ '1': '100%', '0.75': '75%', '0.5': '50%' }} onChange={(v) => setScale(Number(v))} dark={dark} />
      </header>

      {shown.map((g) => (
        <section key={g} style={{ marginBottom: 48 }}>
          <h2 style={{ font: 'inherit', margin: '0 0 12px', color: mute }}>{g}</h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'flex-start' }}>
            {SCENARIOS.filter((s) => s.group === g).map((s) => (
              <Card key={s.id} s={s} theme={theme} scale={scale} ink={ink} mute={mute} line={line} />
            ))}
          </div>
        </section>
      ))}
      {process.env.NODE_ENV === 'development' && <Agentation />}
    </div>
  )
}

function Card({ s, theme, scale, ink, mute, line }: { s: Scenario; theme: Theme; scale: number; ink: string; mute: string; line: string }) {
  const { w, h } = FRAME_SIZE[s.size]
  // A frame stays hidden until its state has settled, then fades in where it
  // is. Nothing plays its setup in front of you as you scroll.
  const ref = useRef<HTMLIFrameElement>(null)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    setReady(false)
    const on = (e: MessageEvent) => {
      if (e.source === ref.current?.contentWindow && e.data?.type === 'ov-ready') setReady(true)
    }
    window.addEventListener('message', on)
    return () => window.removeEventListener('message', on)
  }, [theme])
  return (
    <figure data-state={s.id} style={{ margin: 0, width: w * scale }}>
      <figcaption style={{ display: 'flex', justifyContent: 'space-between', gap: 12, marginBottom: 8 }}>
        <span style={{ color: ink }}>{s.title}</span>
        <code style={{ color: mute, font: 'inherit' }}>{s.id}</code>
      </figcaption>
      {s.missing ? (
        <div style={{ height: Math.min(h, 200) * scale, border: `1px dashed ${line}`, borderRadius: 12, padding: 16, color: mute, display: 'flex', alignItems: 'center' }}>{s.note}</div>
      ) : (
        <div style={{ width: w * scale, height: h * scale, borderRadius: 12, overflow: 'hidden', boxShadow: `0 0 0 1px ${line}`, background: '#FFFFFF' }}>
          <iframe
            ref={ref}
            key={theme}
            // Never stuck hidden: a frame that doesn't report in shows anyway.
            onLoad={() => window.setTimeout(() => setReady(true), 4000)}
            title={`${s.title} (${s.id})`}
            src={`/?frame=1&state=${s.id}&theme=${theme}`}
            loading="lazy"
            style={{ width: w, height: h, border: 0, display: 'block', transform: `scale(${scale})`, transformOrigin: '0 0', opacity: ready ? 1 : 0, transition: 'opacity .2s ease' }}
          />
        </div>
      )}
    </figure>
  )
}

function Seg({ value, options, labels, onChange, dark }: { value: string; options: string[]; labels?: Record<string, string>; onChange: (v: string) => void; dark: boolean }) {
  return (
    <div role="radiogroup" style={{ display: 'flex', flexWrap: 'wrap', gap: 2, padding: 2, borderRadius: 9, background: dark ? '#27272a' : '#ECECEC' }}>
      {options.map((o) => (
        <button
          key={o}
          role="radio"
          aria-checked={o === value}
          onClick={() => onChange(o)}
          style={{ border: 0, padding: '4px 10px', borderRadius: 7, font: 'inherit', color: o === value ? (dark ? '#FFFFFF' : '#18181B') : dark ? '#999999' : '#525252', background: o === value ? (dark ? '#3f3f46' : '#FFFFFF') : 'transparent' }}
        >
          {labels?.[o] ?? o}
        </button>
      ))}
    </div>
  )
}
