// Mock skill findings. Every selector resolves on the demo page (app/page.tsx),
// so pins have somewhere to land. Plumbing replaces this with agent output.
import type { NewFinding, Severity, Skill } from '../src/overlay/model'

// Copy pattern: a sentence-case title naming the problem,
// then one detail line with the evidence. No trailing periods.
type T = { selector: string; label: string; severity: Severity; rule: string; message: string; detail?: string; before?: string; after?: string; file?: string }

const BY_SKILL: Record<string, T[]> = {
  'web-design-guidelines': [
    { selector: '.features .card:nth-of-type(1)', label: 'article.card', severity: 'suggestion', rule: 'hover', message: 'No hover transition', detail: 'Card changes instantly on hover', before: 'transition: none', after: 'transition: transform .2s', file: 'app/page.tsx' },
    { selector: '.nav-cta', label: 'button.nav-cta', severity: 'warning', rule: 'focus', message: 'Focus outline removed', detail: 'outline: none with no replacement', before: 'outline: none', after: 'outline: 2px solid', file: 'app/page.tsx' },
    { selector: '.hero-shot', label: 'div.hero-shot', severity: 'warning', rule: 'alt text', message: 'Missing accessible name', detail: 'Image has no alt text or label', after: 'role="img" aria-label="…"', file: 'app/page.tsx' },
  ],
  'emil-design-eng': [
    { selector: '.faq details:nth-of-type(1) summary', label: 'summary.faq-q', severity: 'suggestion', rule: 'easing', message: 'Linear easing', detail: 'Accordion opens at a constant speed', before: 'linear', after: 'cubic-bezier(.19,1,.22,1)', file: 'app/page.tsx' },
    { selector: '.cta-primary', label: 'button.cta-primary', severity: 'suggestion', rule: 'timing', message: 'Exit slower than enter', detail: '300ms out, 200ms in', before: '300ms out', after: '150ms out', file: 'app/page.tsx' },
  ],
  'make-interfaces-feel-better': [
    { selector: '.cta-primary', label: 'button.cta-primary', severity: 'suggestion', rule: 'press', message: 'No press feedback', detail: 'Button doesn’t respond when pressed', after: ':active { transform: scale(.97) }', file: 'app/page.tsx' },
    { selector: '.pricing .tier:nth-of-type(2)', label: 'div.tier', severity: 'suggestion', rule: 'depth', message: 'Flat featured tier', detail: 'Border only, add a shadow to lift it', before: 'border: 2px solid', after: 'box-shadow: 0 8px 24px …', file: 'app/page.tsx' },
    { selector: '.quote', label: 'blockquote.quote', severity: 'suggestion', rule: 'rhythm', message: 'Misaligned quote marks', detail: 'Opening mark pushes the text inward', file: 'app/page.tsx' },
  ],
  'second-eye': [
    { selector: '.hero-title', label: 'h1.hero-title', severity: 'suggestion', rule: 'story', message: 'Headline lacks a benefit', detail: 'Says what it is, not why it matters', file: 'app/page.tsx' },
  ],
  choreograph: [{ selector: '.logos', label: 'section.logos', severity: 'suggestion', rule: 'stagger', message: 'Logos enter together', detail: 'Stagger them by 40ms', file: 'app/page.tsx' }],
  'a11y-sweep': [
    { selector: '.faq details:nth-of-type(3) summary', label: 'summary.faq-q', severity: 'error', rule: 'focus order', message: 'Broken focus order', detail: 'Tab skips FAQ items after the third', file: 'app/page.tsx' },
    { selector: '.footer-legal', label: 'p.footer-legal', severity: 'warning', rule: 'size', message: 'Text too small', detail: '10px, minimum 12px', before: '10px', after: '12px', file: 'app/page.tsx' },
  ],
}

