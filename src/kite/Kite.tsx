import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { DEMO } from '../overlay/demo'
import { C, EASE_OUT, GLOBAL_CSS, R, SP, T, TAB, Z, themeCSS } from '../overlay/tokens'
import { Btn, I, Kbd } from '../overlay/ui'
import { Board } from './Board'
import { poster, useSession, type Draft, type Job, type Kind, type Take } from './link'
import { describe, find, jobAt, nameOf, pickable, show, standing, wider, type Drawn } from './page'

const START = DEMO ? 'npm run kite' : 'npx -p balloon-help kite'
const KINDS: { id: Kind; name: string; hint: string; ask: string }[] = [
  { id: 'explore', name: 'Explore', hint: 'Three directions at once: refine it, rethink it, or leap ahead.', ask: 'What should be better? (optional)' },
  { id: 'states', name: 'States', hint: 'Empty, loading, error, and overflowing with real content.', ask: 'Anything to know about its states? (optional)' },
  { id: 'fit', name: 'Every screen', hint: 'One design that holds from a small phone to a wide desktop.', ask: 'What matters most on a phone? (optional)' },
  { id: 'tidy', name: 'Clean up', hint: 'Back onto your design system: tokens, contrast, missing states.', ask: 'Anything to leave alone? (optional)' },
]

const store = {
  get<V>(k: string, init: V): V {
    try {
      return (JSON.parse(sessionStorage.getItem(`kite-${k}`) ?? 'null') as V) ?? init
    } catch {
      return init
    }
  },
  set(k: string, v: unknown) {
    try {
      sessionStorage.setItem(`kite-${k}`, JSON.stringify(v))
    } catch {}
  },
}

/** Typing somewhere, on the page or in Kite: letters and arrows are theirs. */
const typing = (e: KeyboardEvent) => {
  const el = e.composedPath()[0]
  return el instanceof HTMLElement && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))
}

