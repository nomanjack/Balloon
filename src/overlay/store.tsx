'use client'
// One reducer for all overlay state. The notch, panel, pins and the State
// control all read and dispatch here; nothing keeps a parallel copy.
import { createContext, useContext, useSyncExternalStore } from 'react'
import type { Finding, NewFinding, Skill, SkillMode, SkillColor } from './model'
import { windowWidth } from './host'
import { CHECK } from './check'
import type { RegistrySkill } from './registry'
import { DEMO } from './demo'
import { mockSkills } from '../../mock/skills'
import { presetFindings } from '../../mock/findings'

export type Section = 'findings' | 'skills' | 'registry' | 'settings'
/** What a confirm page is about to do. */
export type Ask = { what: 'run'; skillId: string } | { what: 'fixAll' }
export type Sub =
  | { kind: 'confirm'; ask: Ask; from: { section: Section; sub: Sub } }
  | { kind: 'skill'; id: string }
  /** A skill on skills.sh, read in the panel instead of on the web. */
  | { kind: 'registry'; skill: RegistrySkill }
  | { kind: 'shortcuts' }
  | { kind: 'setup' }
  | null
/** Notch alerts that time out: no agent, connect failed, a fix failed. */
export type Flash = 'noagent' | 'connectFailed' | 'fixFailed' | null
export type PanelSize = 'compact' | 'expanded'
export type RunStatus = 'queued' | 'running' | 'done' | 'failed'

export interface Run {
  id: string
  label: string
  skillIds: string[]
  statuses: RunStatus[]
  /** "Running", unless it's something else. */
  verb?: string
  startedAt: number
  /** Why a skill failed, when the agent said. */
  reason?: string
  added: number
}

export interface PendingRun {
  label: string
  skillIds: string[]
}

export interface Settings {
  /** 'errors' means issues: errors and warnings. */
  livePins: 'errors' | 'all' | 'off'
  theme: 'auto' | 'dark' | 'light'
  /** Pins are balloons on a string. Off: plain round pins. */
  balloons: boolean
  /** Off skips the confirm page, except for runs that edit code. */
  askRun: boolean
  /** Each skill's pin colour, by skill name (so its copies in other folders share it). Saved with the rest. */
  skillColors: Partial<Record<string, SkillColor>>
  /** Each skill's mode, by skill name, so it survives a reload and a rescan. Saved with the rest. */
  skillModes: Partial<Record<string, SkillMode>>
}

export interface Proto {
  skills: 0 | 3 | 14 | 40
  outcome: 'success' | 'fail'
  connect: 'works' | 'fails'
  fixes: 'work' | 'fail'
  findings: 'live' | 0 | 7 | 60
}

export interface State {
  open: boolean
  section: Section
  sub: Sub
  size: PanelSize
  agent: boolean
  agentConnecting: boolean
  skills: Skill[]
  findings: Finding[]
  nextN: number
  /** Pin numbers, kept per finding id. */
  numbers: Record<string, number>
  run: Run | null
  /** The skill Run and ⌥R start again. */
  lastSkillId: string | null
  finishedNew: number | null
  seenAt: number
  /** A notch alert that times out on its own. */
  flash: Flash
  /** Why connecting failed. Stays in the panel until you retry or dismiss it. */
  agentError: string | null
  /** The finding whose thread is waiting on the agent's reply. */
  typingId: string | null
  scan: { active: boolean; shown: number }
  settings: Settings
  popupId: string | null
  selectedId: string | null
  replyFocus: number
  proto: Proto
  /** Shown in the State control as the last jump. */
  scenario: string
  /** Last dismissed finding, offered as Undo for a few seconds. */
  undo: { id: string; at: number; was: Finding['status'] } | null
  /** A run asked for with no agent: starts on connect, forgotten if you move on. */
  pending: PendingRun | null
  /** How the last run ended. Successes clear after a few seconds, failures stay. */
  runResult: { label: string; added: number; failed: string[]; stopped?: 'you' | 'agent'; /** Why it failed, when the agent said. */ reason?: string } | null
  /** Start of the latest run: its findings lead their group. */
  lastRunAt: number
  /** ⌥H: the overlay steps out of the way entirely. Remembered. */
  hidden: boolean
  /** The real connection: the Overlay server answers, and the agent that started it. Null: no server (the prototype's mocked agent). */
  link: { agent: string | null } | null
  /** The first time on a page: looking it over, then whether that turned something up. Null once you've met. */
  first: 'looking' | 'found' | 'none' | null
  /** Connect to fix: the finding to fix as soon as your agent is there. */
  connectToFix: string | null
}

