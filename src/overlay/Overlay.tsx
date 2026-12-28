'use client'
import './saved'
import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Ctx, groupFindings, hover, initialState, modeFor, reducer, rerunTarget, visibleFindings, type Action, type Api, type State } from './store'
import type { Finding, NewFinding } from './model'
import { isOverlayNode } from './dom'
import { ExtCtx, type Extension } from './extension'
import { EASE_OUT, FRAME, FRAME_THEME, GLOBAL_CSS, SKILL_HUE, SLOW, FIRST, themeCSS, canExpand, reduced } from './tokens'
import { input } from './ui'
import { CHECK, firstLook, met, setMet } from './check'
import { Notch } from './Notch'
import { Panel } from './Panel'
import { Pins } from './Pins'
import { DEMO } from './demo'
import { StateControl } from './StateControl'
import { ScenarioDriver } from './scenarios'
import { findingsForSkill } from '../../mock/findings'
import { agentReply, fixNoteFor, promptFor } from './FindingCard'
import { setPort, getSkills, getStatus, sendFindings, sendReply, sendRun, sendStop, type LinkItem } from './agentLink'
import { allAnimations, hiddenNow, origin, ovQuery, peek, setOvRoot, windowWidth } from './host'

const RUN_MS = 6000
const FIX_ERRORS = ['The file changed since the run', 'Couldn’t find this rule in app/page.tsx', 'Your agent stopped before finishing']

/** The page a run was for, compared by path: a run on /pricing doesn't pin on /. */
function samePage(url?: string) {
  try {
    return !url || new URL(url).pathname === window.location.pathname
  } catch {
    return false
  }
}

/** p.hero-sub style label for a live element. */
function shortLabel(el: Element) {
  const tag = el.tagName.toLowerCase()
  if (el.id) return `${tag}#${el.id}`
  const cls = [...el.classList][0]
  return cls ? `${tag}.${cls}` : tag
}

/**
 * Glides the page to `top`: ease-in-out (cubic), longer for longer trips
 * (380ms for a short hop up to 760ms across the page), so it reads as one
 * continuous move rather than the browser's jump-then-coast. Your own wheel,
 * touch or keys take over at once and the popup doesn't open.
 */
function glide(top: number, stale: () => boolean, done: () => void) {
  const from = window.scrollY
  const dist = top - from
  const ms = Math.min(760, 380 + Math.abs(dist) * 0.25) * SLOW
  const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
  let stop = false
  const cancel = () => (stop = true)
  const opts = { passive: true, capture: true } as const
  const off = () => {
    window.removeEventListener('wheel', cancel, opts)
    window.removeEventListener('touchstart', cancel, opts)
    window.removeEventListener('keydown', cancel, opts)
  }
  window.addEventListener('wheel', cancel, opts)
  window.addEventListener('touchstart', cancel, opts)
  window.addEventListener('keydown', cancel, opts)
  const t0 = performance.now()
  const step = (now: number) => {
    if (stop || stale()) return off()
    const t = Math.min(1, (now - t0) / ms)
    window.scrollTo({ top: from + dist * ease(t), behavior: 'instant' })
    if (t < 1) return void requestAnimationFrame(step)
    off()
    done()
  }
  requestAnimationFrame(step)
}