export function Kite({ base }: { base: string }) {
  const { session, tried } = useSession(base)
  const post = useMemo(() => poster(base), [base])
  const [picking, setPicking] = useState(false)
  const [draftEl, setDraftEl] = useState<HTMLElement | null>(null)
  const [openId, setOpenId] = useState<string | null>(() => store.get('open', null))
  /** Which take stands on the page, per job. Null is the original; absent, nobody has chosen yet. */
  const [shown, setShown] = useState<Record<string, string | null>>(() => store.get('shown', {}))
  const [board, setBoard] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [path, setPath] = useState(window.location.pathname)

  useEffect(() => store.set('open', openId), [openId])
  useEffect(() => store.set('shown', shown), [shown])
  useEffect(() => {
    if (!error) return
    const t = setTimeout(() => setError(null), 6000)
    return () => clearTimeout(t)
  }, [error])

  const jobs = useMemo(() => session?.jobs.filter((j) => j.page === path) ?? [], [session, path])
  const job = jobs.find((j) => j.id === openId) ?? null

  // ── The shadow root: the app's CSS can't reach Kite, or Kite's the app ─────
  const [shadow, setShadow] = useState<ShadowRoot | null>(null)
  useEffect(() => {
    const host = document.createElement('div')
    host.setAttribute('data-overlay', 'kite')
    host.style.cssText = 'all: initial !important; display: contents !important; direction: ltr !important; unicode-bidi: normal !important'
    document.body.appendChild(host)
    // What's typed here isn't a shortcut in the app.
    for (const k of ['keydown', 'keyup', 'keypress']) host.addEventListener(k, (e) => e.stopPropagation())
    setShadow(host.attachShadow({ mode: 'open' }))
    return () => host.remove()
  }, [])

  // ── Takes on the page ──────────────────────────────────────────────────────
  // A job shows its first finished take by itself, once; after that you choose.
  const waitFor = useRef<string | null>(null)
  useEffect(() => {
    for (const j of jobs) {
      const riff = j.takes.find((t) => t.id === waitFor.current && t.status === 'ready')
      if (riff) {
        waitFor.current = null
        setShown((s) => ({ ...s, [j.id]: riff.id }))
      } else if (!(j.id in shown) && j.id === openId) {
        const first = j.takes.find((t) => t.status === 'ready')
        if (first) setShown((s) => ({ ...s, [j.id]: first.id }))
      }
    }
  }, [jobs, shown, openId])

  const els = useRef(new Map<string, HTMLElement>())
  const elOf = useCallback((j: Job) => {
    const had = els.current.get(j.id)
    if (had?.isConnected) return had
    const el = find(document, j.selector)
    if (el) els.current.set(j.id, el)
    else els.current.delete(j.id)
    return el
  }, [])
  const placed = useRef(new Set<string>())
  useEffect(() => {
    const sync = () => {
      setPath(window.location.pathname)
      const here = new Set(jobs.map((j) => j.id))
      for (const id of placed.current)
        if (!here.has(id)) {
          show(document, id, null, null)
          placed.current.delete(id)
          els.current.delete(id)
        }
      for (const j of jobs) {
        // Once it's in the code, the page itself is the design.
        const take = j.kept?.status === 'done' ? undefined : j.takes.find((t) => t.id === shown[j.id] && t.status === 'ready')
        show(document, j.id, take ? elOf(j) : null, take ? (take as Drawn) : null)
        placed.current.add(j.id)
      }
    }
    sync()
    // The app may redraw the element, or move to another page, at any time.
    const t = setInterval(sync, 400)
    return () => clearInterval(t)
  }, [jobs, shown, elOf])
  // Leaving (hot reload, unmount): the app gets its own elements back.
  useEffect(() => () => placed.current.forEach((id) => show(document, id, null, null)), [])

  // ── Picking ────────────────────────────────────────────────────────────────
  const [over, setOver] = useState<HTMLElement | null>(null)
  const overRef = useRef<HTMLElement | null>(null)
  overRef.current = over
  const pick = useCallback((el: HTMLElement) => {
    setPicking(false)
    setOver(null)
    const own = jobAt(el)
    if (own) return setOpenId(own)
    setOpenId(null)
    setDraftEl(el)
  }, [])
  useEffect(() => {
    if (!picking) return
    const ours = (e: Event) => e.composedPath().some((n) => n instanceof HTMLElement && n.dataset.overlay === 'kite')
    const move = (e: PointerEvent) => setOver(ours(e) ? null : pickable(document.elementFromPoint(e.clientX, e.clientY)))
    const hold = (e: Event) => {
      if (ours(e)) return
      e.preventDefault()
      e.stopPropagation()
      if (e.type !== 'click') return
      const p = e as MouseEvent
      const el = overRef.current ?? pickable(document.elementFromPoint(p.clientX, p.clientY))
      if (el) pick(el)
    }
    const key = (e: KeyboardEvent) => {
      const el = overRef.current
      if (e.key === 'ArrowUp' && el) setOver(wider(el) ?? el)
      else if (e.key === 'Enter' && el) pick(el)
      else return
      e.preventDefault()
      e.stopPropagation()
    }
    const o = { capture: true } as const
    window.addEventListener('pointermove', move, o)
    for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) window.addEventListener(t, hold, o)
    window.addEventListener('keydown', key, o)
    return () => {
      window.removeEventListener('pointermove', move, o)
      for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) window.removeEventListener(t, hold, o)
      window.removeEventListener('keydown', key, o)
    }
  }, [picking, pick])
  const startPicking = useCallback(() => {
    setDraftEl(null)
    setOpenId(null)
    setBoard(false)
    setPicking(true)
  }, [])

  // ── Keys ───────────────────────────────────────────────────────────────────
  const choices = useMemo(() => (job ? [null, ...job.takes.filter((t) => t.status === 'ready').map((t) => t.id)] : []), [job])
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.altKey && e.code === 'KeyK' && !e.metaKey && !e.ctrlKey) {
        e.preventDefault()
        return picking ? setPicking(false) : session ? startPicking() : undefined
      }
      if (e.key === 'Escape' && (picking || board || draftEl || job)) {
        e.preventDefault()
        e.stopPropagation()
        if (picking) setPicking(false)
        else if (board) setBoard(false)
        else if (draftEl) setDraftEl(null)
        else setOpenId(null)
        return
      }
      if (!job || typing(e) || e.altKey || e.metaKey || e.ctrlKey || job.kept?.status === 'done') return
      if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && choices.length > 1 && !board) {
        e.preventDefault()
        const at = Math.max(0, choices.indexOf(shown[job.id] ?? null))
        const next = choices[(at + (e.key === 'ArrowRight' ? 1 : choices.length - 1)) % choices.length]
        setShown((s) => ({ ...s, [job.id]: next }))
      }
    }
    window.addEventListener('keydown', on, true)
    return () => window.removeEventListener('keydown', on, true)
  }, [picking, board, draftEl, job, choices, shown, startPicking, session])

  const act = useCallback(
    async (path: string, body: Record<string, unknown>) => {
      const r = await post(path, body)
      if (r.error) setError(r.error)
      return r
    },
    [post],
  )

  if (!shadow || !tried) return null
  const jobShown = job ? (shown[job.id] ?? null) : null
  const target = picking ? over : draftEl
  const waiting = job && job.takes.some((t) => t.status === 'working') && jobShown === null

  let card: ReactNode
  if (!session) card = <Offline />
  else if (picking)
    card = (
      <Bar>
        <span style={{ flex: 1 }}>{over ? nameOf(over) : 'Point at what you want to design'}</span>
        <span style={{ color: C.text3 }}>
          <Kbd>↑</Kbd> wider
        </span>
        <Btn kind="quiet" onClick={() => setPicking(false)}>
          Cancel
        </Btn>
      </Bar>
    )
  else if (draftEl)
    card = (
      <Compose
        el={draftEl}
        onWider={() => setDraftEl((el) => (el && wider(el)) || el)}
        onClose={() => setDraftEl(null)}
        onSend={async (kind, brief) => {
          if (!draftEl.isConnected) return setError('That element is gone from the page. Pick it again.')
          const d: Draft = describe(draftEl)
          const r = await act('/design', { kind, brief, ...d })
          if (!r.id) return
          setDraftEl(null)
          setOpenId(r.id)
        }}
      />
    )
  else if (job)
    card = (
      <JobCard
        key={job.id}
        job={job}
        current={jobShown}
        missing={!elOf(job)}
        onShow={(id) => setShown((s) => ({ ...s, [job.id]: id }))}
        onBoard={() => setBoard(true)}
        onClose={() => setOpenId(null)}
        onRemove={() => act('/remove', { job: job.id })}
        onStop={() => act('/stop', { job: job.id })}
        onRetry={(take) => act('/retry', { job: job.id, take })}
        onKeep={(take) => act('/keep', { job: job.id, take })}
        onUndo={() => act('/undo', { job: job.id })}
        onRiff={async (take, ask) => {
          const r = await act('/riff', { job: job.id, take, ask })
          if (r.id) waitFor.current = r.id
          return !!r.id
        }}
      />
    )
  else card = <Idle jobs={jobs} onPick={startPicking} onOpen={setOpenId} />

  return createPortal(
    <div data-overlay-root>
      <style>{themeCSS('auto') + GLOBAL_CSS + CSS}</style>
      {target && !board && <Outline of={() => target} label={picking ? nameOf(target) : undefined} />}
      {waiting && !board && <Outline of={() => standing(job.id, elOf(job))} busy />}
      {board && job && (
        <Board
          job={job}
          current={jobShown}
          onClose={() => setBoard(false)}
          onPick={(id) => {
            setShown((s) => ({ ...s, [job.id]: id }))
            setBoard(false)
          }}
        />
      )}
      {!board && (
        <div data-kite-dock>
          {error && (
            <div role="alert" style={{ ...surface, padding: '8px 12px' }}>
              {error}
            </div>
          )}
          <div key={!session ? 'off' : picking ? 'pick' : draftEl ? 'draft' : (job?.id ?? 'idle')} style={{ ...surface, animation: `ov-section-in 160ms ${EASE_OUT}` }}>
            {card}
          </div>
        </div>
      )}
    </div>,
    shadow,
  )
}