export type Action =
  | { type: 'open'; section?: Section; sub?: Sub }
  | { type: 'close' }
  | { type: 'section'; section: Section }
  | { type: 'sub'; sub: Sub }
  | { type: 'size'; size: PanelSize }
  | { type: 'agent'; on: boolean }
  | { type: 'agentConnecting' }
  | { type: 'addFindings'; items: NewFinding[] }
  | { type: 'setFindings'; items: NewFinding[] }
  | { type: 'finding'; id: string; patch: Partial<Finding> }
  | { type: 'reply'; id: string; from: 'you' | 'agent'; text: string }
  | { type: 'runStart'; label: string; skillIds: string[] }
  | { type: 'runStep'; index: number; status: RunStatus; reason?: string }
  | { type: 'runEnd'; stopped?: 'you' }
  | { type: 'clearFinished' }
  | { type: 'seen' }
  | { type: 'flash'; flash: Flash }
  | { type: 'connectFailed'; reason: string }
  | { type: 'clearAgentError' }
  | { type: 'typing'; id: string | null }
  | { type: 'clearFixErrors' }
  | { type: 'skill'; id: string; patch: Partial<Skill> }
  | { type: 'removeSkill'; id: string }
  | { type: 'scan'; active: boolean; shown?: number }
  | { type: 'settings'; patch: Partial<Settings> }
  | { type: 'hover'; id: string | null }
  | { type: 'popup'; id: string | null }
  | { type: 'select'; id: string | null }
  | { type: 'focusReply' }
  | { type: 'proto'; patch: Partial<Proto>; skills?: Skill[] }
  /** An extension's own state, as Balloon shows it. */
  | { type: 'sync'; patch: Partial<State> }
  | { type: 'jump'; scenario: string; patch: Partial<State> }
  | { type: 'dismiss'; id: string }
  | { type: 'undo' }
  | { type: 'clearUndo' }
  | { type: 'ask'; ask: Ask }
  | { type: 'cancelAsk' }
  | { type: 'pending'; run: PendingRun | null }
  | { type: 'clearResult' }
  | { type: 'hidden'; on: boolean }
  | { type: 'setSkills'; skills: Skill[] }
  | { type: 'link'; link: State['link'] }
  | { type: 'first'; to: State['first'] }
  | { type: 'connectToFix'; id: string | null }

export function initialState(): State {
  const proto: Proto = { skills: 3, outcome: 'success', connect: 'works', fixes: 'work', findings: 'live' }
  return {
    open: false,
    section: 'skills',
    sub: null,
    size: 'compact',
    agent: DEMO,
    agentConnecting: false,
    skills: DEMO ? mockSkills(proto.skills) : [],
    findings: [],
    nextN: 1,
    numbers: {},
    run: null,
    lastSkillId: null,
    finishedNew: null,
    seenAt: 0,
    flash: null,
    agentError: null,
    typingId: null,
    scan: { active: false, shown: 0 },
    settings: { livePins: 'all', theme: 'auto', balloons: false, askRun: true, skillColors: {}, skillModes: {} },
    popupId: null,
    selectedId: null,
    replyFocus: 0,
    proto,
    scenario: 'Live',
    undo: null,
    pending: null,
    runResult: null,
    lastRunAt: 0,
    hidden: false,
    link: null,
    first: null,
    connectToFix: null,
  }
}