export function Overlay({ stateControl = true, port, extension: ext = null }: { extension?: Extension | null; stateControl?: boolean; /** Where your agent's Balloon server listens, when it isn't 4848. */ port?: number }) {
  setPort(port)
  // Kite is dark until you say otherwise.
  const [raw, dispatch] = useReducer(reducer, undefined, () => {
    const st = initialState()
    return ext ? { ...st, section: 'designs' as const, settings: { ...st.settings, theme: 'dark' as const } } : st
  })
  // Hover goes to its own store, so a row under the pointer redraws only the
  // pins. Anything that swaps the rows out clears it.
  const d = useCallback((a: Action) => {
    if (a.type === 'hover') return hover.set(a.id)
    if (a.type === 'close' || a.type === 'section' || a.type === 'sub' || a.type === 'size' || a.type === 'jump' || a.type === 'ask') hover.set(null)
    dispatch(a)
  }, [])
  // Re-render on resize: everything that fits itself to the window reads it then.
  const [winW, setWinW] = useState(0)
  useEffect(() => {
    const on = () => setWinW(document.documentElement.clientWidth)
    on()
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  // What the UI shows: Expanded needs the room, but the saved choice stays.
  const s = useMemo<State>(() => (raw.size === 'expanded' && winW > 0 && !canExpand() ? { ...raw, size: 'compact' } : raw), [raw, winW])
  const [mounted, setMounted] = useState(false)
  const sRef = useRef<State>(s)
  sRef.current = s
  const timers = useRef<number[]>([])
  const runTimers = useRef<number[]>([])
  const scrollReq = useRef(0)

  // One shadow root holds the whole overlay: the app's CSS can't reach in and
  // ours can't reach out. The host is display: contents, so it adds no box.
  const [shadow, setShadow] = useState<ShadowRoot | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const host = document.createElement('div')
    host.setAttribute('data-overlay', 'host')
    // Inline and important: no page rule, not even `* { … !important }`, can
    // restyle it, so nothing the page sets is inherited into the overlay.
    host.style.cssText = 'all: initial !important; display: contents !important; direction: ltr !important; unicode-bidi: normal !important' // `all` leaves these two out
    document.body.appendChild(host)
    const sr = host.attachShadow({ mode: 'open' })
    setOvRoot(sr)
    setShadow(sr)
    setMounted(true)
    return () => {
      setOvRoot(null)
      host.remove()
    }
  }, [])

  // ?slow=N: slow every CSS animation and transition in the overlay.
  useEffect(() => {
    if (SLOW === 1) return
    let raf = 0
    const tick = () => {
      // CSS animations and transitions only; JS timers scale through SLOW in tokens.
      for (const a of allAnimations())
        if ((a instanceof CSSAnimation || a instanceof CSSTransition) && a.playbackRate !== 1 / SLOW) a.playbackRate = 1 / SLOW
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  // ── Your agent, through the Overlay server ─────────────────────────────────
  // Real when the server answers; otherwise the prototype's mocked agent.
  const link = useRef({ on: false, agent: null as string | null })
  /** Server item states already acted on, so each change is handled once. */
  const seen = useRef(new Map<string, LinkItem['status']>())
  /** The skill run your agent is doing for this page, and the findings already shown. */
  const activeRun = useRef<{ runId: string } | null>(null)
  /** Run findings already on the page, so a reload brings each back once. */
  const shown = useRef(new Set<string>())
  const failFix = (id: string, reason: string) => {
    const st = sRef.current
    d({ type: 'finding', id, patch: { status: 'open', fixError: reason, queued: false } })
    if (!st.open && st.popupId !== id) d({ type: 'flash', flash: 'fixFailed' })
  }


  // Findings are "seen" while the Findings section is on screen.
  const visibleCount = visibleFindings(s).length
  useEffect(() => {
    if (s.open && s.section === 'findings' && !s.sub) d({ type: 'seen' })
  }, [s.open, s.section, s.sub, visibleCount])

  // Notch alerts time out: no agent after 3s, the others after 5s. Connecting
  // holds the no-agent one up until it has an answer.
  useEffect(() => {
    if (!s.flash || FRAME) return
    const t = setTimeout(() => d({ type: 'flash', flash: null }), s.flash === 'noagent' ? 3000 : 5000)
    return () => clearTimeout(t)
  }, [s.flash])

  // ── Runs ───────────────────────────────────────────────────────────────────
  // Run timers are separate so stopping a run never cancels a pending fix, scan or connect.
  const clearRunTimers = () => {
    runTimers.current.forEach(clearTimeout)
    runTimers.current = []
  }
  const later = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms))
  const runLater = (ms: number, fn: () => void) => runTimers.current.push(window.setTimeout(fn, ms))

  // With "Fixes: fail" in the State control, a fix comes back with a reason
  // (every other one, for Fix all) instead of landing.
  const settleFix = useCallback(!DEMO ? () => {} : (id: string, fails: boolean) => {
    const st = sRef.current
    if (!fails) {
      const f = st.findings.find((x) => x.id === id)
      return d({ type: 'finding', id, patch: { status: 'fixed', fixNote: f && fixNoteFor(f) } })
    }
    const f = st.findings.find((x) => x.id === id)
    d({ type: 'finding', id, patch: { status: 'open', fixError: FIX_ERRORS[(f?.n ?? 0) % FIX_ERRORS.length] } })
    // Nobody's looking at it: the notch says so.
    if (!st.open && st.popupId !== id) d({ type: 'flash', flash: 'fixFailed' })
  }, [])
  // Connected for real: Fix sends the finding to your agent and waits for it.
  const send = useCallback(async (list: Finding[]) => {
    if (!list.length) return
    for (const f of list) {
      seen.current.delete(f.id)
      d({ type: 'finding', id: f.id, patch: { status: 'fixing', queued: true } })
    }
    if (!(await sendFindings(list))) for (const f of list) failFix(f.id, 'Couldn’t reach your agent')
  }, [])
  // Your message on a finding. Connected: it goes to your agent, which answers
  // when it next checks Overlay. Otherwise the prototype's canned answer.
  // `again`: the same message, sent again after it failed; it's already in the thread.
  const reply = useCallback((id: string, text: string, again?: boolean) => {
    const f = sRef.current.findings.find((x) => x.id === id)
    if (!f) return
    if (!again) d({ type: 'reply', id, from: 'you', text })
    if (link.current.on) {
      d({ type: 'finding', id, patch: { replySent: true, replyFailed: false } })
      sendReply(f, text).then((ok) => {
        if (!ok) d({ type: 'finding', id, patch: { replySent: false, replyFailed: true } })
      })
      return
    }
    if (DEMO && sRef.current.agent) {
      // The agent is "typing" until its reply lands.
      d({ type: 'typing', id })
      later(1100, () => {
        d({ type: 'reply', id, from: 'agent', text: agentReply(f, text) })
        d({ type: 'typing', id: null })
      })
    }
  }, [])
  const fix = useCallback((id: string) => {
    if (link.current.on) {
      const f = sRef.current.findings.find((x) => x.id === id)
      if (f) send([f])
      return
    }
    if (!DEMO) return
    d({ type: 'finding', id, patch: { status: 'fixing' } })
    later(1400 + Math.random() * 500, () => settleFix(id, sRef.current.proto.fixes === 'fail'))
  }, [settleFix, send])

  const startRun = useCallback((label: string, skillIds: string[], retry = false) => {
    const st = sRef.current
    if (st.run || skillIds.length === 0) return
    // Every run is a skill your agent runs.
    if (!st.agent) {
      // In the panel, stay put and show Findings (its banner has Connect and
      // names the run). Collapsed, the notch explains itself for 3s.
      if (st.open) d({ type: 'section', section: 'findings' })
      else d({ type: 'flash', flash: 'noagent' })
      d({ type: 'pending', run: { label, skillIds } })
      return
    }
    clearRunTimers()
    if (link.current.on) {
      // Your agent runs it: the run waits on the server until the agent checks
      // Overlay, then findings arrive as it reports them.
      const skillId = skillIds[0]
      const runId = `r${Date.now().toString(36)}`
      d({ type: 'runStart', label, skillIds: [skillId] })
      d({ type: 'runStep', index: 0, status: 'queued' })
      activeRun.current = { runId }
      sendRun(runId, skillId, modeFor(st, skillId), windowWidth()).then((ok) => {
        if (ok || activeRun.current?.runId !== runId) return
        activeRun.current = null
        d({ type: 'runStep', index: 0, status: 'failed', reason: 'Your agent didn’t pick it up' })
        d({ type: 'runEnd' })
      })
      return
    }
    if (!DEMO) return
    d({ type: 'runStart', label, skillIds })
    const slot = RUN_MS / skillIds.length
    const failAt = st.proto.outcome === 'fail' && !retry ? (skillIds.length > 1 ? 1 : 0) : -1
    skillIds.forEach((id, i) => {
      const start = i * slot
      const mode = modeFor(st, id)
      if (i > 0) runLater(start, () => d({ type: 'runStep', index: i, status: 'running' }))
      if (i === failAt) {
        runLater(start + slot * 0.7, () => d({ type: 'runStep', index: i, status: 'failed', reason: 'Couldn’t read its SKILL.md' }))
        return
      }
      const k = sRef.current.skills.find((x) => x.id === id)
      // Flag only marks the spot: no suggested change.
      const items = findingsForSkill({ id, name: k?.name ?? id }).map((f) => (mode === 'flag' ? { ...f, before: undefined, after: undefined } : f))
      // Stream each finding in during the skill's slot.
      items.forEach((f, j) => runLater(start + slot * (0.35 + (0.6 * j) / Math.max(1, items.length)), () => {
        d({ type: 'addFindings', items: [f] })
        if (mode === 'fix') later(900, () => fix(f.id))
      }))
      runLater(start + slot * 0.98, () => d({ type: 'runStep', index: i, status: 'done' }))
    })
    runLater(RUN_MS + 150, () => d({ type: 'runEnd' }))
  }, [fix])

  const startRunRef = useRef(startRun)
  startRunRef.current = startRun

  const runSkill = useCallback(
    (id: string) => {
      const st = sRef.current
      const k = st.skills.find((x) => x.id === id)
      if (st.open) d({ type: 'section', section: 'findings' })
      startRun(k?.name ?? id, [id])
    },
    [startRun],
  )
  const askRun = useCallback(
    (skillId: string) => {
      const st = sRef.current
      if (st.run) return
      if (st.settings.askRun || modeFor(st, skillId) === 'fix') d({ type: 'ask', ask: { what: 'run', skillId } })
      else runSkill(skillId)
    },
    [runSkill],
  )
  const stopRun = useCallback(() => {
    if (activeRun.current) {
      sendStop(activeRun.current.runId)
      activeRun.current = null
    }
    clearRunTimers()
    d({ type: 'runEnd', stopped: 'you' })
  }, [])

  // Losing the agent mid-run stops the run.
  useEffect(() => {
    if (!s.agent && runTimers.current.length) clearRunTimers()
  }, [s.agent])

  const fixAll = useCallback(() => {
    if (link.current.on) return void send(visibleFindings(sRef.current).filter((f) => f.status === 'open'))
    if (!DEMO) return
    visibleFindings(sRef.current)
      .filter((f) => f.status === 'open')
      .forEach((f, i) => {
        later(i * 120, () => d({ type: 'finding', id: f.id, patch: { status: 'fixing' } }))
        later(1300 + i * 180, () => settleFix(f.id, sRef.current.proto.fixes === 'fail' && i % 2 === 1))
      })
  }, [settleFix, send])
  // Resolves false when the clipboard refuses, so buttons don't claim "Copied".
  const copyText = useCallback(async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      return false
    }
  }, [])
  const connect = useCallback(() => {
    if (sRef.current.agentConnecting) return
    d({ type: 'agentConnecting' })
    if (link.current.on || !FRAME) {
      // Ask the server. It's your agent that starts it, so nothing here can.
      getStatus().then((st) => {
        if (st?.agent) {
          link.current = { on: true, agent: st.agent }
          d({ type: 'agent', on: true })
          d({ type: 'flash', flash: null })
          const p = sRef.current.pending
          if (p) later(50, () => startRunRef.current(p.label, p.skillIds))
        } else if (!DEMO || link.current.on || st) {
          d({ type: 'connectFailed', reason: 'Your agent isn’t running Balloon. Add it to your agent’s MCP settings and start a session.' })
        } else connectMock()
      })
      return
    }
    connectMock()
  }, [])
  const connectMock = () => {
    later(900, () => {
      // "Connect: fails" in the State control: the agent isn't there.
      if (sRef.current.proto.connect === 'fails') return d({ type: 'connectFailed', reason: 'Claude Code isn’t running' })
      const p = sRef.current.pending
      d({ type: 'agent', on: true })
      d({ type: 'flash', flash: null })
      // Pick up the run that was blocked by the missing agent.
      if (p) later(50, () => startRunRef.current(p.label, p.skillIds))
    })
  }
  const retryFailed = useCallback(() => {
    const r = sRef.current.runResult
    if (r?.failed.length) startRunRef.current(r.failed.length === 1 ? (sRef.current.skills.find((k) => k.id === r.failed[0])?.name ?? r.label) : r.label, r.failed, true)
  }, [])
  const rescanSkills = useCallback(async () => {
    // Connected: read your skill folders again.
    let found: number | undefined
    if (link.current.on) {
      const sk = await getSkills()
      if (sk) d({ type: 'setSkills', skills: sk })
      found = sk?.length
    }
    const total = found ?? sRef.current.skills.length
    d({ type: 'scan', active: true, shown: 0 })
    for (let i = 1; i <= total; i++) later(i * 220, () => d({ type: 'scan', active: true, shown: i }))
    later(total * 220 + 600, () => d({ type: 'scan', active: false, shown: total }))
  }, [])
  const scrollToFinding = useCallback((id: string) => {
    const f = sRef.current.findings.find((x) => x.id === id)
    if (!f) return
    let el: Element | null = null
    try {
      el = document.querySelector(f.selector)
    } catch {}
    // Land the element in the upper third so the panel doesn't cover it.
    // Already comfortably in view: open straight away, no scroll and no wait.
    if (el) {
      const r = el.getBoundingClientRect()
      // Behind the panel isn't in view.
      const pr = ovQuery('[data-overlay="panel"]')?.getBoundingClientRect()
      const inView = r.top >= 40 && r.top <= (pr ? pr.top - 48 : window.innerHeight * 0.55)
      if (inView) {
        scrollReq.current++ // drop an earlier row still scrolling
        d({ type: 'popup', id })
        return
      }
      // The page glides there, then the popup opens against what you'll see.
      const top = Math.min(document.documentElement.scrollHeight - window.innerHeight, Math.max(0, window.scrollY + r.top - window.innerHeight * 0.22))
      const mine = ++scrollReq.current
      // In a frame, with Reduce Motion or in a hidden tab: straight there. The
      // keyboard glides too (an exception to keys-never-animate): a jump across
      // the page loses your place.
      if (FRAME || reduced() || document.hidden || Math.abs(top - window.scrollY) < 2) {
        window.scrollTo({ top, behavior: 'instant' })
        return d({ type: 'popup', id })
      }
      glide(top, () => scrollReq.current !== mine, () => d({ type: 'popup', id }))
      return
    }
    d({ type: 'popup', id })
  }, [])

  // Poll the server: is your agent attached, and what has it done with what you sent?
  // Every 1.5s while something is in flight, every 4s otherwise. With no server,
  // each miss is a red line in your console, so it backs off to every 30s; the
  // setup page checks every 2s so "Connected" shows promptly. Never while the
  // tab is hidden.
  useEffect(() => {
    if (!mounted || FRAME || ext) return
    let alive = true
    let t = 0
    let misses = 0
    const tick = async () => {
      clearTimeout(t)
      if (document.hidden) return
      const st = await getStatus()
      if (!alive) return
      misses = st ? 0 : misses + 1
      if (st) {
        const was = link.current
        link.current = { on: true, agent: st.agent }
        if (!was.on || was.agent !== st.agent) d({ type: 'link', link: { agent: st.agent } })
        if (!was.on || !!was.agent !== !!st.agent) d({ type: 'agent', on: !!st.agent })
        // Connected: the Skills list is the real one, from your skill folders.
        if (!was.on) getSkills().then((sk) => sk && d({ type: 'setSkills', skills: sk }))
        // Findings from your agent's runs on this page: as they come in, and
        // all of them again after a reload (the server keeps them for the session).
        const fresh: NewFinding[] = []
        for (const run of st.runs ?? []) {
          if (!samePage(run.page)) continue
          for (const f of run.findings) {
            if (shown.current.has(f.id)) continue
            shown.current.add(f.id)
            // A pin needs an element: a selector that matches nothing is dropped.
            let el: Element | null = null
            try {
              el = document.querySelector(f.selector)
            } catch {}
            if (!el) continue
            fresh.push({ id: f.id, source: f.source, sourceName: f.sourceName, severity: f.severity, rule: f.message, message: f.message, detail: f.detail, selector: f.selector, label: shortLabel(el), before: f.before, after: f.after, file: f.file, width: windowWidth() })
          }
        }
        if (fresh.length) d({ type: 'addFindings', items: fresh })
        // The run in progress: its step, and its end.
        const ar = activeRun.current
        const run = ar && st.runs?.find((r) => r.id === ar.runId)
        if (ar && run && sRef.current.run) {
          if (run.status !== 'sent' && sRef.current.run.statuses[0] === 'queued') d({ type: 'runStep', index: 0, status: 'running' })
          if (run.status === 'done' || run.status === 'failed') {
            activeRun.current = null
            d({ type: 'runStep', index: 0, status: run.status === 'done' ? 'done' : 'failed', reason: run.reason })
            d({ type: 'runEnd' })
          }
        }
        for (const it of st.items) {
          const f0 = sRef.current.findings.find((x) => x.id === it.id)
          if (!f0) continue
          // The thread: the server's copy is the record (it outlives a reload). Your
          // own message shows at once; the agent's answers arrive from here.
          const thread = it.thread ?? []
          if (thread.length > f0.thread.length) d({ type: 'finding', id: it.id, patch: { thread } })
          if (it.reply === 'reading') {
            if (sRef.current.typingId !== it.id) d({ type: 'typing', id: it.id })
          } else if (sRef.current.typingId === it.id) d({ type: 'typing', id: null })
          if (!it.reply && f0.replySent) d({ type: 'finding', id: it.id, patch: { replySent: false } })
          if (!it.status || seen.current.get(it.id) === it.status) continue
          seen.current.set(it.id, it.status)
          // Asked in the thread to fix it: the agent can mark it fixed without a Fix press.
          if (it.status === 'fixed' && f0.status === 'open') d({ type: 'finding', id: it.id, patch: { status: 'fixing' } })
          const f = sRef.current.findings.find((x) => x.id === it.id)
          if (!f || (f.status !== 'fixing' && !(it.status === 'fixed' && f0.status === 'open'))) continue
          if (it.status === 'picked') d({ type: 'finding', id: it.id, patch: { queued: false } })
          else if (it.status === 'failed') failFix(it.id, it.reason ?? 'Your agent couldn’t fix it')
          else if (it.status === 'fixed') d({ type: 'finding', id: it.id, patch: { status: 'fixed', fixNote: it.note ?? 'Fixed.', queued: false } })
        }
      } else if (link.current.on) {
        // The server went away: your agent closed its session (and any run with it).
        link.current = { on: false, agent: null }
        activeRun.current = null
        d({ type: 'link', link: null })
        d({ type: 'agent', on: false })
      }
      // A fix in flight or a reply waiting: check often, so Fixing… and the dots show promptly.
      const busy = sRef.current.findings.some((f) => f.status === 'fixing' || f.replySent) || !!sRef.current.typingId || !!activeRun.current
      const setup = sRef.current.open && sRef.current.sub?.kind === 'setup'
      const wait = st ? (busy ? 1500 : 4000) : setup ? 2000 : Math.min(30_000, 4000 * 2 ** Math.max(0, misses - 1))
      t = window.setTimeout(tick, wait)
    }
    pollNow.current = () => {
      misses = 0
      tick()
    }
    const onVisible = () => !document.hidden && tick()
    document.addEventListener('visibilitychange', onVisible)
    tick()
    return () => {
      alive = false
      clearTimeout(t)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [mounted])
  // Opening the setup page checks at once, rather than waiting out a backoff.
  const pollNow = useRef<() => void>(() => {})
  useEffect(() => {
    if (s.open && s.sub?.kind === 'setup') pollNow.current()
  }, [s.open, s.sub?.kind])

  useEffect(
    () => () => {
      timers.current.forEach(clearTimeout)
      clearRunTimers()
    },
    [],
  )

  // ── The first time ────────────────────────────────────────────────────────
  // No tour: Balloon looks the page over itself and pins the one thing most
  // worth fixing. Nothing to show: it says hello from the notch instead.
  useEffect(() => {
    if (!mounted || FRAME || ext || (met() && !FIRST)) return
    let alive = true
    const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))
    const until = (ok: () => boolean, on: EventTarget, ev: string) =>
      new Promise<void>((r) => {
        const look = () => {
          if (!ok()) return
          on.removeEventListener(ev, look)
          r()
        }
        on.addEventListener(ev, look)
        look()
      })
    d({ type: 'first', to: 'looking' })
    ;(async () => {
      await until(() => document.readyState === 'complete', window, 'load')
      await until(() => !document.hidden, document, 'visibilitychange')
      await document.fonts?.ready
      await wait(1200)
      let last: NewFinding | null = null
      let found: NewFinding | null = null
      // It has to hold for two looks in a row: text still fading in isn't faint.
      for (let i = 0; i < 5 && alive && !found; i++) {
        const f = firstLook(shortLabel)
        if (f && f.id === last?.id && f.detail === last.detail) found = f
        last = f
        if (!found) await wait(600)
      }
      const st = sRef.current
      if (!alive) return
      // You were quicker: a skill has run, or your agent's findings are already here.
      if (st.run || st.findings.length || st.lastRunAt) {
        setMet()
        return d({ type: 'first', to: null })
      }
      if (found) {
        // No server: nobody has connected yet, so the prototype's stand-in agent hasn't either.
        if (!link.current.on) d({ type: 'agent', on: false })
        d({ type: 'addFindings', items: [found] })
      }
      d({ type: 'first', to: found ? 'found' : 'none' })
    })()
    return () => {
      alive = false
    }
  }, [mounted])
  // Once you've dealt with it, or opened the panel with nothing found, you've met.
  const firstStatus = s.findings.find((f) => f.source === CHECK)?.status
  useEffect(() => {
    if (s.first === 'found' && (s.run || firstStatus === 'fixed' || firstStatus === 'dismissed')) setMet()
    if (s.first === 'none' && (s.open || s.run)) {
      setMet()
      d({ type: 'first', to: null })
    }
  }, [s.first, s.open, s.run, firstStatus])
  const connectToFix = useCallback((id: string) => {
    d({ type: 'connectToFix', id })
    connect()
  }, [connect])
  useEffect(() => {
    if (!s.agent || !s.connectToFix) return
    const id = s.connectToFix
    d({ type: 'connectToFix', id: null })
    if (sRef.current.findings.some((f) => f.id === id && f.status === 'open')) fix(id)
  }, [s.agent, s.connectToFix, fix])

  // Undo for a dismiss lasts 6s.
  useEffect(() => {
    if (!s.undo || FRAME) return
    const t = setTimeout(() => d({ type: 'clearUndo' }), 6000)
    return () => clearTimeout(t)
  }, [s.undo])

  const hasFindings = visibleFindings(s).length > 0
  // A clean result is news for 6s; a failure stays until you retry, dismiss or rerun.
  useEffect(() => {
    if (!s.runResult || s.runResult.failed.length || FRAME) return
    // Cut short with nothing found: the page hasn't been checked, so it can't go on to say there are no issues.
    if (s.runResult.stopped && !hasFindings) return
    const t = setTimeout(() => d({ type: 'clearResult' }), 6000)
    return () => clearTimeout(t)
  }, [s.runResult, hasFindings])
  // "Nothing new" doesn't need you to open the panel to go away.
  useEffect(() => {
    if (s.finishedNew !== 0 || s.runResult?.failed.length || FRAME) return
    const t = setTimeout(() => d({ type: 'clearFinished' }), 4000)
    return () => clearTimeout(t)
  }, [s.finishedNew, s.runResult])

  // Preferences survive a reload (per browser; falls back silently).
  const PREFS = `${ext?.id ?? 'balloon'}.prefs`
  const prefsLoaded = useRef(false)
  useEffect(() => {
    // A review frame uses its URL's theme and leaves your saved prefs alone.
    if (FRAME) {
      if (FRAME_THEME) d({ type: 'settings', patch: { theme: FRAME_THEME } })
      return
    }
    try {
      const raw = localStorage.getItem(PREFS)
      if (raw) {
        const p = JSON.parse(raw)
        if (p.settings) {
          // Only colours that are still swatches; anything else falls back to severity.
          const colors = Object.fromEntries(Object.entries(p.settings.skillColors ?? {}).filter(([, c]) => typeof c === 'string' && c in SKILL_HUE))
          const modes = Object.fromEntries(Object.entries(p.settings.skillModes ?? {}).filter(([, m]) => m === 'flag' || m === 'comment' || m === 'fix'))
          d({ type: 'settings', patch: { ...p.settings, skillColors: colors, skillModes: modes } })
        }
        // Anything else (an old saved "docked") falls back to compact.
        if (p.size === 'expanded') d({ type: 'size', size: 'expanded' })
        if (p.hidden) d({ type: 'hidden', on: true })
      }
    } catch {}
    prefsLoaded.current = true
  }, [])
  useEffect(() => {
    if (!prefsLoaded.current || FRAME) return
    try {
      localStorage.setItem(PREFS, JSON.stringify({ settings: raw.settings, size: raw.size, hidden: raw.hidden || undefined }))
    } catch {}
  }, [raw.settings, raw.size, raw.hidden])
  hiddenNow.on = s.hidden

  // A press anywhere on the page closes the panel (and its popup). Pins, the
  // popup and other dev tools don't count as outside.
  useEffect(() => {
    if (!s.open) return
    const onDown = (e: PointerEvent) => {
      // Hidden, or ⌥ held to use the page: the press is for the page alone.
      if (hiddenNow.on || peek.on) return
      const t = e.target
      if (!(t instanceof Element) || isOverlayNode(t)) return
      d({ type: 'popup', id: null })
      d({ type: 'close' })
    }
    document.addEventListener('pointerdown', onDown, true)
    return () => document.removeEventListener('pointerdown', onDown, true)
  }, [s.open])

  // ── Keyboard ───────────────────────────────────────────────────────────────
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const st = sRef.current
      // The real target: from outside the shadow root, e.target is only the host.
      const t = origin(e) as HTMLElement | null
      const typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)
      // ⌥H hides the whole overlay, and brings it back. Matched by code: ⌥H types ˙ on a Mac.
      if (e.altKey && !e.metaKey && !e.ctrlKey && !e.shiftKey && e.code === 'KeyH' && !typing) {
        e.preventDefault()
        if (!st.hidden) hover.set(null)
        return d({ type: 'hidden', on: !st.hidden })
      }
      // Hidden: every other shortcut belongs to the page.
      if (st.hidden) return
      // ⌥R, not ⌘⇧R: that's the browser's hard reload. Matched by code, because
      // ⌥R types ® on a Mac; left alone while typing.
      if (e.altKey && !e.metaKey && !e.ctrlKey && !e.shiftKey && e.code === 'KeyR' && !typing && !ext) {
        e.preventDefault()
        if (st.run) return
        const target = rerunTarget(st)
        if (target) askRun(target.id)
        return
      }
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && !typing && st.undo) {
        e.preventDefault()
        d({ type: 'undo' })
        return
      }
      if (e.key === 'Escape') {
        if (typing) (t as HTMLElement).blur()
        if (st.popupId) return d({ type: 'popup', id: null })
        // A confirm page is a question: Esc answers no, it doesn't close the panel.
        if (st.open && st.sub?.kind === 'confirm') return d({ type: 'cancelAsk' })
        if (st.open) {
          input.key = true
          return d({ type: 'close' })
        }
        return
      }
      if (typing || e.metaKey || e.ctrlKey || e.altKey || !st.open) return
      const map: Record<string, State['section']> = ext ? { '1': 'designs', ',': 'settings' } : { '1': 'skills', '2': 'findings', '3': 'registry', ',': 'settings' }
      if (map[e.key]) {
        e.preventDefault()
        input.key = true
        return d({ type: 'section', section: map[e.key] })
      }
      // Keyboard triage in the expanded Findings view.
      if (st.size === 'expanded' && st.section === 'findings' && !st.sub) {
        const list = groupFindings(st).flatMap((g) => g.items)
        const i = Math.max(0, list.findIndex((f) => f.id === st.selectedId))
        const cur = list[i]
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault()
          const next = list[Math.min(list.length - 1, Math.max(0, i + (e.key === 'ArrowDown' ? 1 : -1)))]
          input.key = true
          if (next) d({ type: 'select', id: next.id })
        } else if (cur && e.key.toLowerCase() === 'f' && cur.status === 'open') {
          // Without an agent, F copies the fix prompt, like the button.
          if (st.agent) fix(cur.id)
          else copyText(promptFor(cur))
        } else if (cur && e.key.toLowerCase() === 'd' && cur.status === 'open') {
          // Like the card: a finding being fixed, or fixed, has nothing to dismiss.
          const next = list[i + 1] ?? list[i - 1]
          input.key = true
          d({ type: 'dismiss', id: cur.id })
          d({ type: 'select', id: next?.id ?? null })
        } else if (cur && e.key.toLowerCase() === 'r') {
          e.preventDefault()
          d({ type: 'focusReply' })
        }
      }
    }
    window.addEventListener('keydown', onKey)
    // What you type in an overlay field stays in the overlay. The page only
    // sees the host, not the field, so its one-key shortcuts (N, V, Space)
    // would fire and eat the letter. Stopped at the host, after the field has
    // had it; our own shortcuts (Esc) still hear it.
    const host = shadow?.host
    const keep = (e: Event) => {
      const t = origin(e) as HTMLElement | null
      if (!t || !(t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return
      e.stopPropagation()
      if (e.type === 'keydown') onKey(e as KeyboardEvent)
    }
    const typed = ['keydown', 'keypress', 'keyup', 'paste', 'copy', 'cut']
    typed.forEach((k) => host?.addEventListener(k, keep))
    return () => {
      window.removeEventListener('keydown', onKey)
      typed.forEach((k) => host?.removeEventListener(k, keep))
    }
  }, [askRun, fix, copyText, shadow])

  const api: Api = useMemo(
    () => ({ s, d, get: () => sRef.current, runSkill, askRun, stopRun, fix, fixAll, reply, copyText, connect, connectToFix, rescanSkills, scrollToFinding, retryFailed }),
    [s, winW, runSkill, askRun, stopRun, fix, fixAll, reply, copyText, connect, connectToFix, rescanSkills, scrollToFinding, retryFailed],
  )

  // ── ⌥H: hide every layer at once; fade back in ───────────────────────────
  const fades = useRef<Animation[]>([])
  const firstHide = useRef(true)
  useLayoutEffect(() => {
    const root = rootRef.current
    if (!root) return
    const layers = [...root.querySelectorAll<HTMLElement>(LAYERS)]
    // From wherever a fade in progress has got to.
    const from = layers.map((el) => getComputedStyle(el).opacity)
    fades.current.forEach((a) => a.cancel())
    fades.current = []
    // Restored from prefs on load, or Reduce Motion: no fade.
    const instant = firstHide.current || reduced()
    firstHide.current = false
    // A keyboard action (⌥H): hiding and showing are both instant.
    if (s.hidden) return root.setAttribute('data-hidden', '')
    const wasHidden = root.hasAttribute('data-hidden')
    root.removeAttribute('data-hidden')
    if (instant || input.key) return
    fades.current = layers.map((el, i) => el.animate([{ opacity: wasHidden ? 0 : from[i] }, { opacity: 1 }], { duration: 100 * SLOW, easing: EASE_OUT }))
  }, [s.hidden, mounted, shadow])

  // ── Hold ⌥: the page gets the pointer ───────────────────────────────────
  // Pins and the popup drop to a trace (at once: it's a key) and stop taking clicks while ⌥ is held
  // on its own, so a pin over a button never blocks it. A short wait keeps
  // ⌥R and ⌥H from flickering them.
  useEffect(() => {
    if (!mounted) return
    let t = 0
    const set = (on: boolean) => {
      clearTimeout(t)
      if (peek.on === on) return
      peek.on = on
      rootRef.current?.toggleAttribute('data-peek', on)
    }
    const down = (e: KeyboardEvent) => {
      if (e.key === 'Alt' && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.repeat) {
        clearTimeout(t)
        t = window.setTimeout(() => set(true), 150)
      } else if (e.key !== 'Alt') set(false)
    }
    const up = (e: KeyboardEvent) => e.key === 'Alt' && set(false)
    const off = () => set(false)
    // ⌥-click on a link downloads it. While peeking, a link click is a plain click.
    const click = (e: MouseEvent) => {
      if (!peek.on || !e.altKey) return
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null
      if (!a) return
      e.preventDefault()
      e.stopImmediatePropagation()
      a.click()
    }
    window.addEventListener('keydown', down, true)
    window.addEventListener('keyup', up, true)
    window.addEventListener('blur', off)
    document.addEventListener('click', click, true)
    return () => {
      set(false)
      window.removeEventListener('keydown', down, true)
      window.removeEventListener('keyup', up, true)
      window.removeEventListener('blur', off)
      document.removeEventListener('click', click, true)
    }
  }, [mounted])

  const Provider = ext?.Provider ?? Fragment
  if (!mounted || !shadow) return null
  return (
    <>
      {/* Page-side rules for review frames: Next's dev badge, and the page's own motion while settling. */}
      {FRAME && createPortal(<style>{'nextjs-portal{display:none!important} [data-ov-settling] *{animation-duration:0s!important;animation-delay:0s!important;transition:none!important}'}</style>, document.head)}
      {createPortal(
        <Ctx.Provider value={api}>
          <div ref={rootRef} data-overlay="root" data-overlay-root data-theme={s.settings.theme}>
            <style>{themeCSS(s.settings.theme) + GLOBAL_CSS + HOST_CSS + (FRAME ? '[data-ov-settling] *{animation-duration:0s!important;animation-delay:0s!important;transition:none!important}' : '')}</style>
            <ExtCtx.Provider value={ext}>
              <Provider>
                <Pins />
                <Panel />
                <Notch />
              </Provider>
            </ExtCtx.Provider>
            {DEMO && (FRAME ? <ScenarioDriver /> : stateControl && <StateControl />)}
          </div>
        </Ctx.Provider>,
        shadow,
      )}
    </>
  )
}

// Hidden and peeking are plain opacity: nothing moves, nothing reflows. The
// State control is the prototype's, not the product's, so it stays.
// The fade is a Web Animation (layers set their own inline transitions); once
// it ends, this rule holds them hidden, including anything that mounts later.
const LAYERS = ':scope > :not(style):not([data-overlay="state"])'
const HOST_CSS = `
[data-overlay-root][data-hidden] > :not(style):not([data-overlay="state"]) { opacity: 0 !important; visibility: hidden !important; pointer-events: none !important; transition: none !important; }
[data-peek] [data-overlay="pins"], [data-peek] [data-overlay="popup-layer"] { opacity: .2; }
[data-peek] [data-overlay="pins"] *, [data-peek] [data-overlay="popup-layer"] * { pointer-events: none !important; }
`
