// skills.sh search from the page.
//
// Fast:
// - Results are cached here for 5 minutes, and a search already in flight is shared.
// - While a query is fetching, results from a shorter query you typed a moment
//   ago are narrowed in place (peek), so the list never goes blank between keys.
// - The first focus on the search field opens the connection (warm).
// Robust:
// - Goes through your agent's Overlay server; when that isn't running, through
//   the prototype's dev server (/api/skills-search). A route that failed is
//   skipped for 30s.
// - Each request times out at 6s. Offline and rate limits are their own errors.
import { DEMO } from './demo'
import { ENDPOINT } from './agentLink'

export interface RegistrySkill {
  id: string
  name: string
  /** owner/repo */
  source: string
  installs: number
  url: string
  /** owner/repo on GitHub with a plain name: Install can pass it to the CLI. */
  installable: boolean
  /** Found by the multi-word fallback, not the exact query. */
  partial?: boolean
}
export type RegistryError = { code: 'offline' | 'rate' | 'down' | 'network' | 'timeout' | 'bad' | 'short'; message: string; retryAfter?: number }
export type RegistryResult = { results: RegistrySkill[]; stale?: boolean } | { error: RegistryError }

const TTL = 5 * 60_000
const cache = new Map<string, { at: number; results: RegistrySkill[] }>()
const inflight = new Map<string, Promise<RegistryResult>>()
const deadUntil = { server: 0, web: 0 }

export const normalize = (q: string) => q.trim().replace(/\s+/g, ' ').slice(0, 100)
const keyOf = (q: string) => normalize(q).toLowerCase()

/** Keeps the order you were shown for q, so searching it again doesn't reshuffle. */
export function remember(q: string, results: RegistrySkill[]) {
  const hit = cache.get(keyOf(q))
  if (hit) hit.results = results
}

export function fresh(q: string) {
  const hit = cache.get(keyOf(q))
  return !!hit && Date.now() - hit.at < TTL
}

/**
 * Something to show right away: this query's cached results, else the
 * longest cached prefix narrowed to it, else the local index searched.
 */
export function peek(q: string): RegistrySkill[] | null {
  const k = keyOf(q)
  const hit = cache.get(k)
  if (hit) return hit.results
  const terms = k.split(' ').map(flat)
  for (let i = k.length - 1; i >= 2; i--) {
    const prev = cache.get(k.slice(0, i))
    if (!prev) continue
    const narrowed = prev.results.filter((s) => terms.every((t) => flat(`${s.name} ${s.source}`).includes(t)))
    // A prefix that narrows to nothing isn't an answer: the index may have one.
    if (narrowed.length) return narrowed
    break
  }
  // Nothing in the index isn't "nothing on skills.sh": wait for its answer.
  const found = idx.list.length ? searchIndex(terms) : []
  return found.length ? found : null
}

// ── The local index ──────────────────────────────────────────────────────────
// A few thousand skills.sh skills, fetched once from the server (which builds
// it from broad queries) and kept in localStorage, so a search answers on the
// first key, before skills.sh does. skills.sh's own answer replaces it when it
// lands.

const IDX_KEY = 'balloon.skillsIndex'
const IDX_TTL = 6 * 60 * 60_000
const SOURCE_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})\/[A-Za-z0-9._-]{1,100}$/
const NAME_RE = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$/
type Row = [id: string, name: string, installs: number]
const idx: { list: (RegistrySkill & { hay: string })[]; at: number; loading: boolean } = { list: [], at: 0, loading: false }

/** Lower case, with hyphens, dots and underscores read as spaces: "react native" finds react-native. */
const flat = (t: string) => t.toLowerCase().replace(/[-_.]+/g, ' ')

function fill(rows: Row[], at: number) {
  idx.at = at
  idx.list = rows.map(([id, name, installs]) => {
    const source = id.split('/').slice(0, -1).join('/')
    return {
      id,
      name,
      source,
      installs,
      url: `https://skills.sh/${id.split('/').map(encodeURIComponent).join('/')}`,
      installable: SOURCE_RE.test(source) && NAME_RE.test(name),
      hay: flat(`${name} ${source}`),
    }
  })
}

