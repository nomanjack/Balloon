// skills.sh search, shared by the Overlay server and the prototype's
// /api/skills-search route. No dependencies (Node 18+ fetch).
//
// Uses the same public endpoint as `npx skills find` (GET /api/search, no
// token), and the CLI's ranking: when a multi-word query finds few exact
// matches, it also searches each query minus one word and merges the rest in.
//
// Fast: results are cached for 5 minutes, and identical searches share one
// request. Robust: 3s timeout, one retry on a dropped connection or 5xx, 429s
// passed on with their Retry-After, and every field checked before it's used.

const API = process.env.SKILLS_API_URL || 'https://skills.sh'
const TTL = 5 * 60_000
const MAX_ENTRIES = 300
const TIMEOUT = 3000
const MIN_EXACT = 10
const MAX_MERGED = 25
const OWNER = /^[a-z0-9](?:[a-z0-9-]{0,38})$/i
/** owner/repo on GitHub: the only sources Install will pass to the CLI. */
export const SOURCE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})\/[A-Za-z0-9._-]{1,100}$/
export const SKILL_NAME = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$/

const cache = new Map() // key → { at, results }
const inflight = new Map() // key → Promise<results>
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

export const normalize = (q) => String(q ?? '').trim().replace(/\s+/g, ' ').slice(0, 100)

const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '')

function clean(s) {
  const id = str(s?.id, 200)
  const name = str(s?.name, 100)
  if (!id || !name) return null
  const source = str(s?.source, 200) || id.split('/').slice(0, -1).join('/')
  return {
    id,
    name,
    source,
    installs: typeof s?.installs === 'number' && s.installs >= 0 ? s.installs : 0,
    url: `https://skills.sh/${id.split('/').map(encodeURIComponent).join('/')}`,
    installable: SOURCE.test(source) && SKILL_NAME.test(name),
  }
}

function fail(code, message, extra = {}) {
  const e = new Error(message)
  e.code = code
  Object.assign(e, extra)
  return e
}

async function fetchOnce(q, owner, { limit, timeout = TIMEOUT } = {}) {
  const p = new URLSearchParams({ q })
  if (owner) p.set('owner', owner)
  if (limit) p.set('limit', String(limit))
  let last
  for (let attempt = 0; attempt < 2; attempt++) {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), timeout)
    try {
      const r = await fetch(`${API}/api/search?${p}`, { signal: ctrl.signal, headers: { accept: 'application/json' } })
      if (r.status === 429) throw fail('rate', 'skills.sh is rate-limiting searches', { retryAfter: Number(r.headers.get('retry-after')) || 30 })
      if (r.status >= 500) throw fail('down', `skills.sh answered ${r.status}`)
      if (!r.ok) throw fail('bad', `skills.sh answered ${r.status}`)
      let body
      try {
        body = await r.json()
      } catch {
        throw fail('down', 'skills.sh sent something that isn’t JSON')
      }
      const list = Array.isArray(body?.skills) ? body.skills : []
      const seen = new Set()
      return list.map(clean).filter((s) => s && !seen.has(s.id) && seen.add(s.id))
    } catch (e) {
      const ours = e instanceof Error && typeof e.code === 'string' && ['rate', 'bad', 'down'].includes(e.code)
      const timedOut = !ours && e?.name === 'AbortError'
      last = ours ? e : fail(timedOut ? 'timeout' : 'network', timedOut ? 'skills.sh took too long' : 'Couldn’t reach skills.sh')
      // Retry only what a second try can fix fast: a dropped connection or a 5xx.
      // A timeout already cost 3s, so it isn't retried.
      if (last.code === 'rate' || last.code === 'bad' || last.code === 'timeout') throw last
      if (attempt === 0) await sleep(150)
    } finally {
      clearTimeout(timer)
    }
  }
  throw last
}

async function ranked(q, owner) {
  const exact = await fetchOnce(q, owner)
  const terms = [...new Set(q.split(' '))]
  if (exact.length >= MIN_EXACT || terms.length < 2 || terms.length > 6) return exact
  const subs = terms.map((_, i) => terms.filter((_, j) => j !== i).join(' '))
  const lists = await Promise.all(subs.map((s) => fetchOnce(s, owner).catch(() => [])))
  const seen = new Set(exact.map((s) => s.id))
  const cand = new Map()
  for (const list of lists)
    list.forEach((s, rank) => {
      if (seen.has(s.id)) return
      const c = cand.get(s.id)
      if (c) {
        c.hits++
        c.rank = Math.min(c.rank, rank)
      } else cand.set(s.id, { s, hits: 1, rank })
    })
  const partial = [...cand.values()]
    .sort((a, b) => b.hits - a.hits || a.rank - b.rank || b.s.installs - a.s.installs)
    .slice(0, Math.max(0, MAX_MERGED - exact.length))
    .map((c) => ({ ...c.s, partial: true }))
  return [...exact, ...partial]
}

