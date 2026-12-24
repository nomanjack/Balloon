// Domain types shared by the overlay and the mock data. Plumbing replaces the
// mock/ modules later; these shapes are the contract.

export type Severity = 'error' | 'warning' | 'suggestion'
export type SkillMode = 'fix' | 'comment' | 'flag'
export type FindingStatus = 'open' | 'fixing' | 'fixed' | 'dismissed'

export interface ThreadMsg {
  from: 'you' | 'agent'
  text: string
  at: number
}

export interface Finding {
  id: string
  /** Pin number, assigned once when the finding first appears. */
  n: number
  severity: Severity
  /** The skill that reported it. */
  source: string
  sourceName: string
  /** What the skill checked: with source and selector, it keeps a rerun from reporting it twice. */
  rule: string
  /** The problem, as a short sentence-case title: "Low text contrast". */
  message: string
  /** One line of evidence: the measured value and what's expected. */
  detail?: string
  /** Query selector used to place the pin. */
  selector: string
  /** Short display selector, e.g. p.hero-sub */
  label: string
  before?: string
  after?: string
  file?: string
  createdAt: number
  status: FindingStatus
  thread: ThreadMsg[]
  /** For findings kept from an earlier run while no agent is connected. */
  age?: string
  /** Why the last fix didn't land. Cleared when you try again. */
  fixError?: string
  /** The agent's one line on what it changed, once fixed. */
  fixNote?: string
  /** Fixing, but still waiting for your agent to pick it up: Fix turns a ring. */
  queued?: boolean
  /** Your latest reply is waiting for your agent to read it. */
  replySent?: boolean
  /** Your latest reply never reached your agent: the thread offers to send it again. */
  replyFailed?: boolean
  /** Window width (px) when it was found: some problems only exist at some widths. */
  width?: number
  /** The page it was found on, when that isn't this one. */
  route?: string
}

export type NewFinding = Omit<Finding, 'n' | 'createdAt' | 'status' | 'thread'> & { createdAt?: number }

export type SkillTag = 'new' | 'missing' | 'error'

/** A skill's own colour for its pins and dots. Unset: they follow severity. */
export type SkillColor = 'cyan' | 'indigo' | 'magenta'

export interface Skill {
  id: string
  name: string
  description: string
  folder: string
  path: string
  mode: SkillMode
  tag?: SkillTag
  errorText?: string
  /** >1 when the same skill exists in more than one folder. */
  copies?: number
}

/** Where the server looks for skills (readSkills in server/balloon-server.mjs). */
export const SEARCHED_FOLDERS = ['~/.agents/skills', '~/.claude/skills', '.claude/skills in this project', '.agents/skills in this project']