function materialize(s: State, items: NewFinding[], now: number): { list: Finding[]; nextN: number; numbers: Record<string, number> } {
  let nextN = s.nextN
  const numbers = { ...s.numbers }
  const list = items.map<Finding>((f) => {
    let n = numbers[f.id]
    if (!n) {
      n = nextN++
      numbers[f.id] = n
    }
    return { ...f, n, createdAt: f.createdAt ?? now, status: 'open', thread: [], width: f.width ?? windowWidth() }
  })
  return { list, nextN, numbers }
}

export function reducer(s: State, a: Action): State {
  const now = Date.now()
  switch (a.type) {
    case 'open':
      return {
        ...s,
        open: true,
        section: a.section ?? s.section,
        sub: a.sub !== undefined ? a.sub : a.section ? null : s.sub,
        finishedNew: null,
        flash: null,
      }
    case 'close':
      return { ...s, open: false, pending: null }
    case 'section':
      return { ...s, section: a.section, sub: null, pending: a.section === 'findings' ? s.pending : null }
    case 'sub':
      return { ...s, sub: a.sub }
    case 'size':
      return { ...s, size: a.size }
    case 'agentConnecting':
      return { ...s, agentConnecting: true }
    case 'agent': {
      // Skill findings survive a disconnect, marked with their age.
      const findings = s.findings.map((f) => ({
        ...f,
        // A fix in flight can't finish without the agent.
        status: !a.on && f.status === 'fixing' ? ('open' as const) : f.status,
        age: a.on ? undefined : ageLabel(now - f.createdAt),
      }))
      // Losing the agent mid-run ends the run, and says so.
      const lost = !a.on && s.run
      const added = s.run?.added ?? 0
      return {
        ...s,
        agent: a.on,
        agentConnecting: false,
        agentError: a.on ? null : s.agentError,
        findings,
        run: a.on ? s.run : null,
        typingId: a.on ? s.typingId : null,
        ...(lost ? { runResult: { label: s.run!.label, added, failed: [], stopped: 'agent' as const }, finishedNew: s.open && s.section === 'findings' ? null : added } : {}),
        ...(a.on && s.runResult?.stopped === 'agent' ? { runResult: null, finishedNew: null } : {}),
      }
    }
    case 'connectFailed':
      return { ...s, agentConnecting: false, connectToFix: null, agentError: a.reason, flash: s.open ? null : 'connectFailed' }
    case 'clearAgentError':
      return { ...s, agentError: null, flash: s.flash === 'connectFailed' ? null : s.flash }
    case 'typing':
      return { ...s, typingId: a.id }
    case 'clearFixErrors':
      return { ...s, findings: s.findings.map((f) => (f.fixError ? { ...f, fixError: undefined } : f)) }
    case 'addFindings': {
      // Rerunning a skill reports the same things again: one finding per
      // source, rule and element, whatever its status (dismissed stays dismissed).
      const keyOf = (f: { source: string; rule: string; selector: string }) => `${f.source}|${f.rule}|${f.selector}`
      const known = new Set(s.findings.map(keyOf))
      const { list, nextN, numbers } = materialize(s, a.items.filter((f) => !known.has(keyOf(f))), now)
      return { ...s, findings: [...s.findings, ...list], nextN, numbers, run: s.run ? { ...s.run, added: s.run.added + list.length } : null }
    }
    case 'setFindings': {
      const { list, nextN, numbers } = materialize({ ...s, nextN: 1, numbers: {} }, a.items, now)
      return { ...s, findings: list, nextN, numbers, popupId: null, selectedId: null }
    }
    case 'finding':
      return {
        ...s,
        findings: s.findings.map((f) => {
          if (f.id !== a.id) return f
          // Late fix timers must not revive something you dismissed meanwhile.
          if (a.patch.status === 'fixing' && f.status !== 'open') return f
          if (a.patch.status === 'fixed' && f.status !== 'fixing') return f
          // A failed fix lands back on open, with its reason. Trying again clears it.
          if (a.patch.fixError && f.status !== 'fixing') return f
          return { ...f, ...a.patch, ...(a.patch.status === 'fixing' ? { fixError: undefined } : {}) }
        }),
      }
    case 'reply':
      return {
        ...s,
        findings: s.findings.map((f) => (f.id === a.id ? { ...f, thread: [...f.thread, { from: a.from, text: a.text, at: now }] } : f)),
      }
    case 'runStart':
      return {
        ...s,
        run: {
          id: `run${now}`,
          label: a.label,
          skillIds: a.skillIds,
          statuses: a.skillIds.map((_, i) => (i === 0 ? 'running' : 'queued')),
          startedAt: now,
          added: 0,
        },
        lastSkillId: a.skillIds[0] ?? s.lastSkillId,
        finishedNew: null,
        flash: null,
        pending: null,
        runResult: null,
        lastRunAt: now,
      }
    case 'runStep': {
      if (!s.run) return s
      const statuses = s.run.statuses.slice()
      statuses[a.index] = a.status
      return { ...s, run: { ...s.run, statuses, reason: a.reason ?? s.run.reason } }
    }
    case 'runEnd': {
      if (!s.run) return s
      const run = s.run
      const added = run.added
      const failed = run.skillIds.filter((_, i) => run.statuses[i] === 'failed')
      // The notch reports the result unless Findings is already showing it.
      const finishedNew = !(s.open && s.section === 'findings') ? added : null
      return { ...s, run: null, finishedNew, runResult: { label: run.label, added, failed, stopped: a.stopped, reason: run.reason } }
    }
    case 'clearFinished':
      return { ...s, finishedNew: null }
    case 'seen':
      return { ...s, seenAt: now }
    case 'flash':
      // Ignoring the notch's offer drops the run it was holding.
      return { ...s, flash: a.flash, pending: a.flash === null && !s.agentConnecting && !s.open ? null : s.pending }
    case 'skill': {
      const skills = s.skills.map((k) => (k.id === a.id ? { ...k, ...a.patch } : k))
      // A mode you pick is remembered by the skill's name (see Settings.skillModes).
      const k = a.patch.mode && skills.find((x) => x.id === a.id)
      const settings = k ? { ...s.settings, skillModes: { ...s.settings.skillModes, [k.name]: k.mode } } : s.settings
      return { ...s, skills, settings }
    }
    case 'removeSkill':
      return { ...s, skills: s.skills.filter((k) => k.id !== a.id), sub: s.sub?.kind === 'skill' && s.sub.id === a.id ? null : s.sub }
    case 'scan':
      return { ...s, scan: { active: a.active, shown: a.shown ?? s.scan.shown } }
    case 'settings': {
      const settings = { ...s.settings, ...a.patch }
      // Saved modes arriving (on load) apply to the skills already listed.
      return { ...s, settings, skills: a.patch.skillModes ? withSavedModes(s.skills, settings.skillModes) : s.skills }
    }
    case 'hover':
      // Kept out of state: the dispatcher hands it to the hover store.
      return s
    case 'popup':
      return { ...s, popupId: a.id, selectedId: a.id ?? s.selectedId }
    case 'select':
      return { ...s, selectedId: a.id }
    case 'focusReply':
      return { ...s, replyFocus: s.replyFocus + 1 }
    case 'proto': {
      const proto = { ...s.proto, ...a.patch }
      const skills = a.skills ? withSavedModes(a.skills, s.settings.skillModes) : s.skills
      // A preset swaps the findings in this same render, so the notch and panel
      // never show the old set for a frame. 'live' is only what your runs find.
      let findingsPatch: Partial<State> = {}
      if (a.patch.findings !== undefined) {
        const items = a.patch.findings === 'live' ? [] : presetFindings(a.patch.findings, skills)
        const { list, nextN, numbers } = materialize({ ...s, nextN: 1, numbers: {} }, items, now)
        findingsPatch = { findings: list, nextN, numbers, popupId: null, selectedId: null }
      }
      return {
        ...s,
        ...findingsPatch,
        proto,
        skills,
        lastSkillId: a.skills ? null : s.lastSkillId,
        sub: a.skills ? null : s.sub,
      }
    }
    case 'sync':
      return { ...s, ...a.patch }
    case 'jump':
      return { ...s, ...a.patch, scenario: a.scenario }
    case 'dismiss':
      return {
        ...s,
        findings: s.findings.map((f) => (f.id === a.id ? { ...f, status: 'dismissed' } : f)),
        undo: { id: a.id, at: now, was: s.findings.find((f) => f.id === a.id)?.status === 'fixed' ? 'fixed' : 'open' },
        popupId: s.popupId === a.id ? null : s.popupId,
      }
    case 'undo':
      if (!s.undo) return s
      return { ...s, findings: s.findings.map((f) => (f.id === s.undo!.id ? { ...f, status: s.undo!.was } : f)), undo: null }
    case 'clearUndo':
      return { ...s, undo: null }
    case 'ask': {
      // Opens the panel if it's closed, and remembers where to go back to.
      const from = s.open ? { section: s.section, sub: s.sub?.kind === 'confirm' ? s.sub.from.sub : s.sub } : { section: 'skills' as const, sub: null }
      return { ...s, open: true, section: from.section, sub: { kind: 'confirm', ask: a.ask, from }, popupId: null, finishedNew: null, flash: null }
    }
    case 'cancelAsk':
      return s.sub?.kind === 'confirm' ? { ...s, section: s.sub.from.section, sub: s.sub.from.sub } : s
    case 'pending':
      return { ...s, pending: a.run }
    case 'clearResult':
      return { ...s, runResult: null }
    case 'hidden':
      return { ...s, hidden: a.on }
    case 'link':
      return { ...s, link: a.link }
    case 'first':
      return { ...s, first: a.to }
    case 'connectToFix':
      return { ...s, connectToFix: a.id }
    case 'setSkills': {
      // The real list from your skill folders. A skill keeps the mode you gave it.
      const was = new Map(s.skills.map((k) => [k.id, k.mode]))
      const skills = withSavedModes(a.skills.map((k) => ({ ...k, mode: was.get(k.id) ?? k.mode })), s.settings.skillModes)
      return { ...s, skills, lastSkillId: skills.some((k) => k.id === s.lastSkillId) ? s.lastSkillId : null }
    }
  }
}

