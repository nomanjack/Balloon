// Mock skill discovery. Plumbing replaces this with a real scan of the
// folders below.
import type { Skill } from '../src/overlay/model'

export const SEARCHED_FOLDERS = ['~/.agents/skills', '~/.claude/skills', '.claude/skills in this project']

const H = '~/.agents/skills'
const C = '~/.claude/skills'
const P = 'This project'

type Seed = [name: string, description: string, folder: string, mode: Skill['mode'], enabled: boolean, extra?: Partial<Skill>]

const CORE: Seed[] = [
  ['web-design-guidelines', 'Reviews UI against interface guidelines: hover, focus, motion and copy.', H, 'comment', true],
  ['emil-design-eng', 'Taste for motion, polish and craft in product UI.', H, 'comment', true],
  ['make-interfaces-feel-better', 'Small touches that make an interface feel responsive: press states, easing, feedback.', H, 'fix', true],
]

const MORE: Seed[] = [
  ['ui-cinema', 'Turns a flat page into a staged sequence with entrance choreography.', H, 'comment', false, { tag: 'new' }],
  ['second-eye', 'UX first, pixels second: story, subtraction, hierarchy, states.', H, 'comment', true, { tag: 'missing' }],
  ['lenses', '', H, 'flag', false, { tag: 'error', errorText: 'SKILL.md has no description' }],
  ['web-design-guidelines', 'Reviews UI against interface guidelines: hover, focus, motion and copy.', P, 'comment', true, { copies: 2 }],
  ['choreograph', 'Sequences UI motion so related elements move as one.', P, 'comment', true],
  ['optical-center', 'Optically centres icons and glyphs inside their frames.', P, 'fix', false],
  ['web-animation-design', 'Easing, timing and springs that feel natural.', C, 'comment', false],
  ['signature', 'Component polish at the level of the best designers on X.', C, 'comment', false],
  ['a11y-sweep', 'Keyboard, screen reader and focus order pass.', C, 'flag', true],
  ['copy-tone', 'Rewrites UI copy to be short, plain and specific.', C, 'comment', false],
  ['remotion-best-practices', 'Video and motion in React.', C, 'flag', false],
]

const BULK_NAMES = [
  'grid-audit', 'type-scale', 'color-roles', 'empty-states', 'error-states', 'loading-states', 'form-ux',
  'nav-patterns', 'icon-consistency', 'dark-mode-check', 'rtl-ready', 'perf-paint', 'image-weights',
  'responsive-breaks', 'focus-order', 'hover-intent', 'microcopy', 'onboarding-flow', 'table-density',
  'chart-hygiene', 'toast-timing', 'modal-avoider', 'scroll-behaviour', 'sticky-headers', 'card-anatomy',
  'button-hierarchy',
]

function make([name, description, folder, mode, , extra]: Seed, i: number): Skill {
  const base = folder === P ? '.claude/skills' : folder
  return {
    id: folder === P && name === 'web-design-guidelines' ? 'web-design-guidelines@project' : name,
    name,
    description,
    folder,
    path: `${base}/${name}/SKILL.md`,
    mode,
    ...extra,
  }
}

export function mockSkills(count: 0 | 3 | 14 | 40): Skill[] {
  if (count === 0) return []
  const seeds = count === 3 ? CORE : [...CORE, ...MORE]
  let list = seeds.map(make)
  if (count === 14) {
    // In the 14 set the home copy of web-design-guidelines is shadowed by the project's.
    list = list.filter((s) => s.id !== 'web-design-guidelines')
  }
  if (count === 40) {
    list = list.filter((s) => s.id !== 'web-design-guidelines')
    BULK_NAMES.forEach((n, i) =>
      list.push(make([n, `Checks ${n.replace(/-/g, ' ')} across the page.`, i % 2 ? C : H, i % 3 ? 'comment' : 'flag', i % 4 === 0], i)),
    )
  }
  return list
}
