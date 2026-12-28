import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Mic } from 'kubai-icons-react/line'
import { DEMO } from '../overlay/demo'
import type { Extension } from '../overlay/extension'
import type { Message } from '../overlay/Notch'
import { Body, Empty, EmptyBtn, Snippet } from '../overlay/sections'
import { useOv } from '../overlay/store'
import { C, N, R, SP, T, TAB, Z, onMark } from '../overlay/tokens'
import { BackTitle, Btn, Desc, Dot, GroupLabel, Header, I, Kbd, Row, Seg, Status, Sub, Switch, enterLeave, wash } from '../overlay/ui'
import { poster, useSession, type Draft, type Job, type Kind, type Take } from './link'
import { describe, find, jobAt, nameOf, pickable, reference, show, standing, wholePage, wider, type Drawn } from './page'
import { canListen, speak, useVoice, type Heard } from './voice'
import { command, kindOf } from './words'

const START = DEMO ? 'npm run kite' : 'npx -p balloon-help kite'
const KINDS: { id: Kind; name: string; hint: string; ask: string }[] = [
  { id: 'explore', name: 'Explore', hint: 'Three directions: refine it, rethink it, leap ahead', ask: 'What should be better?' },
  { id: 'states', name: 'States', hint: 'Empty, loading, error and overflowing', ask: 'Anything to know about its states?' },
  { id: 'fit', name: 'Screens', hint: 'One design that holds from phone to desktop', ask: 'What matters most on a phone?' },
  { id: 'tidy', name: 'Clean up', hint: 'Back onto your design system', ask: 'Anything to leave alone?' },
]
const SPEAKS = typeof window !== 'undefined' && canListen()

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
const drawing = (j: Job) => j.takes.filter((t) => t.status === 'working' || t.status === 'waiting')
const readyIn = (j: Job) => j.takes.filter((t) => t.status === 'ready')

// ── The engine ──────────────────────────────────────────────────────────────

