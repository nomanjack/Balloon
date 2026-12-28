import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { Mic } from 'kubai-icons-react/line'
import { DEMO } from '../overlay/demo'
import type { Extension, Says } from '../overlay/extension'
import type { Finding, Skill, ThreadMsg } from '../overlay/model'
import { messageFor } from '../overlay/Notch'
import { outlined } from '../overlay/Pins'
import { EmptyBtn, UndoNote } from '../overlay/sections'
import { Ctx, useOv, type Api, type State } from '../overlay/store'
import { C, LINK, N, SKILL_HUE, SP, T, TAB, Z } from '../overlay/tokens'
import { Btn, GroupLabel, I, Row, Seg, Status, Sub, Switch } from '../overlay/ui'
import { poster, useSession, type Draft, type Job, type Kind } from './link'
import { describe, find, jobAt, mark, markOf, nameOf, pickable, reference, show, wholePage, wider, type Drawn } from './page'
import { canListen, speak, useVoice, type Heard } from './voice'
import { command, kindOf } from './words'

const START = DEMO ? 'npm run kite' : 'npx -p balloon-help kite'
// The kinds of design are Balloon's skills.
const KINDS: { id: Kind; name: string; hint: string; ask: string }[] = [
  { id: 'explore', name: 'Explore', hint: 'Three directions: refine, rethink, leap ahead', ask: 'What should be better?' },
  { id: 'states', name: 'States', hint: 'Empty, loading, error and overflowing', ask: 'Anything to know about its states?' },
  { id: 'fit', name: 'Screens', hint: 'One design from phone to desktop', ask: 'What matters most on a phone?' },
  { id: 'tidy', name: 'Clean up', hint: 'Back onto your design system', ask: 'Anything to leave alone?' },
]
const kindBy = (id: string) => KINDS.find((k) => k.id === id)!
const SKILLS: Skill[] = KINDS.map((k) => ({ id: k.id, name: k.name, description: k.hint, folder: 'Kinds of design', path: '', mode: 'comment' }))
const DRAFT = 'draft'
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
  const [draft, setDraft] = useState<{ el: HTMLElement; kind: Kind } | null>(null)
  const [kind, setKind] = useState<Kind>(() => store.get('kind', 'explore'))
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
  useEffect(() => store.set('kind', kind), [kind])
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
        show(document, j.id, take ? el : null, take ? (take as Drawn) : null)
        placed.current.add(j.id)
      }
      for (const j of jobs) mark(j.id, elOf(j))
    }
    sync()
    // The app may redraw the element, or move to another page, at any time.
    const t = setInterval(sync, 400)
    return () => clearInterval(t)
  }, [jobs, shown, elOf, openId])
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
  const startPicking = useCallback(
    (k: Kind) => {
      if (!session) return setError('Kite isn’t running')
      setKind(k)
      d({ type: 'popup', id: null })
      d({ type: 'close' })
      setPicking(true)
    },
    [d, session],
  )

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
      // Arrows are the page's until you're on a design's own page.
      if (!job || s.popupId !== job.id || typing(e) || e.altKey || e.metaKey || e.ctrlKey || job.kept?.status === 'done') return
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
  }, [picking, kind, s.popupId, job, choices, shown, startPicking, session, listening, voice, talk])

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
    if (!el?.isConnected) return void setError('That element left the page')
    const about: Draft = describe(el)
    const r = await act('/design', { kind, brief, ...about, ...more })
    if (!r.id) return
    setOpenId(r.id)
    return r.id
  }
  const riff = async (j: Job, take: string, ask: string, more: Record<string, unknown> = {}) => {
    const r = await act('/riff', { job: j.id, take, ask, ...more })
    if (r.id) waitFor.current = r.id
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
      if (c.do === 'show') return !ready[c.take] ? setError(ready.length ? `There ${ready.length === 1 ? 'is 1 take' : `are ${ready.length} takes`} so far` : 'No takes yet') : setShown((s) => ({ ...s, [job.id]: ready[c.take].id }))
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
    if (stay) return void riff(job, now, h.text, { refs, spoken: true })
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
        ? [...list, { ...base, thread: [], id: DRAFT, n: Math.max(0, ...all.map((j) => j.n)) + 1, sourceName: kindBy(draft.kind).name, message: kindBy(draft.kind).ask, detail: kindBy(draft.kind).hint, selector: markOf(DRAFT), label: nameOf(draft.el) }]
        : list
    const patch: Partial<State> = {
      findings,
      agent: !!session,
      skills: SKILLS,
      lastSkillId: kind,
      typingId: jobs.find((j) => drawing(j).some((t) => t.from))?.id ?? null,
      run: busyJob
        ? {
            id: busyJob.id,
            label: kindBy(busyJob.kind).name,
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
  }, [session, shown, draft, listening, pointed, kind, jobs, busyJob, d])
  // The draft goes with its card.
  const opened = useRef(false)
  useEffect(() => {
    if (!draft) return void (opened.current = false)
    if (s.popupId === DRAFT) opened.current = true
    else if (opened.current) setDraft(null)
  }, [draft, s.popupId])
  const undoing = useRef<string | null>(null)
  useEffect(() => {
    const was = undoing.current
    undoing.current = s.undo?.id ?? null
    if (was && was !== undoing.current && get().findings.some((f) => f.id === was && f.status === 'dismissed')) void act('/remove', { job: was })
  }, [s.undo, act, get])

  const jobOf = (id: string) => session?.jobs.find((j) => j.id === id)
  const start = async (el: HTMLElement | null, k: Kind, brief: string) => {
    byVoice.current = false
    const id = await design(el, k === 'explore' ? kindOf(brief) : k, brief)
    if (id) d({ type: 'popup', id })
    return id
  }
  // Balloon's own buttons, answered by Kite.
  const mine: Partial<Api> = {
    d: (a) => (a.type === 'dismiss' && a.id === DRAFT ? d({ type: 'popup', id: null }) : d(a)),
    askRun: (id) => startPicking(id as Kind),
    runSkill: (id) => startPicking(id as Kind),
    stopRun: () => void (busyJob && act('/stop', { job: busyJob.id })),
    fix: (id) => {
      if (id === DRAFT) return void (draft && start(draft.el, draft.kind, ''))
      const j = jobOf(id)
      if (!j) return
      byVoice.current = false
      if (j.kept?.status === 'done') return void act('/undo', { job: id })
      if (!readyIn(j).length) return void j.takes.forEach((t) => t.status === 'failed' && act('/retry', { job: id, take: t.id }))
      const take = shown[id]
      if (take) void act('/keep', { job: id, take })
    },
    reply: (id, text) => {
      if (id === DRAFT) return void (draft && start(draft.el, draft.kind, text))
      const j = jobOf(id)
      if (!j) return
      byVoice.current = false
      const from = readyIn(j).find((t) => t.id === shown[id]) ?? readyIn(j)[0]
      if (from) return void riff(j, from.id, text)
      // Nothing drawn yet, so nothing to lose: it starts over with the new words.
      const el = elOf(j)
      void start(el, j.kind, text).then((ok) => {
        if (ok) void act('/remove', { job: id })
      })
    },
  }

  return {
    api: { ...api, ...mine } as Api,
    session, tried, jobs, job, jobOf, picking, over, listening, voice, pointed, shown, error, aloud,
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
    sourceName: kindBy(j.kind).name,
    rule: j.id,
    message: shownTake?.title ?? (ready.length ? 'The original' : busy.length ? `Drawing ${busy.length === 1 ? 'a take' : `${busy.length} takes`}` : 'Nothing drawn'),
    detail: shownTake ? (shownTake.from ? shownTake.name : `${shownTake.name} · ${shownTake.why}`) : ready.length ? `${ready.length} ${ready.length === 1 ? 'take' : 'takes'} to look at` : busy.length ? undefined : failed?.error,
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
      const r = of.getBoundingClientRect()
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
      if (j.kept?.status === 'writing') return { label: 'Writing…', disabled: true }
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
  if (!j || j.kept?.status === 'done') return null
  const ready = readyIn(j)
  const failed = ready.length ? j.takes.filter((t) => t.status === 'failed' && !t.from) : []
  return (
    <>
      {ready.length > 0 && (
        <div style={{ display: 'flex', marginTop: SP.part, overflowX: 'auto' }}>
          <Seg label="Take" value={k.shown[j.id] ?? ''} onChange={(v) => k.choose(j.id, v || null)} options={[['', 'Original'], ...ready.map((t, i): [string, string] => [t.id, String(i + 1)])]} />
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
    </>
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
        { label: 'Ready to look at', items: of('open') },
        { label: 'In progress', items: of('fixing') },
        { label: 'In your code', items: of('fixed') },
      ]
    },
    Card,
    Footer,
    Settings,
    setup: { title: 'Start Kite', command: START },
    useSays,
    shortcuts: [
      { name: 'Anywhere', keys: [['Hold to talk, or tap to keep listening', '⌥K'], ['Point and type', '⌥R'], ['Hide or show Kite', '⌥H'], ['Stop listening or pointing', 'Esc']] },
      { name: 'Say', keys: [['Flip through takes', '“next”'], ['Go to one', '“show me the second”'], ['Write it into your code', '“keep it”'], ['Take it back out', '“undo that”']] },
      { name: 'Panel', keys: [['Skills', '1'], ['Designs', '2'], ['Settings', ','], ['Flip through an open design’s takes', '← →'], ['Undo a dismiss', '⌘Z'], ['Wider selection while pointing', '↑'], ['Close panel or card', 'Esc']] },
    ],
  }
}