export function ageLabel(ms: number): string {
  const m = Math.max(1, Math.round(ms / 60000))
  if (m < 60) return `${m}m ago`
  const h = Math.round(m / 60)
  return h < 24 ? `${h}h ago` : `${Math.round(h / 24)}d ago`
}

// ── Selectors ────────────────────────────────────────────────────────────────


/** Findings the user can see: not dismissed, and from a source that's switched on. */
/** The page the overlay is on. Findings from other pages are listed, not pinned. */
export const here = () => (typeof window === 'undefined' ? '/' : window.location.pathname)
export const onOtherPage = (f: Finding) => !!f.route && f.route !== here()

/**
 * Which selectors matched an element at the last pin scan. Pins look every
 * element up anyway, so rows and the popup reuse that answer instead of each
 * searching the page again on every redraw.
 */
export const present = new Map<string, boolean>()

/** No element matches the finding any more (renamed, removed, behind a route change). */
export function elementGone(f: Finding) {
  if (typeof document === 'undefined' || onOtherPage(f)) return false
  const known = present.get(f.selector)
  if (known !== undefined) return !known
  try {
    return !document.querySelector(f.selector)
  } catch {
    return true
  }
}

// ── Hover ────────────────────────────────────────────────────────────────────
// Which row the pointer is on lives outside the reducer: only the pins (its
// outline and pulse) listen, so hovering a row never redraws the overlay.
let hovered: string | null = null
const hoverSubs = new Set<() => void>()
export const hover = {
  get: () => hovered,
  set(id: string | null) {
    if (id === hovered) return
    hovered = id
    hoverSubs.forEach((f) => f())
  },
  subscribe(f: () => void) {
    hoverSubs.add(f)
    return () => void hoverSubs.delete(f)
  },
}
export const useHover = () => useSyncExternalStore(hover.subscribe, hover.get, () => null)

