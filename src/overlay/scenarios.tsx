'use client'
// Prototype only: every state the overlay can be in, by id. The review page
// (/review) shows each one in a frame at /?frame=1&state=<id>, and the
// driver below sets it up from scratch and then holds it.
import { useEffect } from 'react'
import { useOv, type Api, type Proto, type Section, type Sub } from './store'
import { mockSkills } from '../../mock/skills'
import { GONE, OTHER_PAGE, findingsForSkill } from '../../mock/findings'
import { EXPAND_ON, FRAME_STATE } from './tokens'
import { keepValue } from './ui'
import { allAnimations, ovQuery } from './host'
import { fixNoteFor } from './FindingCard'

type Size = 'notch' | 'panel' | 'wide' | 'phone'
export interface Scenario {
  id: string
  title: string
  group: string
  size: Size
  /** Not built yet: shown on the review page as a gap, not a frame. */
  missing?: boolean
  note?: string
  run?: (x: Kit) => void | Promise<void>
}

/** Frame sizes on the review page, in CSS px: tall enough to open the panel, a popup and the notch in any frame. */
export const FRAME_SIZE: Record<Size, { w: number; h: number }> = {
  notch: { w: 760, h: 760 },
  panel: { w: 760, h: 760 },
  wide: { w: 1100, h: 820 },
  phone: { w: 390, h: 844 },
}

interface Kit {
  api: Api
  wait: (ms: number) => Promise<void>
  proto: (patch: Partial<Proto>) => void
  open: (section: Section, sub?: Sub) => void
  /** The first open finding on the page. */
  first: () => string | undefined
  skill: (i?: number) => string
}

const findings = (x: Kit, n: 7 | 60 = 7) => x.proto({ findings: n })
const noAgent = (x: Kit) => {
  const st = x.api.get()
  // Keep skill findings from an earlier run (2h old) so they show their age.
  if (!st.findings.length) {
    const k = st.skills.find((s) => s.id === 'web-design-guidelines') ?? st.skills[0]
    if (k) x.api.d({ type: 'addFindings', items: findingsForSkill(k).map((f) => ({ ...f, createdAt: Date.now() - 2 * 3600_000 })) })
  }
  x.api.d({ type: 'agent', on: false })
}
/** A run caught halfway: no timers, so it stays running. */
const running = async (x: Kit) => {
  findings(x)
  await x.wait(50)
  const id = x.skill(1)
  x.api.d({ type: 'runStart', label: 'emil-design-eng', skillIds: [id] })
  x.api.d({ type: 'addFindings', items: findingsForSkill({ id, name: 'emil-design-eng' }).slice(0, 1) })
}
const failed = async (x: Kit, panel: boolean) => {
  x.proto({ outcome: 'fail' })
  findings(x)
  await x.wait(50)
  if (panel) x.open('findings')
  x.api.d({ type: 'runStart', label: 'emil-design-eng', skillIds: [x.skill(1)] })
  x.api.d({ type: 'runStep', index: 0, status: 'failed' })
  x.api.d({ type: 'runEnd' })
}
/** A fix that came back with a reason instead of landing. */
const fixFails = (x: Kit, id: string, reason = 'The file changed since the run') => {
  x.api.d({ type: 'finding', id, patch: { status: 'fixing' } })
  x.api.d({ type: 'finding', id, patch: { status: 'open', fixError: reason } })
}
const lose = async (x: Kit, panel: boolean) => {
  await running(x)
  if (panel) x.open('findings')
  x.api.d({ type: 'agent', on: false })
}
const stop = async (x: Kit, panel: boolean) => {
  await running(x)
  if (panel) x.open('findings')
  x.api.d({ type: 'runEnd', stopped: 'you' })
}
const popup = async (x: Kit, then?: (id: string) => void) => {
  findings(x)
  await x.wait(80)
  const id = x.first()
  if (!id) return
  then?.(id)
  x.api.scrollToFinding(id)
}

