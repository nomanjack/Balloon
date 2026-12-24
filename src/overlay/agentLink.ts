// The page's side of the Balloon server (server/balloon-server.mjs): your
// agent starts that server, and the page talks to it on this machine only.
// When it doesn't answer there's no agent (the demo app has a stand-in, see demo.ts).
import type { Finding, Severity, Skill, SkillMode } from './model'
import { isOverlayNode, selectorFor } from './dom'
import { promptFor } from './FindingCard'
import { rangeLabel } from './host'

const PORT = Number(process.env.NEXT_PUBLIC_BALLOON_PORT ?? process.env.NEXT_PUBLIC_OVERLAY_PORT ?? 4848)
export let ENDPOINT = `http://127.0.0.1:${PORT}`
/** From `<Balloon port>`. */
export const setPort = (port = PORT) => void (ENDPOINT = `http://127.0.0.1:${port}`)

export interface LinkItem {
  id: string
  /** The fix. Absent when the finding was only talked about. */
  status?: 'sent' | 'picked' | 'fixed' | 'failed'
  note?: string
  reason?: string
  /** Your latest reply: waiting for the agent, or being read by it. */
  reply?: 'waiting' | 'reading' | null
  /** The whole conversation on this finding, oldest first: the server keeps it, so it survives a reload. */
  thread?: { from: 'you' | 'agent'; text: string; at: number }[]
}
export interface LinkRunFinding {
  id: string
  selector: string
  message: string
  severity: Severity
  detail?: string
  before?: string
  after?: string
  file?: string
  source: string
  sourceName: string
}
export interface LinkRun {
  id: string
  /** The page it ran on. */
  page?: string
  status: 'sent' | 'picked' | 'done' | 'failed' | 'stopped'
  reason?: string
  findings: LinkRunFinding[]
}
export interface LinkStatus {
  /** The agent attached to the server, e.g. "claude-code". Null when none has said hello. */
  agent: string | null
  items: LinkItem[]
  runs?: LinkRun[]
}

/** Null when no Overlay server is running. */
export async function getStatus(signal?: AbortSignal): Promise<LinkStatus | null> {
  try {
    const r = await fetch(`${ENDPOINT}/status`, { signal, cache: 'no-store' })
    if (!r.ok) return null
    return (await r.json()) as LinkStatus
  } catch {
  return null
  }
}

const payload = (f: Finding) => ({
  id: f.id,
  message: f.message,
  detail: f.detail,
  label: f.label,
  selector: f.selector,
  file: f.file,
  before: f.before,
  after: f.after,
    sourceName: f.sourceName,
    page: window.location.href,
    width: f.width,
    layout: f.width ? (rangeLabel(f.width) ?? undefined) : undefined,
    prompt: promptFor(f),
})

async function post(path: string, body: unknown) {
  try {
    const r = await fetch(`${ENDPOINT}${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
    return r.ok
  } catch {
    return false
  }
}

/** Sends findings for the agent to fix. False when the server can't be reached. */
export const sendFindings = (list: Finding[]) => post('/send', { findings: list.map(payload) })

/** Sends your reply on a finding for the agent to answer. */
export const sendReply = (f: Finding, text: string) => post('/reply', { finding: payload(f), text })

/** The skills in this machine's three skill folders. Null when the server can't be reached. */
export async function getSkills(): Promise<Skill[] | null> {
  try {
    const r = await fetch(`${ENDPOINT}/skills`, { cache: 'no-store' })
    if (!r.ok) return null
    return ((await r.json()) as { skills: Skill[] }).skills
  } catch {
    return null
  }
}

/** Asks your agent to run a skill on this page. */
export const sendRun = (runId: string, skill: string, mode: SkillMode, width: number) =>
  post('/run', { runId, skill, mode, page: window.location.href, width, outline: pageOutline() })

export const sendStop = (runId: string) => post('/stop', { runId })

const STYLES = ['color', 'background-color', 'font-size', 'font-weight', 'line-height', 'padding', 'margin', 'gap', 'border', 'border-radius', 'box-shadow', 'transition', 'opacity', 'z-index'] as const
const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'LINK', 'META', 'BR', 'PATH', 'G', 'DEFS'])
const INTERACTIVE = new Set(['A', 'BUTTON', 'INPUT', 'SELECT', 'TEXTAREA', 'SUMMARY', 'LABEL', 'IMG', 'SVG', 'VIDEO'])

/**
 * What a CLI agent can't see for itself: the rendered page. One line per element
 * that shows something (its own text, a control, or a visible box), with a
 * selector it can report against and the styles a design skill looks at.
 */
export function pageOutline() {
  const out: Record<string, unknown>[] = []
  for (const el of document.querySelectorAll<HTMLElement>('body *')) {
    if (out.length >= 300) break
    if (SKIP.has(el.tagName.toUpperCase()) || isOverlayNode(el)) continue
    const r = el.getBoundingClientRect()
    if (r.width < 1 || r.height < 1) continue
    const cs = getComputedStyle(el)
    if (cs.visibility === 'hidden' || cs.display === 'none') continue
    const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent?.trim()).filter(Boolean).join(' ')
    const boxy = cs.backgroundColor !== 'rgba(0, 0, 0, 0)' || cs.borderStyle !== 'none' || cs.boxShadow !== 'none'
    if (!own && !boxy && !INTERACTIVE.has(el.tagName.toUpperCase())) continue
    const styles: Record<string, string> = {}
    for (const k of STYLES) {
      const v = cs.getPropertyValue(k)
      // Only what's set: no defaults (no border, no transition, full opacity) to wade through.
      const unset = !v || v === 'none' || v === 'normal' || v === '0px' || v === 'rgba(0, 0, 0, 0)' || (k === 'opacity' && v === '1') || (k === 'z-index' && v === 'auto') || (k === 'border' && v.startsWith('0px')) || (k === 'transition' && (v === 'all' || v.startsWith('all 0s')))
      if (!unset) styles[k] = v
    }
    out.push({
      selector: selectorFor(el),
      tag: el.tagName.toLowerCase(),
      ...(el.className && typeof el.className === 'string' ? { class: el.className.slice(0, 80) } : {}),
      ...(own ? { text: own.slice(0, 80) } : {}),
      box: `${Math.round(r.width)}x${Math.round(r.height)} at ${Math.round(r.left + window.scrollX)},${Math.round(r.top + window.scrollY)}`,
      styles,
    })
  }
  return out
}
