import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { Mic } from 'kubai-icons-react/line'
import { DEMO } from '../overlay/demo'
import type { Extension, Says } from '../overlay/extension'
import type { Finding, Skill, ThreadMsg } from '../overlay/model'
import { messageFor } from '../overlay/Notch'
import { outlined } from '../overlay/Pins'
import { EmptyBtn, UndoNote } from '../overlay/sections'
import { Ctx, useOv, type Api, type State } from '../overlay/store'
import { C, LINK, N, PANEL_W, SKILL_HUE, SP, T, TAB, Z } from '../overlay/tokens'
import { Btn, GroupLabel, I, Row, Seg, Settle, Status, Sub, Switch } from '../overlay/ui'
import { poster, useSession, type CheckId, type Draft, type Job, type Kind } from './link'
import { WIDTHS, checkSpeed, checkWidths, fitTakes, live, openFrame, speedStats, stillBreaks, watchSpeed, type Fit, type Found, type Frame } from './measure'
import { alive, at as pointAt, boxOf, describe, find, framed, jobAt, keepSpot, mark, markOf, nameOf, reference, show, spot, wholePage, wider, type Drawn } from './page'
import { canListen, speak, useVoice, type Heard } from './voice'
import { checkOf, command, kindOf, pluginOf, viewOf } from './words'

const START = DEMO ? 'npm run kite' : 'npx -p balloon-help kite'
// The kinds of design are Balloon's skills.
const KINDS: { id: Kind; name: string; hint: string; ask: string }[] = [
  { id: 'explore', name: 'Explore', hint: 'Three directions: refine, rethink, leap ahead', ask: 'What should be better?' },
  { id: 'states', name: 'States', hint: 'Empty, loading, error and overflowing', ask: 'Anything to know about its states?' },
  { id: 'fit', name: 'Screens', hint: 'One design from phone to desktop', ask: 'What matters most on a phone?' },
  { id: 'tidy', name: 'Clean up', hint: 'Back onto your design system', ask: 'Anything to leave alone?' },
]
// Measured on the page, with no agent. What they find has a Fix.
const CHECKS: { id: CheckId; name: string; hint: string }[] = [
  { id: 'responsive', name: 'Responsive', hint: `Test this page from ${WIDTHS[0]} to ${WIDTHS.at(-1)}px` },
  { id: 'speed', name: 'Speed', hint: 'What’s slow, moves or weighs too much' },
]
const checkBy = (id: string) => CHECKS.find((c) => c.id === id)
const SKILLS: Skill[] = [
  ...KINDS.map((k): Skill => ({ id: k.id, name: k.name, description: k.hint, folder: 'Design', path: '', mode: 'comment' })),
  ...CHECKS.map((k): Skill => ({ id: k.id, name: k.name, description: k.hint, folder: 'Check', path: '', mode: 'flag' })),
]
/** Every other skill on this machine designs too, under this. */
const PLUGIN = 'plugin:'
/** What a kind of design, or a plugin, says on its card before anything is drawn. */
const kindBy = (id: string, plugins: { id: string; name: string }[] = []) =>
  KINDS.find((k) => k.id === id) ?? { id, name: plugins.find((p) => PLUGIN + p.id === id)?.name ?? 'Plugin', hint: 'One take, drawn with this plugin', ask: 'What should be better?' }