function useEngine(base: string) {
  const { s, d, get } = useOv()
  const { session, tried } = useSession(base)
  const post = useMemo(() => poster(base), [base])
  const [picking, setPicking] = useState(false)
  const [draftEl, setDraftEl] = useState<HTMLElement | null>(null)
  /** The brief a draft opens with, when you come back to fix its words. */
  const [draftText, setDraftText] = useState<{ kind: Kind; brief: string } | null>(null)
  /** The design you're on. Voice talks about this one, panel open or not. */
  const [openId, setOpenId] = useState<string | null>(() => store.get('open', null))
  /** Which take stands on the page, per job. Null is the original; absent, nobody has chosen yet. */
  const [shown, setShown] = useState<Record<string, string | null>>(() => store.get('shown', {}))
  const [aloud, setAloud] = useState<boolean>(() => store.get('aloud', true))
  const [error, setError] = useState<string | null>(null)
  const [path, setPath] = useState(window.location.pathname)

  useEffect(() => store.set('open', openId), [openId])
  useEffect(() => store.set('shown', shown), [shown])
  useEffect(() => store.set('aloud', aloud), [aloud])
  useEffect(() => {
    if (!error) return
    const t = setTimeout(() => setError(null), 5000)
    return () => clearTimeout(t)
  }, [error])

  const onDesign = s.open && s.sub?.kind === 'design'
  const openJob = useCallback(
    (id: string) => {
      setOpenId(id)
      d({ type: 'open', section: 'designs', sub: { kind: 'design', id } })
    },
    [d],
  )
  const jobs = useMemo(() => session?.jobs.filter((j) => j.page === path) ?? [], [session, path])
  const job = jobs.find((j) => j.id === openId) ?? null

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

  // ── Voice ──────────────────────────────────────────────────────────────────
  const hear = useRef<(h: Heard) => void>(() => {})
  const voice = useVoice({ onHeard: (h) => hear.current(h), onError: setError })
  const listening = voice.on

  // ── Picking ────────────────────────────────────────────────────────────────
  const [over, setOver] = useState<HTMLElement | null>(null)
  const overRef = useRef<HTMLElement | null>(null)
  overRef.current = over
  const voiceRef = useRef(voice)
  voiceRef.current = voice
  const pick = useCallback((el: HTMLElement) => {
    // Talking: a click says "this one" and you carry on.
    if (voiceRef.current.on) return voiceRef.current.pin(el)
    setPicking(false)
    setOver(null)
    const own = jobAt(el)
    if (own) return openJob(own)
    setDraftText(null)
    setDraftEl(el)
    d({ type: 'open', section: 'designs', sub: { kind: 'newDesign' } })
  }, [])
  useEffect(() => {
    if (!picking && !listening) return
    const ours = (e: Event) => e.composedPath().some((n) => n instanceof HTMLElement && n.dataset.overlay === 'host')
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
      if (voiceRef.current.on) return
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [picking, listening, pick])
  const startPicking = useCallback(() => {
    setDraftEl(null)
    d({ type: 'close' })
    setPicking(true)
  }, [d])

  // ── Keys ───────────────────────────────────────────────────────────────────
  const down = useRef(0)
  const talk = useCallback(
    (held: boolean) => {
      setPicking(false)
      setError(null)
      // The page is what you're talking about.
      d({ type: 'close' })
      voice.start(held)
    },
    [voice.start, d],
  )
  const choices = useMemo(() => (job ? [null, ...job.takes.filter((t) => t.status === 'ready').map((t) => t.id)] : []), [job])
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.altKey && e.code === 'KeyK' && !e.metaKey && !e.ctrlKey) {
        e.preventDefault()
        if (e.repeat || !session) return
        if (listening) return voice.finish()
        down.current = performance.now()
        return talk(true)
      }
      if (e.altKey && e.code === 'KeyP' && !e.metaKey && !e.ctrlKey && session) {
        e.preventDefault()
        return picking ? setPicking(false) : startPicking()
      }
      if (e.key === 'Escape' && listening) {
        e.preventDefault()
        e.stopPropagation()
        return voice.cancel()
      }
      if (e.key === 'Escape' && picking) {
        e.preventDefault()
        e.stopPropagation()
        return setPicking(false)
      }
      // Arrows are the page's until you're on a design's own page.
      if (!job || !onDesign || typing(e) || e.altKey || e.metaKey || e.ctrlKey || job.kept?.status === 'done') return
      if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && choices.length > 1) {
        e.preventDefault()
        const at = Math.max(0, choices.indexOf(shown[job.id] ?? null))
        const next = choices[(at + (e.key === 'ArrowRight' ? 1 : choices.length - 1)) % choices.length]
        setShown((s) => ({ ...s, [job.id]: next }))
      }
    }
    // Held: letting go sends. Tapped: it stays on until you pause.
    const up = (e: KeyboardEvent) => {
      if ((e.code !== 'KeyK' && e.key !== 'Alt') || !down.current) return
      voice.release(performance.now() - down.current < 350)
      down.current = 0
    }
    window.addEventListener('keydown', on, true)
    window.addEventListener('keyup', up, true)
    return () => {
      window.removeEventListener('keydown', on, true)
      window.removeEventListener('keyup', up, true)
    }
  }, [picking, onDesign, job, choices, shown, startPicking, session, listening, voice, talk])

  const act = useCallback(
    async (path: string, body: Record<string, unknown>) => {
      const r = await post(path, body)
      if (r.error) setError(r.error)
      return r
    },
    [post],
  )

  // What you said becomes a command, a change to the take you're looking at, or a new design.
  const byVoice = useRef(false)
  const step = (by: number) => {
    if (!job || choices.length < 2) return
    const at = Math.max(0, choices.indexOf(shown[job.id] ?? null))
    setShown((s) => ({ ...s, [job.id]: choices[(at + by + choices.length) % choices.length] }))
  }
  const design = async (el: HTMLElement | null, kind: Kind, brief: string, more: Record<string, unknown> = {}) => {
    if (!el?.isConnected) return setError('That element left the page')
    const about: Draft = describe(el)
    const r = await act('/design', { kind, brief, ...about, ...more })
    if (!r.id) return
    setDraftEl(null)
    setOpenId(r.id)
    // Typed in the panel: it stays there. Spoken: the page is free, and the notch keeps you posted.
    if (get().open) d({ type: 'sub', sub: { kind: 'design', id: r.id } })
  }
  const riff = async (take: string, ask: string, more: Record<string, unknown> = {}) => {
    const r = await act('/riff', { job: job?.id, take, ask, ...more })
    if (r.id) waitFor.current = r.id
    return !!r.id
  }
  hear.current = (h) => {
    byVoice.current = true
    const ready = job?.takes.filter((t) => t.status === 'ready') ?? []
    const now = job ? (shown[job.id] ?? null) : null
    const c = command(h.text, ready.map((t) => t.name))
    if (c) {
      if (c.do === 'forget') return
      if (!job) return setError('Nothing is open to do that with')
      if (c.do === 'next') return step(1)
      if (c.do === 'previous') return step(-1)
      if (c.do === 'original') return setShown((s) => ({ ...s, [job.id]: null }))
      if (c.do === 'show') return setShown((s) => ({ ...s, [job.id]: ready[c.take].id }))
      if (c.do === 'close') return setOpenId(null)
      if (c.do === 'keep') return now ? void act('/keep', { job: job.id, take: now }) : setError('Show the take you want first')
      return void act(c.do === 'undo' ? '/undo' : '/stop', { job: job.id })
    }
    const own = job && elOf(job)
    const inJob = (el: HTMLElement) => !!own && (own.contains(el) || jobAt(el) === job?.id)
    const pointed = h.pointed.filter((p): p is typeof p & { el: HTMLElement } => !!p.el)
    const change = [...h.pinned.map((el) => ({ el, word: 'this' })), ...pointed.filter((p) => p.role === 'change')]
    const wantsPage = /\b(whole|entire|this) (page|screen)\b/i.test(h.text)
    const elsewhere = wantsPage ? wholePage() : change.find((p) => !inJob(p.el))?.el
    // Looking at a take, and not pointing anywhere else: it's about that take.
    const stay = job && now && job.kept?.status !== 'done' && (!change.length || change.some((p) => inJob(p.el)) || !elsewhere)
    const target = stay ? null : wantsPage ? wholePage() : (change[0]?.el ?? own ?? h.dwelt)
    const refs = [...change, ...pointed.filter((p) => p.role === 'borrow')]
      .filter((p, i, all) => p.el !== target && !(stay && inJob(p.el)) && all.findIndex((q) => q.el === p.el) === i)
      .map((p) => reference(p.el, p.word))
    if (stay) return void riff(now, h.text, { refs, spoken: true })
    if (!target) return setError('Point at something while you talk')
    const inTake = jobAt(target)
    const kind = kindOf(h.text)
    void design(inTake ? elOf(jobs.find((j) => j.id === inTake)!) : target, kind, h.text, { refs, spoken: true })
  }

  // Kite answers out loud only when you spoke to it.
  const told = useRef(new Map<string, string>())
  useEffect(() => {
    for (const j of jobs)
      for (const [id, st, line] of [
        ...j.takes.map((t) => [t.id, t.status, t.status === 'ready' ? `${t.name}. ${t.title}.` : t.status === 'failed' && t.error !== 'Stopped' ? `${t.name} didn’t work out.` : ''] as const),
        [`${j.id}-kept`, j.kept?.status ?? '', j.kept?.status === 'done' ? 'It’s in your code.' : j.kept?.status === 'failed' ? 'I couldn’t get that into your code.' : ''] as const,
      ]) {
        const was = told.current.get(id)
        told.current.set(id, st)
        if (was === undefined || was === st || !line || !aloud || !byVoice.current || listening || j.id !== openId) continue
        // One at a time: the first take by name, the rest once they're all in.
        const left = j.takes.some((t) => t.status === 'working' || t.status === 'waiting')
        const ready = j.takes.filter((t) => t.status === 'ready').length
        if (id.endsWith('-kept') || st === 'failed' || ready === 1 || j.takes.find((t) => t.id === id)?.from) speak(line)
        else if (!left) speak(`All ${ready} are up.`)
      }
  }, [jobs, aloud, listening, openId])


  return {
    base, session, tried, jobs, job, picking, over, listening, voice, draftEl, draftText, shown, error, aloud, elOf,
    now: job ? (shown[job.id] ?? null) : null,
    setAloud, setPicking, startPicking, talk, openJob, act,
    widen: () => setDraftEl((el) => (el && wider(el)) || el),
    choose: (take: string | null) => job && setShown((s) => ({ ...s, [job.id]: take })),
    send: (kind: Kind, brief: string) => {
      byVoice.current = false
      return design(draftEl, kind, brief)
    },
    riff: (take: string, ask: string) => {
      byVoice.current = false
      return riff(take, ask)
    },
    editWords: async () => {
      if (!job) return
      const el = elOf(job)
      const { id, kind, brief } = job
      setDraftText({ kind, brief })
      setDraftEl(el)
      d({ type: 'sub', sub: { kind: 'newDesign' } })
      await act('/remove', { job: id })
    },
  }
}
type Engine = ReturnType<typeof useEngine>
const KiteCtx = createContext<Engine | null>(null)
const useKite = () => useContext(KiteCtx)!

