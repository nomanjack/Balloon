#!/usr/bin/env node
// Kite server: runs designers for the page.
//
// Start it in your project's folder. The page sends an element and a brief;
// each take is drawn by its own `claude -p`, several at once. Designers can only
// read the project. Nothing is written until you press Keep, which starts one
// builder that may edit files (and has no shell). Listens on 127.0.0.1 only.
import http from 'node:http'
import { spawn, execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join, relative, resolve } from 'node:path'
import { randomUUID } from 'node:crypto'
import { BUILDER, DESIGNER, FIXER, JOBS, KEEP_SCHEMA, TAKE_SCHEMA, fixPrompt, keepPrompt, pluginBrief, takePrompt } from './kite-prompts.mjs'
import { readSkills } from './skills.mjs'

const PORT = Number(process.env.KITE_PORT || 4849)
const ROOT = resolve(process.argv[2] ?? process.cwd())
const AT_ONCE = Math.max(1, Number(process.env.KITE_DESIGNERS) || 4)
const AGENT = process.env.KITE_AGENT || 'claude'
const TIME_LIMIT = 10 * 60_000
const log = (...a) => console.log('[kite]', ...a)

// ── What's kept ─────────────────────────────────────────────────────────────
// Takes cost minutes, so they outlive a restart: .kite/ ignores itself in git.
const DIR = join(ROOT, '.kite')
const FILE = join(DIR, 'session.json')
/** @type {any[]} newest first */
let jobs = []
/** Its pin's number, kept while it lives. */
const nextN = () => Math.max(0, ...jobs.map((j) => j.n ?? 0)) + 1
try {
  jobs = JSON.parse(readFileSync(FILE, 'utf8')).jobs
  for (const j of [...jobs].reverse()) {
    j.n ??= nextN()
    for (const t of j.takes) if (t.status === 'working' || t.status === 'waiting') Object.assign(t, { status: 'failed', error: 'Kite was closed before this one finished' })
    if (j.kept?.status === 'writing') j.kept = { ...j.kept, status: 'failed', summary: 'Kite was closed while writing. Check your changes in git.' }
  }
} catch {}

// Any skill on this machine can design here: that's what a plugin is. The page
// sends its id; the file comes from this list, never from the page.
let shelf = { at: 0, list: [] }
function plugins() {
  if (Date.now() - shelf.at < 10_000) return shelf.list
  try {
    shelf = { at: Date.now(), list: readSkills(ROOT) }
  } catch (e) {
    shelf.at = Date.now()
    log(`couldn't read skills: ${e.message}`)
  }
  return shelf.list
}

const clients = new Set()
const publicJob = ({ context, ...j }) => ({ ...j, takes: j.takes.map(({ brief, lens, refs, ...t }) => t) })
const snapshot = () => `data: ${JSON.stringify({ project: basename(ROOT), jobs: jobs.map(publicJob), plugins: plugins().map(({ id, name, description, folder, tag, errorText }) => ({ id, name, description: text(description, 300), folder, tag, errorText })) })}\n\n`
let due = null
function changed() {
  if (due) return
  due = setTimeout(() => {
    due = null
    const s = snapshot()
    for (const c of clients) c.write(s)
    save()
  }, 120)
}
function save() {
  try {
    mkdirSync(DIR, { recursive: true })
    if (!existsSync(join(DIR, '.gitignore'))) writeFileSync(join(DIR, '.gitignore'), '*\n')
    writeFileSync(`${FILE}.tmp`, JSON.stringify({ jobs }))
    renameSync(`${FILE}.tmp`, FILE)
  } catch (e) {
    log(`couldn't save: ${e.message}`)
  }
}

// ── Running an agent ────────────────────────────────────────────────────────
const running = new Map() // take id, or job id for a builder → child
const SECRETS = ['Read(.env)', 'Read(.env.*)', 'Read(**/.env)', 'Read(**/.env.*)']

