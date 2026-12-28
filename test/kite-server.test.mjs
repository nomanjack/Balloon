import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'

const here = (f) => fileURLToPath(new URL(f, import.meta.url))
const PORT = 4900 + (process.pid % 90)
const base = `http://127.0.0.1:${PORT}`
const origin = 'http://localhost:3000'
const dir = mkdtempSync(join(tmpdir(), 'kite-test-'))
const git = (...a) => execFileSync('git', a, { cwd: dir }).toString().trim()
let child

function boot() {
  child = spawn(process.execPath, [here('../server/kite-server.mjs')], { cwd: dir, env: { ...process.env, KITE_PORT: String(PORT), KITE_AGENT: here('./fake-agent.mjs') } })
  return new Promise((ok) => child.stdout.on('data', (c) => /ready/.test(c) && ok()))
}
const post = async (path, body, headers = {}) => {
  const r = await fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json', origin, ...headers }, body: JSON.stringify(body) })
  return { status: r.status, ...(await r.json().catch(() => ({}))) }
}
async function state() {
  const stop = new AbortController()
  const r = await fetch(`${base}/events`, { headers: { origin }, signal: stop.signal })
  let s = ''
  for await (const c of r.body) if ((s += Buffer.from(c)).includes('\n\n')) break
  stop.abort()
  return JSON.parse(s.slice(s.indexOf('data: ') + 6))
}
async function until(id, ok) {
  for (let i = 0; i < 100; i++) {
    const j = (await state()).jobs.find((x) => x.id === id)
    if (j && ok(j)) return j
    await new Promise((r) => setTimeout(r, 50))
  }
  assert.fail('timed out')
}
const design = (kind, brief = '') => post('/design', { kind, brief, selector: '#a', label: 'A', context: { path: '/', html: '<div id="a">x</div>', width: 100, viewport: 1000 } })
const settled = (j) => j.takes.every((t) => t.status === 'ready' || t.status === 'failed')

before(async () => {
  git('init', '-q')
  writeFileSync(join(dir, 'page.txt'), 'committed\n')
  git('add', '.')
  git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'x')
  // Work in progress that undo has to bring back.
  writeFileSync(join(dir, 'page.txt'), 'uncommitted work\n')
  await boot()
})
after(() => {
  child.kill()
  rmSync(dir, { recursive: true, force: true })
})

test('only pages on this machine get in, and only with JSON', async () => {
  assert.equal((await post('/design', {}, { origin: 'https://evil.example' })).status, 403)
  assert.equal((await fetch(`${base}/events`)).status, 403)
  assert.equal((await post('/design', {}, { 'content-type': 'text/plain' })).status, 415)
  assert.equal((await post('/constructor', {})).status, 404)
})

test('explore draws three takes with designers that can only read', async () => {
  const j = await until((await design('explore')).id, settled)
  assert.deepEqual(j.takes.map((t) => t.name), ['Refine', 'Rethink', 'Leap'])
  for (const t of j.takes) assert.equal(t.why, 'tools:Read,Grep,Glob')
  assert.equal(j.context, undefined)
})

test('a failed take says why and can be tried again; a stopped one stops', async () => {
  const j = await until((await design('tidy', 'BREAK')).id, settled)
  assert.equal(j.takes[0].error, 'Not logged in')
  assert.ok((await post('/retry', { job: j.id, take: j.takes[0].id })).id)
  const { id } = await design('fit', 'HANG')
  await until(id, (x) => x.takes[0].status === 'working')
  await post('/stop', { job: id })
  assert.equal((await until(id, settled)).takes[0].error, 'Stopped')
})

test('keep writes, undo brings back uncommitted work and leaves git alone', async () => {
  const { id } = await design('tidy')
  const take = (await until(id, settled)).takes[0].id
  await post('/keep', { job: id, take })
  const j = await until(id, (x) => x.kept?.status === 'done')
  assert.deepEqual(j.kept.files.sort(), ['added.txt', 'page.txt'])
  assert.equal(git('diff', '--cached'), '')
  writeFileSync(join(dir, 'page.txt'), 'edited since\n')
  assert.match((await post('/undo', { job: id })).error, /page\.txt changed since/)
  writeFileSync(join(dir, 'page.txt'), 'new design\n')
  assert.equal((await post('/undo', { job: id })).status, 200)
  assert.equal(readFileSync(join(dir, 'page.txt'), 'utf8'), 'uncommitted work\n')
  assert.ok(!existsSync(join(dir, 'added.txt')))
  assert.equal(git('status', '--short'), 'M page.txt')
})