export const SCENARIOS: Scenario[] = [
  // ── Notch ──
  { id: 'notch-clear', group: 'Notch', title: 'No open issues', size: 'notch', run: (x) => { x.proto({ findings: 0 }); x.api.d({ type: 'jump', scenario: 'c', patch: { lastRunAt: Date.now() - 60_000 } }) } },
  { id: 'notch-idle', group: 'Notch', title: 'Nothing run yet', size: 'notch', run: (x) => x.proto({ findings: 0 }) },
  { id: 'notch-findings', group: 'Notch', title: 'Findings (handle cycles)', size: 'notch', run: (x) => findings(x) },
  { id: 'notch-running', group: 'Notch', title: 'Running a skill', size: 'notch', run: running },
  { id: 'notch-finished', group: 'Notch', title: 'Run finished · 9 new', size: 'notch', run: (x) => { findings(x); x.api.d({ type: 'jump', scenario: 'finished', patch: { finishedNew: 9 } }) } },
  { id: 'notch-nothing-new', group: 'Notch', title: 'Run finished · nothing new', size: 'notch', run: (x) => { findings(x); x.api.d({ type: 'jump', scenario: 'nothing', patch: { finishedNew: 0, runResult: { label: 'emil-design-eng', added: 0, failed: [] } } }) } },
  { id: 'notch-failed', group: 'Notch', title: 'Run failed', size: 'notch', run: (x) => failed(x, false) },
  { id: 'notch-noagent', group: 'Notch', title: 'No agent (after Run)', size: 'notch', run: (x) => { findings(x); x.api.d({ type: 'agent', on: false }); x.api.d({ type: 'flash', flash: 'noagent' }) } },
  { id: 'notch-undo', group: 'Notch', title: 'Undo a dismiss', size: 'notch', run: async (x) => { findings(x); await x.wait(50); const id = x.first(); if (id) x.api.d({ type: 'dismiss', id }) } },

  // ── Findings ──
  { id: 'findings', group: 'Findings', title: 'Findings', size: 'panel', run: (x) => { findings(x); x.api.d({ type: 'jump', scenario: 'f', patch: { lastSkillId: x.skill(1) } }); x.open('findings') } },
  { id: 'findings-first', group: 'Findings', title: 'Before any skill has run', size: 'panel', run: (x) => { findings(x); x.open('findings') } },
  { id: 'findings-many', group: 'Findings', title: '60 findings', size: 'panel', run: (x) => { findings(x, 60); x.open('findings') } },
  { id: 'findings-clear', group: 'Findings', title: 'No open issues', size: 'panel', run: (x) => { x.proto({ findings: 0 }); x.api.d({ type: 'jump', scenario: 'c', patch: { lastSkillId: x.skill(1), lastRunAt: Date.now() - 60_000 } }); x.open('findings') } },
  { id: 'findings-empty', group: 'Findings', title: 'Nothing run yet', size: 'panel', run: (x) => { x.proto({ findings: 0 }); x.open('findings') } },
  { id: 'findings-empty-noagent', group: 'Findings', title: 'Nothing run yet, no agent', size: 'panel', run: (x) => { x.proto({ findings: 0 }); x.api.d({ type: 'agent', on: false }); x.open('findings') } },
  { id: 'findings-noskills', group: 'Findings', title: 'Nothing run yet, no skills installed', size: 'panel', run: (x) => { x.proto({ findings: 0, skills: 0 }); x.open('findings') } },
  { id: 'findings-running', group: 'Findings', title: 'Running', size: 'panel', run: async (x) => { await running(x); x.open('findings') } },
  { id: 'findings-running-empty', group: 'Findings', title: 'Running, nothing found yet', size: 'panel', run: async (x) => { x.proto({ findings: 0 }); await x.wait(50); x.api.d({ type: 'runStart', label: 'emil-design-eng', skillIds: [x.skill(1)] }); x.open('findings') } },
  { id: 'findings-failed-empty', group: 'Findings', title: 'Run failed, nothing found', size: 'panel', run: async (x) => { x.proto({ findings: 0 }); await x.wait(50); x.open('findings'); x.api.d({ type: 'runStart', label: 'emil-design-eng', skillIds: [x.skill(1)] }); x.api.d({ type: 'runStep', index: 0, status: 'failed' }); x.api.d({ type: 'runEnd' }) } },
  { id: 'findings-queued-empty', group: 'Findings', title: 'Run waiting for your agent, nothing found yet', size: 'panel', run: async (x) => { x.proto({ findings: 0 }); await x.wait(50); x.api.d({ type: 'link', link: { agent: 'claude-code' } }); x.api.d({ type: 'runStart', label: 'emil-design-eng', skillIds: [x.skill(1)] }); x.api.d({ type: 'runStep', index: 0, status: 'queued' }); x.open('findings') } },
  { id: 'findings-stopped-empty', group: 'Findings', title: 'Run stopped, nothing found', size: 'panel', run: async (x) => { x.proto({ findings: 0 }); await x.wait(50); x.api.d({ type: 'runStart', label: 'emil-design-eng', skillIds: [x.skill(1)] }); x.api.d({ type: 'runEnd', stopped: 'you' }); x.open('findings') } },
  { id: 'findings-lost-empty', group: 'Findings', title: 'Agent drops mid-run, nothing found', size: 'panel', run: async (x) => { x.proto({ findings: 0 }); await x.wait(50); x.api.d({ type: 'runStart', label: 'emil-design-eng', skillIds: [x.skill(1)] }); x.api.d({ type: 'agent', on: false }); x.open('findings') } },
  { id: 'findings-connect-failed-empty', group: 'Findings', title: 'Connecting fails, nothing found', size: 'panel', run: async (x) => { x.proto({ findings: 0 }); await x.wait(50); x.api.d({ type: 'agent', on: false }); x.api.d({ type: 'connectFailed', reason: 'Claude Code isn’t running' }); x.open('findings') } },
  { id: 'findings-failed', group: 'Findings', title: 'Run failed', size: 'panel', run: (x) => failed(x, true) },
  { id: 'findings-noagent', group: 'Findings', title: 'No agent', size: 'panel', run: async (x) => { findings(x); await x.wait(50); noAgent(x); x.open('findings') } },
  { id: 'findings-pending', group: 'Findings', title: 'No agent, run waiting', size: 'panel', run: async (x) => { findings(x); await x.wait(50); noAgent(x); x.api.d({ type: 'pending', run: { label: 'emil-design-eng', skillIds: [x.skill(1)] } }); x.open('findings') } },
  { id: 'findings-undo', group: 'Findings', title: 'Dismissed, with Undo', size: 'panel', run: async (x) => { findings(x); await x.wait(50); x.open('findings'); const id = x.first(); if (id) x.api.d({ type: 'dismiss', id }) } },
  { id: 'findings-fixing', group: 'Findings', title: 'Fixing and fixed', size: 'panel', run: async (x) => {
    findings(x); await x.wait(50); x.open('findings')
    const open = x.api.get().findings.filter((f) => f.status === 'open')
    if (open[0]) x.api.d({ type: 'finding', id: open[0].id, patch: { status: 'fixing' } })
    if (open[1]) {
      x.api.d({ type: 'finding', id: open[1].id, patch: { status: 'fixing' } })
      x.api.d({ type: 'finding', id: open[1].id, patch: { status: 'fixed' } })
    }
  } },
  // Expanded is off for v1 (EXPAND_ON).
  ...(EXPAND_ON ? [{ id: 'findings-expanded', group: 'Findings', title: 'Expanded, with detail', size: 'wide', run: async (x) => { findings(x); await x.wait(50); x.api.d({ type: 'size', size: 'expanded' }); x.open('findings'); x.api.d({ type: 'select', id: x.first() ?? null }) } } as Scenario] : []),

  // ── Confirm ──
  { id: 'confirm-run', group: 'Confirm', title: 'Run a skill', size: 'panel', run: (x) => { findings(x); x.api.d({ type: 'ask', ask: { what: 'run', skillId: x.skill(1) } }) } },
  { id: 'confirm-run-fix', group: 'Confirm', title: 'Run a skill that edits code', size: 'panel', run: (x) => { findings(x); x.api.d({ type: 'ask', ask: { what: 'run', skillId: x.skill(2) } }) } },
  { id: 'confirm-run-noagent', group: 'Confirm', title: 'Run with no agent (Connect & run)', size: 'panel', run: async (x) => { findings(x); await x.wait(50); x.api.d({ type: 'agent', on: false }); x.api.d({ type: 'ask', ask: { what: 'run', skillId: x.skill(1) } }) } },
  { id: 'confirm-fixall', group: 'Confirm', title: 'Fix all', size: 'panel', run: (x) => { findings(x); x.api.d({ type: 'ask', ask: { what: 'fixAll' } }) } },

  // ── Skills ──
  { id: 'skills', group: 'Skills', title: 'Skills (launcher)', size: 'panel', run: (x) => x.open('skills') },
  { id: 'skills-running', group: 'Skills', title: 'Skills while one runs', size: 'panel', run: async (x) => { await running(x); x.open('skills') } },
  { id: 'skills-problems', group: 'Skills', title: '14 skills: new, missing, error', size: 'panel', run: (x) => { x.proto({ skills: 14 }); x.open('skills') } },
  { id: 'skills-search', group: 'Skills', title: 'Search', size: 'panel', run: (x) => { x.proto({ skills: 14 }); keepValue('skills:q', 'motion'); x.open('skills') } },
  { id: 'skills-search-empty', group: 'Skills', title: 'Search, no installed match', size: 'panel', run: (x) => { x.proto({ skills: 14 }); keepValue('skills:q', 'tables'); x.open('skills') } },
  { id: 'skills-many', group: 'Skills', title: '40 skills', size: 'panel', run: (x) => { x.proto({ skills: 40 }); x.open('skills') } },
  { id: 'skills-scanning', group: 'Skills', title: 'Scanning', size: 'panel', run: (x) => { x.proto({ skills: 14 }); x.api.d({ type: 'scan', active: true, shown: 3 }); x.open('skills') } },
  { id: 'skills-none', group: 'Skills', title: 'No skills found', size: 'panel', run: (x) => { x.proto({ skills: 0 }); x.open('skills') } },
  { id: 'skill-detail', group: 'Skills', title: 'Skill detail', size: 'panel', run: (x) => x.open('skills', { kind: 'skill', id: x.skill(1) }) },
  { id: 'skill-missing', group: 'Skills', title: 'Skill detail, missing', size: 'panel', run: (x) => { x.proto({ skills: 14 }); x.open('skills', { kind: 'skill', id: 'second-eye' }) } },
  { id: 'skill-error', group: 'Skills', title: 'Skill detail, error', size: 'panel', run: (x) => { x.proto({ skills: 14 }); x.open('skills', { kind: 'skill', id: 'lenses' }) } },

  // ── skills.sh ──
  { id: 'registry', group: 'skills.sh', title: 'skills.sh, before typing', size: 'panel', run: (x) => { keepValue('registry:q', ''); x.open('registry') } },
  { id: 'registry-results', group: 'skills.sh', title: 'skills.sh results', size: 'panel', run: (x) => { keepValue('registry:q', 'react'); x.open('registry') } },
  { id: 'registry-empty', group: 'skills.sh', title: 'skills.sh, no match', size: 'panel', run: (x) => { keepValue('registry:q', 'zzqxv'); x.open('registry') } },

  // ── Settings ──
  { id: 'settings', group: 'Settings', title: 'Settings', size: 'panel', run: (x) => x.open('settings') },
  { id: 'settings-noagent', group: 'Settings', title: 'Settings, no agent', size: 'panel', run: (x) => { x.api.d({ type: 'agent', on: false }); x.open('settings') } },
  { id: 'shortcuts', group: 'Settings', title: 'Shortcuts', size: 'panel', run: (x) => x.open('settings', { kind: 'shortcuts' }) },
  { id: 'setup', group: 'Settings', title: 'Set up your agent', size: 'panel', run: (x) => x.open('settings', { kind: 'setup' }) },
  { id: 'setup-connected', group: 'Settings', title: 'Set up your agent, connected', size: 'panel', run: (x) => { x.api.d({ type: 'link', link: { agent: 'claude-code' } }); x.open('settings', { kind: 'setup' }) } },

  // ── On the page ──
  { id: 'pin-hover', group: 'On the page', title: 'Pin hover', size: 'panel', run: async (x) => { findings(x); await x.wait(80); const id = x.first(); if (id) x.api.d({ type: 'hover', id }) } },
  { id: 'popup', group: 'On the page', title: 'Popup', size: 'panel', run: (x) => popup(x) },
  { id: 'popup-fixing', group: 'On the page', title: 'Popup, fixing', size: 'panel', run: (x) => popup(x, (id) => x.api.d({ type: 'finding', id, patch: { status: 'fixing' } })) },
  { id: 'popup-fixed', group: 'On the page', title: 'Popup, fixed', size: 'panel', run: (x) => popup(x, (id) => {
    x.api.d({ type: 'finding', id, patch: { status: 'fixing' } })
    const f = x.api.get().findings.find((g) => g.id === id)
    x.api.d({ type: 'finding', id, patch: { status: 'fixed', fixNote: f && fixNoteFor(f) } })
  }) },
  { id: 'popup-thread', group: 'On the page', title: 'Popup with replies', size: 'panel', run: (x) => popup(x, (id) => {
    x.api.d({ type: 'reply', id, from: 'you', text: 'Is this intentional on the hero?' })
    x.api.d({ type: 'reply', id, from: 'agent', text: 'No. The hero subtitle inherits #a3a3a3 from the muted token. I can switch it to the body token.' })
  }) },
  { id: 'first-find', group: 'On the page', title: 'First time: already found something', size: 'panel', run: async (x) => { x.proto({ findings: 0 }); x.api.d({ type: 'agent', on: false }); x.api.d({ type: 'first', to: 'found' }); x.api.d({ type: 'addFindings', items: [{ id: 'balloon:demo', source: 'balloon', sourceName: 'Text contrast', severity: 'error', rule: 'text contrast', message: 'Text is hard to read', detail: '2.4:1, needs 4.5:1', before: 'color: #a3a3a3', after: 'color: #737373', selector: '.hero-sub', label: 'p.hero-sub' }] }); await x.wait(50); x.api.d({ type: 'popup', id: 'balloon:demo' }) } },
  { id: 'popup-noagent', group: 'On the page', title: 'Popup, no agent (Copy prompt)', size: 'panel', run: (x) => popup(x, () => x.api.d({ type: 'agent', on: false })) },
  { id: 'pins-off', group: 'On the page', title: 'Pins off', size: 'panel', run: (x) => { findings(x); x.api.d({ type: 'settings', patch: { livePins: 'off' } }) } },

  // ── Phone ──
  { id: 'phone-findings', group: 'Phone (390px)', title: 'Findings', size: 'phone', run: (x) => { findings(x); x.open('findings') } },
  { id: 'phone-skills', group: 'Phone (390px)', title: 'Skills', size: 'phone', run: (x) => { x.proto({ skills: 14 }); x.open('skills') } },
  { id: 'phone-confirm', group: 'Phone (390px)', title: 'Confirm run', size: 'phone', run: (x) => { findings(x); x.api.d({ type: 'ask', ask: { what: 'run', skillId: x.skill(2) } }) } },
  { id: 'phone-popup', group: 'Phone (390px)', title: 'Popup', size: 'phone', run: (x) => popup(x) },

  // ── Alerts ──
  { id: 'notch-connect-failed', group: 'Alerts', title: 'Connecting fails (notch)', size: 'notch', run: (x) => { findings(x); x.proto({ connect: 'fails' }); x.api.d({ type: 'agent', on: false }); x.api.d({ type: 'connectFailed', reason: 'Claude Code isn’t running' }) } },
  { id: 'findings-connect-failed', group: 'Alerts', title: 'Connecting fails', size: 'panel', run: async (x) => { findings(x); x.proto({ connect: 'fails' }); await x.wait(50); x.api.d({ type: 'agent', on: false }); x.open('findings'); x.api.d({ type: 'connectFailed', reason: 'Claude Code isn’t running' }) } },
  { id: 'notch-agent-lost', group: 'Alerts', title: 'Agent drops mid-run (notch)', size: 'notch', run: (x) => lose(x, false) },
  { id: 'findings-agent-lost', group: 'Alerts', title: 'Agent drops mid-run', size: 'panel', run: (x) => lose(x, true) },
  { id: 'notch-stopped', group: 'Alerts', title: 'You stop a run (notch)', size: 'notch', run: (x) => stop(x, false) },
  { id: 'findings-stopped', group: 'Alerts', title: 'You stop a run', size: 'panel', run: (x) => stop(x, true) },
  { id: 'notch-fix-failed', group: 'Alerts', title: 'Fix fails (notch)', size: 'notch', run: async (x) => { findings(x); await x.wait(50); const id = x.first(); if (id) fixFails(x, id); x.api.d({ type: 'flash', flash: 'fixFailed' }) } },
  { id: 'popup-fix-failed', group: 'Alerts', title: 'Fix fails (popup)', size: 'panel', run: (x) => popup(x, (id) => fixFails(x, id)) },
  { id: 'findings-fix-failed', group: 'Alerts', title: 'Some fixes fail', size: 'panel', run: async (x) => {
    findings(x); await x.wait(50); x.open('findings')
    const open = x.api.get().findings.filter((f) => f.status === 'open')
    open.slice(0, 2).forEach((f) => fixFails(x, f.id))
    open.slice(2, 4).forEach((f) => { x.api.d({ type: 'finding', id: f.id, patch: { status: 'fixing' } }); x.api.d({ type: 'finding', id: f.id, patch: { status: 'fixed' } }) })
  } },
  { id: 'findings-alert-stack', group: 'Alerts', title: 'Several alerts at once', size: 'panel', run: async (x) => { await failed(x, true); const id = x.first(); if (id) fixFails(x, id); x.api.d({ type: 'agent', on: false }) } },
  { id: 'findings-gone', group: 'Alerts', title: 'Element gone from the page', size: 'panel', run: async (x) => { x.proto({ findings: 0 }); await x.wait(50); x.api.d({ type: 'addFindings', items: [GONE, ...findingsForSkill({ id: x.skill(1), name: 'emil-design-eng' })] }); x.open('findings') } },
  { id: 'popup-gone', group: 'Alerts', title: 'Element gone (popup)', size: 'panel', run: async (x) => { x.proto({ findings: 0 }); await x.wait(50); x.api.d({ type: 'addFindings', items: [GONE] }); await x.wait(50); x.api.d({ type: 'popup', id: GONE.id }) } },
  { id: 'findings-other-pages', group: 'Alerts', title: 'Findings on another page', size: 'panel', run: async (x) => { x.proto({ findings: 0 }); await x.wait(50); x.api.d({ type: 'addFindings', items: [...findingsForSkill({ id: x.skill(1), name: 'emil-design-eng' }), ...OTHER_PAGE] }); x.open('findings') } },
  { id: 'popup-typing', group: 'Alerts', title: 'Agent replying', size: 'panel', run: (x) => popup(x, (id) => { x.api.d({ type: 'reply', id, from: 'you', text: 'Why this colour?' }); x.api.d({ type: 'typing', id }) }) },
  { id: 'popup-reply-failed', group: 'Alerts', title: 'Reply didn’t reach the agent', size: 'panel', run: (x) => popup(x, (id) => { x.api.d({ type: 'reply', id, from: 'you', text: 'Why this colour?' }); x.api.d({ type: 'finding', id, patch: { replyFailed: true } }) }) },
]