function runAgent({ key, prompt, system, schema, write, dir, onActivity, onFile }) {
  return new Promise((done) => {
    const tools = write ? 'Read,Grep,Glob,Edit,Write' : 'Read,Grep,Glob'
    const args = [
      '-p', '--output-format', 'stream-json', '--verbose', '--include-partial-messages', '--no-session-persistence', '--strict-mcp-config',
      '--tools', tools, '--permission-mode', write ? 'acceptEdits' : 'dontAsk', '--allowedTools', 'Read,Grep,Glob',
      '--disallowedTools', SECRETS.join(','), '--append-system-prompt', system, '--json-schema', JSON.stringify(schema),
      // A plugin may come with files of its own to read.
      ...(dir ? ['--add-dir', dir] : []),
      ...(process.env.KITE_MODEL ? ['--model', process.env.KITE_MODEL] : []),
    ]
    const js = /\.mjs$/.test(AGENT)
    const child = spawn(js ? process.execPath : AGENT, js ? [AGENT, ...args] : args, { cwd: ROOT, stdio: ['pipe', 'pipe', 'pipe'] })
    running.set(key, child)
    let result = null
    let err = ''
    let buf = ''
    let over = false
    const finish = (r) => {
      if (over) return
      over = true
      clearTimeout(timer)
      if (running.get(key) === child) running.delete(key)
      done(r)
    }
    const timer = setTimeout(() => {
      child.kill('SIGTERM')
      finish({ error: 'It took over 10 minutes and was stopped' })
    }, TIME_LIMIT)
    child.on('error', (e) => finish({ error: e.code === 'ENOENT' ? 'Claude Code isn’t installed here, or isn’t on your PATH' : e.message }))
    child.stdin.on('error', () => {})
    child.stdin.end(prompt)
    child.stderr.on('data', (c) => (err = (err + c).slice(-600)))
    child.stdout.setEncoding('utf8')
    child.stdout.on('data', (c) => {
      buf += c
      let i
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i)
        buf = buf.slice(i + 1)
        let m
        try {
          m = JSON.parse(line)
        } catch {
          continue
        }
        if (m.type === 'result') result = m
        const block = m.type === 'stream_event' && m.event?.type === 'content_block_start' ? m.event.content_block : null
        if (block?.type === 'thinking') onActivity('Thinking it through')
        if (block?.type === 'tool_use' && block.name === 'StructuredOutput') onActivity(write ? 'Finishing up' : 'Drawing')
        if (m.type === 'assistant')
          for (const b of m.message?.content ?? []) {
            if (b.type !== 'tool_use') continue
            const f = b.input?.file_path
            if (f && b.name === 'Read') onActivity(`Reading ${basename(f)}`)
            else if (f && (b.name === 'Edit' || b.name === 'Write')) {
              onActivity(`Editing ${basename(f)}`)
              onFile?.(resolve(ROOT, f))
            } else if (b.name === 'Grep' || b.name === 'Glob') onActivity('Looking through the project')
          }
      }
    })
    child.on('close', (code, signal) => {
      if (result?.structured_output && !result.is_error) return finish({ out: result.structured_output })
      if (signal) return finish({ error: 'Stopped' })
      finish({ error: (typeof result?.result === 'string' && result.result) || err.trim().split('\n').pop() || `The agent stopped without a design (exit ${code})` })
    })
  })
}

// ── Takes ───────────────────────────────────────────────────────────────────
const queue = []
let busy = 0
function pump() {
  while (busy < AT_ONCE && queue.length) {
    const { job, take } = queue.shift()
    if (take.status !== 'waiting') continue
    busy++
    draw(job, take).finally(() => {
      busy--
      pump()
    })
  }
}
/** Things on the page they pointed at while talking, besides the element itself. */
const cleanRefs = (list) => (Array.isArray(list) ? list : []).slice(0, 5).map((r) => ({ word: text(r?.word, 60), label: text(r?.label, 120), html: text(r?.html, 10_000), rules: text(r?.rules, 10_000) }))
const text = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '')