// Generic pool for skills without hand-written findings, and for the 60 preset.
const TARGETS: [string, string][] = [
  ['.logo', 'a.logo'], ['.nav-link:nth-of-type(1)', 'a.nav-link'], ['.nav-link:nth-of-type(2)', 'a.nav-link'], ['.nav-link:nth-of-type(3)', 'a.nav-link'],
  ['.nav-cta', 'button.nav-cta'], ['.hero-title', 'h1.hero-title'], ['.hero-sub', 'p.hero-sub'], ['.cta-primary', 'button.cta-primary'],
  ['.cta-secondary', 'button.cta-secondary'], ['.hero-shot', 'div.hero-shot'], ['.logos-label', 'p.logos-label'],
  ['.logo-item:nth-of-type(1)', 'span.logo-item'], ['.logo-item:nth-of-type(3)', 'span.logo-item'], ['.logo-item:nth-of-type(5)', 'span.logo-item'],
  ['.features-title', 'h3.features-title'], ['.features .card:nth-of-type(1)', 'article.card'], ['.features .card:nth-of-type(2)', 'article.card'],
  ['.features .card:nth-of-type(3)', 'article.card'], ['.features .card:nth-of-type(4)', 'article.card'], ['.features .card:nth-of-type(5)', 'article.card'],
  ['.features .card:nth-of-type(6)', 'article.card'], ['.quote', 'blockquote.quote'], ['.quote-author', 'p.quote-author'],
  ['.pricing-title', 'h2.pricing-title'], ['.pricing .tier:nth-of-type(1)', 'div.tier'], ['.pricing .tier:nth-of-type(2)', 'div.tier'],
  ['.pricing .tier:nth-of-type(3)', 'div.tier'], ['.tier:nth-of-type(1) .tier-cta', 'button.tier-cta'], ['.tier:nth-of-type(2) .tier-cta', 'button.tier-cta'],
  ['.tier:nth-of-type(3) .tier-cta', 'button.tier-cta'], ['.faq-title', 'h2.faq-title'], ['.faq details:nth-of-type(1) summary', 'summary.faq-q'],
  ['.faq details:nth-of-type(2) summary', 'summary.faq-q'], ['.faq details:nth-of-type(3) summary', 'summary.faq-q'], ['.faq details:nth-of-type(4) summary', 'summary.faq-q'],
  ['.footer-col:nth-of-type(1)', 'div.footer-col'], ['.footer-col:nth-of-type(2)', 'div.footer-col'], ['.footer-col:nth-of-type(3)', 'div.footer-col'],
  ['.footer-legal', 'p.footer-legal'], ['.promo-badge', 'div.promo-badge'],
]

const MESSAGES: [Severity, string, string, string][] = [
  ['suggestion', 'hover', 'Color-only hover state', 'Add a second cue, like a 1px lift'],
  ['warning', 'focus', 'No visible focus state', 'Keyboard users can’t see where they are'],
  ['suggestion', 'spacing', 'Tight vertical rhythm', 'Gap is smaller than the section above'],
  ['error', 'semantics', 'Clickable div', 'Use a button for keyboard and screen reader support'],
  ['suggestion', 'copy', 'Vague label', 'Say what happens on click'],
  ['warning', 'motion', 'Ignores reduced motion', 'Animates when prefers-reduced-motion is set'],
  ['suggestion', 'alignment', 'Off optical center', 'Sits 1px high'],
  ['warning', 'contrast', 'Low border contrast', '1.2:1 against the surface'],
  ['suggestion', 'type', 'Long line length', 'Over 75 characters per line'],
  ['error', 'states', 'No loading state', 'Stays enabled while the request runs'],
]

function fromTemplate(skill: Pick<Skill, 'id' | 'name'>, t: T, i: number, prefix = ''): NewFinding {
  return { id: `${prefix}${skill.id}:${t.rule}:${i}`, source: skill.id, sourceName: skill.name, ...t }
}

/** What a skill reports when it finishes a run. */
export function findingsForSkill(skill: Pick<Skill, 'id' | 'name'>): NewFinding[] {
  const hand = BY_SKILL[skill.name]
  if (hand) return hand.map((t, i) => fromTemplate(skill, t, i))
  // Generic: two findings picked deterministically from the pool.
  const h = [...skill.name].reduce((a, c) => a + c.charCodeAt(0), 0)
  return [0, 1].map((k) => {
    const [selector, label] = TARGETS[(h + k * 7) % TARGETS.length]
    const [severity, rule, message, detail] = MESSAGES[(h + k * 3) % MESSAGES.length]
    return fromTemplate(skill, { selector, label, severity, rule, message, detail, file: 'app/page.tsx' }, k)
  })
}

