// The skills on this machine, for Balloon's server and Kite's.
import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { frontMatter } from './registry.mjs'

// ── Skills on this machine ──────────────────────────────────────────────────
// The folders the Skills section names. The agent gets the path from this list,
// never from the page, so a page can't point it at another file.
const folders = (cwd) => [
  [join(homedir(), '.agents/skills'), '~/.agents/skills'],
  [join(homedir(), '.claude/skills'), '~/.claude/skills'],
  [join(cwd, '.claude/skills'), 'This project'],
]
/** Codex's folders in a project: .agents/skills here and in each parent up to the repository's root. Outside a repository, only here. */
const repoFolders = (cwd) => {
  const up = [cwd]
  while (!existsSync(join(up.at(-1), '.git'))) {
    const parent = dirname(up.at(-1))
    if (parent === up.at(-1)) return [join(up[0], '.agents/skills')]
    up.push(parent)
  }
  return up.map((d) => join(d, '.agents/skills'))
}
/** Every folder with a SKILL.md under `root`, as Codex looks: nested ones and links too, not hidden ones, 6 levels down. */
function skillFolders(root) {
  const out = []
  const seen = new Set()
  let level = [root]
  for (let depth = 0; depth <= 6 && level.length; depth++) {
    const next = []
    for (const dir of level) {
      try {
        const real = realpathSync(dir)
        // A link back up the tree, or an unreasonable number of folders.
        if (seen.has(real) || seen.size >= 2000) continue
        seen.add(real)
        if (depth && existsSync(join(dir, 'SKILL.md'))) out.push(dir)
        for (const e of readdirSync(dir, { withFileTypes: true })) if (!e.name.startsWith('.') && !e.isFile()) next.push(join(dir, e.name))
      } catch {
        // Not a folder, or not readable.
      }
    }
    level = next
  }
  return out
}
/** Everything found from this project's folder. */
export function readSkills(cwd = process.cwd()) {
  const found = []
  const files = new Set()
  const add = (dir, folder, once) => {
    const path = join(dir, 'SKILL.md')
    let real
    try {
      if (!statSync(path).isFile()) return
      real = realpathSync(path)
    } catch {
      return
    }
    if (once && files.has(real)) return
    files.add(real)
    let fm = {}
    try {
      fm = frontMatter(readFileSync(path, 'utf8'))
    } catch {}
    const name = fm.name || basename(dir)
    found.push({ name, description: fm.description ?? '', folder, path, ...(fm.description ? {} : { tag: 'error', errorText: 'SKILL.md has no description' }) })
  }
  for (const [dir, folder] of folders(cwd)) if (existsSync(dir)) for (const entry of readdirSync(dir)) add(join(dir, entry), folder)
  // Projects often link .claude/skills and .agents/skills together: the same file is one skill, not two copies.
  for (const root of repoFolders(cwd)) for (const dir of skillFolders(root)) add(dir, 'This project', true)
  // The same skill in more than one folder: each copy says so, and gets its own id.
  const count = new Map()
  for (const k of found) count.set(k.name, (count.get(k.name) ?? 0) + 1)
  const ids = new Set()
  return found.map((k) => {
    // The path when two copies are in the same project.
    const id = [k.name, `${k.name}@${k.folder}`, `${k.name}@${k.path.replace(homedir(), '~')}`].find((x) => !ids.has(x))
    ids.add(id)
    const copies = count.get(k.name)
    return { id, ...k, mode: 'comment', ...(copies > 1 ? { copies } : {}) }
  })
}