/** Sets up FRAME_STATE once the overlay is ready, then leaves it alone. */
export function ScenarioDriver() {
  const api = useOv()
  // Review tooling reaches the overlay from outside the frame.
  ;(window as unknown as { __ov?: Api }).__ov = api
  useEffect(() => {
    const sc = SCENARIOS.find((x) => x.id === FRAME_STATE)
    if (!sc?.run) return
    const kit: Kit = {
      api,
      wait: (ms) => new Promise((r) => setTimeout(r, ms)),
      proto: (patch) => api.d({ type: 'proto', patch, skills: patch.skills !== undefined ? mockSkills(patch.skills) : undefined }),
      open: (section, sub = null) => api.d({ type: 'jump', scenario: sc.id, patch: { open: true, section, sub } }),
      first: () => api.get().findings.find((f) => f.status === 'open')?.id,
      skill: (i = 0) => ['web-design-guidelines', 'emil-design-eng', 'make-interfaces-feel-better'][i],
    }
    // A frame shows its state, not the setup: motion is off while it settles,
    // anything already moving is finished, and only then does the review page
    // reveal it. Otherwise a frame scrolled into view plays its whole setup.
    const root = document.documentElement
    root.dataset.ovSettling = ''
    // The overlay's own motion lives in its shadow root: it needs the mark too.
    const own = ovQuery<HTMLElement>('[data-overlay-root]')
    if (own) own.dataset.ovSettling = ''
    const finish = () =>
      allAnimations().forEach((a) => {
        const t = a.effect?.getComputedTiming()
        if (t && t.iterations !== Infinity) a.finish()
      })
    let alive = true
    const t = setTimeout(async () => {
      await sc.run!(kit)
      for (let i = 0; i < 12 && alive; i++) {
        await kit.wait(60)
        finish()
      }
      delete root.dataset.ovSettling
      if (own) delete own.dataset.ovSettling
      window.parent.postMessage({ type: 'ov-ready', state: sc.id }, '*')
    }, 300)
    return () => {
      alive = false
      clearTimeout(t)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}