/** Findings from other pages, by page. */
export function otherPages(s: State) {
  const m = new Map<string, Finding[]>()
  for (const f of s.findings) if (f.status !== 'dismissed' && onOtherPage(f)) m.set(f.route!, [...(m.get(f.route!) ?? []), f])
  return [...m.entries()]
}

export function visibleFindings(s: State): Finding[] {
  return s.findings.filter((f) => {
    if (f.status === 'dismissed') return false
    if (onOtherPage(f)) return false
    return true
  })
}

/** What the first look turned up, until a skill has run. */
export const firstFind = (s: State) => (s.lastRunAt > 0 ? undefined : s.findings.find((f) => f.source === CHECK))
/** Something has really looked at this page: a skill, not only the first look. */
export const looked = (s: State) => s.lastRunAt > 0 || s.findings.some((f) => f.source !== CHECK)

export const isFromLastRun = (s: State, f: Finding) => s.lastRunAt > 0 && f.createdAt >= s.lastRunAt

/** Findings in display order. The list and the keyboard share it. */
export function groupFindings(s: State) {
  const vis = visibleFindings(s)
  const rank = { error: 0, warning: 1, suggestion: 2 }
  const order = (a: Finding, b: Finding) => rank[a.severity] - rank[b.severity] || Number(isFromLastRun(s, b)) - Number(isFromLastRun(s, a)) || a.n - b.n
  // The same three words, and colours, the notch uses.
  return [
    { label: 'Errors', severity: 'error' as const, items: vis.filter((f) => f.severity === 'error').sort(order) },
    { label: 'Warnings', severity: 'warning' as const, items: vis.filter((f) => f.severity === 'warning').sort(order) },
    { label: 'Suggestions', severity: 'suggestion' as const, items: vis.filter((f) => f.severity === 'suggestion').sort(order) },
  ].filter((g) => g.items.length)
}