// ── On the page: Balloon's outline, and its numbered dot for what you pointed at ─

/** What's been pointed at so far, each once. */
function marks(h: Heard): HTMLElement[] {
  return [...new Set([...h.pinned, ...h.pointed.flatMap((p) => (p.el ? [p.el] : []))])]
}

function Outline({ of, n, busy }: { of: () => HTMLElement | null; n?: number; busy?: boolean }) {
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
        if (r) Object.assign(st, { transform: `translate(${r.left - 2}px, ${r.top - 2}px)`, width: `${r.width + 4}px`, height: `${r.height + 4}px` })
      }
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [])
  const hue = C.indigo
  return (
    <div ref={ref} data-kite-outline aria-hidden style={{ position: 'fixed', left: 0, top: 0, zIndex: Z - 1, pointerEvents: 'none' }}>
      <div style={{ position: 'absolute', inset: 0, border: `2px solid color-mix(in srgb, ${hue} ${n ? 90 : 50}%, transparent)`, background: `color-mix(in srgb, ${hue} 4%, transparent)`, borderRadius: R.highlight, animation: busy ? 'ov-breathe-text 1.6s ease-in-out infinite' : undefined }} />
      {n && (
        <span style={{ position: 'absolute', right: -9, top: -9, display: 'flex', color: onMark(hue) }}>
          <Dot color={hue} n={n} />
        </span>
      )}
    </div>
  )
}