async function draw(job, take) {
  Object.assign(take, { status: 'working', startedAt: Date.now(), activity: 'Getting started' })
  changed()
  const others = take.from ? job.takes.filter((t) => t.status === 'ready' && t !== take) : []
  const r = await runAgent({
    key: take.id,
    system: DESIGNER,
    prompt: takePrompt({ job, take, others }),
    schema: TAKE_SCHEMA,
    dir: job.plugin?.dir,
    onActivity: (a) => {
      if (take.status !== 'working' || take.activity === a) return
      take.activity = a
      changed()
    },
  })
  if (take.status !== 'working') return // stopped or removed meanwhile
  take.ms = Date.now() - take.startedAt
  if (!r.out?.html?.trim()) Object.assign(take, { status: 'failed', error: text(r.error, 300) || 'It came back empty' })
  else Object.assign(take, { status: 'ready', title: text(r.out.title, 80), why: text(r.out.why, 300), html: text(r.out.html, 300_000), css: text(r.out.css, 200_000) })
  log(`${job.label} / ${take.name}: ${take.status} in ${Math.round(take.ms / 1000)}s${take.error ? ` (${take.error})` : ''}`)
  changed()
}

const newTake = (name, brief, more) => ({ id: randomUUID().slice(0, 8), name, brief, status: 'waiting', ...more })
function start(job, takes) {
  for (const take of takes) queue.push({ job, take })
  changed()
  pump()
}
function stop(take) {
  if (take.status !== 'working' && take.status !== 'waiting') return
  Object.assign(take, { status: 'failed', error: 'Stopped' })
  running.get(take.id)?.kill('SIGTERM')
}

// ── Keep, and undo ──────────────────────────────────────────────────────────
// Before the builder starts, the working tree is recorded as a git tree through
// a throwaway index: your own index, stash and branch aren't touched.
const git = (args, env) => execFileSync('git', args, { cwd: ROOT, env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 28 })
function recordTree() {
  const index = join(tmpdir(), `kite-index-${randomUUID()}`)
  try {
    git(['add', '-A', '.'], { GIT_INDEX_FILE: index })
    return git(['write-tree'], { GIT_INDEX_FILE: index }).toString().trim()
  } catch {
    return null
  } finally {
    rmSync(index, { force: true })
  }
}
/** A file as it was in a recorded tree. Null when it wasn't there. */
function fileIn(tree, file) {
  try {
    return git(['cat-file', 'blob', `${tree}:./${file}`])
  } catch {
    return null
  }
}
const now = (file) => (existsSync(join(ROOT, file)) ? readFileSync(join(ROOT, file)) : null)
const same = (a, b) => (a && b ? a.equals(b) : a === b)