/** Names that start with the words first, then names that contain them, then sources; most installed first in each. */
function searchIndex(terms: string[]): RegistrySkill[] {
  const scored: { s: RegistrySkill; rank: number }[] = []
  for (const s of idx.list) {
    if (!terms.every((t) => s.hay.includes(t))) continue
    const name = flat(s.name)
    const rank = name.startsWith(terms[0]) ? 0 : terms.every((t) => name.includes(t)) ? 1 : 2
    scored.push({ s, rank })
  }
  scored.sort((a, b) => a.rank - b.rank || b.s.installs - a.s.installs)
  return scored.slice(0, 25).map(({ s }) => {
    const { hay: _, ...k } = s as RegistrySkill & { hay: string }
    return k
  })
}

/** Loads the index: saved copy at once, a fresh one from the server when it's old. */
export function loadIndex() {
  if (typeof window === 'undefined') return
  if (!idx.list.length) {
    try {
      const saved = JSON.parse(localStorage.getItem(IDX_KEY) ?? 'null') as { at: number; rows: Row[] } | null
      if (saved?.rows?.length) fill(saved.rows, saved.at)
    } catch {
      // A broken copy: fetch a new one.
    }
  }
  if (idx.loading || (idx.list.length && Date.now() - idx.at < IDX_TTL)) return
  idx.loading = true
  const tryRoute = async (url: string) => {
    const r = await fetch(url, { cache: 'no-store' })
    const body = (await r.json()) as { skills?: Row[] }
    if (!Array.isArray(body.skills) || !body.skills.length) throw new Error('empty')
    return body.skills
  }
  tryRoute(`${ENDPOINT}/registry?index=1`)
    .catch((e) => (DEMO ? tryRoute('/api/skills-search?index=1') : Promise.reject(e)))
    .then((rows) => {
      const at = Date.now()
      fill(rows, at)
      try {
        localStorage.setItem(IDX_KEY, JSON.stringify({ at, rows }))
      } catch {
        // Storage full: keep it in memory.
      }
    })
    .catch(() => {})
    .finally(() => (idx.loading = false))
}

async function get(url: string): Promise<RegistryResult | 'unreachable'> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 4500)
  try {
    const r = await fetch(url, { signal: ctrl.signal, cache: 'no-store' })
    let body: RegistryResult
    try {
      body = await r.json()
    } catch {
      return 'unreachable'
    }
    if ('results' in body && Array.isArray(body.results)) return body
    if ('error' in body && body.error?.code) return body
    return 'unreachable'
  } catch (e) {
    if ((e as Error).name === 'AbortError') return { error: { code: 'timeout', message: 'skills.sh took too long' } }
    return 'unreachable'
  } finally {
    clearTimeout(timer)
  }
}

async function fetchVia(q: string): Promise<RegistryResult> {
  const qs = `q=${encodeURIComponent(q)}`
  const now = Date.now()
  const routes: ['server' | 'web', string][] = [
    ['server', `${ENDPOINT}/registry?${qs}`],
    ...(DEMO ? [['web', `/api/skills-search?${qs}`] as ['web', string]] : []),
  ]
  let lastError: RegistryResult | null = null
  for (const [name, url] of routes) {
    if (deadUntil[name] > now) continue
    const r = await get(url)
    if (r === 'unreachable') {
      deadUntil[name] = Date.now() + 30_000
      continue
    }
    if ('results' in r) return r
    lastError = r
    if (r.error.code === 'rate' || r.error.code === 'short') return r
  }
  if (lastError) return lastError
  // Both routes were marked dead: try them again next time instead of never.
  deadUntil.server = deadUntil.web = 0
  return { error: { code: 'network', message: 'Couldn’t reach skills.sh' } }
}