const nameOfJob = (j: Job) => j.plugin?.name ?? checkBy(j.kind)?.name ?? kindBy(j.kind).name
const DRAFT = 'draft'
const EDGE_TOP = 40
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
  const api = useOv()
  const { s, d, get } = api
  const { session, tried } = useSession(base)
  const post = useMemo(() => poster(base), [base])
  const [picking, setPicking] = useState(false)
  /** Pointed at, waiting for its words. */
  const [draft, setDraft] = useState<{ el: HTMLElement; kind: string } | null>(null)
  const [kind, setKind] = useState<string>(() => store.get('kind', 'explore'))
  /** The design you're on. Voice talks about this one, panel open or not. */
  const [openId, setOpenId] = useState<string | null>(() => store.get('open', null))
  /** Which take stands on the page, per job. Null is the original; absent, nobody has chosen yet. */
  const [shown, setShown] = useState<Record<string, string | null>>(() => store.get('shown', {}))
  const [aloud, setAloud] = useState<boolean>(() => store.get('aloud', true))
  const [error, setError] = useState<string | null>(null)
  const [path, setPath] = useState(window.location.pathname)
  /** A check that's measuring, and what the last one came to when there's nothing to fix. */
  const [checking, setChecking] = useState<{ id: CheckId; at: number; step: number } | null>(null)
  const [verdict, setVerdict] = useState<string | null>(null)
  /** Whether each take holds at every width. */
  const [fits, setFits] = useState<Record<string, Fit>>(() => store.get('fits', {}))

  useEffect(() => store.set('open', openId), [openId])
  useEffect(() => store.set('shown', shown), [shown])
  useEffect(() => store.set('aloud', aloud), [aloud])
  useEffect(() => store.set('kind', kind), [kind])
  useEffect(() => store.set('fits', fits), [fits])
  useEffect(() => watchSpeed(), [])
  useEffect(() => {
    if (!verdict) return
    const t = setTimeout(() => setVerdict(null), 6000)
    return () => clearTimeout(t)
  }, [verdict])
  useEffect(() => {
    if (!error) return
    const t = setTimeout(() => setError(null), 5000)
    return () => clearTimeout(t)
  }, [error])

  // Dismissed and still undoable: Balloon keeps it a few seconds, then it's really gone.
  const gone = s.findings.filter((f) => f.status === 'dismissed').map((f) => f.id).join(' ')
  const jobs = useMemo(() => session?.jobs.filter((j) => j.page === path && !gone.split(' ').includes(j.id)) ?? [], [session, path, gone])
  const job = jobs.find((j) => j.id === openId) ?? null

  // Its card is open: that's the one you're on.
  useEffect(() => {
    if (s.popupId && jobs.some((j) => j.id === s.popupId)) setOpenId(s.popupId)
  }, [s.popupId, jobs])
  const openJob = useCallback((id: string) => d({ type: 'popup', id }), [d])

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

  // Your real page, live, in front of the one you're on: use it, drag its edge.
  const frame = useRef<Frame | null>(null)
  const opening = useRef<Promise<Frame> | null>(null)
  const counted = useRef(0)
  /** The width it's at, and what breaks there. Null: your page as it is. */
  const [view, setView] = useState<{ width: number; n: number; text: string } | null>(null)
  const viewing = !!view

  const els = useRef(new Map<string, HTMLElement>())
  const elOf = useCallback((j: Job) => {
    const had = els.current.get(j.id)
    if (had?.isConnected) return had
    const el = find(document, j.selector)
    if (el) els.current.set(j.id, el)
    else els.current.delete(j.id)
    return el
  }, [])
  /** The same, on the page that's in front of you. */
  const inView = useRef(new Map<string, HTMLElement>())
  const inFront = useCallback((j: Job) => {
    const doc = frame.current?.doc
    if (!doc) return null
    const had = inView.current.get(j.id)
    if (had && alive(had) && had.ownerDocument === doc) return had
    const el = find(doc, j.selector)
    if (el) inView.current.set(j.id, el)
    else inView.current.delete(j.id)
    return el
  }, [])
  const placed = useRef(new Set<string>())
  /** What stood on the page last, per design; and whether the arrow keys just changed it. */
  const stood = useRef(new Map<string, string | null>())
  const byKey = useRef(false)
  useEffect(() => {
    const sync = () => {
      setPath(window.location.pathname)
      const here = new Set(jobs.map((j) => j.id))
      for (const id of placed.current)
        if (!here.has(id)) {
          show(document, id, null, null)
          mark(id, null)
          placed.current.delete(id)
          els.current.delete(id)
        }
      // One take stands on an element at a time: the design you're on goes first.
      const taken = new Set<HTMLElement>()
      for (const j of [...jobs].sort((a, b) => Number(b.id === openId) - Number(a.id === openId))) {
        const el = elOf(j)
        // Once it's in the code, the page itself is the design.
        const take = j.kept?.status === 'done' || !el || taken.has(el) ? undefined : j.takes.find((t) => t.id === shown[j.id] && t.status === 'ready')
        if (take) taken.add(el!)
        // A take that's chosen, or has just arrived, fades in. Not what was here on load, and not from the arrow keys.
        const was = stood.current.get(j.id)
        const is = take?.id ?? null
        stood.current.set(j.id, is)
        const fade = was !== undefined && was !== is && !byKey.current
        show(document, j.id, take || fade ? el : null, take ? (take as Drawn) : null, fade)
        placed.current.add(j.id)
      }
      byKey.current = false
      // With another width in front, the balloons are on that one.
      if (!viewing) for (const j of jobs) mark(j.id, elOf(j))
    }
    sync()
    // The app may redraw the element, or move to another page, at any time.
    const t = setInterval(sync, 400)
    return () => clearInterval(t)
  }, [jobs, shown, elOf, openId, viewing])
  // Leaving (hot reload, unmount): the app gets its own elements back.
  useEffect(
    () => () =>
      placed.current.forEach((id) => {
        show(document, id, null, null)
        mark(id, null)
      }),
    [],
  )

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
  const kindRef = useRef(kind)
  kindRef.current = kind
  const pick = useCallback((el: HTMLElement) => {
    // Talking: a click says "this one" and you carry on.
    if (voiceRef.current.on) return voiceRef.current.pin(el)
    setPicking(false)
    setOver(null)
    const own = jobAt(el)
    if (own) return openJob(own)
    setDraft({ el, kind: kindRef.current })
    d({ type: 'popup', id: DRAFT })
    // Once the card is up: its field opens and takes the keys.
    setTimeout(() => d({ type: 'focusReply' }), 60)
  }, [openJob, d])
  useEffect(() => {
    if (!picking && !listening) return
    const ours = (e: Event) => e.composedPath().some((n) => n instanceof HTMLElement && (n.dataset.overlay === 'host' || n.hasAttribute('data-kite-edge')))
    const move = (e: MouseEvent) => setOver(ours(e) ? null : pointAt(e.clientX, e.clientY))
    const scrolled = (e: WheelEvent) => {
      const own = ours(e)
      requestAnimationFrame(() => setOver(own ? null : pointAt(e.clientX, e.clientY)))
    }
    const hold = (e: Event) => {
      if (ours(e)) return
      e.preventDefault()
      e.stopPropagation()
      if (e.type !== 'click') return
      const p = e as MouseEvent
      const el = overRef.current ?? pointAt(p.clientX, p.clientY)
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
    window.addEventListener('wheel', scrolled, { capture: true, passive: true })
    for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) window.addEventListener(t, hold, o)
    window.addEventListener('keydown', key, o)
    return () => {
      window.removeEventListener('pointermove', move, o)
      window.removeEventListener('wheel', scrolled, o)
      for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) window.removeEventListener(t, hold, o)
      window.removeEventListener('keydown', key, o)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [picking, listening, pick])
  // Pointing at the page in the frame: it holds still, and what you do is Kite's.
  const pointing = picking || listening
  const pointingRef = useRef(pointing)
  pointingRef.current = pointing
  useEffect(() => frame.current?.point(pointing), [pointing])
  const startPicking = useCallback(
    (k: string) => {
      if (!session) return setError('Kite isn’t running')
      setKind(k)
      d({ type: 'popup', id: null })
      d({ type: 'close' })
      setPicking(true)
    },
    [d, session],
  )

  const viewRef = useRef<{ view: { width: number } | null; viewAt: (w: number, selector?: string, quick?: boolean) => Promise<void>; unview: (quick?: boolean) => void }>({ view: null, viewAt: async () => {}, unview: () => {} })
  // ── Keys ───────────────────────────────────────────────────────────────────
  const down = useRef(0)
  const talk = useCallback(
    (held: boolean) => {
      setPicking(false)
      setError(null)
      // The page is what you're talking about.
      d({ type: 'popup', id: null })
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
      if (e.altKey && e.code === 'KeyR' && !e.metaKey && !e.ctrlKey && !typing(e)) {
        e.preventDefault()
        return picking ? setPicking(false) : startPicking(kind)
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
      const v = viewRef.current
      if (v.view && !typing(e) && !e.altKey && !e.metaKey && !e.ctrlKey) {
        // Esc closes a card or the panel first, then this.
        if (e.key === 'Escape' && !s.popupId && !s.open) {
          e.preventDefault()
          e.stopPropagation()
          return v.unview(true)
        }
        const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
        const next = by > 0 ? WIDTHS.find((w) => w > v.view!.width) : WIDTHS.findLast((w) => w < v.view!.width)
        if (by && s.popupId !== job?.id) {
          e.preventDefault()
          return next ? void v.viewAt(next, undefined, true) : undefined
        }
      }
      // Arrows are the page's until you're on a design's own page.
      if (!job || s.popupId !== job.id || typing(e) || e.altKey || e.metaKey || e.ctrlKey || job.kept?.status === 'done') return
      if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && choices.length > 1) {
        e.preventDefault()
        const at = Math.max(0, choices.indexOf(shown[job.id] ?? null))
        byKey.current = true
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
  }, [picking, kind, s.popupId, s.open, job, choices, shown, startPicking, session, listening, voice, talk])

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
  const design = async (el: HTMLElement | null, kind: string, brief: string, more: Record<string, unknown> = {}) => {
    if (!el || !alive(el)) return void setError('That element left the page')
    const about: Draft = describe(el)
    // Pointed at on a phone, it's designed for the phone first.
    const seenAt = framed(el) ? frame.current?.width : undefined
    const r = await act('/design', { ...(kind.startsWith(PLUGIN) ? { kind: 'plugin', plugin: kind.slice(PLUGIN.length) } : { kind }), brief, ...about, seenAt, ...more })
    if (!r.id) return
    setOpenId(r.id)
    return r.id
  }
  const riff = async (j: Job, take: string, ask: string, more: Record<string, unknown> = {}) => {
    const r = await act('/riff', { job: j.id, take, ask, ...more })
    if (r.id) waitFor.current = r.id
  }
  // ── The page at another width ──────────────────────────────────────────────
  const stage = (width?: number) =>
    (opening.current ??= openFrame({
      width,
      onDrag: (width, letGo) => {
        // The page follows your finger by itself; the notch only needs to keep up.
        const t = performance.now()
        if (!letGo && t - counted.current < 80) return
        counted.current = t
        setView((v) => ({ n: 0, text: '', ...v, width }))
      },
    }).then(
      (f) => {
        f.point(pointingRef.current)
        return (frame.current = f)
      },
      (e) => {
        opening.current = null
        throw e
      },
    ))
  const unview = useCallback((quick?: boolean) => {
    void opening.current?.then((f) => f.close(quick === true), () => {})
    opening.current = frame.current = null
    setView(null)
    // What you'd pointed at there went with it.
    setOver((el) => (el && framed(el) ? null : el))
    setDraft((dr) => (dr && framed(dr.el) ? null : dr))
  }, [])
  const viewAt = async (width: number, selector?: string, quick = false) => {
    if (!width) return unview()
    setView((v) => ({ n: 0, text: '', ...v, width }))
    try {
      const f = await stage(width)
      const { open, popupId } = get()
      if (open || !popupId) f.beside(open ? PANEL_W.compact : 0)
      await f.size(width, quick)
      if (!f.open) return
      // Up and down only: seeing it run off the side is the point.
      const r = selector && f.doc.querySelector(selector)?.getBoundingClientRect()
      const win = f.doc.defaultView
      if (r && win) win.scrollTo({ left: 0, top: win.scrollY + r.top - Math.max(EDGE_TOP, (win.innerHeight - r.height) / 2), behavior: 'instant' })
    } catch (e) {
      setView(null)
      setError((e as Error).message)
    }
  }
  useEffect(() => () => unview(true), [unview])
  viewRef.current = { view, viewAt, unview }
  // The same takes stand on it, and what breaks is outlined as you go.
  useEffect(() => {
    if (!viewing) return
    const sync = () => {
      const f = frame.current
      if (!f?.doc?.body) return jobs.forEach((j) => spot(j.id, null))
      for (const j of jobs) {
        const take = j.kept?.status === 'done' ? undefined : j.takes.find((t) => t.id === shown[j.id] && t.status === 'ready')
        const on = f.doc.querySelector(`[data-kite-job="${j.id}"]`)
        const el = take && (j.id === openId || !jobs.some((o) => o.id === openId && o.selector === j.selector && shown[o.id])) ? inFront(j) : null
        if (el || on) show(f.doc, j.id, el, el ? (take as Drawn) : null)
      }
      // Its balloons stand on it too.
      for (const j of jobs) {
        // Not on it (a kept design can change what's around it): its card floats, like on the page itself.
        mark(j.id, inFront(j))
      }
      const now = live(f)
      setView((v) => (v && (v.width !== f.width || v.n !== now.n || v.text !== now.text) ? { width: f.width, ...now } : v))
    }
    sync()
    const t = setInterval(sync, 250)
    return () => clearInterval(t)
  }, [viewing, jobs, shown, openId, inFront])
  useEffect(() => keepSpot(s.popupId), [s.popupId])
  // It steps aside for the panel, and back once your card is closed too: never in under a card.
  useEffect(() => {
    if (s.open || !s.popupId) frame.current?.beside(s.open ? PANEL_W.compact : 0)
  }, [s.open, s.popupId, view?.width])
  // A width problem's card, opened while you look: go to where it's worst.
  useEffect(() => {
    const j = jobs.find((x) => x.id === s.popupId)
    if (viewing && j?.found?.width && !j.kept) void viewAt(j.found.width, j.selector)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.popupId])

  // ── Checks ─────────────────────────────────────────────────────────────────
  const busyFrame = useRef(false)
  const check = async (id: CheckId) => {
    if (!session) return setError('Kite isn’t running')
    if (checking) return
    if (busyFrame.current) return setError('Still measuring. Try again in a moment')
    busyFrame.current = true
    setVerdict(null)
    setChecking({ id, at: Date.now(), step: 0 })
    try {
      let items: Found[]
      if (id === 'speed') items = checkSpeed()
      else {
        // In front of you: you see your page go from phone to desktop.
        d({ type: 'popup', id: null })
        d({ type: 'close' })
        setView({ width: WIDTHS[0], n: 0, text: '' })
        const f = await stage()
        items = await checkWidths((step) => setChecking((c) => c && { ...c, step }), f)
        // Left at the worst of it, or on a phone when all is well.
        if (f.open) await viewAt(items[0]?.width ?? 390, items[0]?.selector)
      }
      const r = await act('/found', { check: id, page: window.location.pathname, items })
      if (r.error) return
      const line = items.length ? `${items.length} ${items.length === 1 ? 'thing' : 'things'} to fix` : id === 'speed' ? 'Nothing here is slow' : `Holds from ${WIDTHS[0]} to ${WIDTHS.at(-1)}px`
      if (byVoice.current && aloud) speak(`${line}.`)
      if (items.length) d({ type: 'open', section: 'findings' })
      else setVerdict(line)
    } catch (e) {
      setView(null)
      setError((e as Error).message)
    } finally {
      busyFrame.current = false
      setChecking(null)
    }
  }
  // A fix is measured again once it's in: "fixed" should be more than the builder's word.
  const again = useRef(new Map<string, string>())
  useEffect(() => {
    for (const j of jobs) {
      const st = j.kept?.status ?? ''
      const was = again.current.get(j.id)
      again.current.set(j.id, st)
      if (j.kind !== 'responsive' || st !== 'done' || was !== 'writing') continue
      void (async () => {
        // The dev server needs a moment to serve the new code.
        await new Promise((r) => setTimeout(r, 1500))
        const still = await stillBreaks(j.found!.rule, j.selector, j.label).catch(() => null)
        if (still === null) return
        void act('/checked', { job: j.id, ok: !still, text: still ? `Measured again, and it’s still there. ${still.detail}` : 'Measured again at every width: it’s gone.' })
      })()
    }
  }, [jobs, act])
  // Every take of the design you're on is tried at every width, once they're all in.
  const trying = job && !drawing(job).length && job.kept?.status !== 'writing' ? readyIn(job).filter((t) => !fits[t.id]) : []
  const tryKey = trying.map((t) => t.id).join(' ')
  useEffect(() => {
    if (!job || !tryKey || checking || busyFrame.current) return
    busyFrame.current = true
    const none = Object.fromEntries(tryKey.split(' ').map((id) => [id, { ok: true, text: '' }]))
    fitTakes(job.id, job.selector, trying as Drawn[])
      .then((r) => setFits((f) => ({ ...f, ...none, ...r })))
      // It can't be framed: say nothing rather than guess.
      .catch(() => setFits((f) => ({ ...f, ...none })))
      .finally(() => (busyFrame.current = false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tryKey, checking])

  hear.current = (h) => {
    byVoice.current = true
    const ready = job?.takes.filter((t) => t.status === 'ready') ?? []
    const now = job ? (shown[job.id] ?? null) : null
    const c = command(h.text, ready.map((t) => t.name))
    // Something a check found is fixed, not kept.
    if (job?.found && !job.kept && /^(please )?(fix|keep) (it|this|that)[.!]?$/i.test(h.text.trim())) return void act('/keep', { job: job.id })
    if (c) {
      if (c.do === 'forget') return
      if (!job) return setError('Nothing is open to do that with')
      if (c.do === 'next') return step(1)
      if (c.do === 'previous') return step(-1)
      if (c.do === 'original') return setShown((s) => ({ ...s, [job.id]: null }))
      if (c.do === 'show') return !ready[c.take] ? setError(ready.length ? `There ${ready.length === 1 ? 'is 1 take' : `are ${ready.length} takes`} so far` : 'No takes yet') : setShown((s) => ({ ...s, [job.id]: ready[c.take].id }))
      if (c.do === 'close') return setOpenId(null)
      if (c.do === 'keep') return now ? void act('/keep', { job: job.id, take: now }) : setError('Show the take you want first')
      return void act(c.do === 'undo' ? '/undo' : '/stop', { job: job.id })
    }
    const at = viewOf(h.text)
    if (at !== null) return void viewAt(at)
    const asked = checkOf(h.text)
    if (asked) return void check(asked)
    const own = job && (inFront(job) ?? elOf(job))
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
    if (stay) return void riff(job, now, h.text, { refs, spoken: true, seenAt: view?.width })
    if (!target) return setError('Point at something while you talk')
    const inTake = jobAt(target)
    const plugin = pluginOf(h.text, session?.plugins ?? [])
    const kind = plugin ? PLUGIN + plugin : kindOf(h.text)
    const its = jobs.find((j) => j.id === inTake)
    void design(its ? (inFront(its) ?? elOf(its)) : target, kind, h.text, { refs, spoken: true })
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


  // ── Into Balloon's state ───────────────────────────────────────────────────
  // A design is a finding, drawing is a run, a riff is a message on the thread.
  const pointedAt = listening ? marks(voice.heard) : []
  const pointedKey = useRef<HTMLElement[]>([])
  if (pointedAt.length !== pointedKey.current.length || pointedAt.some((el, i) => el !== pointedKey.current[i])) pointedKey.current = pointedAt
  const pointed = pointedKey.current
  const busyJob = job && drawing(job).length ? job : jobs.find((j) => drawing(j).length)
  useEffect(() => {
    pointed.forEach((el, i) => mark(`p${i}`, el))
    return () => pointed.forEach((_, i) => mark(`p${i}`, null))
  }, [pointed])
  useEffect(() => {
    mark(DRAFT, draft?.el ?? null)
  }, [draft])
  useEffect(() => {
    const was = new Map(get().findings.map((f) => [f.id, f.status]))
    const all = session?.jobs ?? []
    const list = all.map((j) => asFinding(j, shown[j.id])).map((f) => (was.get(f.id) === 'dismissed' ? { ...f, status: 'dismissed' as const } : f))
    const base = { severity: 'suggestion', rule: '', source: 'kite', createdAt: 0, status: 'open', thread: [] } as const
    // While you talk, the pins are what you've pointed at, in the order you said them.
    const findings: Finding[] = listening
      ? [...list.filter((f) => f.status === 'dismissed'), ...pointed.map((el, i) => ({ ...base, thread: [], id: `p${i}`, n: i + 1, sourceName: 'Explore', message: nameOf(el), selector: markOf(`p${i}`), label: '' }))]
      : draft
        ? [...list, { ...base, thread: [], id: DRAFT, n: Math.max(0, ...all.map((j) => j.n)) + 1, sourceName: kindBy(draft.kind, session?.plugins).name, message: kindBy(draft.kind).ask, detail: kindBy(draft.kind).hint, selector: markOf(DRAFT), label: nameOf(draft.el) }]
        : list
    const patch: Partial<State> = {
      findings,
      agent: !!session,
      skills: [...SKILLS, ...(session?.plugins ?? []).map((p): Skill => ({ ...p, id: PLUGIN + p.id, path: p.folder, folder: 'Plugins', mode: 'comment' }))],
      lastSkillId: kind,
      typingId: jobs.find((j) => drawing(j).some((t) => t.from))?.id ?? null,
      run: checking
        ? {
            id: `check-${checking.at}`,
            label: checkBy(checking.id)!.name,
            verb: 'Measuring',
            startedAt: checking.at,
            added: 0,
            ...(checking.id === 'speed' ? { skillIds: ['speed'], statuses: ['running' as const] } : { skillIds: WIDTHS.map((w) => `${w}px`), statuses: WIDTHS.map((_, i) => (i < checking.step ? 'done' : i === checking.step ? 'running' : 'queued') as 'done' | 'running' | 'queued') }),
          }
        : busyJob
        ? {
            id: busyJob.id,
            label: nameOfJob(busyJob),
            startedAt: busyJob.at,
            added: 0,
            // A riff is its own run: the takes before it are done.
            ...(() => {
              const riffing = busyJob.takes.filter((t) => t.from && (t.status === 'working' || t.status === 'waiting'))
              const of = riffing.length ? riffing : busyJob.takes.filter((t) => !t.from)
              return { skillIds: of.map((t) => t.name), statuses: of.map((t) => ({ waiting: 'queued', working: 'running', ready: 'done', failed: 'failed' } as const)[t.status]) }
            })(),
          }
        : null,
    }
    d({ type: 'sync', patch })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, shown, draft, listening, pointed, kind, jobs, busyJob, checking, d])
  // The draft goes with its card.
  const opened = useRef(false)
  useEffect(() => {
    if (!draft) {
      opened.current = false
      if (s.popupId === DRAFT) d({ type: 'popup', id: null })
      return
    }
    if (s.popupId === DRAFT) opened.current = true
    else if (opened.current) setDraft(null)
  }, [draft, s.popupId, d])
  const undoing = useRef<string | null>(null)
  useEffect(() => {
    const was = undoing.current
    undoing.current = s.undo?.id ?? null
    if (was && was !== undoing.current && get().findings.some((f) => f.id === was && f.status === 'dismissed')) void act('/remove', { job: was })
  }, [s.undo, act, get])

  const jobOf = (id: string) => session?.jobs.find((j) => j.id === id)
  const start = async (el: HTMLElement | null, k: string, brief: string) => {
    byVoice.current = false
    const id = await design(el, k === 'explore' ? kindOf(brief) : k, brief)
    if (id) d({ type: 'popup', id })
    return id
  }
  const run = (id: string) => {
    if (!checkBy(id)) return startPicking(id)
    byVoice.current = false
    void check(id as CheckId)
  }
  // Balloon's own buttons, answered by Kite.
  const mine: Partial<Api> = {
    d: (a) => (a.type === 'dismiss' && a.id === DRAFT ? d({ type: 'popup', id: null }) : d(a)),
    // A row pressed while another width is in front: that page goes to it, not the one behind.
    scrollToFinding: (id) => {
      const j = jobs.find((x) => x.id === id)
      if (!viewing) return api.scrollToFinding(id)
      const el = j && inFront(j)
      const on = el && (el.ownerDocument.querySelector<HTMLElement>(`[data-kite-job="${id}"]`) ?? el)
      const win = on?.ownerDocument.defaultView
      if (on && win) {
        const r = on.getBoundingClientRect()
        if (r.top < 0 || r.top > win.innerHeight * 0.55) win.scrollTo({ top: win.scrollY + r.top - win.innerHeight * 0.22, behavior: 'instant' })
      }
      d({ type: 'popup', id })
    },
    askRun: (id) => run(id),
    runSkill: (id) => run(id),
    stopRun: () => void (busyJob && act('/stop', { job: busyJob.id })),
    fix: (id) => {
      if (id === DRAFT) return void (draft && start(draft.el, draft.kind, ''))
      const j = jobOf(id)
      if (!j) return
      byVoice.current = false
      if (j.kept?.status === 'done') return void act('/undo', { job: id })
      if (j.found) return void act('/keep', { job: id })
      if (!readyIn(j).length) return void j.takes.forEach((t) => t.status === 'failed' && act('/retry', { job: id, take: t.id }))
      const take = shown[id]
      if (take) void act('/keep', { job: id, take })
    },
    reply: (id, text) => {
      if (id === DRAFT) return void (draft && start(draft.el, draft.kind, text))
      const j = jobOf(id)
      if (!j) return
      byVoice.current = false
      if (j.found) return void act('/keep', { job: id, ask: text })
      const from = readyIn(j).find((t) => t.id === shown[id]) ?? readyIn(j)[0]
      if (from) return void riff(j, from.id, text, { seenAt: view?.width })
      // Nothing drawn yet, so nothing to lose: it starts over with the new words.
      const el = inFront(j) ?? elOf(j)
      void start(el, j.plugin ? PLUGIN + j.plugin.id : j.kind, text).then((ok) => {
        if (ok) void act('/remove', { job: id })
      })
    },
  }

  return {
    api: { ...api, ...mine } as Api,
    session, tried, jobs, job, jobOf, picking, over, listening, voice, pointed, shown, error, aloud, checking, verdict, fits, view, viewAt, unview,
    /** The take gets a riff that makes it hold. */
    mend: (j: Job, take: string) => {
      byVoice.current = false
      void riff(j, take, `Make it hold from ${WIDTHS[0]} to ${WIDTHS.at(-1)}px wide. ${fits[take]?.text}. Nothing cut off or overlapping, no sideways scrolling, and keep how it looks on a wide screen.`)
    },
    now: job ? (shown[job.id] ?? null) : null,
    setAloud, setPicking, setError, talk, act,
    choose: (id: string, take: string | null) => setShown((s) => ({ ...s, [id]: take })),
  }
}
type Engine = ReturnType<typeof useEngine>
const KiteCtx = createContext<Engine | null>(null)
const useKite = () => useContext(KiteCtx)!

/** A design, the way Balloon keeps a finding. */
function asFinding(j: Job, now?: string | null): Finding {
  if (j.found) {
    const k = j.kept
    return {
      id: j.id, n: j.n, severity: j.found.severity, source: j.kind, sourceName: nameOfJob(j), rule: j.found.rule, message: j.found.message, detail: j.found.detail,
      selector: markOf(j.id), label: j.label, route: j.page, createdAt: j.at, thread: [],
      status: k?.status === 'done' ? 'fixed' : k?.status === 'writing' ? 'fixing' : 'open',
      fixNote: k?.status === 'done' ? [k.checked?.text, k.summary, k.files.join(', ')].filter(Boolean).join(' ') : undefined,
      fixError: k?.status === 'failed' ? k.summary : undefined,
    }
  }
  const take = j.takes.find((t) => t.id === now && t.status === 'ready')
  const ready = readyIn(j)
  const busy = drawing(j)
  const failed = j.takes.find((t) => t.status === 'failed')
  const kept = j.kept
  const done = kept?.status === 'done'
  // Not looked at yet: it's listed by its first take.
  const shownTake = done ? j.takes.find((t) => t.id === kept.takeId) : now === undefined ? ready[0] : take
  const thread: ThreadMsg[] = j.brief ? [{ from: 'you', text: j.brief, at: j.at }] : []
  for (const t of j.takes)
    if (t.from) {
      thread.push({ from: 'you', text: t.ask ?? '', at: j.at })
      if (t.status === 'ready') thread.push({ from: 'agent', text: t.why ?? t.title ?? '', at: j.at })
      if (t.status === 'failed') thread.push({ from: 'agent', text: t.error === 'Stopped' ? 'Stopped.' : `That didn’t work out. ${t.error}`, at: j.at })
    }
  return {
    id: j.id,
    n: j.n,
    severity: 'suggestion',
    source: j.kind,
    sourceName: nameOfJob(j),
    rule: j.id,
    message: shownTake?.title ?? (ready.length ? 'The original' : busy.length ? `Drawing ${busy.length === 1 ? 'a take' : `${busy.length} takes`}` : 'Nothing drawn'),
    detail: shownTake ? (shownTake.from ? shownTake.name : j.plugin ? shownTake.why : `${shownTake.name} · ${shownTake.why}`) : ready.length ? `${ready.length} ${ready.length === 1 ? 'take' : 'takes'} to look at` : busy.length ? undefined : failed?.error,
    selector: markOf(j.id),
    label: j.label,
    route: j.page,
    createdAt: j.at,
    status: done ? 'fixed' : kept?.status === 'writing' || !ready.length && busy.length ? 'fixing' : 'open',
    thread,
    fixNote: done ? [kept.summary, kept.files.join(', ')].filter(Boolean).join(' ') : undefined,
    fixError: kept?.status === 'failed' ? kept.summary : undefined,
  }
}

/** What's been pointed at so far, each once. */
function marks(h: Heard): HTMLElement[] {
  return [...new Set([...h.pinned, ...h.pointed.flatMap((p) => (p.el ? [p.el] : []))])]
}

/** Balloon's outline, on what's under the pointer while you pick or talk. */
function Outline({ of }: { of: HTMLElement }) {
  const { s } = useOv()
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let raf = 0
    const tick = () => {
      const r = boxOf(of)
      if (ref.current) Object.assign(ref.current.style, { opacity: r.width ? '1' : '0', transform: `translate(${r.left - 2}px, ${r.top - 2}px)`, width: `${r.width + 4}px`, height: `${r.height + 4}px` })
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [of])
  const c = s.settings.skillColors.Explore
  return <div ref={ref} data-kite-outline aria-hidden style={{ position: 'fixed', left: 0, top: 0, zIndex: Z - 1, pointerEvents: 'none', ...outlined(c ? SKILL_HUE[c] : C.yellow) }} />
}

// ── What it says ────────────────────────────────────────────────────────────

/** The end of what you're saying is the part that's news. */
const ending = (t: string, max = 38) => (t.length <= max ? t : `…${t.slice(-max).replace(/^\S*\s/, '')}`)
const short = (t: string, max = 32) => (t.length <= max ? t : `${t.slice(0, max).trimEnd()}…`)

function useSays(): Says {
  const k = useKite()
  const { d } = useOv()
  const off = k.tried && !k.session
  const setup = () => d({ type: 'open', section: 'settings', sub: { kind: 'setup' } })
  return {
    ...useNotch(k),
    on: !!k.session,
    alerts: [
      ...(off ? [{ id: 'off', color: C.orange, title: 'Kite isn’t running', detail: 'Start it to design on this page.', action: { label: 'Start Kite', primary: true, onClick: setup } }] : []),
      ...(k.error ? [{ id: 'error', color: C.orange, title: k.error, detail: '', dismiss: () => k.setError(null) }] : []),
    ],
    empty: off
      ? { scene: 'noagent', title: 'Kite isn’t running', sub: 'Start it to design on this page.', button: <EmptyBtn onClick={setup}>Start Kite</EmptyBtn> }
      : SPEAKS
        ? { scene: 'first', title: 'Nothing designed yet', sub: 'Hold ⌥K, point, and say what to change.', button: <EmptyBtn onClick={() => k.talk(false)} icon={<Mic size={13} trigger="none" />}>Talk</EmptyBtn> }
        : { scene: 'first', title: 'Nothing designed yet', sub: 'Run a skill and point at something.', button: <EmptyBtn onClick={() => d({ type: 'section', section: 'skills' })}>Choose a skill</EmptyBtn> },
    card: (f) => {
      if (f.id === DRAFT) return { label: 'Design', placeholder: 'Describe it…' }
      const j = k.jobOf(f.id)
      if (!j) return { label: 'Keep', disabled: true }
      if (j.kept?.status === 'done') return { label: j.kept.before ? 'Undo' : 'Kept', disabled: !j.kept.before }
      if (j.kept?.status === 'writing') return { label: j.found ? 'Fixing…' : 'Writing…', disabled: true }
      if (j.found) return { label: f.fixError ? 'Try again' : 'Fix', placeholder: 'Or say how to fix it…' }
      if (readyIn(j).length) return { label: f.fixError ? 'Try again' : 'Keep', disabled: !k.shown[f.id], placeholder: 'Say what to change…' }
      return drawing(j).length ? { label: 'Drawing…', disabled: true, placeholder: 'Not it? Say it again…' } : { label: 'Try again', placeholder: 'Or say it another way…' }
    },
  }
}

function useNotch(k: Engine): Pick<Says, 'message' | 'act'> {
  const { job } = k
  const { s } = useOv()
  useElapsed(job?.kept?.status === 'writing')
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
  if (k.checking && s.run) return { message: null }
  if (k.view) return { message: { id: 'view', dot: k.view.n ? C.red : k.view.text ? C.green : N.text, text: [`${k.view.width}px`, k.view.text].filter(Boolean).join(' · '), action: button('Done') }, act: () => k.unview() }
  if (k.verdict) return { message: { id: 'verdict', dot: C.green, text: k.verdict } }
  if (s.undo) return { message: { ...messageFor({ ...s, run: null })!, text: 'Design dismissed' } }
  if (job?.kept?.status === 'writing') return { message: { id: 'writing', dot: N.text, breathe: true, text: `Writing it into your code · ${since(job.kept.startedAt)}` } }
  if (job?.kept?.status === 'done') return { message: { id: 'kept', dot: C.green, text: 'It’s in your code', ...(job.kept.before ? { action: button('Undo') } : {}) }, act: () => void k.act('/undo', { job: job.id }) }
  const take = job?.takes.find((t) => t.id === k.now)
  if (s.run && (!take || drawing(job!).length)) return { message: null }
  if (job && take) return { message: { id: 'take', dot: N.text, text: `${take.name} · ${short(take.title ?? '', 26)}`, action: button('Keep', 'primary') }, act: () => void k.act('/keep', { job: job.id, take: take.id }) }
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

// ── What a design adds to Balloon's card, list and settings ─────────────────

/** Which take stands on the page, and how the rest are coming along. */
function Card({ f }: { f: Finding }) {
  const k = useKite()
  const j = k.jobOf(f.id)
  const busy = j ? drawing(j) : []
  useElapsed(busy.length > 0)
  if (j?.found?.width && !j.kept && !k.view)
    return (
      <div style={{ marginTop: SP.part }}>
        <button style={{ ...T.meta, ...LINK }} onClick={() => void k.viewAt(j.found!.width!, j.selector)}>
          See it at {j.found.width}px
        </button>
      </div>
    )
  if (!j || j.found || j.kept?.status === 'done') return null
  const ready = readyIn(j)
  const fit = k.fits[k.shown[j.id] ?? '']
  const failed = ready.length ? j.takes.filter((t) => t.status === 'failed' && !t.from) : []
  return (
    // Takes and what they measure turn up while you read: the card grows to fit instead of jumping.
    <Settle on={`${ready.length}|${busy.length}|${failed.length}|${fit?.text ?? ''}`}>
      {ready.length > 0 && (
        <div style={{ display: 'flex', marginTop: SP.part, overflowX: 'auto' }}>
          <Seg label="Take" value={k.shown[j.id] ?? ''} onChange={(v) => k.choose(j.id, v || null)} options={[['', 'Original'], ...ready.map((t, i): [string, string] => [t.id, String(i + 1)])]} />
        </div>
      )}
      {fit?.text && (
        <div style={{ ...T.meta, ...TAB, color: fit.ok ? C.text3 : C.text2, marginTop: SP.part }}>
          {fit.ok ? fit.text : <Status color={C.orange} ink={C.text2}>{fit.text}</Status>}
          {!fit.ok && !busy.length && (
            <>
              {' '}·{' '}
              <button style={{ ...T.meta, ...LINK }} onClick={() => k.mend(j, k.shown[j.id]!)}>
                Make it fit
              </button>
            </>
          )}
        </div>
      )}
      {(busy.length > 0 || failed.length > 0) && (
        <div style={{ marginTop: SP.part }}>
          {busy.map((t) => (
            <div key={t.id} style={{ ...T.meta, ...TAB, color: C.text3, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              <span style={{ color: C.text2 }}>{t.name}</span> · {t.status === 'waiting' ? 'Next in line' : `${t.activity} · ${since(t.startedAt)}`}
            </div>
          ))}
          {failed.map((t) => (
            <div key={t.id} title={t.error} style={{ ...T.meta, color: C.text3 }}>
              {t.name} {t.error === 'Stopped' ? 'was stopped' : 'didn’t work out'} ·{' '}
              <button style={{ ...T.meta, ...LINK }} onClick={() => k.act('/retry', { job: j.id, take: t.id })}>
                Try again
              </button>
            </div>
          ))}
        </div>
      )}
    </Settle>
  )
}

function Footer() {
  const { s } = useOv()
  const k = useKite()
  return (
    <>
      {s.undo ? <UndoNote /> : <span style={{ ...T.meta, color: C.text3 }}>{SPEAKS ? 'Hold ⌥K anywhere' : 'This browser can’t listen'}</span>}
      {SPEAKS && (
        <Btn kind="primary" disabled={!k.session} title="Hold ⌥K while you talk, or tap it" onClick={() => k.talk(false)}>
          <Mic size={13} trigger="none" /> Talk
        </Btn>
      )}
    </>
  )
}

/** Responsive's page: look at yours at any width. */
function Widths() {
  const k = useKite()
  return (
    <Row style={{ flexWrap: 'wrap', rowGap: SP.item }}>
      <div>
        See this page at
        <Sub>Then drag its edge to any width</Sub>
      </div>
      <Seg label="Width" value={String(k.view?.width ?? '')} onChange={(w) => void k.viewAt(Number(w))} options={WIDTHS.map((w): [string, string] => [String(w), String(w)])} />
    </Row>
  )
}
/** Speed's page: how this load went, in numbers. */
function Detail({ k }: { k: Skill }) {
  const [stats, setStats] = useState(speedStats)
  useEffect(() => {
    const t = setInterval(() => setStats(speedStats()), 1000)
    return () => clearInterval(t)
  }, [])
  if (k.id === 'responsive') return <Widths />
  if (k.id !== 'speed') return null
  return (
    <>
      <GroupLabel>This page, in development</GroupLabel>
      {stats.map((x, i) => (
        <Row key={x.name} first={i === 0}>
          <div>
            {x.name}
            <Sub>{x.goal}</Sub>
          </div>
          <span style={{ ...TAB, whiteSpace: 'nowrap', color: C.text2 }}>{x.over ? <Status color={C.orange}>{x.value}</Status> : x.value}</span>
        </Row>
      ))}
    </>
  )
}

function Settings() {
  const { d } = useOv()
  const k = useKite()
  return (
    <>
      <GroupLabel>Designers</GroupLabel>
      <Row first onClick={() => d({ type: 'sub', sub: { kind: 'setup' } })}>
        <span>{k.session ? <Status color={C.green}>{`Working in ${k.session.project}`}</Status> : 'Start Kite'}</span>
        <span style={{ color: C.icon, display: 'flex' }}>{I.chevRight(12)}</span>
      </Row>
      <GroupLabel>Voice</GroupLabel>
      <Row first>
        <div>
          Answer out loud
          <Sub>{!SPEAKS ? 'This browser can’t transcribe speech' : k.voice.local ? 'Your words are transcribed on this device' : 'Your browser’s speech service transcribes you'}</Sub>
        </div>
        <Switch label="Answer out loud" on={k.aloud} onChange={k.setAloud} />
      </Row>
    </>
  )
}

export function makeKite(base: string): Extension {
  return {
    id: 'kite',
    name: 'Kite',
    settings: { theme: 'dark', balloons: true, askRun: false, skillColors: { Explore: 'indigo', States: 'cyan', Screens: 'magenta' } },
    words: { one: 'Design', many: 'Designs', running: 'Drawing', failed: 'Couldn’t write it' },
    Provider: ({ children }) => {
      const k = useEngine(base)
      const at = k.picking || k.listening ? k.over : null
      return (
        <Ctx.Provider value={k.api}>
          <KiteCtx.Provider value={k}>
            {at && !k.pointed.includes(at) && <Outline of={at} />}
            {children}
          </KiteCtx.Provider>
        </Ctx.Provider>
      )
    },
    groups: (list) => {
      const of = (st: Finding['status']) => list.filter((f) => f.status === st).sort((a, b) => b.n - a.n)
      return [
        { label: 'Ready to look at', items: of('open').filter((f) => !checkBy(f.source)) },
        // The worst comes first, and has the lowest number.
        { label: 'To fix', items: of('open').filter((f) => checkBy(f.source)).reverse() },
        { label: 'In progress', items: of('fixing') },
        { label: 'In your code', items: of('fixed') },
      ]
    },
    Card,
    Footer,
    Detail,
    Settings,
    setup: { title: 'Start Kite', command: START },
    useSays,
    shortcuts: [
      { name: 'Anywhere', keys: [['Hold to talk, or tap to keep listening', '⌥K'], ['Point and type', '⌥R'], ['Hide or show Kite', '⌥H'], ['Stop listening or pointing', 'Esc']] },
      { name: 'Say', keys: [['Flip through takes', '“next”'], ['Go to one', '“show me the second”'], ['Write it into your code', '“keep it”'], ['Take it back out', '“undo that”'], ['Test every width', '“what breaks on a phone”'], ['Look at one', '“show me this on a tablet”']] },
      { name: 'Panel', keys: [['Skills', '1'], ['Designs', '2'], ['Settings', ','], ['Flip through an open design’s takes', '← →'], ['Undo a dismiss', '⌘Z'], ['Wider selection while pointing', '↑'], ['Close panel or card', 'Esc']] },
    ],
  }
}