/** { results } or { error: { code, message, retryAfter? } }. Never throws. */
export async function searchRegistry(query, ownerIn) {
  const q = normalize(query)
  if (q.length < 2) return { error: { code: 'short', message: 'Type at least 2 characters' } }
  const owner = ownerIn && OWNER.test(String(ownerIn)) ? String(ownerIn).toLowerCase() : undefined
  const key = `${q.toLowerCase()}|${owner ?? ''}`
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < TTL) return { results: hit.results, cached: true }
  let p = inflight.get(key)
  if (!p) {
    p = ranked(q, owner).finally(() => inflight.delete(key))
    inflight.set(key, p)
  }
  try {
    const results = await p
    cache.delete(key)
    cache.set(key, { at: Date.now(), results })
    while (cache.size > MAX_ENTRIES) cache.delete(cache.keys().next().value)
    return { results }
  } catch (e) {
    // Serve a stale copy rather than nothing.
    if (hit) return { results: hit.results, stale: true }
    return { error: { code: e.code ?? 'network', message: e.message, ...(e.retryAfter ? { retryAfter: e.retryAfter } : {}) } }
  }
}

/** Opens the connection to skills.sh ahead of the first real search. */
export function warmRegistry() {
  searchRegistry('ui').catch(() => {})
  registryIndex().catch(() => {})
}

// ── One skill's page: its SKILL.md from GitHub ──────────────────────────────
// So the overlay can show what a skill does without sending you to skills.sh.
// Tries the usual places for <name>/SKILL.md in owner/repo, then GitHub's tree
// listing. Cached for 30 minutes; identical lookups share one request.

const INFO_TTL = 30 * 60_000
const infoCache = new Map() // source|name → { at, info }
const infoInflight = new Map()

async function text(url, ms = 4000) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), ms)
  try {
    const r = await fetch(url, { signal: ctrl.signal, headers: { accept: 'text/plain, application/json' } })
    if (r.status === 404) return null
    if (r.status === 403 || r.status === 429) throw fail('rate', 'GitHub is busy')
    if (!r.ok) throw fail('down', 'GitHub isn’t answering')
    return await r.text()
  } catch (e) {
    if (e.code) throw e
    throw fail(e.name === 'AbortError' ? 'timeout' : 'network', e.name === 'AbortError' ? 'GitHub took too long' : 'Couldn’t reach GitHub')
  } finally {
    clearTimeout(timer)
  }
}

/** The name and description at the top of a SKILL.md, each as one line: YAML lets them run over several (`>`, `|`, or indented lines). */
export function frontMatter(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text)
  const out = {}
  if (!m) return out
  const lines = m[1].split(/\r?\n/)
  for (let i = 0; i < lines.length; i++) {
    const kv = /^(name|description):(?:\s+(.*))?$/.exec(lines[i])
    if (!kv) continue
    const first = (kv[2] ?? '').trim()
    const more = []
    while (i + 1 < lines.length && /^(\s|$)/.test(lines[i + 1])) more.push(lines[++i])
    const block = /^[>|][-+\d]*(\s+#.*)?$/.test(first)
    const value = (block ? more : [first, ...more]).join(' ').replace(/\s+/g, ' ').trim()
    out[kv[1]] = block ? value : unquote(value)
  }
  return out
}
function unquote(v) {
  const q = /^"((?:[^"\\]|\\.)*)"|^'((?:[^']|'')*)'/.exec(v)
  if (!q) return v
  if (q[2] !== undefined) return q[2].replace(/''/g, "'").trim()
  try {
    return JSON.parse(`"${q[1]}"`).replace(/\s+/g, ' ').trim()
  } catch {
    return q[1]
  }
}

/** Its name and description, and the body under them. */
function parseSkillMd(md) {
  const m = /^---\r?\n[\s\S]*?\r?\n---\r?\n?([\s\S]*)$/.exec(md)
  return { fields: frontMatter(md), body: m ? m[1] : md }
}

