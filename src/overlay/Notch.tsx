'use client'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { firstFind, isFromLastRun, looked, useOv, visibleFindings, skillName, type State } from './store'
import { C, DRAWER, EAR_H, EAR_W, EASE_OUT, EIO, FONT, M, N, NOTCH_H, NOTCH_R, NOTCH_W, PANEL_W, SLOW, T, TAB, Z, earMask, fit, reduced } from './tokens'
import { Balloon } from './balloon'
import { useExt } from './extension'
import { Hold, I, MidEllipsis, enterLeave, input, wash } from './ui'

export type NotchMode = 'open' | 'running' | 'message'

/**
 * Every collapsed state that isn't the run or the findings ticker is a
 * message: a dot, a few words, at most one action. A new notch alert is a new
 * entry here, not a new layout, and its width comes from its words.
 */
export interface Message {
  id: string
  dot: string
  /** The dot breathes: something is still being worked out. */
  breathe?: boolean
  text: string
  muted?: boolean
  action?: { kind: 'connect' | 'undo' | 'show' | 'retry' | 'extension'; label: string; style: 'primary' | 'link'; busy?: boolean }
}

export function messageFor(s: State): Message | null {
  // Each of Connect, Retry and Reconnect holds only its own width: they never swap in place.
  const connecting = (label: string) => ({ kind: 'connect' as const, label: s.agentConnecting ? 'Connecting…' : label, busy: s.agentConnecting, style: 'primary' as const })
  if (s.agentConnecting && s.connectToFix) return { id: 'looking', dot: N.text, breathe: true, text: 'Connecting to your agent' }
  // Stays up while connecting, so pressing Connect has an answer.
  if (s.flash === 'noagent' || s.agentConnecting) return { id: 'noagent', dot: C.orange, text: 'Connect your agent to run skills', action: connecting('Connect') }
  if (s.flash === 'connectFailed') return { id: 'connectFailed', dot: C.red, text: 'Couldn’t connect', action: connecting('Retry') }
  if (s.run) return null
  // Dismissed from a pin with the panel closed: Undo has to live here.
  if (s.undo) return { id: 'undo', dot: N.idle, muted: true, text: 'Finding dismissed', action: { kind: 'undo', label: 'Undo', style: 'link' } }
  if (s.flash === 'fixFailed') {
    const n = visibleFindings(s).filter((f) => f.fixError && f.status === 'open').length
    return { id: 'fixFailed', dot: C.red, text: n > 1 ? `${n} fixes didn’t land` : 'Fix didn’t land', action: { kind: 'show', label: 'Show', style: 'link' } }
  }
  if (s.finishedNew !== null) {
    const n = s.finishedNew
    const r = s.runResult
    const failed = r?.failed.length ?? 0
    if (r?.stopped === 'agent' && !s.agent) return { id: 'lost', dot: C.orange, text: 'Agent disconnected', action: connecting('Reconnect') }
    const found = (k: number) => `${k} new ${k === 1 ? 'finding' : 'findings'}`
    if (r?.stopped === 'you') return { id: 'stopped', dot: N.idle, text: n ? `Stopped · ${found(n)}` : 'Run stopped' }
    // Every skill failed: say so, and when.
    const retry = { kind: 'retry' as const, label: 'Retry', style: 'link' as const }
    if (failed && !n) return { id: 'finished', dot: C.red, text: `Last run failed · ${ago(s.lastRunAt)}`, action: retry }
    // Fixed or dismissed since, from a pin: count what's left, so it agrees with the list it opens.
    const left = Math.max(0, n - s.findings.filter((f) => isFromLastRun(s, f) && (f.status === 'fixed' || f.status === 'dismissed')).length)
    // Something new: View opens Findings. Some skills failed: Retry runs just those.
    if (left || (n && failed)) return { id: 'finished', dot: failed ? C.red : N.text, text: [left === n ? found(n) : left ? `${plural(left, 'finding')} left` : '', failed ? `${failed} ${failed === 1 ? 'skill' : 'skills'} failed` : ''].filter(Boolean).join(' · '), action: failed ? retry : { kind: 'show', label: 'View', style: 'link' } }
    if (!n) return { id: 'finished', dot: failed ? C.red : C.green, text: failed ? `${failed} ${failed === 1 ? 'skill' : 'skills'} failed · ${ago(s.lastRunAt)}` : `No new findings · ${ago(s.lastRunAt)}`, action: failed ? retry : undefined }
  }
  const open = visibleFindings(s).filter((f) => f.status !== 'fixed')
  if (s.first === 'looking' && !open.length) return { id: 'looking', dot: N.text, breathe: true, text: 'Looking at your page' }
  // The first look's find, told as it goes, until a skill runs.
  const ff = firstFind(s)
  if (ff && ff.status !== 'dismissed' && visibleFindings(s).length === 1) {
    if (ff.status === 'fixed') return { id: 'idle', dot: C.green, text: 'Fixed. Click to run a skill' }
    return { id: 'findings', dot: N.text, text: ff.status === 'open' ? 'Found 1 thing on this page' : ff.queued ? 'Waiting for your agent' : 'Your agent is fixing it' }
  }
  // Open findings: the counts, said as a sentence.
  if (open.length) return { id: 'findings', dot: N.text, text: countsText(open) }
  // "Clear" only once something has looked: before any run there's nothing to be clear of.
  // Cut short with nothing found isn't clear: the page hasn't been checked.
  const cut = s.runResult && !s.runResult.added ? s.runResult : null
  if (cut?.stopped) return { id: 'stopped', dot: N.idle, text: 'Run stopped' }
  if (cut?.failed.length) return { id: 'finished', dot: C.red, text: `Last run failed · ${ago(s.lastRunAt)}`, action: { kind: 'retry', label: 'Retry', style: 'link' } }
  if (s.lastRunAt > 0) return { id: 'clear', dot: C.green, text: `No open issues · ${ago(s.lastRunAt)}` }
  return looked(s) ? { id: 'clear', dot: C.green, text: 'No open issues' } : { id: 'idle', dot: N.idle, muted: true, text: 'Click to run a skill' }
}