let building = null
/** Builds a take, or, for something a check found, fixes it. */
async function keep(job, take, ask = '') {
  building = job
  const files = new Set()
  const before = recordTree()
  job.kept = { takeId: take?.id ?? '', status: 'writing', activity: 'Finding the code', startedAt: Date.now(), files: [] }
  changed()
  const r = await runAgent({
    key: job.id,
    write: true,
    system: take ? BUILDER : FIXER,
    prompt: take ? keepPrompt({ job, take }) : fixPrompt({ job, ask }),
    schema: KEEP_SCHEMA,
    onFile: (f) => files.add(relative(ROOT, f)),
    onActivity: (a) => {
      job.kept.activity = a
      changed()
    },
  })
  building = null
  const after = before && recordTree()
  const list = [...files].filter((f) => !f.startsWith('..') && (!after || !same(fileIn(before, f), fileIn(after, f))))
  const ok = r.out?.done === true && list.length > 0
  job.kept = {
    takeId: take?.id ?? '',
    status: ok ? 'done' : 'failed',
    summary: text(r.out?.summary, 600) || text(r.error, 300) || 'Nothing was changed',
    files: list,
    ...(before && after && list.length ? { before, after } : {}),
  }
  log(`${job.label}: ${ok ? `kept “${take?.title ?? job.found.message}” in ${list.join(', ')}` : `couldn't keep (${job.kept.summary})`}`)
  changed()
}
function undo(job) {
  const { before, after, files } = job.kept ?? {}
  if (!before || !after) return 'There’s nothing recorded to undo'
  // Someone's later edits are worth more than a clean undo.
  const edited = files.filter((f) => !same(now(f), fileIn(after, f)))
  if (edited.length) return `${edited.join(', ')} changed since, so undo would lose that work`
  for (const f of files) {
    const old = fileIn(before, f)
    if (old) writeFileSync(join(ROOT, f), old)
    else rmSync(join(ROOT, f), { force: true })
  }
  job.kept = null
  log(`${job.label}: undone`)
  changed()
  return null
}

// ── HTTP, for the page ──────────────────────────────────────────────────────
// The same rule as Balloon: only pages on this machine, by this machine's own
// name. JSON bodies force a preflight, which the origin check answers.
const LOCAL = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/
const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/
const MAX_BODY = 1024 * 1024

function send(res, status, body, origin) {
  res.writeHead(status, { 'content-type': 'application/json', 'access-control-allow-origin': origin, vary: 'origin' })
  res.end(JSON.stringify(body))
}

/** The oldest go first, but not one that's being drawn or written, or could still be undone. */
function trim() {
  for (let i = jobs.length - 1; i >= 0 && jobs.length > 40; i--) if (!jobs[i].kept && !jobs[i].takes.some((t) => running.has(t.id) || t.status === 'waiting')) jobs.splice(i, 1)
}
const CHECKS = new Set(['responsive', 'speed'])

const routes = {
  /** What a check measured on the page. A new run replaces what the last one left open. */
  '/found'(b) {
    if (!CHECKS.has(b.check) || !Array.isArray(b.items)) return 'Needs a check and what it found'
    const page = text(b.page, 500)
    jobs = jobs.filter((j) => j.kind !== b.check || j.page !== page || j.kept)
    for (const f of b.items.slice(0, 8)) {
      if (!text(f?.message, 1) || !text(f.selector, 1)) continue
      const found = { rule: text(f.rule, 40), message: text(f.message, 120), detail: text(f.detail, 300), severity: ['error', 'warning'].includes(f.severity) ? f.severity : 'suggestion', ...(Number.isFinite(f.width) ? { width: f.width } : {}) }
      jobs.unshift({ id: randomUUID().slice(0, 8), n: nextN(), kind: b.check, brief: '', label: text(f.label, 120), selector: text(f.selector, 1000), page, at: Date.now(), kept: null, found, context: { path: page, html: text(f.html, 20_000) }, takes: [] })
    }
    trim()
    changed()
    return {}
  },
  /** Measured again once the fix was in. */
  '/checked'(b, job) {
    if (!job?.found || job.kept?.status !== 'done') return 'That isn’t there'
    job.kept.checked = { ok: b.ok === true, text: text(b.text, 200) }
    changed()
    return {}
  },
  '/design'(b) {
    const skill = b.kind === 'plugin' ? plugins().find((k) => k.id === b.plugin) : undefined
    const list = skill ? [[skill.name.slice(0, 60), pluginBrief(skill, readFileSync(skill.path, 'utf8').slice(0, 40_000))]] : Object.hasOwn(JOBS, b.kind) ? JOBS[b.kind] : null
    const c = b.context
    if (!list || !c || !text(c.html, 1) || !text(b.selector, 1)) return 'Needs an element and a job'
    const names = list.map(([n]) => n)
    const job = {
      id: randomUUID().slice(0, 8),
      n: nextN(),
      kind: b.kind,
      ...(skill ? { plugin: { id: skill.id, name: skill.name, dir: dirname(skill.path) } } : {}),
      brief: text(b.brief, 4000).trim(),
      spoken: b.spoken === true,
      label: text(b.label, 120),
      selector: text(b.selector, 1000),
      page: text(c.path, 500),
      at: Date.now(),
      kept: null,
      context: { path: text(c.path, 500), width: Number(c.width) || 0, viewport: Number(c.viewport) || 0, html: text(c.html, 60_000), around: text(c.around, 6000), rules: text(c.rules, 60_000), vocabulary: text(c.vocabulary, 8000) },
      takes: list.map(([n, brief]) => newTake(n, brief, { lens: names.filter((x) => x !== n), refs: cleanRefs(b.refs), spoken: b.spoken === true, seenAt: Number(b.seenAt) || undefined })),
    }
    jobs.unshift(job)
    trim()
    log(`${job.label}: ${names.join(', ')}`)
    start(job, job.takes)
    return { id: job.id }
  },
  '/riff'(b, job) {
    const from = job?.takes.find((t) => t.id === b.take && t.status === 'ready')
    const ask = text(b.ask, 4000).trim()
    if (!from || !ask) return 'Needs a finished take and what to change'
    const n = job.takes.filter((t) => t.from).length + 1
    const take = newTake(`Riff ${n}`, `Start from the take “${from.name}”.`, { from: from.id, ask, refs: cleanRefs(b.refs), spoken: b.spoken === true, seenAt: Number(b.seenAt) || undefined })
    job.takes.push(take)
    start(job, [take])
    return { id: take.id }
  },
  '/retry'(b, job) {
    const take = job?.takes.find((t) => t.id === b.take && t.status === 'failed')
    // A stopped agent may take a moment to go: a new id keeps the two apart.
    if (!take) return 'That take isn’t there'
    Object.assign(take, { id: randomUUID().slice(0, 8), status: 'waiting', error: undefined })
    start(job, [take])
    return { id: take.id }
  },
  '/stop'(b, job) {
    if (!job) return 'That job isn’t there'
    job.takes.forEach(stop)
    changed()
    return {}
  },
  '/remove'(b, job) {
    if (!job) return 'That job isn’t there'
    if (building === job) return 'Wait until it’s in your code'
    job.takes.forEach(stop)
    jobs = jobs.filter((j) => j !== job)
    changed()
    return {}
  },
  '/keep'(b, job) {
    const take = job?.takes.find((t) => t.id === b.take && t.status === 'ready')
    if (!take && !job?.found) return 'That take isn’t ready'
    if (building) return 'Another design is being written into your code. Wait for it to finish.'
    if (job.kept?.status === 'done') return 'Undo the one you kept first'
    keep(job, take, text(b.ask, 2000).trim())
    return {}
  },
  '/undo'(b, job) {
    if (!job) return 'That job isn’t there'
    if (building) return 'Wait until it’s in your code'
    return undo(job) ?? {}
  },
}

const server = http.createServer((req, res) => {
  const origin = req.headers.origin
  if (!LOCAL_HOST.test(req.headers.host ?? '') || !origin || !LOCAL.test(origin)) {
    res.writeHead(403, { 'content-type': 'text/plain' })
    return res.end('Only pages on this machine can talk to Kite\n')
  }
  if (req.method === 'OPTIONS') {
    res.writeHead(204, { 'access-control-allow-origin': origin, 'access-control-allow-methods': 'GET, POST', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '600', vary: 'origin' })
    return res.end()
  }
  const { pathname } = new URL(req.url ?? '/', 'http://127.0.0.1')
  if (req.method === 'GET' && pathname === '/events') {
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', 'access-control-allow-origin': origin, vary: 'origin' })
    res.write(`retry: 2000\n${snapshot()}`)
    clients.add(res)
    return req.on('close', () => clients.delete(res))
  }
  const route = Object.hasOwn(routes, pathname) ? routes[pathname] : null
  if (req.method !== 'POST' || !route) return send(res, 404, { error: 'Not found' }, origin)
  // A plain form post skips the preflight; JSON can't.
  if (!/^application\/json\b/.test(req.headers['content-type'] ?? '')) return send(res, 415, { error: 'Send JSON' }, origin)
  let size = 0
  const chunks = []
  req.on('data', (c) => {
    size += c.length
    if (size > MAX_BODY) req.destroy()
    else chunks.push(c)
  })
  req.on('end', () => {
    try {
      const body = JSON.parse(Buffer.concat(chunks).toString('utf8')) ?? {}
      const r = route(body, jobs.find((j) => j.id === body.job))
      if (typeof r === 'string') return send(res, 400, { error: r }, origin)
      send(res, 200, r, origin)
    } catch (e) {
      log(e.message)
      send(res, 400, { error: 'Couldn’t do that' }, origin)
    }
  })
})

server.on('error', (e) => {
  console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} is taken, probably by another Kite. Close it, or set KITE_PORT.` : e.message)
  process.exit(1)
})
server.listen(PORT, '127.0.0.1', () => {
  log(`ready for ${ROOT}`)
  log('Open your app and press ⌥K. Leave this running.')
})

let closing = false
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP'])
  process.on(sig, () => {
    if (closing) return
    closing = true
    save()
    for (const c of running.values()) c.kill('SIGTERM')
    process.exit(0)
  })