const surface: CSSProperties = { ...T.body, background: C.panel, color: C.text, borderRadius: R.popup, boxShadow: 'var(--ov-shadow)', pointerEvents: 'auto', maxWidth: 'calc(100vw - 16px)' }
const oneLine: CSSProperties = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }

const CSS = `
[data-kite-dock] { position: fixed; left: 0; right: 0; bottom: 16px; z-index: ${Z + 3}; display: flex; flex-direction: column; align-items: center; gap: 8px; pointer-events: none; }
[data-kite-choice]:hover { background: var(--ov-fill); }
[data-kite-field]:focus-within { box-shadow: 0 0 0 1.5px var(--ov-text3); }
[data-kite-field] textarea { display: block; width: 100%; border: 0; background: none; outline: none; resize: none; padding: 0; }
[data-kite-field] textarea:focus-visible { outline: none; }
@keyframes kite-busy { 0%, 100% { opacity: .35 } 50% { opacity: 1 } }
@media (pointer: coarse) { [data-kite-field] textarea { font-size: 16px; } }
@media (prefers-reduced-motion: reduce) { [data-kite-busy] { animation: none !important; } }
`

const Bar = ({ children }: { children: ReactNode }) => <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 8px 8px 16px', width: 440, maxWidth: '100%', whiteSpace: 'nowrap' }}>{children}</div>
const Busy = () => <span data-kite-busy aria-hidden style={{ width: 6, height: 6, flex: '0 0 6px', borderRadius: '50%', background: 'var(--ov-indigo)', animation: 'kite-busy 1.4s ease-in-out infinite' }} />