/** Skills with the modes you saved for them (by name); the rest keep their own. */
function withSavedModes(skills: Skill[], modes: Settings['skillModes']): Skill[] {
  return skills.map((k) => {
    const m = modes[k.name]
    return m && m !== k.mode ? { ...k, mode: m } : k
  })
}

export function modeFor(s: State, skillId: string): SkillMode {
  return s.skills.find((k) => k.id === skillId)?.mode ?? 'comment'
}

/** A skill that can start: found, and loads. */
export const canRun = (k?: Skill) => !!k && k.tag !== 'missing' && k.tag !== 'error'

/** What the header's Run and ⌥R start: the last skill run, if it still can. */
export function rerunTarget(s: State): Skill | undefined {
  const k = s.skills.find((x) => x.id === s.lastSkillId)
  return canRun(k) ? k : undefined
}

export function openCount(s: State) {
  return visibleFindings(s).filter((f) => f.status !== 'fixed').length
}

export function unseenCount(s: State) {
  return visibleFindings(s).filter((f) => f.createdAt > s.seenAt && f.status !== 'fixed').length
}

export function skillName(s: State, id: string) {
  return s.skills.find((k) => k.id === id || k.name === id)?.name ?? id
}

// ── Context ──────────────────────────────────────────────────────────────────

export interface Api {
  s: State
  get: () => State
  d: React.Dispatch<Action>
  runSkill: (id: string) => void
  /** Every Run button goes through here: it confirms first. */
  askRun: (skillId: string) => void
  stopRun: () => void
  fix: (id: string) => void
  fixAll: () => void
  /** Your message on a finding's thread: to your agent when connected. */
  reply: (id: string, text: string, again?: boolean) => void
  copyText: (text: string) => Promise<boolean>
  retryFailed: () => void
  connect: () => void
  /** Connects, then fixes this finding. */
  connectToFix: (id: string) => void
  rescanSkills: () => void
  scrollToFinding: (id: string) => void
}

export const Ctx = createContext<Api | null>(null)
export function useOv(): Api {
  const v = useContext(Ctx)
  if (!v) throw new Error('useOv outside Overlay')
  return v
}