function Layer() {
  const k = useKite()
  const target = k.picking || k.listening ? k.over : k.draftEl
  const pointed = k.listening ? marks(k.voice.heard) : []
  const waiting = k.job && !k.listening && !k.picking && k.now === null && drawing(k.job).length > 0
  return (
    <>
      {target && !pointed.includes(target) && <Outline of={() => target} />}
      {pointed.map((el, i) => (
        <Outline key={i} of={() => el} n={i + 1} />
      ))}
      {waiting && <Outline busy of={() => standing(k.job!.id, k.elOf(k.job!))} />}
    </>
  )
}

// ── The notch ───────────────────────────────────────────────────────────────

/** The end of what you're saying is the part that's news. */
const ending = (t: string, max = 38) => (t.length <= max ? t : `…${t.slice(-max).replace(/^\S*\s/, '')}`)
const short = (t: string, max = 32) => (t.length <= max ? t : `${t.slice(0, max).trimEnd()}…`)

function useNotch(): ReturnType<Extension['useNotch']> {
  const k = useKite()
  return { ...useSaying(k), page: k.job && !k.listening && !k.picking ? { kind: 'design', id: k.job.id } : null }
}

function useSaying(k: Engine): { message: Message; act?: () => void } {
  const { job } = k
  const busy = job ? drawing(job) : []
  useElapsed(busy.length > 0 || job?.kept?.status === 'writing')
  const button = (label: string, style: 'primary' | 'link' = 'link') => ({ kind: 'extension' as const, label, style })
  if (k.listening) {
    const t = k.voice.heard.text
    return t
      ? { message: { id: 'hearing', dot: N.text, text: ending(t), action: button('Send', 'primary') }, act: k.voice.finish }
      : { message: { id: 'listening', dot: N.text, breathe: true, text: 'Listening. Point and talk', action: button('Cancel') }, act: k.voice.cancel }
  }
  if (k.picking) return { message: { id: 'picking', dot: N.text, text: k.over ? short(nameOf(k.over)) : 'Point at what to design', action: button('Cancel') }, act: () => k.setPicking(false) }
  if (k.error) return { message: { id: 'error', dot: C.orange, text: short(k.error, 46) } }
  if (k.tried && !k.session) return { message: { id: 'off', dot: C.orange, text: 'Kite isn’t running' } }
  if (job?.kept?.status === 'writing') return { message: { id: 'writing', dot: N.text, breathe: true, text: `Writing it into your code · ${since(job.kept.startedAt)}` } }
  if (job?.kept?.status === 'done') return { message: { id: 'kept', dot: C.green, text: 'It’s in your code', ...(job.kept.before ? { action: button('Undo') } : {}) }, act: () => void k.act('/undo', { job: job.id }) }
  const take = job?.takes.find((t) => t.id === k.now)
  if (job && busy.length) return { message: { id: 'drawing', dot: N.text, breathe: true, text: `Drawing ${busy.length === 1 ? busy[0].name.toLowerCase() : `${busy.length} takes`} · ${since(Math.min(...busy.map((t) => t.startedAt ?? Date.now())))}` } }
  if (job && take) return { message: { id: 'take', dot: C.indigo, text: `${take.name} · ${short(take.title ?? '', 26)}`, action: button('Keep', 'primary') }, act: () => void k.act('/keep', { job: job.id, take: take.id }) }
  return { message: { id: 'idle', dot: N.idle, muted: true, text: SPEAKS ? 'Hold ⌥K and talk' : 'Click to design something' } }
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

// ── The panel ───────────────────────────────────────────────────────────────

/** A numbered row, as in Findings. */
function Line({ n, title, sub, selected, onClick, right }: { n: ReactNode; title: string; sub: ReactNode; selected?: boolean; onClick?: () => void; right?: ReactNode }) {
  const [h, setH] = useState(false)
  return (
    <div
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      aria-pressed={onClick && selected !== undefined ? selected : undefined}
      data-finding-row={onClick ? '' : undefined}
      onClick={onClick}
      onKeyDown={(e) => {
        if (!onClick || e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return
        e.preventDefault()
        onClick()
      }}
      {...enterLeave(() => setH(true), () => setH(false))}
      style={{ display: 'flex', gap: SP.part, alignItems: 'flex-start', padding: SP.item, borderRadius: R.row, cursor: onClick ? 'pointer' : 'default', marginBottom: SP.line, background: selected ? C.selected : h && onClick ? C.hover : 'transparent', transition: 'background .12s ease' }}
    >
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ paddingLeft: 22, textIndent: -22, ...wash(C.indigo) }}>
          <span style={{ ...TAB, display: 'inline-block', minWidth: 16, marginRight: 6, textIndent: 0 }}>{n}</span>
          {title}
        </div>
        <Sub style={{ paddingLeft: 22 }}>{sub}</Sub>
      </div>
      {right}
    </div>
  )
}