export function search(query: string): Promise<RegistryResult> {
  const q = normalize(query)
  if (q.length < 2) return Promise.resolve({ error: { code: 'short', message: 'Type at least 2 characters' } })
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return Promise.resolve({ error: { code: 'offline', message: 'You’re offline' } })
  const k = keyOf(q)
  const hit = cache.get(k)
  if (hit && Date.now() - hit.at < TTL) return Promise.resolve({ results: hit.results })
  let p = inflight.get(k)
  if (!p) {
    p = fetchVia(q).then((r) => {
      if ('results' in r) {
        cache.delete(k)
        cache.set(k, { at: Date.now(), results: r.results })
        while (cache.size > 300) cache.delete(cache.keys().next().value as string)
      } else if (hit) return { results: hit.results, stale: true }
      return r
    })
    p.finally(() => inflight.delete(k))
    inflight.set(k, p)
  }
  return p
}

let warmedAt = 0
export function warm() {
  loadIndex()
  if (Date.now() - warmedAt < 60_000) return
  warmedAt = Date.now()
  fetch(`${ENDPOINT}/registry?warm=1`, { cache: 'no-store' }).catch(() => {
    if (DEMO) fetch('/api/skills-search?warm=1', { cache: 'no-store' }).catch(() => {})
  })
}

/** Installs with the skills CLI through your agent's Overlay server. Null when the server isn't running. */
export async function install(s: RegistrySkill): Promise<{ ok: boolean; error?: string } | null> {
  try {
    const r = await fetch(`${ENDPOINT}/install`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ source: s.source, name: s.name }) })
    const body = await r.json().catch(() => ({}))
    return r.ok ? { ok: true } : { ok: false, error: body?.error ?? `Install failed (${r.status})` }
  } catch {
    return null
  }
}

export const installCommand = (s: RegistrySkill) => `npx skills add ${s.source} --skill ${s.name}`

export function formatInstalls(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1).replace(/\.0$/, '')}M`
  if (n >= 1000) return `${(n / 1000).toFixed(n >= 10_000 ? 0 : 1).replace(/\.0$/, '')}k`
  return String(n)
}

// ── One skill's page ─────────────────────────────────────────────────────────

export interface SkillInfo {
  description: string
  /** Its SKILL.md's top-level sections. */
  sections: string[]
  /** SKILL.md on GitHub. */
  repo: string
}
export type SkillInfoResult = { info: SkillInfo } | { error: { code: string; message: string } }

const infoCache = new Map<string, SkillInfo>()
const infoInflight = new Map<string, Promise<SkillInfoResult>>()

/** Already fetched: show it at once. */
export const peekInfo = (s: RegistrySkill) => infoCache.get(s.id) ?? null

/** A skill's description and sections, from its SKILL.md. Same routes as search. */
export function skillInfo(s: RegistrySkill): Promise<SkillInfoResult> {
  const hit = infoCache.get(s.id)
  if (hit) return Promise.resolve({ info: hit })
  let p = infoInflight.get(s.id)
  if (!p) {
    const qs = `source=${encodeURIComponent(s.source)}&name=${encodeURIComponent(s.name)}`
    p = (async (): Promise<SkillInfoResult> => {
      let last: SkillInfoResult | null = null
      for (const url of [`${ENDPOINT}/skill-info?${qs}`, ...(DEMO ? [`/api/skill-info?${qs}`] : [])]) {
        try {
          const r = await fetch(url, { cache: 'no-store' })
          const body = (await r.json()) as SkillInfoResult
          if ('info' in body && body.info) {
            infoCache.set(s.id, body.info)
            return body
          }
          if ('error' in body && body.error?.code) {
            last = body
            // Not found is an answer; anything else, try the other route.
            if (body.error.code === 'missing' || body.error.code === 'bad') return body
          }
        } catch {
          // This route isn't there: try the next.
        }
      }
      return last ?? { error: { code: 'network', message: 'Couldn’t reach GitHub' } }
    })().finally(() => infoInflight.delete(s.id))
    infoInflight.set(s.id, p)
  }
  return p
}