/** A line round an element on the page, following it as it moves. */
function Outline({ of, label, busy }: { of: () => HTMLElement | null; label?: string; busy?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const get = useRef(of)
  get.current = of
  useEffect(() => {
    let raf = 0
    const tick = () => {
      const r = get.current()?.getBoundingClientRect()
      const st = ref.current?.style
      if (st) {
        st.opacity = r?.width ? '1' : '0'
        if (r) {
          st.transform = `translate(${r.left - 4}px, ${r.top - 4}px)`
          st.width = `${r.width + 8}px`
          st.height = `${r.height + 8}px`
        }
      }
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [])
  return (
    <div ref={ref} aria-hidden style={{ position: 'fixed', left: 0, top: 0, zIndex: Z, pointerEvents: 'none' }}>
      <div data-kite-busy={busy ? '' : undefined} style={{ position: 'absolute', inset: 0, borderRadius: 8, boxShadow: '0 0 0 2px var(--ov-indigo)', animation: busy ? 'kite-busy 2s ease-in-out infinite' : undefined }} />
      {label && <span style={{ ...T.body, position: 'absolute', left: 0, bottom: 'calc(100% + 4px)', maxWidth: 260, ...oneLine, padding: '2px 8px', borderRadius: 6, background: 'var(--ov-indigo)', color: 'var(--ov-on-indigo)' }}>{label}</span>}
    </div>
  )
}

function Offline() {
  const [copied, setCopied] = useState(false)
  return (
    <Bar>
      <span style={{ flex: 1, ...oneLine }}>
        Start Kite: <span style={{ color: C.text2, userSelect: 'text' }}>{START}</span>
      </span>
      <Btn
        onClick={() =>
          navigator.clipboard.writeText(START).then(
            () => setCopied(true),
            () => {},
          )
        }
      >
        {copied ? 'Copied' : 'Copy'}
      </Btn>
    </Bar>
  )
}

function Idle({ jobs, onPick, onOpen }: { jobs: Job[]; onPick: () => void; onOpen: (id: string) => void }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 4, padding: 6, maxWidth: 'min(720px, calc(100vw - 16px))' }}>
      <Btn kind="primary" onClick={onPick} style={{ flexShrink: 0 }}>
        Design something <span style={{ opacity: 0.6 }}>⌥K</span>
      </Btn>
      {jobs.length > 0 && (
        <div style={{ display: 'flex', gap: 2, overflowX: 'auto', minWidth: 0 }}>
          {jobs.map((j) => {
            const working = j.takes.some((t) => t.status === 'working' || t.status === 'waiting') || j.kept?.status === 'writing'
            return (
              <button key={j.id} data-kite-choice onClick={() => onOpen(j.id)} style={{ ...T.body, display: 'flex', alignItems: 'center', gap: 6, height: 28, padding: '0 10px', borderRadius: R.chip, flexShrink: 0, maxWidth: 200 }}>
                {working ? <Busy /> : j.kept?.status === 'done' ? I.check() : null}
                <span style={oneLine}>{j.label}</span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

function Field({ value, onChange, onEnter, placeholder, label, focus, children }: { value: string; onChange: (v: string) => void; onEnter: () => void; placeholder: string; label: string; focus?: boolean; children?: ReactNode }) {
  const ref = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    if (focus) ref.current?.focus({ preventScroll: true })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(108, el.scrollHeight)}px`
  }, [value])
  return (
    <div data-kite-field onClick={() => ref.current?.focus()} style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'flex-end', gap: 8, padding: children ? '4px 4px 4px 12px' : '9px 12px', borderRadius: 14, background: C.fill, cursor: 'text' }}>
      <textarea
        ref={ref}
        rows={1}
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return
          e.preventDefault()
          onEnter()
        }}
        style={{ flex: 1, margin: children ? '5px 0' : 0 }}
      />
      {children}
    </div>
  )
}

function Compose({ el, onWider, onClose, onSend }: { el: HTMLElement; onWider: () => void; onClose: () => void; onSend: (kind: Kind, brief: string) => Promise<unknown> }) {
  const [kind, setKind] = useState<Kind>('explore')
  const [brief, setBrief] = useState('')
  const [busy, setBusy] = useState(false)
  const k = KINDS.find((x) => x.id === kind)!
  const go = async () => {
    if (busy) return
    setBusy(true)
    await onSend(kind, brief)
    setBusy(false)
  }
  return (
    <div style={{ width: 520, maxWidth: '100%', padding: SP.part, display: 'flex', flexDirection: 'column', gap: SP.part }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, paddingLeft: 4 }}>
        <span style={{ flex: 1, ...oneLine }}>{nameOf(el)}</span>
        {wider(el) && (
          <Btn kind="quiet" onClick={onWider}>
            Select wider
          </Btn>
        )}
        <Btn icon kind="quiet" label="Close" onClick={onClose}>
          {I.close()}
        </Btn>
      </div>
      <div>
        <div role="radiogroup" aria-label="What to do" style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
          {KINDS.map((x) => (
            <button key={x.id} role="radio" aria-checked={x.id === kind} data-kite-choice onClick={() => setKind(x.id)} style={{ ...T.body, height: 28, padding: '0 12px', borderRadius: R.chip, background: x.id === kind ? C.fill2 : undefined, color: x.id === kind ? C.text : C.text2 }}>
              {x.name}
            </button>
          ))}
        </div>
        <p style={{ margin: '8px 4px 0', color: C.text2 }}>{k.hint}</p>
      </div>
      <Field focus label="Brief" value={brief} onChange={setBrief} onEnter={go} placeholder={k.ask}>
        <Btn kind="primary" disabled={busy} onClick={go}>
          Design
        </Btn>
      </Field>
    </div>
  )
}

function useElapsed(on: boolean) {
  const [, tick] = useState(0)
  useEffect(() => {
    if (!on) return
    const t = setInterval(() => tick((n) => n + 1), 1000)
    return () => clearInterval(t)
  }, [on])
}
const since = (t?: number) => {
  const s = Math.max(0, Math.round((Date.now() - (t ?? Date.now())) / 1000))
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`
}

function JobCard(p: {
  job: Job
  current: string | null
  missing: boolean
  onShow: (id: string | null) => void
  onBoard: () => void
  onClose: () => void
  onRemove: () => void
  onStop: () => void
  onRetry: (take: string) => void
  onKeep: (take: string) => void
  onUndo: () => void
  onRiff: (take: string, ask: string) => Promise<boolean>
}) {
  const { job, current } = p
  const [ask, setAsk] = useState('')
  const [sure, setSure] = useState(false)
  const busy = job.takes.filter((t) => t.status === 'working' || t.status === 'waiting')
  const failed = job.takes.filter((t) => t.status === 'failed')
  const ready = job.takes.filter((t) => t.status === 'ready')
  const take = ready.find((t) => t.id === current)
  const kept = job.kept
  useElapsed(busy.length > 0 || kept?.status === 'writing')
  const riff = async () => {
    if (take && ask.trim() && (await p.onRiff(take.id, ask))) setAsk('')
  }
  const chip = (id: string | null, name: string, title?: string) => (
    <button key={id ?? 'original'} role="radio" aria-checked={current === id} data-kite-choice title={title} onClick={() => p.onShow(id)} style={{ ...T.body, height: 28, padding: '0 12px', borderRadius: R.chip, background: current === id ? C.fill2 : undefined, color: current === id ? C.text : C.text2, whiteSpace: 'nowrap' }}>
      {name}
    </button>
  )
  return (
    <div style={{ width: 560, maxWidth: '100%', padding: SP.part, display: 'flex', flexDirection: 'column', gap: SP.part }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, paddingLeft: 4 }}>
        <span style={{ flex: 1, ...oneLine }}>{job.label}</span>
        {busy.length > 0 && (
          <Btn kind="quiet" onClick={p.onStop}>
            Stop
          </Btn>
        )}
        {kept?.status !== 'writing' && !busy.length && (
          <Btn kind="quiet" onClick={() => (sure ? p.onRemove() : setSure(true))}>
            {sure ? 'Delete these takes?' : 'Delete'}
          </Btn>
        )}
        <Btn icon kind="quiet" label="Close" onClick={p.onClose}>
          {I.close()}
        </Btn>
      </div>

      {kept?.status === 'done' ? (
        <>
          <div style={{ padding: '0 4px' }}>
            <span>“{job.takes.find((t) => t.id === kept.takeId)?.title}” is in your code</span>
            <p style={{ margin: '2px 0 0', color: C.text2 }}>{kept.summary}</p>
            <p style={{ margin: '8px 0 0', color: C.text2, userSelect: 'text', overflowWrap: 'anywhere' }}>{kept.files.join(', ')}</p>
          </div>
          {kept.before && (
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <Btn onClick={p.onUndo}>Undo</Btn>
            </div>
          )}
        </>
      ) : (
        <>
          {ready.length > 0 && (
            <div role="radiogroup" aria-label="Takes" style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
              {chip(null, 'Original')}
              {ready.map((t) => chip(t.id, t.name, t.title))}
            </div>
          )}
          {take && (
            <div aria-live="polite" style={{ padding: '0 4px' }}>
              <span>{take.title}</span>
              <p style={{ margin: '2px 0 0', color: C.text2 }}>{take.why}</p>
            </div>
          )}
          {p.missing && ready.length > 0 && <p style={{ margin: '0 4px', color: C.text2 }}>The original isn’t on the page right now, so takes can’t be shown.</p>}
          {(busy.length > 0 || failed.length > 0) && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: '0 4px' }}>
              {[...busy, ...failed].map((t) => (
                <TakeLine key={t.id} t={t} onRetry={() => p.onRetry(t.id)} />
              ))}
            </div>
          )}
          {kept?.status === 'writing' ? (
            <div role="status" style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '0 4px', height: 36 }}>
              <Busy />
              <span>Writing it into your code</span>
              <span style={{ color: C.text2, flex: 1, ...oneLine }}>{kept.activity}</span>
              <span style={{ color: C.text2, ...TAB }}>{since(kept.startedAt)}</span>
            </div>
          ) : (
            <>
              {kept?.status === 'failed' && (
                <div role="alert" style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '0 4px' }}>
                  <p style={{ margin: 0, flex: 1 }}>
                    It isn’t in your code. <span style={{ color: C.text2 }}>{kept.summary}</span>
                  </p>
                  {kept.before && kept.files.length > 0 && <Btn onClick={p.onUndo}>Undo edits</Btn>}
                </div>
              )}
              {ready.length > 0 && (
                <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8 }}>
                  {take ? <Field label="Change this take" value={ask} onChange={setAsk} onEnter={riff} placeholder="Change something about this one" /> : <span style={{ flex: 1, padding: '9px 4px', color: C.text2 }}>Use ← and → to flip through</span>}
                  <Btn style={{ height: 36, borderRadius: 18 }} onClick={p.onBoard}>
                    Compare
                  </Btn>
                  {take && (
                    <Btn kind="primary" style={{ height: 36, borderRadius: 18 }} onClick={ask.trim() ? riff : () => p.onKeep(take.id)}>
                      {ask.trim() ? 'Riff' : 'Keep'}
                    </Btn>
                  )}
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  )
}

function TakeLine({ t, onRetry }: { t: Take; onRetry: () => void }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 20 }}>
      {t.status === 'failed' ? <span aria-hidden style={{ width: 6, height: 6, borderRadius: '50%', background: C.red, flex: '0 0 6px' }} /> : <Busy />}
      <span style={{ whiteSpace: 'nowrap' }}>{t.name}</span>
      <span title={t.error} style={{ flex: 1, color: C.text2, ...oneLine }}>
        {t.status === 'failed' ? t.error : t.status === 'waiting' ? 'Next in line' : t.activity}
      </span>
      {t.status === 'failed' ? (
        <Btn kind="quiet" style={{ height: 20 }} onClick={onRetry}>
          Try again
        </Btn>
      ) : (
        t.status === 'working' && <span style={{ color: C.text2, ...TAB }}>{since(t.startedAt)}</span>
      )}
    </div>
  )
}