const Problem = ({ children }: { children: ReactNode }) => (
  <div role="alert" style={{ padding: `${SP.item}px 20px` }}>
    <Status color={C.orange} ink={C.text}>{children}</Status>
  </div>
)

const TalkButton = ({ primary }: { primary?: boolean }) => {
  const k = useKite()
  return SPEAKS ? (
    <Btn kind={primary ? 'primary' : 'secondary'} title="Hold ⌥K while you talk, or tap it" onClick={() => k.talk(false)}>
      <Mic size={13} trigger="none" /> Talk
    </Btn>
  ) : null
}

function Section() {
  const { s } = useOv()
  const k = useKite()
  if (s.sub?.kind === 'newDesign' && k.draftEl) return <NewDesign el={k.draftEl} />
  if (s.sub?.kind === 'design') {
    const { id } = s.sub
    const job = k.jobs.find((j) => j.id === id)
    if (job) return <Design job={job} />
  }
  return <Designs />
}

function Designs() {
  const k = useKite()
  if (!k.session)
    return (
      <Body>
        <Header>Designs</Header>
        <Empty scene="noagent" title="Kite isn’t running" sub="Run this in your project and leave it open" />
        <Snippet text={START} label="Copy command" />
      </Body>
    )
  const type = (
    <Btn kind="quiet" onClick={k.startPicking}>
      Point and type
    </Btn>
  )
  if (!k.jobs.length)
    return (
      <Body notice={k.error && <Problem>{k.error}</Problem>}>
        <Header textRight right={SPEAKS && type}>
          Designs
        </Header>
        <Empty scene="first" title="Nothing designed yet" sub={SPEAKS ? 'Hold ⌥K, point, and say what to change' : 'Point at something to start'}>
          <EmptyBtn onClick={() => (SPEAKS ? k.talk(false) : k.startPicking())} icon={SPEAKS ? <Mic size={13} trigger="none" /> : undefined}>
            {SPEAKS ? 'Talk' : 'Point and type'}
          </EmptyBtn>
        </Empty>
      </Body>
    )
  return (
    <Body
      notice={k.error && <Problem>{k.error}</Problem>}
      footer={
        <>
          <span style={{ color: C.text3 }}>{SPEAKS ? 'Hold ⌥K anywhere' : ''}</span>
          {SPEAKS ? <TalkButton primary /> : type}
        </>
      }
    >
      <Header textRight right={SPEAKS && type}>
        Designs
      </Header>
      {k.jobs.map((j, i) => (
        <Line key={j.id} n={k.jobs.length - i} title={j.label} onClick={() => k.openJob(j.id)} sub={[summary(j), j.brief && `“${short(j.brief, 60)}”`].filter(Boolean).join(' · ')} />
      ))}
    </Body>
  )
}
function summary(j: Job) {
  if (j.kept?.status === 'writing') return 'Writing it into your code'
  if (j.kept?.status === 'done') return 'In your code'
  const busy = drawing(j).length
  const n = readyIn(j).length
  return busy ? `Drawing ${busy}` : n ? `${n} ${n === 1 ? 'take' : 'takes'}` : 'No takes'
}