/** "2 errors · 1 warning · 4 suggestions": only the severities there are. */
function countsText(open: { severity: string }[]) {
  const e = open.filter((f) => f.severity === 'error').length
  const w = open.filter((f) => f.severity === 'warning').length
  const g = open.length - e - w
  return [e ? plural(e, 'error') : '', w ? plural(w, 'warning') : '', g ? plural(g, 'suggestion') : ''].filter(Boolean).join(' · ')
}

/** "just now", "2m ago", "1h ago". */
function ago(t: number) {
  const m = Math.floor((Date.now() - t) / 60000)
  return !t || m < 1 ? 'just now' : m < 60 ? `${m}m ago` : `${Math.floor(m / 60)}h ago`
}

export function notchMode(s: State): NotchMode {
  if (s.open) return 'open'
  return s.run && !messageFor(s) ? 'running' : 'message'
}

// The running notch is as wide as its longest skill name needs, set once per
// run, so it neither leaves a gap nor resizes as the run moves on.
const widths = new Map<string, number>()
function textW(text: string) {
  if (!widths.has(text)) {
    const ctx = document.createElement('canvas').getContext('2d')
    if (!ctx) return text.length * 7
    ctx.font = `500 13px ${FONT}`
    // Shown with tabular figures, which canvas can't measure: every digit as wide as a 0.
    widths.set(text, Math.ceil(ctx.measureText(text.replace(/\d/g, '0')).width))
  }
  return widths.get(text)!
}
function runningWidth(s: State, verb = 'Running') {
  const run = s.run!
  const names = run.skillIds.map((id) => textW(skillName(s, id)))
  const longest = Math.max(0, ...names)
  // ring 3 + 26, gap 8, "Running ", the name, 16 on the right
  return Math.min(340, Math.max(NOTCH_W.findings, 3 + 26 + 8 + textW(`${verb} `) + longest + 2 + 16))
}

export const widthFor = (s: State, mode: NotchMode, verb?: string) => fit(baseWidth(s, mode, verb))

/** 14 in, words, then the action pill, 4 from the edge; no action: 14. */
function messageWidth(m: Message) {
  const a = m.action
  // The pill fits what it says now (a waiting one has its ring in front), like every button.
  const aw = a ? textW(a.label) + (a.label.endsWith('…') ? 16 : 0) + 20 : 0
  const w = 14 + textW(m.text) + (a ? 12 + aw : 0) + (a ? 4 : 14)
  return Math.min(340, Math.max(NOTCH_W.min, w))
}