/** Fixed sets for the State control: 0, 7 or 60 findings across skills. */
export function presetFindings(count: 0 | 7 | 60, skills: Skill[]): NewFinding[] {
  if (count === 0) return []
  const wdg = { id: skills.find((s) => s.name === 'web-design-guidelines')?.id ?? 'web-design-guidelines', name: 'web-design-guidelines' }
  const seven: NewFinding[] = [
    { id: 'p:contrast', source: wdg.id, sourceName: wdg.name, severity: 'error', rule: 'contrast', message: 'Low text contrast', detail: '2.52:1, needs 4.5:1', selector: '.hero-sub', label: 'p.hero-sub', before: 'color: #a3a3a3', after: '#595959', file: 'app/page.tsx' },
    { id: 'p:heading', source: wdg.id, sourceName: wdg.name, severity: 'error', rule: 'heading order', message: 'Skipped heading level', detail: 'h1 → h3, expected h2', selector: '.features-title', label: 'h3.features-title', before: '<h3>', after: '<h2>', file: 'app/page.tsx' },
    { id: 'p:touch', source: wdg.id, sourceName: wdg.name, severity: 'warning', rule: 'touch target', message: 'Small tap target', detail: '30px, aim for 44px', selector: '.cta-secondary', label: 'button.cta-secondary', before: 'height: 30px', after: '44px', file: 'app/page.tsx' },
    { id: 'p:grid', source: wdg.id, sourceName: wdg.name, severity: 'suggestion', rule: 'spacing grid', message: 'Spacing off the 4px grid', detail: '22px, use 20px or 24px', selector: '.card-offgrid', label: 'article.card', before: '22px', after: '24px', file: 'app/page.tsx' },
    fromTemplate(wdg, BY_SKILL['web-design-guidelines'][0], 0, 'p:'),
    fromTemplate({ id: 'make-interfaces-feel-better', name: 'make-interfaces-feel-better' }, BY_SKILL['make-interfaces-feel-better'][0], 0, 'p:'),
    fromTemplate({ id: 'emil-design-eng', name: 'emil-design-eng' }, BY_SKILL['emil-design-eng'][0], 0, 'p:'),
  ]
  if (count === 7) return seven
  const sources = [wdg, { id: 'emil-design-eng', name: 'emil-design-eng' }, { id: 'make-interfaces-feel-better', name: 'make-interfaces-feel-better' }, { id: 'a11y-sweep', name: 'a11y-sweep' }]
  const out = [...seven]
  for (let i = 0; out.length < 60; i++) {
    const [selector, label] = TARGETS[i % TARGETS.length]
    const [severity, rule, message, detail] = MESSAGES[(i * 3) % MESSAGES.length]
    const src = sources[i % sources.length]
    out.push({ id: `p60:${i}`, source: src.id, sourceName: src.name, severity, rule, message, detail, selector, label, file: 'app/page.tsx' })
  }
  return out
}

/** A finding whose element has since been removed from the page. */
export const GONE: NewFinding = { id: 'x:gone', source: 'web-design-guidelines', sourceName: 'web-design-guidelines', severity: 'warning', rule: 'contrast', message: 'Banner text hard to read', detail: 'White on yellow, 1.9:1', selector: '.launch-banner', label: 'div.launch-banner', file: 'app/page.tsx' }

/** Findings from a run that also looked at another page. */
export const OTHER_PAGE: NewFinding[] = [
  { id: 'x:pricing1', source: 'a11y-sweep', sourceName: 'a11y-sweep', severity: 'error', rule: 'labels', message: 'Toggle has no label', detail: 'Monthly / yearly switch', selector: '.billing-toggle', label: 'button.billing-toggle', file: 'app/pricing/page.tsx', route: '/pricing' },
  { id: 'x:pricing2', source: 'emil-design-eng', sourceName: 'emil-design-eng', severity: 'suggestion', rule: 'easing', message: 'Price jumps on switch', detail: 'Animate the number change', selector: '.price', label: 'span.price', file: 'app/pricing/page.tsx', route: '/pricing' },
]