/** The same field as a reply on a finding. */
function Field({ value, onChange, onSend, placeholder, label, focus }: { value: string; onChange: (v: string) => void; onSend: () => void; placeholder: string; label: string; focus?: boolean }) {
  const ref = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    if (focus) ref.current?.focus({ preventScroll: true })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = '28px'
    el.style.height = `${Math.min(100, Math.max(28, el.scrollHeight))}px`
  }, [value])
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        onSend()
      }}
      style={{ position: 'relative', display: 'flex', margin: `${SP.item}px ${SP.item}px 0` }}
    >
      <textarea
        ref={ref}
        rows={1}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return
          e.preventDefault()
          onSend()
        }}
        placeholder={placeholder}
        aria-label={label}
        style={{ flex: 1, minWidth: 0, height: 28, margin: 0, borderRadius: R.chip, background: C.fill, border: 0, padding: '5px 32px 5px 12px', resize: 'none', overflowWrap: 'anywhere', ...T.control, lineHeight: '18px', outline: 'none' }}
      />
      <span style={{ position: 'absolute', right: 4, bottom: 4, display: 'flex' }}>
        <Btn kind="secondary" hit submit disabled={!value.trim()} label="Send" title="Send" style={{ width: 20, height: 20, padding: 0, borderRadius: 10, justifyContent: 'center' }}>
          {I.check(12)}
        </Btn>
      </span>
    </form>
  )
}