test('takes survive a restart', async () => {
  const n = (await state()).jobs.length
  await new Promise((r) => setTimeout(r, 200))
  child.kill()
  await new Promise((r) => child.on('close', r))
  await boot()
  assert.equal((await state()).jobs.length, n)
})

test('a check’s findings: listed, fixed straight in the code, undone, and replaced by the next run', async () => {
  const item = { rule: 'wide', severity: 'error', message: 'Wider than the screen', detail: 'At 390px', selector: '#t', label: 'Table', html: '<table></table>' }
  const mine = async () => (await state()).jobs.filter((j) => j.kind === 'responsive')
  assert.equal((await post('/found', { check: 'nope', items: [] })).status, 400)
  assert.equal((await post('/found', { check: 'responsive', page: '/', items: [item, { message: 'no selector' }] })).status, 200)
  const [a] = await mine()
  assert.equal((await mine()).length, 1)
  assert.equal(a.found.message, item.message)
  assert.equal((await post('/keep', { job: a.id, ask: 'let it scroll' })).status, 200)
  assert.equal((await until(a.id, (j) => j.kept?.status !== 'writing')).kept.status, 'done')
  await post('/checked', { job: a.id, ok: true, text: 'gone' })
  assert.deepEqual((await until(a.id, (j) => j.kept.checked)).kept.checked, { ok: true, text: 'gone' })
  assert.equal((await post('/undo', { job: a.id })).status, 200)
  await post('/found', { check: 'responsive', page: '/', items: [] })
  assert.equal((await mine()).length, 0)
})

test('a plugin is a skill from this machine’s own list, never a path from the page', async () => {
  mkdirSync(join(dir, '.claude/skills/calm'), { recursive: true })
  writeFileSync(join(dir, '.claude/skills/calm/SKILL.md'), '---\nname: calm\ndescription: Calmer pages\n---\nUse less.\n')
  let p
  for (let i = 0; i < 60 && !p; i++) {
    p = (await state()).plugins.find((k) => k.name === 'calm')
    if (!p) await new Promise((r) => setTimeout(r, 250))
  }
  assert.equal(p.description, 'Calmer pages')
  assert.equal(p.path, undefined)
  const send = (plugin) => post('/design', { kind: 'plugin', plugin, brief: '', selector: '#a', label: 'A', context: { path: '/', html: '<div></div>' } })
  assert.equal((await send('../../etc/passwd')).status, 400)
  const j = await until((await send(p.id)).id, settled)
  assert.deepEqual([j.plugin.name, j.takes.length, j.takes[0].status], ['calm', 1, 'ready'])
})

test('a design asked for on a phone is drawn for the phone', async () => {
  const { takePrompt } = await import('../server/kite-prompts.mjs')
  const { id } = await post('/design', { kind: 'tidy', brief: 'bigger', seenAt: 390, selector: '#a', label: 'A', context: { path: '/', html: '<div id="a">x</div>', width: 326, viewport: 390 } })
  const job = await until(id, settled)
  assert.equal(job.takes[0].seenAt, 390)
  assert.match(takePrompt({ job: { ...job, context: { html: 'x' } }, take: job.takes[0] }), /at 390px wide/)
})

test('naming a state draws that one; naming none draws them all', async () => {
  const { takesFor } = await import('../server/kite-prompts.mjs')
  const names = (brief) => takesFor('states', brief).map(([n]) => n)
  assert.deepEqual(names('show me the empty state for this section'), ['Empty'])
  assert.deepEqual(names('empty and error states'), ['Empty', 'Error'])
  for (const all of ['', 'the missing states', 'all the states, loading too']) assert.equal(names(all).length, 4)
  assert.equal(takesFor('explore').length, 3)
  assert.equal(takesFor('constructor'), null)
})
