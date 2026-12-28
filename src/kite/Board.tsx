import { useEffect, useRef, useState } from 'react'
import { C, EASE_OUT, R, T, Z } from '../overlay/tokens'
import { Btn, I, Seg } from '../overlay/ui'
import { find, show, type Drawn } from './page'
import type { Job, Take } from './link'

/** Previews are the real page in a frame with this name, so media queries, fonts and data are all real. */
export const FRAME_NAME = 'kite-frame'

const SIZES = { phone: [390, 'Phone'], tablet: [820, 'Tablet'], desktop: [1280, 'Desktop'] } as const
type Size = keyof typeof SIZES
type View = Size | 'all'

export function Board({ job, current, onPick, onClose }: { job: Job; current: string | null; onPick: (take: string | null) => void; onClose: () => void }) {
  const [view, setView] = useState<View>(job.kind === 'fit' && current ? 'all' : 'desktop')
  const [win, setWin] = useState({ w: window.innerWidth, h: window.innerHeight })
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const on = () => setWin({ w: window.innerWidth, h: window.innerHeight })
    window.addEventListener('resize', on)
    root.current?.focus()
    return () => window.removeEventListener('resize', on)
  }, [])
  const ready = job.takes.filter((t) => t.status === 'ready')
  const shown = ready.find((t) => t.id === current)
  const cells: { take: Take | null; size: Size; name: string; title: string }[] =
    view === 'all'
      ? (Object.keys(SIZES) as Size[]).map((size) => ({ take: shown ?? null, size, name: SIZES[size][1], title: `${SIZES[size][0]}px` }))
      : [null, ...ready].map((take) => ({ take, size: view, name: take?.name ?? 'Original', title: take?.title ?? '' }))
  const gap = 16
  // Wide screens stack in two columns, so they stay big enough to judge; phones stand side by side.
  const cols = view === 'desktop' ? Math.min(2, cells.length) : view === 'tablet' ? Math.min(3, cells.length) : cells.length
  const rows = Math.ceil(cells.length / cols)
  const room = win.h - 56 - 24
  const cellW = Math.max(280, Math.floor((win.w - 48 - gap * (cols - 1)) / cols))
  const cellH = Math.max(rows > 1 ? 340 : 240, Math.floor((room - gap * (rows - 1)) / rows) - 26)
  return (
    <div
      ref={root}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={`Compare takes of ${job.label}`}
      style={{ position: 'fixed', inset: 0, zIndex: Z + 2, background: C.selected, backgroundColor: 'color-mix(in srgb, var(--ov-panel) 94%, var(--ov-text))', display: 'flex', flexDirection: 'column', outline: 'none', animation: `ov-section-in 160ms ${EASE_OUT}` }}
    >
      <div style={{ height: 56, flex: '0 0 56px', display: 'flex', alignItems: 'center', gap: 12, padding: '0 24px' }}>
        <span style={{ ...T.body, flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{job.label}</span>
        <Seg<View> label="Screen size" value={view} onChange={setView} options={[['phone', 'Phone'], ['tablet', 'Tablet'], ['desktop', 'Desktop'], ['all', shown ? `All sizes of ${shown.name}` : 'All sizes']]} />
        <span style={{ flex: 1, display: 'flex', justifyContent: 'flex-end' }}>
          <Btn icon label="Close compare" onClick={onClose}>
            {I.close(14)}
          </Btn>
        </span>
      </div>
      <div style={{ flex: 1, minHeight: 0, overflow: 'auto', padding: '0 24px 24px', display: 'flex', flexWrap: cols < cells.length ? 'wrap' : 'nowrap', alignContent: 'flex-start', gap, justifyContent: 'safe center' }}>
        {cells.map((c) => {
          const [w] = SIZES[c.size]
          const width = Math.min(cellW, w)
          const on = view !== 'all' && (c.take?.id ?? null) === current
          return (
            <div key={`${c.take?.id ?? 'original'}-${c.size}`} style={{ flex: `0 0 ${width}px`, width, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ ...T.body, height: 18, display: 'flex', gap: 8, whiteSpace: 'nowrap' }}>
                <span>{c.name}</span>
                <span style={{ color: C.text3, overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.title}</span>
              </div>
              <button
                aria-label={view === 'all' ? `Show ${shown?.name ?? 'the original'} on the page` : `Show ${c.name} on the page`}
                onClick={() => onPick(c.take?.id ?? null)}
                style={{ position: 'relative', width, height: cellH, borderRadius: R.row, overflow: 'hidden', background: '#fff', boxShadow: on ? '0 0 0 2px var(--ov-indigo)' : '0 0 0 1px var(--ov-edge), var(--ov-tip-shadow)' }}
              >
                <Frame job={job} take={c.take} width={w} scale={width / w} height={cellH} />
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function Frame({ job, take, width, height, scale }: { job: Job; take: Take | null; width: number; height: number; scale: number }) {
  const ref = useRef<HTMLIFrameElement>(null)
  const [up, setUp] = useState<'loading' | 'ready' | 'missing'>('loading')
  const h = Math.round(height / scale)
  useEffect(() => {
    if (up !== 'ready') return
    center()
  }, [h, up]) // eslint-disable-line react-hooks/exhaustive-deps
  const center = () => {
    const doc = ref.current?.contentDocument
    const at = doc?.querySelector('[data-kite-take]') ?? (doc && find(doc, job.selector))
    const win = ref.current?.contentWindow
    if (!at || !win) return
    const r = at.getBoundingClientRect()
    win.scrollTo({ top: win.scrollY + r.top - Math.max(Math.min(96, h / 8), (h - r.height) / 2), behavior: 'instant' })
  }
  const timer = useRef(0)
  useEffect(() => () => clearTimeout(timer.current), [])
  const load = () => {
    const doc = ref.current?.contentDocument
    if (!doc) return
    const st = doc.createElement('style')
    st.textContent = '[data-overlay], nextjs-portal { display: none !important; } html { scrollbar-width: none; }'
    doc.head.append(st)
    const t0 = Date.now()
    const place = () => {
      const el = find(doc, job.selector)
      if (!el) return Date.now() - t0 > 6000 ? setUp('missing') : void (timer.current = window.setTimeout(place, 200))
      if (take) show(doc, job.id, el, take as Drawn)
      setUp('ready')
    }
    // Let the framework take over its own markup first.
    timer.current = window.setTimeout(place, 400)
  }
  return (
    <>
      <iframe
        ref={ref}
        name={FRAME_NAME}
        src={window.location.href}
        title={`${take?.name ?? 'Original'} at ${width}px`}
        tabIndex={-1}
        onLoad={load}
        style={{ position: 'absolute', left: 0, top: 0, width, height: h, border: 0, transform: `scale(${scale})`, transformOrigin: '0 0', pointerEvents: 'none', opacity: up === 'ready' ? 1 : 0, transition: 'opacity .15s ease' }}
      />
      {up !== 'ready' && <span style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', color: '#525252', ...T.body }}>{up === 'loading' ? 'Opening the page' : 'This element isn’t on the page at this size'}</span>}
    </>
  )
}
