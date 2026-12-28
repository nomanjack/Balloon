'use client'
import { Fragment, isValidElement, startTransition, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { Finding, Skill, SkillColor, SkillMode } from './model'
import type { Ask } from './store'
import { canRun, elementGone, groupFindings, hover, isFromLastRun, modeFor, otherPages, rerunTarget, skillName, useOv, visibleFindings, looked } from './store'
import { DEMO, PACKAGE } from './demo'
import { SEARCHED_FOLDERS } from './model'
import { C, EASE_OUT, EIO, EXPAND_ON, FRAME, LINK, M, MONO, PRESS, R, SKILL_HUE, SLOW, SP, T, TAB, inkOf, nodeColor, reduced } from './tokens'
import { BackTitle, Btn, CopyLink, Desc, Handover, GroupLabel, Header, Hold, I, Kbd, Leave, Mark, Row, input, Seg, Skeleton, Status, Sub, Switch, Tag, keepValue, keptValue, useKeep, useWithLeaving, Fold, Collapse, enterLeave, useScrollFade } from './ui'
import { Illustration, type SceneId } from './Illustration'
import { FindingCard, promptFor } from './FindingCard'
import { ovQuery } from './host'
import { useExt } from './extension'
import { formatInstalls, fresh, install as installFromRegistry, installCommand, normalize as normQuery, peek, peekInfo, remember as rememberResults, search as searchRegistry, skillInfo as fetchSkillInfo, warm as warmRegistry, type RegistryError, type RegistrySkill, type SkillInfoResult } from './registry'

// ── Shared scroll body + footer ──────────────────────────────────────────────


export function Body({ children, footer, notice, pad = true }: { children: ReactNode; footer?: ReactNode; notice?: ReactNode; pad?: boolean }) {
  const fade = useScrollFade()
  const { get } = useOv()
  // Come back to the same scroll position after a drill-in.
  useLayoutEffect(() => {
    const el = fade.ref.current
    if (!el) return
    const st = get()
    const key = `scroll:${st.section}:${JSON.stringify(st.sub)}`
    el.scrollTop = (keptValue(key) as number) ?? 0
    const on = () => keepValue(key, el.scrollTop)
    el.addEventListener('scroll', on, { passive: true })
    return () => el.removeEventListener('scroll', on)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <div ref={fade.ref} data-scroll style={{ flex: '1 1 auto', minHeight: 0, overflowY: 'auto', padding: pad ? 12 : 0, ...fade.style }}>{children}</div>
      {notice}
      {footer && <Foot>{footer}</Foot>}
    </>
  )
}

function Foot({ children }: { children: ReactNode }) {
  return <div style={{ flex: '0 0 auto', borderTop: `1px solid ${C.hairline}`, padding: '10px 12px 10px 20px', minHeight: 49, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>{children}</div>
}

/**
 * An empty or start screen: picture, what's true, what to do. Every one is the
 * same size, whatever it says: the title and the line under it take one row
 * each, and the button one height, so going from one to another moves nothing.
 * Copy: a title of about 20 characters that states a fact, a line of about 40
 * that says what to do about it. Anything longer is cut short, in full on hover.
 */
export function Empty({ scene, progress, waiting, title, sub, full, fadeIn, children }: { scene: SceneId; progress?: number; waiting?: boolean; fadeIn?: string; title: ReactNode; sub: string; full?: string; children?: ReactNode }) {
  return (
    <div data-empty style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: `${SP.block}px ${SP.block}px ${SP.section}px`, marginBlock: 'auto', animation: fadeIn }}>
      <Illustration scene={scene} progress={progress} waiting={waiting} />
      <EmptyWords title={title} sub={sub} full={full} />
      <Leave k={isValidElement(children) ? children.key : null} enter style={{ height: 28, marginTop: SP.block, alignSelf: 'stretch' }} row={{ display: 'flex', justifyContent: 'center', gap: SP.item }}>
        {children}
      </Leave>
    </div>
  )
}
const ONE_LINE: CSSProperties = { display: 'block', height: 18, maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }
function EmptyWords({ title, sub, full }: { title: ReactNode; sub: string; full?: string }) {
  return (
    <div style={{ width: '100%', marginTop: SP.part, textAlign: 'center' }}>
      {typeof title === 'string' ? <Swap id={title}>{title}</Swap> : <span style={ONE_LINE}>{title}</span>}
      <div title={full ?? sub} style={{ ...T.meta, color: C.text3, marginTop: SP.line }}>
        <Swap id={sub}>{sub}</Swap>
      </div>
    </div>
  )
}
/** The one button of an empty screen: as wide as its label. It's centred, so its width moves nothing else. An icon weighs less than a letter, so its side is tighter: `ink` is the empty space the icon's own box adds there. */
export function EmptyBtn({ onClick, icon, ink = 0, disabled, children }: { onClick: () => void; icon?: ReactNode; ink?: number; disabled?: boolean; children: ReactNode }) {
  return (
    <Btn onClick={onClick} disabled={disabled} style={{ maxWidth: '100%', padding: icon ? `0 14px 0 ${12 - ink}px` : '0 14px' }}>
      {icon && <span style={{ display: 'flex', flexShrink: 0, marginRight: -ink }}>{icon}</span>}
      <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{children}</span>
    </Btn>
  )
}
/** What was searched for: a long one is cut inside its quotes. */
const NoMatch = ({ q }: { q: string }) => (
  <span title={q} style={{ display: 'flex', justifyContent: 'center' }}>
    No match for “<span style={{ maxWidth: 170, overflow: 'hidden', textOverflow: 'ellipsis' }}>{q}</span>”
  </span>
)

// ── Run button (split) ───────────────────────────────────────────────────────

function RunButton() {
  const { s, d, askRun, stopRun } = useOv()
  if (s.skills.length === 0 && !s.run) return null
  const pick = () => d({ type: 'section', section: 'skills' })
  const last = rerunTarget(s)
  // Nothing run yet: Skills is the launcher.
  if (!last && !s.run) {
    return (
      <button data-glass="" onClick={pick} style={{ display: 'flex', alignItems: 'center', gap: 6, height: 28, padding: '0 12px', borderRadius: R.chip, background: 'var(--ov-glass)', ...T.control, fontWeight: 500 }}>
        Choose a skill
      </button>
    )
  }
  // Run and Stop are the same button: same skill, same shape, only the verb and
  // its icon change, in a fixed width, so starting a run moves nothing. Outer
  // edges take the 12px every button has; each side of the divider gets 10px.
  const name = s.run?.label ?? last!.name
  return (
    <span data-split data-glass="" style={{ display: 'flex', alignItems: 'center', height: 28, borderRadius: R.chip, overflow: 'hidden', background: 'var(--ov-glass)', ...T.control, fontWeight: 500 }}>
      <button
        data-half
        onClick={() => (s.run ? stopRun() : askRun(last!.id))}
        aria-label={s.run ? `Stop ${name}` : undefined}
        // The full name, which the button may shorten, and the shortcut.
        title={s.run ? `Stop ${name}` : `Run ${name} · ⌥R`}
        style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '0 10px 0 12px', height: '100%', whiteSpace: 'nowrap', ...TAB }}
      >
        <span style={{ display: 'flex', width: 10, justifyContent: 'center', color: C.text }}>{s.run ? I.stop(7) : I.play(10)}</span>
        {/* On a narrow window the name gives way first: at most 30% of it. */}
        <span style={{ maxWidth: 'min(170px, 30vw)', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          <Hold>{s.run ? 'Stop' : 'Run'}</Hold> {name}
        </span>
      </button>
      <span data-divider style={{ width: 1, height: 14, background: C.icon }} />
      {/* Not a menu: it opens the Skills tab, so it says so. */}
      <button data-half title="Choose another skill" aria-label="Choose another skill" onClick={pick} style={{ padding: '0 12px 0 10px', height: '100%', color: C.text2, display: 'flex', alignItems: 'center', ...T.control, fontWeight: 500 }}>
        Change
      </button>
    </span>
  )
}

// ── Confirm ──────────────────────────────────────────────────────────────────


/**
 * A page, not a modal, before anything runs, edits code or deletes. The title
 * asks, the body says exactly what will happen, the button repeats the verb.
 */
export function ConfirmSection({ ask }: { ask: Ask }) {
  const { s, d, runSkill, fixAll, connect } = useOv()
  const cancel = () => d({ type: 'cancelAsk' })
  // Once answered it goes, and says what it said while it fades: the fixes it
  // started mustn't turn "Fix 3" into a greyed "Fix 0" on its way out.
  const said = useRef<{ title: string; note: string; warn: boolean; verb: ReactNode; blocked: boolean } | null>(null)
  const answered = useRef(false)
  let title = ''
  let note = ''
  let warn = false
  let verb: ReactNode = ''
  let go = () => {}
  let blocked = false

  if (ask.what === 'run') {
    const k = s.skills.find((x) => x.id === ask.skillId)
    const needsAgent = !s.agent
    title = `Run ${skillName(s, ask.skillId)}?`
    warn = modeFor(s, ask.skillId) === 'fix'
    note = warn
      ? 'It will edit your code.'
      : modeFor(s, ask.skillId) === 'flag'
        ? 'It marks issues on this page with pins. Your code isn’t changed.'
        : 'It reviews this page and suggests changes as findings. Your code isn’t changed until you choose Fix.'
    blocked = !canRun(k) || !!s.run || s.agentConnecting
    verb = needsAgent ? (s.agentConnecting ? 'Connecting…' : 'Connect & run') : <>{I.play(10)} Run</>
    go = () => {
      runSkill(ask.skillId)
      // With no agent that only queues the run; connecting starts it.
      if (needsAgent) connect()
    }
  } else {
    const open = visibleFindings(s).filter((f) => f.status === 'open')
    const files = [...new Set(open.map((f) => f.file).filter(Boolean))]
    title = `Fix ${open.length} ${open.length === 1 ? 'finding' : 'findings'}?`
    note = files.length ? `Your agent will edit ${files.length === 1 ? files[0] : `${files.length} files`}.` : 'Your agent will edit your code.'
    warn = true
    verb = `Fix ${open.length}`
    blocked = open.length === 0 || !s.agent
    go = () => {
      answered.current = true
      cancel()
      fixAll()
    }
  }
  if (answered.current && said.current) ({ title, note, warn, verb, blocked } = said.current)
  else said.current = { title, note, warn, verb, blocked }
  return (
    <Body
      footer={
        <>
          <Btn kind="quiet" onClick={cancel}>
            Cancel
          </Btn>
          <Btn kind="primary" focusOnMount disabled={blocked} onClick={go}>
            {verb}
          </Btn>
        </>
      }
    >
      <Header>
        <BackTitle onBack={cancel}>
          <span style={{ minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{title}</span>
        </BackTitle>
      </Header>
      <Desc>{warn ? <Status color={C.orange} ink={C.text2}>{note}</Status> : note}</Desc>
      {/* What "edit" means, before you agree to it. */}
      {warn && ask.what === 'run' && (
        <div style={{ ...T.meta, color: C.text3, padding: `0 ${SP.item}px`, textWrap: 'pretty' }}>
          It runs in Fix mode: your agent changes the files behind this page as it finds issues. Nothing is committed, so you can check the diff first.
        </div>
      )}
    </Body>
  )
}

// ── Findings ─────────────────────────────────────────────────────────────────

function useGrouped() {
  const { s } = useOv()
  const ext = useExt()
  // The count is what's left to do: fixed findings stay listed but don't count.
  return useMemo(() => ext ? ext.groups(visibleFindings(s)).filter((g) => g.items.length).map((g) => ({ ...g, open: g.items.length })) : groupFindings(s).map((g) => ({ ...g, open: g.items.filter((f) => f.status !== 'fixed').length })), [s])
}

// ── Alerts ───────────────────────────────────────────────────────────────────
// Every panel alert is the same platter: a mark and a title, one line of
// detail, at most one action and a dismiss. A new alert is a new entry in
// useAlerts, not a new layout. More than one share the slot, with page dots
// under it to move between them (watchOS glances).

export interface Alert {
  id: string
  color: string
  title: ReactNode
  detail: ReactNode
  action?: { label: string; all?: string[]; onClick: () => void; primary?: boolean; busy?: boolean }
  dismiss?: () => void
}

/** Alerts in priority order: what blocks you first. */
function useAlerts(): Alert[] {
  const { s, d, connect, retryFailed, fix } = useOv()
  const said = useExt()?.useSays()
  if (said) return said.alerts
  const out: Alert[] = []
  const busy = s.agentConnecting
  // Connect, Retry and Reconnect are one action, filled everywhere it appears.
  const connectAs = (label: string) => ({ label: busy ? 'Connecting…' : label, all: [label, 'Connecting…'], onClick: connect, busy, primary: true })
  if (s.agentError) {
    out.push({ id: 'connect', color: C.red, title: 'Couldn’t connect', detail: s.agentError, action: connectAs('Retry'), dismiss: () => d({ type: 'clearAgentError' }) })
  } else if (s.runResult?.stopped === 'agent' && !s.agent) {
    const n = s.runResult.added
    out.push({ id: 'lost', color: C.orange, title: 'Agent disconnected', detail: `${s.runResult.label} stopped${n ? ` · ${n} found` : ''}`, action: connectAs('Reconnect') })
  } else if (!s.agent && (s.pending || visibleFindings(s).length)) {
    // With nothing found yet the empty page already leads to setup: one call to action, not two.
    out.push({ id: 'noagent', color: C.orange, title: 'No agent connected', detail: s.pending ? `${s.pending.label} starts once connected` : 'Connect it to run skills and fix findings.', action: connectAs('Connect') })
  }
  const failed = !s.run && s.runResult?.failed.length ? s.runResult.failed : []
  if (failed.length) {
    out.push({ id: 'failed', color: C.red, title: failed.length === 1 ? skillName(s, failed[0]) : `${failed.length} skills`, detail: s.runResult?.reason ? `Failed · ${s.runResult.reason}` : 'Failed. Your agent didn’t say why.', action: { label: 'Retry', onClick: retryFailed }, dismiss: () => d({ type: 'clearResult' }) })
  }
  const fixes = visibleFindings(s).filter((f) => f.fixError && f.status === 'open')
  if (fixes.length) {
    out.push({
      id: 'fixes',
      color: C.red,
      title: fixes.length === 1 ? `Couldn’t fix ${fixes[0].message.toLowerCase()}` : `${fixes.length} fixes didn’t land`,
      detail: fixes.length === 1 ? fixes[0].fixError : 'Open one to see why',
      action: s.agent ? { label: 'Try again', onClick: () => fixes.forEach((f) => fix(f.id)) } : undefined,
      dismiss: () => d({ type: 'clearFixErrors' }),
    })
  }
  return out
}

function AlertCard({ a }: { a: Alert }) {
  return (
    <div style={{ position: 'relative', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: SP.part, borderRadius: R.row, background: C.fill, padding: SP.item }}>
      <span style={{ ...T.control, minWidth: 0 }}>
        <span style={{ display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          <Status color={a.color}>{a.title}</Status>
        </span>
        {/* Allowed a second line: the detail is usually the part you need. */}
        <span style={{ display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: 2, overflow: 'hidden', color: C.text3 }}>{a.detail}</span>
      </span>
      <span style={{ display: 'flex', alignItems: 'center', gap: SP.part, flexShrink: 0 }}>
        {a.action &&
          (a.action.primary ? (
            // As wide as its words.
            <Btn kind="primary" disabled={a.action.busy} onClick={a.action.onClick}>
              <Hold>{a.action.label}</Hold>
            </Btn>
          ) : (
            // Glass like Dismiss beside it: both are buttons, side by side.
            <Btn disabled={a.action.busy} onClick={a.action.onClick}>
              <Hold>{a.action.label}</Hold>
            </Btn>
          ))}
        {a.dismiss && (
          <Btn icon label="Dismiss" title="Dismiss" onClick={a.dismiss}>
            {I.close(14)}
          </Btn>
        )}
      </span>
    </div>
  )
}

/**
 * Alerts sit between the list and the footer, outside the scroll: one arriving
 * or leaving never pushes the rows you're reading, and it can't scroll away.
 */
function Alerts({ still }: { still?: boolean }) {
  const list = useAlerts()
  const [i, setI] = useState(0)
  // Alerts already there when the panel opens come with it: only one that
  // arrives later (or a new one in front) animates, and never from the keyboard.
  const born = useRef<{ had: boolean; top?: string }>({ had: list.length > 0, top: list[0]?.id })
  if (!list.length) return null
  const at = Math.min(i, list.length - 1)
  const top = list[at]
  return (
    <div style={{ position: 'relative', flex: '0 0 auto', padding: still ? '0 12px 12px 8px' : '0 12px 12px', // The room opens first (the panel's height, 250ms); the alert follows 50ms behind.
      animation: still || born.current.had || input.key ? undefined : `ov-section-in 200ms ${EASE_OUT} 50ms backwards` }}>
      <div key={top.id} style={{ animation: top.id === born.current.top || input.key ? undefined : `ov-section-in ${M.sectionMs}ms ${EASE_OUT}` }}>
        <AlertCard a={top} />
      </div>
      {/* Page dots in the space under the platter, so more alerts take no room. */}
      {list.length > 1 && (
        <div role="tablist" aria-label="Alerts" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 12, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 2 }}>
          {list.map((a, k) => (
            <button key={a.id} role="tab" aria-selected={k === at} aria-label={`Alert ${k + 1} of ${list.length}`} onClick={() => setI(k)} style={{ width: 12, height: 12, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <span style={{ width: 5, height: 5, borderRadius: '50%', background: k === at ? C.text2 : C.track, transition: 'background .15s ease' }} />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function UndoNote() {
  const { s, d } = useOv()
  const f = s.undo && s.findings.find((x) => x.id === s.undo!.id)
  if (!f) return null
  return (
    <span style={{ ...T.meta, color: C.text3, display: 'flex', gap: SP.item }}>
      Dismissed
      <button data-hit onClick={() => d({ type: 'undo' })} style={{ ...T.meta, ...LINK }} title="Undo (⌘Z)">
        Undo
      </button>
    </span>
  )
}

const FADE_IN = `ov-section-in ${200 * SLOW}ms ${EASE_OUT}`

export function FindingsSection() {
  const { s } = useOv()
  const groups = useGrouped()
  const total = groups.reduce((a, g) => a + g.items.length, 0)
  // One view taking over from another (a run starting, ending, landing) fades in under the same header.
  const view = s.size === 'expanded' && total > 0 ? 'expanded' : total === 0 ? 'clear' : 'list'
  const was = useRef(view)
  const swapped = useRef(false)
  if (was.current !== view) {
    was.current = view
    swapped.current = !input.key
  }
  // The whole page hands over (checking → the first findings), so the panel never swaps in one frame.
  return (
    <Handover k={view} style={{ flex: '1 1 auto', minHeight: 0, display: 'flex', flexDirection: 'column' }}>
      {view === 'expanded' ? <FindingsExpanded swapped={swapped.current} /> : view === 'clear' ? <FindingsClear swapped={swapped.current} /> : <FindingsList swapped={swapped.current} />}
    </Handover>
  )
}

function FindingsClear({ swapped }: { swapped?: boolean }) {
  const { s, d, askRun, retryFailed, connect } = useOv()
  const ext = useExt()
  const said = ext?.useSays()
  const last = rerunTarget(s)
  const [fadeIn] = useState(swapped ? FADE_IN : undefined)
  const { run, runResult } = s
  const skills = () => d({ type: 'section', section: 'skills' })
  const setup = () => d({ type: 'open', section: 'settings', sub: { kind: 'setup' } })
  // Keyed by what each button does: a new one crosses over with the words, the same one stays put.
  // Connect, Reconnect and Try again are one button, so its own label change (Hold) carries on.
  const rerun = last ? (
    <EmptyBtn key={`run ${last.id}`} onClick={() => askRun(last.id)} icon={I.play(10)} ink={2}>
      Run {last.name}
    </EmptyBtn>
  ) : (
    <EmptyBtn key="choose" onClick={skills}>Choose a skill</EmptyBtn>
  )
  const retryConnect = (label: string) => (
    <EmptyBtn key="connect" onClick={connect} disabled={s.agentConnecting}>
      <Hold>{s.agentConnecting ? 'Connecting…' : label}</Hold>
    </EmptyBtn>
  )
  const queued = !!run && run.statuses.length > 0 && run.statuses.every((x) => x === 'queued') && !!s.link?.agent
  const page = (scene: SceneId, title: string, sub: string, button: ReactNode, full?: string) => ({ scene, title, sub, button, full })
  // This screen says what went wrong itself, so no alert under it repeats that
  // and makes the panel taller.
  const now = () => {
    if (run) {
      // A real agent starts when it's asked to, not when Run is pressed.
      if (queued) return page('running', 'Waiting for your agent', 'Ask it to check Balloon to start the run.', null)
      return page('running', 'Checking this page', `Running ${run.label} on this page.`, null)
    }
    if (s.agentError) {
      const long = s.agentError.length > 44
      return page('noagent', 'Agent didn’t connect', long ? 'Set up Balloon in your agent to connect.' : `${s.agentError.replace(/\.$/, '')}.`, long ? <EmptyBtn key="setup" onClick={setup}>Set up your agent</EmptyBtn> : retryConnect('Try again'), s.agentError)
    }
    if (!s.agent) {
      if (s.pending) return page('noagent', 'No agent connected', `Connect one to run ${s.pending.label}.`, retryConnect('Connect'))
      if (runResult?.stopped === 'agent') return page('noagent', 'Agent disconnected', 'Reconnect it to finish checking the page.', retryConnect('Reconnect'))
      return page('noagent', 'No agent connected', 'Connect your coding agent to run skills.', <EmptyBtn key="setup" onClick={setup}>Set up your agent</EmptyBtn>)
    }
    if (runResult && !runResult.added && runResult.failed.length)
      return page('failed', 'The last run failed', runResult.reason ? `${runResult.reason.replace(/\.$/, '')}.` : 'Your agent didn’t say why. Try it again.', <EmptyBtn key="retry" onClick={retryFailed}>Try again</EmptyBtn>)
    if (runResult && !runResult.added && runResult.stopped) return page('stopped', 'The run was stopped', 'Run it again to check the whole page.', rerun)
    // "No open issues" only once something has looked.
    if (looked(s)) return page('clear', 'No open issues', 'Run a skill again after your next change.', rerun)
    if (!s.skills.length) return page('first', 'No skills installed', 'Add one to start checking this page.', <EmptyBtn key="add" onClick={skills}>Add skills</EmptyBtn>)
    return page('first', 'No skill has run yet', 'Run one to pin issues on this page.', rerun)
  }
  const { scene, title, sub, button, full } = said ? { ...said.empty, full: undefined } : now()
  return (
    <Body>
      {/* Stop is where the list has it, so the first finding landing doesn't move it from under the pointer. */}
      <Header textRight={!!s.undo && !run} right={run ? <RunButton /> : s.undo ? <UndoNote /> : undefined}>{ext?.words.many ?? 'Findings'}</Header>
      <Empty fadeIn={fadeIn} scene={scene} progress={run ? blown(run) : 0} waiting={queued} title={title} sub={sub} full={full}>
        {button}
      </Empty>
    </Body>
  )
}

/**
 * Words that change where they stand. The old and the new share one place and
 * cross over in it, so there's never a gap and nothing around them moves.
 */
function Swap({ id, children }: { id: string; children: ReactNode }) {
  const [now, setNow] = useState<{ id: string; was?: { id: string; words: ReactNode }; words: ReactNode }>({ id, words: children })
  if (now.id !== id) setNow({ id, words: children, was: input.key ? undefined : { id: now.id, words: now.words } })
  const { was } = now
  const place = { ...ONE_LINE, gridArea: '1 / 1', maxWidth: undefined, minWidth: 0 }
  return (
    <span style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', height: 18 }}>
      {was && (
        <span key={`${was.id}-was`} aria-hidden style={{ ...place, animation: `ov-section-out 120ms ${EASE_OUT} forwards` }} onAnimationEnd={() => setNow((n) => (n.was === was ? { ...n, was: undefined } : n))}>
          {was.words}
        </span>
      )}
      <span key={id} style={{ ...place, animation: was ? `ov-section-in 180ms ${EASE_OUT} 40ms backwards` : undefined }}>
        {children}
      </span>
    </span>
  )
}

/** How full the run's balloon is: a skill that's running counts for most of itself, since it can't say how far it is. */
function blown(run: NonNullable<ReturnType<typeof useOv>['s']['run']>) {
  const done = run.statuses.filter((x) => x === 'done' || x === 'failed').length
  return Math.min(1, (done + (done < run.statuses.length ? 0.6 : 0)) / run.statuses.length)
}

/** "web-design-guidelines · Card changes instantly · article.card" */
function metaFor(f: Finding, compact?: boolean) {
  return [f.sourceName, f.detail, compact ? null : f.label].filter(Boolean).join(' · ')
}

function FindingRow({ f, hue, selected, compact, onClick }: { f: Finding; hue: string; selected: boolean; compact?: boolean; onClick: () => void }) {
  const ext = useExt()
  const [h, setH] = useState(false)
  // A row that goes away under the pointer takes its pin's outline with it.
  useEffect(() => () => void (hover.get() === f.id && hover.set(null)), [f.id])
  const elapsed = Date.now() - f.createdAt
  // Review frames show a state at rest, not the moment a finding arrived.
  const fresh = !FRAME && elapsed < M.freshMs
  const stale = !!f.age
  return (
    <div
      role="button"
      tabIndex={0}
      data-finding-row={f.id}
      aria-label={`${f.n}. ${f.message}`}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return
        e.preventDefault()
        onClick()
      }}
      {...enterLeave(
        () => {
          setH(true)
          hover.set(f.id)
        },
        () => {
          setH(false)
          if (hover.get() === f.id) hover.set(null)
        },
      )}
      style={{
        display: 'flex',
        gap: SP.part,
        alignItems: 'flex-start',
        padding: SP.item,
        borderRadius: R.row,
        cursor: 'pointer',
        // Selected, new and hovered rows can sit side by side: keep them apart.
        marginBottom: SP.line,
        background: selected ? C.selected : h ? C.hover : 'transparent',
        transition: 'background .12s ease',
        // A brief glow (the fold settles it in). backwards, not both: a held
        // end frame would pin the background and kill hover.
        animation: fresh ? `ov-fresh ${M.freshMs}ms ease ${-elapsed}ms backwards` : undefined,
      }}
    >
      {/* No badge: the number leads the title in its severity (or skill) hue,
          and a short wash carries that hue into the words. Being fixed: the pin
          spins and the notch says so; the row stays still. Old or done: it
          steps down; the text stays readable. */}
      <div style={{ minWidth: 0, flex: 1 }}>
        {(() => {
          const mark = f.status === 'fixed' ? C.green : hue
          const ink = stale || f.status === 'fixed' ? C.text2 : C.text
          return (
            <div
              style={{
                whiteSpace: compact ? 'nowrap' : 'normal',
                // Wrapped titles hang under the words, not the number.
                paddingLeft: 22,
                textIndent: -22,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                backgroundImage: `linear-gradient(90deg, color-mix(in srgb, ${inkOf(mark)} 73%, ${ink}) 0, ${ink} 140px)`,
                WebkitBackgroundClip: 'text',
                backgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                color: ink,
              }}
            >
              <span style={{ ...TAB, display: 'inline-block', minWidth: 16, marginRight: 6, textIndent: 0, WebkitTextFillColor: stale || f.status === 'fixed' ? `color-mix(in srgb, ${inkOf(mark)} 80%, ${ink})` : inkOf(mark) }}>{f.n}</span>
              <span style={{ textDecorationLine: f.status === 'fixed' && !ext ? 'line-through' : 'none', textDecorationColor: C.text3 }}>{f.message}</span>
            </div>
          )
        })()}
        <Sub style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', paddingLeft: 22 }}>
          {/* One meta line: the skill, its evidence, then where. */}
          {f.fixError && <span style={{ color: C.text2 }}>{ext?.words.failed ?? 'Couldn’t fix'} · </span>}
          {f.status !== 'fixed' && elementGone(f) ? [f.sourceName, 'Not on the page any more'].filter(Boolean).join(' · ') : metaFor(f, compact)}
          {f.age ? ` · ${f.age}` : ''}
        </Sub>
      </div>
    </div>
  )
}

function FindingsFooter() {
  const { s, d, fixAll, copyText } = useOv()
  const [flash, setFlash] = useState<'copy' | 'fix' | 'fail' | null>(null)
  const open = visibleFindings(s).filter((f) => f.status === 'open')
  const doFlash = (k: 'copy' | 'fix' | 'fail') => {
    setFlash(k)
    setTimeout(() => setFlash(null), 1400)
  }
  // New findings can land below the fold: say how many, and jump to them.
  const added = s.run ? s.run.added : s.runResult ? s.runResult.added : null
  // Stopped by you. An agent dropping out has its own alert.
  const stopped = !s.run && s.runResult?.stopped === 'you'
  const jump = () => {
    const first = groupFindings(s).flatMap((g) => g.items).find((f) => isFromLastRun(s, f))
    if (first) ovQuery(`[data-overlay="panel"] [data-finding-row="${CSS.escape(first.id)}"]`)?.scrollIntoView({ block: 'center', behavior: reduced() || input.key ? 'instant' : 'smooth' })
  }
  return (
    <>
      {s.undo ? (
        <UndoNote />
      ) : (
        <span style={{ ...T.meta, color: C.text3, display: 'flex', gap: 6, ...TAB }}>
          {stopped && <span>Stopped{added ? ' ·' : ''}</span>}
          {added ? (
            <button data-hit onClick={jump} style={{ ...T.meta, ...LINK, ...TAB }}>
              {added} new
            </button>
          ) : added === 0 && !s.run && !stopped && !s.runResult?.failed.length ? (
            'Nothing new'
          ) : null}
        </span>
      )}
      <span style={{ display: 'flex', gap: SP.item }}>
        {/* The list as text is the rarer wish: an icon, so Fix all stands alone. With no agent, Copy prompts says it all. */}
        {s.agent && <Btn icon kind="quiet" label="Copy list" title={flash === 'copy' ? 'Copied' : flash === 'fail' ? 'Copy failed' : 'Copy list'}
          onClick={async () => {
            const ok = await copyText(open.map((f) => `${f.n}. ${f.message}${f.detail ? ` (${f.detail})` : ''} · ${f.label} · ${f.sourceName}`).join('\n'))
            doFlash(ok ? 'copy' : 'fail')
          }}
        >
          {/* Each icon sharpens in through 2px of blur (150ms), like Fix's check. */}
          <span key={flash ?? 'idle'} style={{ display: 'flex', animation: flash ? `ov-blur-in ${150 * SLOW}ms ${EASE_OUT}` : undefined }}>
            {flash === 'copy' ? I.check(14) : flash === 'fail' ? I.close(14) : I.copy(14)}
          </span>
        </Btn>}
        <Btn
          // One primary per view: the open finding's Fix (expanded), or Connect (no agent).
          kind={s.size === 'expanded' ? 'quiet' : s.agent ? 'primary' : 'secondary'}
          style={s.size === 'expanded' ? { color: C.text, marginRight: 4 } : undefined}
          disabled={open.length === 0}
          onClick={async () => {
            if (!s.agent) {
              const ok = await copyText(open.map(promptFor).join('\n\n'))
              doFlash(ok ? 'fix' : 'fail')
              return
            }
            if (open.length > 1) d({ type: 'ask', ask: { what: 'fixAll' } })
            else fixAll()
          }}
        >
          <Hold>{s.agent ? 'Fix all' : flash === 'fix' ? 'Copied' : flash === 'fail' ? 'Copy failed' : 'Copy prompts'}</Hold>
        </Btn>
      </span>
    </>
  )
}

type Group = ReturnType<typeof useGrouped>[number]

/** Groups and rows fold in and out, so the rest of the list glides into place. */
function FindingGroups({ groups, compact, flush, selectedId, onRow }: { groups: Group[]; compact?: boolean; flush?: boolean; selectedId: string | null; onRow: (f: Finding) => void }) {
  const shown = useWithLeaving(groups.map((g) => ({ ...g, id: g.label })))
  // The first findings, or several groups at once: they fade in where they'll stay,
  // and the panel grows once. Folding them all open would throw the header up in a frame or two.
  const had = useRef(groups.length > 0)
  const atOnce = !had.current || shown.filter((g) => g.arriving).length > 1
  useLayoutEffect(() => {
    had.current = groups.length > 0
  })
  return (
    <>
      {shown.map(({ item: g, leaving, arriving }, i) => (
        <Fold key={g.id} leaving={leaving} arriving={arriving} fade={arriving && (atOnce || g.items.length > 2)}>
          <GroupLabel style={flush && i === 0 ? { marginTop: 0 } : undefined}>
            {g.label}
            {/* The count, plain, a step brighter than the label. */}
            <span style={{ marginLeft: 6, color: C.text2 }}>{g.open}</span>
          </GroupLabel>
          <FindingRows items={g.items} compact={compact} selectedId={selectedId} onRow={onRow} />
        </Fold>
      ))}
    </>
  )
}

/** Rows drawn with the panel's first frame; the rest follow in the background. */
const FIRST_ROWS = 12

function FindingRows({ items, compact, selectedId, onRow }: { items: Finding[]; compact?: boolean; selectedId: string | null; onRow: (f: Finding) => void }) {
  const rows = useWithLeaving(items)
  const atOnce = rows.filter((r) => r.arriving).length > 2
  const { s } = useOv()
  // A long list opens with what fits on screen; the rest render once the
  // panel's open or size morph (300ms) has played, as interruptible work, so
  // they never cost a frame of it.
  const [all, setAll] = useState(items.length <= FIRST_ROWS)
  useEffect(() => {
    if (all) return
    const id = window.setTimeout(() => startTransition(() => setAll(true)), 320)
    return () => clearTimeout(id)
  }, [all])
  return (
    <>
      {(all ? rows : rows.slice(0, FIRST_ROWS)).map(({ item: f, leaving, arriving }) => (
        <Fold key={f.id} leaving={leaving} arriving={arriving} fade={arriving && atOnce}>
          <FindingRow f={f} hue={nodeColor(f, s.settings.skillColors)} compact={compact} selected={selectedId === f.id} onClick={() => onRow(f)} />
        </Fold>
      ))}
    </>
  )
}

/** Findings from other pages: listed under their page, opened by going there. */
function OtherPages({ compact }: { compact?: boolean }) {
  const { s } = useOv()
  return (
    <>
      {otherPages(s).map(([route, fs]) => (
        <div key={route}>
          <GroupLabel
            right={
              <a href={route} style={{ ...T.meta, ...LINK }}>
                Open
              </a>
            }
          >
            On {route} · {fs.length}
          </GroupLabel>
          {fs.map((f) => (
            <FindingRow key={f.id} f={f} hue={nodeColor(f, s.settings.skillColors)} compact={compact} selected={false} onClick={() => window.location.assign(route)} />
          ))}
        </div>
      ))}
    </>
  )
}

const NONE: { id: string }[] = []
/**
 * The loading row. It stands where the first finding will land, so when one
 * does it cross-fades into it in place; while the run goes on, another waits
 * under the list. When the run ends it fades out.
 */
function Scanning({ first, shown, compact, swapped }: { first?: boolean; shown: boolean; compact?: boolean; swapped?: boolean }) {
  const { s } = useOv()
  const on = !!s.run && shown
  const rows = useWithLeaving(useMemo(() => (on ? [{ id: 'loading' }] : NONE), [on]))
  return rows.map(({ item, leaving, arriving }) => (
    // Out of the flow as it leaves the top, so the findings take its place at once.
    <div key={item.id} data-scanning style={first && leaving ? { position: 'absolute' } : undefined}>
      <Fold fade leaving={leaving} arriving={arriving || swapped}>
        {compact ? (
          <Skeleton w1={110} w2={70} inset={22} />
        ) : (
          <div style={{ opacity: 0.6 }}>
            <Skeleton inset={22} />
          </div>
        )}
      </Fold>
    </div>
  ))
}

function FindingsList({ swapped }: { swapped?: boolean }) {
  const { s, scrollToFinding } = useOv()
  const ext = useExt()
  const groups = useGrouped()

  return (
    <Body notice={<Alerts />} footer={ext ? <ext.Footer /> : <FindingsFooter />}>
      <Header right={<RunButton />}>{ext?.words.many ?? 'Findings'}</Header>
      <Scanning first shown={!groups.length} swapped={swapped} />
      <FindingGroups groups={groups} selectedId={s.popupId} onRow={(f) => scrollToFinding(f.id)} />
      <OtherPages />
      <Scanning shown={groups.length > 0} />
    </Body>
  )
}

function FindingsExpanded({ swapped }: { swapped?: boolean }) {
  const { s, d } = useOv()
  const groups = useGrouped()
  const flat = groups.flatMap((g) => g.items)
  const [fadeIn] = useState(swapped ? FADE_IN : undefined)
  const sel = flat.find((f) => f.id === s.selectedId) ?? flat[0]
  useEffect(() => {
    if (sel && sel.id !== s.selectedId) d({ type: 'select', id: sel.id })
  }, [sel, s.selectedId, d])
  const listFade = useScrollFade()
  // Arrow keys can move past the visible list: keep the selected row in view.
  useEffect(() => {
    if (!sel) return
    ovQuery(`[data-overlay="panel"] [data-finding-row="${CSS.escape(sel.id)}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [sel?.id])
  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
      {/* Header spans both panes so the Run button isn't squeezed into the list column. */}
      <div style={{ padding: '12px 12px 0' }}>
        <Header right={<RunButton />}>Findings</Header>
      </div>
      <div style={{ flex: '1 1 auto', minHeight: 0, display: 'flex', animation: fadeIn }}>
        {/* Each column ends in its own actions: the list's on the left, this finding's on the right. */}
        <div style={{ width: 260, flex: '0 0 260px', minHeight: 0, display: 'flex', flexDirection: 'column', boxShadow: `inset -1px 0 0 ${C.hairline}` }}>
        <div ref={listFade.ref} style={{ flex: '1 1 auto', minHeight: 0, overflowY: 'auto', padding: '0 12px 12px', ...listFade.style }}>
          <FindingGroups groups={groups} compact flush selectedId={sel?.id ?? null} onRow={(f) => d({ type: 'select', id: f.id })} />
          <OtherPages compact />
          <Scanning shown compact />
        </div>
        <Foot>
          <FindingsFooter />
        </Foot>
        </div>
        <div style={{ flex: 1, minWidth: 0, minHeight: 0 }}>
          {sel && (
            <div key={sel.id} style={{ height: '100%' }}>
              {/* After Dismiss, keep your place: select the next finding, not the first. */}
              <FindingCard f={sel} variant="detail" notice={<Alerts still />} onDone={() => d({ type: 'select', id: (flat[flat.indexOf(sel) + 1] ?? flat[flat.indexOf(sel) - 1])?.id ?? null })} />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

/** What the chosen mode does, under its control. */
const MODE_HINT: Record<SkillMode, string> = {
  flag: 'Marks the spot without suggesting a change.',
  comment: 'Suggests a change. You choose what to fix.',
  fix: 'Your agent fixes what it finds during a run.',
}

const COLOR_NAME: Record<SkillColor, string> = { cyan: 'Cyan', indigo: 'Indigo', magenta: 'Magenta' }

/**
 * The skill's pin colour: severity's (red, orange, yellow) or one of its own.
 * One ring travels to the pick, like the tabs' background: 200ms ease-in-out
 * on transform, as a CSS transition, so a second pick mid-way turns round from
 * where it is. Placed without motion on first paint, from the keyboard and
 * under Reduce Motion.
 */
// Agentation's sizes: a 20px dot, a 24px ring with a 2px stroke, and the
// chosen dot drawn at 83% inside it. Slots are 26px edge to edge: 6px between dots.
const SWATCH = 26
const RING = 24
const DOT = 20
function SkillColorPick({ value, onChange }: { value?: SkillColor; onChange: (c: SkillColor | undefined) => void }) {
  const opts: [SkillColor | undefined, string, string][] = [
    [undefined, 'By severity', `conic-gradient(${C.red} 0 120deg, ${C.orange} 0 240deg, ${C.yellow} 0)`],
    ...(Object.keys(SKILL_HUE) as SkillColor[]).map((c): [SkillColor, string, string] => [c, COLOR_NAME[c], SKILL_HUE[c]]),
  ]
  const at = Math.max(0, opts.findIndex(([c]) => c === value))
  const ring = useRef<HTMLSpanElement>(null)
  const placed = useRef(false)
  useLayoutEffect(() => {
    const r = ring.current
    if (!r) return
    r.style.transition = placed.current && !input.key && !reduced() ? `transform ${200 * SLOW}ms ${EIO}` : 'none'
    r.style.transform = `translateX(${at * SWATCH}px)`
    placed.current = true
  }, [at])
  return (
    <div role="radiogroup" aria-label="Pin colour" style={{ position: 'relative', display: 'flex', flexShrink: 0 }}>
      <span ref={ring} aria-hidden style={{ position: 'absolute', left: (SWATCH - RING) / 2, top: '50%', marginTop: -RING / 2, width: RING, height: RING, borderRadius: '50%', boxShadow: `inset 0 0 0 2px ${C.text}`, pointerEvents: 'none' }} />
      {opts.map(([c, name, fill], i) => (
        <button key={name} data-swatch role="radio" aria-checked={i === at} aria-label={name} title={name} onClick={() => onChange(c)}
          style={{ width: SWATCH, height: SWATCH, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '50%' }}>
          <span aria-hidden data-rm-still style={{ width: DOT, height: DOT, borderRadius: '50%', background: fill, scale: i === at ? '.83' : '1', transition: `scale ${200 * SLOW}ms ${EIO}` }} />
        </button>
      ))}
    </div>
  )
}

// ── Skills ───────────────────────────────────────────────────────────────────

function highlight(text: string, q: string) {
  if (!q) return text
  const i = text.toLowerCase().indexOf(q.toLowerCase())
  if (i < 0) return text
  return (
    <>
      {text.slice(0, i)}
      <b style={{ fontWeight: 500, color: C.text, background: C.fill2, borderRadius: 3 }}>{text.slice(i, i + q.length)}</b>
      {text.slice(i + q.length)}
    </>
  )
}

function SearchField({ value, onChange, placeholder, label = 'Search skills', disabled, onFocus, onArrowDown, inputRef }: { value: string; onChange: (v: string) => void; placeholder: string; label?: string; disabled?: boolean; onFocus?: () => void; onArrowDown?: () => void; inputRef?: React.Ref<HTMLInputElement> }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, height: 32, borderRadius: R.row, background: C.fill, padding: '0 8px', margin: `0 0 ${SP.item}px`, color: C.text3, opacity: disabled ? 0.5 : 1 }}>
      {I.search(14)}
      <input
        ref={inputRef}
        disabled={disabled}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={onFocus}
        spellCheck={false}
        autoComplete="off"
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' && onArrowDown) {
            e.preventDefault()
            onArrowDown()
          }
          if (e.key === 'Escape' && value) {
            e.stopPropagation()
            onChange('')
          }
        }}
        placeholder={placeholder}
        aria-label={label}
        style={{ flex: 1, minWidth: 0, background: 'transparent', border: 0, outline: 'none', ...T.control, color: C.text }}
      />
      {/* Clear lives in the field, where the words are. Always in the layout, so typing the first letter moves nothing. */}
      <button
        type="button"
        aria-label="Clear search"
        title="Clear (Esc)"
        tabIndex={value ? 0 : -1}
        onClick={(e) => {
          onChange('')
          ;(e.currentTarget.previousElementSibling as HTMLInputElement | null)?.focus()
        }}
        style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 20, height: 20, margin: '0 -4px 0 0', borderRadius: '50%', color: C.text3, opacity: value ? 1 : 0, pointerEvents: value ? undefined : 'none', transition: `opacity .12s ease, ${PRESS}` }}
      >
        {I.close(14)}
      </button>
    </div>
  )
}


// ── skills.sh ────────────────────────────────────────────────────────────────

/** early: the rows are a stand-in for this query (the local index or a cached prefix) until skills.sh answers. */
type RegState = { q: string; results: RegistrySkill[] | null; loading: boolean; error?: RegistryError; stale?: boolean; early?: boolean }

/**
 * skills.sh's answer, without moving what's already on screen: the rows shown
 * keep their places (with skills.sh's numbers), and what's new goes under them.
 */
function settle(shown: RegistrySkill[], answer: RegistrySkill[]) {
  const fresh = new Map(answer.map((k) => [k.id, k]))
  const kept = shown.map((k) => fresh.get(k.id) ?? k)
  const have = new Set(kept.map((k) => k.id))
  return [...kept, ...answer.filter((k) => !have.has(k.id))].slice(0, 30)
}

/** skills.sh results for q: instant from cache or a narrowed prefix, then fresh. */
function useRegistry(raw: string) {
  const q = normQuery(raw)
  const [st, setSt] = useState<RegState>({ q: '', results: null, loading: false })
  const [nonce, setNonce] = useState(0)
  useEffect(() => {
    if (q.length < 2) {
      setSt({ q, results: null, loading: false })
      return
    }
    const instant = peek(q)
    if (fresh(q)) {
      setSt({ q, results: instant, loading: false })
      return
    }
    setSt((prev) => ({ q, results: instant ?? (prev.q && q.toLowerCase().startsWith(prev.q.toLowerCase()) ? prev.results : null), loading: true, early: !!instant?.length }))
    let live = true
    // Short debounce: a cached prefix already covers the gap between keys.
    const t = setTimeout(() => {
      searchRegistry(q).then((r) => {
        if (!live) return
        if ('results' in r)
          setSt((prev) => {
            if (!(prev.q === q && prev.early && prev.results?.length)) return { q, results: r.results, loading: false, stale: r.stale }
            const results = settle(prev.results, r.results)
            rememberResults(q, results)
            return { q, results, loading: false, stale: r.stale }
          })
        else setSt((prev) => ({ q, results: r.error.code === 'short' ? null : prev.results && prev.q === q ? prev.results : null, loading: false, error: r.error }))
      })
    }, instant ? 60 : 140)
    return () => {
      live = false
      clearTimeout(t)
    }
  }, [q, nonce])
  // Back online: try again.
  useEffect(() => {
    const on = () => setNonce((n) => n + 1)
    window.addEventListener('online', on)
    return () => window.removeEventListener('online', on)
  }, [])
  return { ...st, retry: () => setNonce((n) => n + 1) }
}

const ERROR_TEXT: Record<RegistryError['code'], string> = {
  offline: 'You’re offline',
  rate: 'skills.sh is busy',
  down: 'skills.sh isn’t answering',
  network: 'Couldn’t reach skills.sh',
  timeout: 'skills.sh is slow to answer',
  bad: 'skills.sh didn’t accept that search',
  short: '',
}

/** Install from skills.sh: through your agent's Overlay server, else copy the command. */
function useRegistryInstall(k: RegistrySkill, installed: boolean) {
  const { s, d, copyText, rescanSkills } = useOv()
  const [st, setSt] = useState<'idle' | 'installing' | 'done' | 'copied' | 'failed'>('idle')
  const [err, setErr] = useState('')
  const server = !!s.link && k.installable
  const act = async (e?: React.MouseEvent) => {
    e?.stopPropagation()
    if (!server) {
      if (await copyText(installCommand(k))) {
        setSt('copied')
        setTimeout(() => setSt('idle'), 1600)
      }
      return
    }
    setSt('installing')
    setErr('')
    const r = await installFromRegistry(k)
    if (r?.ok) {
      setSt('done')
      await rescanSkills()
      d({ type: 'skill', id: k.name, patch: { tag: 'new' } })
    } else if (r === null) {
      setSt('failed')
      setErr('Your agent’s Balloon server isn’t running')
    } else {
      setSt('failed')
      setErr(r.error ?? 'Install failed')
    }
  }
  return { st, err, server, act, have: installed || st === 'done' }
}

function RegistryRow({ k, q, first, installed }: { k: RegistrySkill; q: string; first?: boolean; installed: boolean }) {
  const { d } = useOv()
  const { st, err, server, act, have } = useRegistryInstall(k, installed)
  return (
    // Opens the skill's page here in the panel; skills.sh is a link from there.
    <Row first={first} onClick={() => d({ type: 'sub', sub: { kind: 'registry', skill: k } })}>
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', minWidth: 0 }}>
          <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{highlight(k.name, q)}</span>
          {have && <Tag kind="muted">Installed</Tag>}
        </div>
        <Sub style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: st === 'failed' ? C.red : undefined }}>
          {st === 'failed' ? err : (
            <>
              {/* The count first: a long source cuts off, the number never does. */}
              {formatInstalls(k.installs)} installs · {k.source}
            </>
          )}
        </Sub>
      </div>
      <span style={{ display: 'flex', gap: SP.block, alignItems: 'center', flexShrink: 0 }}>
        {!have && (server ? (
            <Btn kind="quiet" label={`Install ${k.name}`} disabled={st === 'installing'} onClick={act}>
              {st === 'installing' ? 'Installing…' : st === 'failed' ? 'Retry' : 'Install'}
            </Btn>
          ) : (
            // Icon only, like every other copy: it turns into a check once copied.
            <Btn icon kind="quiet" label={`Copy the install command for ${k.name}`} title={st === 'copied' ? 'Copied' : 'Copy install command'} style={{ color: st === 'copied' ? C.green : C.text2 }} onClick={act}>
              {st === 'copied' ? I.check(14) : I.copy(14)}
            </Btn>
          ))}
      </span>
    </Row>
  )
}

/**
 * A skill on skills.sh, read here: what it does (its SKILL.md description),
 * what's inside (its sections), how many use it, and Install. skills.sh is
 * one row at the bottom for anyone who wants the full page.
 */
export function RegistryDetail({ k }: { k: RegistrySkill }) {
  const { s, d } = useOv()
  const mine = s.skills.find((x) => x.name.toLowerCase() === k.name.toLowerCase())
  const { st, err, server, act, have } = useRegistryInstall(k, !!mine)
  const [info, setInfo] = useState<SkillInfoResult | null>(() => {
    const hit = peekInfo(k)
    return hit ? { info: hit } : null
  })
  useEffect(() => {
    if (info) return
    let live = true
    fetchSkillInfo(k).then((r) => live && setInfo(r))
    return () => {
      live = false
    }
  }, [k.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const back = () => d({ type: 'sub', sub: null })
  const got = info && 'info' in info ? info.info : null
  const installed = s.skills.find((x) => x.name.toLowerCase() === k.name.toLowerCase())
  return (
    <Body
      footer={
        <>
          <span style={{ ...T.meta, color: st === 'failed' ? C.red : C.text3, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {st === 'failed' ? err : have ? 'Installed' : server ? '' : 'Run it in your terminal to install'}
          </span>
          {have ? (
            installed && (
              <Btn kind="secondary" onClick={() => d({ type: 'open', section: 'skills', sub: { kind: 'skill', id: installed.id } })}>
                Open in Skills
              </Btn>
            )
          ) : server ? (
            <Btn kind="primary" disabled={st === 'installing'} onClick={() => act()}>
              <Hold>{st === 'installing' ? 'Installing…' : st === 'failed' ? 'Retry' : 'Install'}</Hold>
            </Btn>
          ) : (
            <Btn kind="primary" onClick={() => act()}>
              <Hold lead={st === 'copied' ? I.check(14) : I.copy(14)}>{st === 'copied' ? 'Copied' : 'Copy command'}</Hold>
            </Btn>
          )}
        </>
      }
    >
      <Header>
        <BackTitle onBack={back}>
          <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{k.name}</span>
        </BackTitle>
      </Header>
      <Handover k={info ? 'info' : 'loading'} grow>
      {!info ? (
        <div style={{ marginTop: -SP.item, marginBottom: SP.part - SP.item }}>
          <Skeleton w1={240} w2={160} />
        </div>
      ) : got?.description ? (
        <div style={{ animation: input.key ? undefined : `ov-section-in 150ms ${EASE_OUT} both` }}>
          <Desc>{got.description}</Desc>
        </div>
      ) : (
        <Desc>
          <Status color={C.orange} ink={C.text2}>Couldn’t load what it does.</Status>
        </Desc>
      )}
      </Handover>
      <Row first>
        <span>Installs</span>
        <span style={{ ...T.meta, color: C.text2, ...TAB }}>{formatInstalls(k.installs)}</span>
      </Row>
      <Row>
        <span>Source</span>
        <span style={{ ...T.meta, color: C.text2, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{k.source}</span>
      </Row>
      <Row onClick={() => window.open(k.url, '_blank', 'noopener,noreferrer')}>
        <span>Open on skills.sh</span>
        <span style={{ color: C.icon, display: 'flex' }}>{I.external(14)}</span>
      </Row>
      {/* Lands with the description, through the same handover, not a frame ahead of it. */}
      <Handover k={info ? 'info' : 'loading'} grow>
      {got && got.sections.length > 0 && (
        <>
          <GroupLabel>What’s inside</GroupLabel>
          {got.sections.map((t, i) => (
            <Row key={t + i} first={i === 0}>
              <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t}</span>
            </Row>
          ))}
        </>
      )}
      </Handover>
    </Body>
  )
}

function RegistryGroup({ q, onClear }: { q: string; onClear: () => void }) {
  const { s } = useOv()
  const r = useRegistry(q)
  const [more, setMore] = useState(false)
  // Where "Show more" was: rows from here on unfold when you ask for them.
  const [grewFrom, setGrewFrom] = useState<number | null>(null)
  useEffect(() => {
    setMore(false)
    setGrewFrom(null)
  }, [r.q])
  const nq = normQuery(q)
  if (nq.length < 2) return null
  const names = new Set(s.skills.map((k) => k.name.toLowerCase()))
  const list = r.results ?? []
  const shown = more ? list : list.slice(0, 8)
  if (!r.loading && !r.error && r.results && !list.length)
    return (
      <Empty scene="registry" title={<NoMatch q={nq} />} sub="Check the spelling or try a shorter word.">
        <EmptyBtn onClick={onClear}>Clear search</EmptyBtn>
      </Empty>
    )
  return (
    <div>
      <GroupLabel
        style={{ marginTop: 4 }}
        right={
          <span style={{ ...TAB, display: 'flex', alignItems: 'center', gap: 6 }}>
            {r.loading && list.length > 0 && <span style={{ width: 6, height: 6, borderRadius: 3, background: C.text3, animation: 'ov-breathe 1s ease-in-out infinite' }} />}
            {r.results ? list.length : ''}
          </span>
        }
      >
        Results
      </GroupLabel>
      {/* Loading bars hand over to the results (or the error) through a blur, the room gliding to fit. */}
      <Handover k={r.error && !list.length ? 'error' : r.loading && !list.length ? 'loading' : 'list'} grow>
      {r.error && !list.length ? (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: SP.part, padding: SP.item }}>
          <span style={{ ...T.meta, color: C.text3 }}>
            {ERROR_TEXT[r.error.code]}
            {r.error.code === 'rate' && r.error.retryAfter ? ` · try again in ${r.error.retryAfter}s` : ''}
          </span>
          {r.error.code !== 'offline' && <Btn kind="quiet" onClick={r.retry}>Retry</Btn>}
        </div>
      ) : r.loading && !list.length ? (
        <>
          <Skeleton w1={150} w2={110} />
          <Skeleton w1={120} w2={90} />
        </>
      ) : (
        <div style={{ opacity: r.loading ? 0.7 : 1, transition: `opacity 120ms ${EASE_OUT}` }}>
          {shown.map((k, i) => {
            const row = <RegistryRow key={k.id} k={k} q={nq} first={i === 0} installed={names.has(k.name.toLowerCase())} />
            return grewFrom !== null && i >= grewFrom ? <Fold key={k.id} arriving>{row}</Fold> : row
          })}
          {(list.length > shown.length || grewFrom !== null) && (
            <Fold leaving={more}>
              <Row
                onClick={() => {
                  setGrewFrom(shown.length)
                  setMore(true)
                }}
              >
                <span style={{ ...T.control, color: C.text3 }}>Show {Math.max(0, list.length - (grewFrom ?? shown.length))} more</span>
              </Row>
            </Fold>
          )}
          {(r.stale || (r.error && list.length > 0)) && <div style={{ ...T.meta, color: C.text3, padding: '4px 8px' }}>Showing earlier results · {ERROR_TEXT[r.error?.code ?? 'network']}</div>}
        </div>
      )}
      </Handover>
    </div>
  )
}

/** skills.sh in its own tab: search the public registry and install from it. */
export function RegistrySection() {
  const [q, setQ] = useKeep('registry:q', '')
  const listRef = useRef<HTMLDivElement>(null)
  const fade = useScrollFade()
  const inputRef = useRef<HTMLInputElement>(null)
  // Wake the search service as the tab opens, so the first search answers fast.
  useEffect(() => warmRegistry(), [])
  // A tab that only searches: the field is ready to type into. Not inside a
  // /review frame, where it would pull focus from the page around it.
  useEffect(() => {
    if (!FRAME) inputRef.current?.focus({ preventScroll: true })
  }, [])
  // New words, new list: start it from the top.
  const nq = normQuery(q)
  useLayoutEffect(() => {
    if (fade.ref.current) fade.ref.current.scrollTop = 0
  }, [nq]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
      {/* Title and search stay put; only the results scroll. */}
      <div style={{ flex: '0 0 auto', padding: '12px 12px 0' }}>
        <Header>skills.sh</Header>
        <SearchField
          inputRef={inputRef}
          value={q}
          onChange={setQ}
          label="Search skills.sh"
          onArrowDown={() => listRef.current?.querySelector<HTMLElement>('[data-row][tabindex]')?.focus()}
          placeholder="Search skills.sh"
        />
      </div>
      <div ref={fade.ref} data-scroll style={{ flex: '1 1 auto', minHeight: 0, overflowY: 'auto', padding: '0 12px 12px', ...fade.style }}>
        <div ref={listRef} onKeyDown={rowNav}>
          {nq.length < 2 ? (
            <div style={{ ...T.meta, color: C.text3, padding: SP.item }}>{nq.length ? 'Keep typing: 2 letters or more.' : 'Find a skill by name or what it does, then install it here.'}</div>
          ) : (
            <RegistryGroup q={q} onClear={() => { setQ(''); inputRef.current?.focus() }} />
          )}
        </div>
      </div>
    </div>
  )
}

/** ↑↓ move between rows; ↑ on the first row goes back to the search field. */
function rowNav(e: React.KeyboardEvent<HTMLDivElement>) {
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
  const t = e.target as HTMLElement
  if (!t.matches('[data-row][tabindex]')) return
  const rows = [...e.currentTarget.querySelectorAll<HTMLElement>('[data-row][tabindex]')]
  const i = rows.indexOf(t)
  e.preventDefault()
  if (e.key === 'ArrowDown') rows[i + 1]?.focus()
  else if (i > 0) rows[i - 1].focus()
  else e.currentTarget.closest('[data-overlay="panel"]')?.querySelector<HTMLInputElement>('input[aria-label^="Search"]')?.focus()
}

/** What a skill's mode does, in a few words (the row's second line). */
const MODE_NAME = { fix: 'Fixes what it finds', comment: 'Suggests changes', flag: 'Flags issues only' } as const

function SkillRow({ k, first, q, locked }: { k: Skill; first?: boolean; q?: string; locked?: boolean }) {
  const { s, d, askRun, copyText } = useOv()
  const ext = useExt()
  const running = s.run?.skillIds[0] === k.id
  return (
    <Row first={first} onClick={() => d({ type: 'sub', sub: { kind: 'skill', id: k.id } })} style={locked ? { animation: `ov-row-in 200ms ${EASE_OUT} both` } : undefined}>
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', minWidth: 0 }}>
          <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', textDecoration: k.tag === 'missing' ? 'line-through' : undefined, color: k.tag === 'missing' ? C.text3 : undefined }}>{highlight(k.name, q ?? '')}</span>
          {k.tag === 'new' && <Tag kind="new">New</Tag>}
          {/* An error is a red dot; what went wrong is in its tooltip. */}
          {k.tag === 'error' && (
            <span title={k.errorText} aria-label={`Error: ${k.errorText}`} style={{ display: 'flex', padding: 4, margin: -4 }}>
              <Mark color={C.red} />
            </span>
          )}
        </div>
        <Sub style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {running ? <span style={{ color: C.text }}>Running…</span> : q && k.description
            ? highlight(k.description, q)
            : k.tag === 'missing'
              ? `Missing from ${k.folder}`
              : k.tag === 'error'
                ? 'Couldn’t load'
                : ext ? k.description : MODE_NAME[k.mode]}
        </Sub>
      </div>
      <span style={{ display: 'flex', gap: SP.block, alignItems: 'center', flexShrink: 0 }}>
        {k.tag === 'missing' ? (
          <Btn kind="quiet" onClick={() => d({ type: 'removeSkill', id: k.id })}>
            Remove
          </Btn>
        ) : k.tag === 'error' ? (
          <CopyLink text={k.path} label="Copy path" copy={copyText} />
        ) : (
          // Quiet at rest (a filled Run on every row reads as a wall of
          // buttons); its housing shows when the row is hovered, so it reads
          // as its own action, not the row's.
          <span data-run>
            <Btn kind="quiet" label={`Run ${k.name}`} disabled={locked || (!!s.run && !ext)} onClick={() => askRun(k.id)} style={{ padding: '0 10px', margin: '0 -2px 0 0' }}>
              {I.play(10)} Run
            </Btn>
          </span>
        )}
      </span>
    </Row>
  )
}

/** Skill rows fold out when removed, so the rows under them glide up. */
function SkillRows({ skills, q, locked }: { skills: Skill[]; q: string; locked: boolean }) {
  const rows = useWithLeaving(skills)
  return (
    <>
      {rows.map(({ item: k, leaving, arriving }, i) => (
        <Fold key={k.id} leaving={leaving} arriving={arriving && !locked}>
          <SkillRow k={k} first={i === 0} q={q} locked={locked} />
        </Fold>
      ))}
    </>
  )
}

function FolderGroup({ folder, skills, q, locked }: { folder: string; skills: Skill[]; q: string; locked: boolean }) {
  const [open, setOpen] = useKeep(`folder:${folder}`, true)
  const [more, setMore] = useKeep(`more:${folder}`, !!useExt())
  const moreAtStart = useRef(more).current
  const shown = more ? skills : skills.slice(0, 3)
  return (
    <div>
      <button data-group onClick={() => setOpen(!open)} aria-expanded={open} style={{ width: '100%', display: 'block' }}>
        <GroupLabel right={<span data-rm-still style={{ display: 'flex', transform: open ? 'none' : 'rotate(-90deg)', transition: `transform 150ms ${EASE_OUT}` }}>{I.chevDown(12)}</span>}>
          {folder} · {skills.length}
        </GroupLabel>
      </button>
      <Collapse open={open}>
        <SkillRows skills={shown} q={q} locked={locked} />
        {/* The rest unfold where "Show more" was, while it folds away. */}
        {skills.length > 3 && !moreAtStart && (
          <Fold leaving={more}>
            <Row onClick={() => setMore(true)}>
              <span style={{ ...T.control, color: C.text3 }}>Show {skills.length - 3} more</span>
            </Row>
          </Fold>
        )}
      </Collapse>
    </div>
  )
}

export function SkillsSection() {
  const { s, d, rescanSkills } = useOv()
  const ext = useExt()
  const [q, setQ] = useKeep('skills:q', '')
  const [folders, setFolders] = useKeep('skills:folders', SEARCHED_FOLDERS)
  const [adding, setAdding] = useState(false)
  const scanning = s.scan.active
  const scanned = useRef(false)
  if (scanning) scanned.current = true
  const list = scanning ? s.skills.slice(0, s.scan.shown) : s.skills
  const searchable = s.skills.length + 1 >= 8
  const byFolder = useMemo(() => {
    const m = new Map<string, Skill[]>()
    for (const k of list) m.set(k.folder, [...(m.get(k.folder) ?? []), k])
    // Rows that need a look (missing, error, new) lead their group.
    const rank = (k: Skill) => (k.tag === 'missing' || k.tag === 'error' ? 0 : k.tag === 'new' ? 1 : 2)
    return [...m.entries()].map(([f, ks]) => [f, scanning ? ks : [...ks].sort((a, b) => rank(a) - rank(b))] as [string, Skill[]])
  }, [list])
  const nq = normQuery(q).toLowerCase()
  const matches = nq ? s.skills.filter((k) => { const hay = (k.name + ' ' + k.description).toLowerCase(); return nq.split(' ').every((t) => hay.includes(t)) }) : []
  const listRef = useRef<HTMLDivElement>(null)

  return (
    <Body notice={ext && <Alerts />} footer={ext && <ext.Footer />}>
      <Header textRight
        right={!ext &&
          <button data-hit onClick={rescanSkills} disabled={scanning} style={{ ...T.control, color: C.text3, fontWeight: 500, opacity: scanning ? 0.5 : 1 }}>
            Rescan
          </button>}
      >
        Skills
      </Header>
      {!ext && <SearchField
        value={q}
        onChange={setQ}
        disabled={scanning}
        onArrowDown={() => listRef.current?.querySelector<HTMLElement>('[data-row][tabindex]')?.focus()}
        placeholder={searchable ? `Search ${s.skills.length} skills` : 'Search skills'}
      />}

      {nq ? (
        <div ref={listRef} onKeyDown={rowNav}>
          {matches.length > 0 ? (
            <>
              <GroupLabel style={{ marginTop: 4 }} right={<span style={TAB}>{matches.length}</span>}>Installed</GroupLabel>
              {matches.map((k, i) => (
                <SkillRow key={k.id} k={k} first={i === 0} q={nq} />
              ))}
            </>
          ) : (
            // Only installed skills here; skills.sh has its own tab, and takes the search along.
            <Empty scene="nomatch" title={<NoMatch q={nq} />} sub="It isn’t installed. Look on skills.sh.">
              <EmptyBtn
                onClick={() => {
                  keepValue('registry:q', q)
                  d({ type: 'section', section: 'registry' })
                }}
              >
                Search skills.sh
              </EmptyBtn>
            </Empty>
          )}
        </div>
      ) : (
        <>
          {scanning && (
            <>
              <GroupLabel right={<span style={TAB}>{s.scan.shown} found</span>}>Scanning {folders.length} folders…</GroupLabel>
              {list.map((k, i) => (
                <SkillRow key={k.id} k={k} first={i === 0} locked />
              ))}
              <Skeleton />
            </>
          )}
          {/* Your skill folders are read by the server your agent starts: without it, "none installed" would be a guess. */}
          {!scanning && !DEMO && !s.link && s.skills.length === 0 && (
            <Empty scene="noagent" title="No agent connected" sub="Connect your coding agent to see your skills.">
              <EmptyBtn onClick={() => d({ type: 'open', section: 'settings', sub: { kind: 'setup' } })}>Set up your agent</EmptyBtn>
            </Empty>
          )}
          {!scanning && (DEMO || s.link) && s.skills.length === 0 && (
            <>
              <Empty scene="noskills" title="No skills installed" sub={`Nothing in your ${folders.length} skill folder${folders.length === 1 ? '' : 's'} yet.`} full={`Looked in ${folders.join(', ')}.`}>
                {adding ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault()
                      const v = (new FormData(e.currentTarget).get('path') as string).trim()
                      if (v) setFolders([...folders, v])
                      setAdding(false)
                      rescanSkills()
                    }}
                    style={{ display: 'flex', gap: SP.item, flex: 1 }}
                  >
                    <input
                      name="path"
                      autoFocus
                      placeholder="~/design/skills"
                      aria-label="Folder path"
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                          e.stopPropagation()
                          setAdding(false)
                        }
                      }}
                      style={{ flex: 1, height: 28, borderRadius: R.chip, background: C.fill, border: 0, padding: '0 10px', ...T.control, outline: 'none' }}
                    />
                    <Btn kind="primary" submit>
                      Add
                    </Btn>
                  </form>
                ) : (
                  // The server reads its own three folders, so adding one only works in the demo.
                  DEMO ? (
                    <EmptyBtn onClick={() => setAdding(true)} icon={I.folder(14)}>
                      Add folder
                    </EmptyBtn>
                  ) : (
                    <EmptyBtn onClick={() => d({ type: 'section', section: 'registry' })}>Search skills.sh</EmptyBtn>
                  )
                )}
              </Empty>
            </>
          )}
          {/* Once a scan ends the list fades in (150ms) over where the bars were. */}
          {!scanning && byFolder.length > 0 && (
            <div style={{ animation: scanned.current ? `ov-section-in 150ms ${EASE_OUT}` : undefined }}>
              {byFolder.map(([folder, skills]) => <FolderGroup key={folder} folder={folder} skills={skills} q="" locked={false} />)}
            </div>
          )}
        </>
      )}
    </Body>
  )
}

export function SkillDetail({ id }: { id: string }) {
  const ext = useExt()
  const { s, d, askRun, copyText } = useOv()
  const back = () => d({ type: 'sub', sub: null })
  const k = s.skills.find((x) => x.id === id)
  // "New" lasts until you've looked at it.
  useEffect(() => {
    if (k?.tag === 'new') d({ type: 'skill', id, patch: { tag: undefined } })
  }, [k?.tag, id, d])
  if (!k) return null
  const problem = k.tag === 'missing' || k.tag === 'error'
  const color = s.settings.skillColors[k.name]
  return (
    <Body
      footer={
        <>
          <span style={{ ...T.meta, color: C.text3 }}>{s.agent || ext ? '' : 'Needs an agent to run'}</span>
          <Btn kind="primary" disabled={problem || (!!s.run && !ext)} onClick={() => askRun(k.id)}>
            {I.play(10)} Run
          </Btn>
        </>
      }
    >
      <Header>
        <BackTitle onBack={back}>
          <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{k.name}</span>
        </BackTitle>
      </Header>
      {k.tag === 'missing' && (
        <div style={{ margin: `0 8px ${SP.part}px`, ...T.control, color: C.text2, display: 'flex', alignItems: 'center', gap: 6 }}>
          <Status color={C.orange} ink={C.text2}>Missing from {k.folder}.</Status>
          <button style={LINK} onClick={() => d({ type: 'removeSkill', id: k.id })}>
            Remove
          </button>
        </div>
      )}
      {k.tag === 'error' && (
        <div style={{ margin: `0 8px ${SP.part}px`, ...T.control, color: C.text2, display: 'flex', alignItems: 'center', gap: 6 }}>
          <Status color={C.red} ink={C.text2}>{k.errorText}.</Status>
          <CopyLink text={k.path} label="Copy path" copy={copyText} />
        </div>
      )}
      {k.description && <Desc underTitle={k.tag !== 'missing' && k.tag !== 'error'}>{k.description}</Desc>}
      {/* One block of settings, a divider between each: what it does, how its pins look, where it lives. */}
      {/* The hint runs the row's full width under the label and tabs, so it never wraps beside them. */}
      {!ext && <Row first={!k.description} style={{ flexWrap: 'wrap', rowGap: 0 }}>
        <span>Mode</span>
        <Seg label="Mode" value={k.mode} onChange={(v) => d({ type: 'skill', id: k.id, patch: { mode: v } })} options={[['flag', 'Flag'], ['comment', 'Comment'], ['fix', 'Fix']]} />
        {/* Changes with the mode; wraps short of the tabs above it. */}
        <Sub style={{ flexBasis: '100%', maxWidth: 'calc(100% - 160px)', textWrap: 'pretty' }}>{MODE_HINT[k.mode]}</Sub>
      </Row>}
      <Row first={!!ext}>
        <div style={{ minWidth: 0 }}>
          Pin colour
          <Sub>{color ? `${COLOR_NAME[color]} for every pin` : ext && k.mode !== 'flag' ? 'Yellow for every pin' : 'Red, orange or yellow by severity'}</Sub>
        </div>
        <SkillColorPick
          value={color}
          onChange={(c) => {
            const { [k.name]: _, ...rest } = s.settings.skillColors
            d({ type: 'settings', patch: { skillColors: c ? { ...rest, [k.name]: c } : rest } })
          }}
        />
      </Row>
      {!ext && <Row>
        <div style={{ minWidth: 0, flex: 1 }}>
          Path
          {/* Shortened in the middle: the file name always shows. */}
          <Sub style={{ display: 'flex', minWidth: 0, whiteSpace: 'nowrap' }} >
            <span title={k.path} style={{ overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 }}>{k.path.slice(0, k.path.lastIndexOf('/') + 1)}</span>
            <span style={{ flexShrink: 0 }}>{k.path.slice(k.path.lastIndexOf('/') + 1)}</span>
          </Sub>
          {k.copies && k.copies > 1 && <Sub>{k.copies} copies found · using this project’s</Sub>}
        </div>
        <CopyLink text={k.path} label="Copy path" copy={copyText} />
      </Row>}
      {ext && <ext.Detail k={k} />}
    </Body>
  )
}

// ── Settings ─────────────────────────────────────────────────────────────────

const PINS_HINT = {
  all: 'Every finding gets a pin',
  errors: 'Suggestions only show in Findings',
  off: 'No pins, everything stays in Findings',
}

export function SettingsSection() {
  const { s, d, connect } = useOv()
  const ext = useExt()
  const hints = ext ? { all: `Every ${ext.words.one.toLowerCase()} gets a pin`, errors: '', off: `No pins, everything stays in ${ext.words.many}` } : PINS_HINT
  // Connected for real: the agent that started Overlay. Only it can end the session.
  const real = s.link?.agent
  return (
    <Body>
      <Header>Settings</Header>
      {ext ? <ext.Settings /> : <>
      <GroupLabel>Agent</GroupLabel>
      <Row first>
        <span>{s.agent ? <Status color={C.green}>{real ? agentName(real) : 'Claude Code'}</Status> : 'No agent'}</span>
        {real ? null : s.agent ? (
          <Btn kind="quiet" onClick={() => d({ type: 'agent', on: false })}>
            Disconnect
          </Btn>
        ) : (
          <Btn kind="primary" disabled={s.agentConnecting} onClick={connect}>
            <Hold>{s.agentConnecting ? 'Connecting…' : 'Connect'}</Hold>
          </Btn>
        )}
      </Row>
      <Row onClick={() => d({ type: 'sub', sub: { kind: 'setup' } })}>
        <span>Set up your agent</span>
        <span style={{ color: C.icon, display: 'flex' }}>{I.chevRight(12)}</span>
      </Row>
      <Row>
        <div>
          Ask before running
          <Sub>Runs that edit code always ask</Sub>
        </div>
        <Switch label="Ask before running" on={s.settings.askRun} onChange={(v) => d({ type: 'settings', patch: { askRun: v } })} />
      </Row>
      </>}
      <GroupLabel>{ext?.name ?? 'Balloon'}</GroupLabel>
      {/* Tabs under the text, so the line that says what the picked one does has the full width. */}
      <Row first style={{ flexDirection: 'column', alignItems: 'flex-start', gap: SP.item }}>
        <div>
          Pins on the page
          <Sub>{hints[s.settings.livePins]}</Sub>
        </div>
        <Seg label="Pins on the page" value={s.settings.livePins} onChange={(v) => d({ type: 'settings', patch: { livePins: v } })} options={ext ? [['all', 'All'], ['off', 'None']] : [['all', 'All'], ['errors', 'Errors and warnings'], ['off', 'None']]} />
      </Row>
      <Row>
        <span>Balloon mode</span>
        <Switch label="Balloon mode" on={s.settings.balloons} onChange={(v) => d({ type: 'settings', patch: { balloons: v } })} />
      </Row>
      <Row>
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

/** Grouped by where a key works, so you learn when it applies. */
const SHORTCUTS: { name: string; keys: [string, string][] }[] = [
  { name: 'Anywhere', keys: [['Hide or show the overlay', '⌥H'], ['Run the last skill again', '⌥R'], ['Hold to click through pins', '⌥']] },
  { name: 'Panel', keys: [['Skills', '1'], ['Findings', '2'], ['skills.sh', '3'], ['Settings', ','], ['Close panel, popup or search', 'Esc']] },
  {
    name: 'Findings',
    keys: [
      ['Undo a dismiss', '⌘Z'],
      ...(EXPAND_ON
        ? ([
            ['Move between findings', '↑ ↓'],
            ['Fix', 'F'],
            ['Dismiss', 'D'],
            ['Reply', 'R'],
          ] as [string, string][])
        : []),
    ],
  },
]

/** "claude-code" and "codex-mcp-client" read as the products they are. */
const agentName = (n: string) => (/claude/i.test(n) ? 'Claude Code' : /codex/i.test(n) ? 'Codex' : n)

/** Text to copy, shown as it will be pasted, with its copy link under it at the right. */
export function Snippet({ text, label }: { text: string; label: string }) {
  const { copyText } = useOv()
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: SP.line, margin: `0 ${SP.item}px` }}>
      <div style={{ alignSelf: 'stretch', ...T.control, color: C.text2, background: C.hover, borderRadius: 8, padding: '8px 12px', overflowWrap: 'anywhere', userSelect: 'text' }}>{text}</div>
      <CopyLink text={text} label={label} copy={copyText} />
    </div>
  )
}

// Setup is one paste: the agent runs the command, which adds Overlay to the
// project's .mcp.json (.codex/config.toml for Codex). The status line follows the real connection live.
const SETUP_TOP = { display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', padding: `${SP.item}px ${SP.item}px ${SP.section}px` } as const

export function SetupSection() {
  const { s, d } = useOv()
  const ext = useExt()
  const said = ext?.useSays()
  if (ext && said)
    return (
      <Body>
        <Header>
          <BackTitle onBack={() => d({ type: 'sub', sub: null })}>{ext.setup.title}</BackTitle>
        </Header>
        <div style={SETUP_TOP}>
          <Illustration scene="connect" tied={said.on} />
          <EmptyWords title={said.on ? `${ext.name} is running` : `${ext.name} isn’t running`} sub={said.on ? 'You can now design on this page.' : 'Start it below and leave it open.'} />
        </div>
        <GroupLabel>In a terminal, in your project</GroupLabel>
        <Snippet text={ext.setup.command} label="Copy command" />
      </Body>
    )
  const root = process.env.NEXT_PUBLIC_BALLOON_ROOT ?? 'balloon'
  const command = DEMO ? `node "${root}/server/balloon-server.mjs" setup` : `npx -y ${PACKAGE} setup`
  const prompt = `Add Balloon to this project: run ${command} in the project folder (add --codex if you are Codex). Then tell me to start a new session here, so Balloon connects.`
  const agent = s.link?.agent
  const where = agent ? `Connected to ${agentName(agent)}` : s.link ? 'Waiting for your agent' : 'No agent connected'
  const next = agent ? 'You can now run skills on this page.' : s.link ? 'Start a new session in your project.' : 'Paste the prompt below into your agent.'
  return (
    <Body>
      <Header>
        <BackTitle onBack={() => d({ type: 'sub', sub: null })}>Set up your agent</BackTitle>
      </Header>
      {/* Where it stands, first: the string ties on when your agent connects. */}
      <div style={SETUP_TOP}>
        <Illustration scene="connect" tied={!!agent} />
        <EmptyWords title={where} sub={next} />
      </div>
      <GroupLabel>Paste this into your agent, in your project</GroupLabel>
      <Snippet text={prompt} label="Copy prompt" />
      <GroupLabel>Or in a terminal, for Claude Code</GroupLabel>
      <Snippet text={command} label="Copy command" />
      <GroupLabel>Or in a terminal, for Codex</GroupLabel>
      <Snippet text={`${command} --codex`} label="Copy command" />
    </Body>
  )
}

export function ShortcutsSection() {
  const { d } = useOv()
  const groups = useExt()?.shortcuts ?? SHORTCUTS
  return (
    <Body>
      <Header>
        <BackTitle onBack={() => d({ type: 'sub', sub: null })}>Shortcuts</BackTitle>
      </Header>
      {groups.map((g) => (
        <Fragment key={g.name}>
          <GroupLabel>{g.name}</GroupLabel>
          {g.keys.map(([l, k], i) => (
            <Row key={l} first={i === 0}>
              <span style={{ color: C.text }}>{l}</span>
              <Kbd>{k}</Kbd>
            </Row>
          ))}
        </Fragment>
      ))}
    </Body>
  )
}