function NewDesign({ el }: { el: HTMLElement }) {
  const { d } = useOv()
  const k = useKite()
  const [kind, setKind] = useState<Kind>(k.draftText?.kind ?? 'explore')
  const [brief, setBrief] = useState(k.draftText?.brief ?? '')
  const [busy, setBusy] = useState(false)
  const x = KINDS.find((y) => y.id === kind)!
  const go = async () => {
    if (busy) return
    setBusy(true)
    await k.send(kind, brief)
    setBusy(false)
  }
  return (
    <Body
      notice={k.error && <Problem>{k.error}</Problem>}
      footer={
        <>
          <TalkButton />
          <Btn kind="primary" disabled={busy} onClick={go} style={{ marginLeft: 'auto' }}>
            Design
          </Btn>
        </>
      }
    >
      <Header>
        <BackTitle onBack={() => d({ type: 'sub', sub: null })}>
          <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{nameOf(el)}</span>
        </BackTitle>
      </Header>
      <Row first style={{ flexDirection: 'column', alignItems: 'flex-start', gap: SP.item }}>
        <div>
          What to do
          <Sub>{x.hint}</Sub>
        </div>
        <Seg label="What to do" value={kind} onChange={setKind} options={KINDS.map((y) => [y.id, y.name])} />
      </Row>
      {wider(el) && (
        <Row>
          <div>
            Selection
            <Sub>{Math.round(el.getBoundingClientRect().width)} × {Math.round(el.getBoundingClientRect().height)}</Sub>
          </div>
          <Btn onClick={k.widen}>Select wider</Btn>
        </Row>
      )}
      <Field focus label="Brief" value={brief} onChange={setBrief} onSend={go} placeholder={x.ask} />
    </Body>
  )
}

function Design({ job }: { job: Job }) {
  const { d } = useOv()
  const k = useKite()
  const [ask, setAsk] = useState('')
  const [sure, setSure] = useState(false)
  const now = k.shown[job.id] ?? null
  const take = job.takes.find((t) => t.id === now && t.status === 'ready')
  const busy = drawing(job)
  const kept = job.kept
  const ready = readyIn(job)
  useElapsed(busy.length > 0 || kept?.status === 'writing')
  const back = () => d({ type: 'sub', sub: null })
  const riff = async () => {
    if (take && ask.trim() && (await k.riff(take.id, ask))) setAsk('')
  }
  const stop = busy.length ? (
    <Btn kind="quiet" onClick={() => k.act('/stop', { job: job.id })}>
      Stop
    </Btn>
  ) : (
    kept?.status !== 'writing' && (
      <Btn
        kind="quiet"
        onClick={() => {
          if (!sure) return setSure(true)
          back()
          void k.act('/remove', { job: job.id })
        }}
      >
        {sure ? 'Delete these takes?' : 'Delete'}
      </Btn>
    )
  )
  const sub = (t: Take) => {
    if (t.status === 'ready') return `${t.name} · ${t.why}`
    if (t.status === 'failed') return t.error
    return t.status === 'waiting' ? 'Next in line' : `${t.activity} · ${since(t.startedAt)}`
  }
  return (
    <Body
      notice={k.error && <Problem>{k.error}</Problem>}
      footer={
        <>
          {stop || <span />}
          <span style={{ display: 'flex', gap: SP.item }}>
            <TalkButton primary={!take || !!kept} />
            {kept?.status === 'done'
              ? kept.before && <Btn onClick={() => k.act('/undo', { job: job.id })}>Undo</Btn>
              : take && (
                  <Btn kind="primary" disabled={kept?.status === 'writing'} onClick={() => k.act('/keep', { job: job.id, take: take.id })}>
                    Keep
                  </Btn>
                )}
          </span>
        </>
      }
    >
      <Header>
        <BackTitle onBack={back}>
          <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{job.label}</span>
        </BackTitle>
      </Header>
      {job.brief && <Desc>“{job.brief}”</Desc>}
      {/* A misheard word is cheapest to fix now, before there's anything to lose. */}
      {job.brief && !ready.length && (
        <Row first>
          <span style={{ color: C.text2 }}>Not what you said?</span>
          <Btn onClick={k.editWords}>Edit words</Btn>
        </Row>
      )}
      {kept && (
        <div role="status" style={{ padding: `0 ${SP.item}px ${SP.part}px` }}>
          <Status color={kept.status === 'done' ? C.green : kept.status === 'failed' ? C.red : N.text}>{kept.status === 'done' ? 'It’s in your code' : kept.status === 'failed' ? 'It isn’t in your code' : `Writing it into your code · ${since(kept.startedAt)}`}</Status>
          <Sub style={{ userSelect: 'text', overflowWrap: 'anywhere' }}>{[kept.status === 'writing' ? kept.activity : kept.summary, kept.files.join(', ')].filter(Boolean).join(' · ')}</Sub>
        </div>
      )}
      {kept?.status !== 'done' && (
        <>
          <Line n="0" title="Original" sub="As it is now" selected={now === null} onClick={() => k.choose(null)} />
          {job.takes.map((t, i) => (
            <Line
              key={t.id}
              n={i + 1}
              title={t.title ?? t.name}
              sub={sub(t)}
              selected={t.id === now}
              onClick={t.status === 'ready' ? () => k.choose(t.id) : undefined}
              right={
                t.status === 'failed' && (
                  <Btn kind="quiet" onClick={() => k.act('/retry', { job: job.id, take: t.id })}>
                    Try again
                  </Btn>
                )
              }
            />
          ))}
          {take && <Field label="Change this take" value={ask} onChange={setAsk} onSend={riff} placeholder={`Change “${short(take.title ?? take.name, 30)}”`} />}
        </>
      )}
    </Body>
  )
}