async function findSkillMd(source, name) {
  const raw = (p) => `https://raw.githubusercontent.com/${source}/HEAD/${p.split('/').map(encodeURIComponent).join('/')}`
  // A folder can't hold a colon: "react:components" lives in react-components.
  const dir = name.replace(/:/g, '-')
  for (const p of [`skills/${dir}/SKILL.md`, `${dir}/SKILL.md`, `.claude/skills/${dir}/SKILL.md`]) {
    const md = await text(raw(p))
    if (md) return { md, path: p }
  }
  // Anywhere else in the repo: one tree listing.
  const tree = await text(`https://api.github.com/repos/${source}/git/trees/HEAD?recursive=1`, 5000)
  if (tree) {
    let paths = []
    try {
      paths = (JSON.parse(tree).tree ?? []).map((t) => t.path).filter((p) => typeof p === 'string')
    } catch {}
    const mds = paths.filter((p) => p === 'SKILL.md' || p.endsWith('/SKILL.md'))
    const exact = mds.find((p) => p.endsWith(`/${dir}/SKILL.md`))
    if (exact) {
      const md = await text(raw(exact))
      if (md) return { md, path: exact }
    }
    // The folder can be named differently from the skill (react-best-practices
    // holds vercel-react-best-practices): read the likeliest few and match the
    // name in their frontmatter.
    // Compared with :, _ and . read as -.
    const same = (t) => t.toLowerCase().replace(/[:_.]/g, '-')
    const want = same(name)
    const folder = (p) => same(p.split('/').slice(-2, -1)[0] ?? '')
    const likely = mds
      .map((p) => ({ p, f: folder(p) }))
      .filter(({ f }) => !f || want.includes(f) || f.includes(want))
      .sort((a, b) => b.f.length - a.f.length)
      .slice(0, 4)
    for (const { p } of likely) {
      const md = await text(raw(p))
      if (md && same(parseSkillMd(md).fields.name ?? '') === want) return { md, path: p }
    }
  }
  return null
}

/** { info: { description, sections, path, repo } } or { error }. Never throws. */
export async function skillInfo(sourceIn, nameIn) {
  const source = String(sourceIn ?? '')
  const name = String(nameIn ?? '')
  if (!SOURCE.test(source) || !SKILL_NAME.test(name)) return { error: { code: 'bad', message: 'Not a skill on GitHub' } }
  const key = `${source.toLowerCase()}|${name.toLowerCase()}`
  const hit = infoCache.get(key)
  if (hit && Date.now() - hit.at < INFO_TTL) return { info: hit.info }
  let p = infoInflight.get(key)
  if (!p) {
    p = findSkillMd(source, name).finally(() => infoInflight.delete(key))
    infoInflight.set(key, p)
  }
  try {
    const found = await p
    if (!found) return { error: { code: 'missing', message: 'Couldn’t find its SKILL.md' } }
    const { fields, body } = parseSkillMd(found.md)
    const info = {
      description: str(fields.description, 1200),
      // Its top-level sections, as a table of contents.
      sections: [...body.matchAll(/^##\s+(.+?)\s*#*\s*$/gm)].map((x) => x[1].replace(/[*_`]/g, '').slice(0, 80)).slice(0, 12),
      path: found.path,
      repo: `https://github.com/${source}/blob/HEAD/${found.path}`,
    }
    infoCache.set(key, { at: Date.now(), info })
    while (infoCache.size > MAX_ENTRIES) infoCache.delete(infoCache.keys().next().value)
    return { info }
  } catch (e) {
    if (hit) return { info: hit.info, stale: true }
    return { error: { code: e.code ?? 'network', message: e.message } }
  }
}

// ── A local index, so search answers on every key ───────────────────────────
// skills.sh takes 0.7–1.5s a query. The overlay searches this list in the
// page instead, instantly, and skills.sh's own answer replaces it when it
// lands. Built from broad queries (each returns up to ~130 skills), a few at a
// time; a rate limit stops it early with what it has. Rebuilt hourly.

const SEEDS = ['ui', 'design', 'react', 'next', 'css', 'animation', 'test', 'review', 'code', 'git', 'api', 'data', 'web', 'docs', 'write', 'ai', 'agent', 'python', 'typescript', 'deploy', 'debug', 'security', 'mobile', 'figma', 'pdf', 'sql', 'cloud', 'image', 'video', 'browser', 'skill', 'refactor', 'performance', 'accessibility', 'database', 'marketing']
const INDEX_TTL = 60 * 60_000
let index = { at: 0, skills: [] }
let building = null

export function registryIndex() {
  if (Date.now() - index.at < INDEX_TTL && index.skills.length) return Promise.resolve(index.skills)
  if (!building) {
    building = (async () => {
      const byId = new Map()
      const queue = [...SEEDS]
      let stop = false
      const worker = async () => {
        while (queue.length && !stop) {
          const q = queue.shift()
          try {
            for (const sk of await fetchOnce(q, undefined, { limit: 200, timeout: 8000 })) byId.set(sk.id, sk)
          } catch (e) {
            if (e.code === 'rate') stop = true
          }
        }
      }
      await Promise.all([worker(), worker(), worker()])
      const skills = [...byId.values()].sort((a, b) => b.installs - a.installs)
      if (skills.length) index = { at: Date.now(), skills }
      return index.skills
    })().finally(() => (building = null))
  }
  return building
}

/** The index for the page, compact: [id, name, installs] per skill. */
export async function registryIndexCompact() {
  return (await registryIndex()).map((k) => [k.id, k.name, k.installs])
}