function baseWidth(s: State, mode: NotchMode, verb?: string) {
  switch (mode) {
    case 'open':
      return s.size === 'expanded' ? PANEL_W.expanded : PANEL_W.compact
    case 'running':
      return runningWidth(s, verb)
    case 'message':
      return messageWidth(messageFor(s)!)
  }
}

/** What's left to do, split the way the notch talks about it. */
function useOpenCounts() {
  const { s } = useOv()
  return useMemo(() => {
    const open = visibleFindings(s).filter((f) => f.status !== 'fixed')
    const errors = open.filter((f) => f.severity === 'error').length
    const warnings = open.filter((f) => f.severity === 'warning').length
    return { errors, warnings, suggestions: open.length - errors - warnings, total: open.length }
  }, [s])
}
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`

export function Notch() {
  const { s, d, stopRun, connect, retryFailed } = useOv()
  const ext = useExt()
  const said = ext?.useSays()
  const mode = said ? (s.open ? 'open' : said.message ? 'message' : 'running') : notchMode(s)
  const msg = mode === 'message' ? (said ? said.message : messageFor(s)) : null
  // Messages cross-fade into each other like modes do.
  const layerKey = msg ? `m:${msg.id}` : mode
  const width = said && msg ? fit(messageWidth(msg)) : widthFor(s, mode, s.run?.verb ?? ext?.words.running)
  const { errors, warnings, suggestions } = useOpenCounts()
  const isOpen = mode === 'open'
  // Hover, or keyboard focus, brightens the handle.
  const [over, setOver] = useState(false)
  useEffect(() => setOver(false), [isOpen])
  const counts = [errors ? plural(errors, 'error') : '', warnings ? plural(warnings, 'warning') : '', suggestions ? plural(suggestions, 'suggestion') : ''].filter(Boolean).join(' · ') || (s.lastRunAt > 0 || s.findings.length ? 'Nothing open' : 'No skill run yet')
  // Freeze the outgoing mode as a DOM copy: live content (a run, a count) may
  // no longer exist once the mode has changed, so it can't be re-rendered.
  const curRef = useRef<HTMLDivElement>(null)
  const outRef = useRef<HTMLDivElement>(null)
  const snap = useRef<HTMLElement | null>(null)
  const prevMode = useRef(layerKey)
  // How the width moves: with the panel when it opens or closes, else a plain
  // resize. From the keyboard, opening and closing don't animate at all.
  // Compared with what was last committed, so a repeated render (Strict Mode) agrees.
  const wasOpen = useRef(isOpen)
  const how = useRef<'open' | 'close' | 'resize'>(isOpen ? 'open' : 'resize')
  const instant = useRef(false)
  const prevW = useRef(width)
  if (wasOpen.current !== isOpen) {
    how.current = isOpen ? 'open' : 'close'
    instant.current = input.key
  } else if (prevMode.current !== layerKey) {
    how.current = 'resize'
    instant.current = false
  } else if (prevW.current !== width) {
    // A new width in the same layer (a longer label, the window resized):
    // a plain resize, not whatever the last open or close was.
    how.current = 'resize'
    instant.current = input.key
  }
  useLayoutEffect(() => {
    prevW.current = width
  })
  // Copied only when the mode is about to change: during this render the DOM
  // still shows the outgoing layer. Never on every redraw.
  const snapLook = useRef<{ opacity: string; filter: string } | null>(null)
  if (prevMode.current !== layerKey && !snap.current && curRef.current) {
    snap.current = curRef.current.cloneNode(true) as HTMLElement
    // Swapped again mid-fade: the copy leaves from where it had got to, not from full.
    const cs = getComputedStyle(curRef.current)
    snapLook.current = { opacity: cs.opacity, filter: cs.filter === 'none' ? 'blur(0px)' : cs.filter }
  }
  useLayoutEffect(() => {
    if (prevMode.current !== layerKey && snap.current && outRef.current && !instant.current) {
      const c = snap.current
      // Out in 120ms through 2px of blur, while the new one sharpens in 180ms.
      c.style.animation = 'none'
      c.removeAttribute('id')
      // Earlier copies keep fading: removing one mid-fade would blink.
      outRef.current.appendChild(c)
      const from = snapLook.current ?? { opacity: '1', filter: 'blur(0px)' }
      c.animate([from, { opacity: '0', filter: reduced() ? 'blur(0px)' : 'blur(2px)' }], { duration: 120 * SLOW, easing: EASE_OUT, fill: 'forwards' }).onfinish = () => c.remove()
    }
    prevMode.current = layerKey
    wasOpen.current = isOpen
    snap.current = null
  }, [layerKey])

  return (
    <>
    <Welcome wanted={s.first === 'none' && s.settings.balloons} open={isOpen} right={width / 2 + (isOpen ? 12 : -24)} onClick={() => d({ type: 'open', section: 'skills' })} />
    <div
      data-overlay="notch"
      role={isOpen ? 'button' : 'toolbar'}
      aria-label={isOpen ? (ext ? 'Close panel' : `Close panel. ${counts}`) : (ext?.name ?? 'Balloon')}
      {...enterLeave(() => setOver(true), () => setOver(false))}
      onFocus={(e) => e.currentTarget === e.target && e.currentTarget.matches(':focus-visible') && setOver(true)}
      onBlur={() => setOver(false)}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return
        e.preventDefault()
        input.key = true
        e.currentTarget.click()
      }}
      onClick={() => {
        if (isOpen) return d({ type: 'close' })
        if (ext) return d({ type: 'open', section: visibleFindings(s).length ? 'findings' : 'skills' })
        // Opens on Skills, the first tab; the counts open Findings.
        d({ type: 'open', section: msg?.id === 'findings' ? 'findings' : 'skills' })
      }}
      style={{
        position: 'fixed',
        left: '50%',
        bottom: 0,
        transform: 'translateX(-50%)',
        zIndex: Z + 2,
        width,
        height: NOTCH_H,
        background: C.notch,
        color: N.text,
        borderTopLeftRadius: NOTCH_R,
        borderTopRightRadius: NOTCH_R,
        cursor: 'pointer',
        userSelect: 'none',
        // The width moves on screen: ease-in-out. Under the open panel it
        // keeps step with the panel's own size change (300ms).
        // Close: the panel's own 180ms ease-out, so they leave as one; a fast
        // start also means reversing mid-open never stalls.
        transition: instant.current ? 'none' : how.current === 'open' ? `width ${M.panelInMs * SLOW}ms ${DRAWER}` : how.current === 'close' ? `width ${M.panelOutMs * SLOW}ms ${EASE_OUT}` : `width ${M.resize}`,
        // A filter, not a box-shadow: it follows the ears too, so a light notch
        // has one unbroken edge on a light page.
        filter: 'var(--ov-notch-shadow)',
        ...T.control,
        fontWeight: 500,
      }}
    >
      <Ears />
      {/* Content layers. Each collapsed mode keeps its own width, centred, so
          the morphing edge only uncovers or clips it and nothing moves; the
          open mode spans the notch, with the handle at its centre. Modes
          cross-fade through 2px of blur while the width eases to fit: the
          outgoing layer is a frozen copy leaving in 120ms, the new one
          sharpens in 180ms. */}
      <div aria-hidden={false} style={{ position: 'absolute', inset: 0, overflow: 'hidden', borderTopLeftRadius: NOTCH_R, borderTopRightRadius: NOTCH_R }}>
      <div ref={outRef} aria-hidden style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }} />
      <div
        key={layerKey}
        ref={curRef}
        style={{
          position: 'absolute',
          top: 0,
          bottom: 0,
          // Centred with left, not a transform: the fade-in animates transform.
          left: mode === 'open' ? 0 : `calc(50% - ${width / 2}px)`,
          width: mode === 'open' ? '100%' : width,
          // Sharpens from 2px of blur in 180ms, with no wait.
          animation: instant.current ? 'none' : `ov-pill-in ${reduced() ? '150ms' : M.pillIn} ${EASE_OUT} both`,
        }}
      >
        {mode === 'open' && <Handle over={over} />}
        {mode === 'running' && <Running onStop={stopRun} />}
        {msg && (
          <MessageView
            m={msg}
            onAction={() => {
              if (msg.action?.kind === 'extension') said?.act?.()
              else if (msg.action?.kind === 'connect') connect()
              else if (msg.action?.kind === 'undo') d({ type: 'undo' })
              else if (msg.action?.kind === 'retry') retryFailed()
              else d({ type: 'open', section: 'findings' })
            }}
          />
        )}
      </div>
      </div>
    </div>
    </>
  )
}

/**
 * The first time Balloon is on your page, with nothing to point at: a balloon comes up from behind the
 * notch and stays tied to it, with a tug or two. Opening the panel lets it go,
 * and it doesn't come back.
 */
function Welcome({ wanted, open, right, onClick }: { wanted: boolean; open: boolean; right: number; onClick: () => void }) {
  const [show, setShow] = useState(false)
  const host = useRef<HTMLSpanElement>(null)
  const bal = useRef<Balloon | null>(null)
  useEffect(() => {
    if (wanted && !open) setShow(true)
  }, [wanted, open])
  useEffect(() => {
    if (!show) return
    const b = new Balloon({ hue: C.red, ink: '#fff', label: '', at: [8, -34], green: C.green, greenInk: '#18181B', delay: 700 * SLOW, reduced: reduced(), slow: SLOW })
    host.current!.appendChild(b.el)
    bal.current = b
    const tugs = [3500, 12000, 30000].map((t) => window.setTimeout(() => b.tug(), t))
    return () => {
      tugs.forEach(clearTimeout)
      bal.current = null
      b.destroy()
    }
  }, [show])
  useEffect(() => {
    if (!open) return
    // It rides out on the notch's edge as that widens, then lets go beside the panel, clear of the list.
    const t = window.setTimeout(() => (bal.current ? bal.current.free(() => setShow(false)) : setShow(false)), input.key ? 0 : M.panelInMs * 0.6 * SLOW)
    return () => clearTimeout(t)
  }, [open])
  if (!show) return null
  return (
    <span data-overlay="welcome" style={{ position: 'fixed', left: `calc(50% + ${right}px)`, bottom: NOTCH_H, width: 0, height: 0, zIndex: Z + 3, transition: input.key ? undefined : open ? `left ${M.panelInMs * SLOW}ms ${DRAWER}` : `left ${M.resize}` }}>
      <span ref={host} aria-hidden />
      {!open && (
        <button
          aria-hidden
          tabIndex={-1}
          onPointerEnter={(e) => e.pointerType !== 'touch' && bal.current?.point(true, 1)}
          onPointerLeave={() => bal.current?.point(false)}
          onClick={onClick}
          style={{ position: 'absolute', left: 8 - 14, top: -34 - 14, width: 28, height: 32, cursor: 'pointer' }}
        />
      )}
    </span>
  )
}

function Ears() {
  const ear = (side: 'l' | 'r') => (
    <span
      aria-hidden
      style={{
        position: 'absolute',
        [side === 'l' ? 'left' : 'right']: -EAR_W,
        bottom: 0,
        width: EAR_W + 2,
        height: EAR_H,
        background: C.notch,
        WebkitMaskImage: earMask(side === 'l' ? 0 : EAR_W + 2),
        maskImage: earMask(side === 'l' ? 0 : EAR_W + 2),
        pointerEvents: 'none',
      }}
    />
  )
  return (
    <>
      {ear('l')}
      {ear('r')}
    </>
  )
}

function MessageView({ m, onAction }: { m: Message; onAction: () => void }) {
  const a = m.action
  const ink = m.muted ? N.text2 : N.text
  // The words carry the status as a wash from its hue, like the panel's
  // alerts. Still working it out: the words themselves breathe.
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: a ? undefined : 'center', height: '100%', padding: a ? '0 4px 0 14px' : 0, gap: 12, whiteSpace: 'nowrap' }}>
      <span style={{ flex: a ? 1 : undefined, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', ...TAB, ...wash(m.dot, ink), animation: m.breathe ? 'ov-breathe-text 1.2s ease-in-out infinite' : undefined }}>{m.text}</span>
      {a && (
        <button
          data-glass={a.style === 'primary' ? 'accent' : undefined}
          disabled={a.busy}
          onClick={(e) => {
            e.stopPropagation()
            onAction()
          }}
          style={
            a.style === 'primary'
              ? { height: 24, padding: '0 10px', borderRadius: 12, background: C.primary, color: C.onPrimary, ...T.control, fontWeight: 500 }
              : { height: 24, padding: '0 10px', borderRadius: 12, background: N.track, color: N.text, ...T.control, fontWeight: 500 }
          }
        >
          <Hold>{a.label}</Hold>
        </button>
      )}
    </div>
  )
}

function Running({ onStop }: { onStop: () => void }) {
  const own = useExt()?.words.running
  const { s } = useOv()
  const verb = s.run?.verb ?? own ?? 'Running'
  const run = s.run!
  const total = run.statuses.length
  const done = run.statuses.filter((x) => x === 'done' || x === 'failed').length
  const progress = Math.min(1, (done + (done < total ? 0.5 : 0)) / total)
  // Hold a label through the gap between skills: running, else the next queued, else the last.
  const running = run.statuses.findIndex((x) => x === 'running')
  const queued = run.statuses.findIndex((x) => x === 'queued')
  const current = running >= 0 ? running : queued >= 0 ? queued : run.statuses.length - 1
  const currentName = current >= 0 ? skillName(s, run.skillIds[current]) : ''
  const circ = 2 * Math.PI * 10.5
  return (
    <div style={{ display: 'flex', alignItems: 'center', height: '100%', padding: '0 16px 0 3px', gap: 8, whiteSpace: 'nowrap' }}>
      <button
        aria-label="Stop run"
        title="Stop"
        data-stop
        onClick={(e) => {
          e.stopPropagation()
          onStop()
        }}
        style={{ width: 26, height: 26, position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', color: N.text, flex: '0 0 26px' }}
      >
        <svg width="26" height="26" viewBox="0 0 26 26" style={{ position: 'absolute', inset: 0 }} aria-hidden>
          <circle cx="13" cy="13" r="10.5" fill="none" stroke={N.track} strokeWidth="2" />
          <circle
            cx="13"
            cy="13"
            r="10.5"
            fill="none"
            stroke={N.text}
            strokeWidth="2"
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={circ * (1 - progress)}
            transform="rotate(-90 13 13)"
            // Progress is constant motion: linear, and it travels the whole way between steps.
            style={{ transition: 'stroke-dashoffset 600ms linear' }}
          />
        </svg>
        {I.stop(7)}
      </button>
      {/* Long names lose their middle: the start and the end are what tell skills apart. */}
      <span style={{ display: 'flex', minWidth: 0 }}>
        <span style={{ flexShrink: 0, whiteSpace: 'pre' }}>{verb} </span>
        <MidEllipsis text={currentName || run.label} keep={8} />
      </span>
    </div>
  )
}

const HANDLE_W = 36
/** Widths of up to three parts, always 36px in all. No part goes under 4px, so a lone suggestion among fifty errors still shows. */
function split(counts: number[]) {
  const live = counts.filter((n) => n > 0)
  const gap = 2 * Math.max(0, live.length - 1)
  const room = HANDLE_W - gap
  const total = live.reduce((a, b) => a + b, 0)
  const w = counts.map((n) => (n ? Math.max(4, Math.round((room * n) / total)) : 0))
  // Rounding: the largest part takes up the difference.
  const big = w.indexOf(Math.max(...w))
  if (big >= 0) w[big] += room - w.reduce((a, b) => a + b, 0)
  return { gap: 2, w }
}

/**
 * The grabber (Apple's 36×5) doubles as the summary: one fixed-width bar,
 * split by the share of errors, warnings and suggestions. Plain when nothing's open.
 */
function Handle({ over }: { over: boolean }) {
  const { errors, warnings, suggestions, total } = useOpenCounts()
  const { gap, w } = split([errors, warnings, suggestions])
  const part = (width: number, color: string, lead = 0) => <span data-rm-still style={{ width, marginLeft: lead, flexShrink: 0, height: 5, borderRadius: 2.5, background: color, transition: `width ${M.resize}, margin-left ${M.resize}, background .2s ease` }} />
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
      <span data-handle style={{ display: 'flex', width: HANDLE_W, opacity: over ? 1 : 0.85, transition: 'opacity .15s ease' }}>
        {/* All three parts always there: a severity that comes or goes grows or
            shrinks to nothing (gap included) while the others make room. */}
        {total === 0 ? (
          <>
            {part(HANDLE_W, N.idle)}
            {part(0, C.orange, 0)}
            {part(0, C.yellow, 0)}
          </>
        ) : (
          <>
            {part(w[0], C.red)}
            {part(w[1], C.orange, w[1] && w[0] ? gap : 0)}
            {part(w[2], C.yellow, w[2] && (w[0] || w[1]) ? gap : 0)}
          </>
        )}
      </span>
    </div>
  )
}