function Settings() {
  const { s, d } = useOv()
  const k = useKite()
  return (
    <Body>
      <Header>Settings</Header>
      <GroupLabel>Designers</GroupLabel>
      <Row first>
        <span>{k.session ? <Status color={C.green}>{`Working in ${k.session.project}`}</Status> : 'Kite isn’t running'}</span>
      </Row>
      <GroupLabel>Voice</GroupLabel>
      <Row first>
        <div>
          Talk
          <Sub>{!SPEAKS ? 'This browser can’t transcribe speech' : k.voice.local ? 'Transcribed on this device' : 'Transcribed by your browser’s speech service'}</Sub>
        </div>
        <Kbd>⌥K</Kbd>
      </Row>
      <Row>
        <div>
          Answer out loud
          <Sub>When you’ve spoken, not when you’ve typed</Sub>
        </div>
        <Switch label="Answer out loud" on={k.aloud} onChange={k.setAloud} />
      </Row>
      <GroupLabel>Kite</GroupLabel>
      <Row first>
        <span>Theme</span>
        <Seg label="Theme" value={s.settings.theme} onChange={(v) => d({ type: 'settings', patch: { theme: v } })} options={[['auto', 'Auto'], ['dark', 'Dark'], ['light', 'Light']]} />
      </Row>
      <Row onClick={() => d({ type: 'sub', sub: { kind: 'shortcuts' } })}>
        <span>Shortcuts</span>
        <span style={{ color: C.icon, display: 'flex' }}>{I.chevRight(12)}</span>
      </Row>
    </Body>
  )
}

export function makeKite(base: string): Extension {
  return {
    id: 'kite',
    name: 'Kite',
    rail: { label: 'Designs', icon: I.skills() },
    Provider: ({ children }) => {
      const k = useEngine(base)
      return (
        <KiteCtx.Provider value={k}>
          <Layer />
          {children}
        </KiteCtx.Provider>
      )
    },
    Section,
    Settings,
    useNotch,
    shortcuts: [
      { name: 'Anywhere', keys: [['Hold to talk, or tap to keep listening', '⌥K'], ['Point and type', '⌥P'], ['Hide or show Kite', '⌥H'], ['Stop listening or pointing', 'Esc']] },
      { name: 'Say', keys: [['Flip through takes', '“next”'], ['Go to one', '“show me the second”'], ['Write it into your code', '“keep it”'], ['Take it back out', '“undo that”']] },
      { name: 'Panel', keys: [['Designs', '1'], ['Settings', ','], ['Flip through a design’s takes', '← →'], ['Wider selection while pointing', '↑'], ['Close panel', 'Esc']] },
    ],
  }
}
