'use client'
// TEMPORARY design options page (Noman's /review notes #45, #49, #51/#52, #53/#56).
// Static mocks only: nothing here ships. Pick a letter per section.
import { useState, type CSSProperties, type ReactNode } from 'react'
import { C, GLOBAL_CSS, MONO, R, SP, T, TAB, tint, themeCSS, PANEL_W, RAIL_W } from '../../../src/overlay/tokens'
import { IconMagnifyingGlass } from '@central-icons-react/round-outlined-radius-2-stroke-2/IconMagnifyingGlass'
import { IconCrossMedium } from '@central-icons-react/round-outlined-radius-2-stroke-2/IconCrossMedium'
import { IconChevronLeftMedium } from '@central-icons-react/round-outlined-radius-2-stroke-2/IconChevronLeftMedium'
import { IconSquareBehindSquare1 } from '@central-icons-react/round-outlined-radius-2-stroke-2/IconSquareBehindSquare1'
import { IconPlusMedium } from '@central-icons-react/round-outlined-radius-2-stroke-2/IconPlusMedium'
import { IconBulletList } from '@central-icons-react/round-outlined-radius-2-stroke-2/IconBulletList'
import { IconLayoutGrid2 } from '@central-icons-react/round-outlined-radius-2-stroke-2/IconLayoutGrid2'
import { IconGlobe } from '@central-icons-react/round-outlined-radius-2-stroke-2/IconGlobe'
import { IconSettingsSliderHor } from '@central-icons-react/round-outlined-radius-2-stroke-2/IconSettingsSliderHor'
import { IconPlay } from '@central-icons-react/round-filled-radius-2-stroke-2/IconPlay'

type Theme = 'light' | 'dark'
type Mode = 'flag' | 'comment' | 'fix'
type Section = 'skills' | 'registry'

// ── Mock data ────────────────────────────────────────────────────────────────

const MODE_SHORT: Record<Mode, string> = { flag: 'Marks issues', comment: 'Suggests changes', fix: 'Edits your code' }
const MODE_HINT: Record<Mode, string> = {
  flag: 'Marks the spot without suggesting a change.',
  comment: 'Suggests a change. You choose what to fix.',
  fix: 'Your agent fixes what it finds during a run.',
}
type Sk = { name: string; desc: string; mode: Mode; error?: string; isNew?: boolean; color?: string; ran?: string }
const SKILLS: Sk[] = [
  { name: 'emil-design-eng', desc: 'Polish for interactions and motion', mode: 'comment', color: 'oklch(0.62 0.17 255)', ran: '2m ago' },
  { name: 'web-design-guidelines', desc: 'Checks against web interface rules', mode: 'flag', color: 'oklch(0.72 0.12 200)', ran: '1h ago' },
  { name: 'second-eye', desc: 'UX first, pixels second', mode: 'fix', isNew: true },
  { name: 'lenses', desc: 'Design review lenses', mode: 'comment', error: 'SKILL.md has no description line' },
  { name: 'fix-layout-shift', desc: 'Finds content that jumps on load', mode: 'fix' },
]
const REG = [
  { name: 'vercel-react-best-practices', source: 'vercel-labs/agent-skills', installs: '969k', desc: 'React and Next.js performance rules from Vercel', installed: false },
  { name: 'vercel-react-native-skills', source: 'vercel-labs/agent-skills', installs: '304k', desc: 'Patterns for React Native apps', installed: false },
  { name: 'vercel-react-view-transitions', source: 'vercel-labs/agent-skills', installs: '218k', desc: 'View transitions in React', installed: true },
  { name: 'react', source: 'vercel-labs/json-render', installs: '22k', desc: 'Render React from JSON', installed: false },
  { name: 'react:components', source: 'google-labs-code/stitch-skills', installs: '50k', desc: 'Component patterns from Stitch', installed: false },
]

// ── Atoms ────────────────────────────────────────────────────────────────────

const ic = (El: (p: { size?: number }) => ReactNode, s: number) => <El size={s} />
const ROW_PAD = '7px 8px'
const UNDER: CSSProperties = { textDecorationLine: 'underline', textDecorationColor: 'var(--opt-under)', textUnderlineOffset: 3, textDecorationThickness: 1 }

function Rail({ on }: { on: Section }) {
  const b = (k: string, icon: ReactNode) => (
    <span key={k} style={{ width: 32, height: 32, borderRadius: 999, display: 'grid', placeItems: 'center', color: on === k ? C.text : C.icon, background: on === k ? C.fill2 : undefined }}>{icon}</span>
  )
  return (
    <div style={{ width: RAIL_W, flex: `0 0 ${RAIL_W}px`, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, padding: '12px 0', boxShadow: `inset -1px 0 0 ${C.hairline}` }}>
      {b('skills', ic(IconLayoutGrid2, 16))}
      {b('findings', ic(IconBulletList, 16))}
      {b('registry', ic(IconGlobe, 16))}
      <span style={{ flex: 1 }} />
      {b('settings', ic(IconSettingsSliderHor, 16))}
    </div>
  )
}

function Panel({ children, on = 'skills', h = 400 }: { children: ReactNode; on?: Section; h?: number }) {
  return (
    <div data-panel style={{ width: PANEL_W.compact, height: h, flex: `0 0 ${PANEL_W.compact}px`, display: 'flex', background: C.panel, borderRadius: R.panel, boxShadow: C.shadow, overflow: 'hidden', color: C.text, ...T.body }}>
      <Rail on={on} />
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>{children}</div>
    </div>
  )
}

function Option({ letter, title, why, children }: { letter: string; title: string; why: string; children: ReactNode }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: SP.item }}>
      <div style={{ display: 'flex', gap: SP.item }}>
        <span style={{ color: C.text }}>{letter}</span>
        <span style={{ color: C.text }}>{title}</span>
      </div>
      <div style={{ color: C.text3, maxWidth: 880 }}>{why}</div>
      <div style={{ display: 'flex', gap: SP.section, flexWrap: 'wrap', alignItems: 'flex-start', marginTop: SP.label }}>{children}</div>
    </div>
  )
}

function Caption({ children }: { children: ReactNode }) {
  return <div style={{ color: C.text3, marginBottom: SP.item }}>{children}</div>
}
const Shot = ({ cap, children }: { cap: string; children: ReactNode }) => (
  <div>
    <Caption>{cap}</Caption>
    {children}
  </div>
)

function Header({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 28, padding: '0 8px', marginBottom: SP.item }}>
      <span>{children}</span>
      {right}
    </div>
  )
}

function Search({ value, placeholder, onChange }: { value: string; placeholder: string; onChange?: (v: string) => void }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, height: 32, borderRadius: R.row, background: C.fill, padding: '0 4px 0 8px', color: C.text3 }}>
      {ic(IconMagnifyingGlass, 13)}
      <input
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        style={{ flex: 1, minWidth: 0, background: 'transparent', border: 0, outline: 'none', ...T.control, color: C.text, fontFamily: 'inherit' }}
      />
      {value && (
        <button className="opt-x" aria-label="Clear search" onClick={() => onChange?.('')} style={{ width: 24, height: 24, borderRadius: 7, display: 'grid', placeItems: 'center', color: C.text3, background: 'transparent', border: 0, cursor: 'pointer' }}>
          {ic(IconCrossMedium, 12)}
        </button>
      )}
    </div>
  )
}

/** Run: no housing until the row is hovered (#36). */
function Run({ name }: { name: string }) {
  return (
    <button className="opt-run" aria-label={`Run ${name}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, height: 26, padding: '0 10px', borderRadius: 8, border: 0, background: 'transparent', color: C.text, cursor: 'pointer', ...T.control, fontFamily: 'inherit' }}>
      <IconPlay size={10} /> Run
    </button>
  )
}

/** Error as a dot; the error itself in a tooltip on hover (#38). */
function ErrDot({ text }: { text: string }) {
  return (
    <span className="opt-tipwrap" tabIndex={0} aria-label={`Error: ${text}`} style={{ position: 'relative', display: 'inline-grid', placeItems: 'center', width: 14, height: 14, flexShrink: 0 }}>
      <span style={{ width: 6, height: 6, borderRadius: 3, background: C.red }} />
      <span className="opt-tip" role="tooltip" style={{ position: 'absolute', bottom: 'calc(100% + 6px)', left: -8, whiteSpace: 'nowrap', background: C.panel, color: C.text, padding: '5px 8px', borderRadius: 8, boxShadow: C.shadow, pointerEvents: 'none', zIndex: 2 }}>
        {text}
      </span>
    </span>
  )
}
const NewDot = () => <span aria-label="New" title="New since last scan" style={{ width: 6, height: 6, borderRadius: 3, background: C.text, flexShrink: 0 }} />

const Hr = () => <div style={{ height: 1, background: C.hairline, margin: '0 8px' }} />
const Sub = ({ children, style }: { children: ReactNode; style?: CSSProperties }) => <div style={{ color: C.text3, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', ...style }}>{children}</div>
const Label = ({ children, right, style }: { children: ReactNode; right?: ReactNode; style?: CSSProperties }) => (
  <div style={{ display: 'flex', justifyContent: 'space-between', color: C.text3, padding: '0 8px', margin: `${SP.part}px 0 ${SP.label}px`, ...style }}>
    <span>{children}</span>
    {right && <span style={TAB}>{right}</span>}
  </div>
)

function Btn({ children, kind = 'secondary', onClick, style }: { children: ReactNode; kind?: 'primary' | 'secondary' | 'quiet'; onClick?: () => void; style?: CSSProperties }) {
  const bg = kind === 'primary' ? C.primary : kind === 'secondary' ? C.fill : 'transparent'
  return (
    <button className={kind === 'quiet' ? 'opt-quiet' : undefined} onClick={onClick} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, height: 28, padding: '0 12px', borderRadius: 9, border: 0, background: bg, color: kind === 'primary' ? C.onPrimary : C.text, cursor: 'pointer', whiteSpace: 'nowrap', flexShrink: 0, ...T.control, fontFamily: 'inherit', ...style }}>
      {children}
    </button>
  )
}

function Seg({ value, onChange }: { value: Mode; onChange: (m: Mode) => void }) {
  return (
    <div role="radiogroup" aria-label="Mode" style={{ display: 'flex', background: C.fill, borderRadius: R.seg, padding: 2, gap: 2, flexShrink: 0 }}>
      {(['flag', 'comment', 'fix'] as Mode[]).map((m) => (
        <button
          key={m}
          role="radio"
          aria-checked={value === m}
          onClick={() => onChange(m)}
          style={{ height: 24, padding: '0 10px', border: 0, borderRadius: R.segInner, background: value === m ? C.raised : 'transparent', boxShadow: value === m ? `0 1px 2px ${tint(MONO[900], 10)}` : undefined, color: value === m ? C.text : C.text3, cursor: 'pointer', ...T.control, fontFamily: 'inherit' }}
        >
          {m === 'flag' ? 'Flag' : m === 'comment' ? 'Comment' : 'Fix'}
        </button>
      ))}
    </div>
  )
}

// ── 1. Skills tab ────────────────────────────────────────────────────────────

function Name({ k }: { k: Sk }) {
  return (
    <span style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
      <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{k.name}</span>
      {k.error && <ErrDot text={k.error} />}
      {k.isNew && <NewDot />}
    </span>
  )
}

function SkillRowA({ k, hover }: { k: Sk; hover?: boolean }) {
  return (
    <div className="opt-row" data-hover={hover || undefined} style={{ display: 'flex', alignItems: 'center', gap: SP.item, padding: ROW_PAD, borderRadius: R.row }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <Name k={k} />
        <Sub>{MODE_SHORT[k.mode]}</Sub>
      </div>
      {!k.error && <Run name={k.name} />}
    </div>
  )
}

function SkillRowB({ k, hover }: { k: Sk; hover?: boolean }) {
  return (
    <div className="opt-row opt-swap" data-hover={hover || undefined} style={{ display: 'flex', alignItems: 'center', gap: SP.item, padding: ROW_PAD, borderRadius: R.row, minHeight: 40 }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <Name k={k} />
      </div>
      <span style={{ position: 'relative', display: 'grid', justifyItems: 'end' }}>
        <span className="opt-swap-out" style={{ gridArea: '1/1', color: C.text3, alignSelf: 'center' }}>{MODE_SHORT[k.mode]}</span>
        {!k.error && <span className="opt-swap-in" style={{ gridArea: '1/1' }}><Run name={k.name} /></span>}
      </span>
    </div>
  )
}

function SkillRowD({ k, hover }: { k: Sk; hover?: boolean }) {
  return (
    <div className="opt-row" data-hover={hover || undefined} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: ROW_PAD, borderRadius: R.row }}>
      <span style={{ width: 10, height: 10, borderRadius: 5, marginTop: 4, flexShrink: 0, background: k.color ?? 'transparent', boxShadow: k.color ? undefined : `inset 0 0 0 1.5px ${C.icon}` }} title={k.color ? 'Pin colour' : 'Pins use severity colours'} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <Name k={k} />
        <Sub>{k.desc}</Sub>
      </div>
      <span style={{ display: 'flex', alignItems: 'center', gap: 4, alignSelf: 'center' }}>
        <span style={{ color: C.text3, padding: '0 8px', borderRadius: 7, background: C.fill, height: 22, display: 'inline-flex', alignItems: 'center' }}>{MODE_SHORT[k.mode]}</span>
        {!k.error && <Run name={k.name} />}
      </span>
    </div>
  )
}

function SkillRowE({ k, hover }: { k: Sk; hover?: boolean }) {
  return (
    <div className="opt-row" data-hover={hover || undefined} style={{ display: 'flex', alignItems: 'center', gap: SP.item, padding: ROW_PAD, borderRadius: R.row }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <Name k={k} />
        <Sub>
          {MODE_SHORT[k.mode]}
          {k.ran ? ` · ran ${k.ran}` : ' · never run'}
        </Sub>
      </div>
      {!k.error && <Run name={k.name} />}
    </div>
  )
}

function NoMatch({ q, variant }: { q: string; variant: 'center' | 'left' | 'row' }) {
  if (variant === 'row')
    return (
      <div className="opt-row" style={{ display: 'flex', alignItems: 'center', gap: SP.item, padding: ROW_PAD, borderRadius: R.row }}>
        <span style={{ color: C.text3, display: 'grid', placeItems: 'center', width: 16 }}>{ic(IconGlobe, 14)}</span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Search skills.sh for “{q}”</div>
          <Sub>None of your installed skills match</Sub>
        </div>
      </div>
    )
  if (variant === 'left')
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: SP.item, padding: ROW_PAD }}>
        <span style={{ color: C.text3 }}>No installed skills match “{q}”.</span>
        <Btn>Search skills.sh instead</Btn>
      </div>
    )
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: SP.part, padding: '40px 0', textAlign: 'center' }}>
      <span style={{ color: C.text3 }}>No installed skills match “{q}”</span>
      <Btn>Search skills.sh instead</Btn>
    </div>
  )
}

function SkillsShell({ q, children, header = true, setQ }: { q: string; children: ReactNode; header?: boolean; setQ?: (v: string) => void }) {
  return (
    <div style={{ padding: 12, display: 'flex', flexDirection: 'column', minHeight: 0, flex: 1 }}>
      {header && <Header right={<span style={{ color: C.text3, ...TAB }}>5</span>}>Skills</Header>}
      <Search value={q} placeholder="Search 5 skills" onChange={setQ} />
      <div style={{ marginTop: SP.item, overflow: 'hidden', flex: 1 }}>{children}</div>
    </div>
  )
}

function SkillsOptions() {
  const [q, setQ] = useState('')
  const list = (Row: (p: { k: Sk; hover?: boolean }) => ReactNode, divided = false) =>
    SKILLS.map((k, i) => (
      <div key={k.name}>
        {divided && i > 0 && <Hr />}
        <Row k={k} hover={i === 0} />
      </div>
    ))
  return (
    <>
      <Option letter="A" title="Plain list, mode said in words" why="Closest to today with every note applied: no group label, mode as a phrase under the name, Run housing only on hover, error as a dot with its reason on hover.">
        <Shot cap="List (row 1 hovered; hover the red dot)"><Panel><SkillsShell q={q} setQ={setQ}>{list(SkillRowA)}</SkillsShell></Panel></Shot>
        <Shot cap="No match"><Panel><SkillsShell q="tables"><NoMatch q="tables" variant="center" /></SkillsShell></Panel></Shot>
      </Option>
      <Option letter="B" title="One line per skill, Run swaps in" why="Half the height per row, so more skills fit. What the mode does sits on the right; on hover it gives way to Run, so the row never holds two things at once.">
        <Shot cap="List (row 1 hovered)"><Panel><SkillsShell q={q} setQ={setQ}>{list(SkillRowB, true)}</SkillsShell></Panel></Shot>
        <Shot cap="No match: the hand-off is a row"><Panel><SkillsShell q="tables"><NoMatch q="tables" variant="row" /></SkillsShell></Panel></Shot>
      </Option>
      <Option letter="C" title="Grouped by what they do" why="Group labels carry the mode once, so rows carry only names. Answers “Fix — what?” before you look at a row.">
        <Shot cap="List">
          <Panel>
            <SkillsShell q={q} setQ={setQ}>
              {(['fix', 'comment', 'flag'] as Mode[]).map((m) => (
                <div key={m}>
                  <Label style={{ marginTop: m === 'fix' ? 4 : SP.part }} right={SKILLS.filter((k) => k.mode === m).length}>{MODE_SHORT[m]}</Label>
                  {SKILLS.filter((k) => k.mode === m).map((k, i) => (
                    <div key={k.name} className="opt-row" data-hover={(m === 'fix' && i === 0) || undefined} style={{ display: 'flex', alignItems: 'center', gap: SP.item, padding: '5px 8px', borderRadius: R.row }}>
                      <div style={{ flex: 1, minWidth: 0 }}><Name k={k} /></div>
                      {!k.error && <Run name={k.name} />}
                    </div>
                  ))}
                </div>
              ))}
            </SkillsShell>
          </Panel>
        </Shot>
        <Shot cap="No match: left-aligned, under the field"><Panel><SkillsShell q="tables"><NoMatch q="tables" variant="left" /></SkillsShell></Panel></Shot>
      </Option>
      <Option letter="D" title="Colour dot + description, mode as a chip" why="Shows each skill’s pin colour where you pick a skill, and what it’s for. The mode chip is scannable; the empty ring means “pins use severity colours”.">
        <Shot cap="List (row 1 hovered)"><Panel><SkillsShell q={q} setQ={setQ}>{list(SkillRowD)}</SkillsShell></Panel></Shot>
        <Shot cap="No match"><Panel><SkillsShell q="tables"><NoMatch q="tables" variant="center" /></SkillsShell></Panel></Shot>
      </Option>
      <Option letter="E" title="When it last ran" why="The second line answers the two questions you have before running: what it does and whether you just ran it.">
        <Shot cap="List (row 1 hovered)"><Panel><SkillsShell q={q} setQ={setQ}>{list(SkillRowE, true)}</SkillsShell></Panel></Shot>
        <Shot cap="No match: field keeps its × to clear"><Panel><SkillsShell q="tables"><NoMatch q="tables" variant="left" /></SkillsShell></Panel></Shot>
      </Option>
      <Option letter="F" title="Recent first, then the rest" why="Most runs repeat a skill you just used: the two you ran last sit on top, the rest below, no header so the search is the first thing.">
        <Shot cap="List">
          <Panel>
            <SkillsShell q={q} setQ={setQ} header={false}>
              <Label style={{ marginTop: 4 }}>Ran recently</Label>
              {SKILLS.filter((k) => k.ran).map((k, i) => <SkillRowE key={k.name} k={k} hover={i === 0} />)}
              <Label>Everything else</Label>
              {SKILLS.filter((k) => !k.ran).map((k) => <SkillRowA key={k.name} k={k} />)}
            </SkillsShell>
          </Panel>
        </Shot>
        <Shot cap="No match"><Panel><SkillsShell q="tables" header={false}><NoMatch q="tables" variant="row" /></SkillsShell></Panel></Shot>
      </Option>
    </>
  )
}

// ── 2. Skill detail ──────────────────────────────────────────────────────────

const PRESETS = ['oklch(0.62 0.17 255)', 'oklch(0.72 0.12 200)', 'oklch(0.6 0.2 300)']
const SEV = [
  ['Error', 'var(--opt-err)'],
  ['Warning', 'var(--opt-warn)'],
  ['Suggestion', 'var(--opt-sug)'],
] as const

/** Three presets, then a custom colour; none = severity colours (#50, #51). */
function ColorPick({ value, onChange, size = 22 }: { value: string | null; onChange: (c: string | null) => void; size?: number }) {
  const custom = value && !PRESETS.includes(value) ? value : null
  const sw = (c: string | null, key: string, label: string, inner?: ReactNode) => {
    const on = key === 'custom' ? !!custom : value === c
    return (
      <button
        key={key}
        role="radio"
        aria-checked={on}
        aria-label={label}
        title={label}
        onClick={() => key !== 'custom' && onChange(c)}
        style={{ position: 'relative', width: size + 6, height: size + 6, display: 'grid', placeItems: 'center', border: 0, padding: 0, background: 'transparent', cursor: 'pointer', borderRadius: 999, boxShadow: on ? `inset 0 0 0 2px ${C.text}` : undefined }}
      >
        <span style={{ width: size - 2, height: size - 2, borderRadius: 999, background: c ?? 'transparent', display: 'grid', placeItems: 'center', color: C.text3, boxShadow: c ? undefined : `inset 0 0 0 1.5px ${C.icon}` }}>{inner}</span>
        {key === 'custom' && (
          <input type="color" aria-label="Custom colour" onChange={(e) => onChange(e.target.value)} style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }} />
        )}
      </button>
    )
  }
  return (
    <div role="radiogroup" aria-label="Pin colour" style={{ display: 'flex', gap: 2, alignItems: 'center' }}>
      {sw(null, 'none', 'Severity colours')}
      {PRESETS.map((c, i) => sw(c, `p${i}`, ['Blue', 'Teal', 'Violet'][i]))}
      {sw(custom, 'custom', 'Custom colour', custom ? null : ic(IconPlusMedium, 12))}
    </div>
  )
}

function SevLegend({ inline }: { inline?: boolean }) {
  return (
    <span style={{ display: 'inline-flex', gap: inline ? 8 : 10, flexWrap: 'wrap', color: C.text3 }}>
      {SEV.map(([l, c]) => (
        <span key={l} style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
          <span style={{ width: 8, height: 8, borderRadius: 4, background: c }} />
          {l}
        </span>
      ))}
    </span>
  )
}

const colorSub = (c: string | null) => (c ? 'Every pin from this skill uses this colour.' : 'Pins show how serious each finding is:')

function PageHead({ title, sub, right }: { title: string; sub?: string; right?: ReactNode }) {
  // Consistent inner-page header (#33/#63): back on its own line, title under it.
  return (
    <div style={{ padding: '12px 12px 0', flex: '0 0 auto' }}>
      <button className="opt-quiet" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, height: 24, padding: '0 8px 0 4px', marginLeft: 2, border: 0, borderRadius: 7, background: 'transparent', color: C.text3, cursor: 'pointer', ...T.control, fontFamily: 'inherit' }}>
        {ic(IconChevronLeftMedium, 14)} Skills
      </button>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: SP.item, padding: '6px 8px 0' }}>
        <div style={{ minWidth: 0 }}>
          <div>{title}</div>
          {sub && <div style={{ color: C.text3 }}>{sub}</div>}
        </div>
        {right}
      </div>
    </div>
  )
}

const PATH = '~/.claude/skills/emil-design-eng/SKILL.md'
// Shortened in the middle: the folder and file name stay; hover shows all of it.
const PATH_SHORT = '~/.claude/…/emil-design-eng/SKILL.md'
function PathLine({ label = true }: { label?: boolean }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: SP.item, minWidth: 0 }}>
      {label && <span style={{ color: C.text3, flexShrink: 0 }}>Path</span>}
      <span style={{ flex: 1, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: C.text3, textAlign: label ? 'right' : 'left' }} title={PATH}>{PATH_SHORT}</span>
      <button className="opt-quiet" aria-label="Copy path" title="Copy path" style={{ width: 24, height: 24, display: 'grid', placeItems: 'center', border: 0, borderRadius: 7, background: 'transparent', color: C.text3, cursor: 'pointer', flexShrink: 0 }}>
        {ic(IconSquareBehindSquare1, 12)}
      </button>
    </div>
  )
}

function DetailOptions() {
  const [mode, setMode] = useState<Mode>('comment')
  const [col, setCol] = useState<string | null>(null)
  const hint = <div style={{ color: C.text3 }}>{MODE_HINT[mode]}</div>
  const colorBlock = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <div style={{ color: C.text3 }}>{colorSub(col)}</div>
      {!col && <SevLegend />}
    </div>
  )
  const rowStyle: CSSProperties = { padding: '12px 8px', display: 'flex', flexDirection: 'column', gap: SP.item }
  const lr: CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: SP.part }
  const run = <Btn kind="primary"><IconPlay size={10} /> Run</Btn>
  return (
    <>
      <Option letter="A" title="Rows with dividers, hint under the control" why="Label left, control right; the explanation wraps on its own full-width line under each row, so it never crowds the segmented control. Hint follows the chosen mode.">
        <Panel h={460}>
          <PageHead title="emil-design-eng" sub="Polish for interactions and motion" right={run} />
          <div style={{ padding: '4px 12px 12px' }}>
            <div style={rowStyle}><div style={lr}><span>Mode</span><Seg value={mode} onChange={setMode} /></div>{hint}</div>
            <Hr />
            <div style={rowStyle}><div style={lr}><span>Pin colour</span><ColorPick value={col} onChange={setCol} /></div>{colorBlock}</div>
            <Hr />
            <div style={rowStyle}><PathLine /></div>
          </div>
        </Panel>
      </Option>
      <Option letter="B" title="Label above, control full width" why="A form you read top to bottom: each setting is a label, its control, then what it means. Nothing sits side by side, so long hints and narrow widths never collide.">
        <Panel h={460}>
          <PageHead title="emil-design-eng" sub="Polish for interactions and motion" />
          <div style={{ padding: '8px 20px 12px', display: 'flex', flexDirection: 'column', gap: SP.section }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: SP.item }}><span style={{ color: C.text3 }}>Mode</span><div style={{ display: 'flex' }}><Seg value={mode} onChange={setMode} /></div><div style={{ color: C.text3 }}>{MODE_HINT[mode]}</div></div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: SP.item }}><span style={{ color: C.text3 }}>Pin colour</span><ColorPick value={col} onChange={setCol} />{!col ? <SevLegend /> : <span style={{ color: C.text3 }}>Every pin from this skill uses this colour.</span>}</div>
            <PathLine />
          </div>
        </Panel>
      </Option>
      <Option letter="C" title="Settings in soft blocks" why="Each setting is its own filled block, so the page reads as two decisions. The run action lives in a footer, where actions live on other pages.">
        <Panel h={460}>
          <PageHead title="emil-design-eng" sub="Polish for interactions and motion" />
          <div style={{ padding: '12px', display: 'flex', flexDirection: 'column', gap: SP.item, flex: 1 }}>
            {[
              <div key="m" style={{ ...lr, alignItems: 'flex-start' }}><div style={{ minWidth: 0 }}><div>Mode</div><div style={{ color: C.text3, maxWidth: 150 }}>{MODE_HINT[mode]}</div></div><Seg value={mode} onChange={setMode} /></div>,
              <div key="c" style={{ display: 'flex', flexDirection: 'column', gap: SP.item }}><div style={lr}><span>Pin colour</span><ColorPick value={col} onChange={setCol} /></div>{!col && <SevLegend />}</div>,
            ].map((b, i) => <div key={i} style={{ background: C.fill, borderRadius: 12, padding: 12 }}>{b}</div>)}
            <div style={{ padding: '4px 8px' }}><PathLine /></div>
          </div>
          <div style={{ borderTop: `1px solid ${C.hairline}`, padding: '10px 12px 10px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><span style={{ color: C.text3 }}>Ran 2m ago</span>{run}</div>
        </Panel>
      </Option>
      <Option letter="D" title="Preview first" why="A small strip of pins shows what the choices do, so “By severity” needs no words: you see red, orange and yellow pins until you pick a colour.">
        <Panel h={460}>
          <PageHead title="emil-design-eng" right={run} />
          <div style={{ margin: '12px 20px 4px', height: 72, borderRadius: 12, background: C.fill, position: 'relative' }}>
            {[0, 1, 2].map((i) => (
              <span key={i} style={{ position: 'absolute', left: 40 + i * 90, top: 22 + (i % 2) * 12, width: 22, height: 22, borderRadius: 11, display: 'grid', placeItems: 'center', fontSize: 11, color: i === 2 && !col ? MONO[900] : MONO[0], background: col ?? SEV[i][1], boxShadow: `0 0 0 2px ${C.panel}` }}>{i + 1}</span>
            ))}
          </div>
          <div style={{ padding: '4px 12px 12px' }}>
            <div style={rowStyle}><div style={lr}><span>Pin colour</span><ColorPick value={col} onChange={setCol} /></div><div style={{ color: C.text3 }}>{col ? 'Every pin from this skill uses this colour.' : 'No colour: pins show how serious each finding is.'}</div></div>
            <Hr />
            <div style={rowStyle}><div style={lr}><span>Mode</span><Seg value={mode} onChange={setMode} /></div>{hint}</div>
            <Hr />
            <div style={rowStyle}><PathLine /></div>
          </div>
        </Panel>
      </Option>
      <Option letter="E" title="Compact key / value table" why="Two columns, one line each; the mode hint replaces the label’s second line. Dense, calm, and the path is one quiet line with a copy icon.">
        <Panel h={460}>
          <PageHead title="emil-design-eng" sub="Polish for interactions and motion" right={run} />
          <div style={{ padding: '12px 20px', display: 'grid', gridTemplateColumns: '84px 1fr', rowGap: SP.block, columnGap: SP.part, alignItems: 'start' }}>
            <span style={{ color: C.text3, paddingTop: 3 }}>Mode</span>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-start' }}><Seg value={mode} onChange={setMode} /><span style={{ color: C.text3 }}>{MODE_HINT[mode]}</span></div>
            <span style={{ color: C.text3, paddingTop: 5 }}>Pins</span>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-start' }}><ColorPick value={col} onChange={setCol} size={20} />{!col ? <SevLegend inline /> : <span style={{ color: C.text3 }}>This colour on every pin</span>}</div>
            <span style={{ color: C.text3 }}>File</span>
            <PathLine label={false} />
          </div>
        </Panel>
      </Option>
      <Option letter="F" title="Mode as three choices with their meaning" why="No segmented control to squeeze a hint next to: each mode is a row that says what it does, the chosen one ticked. The clearest answer to “what does Fix mean?”.">
        <Panel h={460}>
          <PageHead title="emil-design-eng" right={run} />
          <div style={{ padding: '8px 12px 12px' }}>
            <Label style={{ marginTop: 4 }}>When it finds something</Label>
            {(['flag', 'comment', 'fix'] as Mode[]).map((m) => (
              <button key={m} className="opt-row" onClick={() => setMode(m)} role="radio" aria-checked={mode === m} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: SP.item, padding: ROW_PAD, border: 0, borderRadius: R.row, background: 'transparent', color: C.text, textAlign: 'left', cursor: 'pointer', ...T.body, fontFamily: 'inherit' }}>
                <span style={{ width: 14, height: 14, borderRadius: 7, flexShrink: 0, boxShadow: mode === m ? `inset 0 0 0 4.5px ${C.text}` : `inset 0 0 0 1.5px ${C.icon}` }} />
                <span style={{ flex: 1, minWidth: 0 }}><div>{MODE_SHORT[m]}</div><div style={{ color: C.text3 }}>{MODE_HINT[m]}</div></span>
              </button>
            ))}
            <Hr />
            <div style={rowStyle}><div style={lr}><span>Pin colour</span><ColorPick value={col} onChange={setCol} /></div>{!col && <SevLegend />}</div>
            <Hr />
            <div style={rowStyle}><PathLine /></div>
          </div>
        </Panel>
      </Option>
    </>
  )
}

// ── 3. Swatch systems ────────────────────────────────────────────────────────

type Sys = { letter: string; title: string; why: string; light: string[]; dark: string[] }
// Severity hues to stay clear of: red ~25°, orange ~55°, yellow ~95°, and green ~145° (Fixed).
const SYSTEMS: Sys[] = [
  { letter: 'A', title: 'Cool trio', why: 'Teal, blue, violet: the three hues furthest from red, orange and yellow, at Apple-like strength.', light: ['oklch(0.66 0.12 205)', 'oklch(0.58 0.18 255)', 'oklch(0.56 0.21 300)'], dark: ['oklch(0.76 0.12 205)', 'oklch(0.68 0.17 255)', 'oklch(0.68 0.2 300)'] },
  { letter: 'B', title: 'Even thirds', why: 'Hues 60° apart at one lightness and chroma, so no colour looks louder than another.', light: ['oklch(0.6 0.15 200)', 'oklch(0.6 0.15 260)', 'oklch(0.6 0.15 320)'], dark: ['oklch(0.72 0.14 200)', 'oklch(0.72 0.14 260)', 'oklch(0.72 0.14 320)'] },
  { letter: 'C', title: 'Muted ink', why: 'Low chroma, like coloured pencils: pins read as “whose” rather than “how bad”, so severity stays the loudest signal.', light: ['oklch(0.55 0.07 225)', 'oklch(0.52 0.09 275)', 'oklch(0.55 0.09 330)'], dark: ['oklch(0.74 0.07 225)', 'oklch(0.72 0.08 275)', 'oklch(0.74 0.08 330)'] },
  { letter: 'D', title: 'Vivid', why: 'High chroma for busy, colourful pages where muted pins get lost.', light: ['oklch(0.65 0.16 215)', 'oklch(0.55 0.24 275)', 'oklch(0.6 0.25 330)'], dark: ['oklch(0.75 0.15 215)', 'oklch(0.66 0.22 275)', 'oklch(0.7 0.23 330)'] },
  { letter: 'E', title: 'Deep', why: 'Dark, saturated pins that sit like ink on light pages and keep white numbers crisp.', light: ['oklch(0.48 0.11 220)', 'oklch(0.45 0.16 265)', 'oklch(0.46 0.17 315)'], dark: ['oklch(0.62 0.12 220)', 'oklch(0.6 0.16 265)', 'oklch(0.6 0.17 315)'] },
  { letter: 'F', title: 'One accent + neutrals', why: 'Graphite and stone for most skills, one blue for the one you care about: the quietest system.', light: ['oklch(0.4 0 0)', 'oklch(0.58 0.02 250)', 'oklch(0.58 0.18 255)'], dark: ['oklch(0.86 0 0)', 'oklch(0.7 0.02 250)', 'oklch(0.7 0.16 255)'] },
]
const SEV_OK = { light: ['oklch(0.63 0.23 27)', 'oklch(0.74 0.17 55)', 'oklch(0.9 0.15 98)'], dark: ['oklch(0.66 0.22 25)', 'oklch(0.77 0.16 58)', 'oklch(0.9 0.14 98)'] }

function Pin({ c, n, dark }: { c: string; n: number; dark?: boolean }) {
  // Light yellow needs dark numerals; everything else carries white.
  const onLight = c.startsWith('oklch(0.9') || c.startsWith('oklch(0.86')
  return <span style={{ width: 22, height: 22, borderRadius: 11, display: 'grid', placeItems: 'center', fontSize: 11, lineHeight: '11px', ...TAB, color: onLight ? MONO[900] : MONO[0], background: c, boxShadow: `0 0 0 2px ${dark ? MONO[900] : MONO[0]}, 0 2px 6px ${tint(MONO[900], 20)}` }}>{n}</span>
}

function Backdrop({ dark, colors }: { dark: boolean; colors: string[] }) {
  return (
    <div style={{ width: 300, height: 120, borderRadius: 12, background: dark ? MONO[900] : MONO[100], position: 'relative', overflow: 'hidden', boxShadow: `inset 0 0 0 1px ${tint(dark ? MONO[0] : MONO[900], 8)}` }}>
      {/* Fake page content */}
      <div style={{ position: 'absolute', left: 16, top: 16, width: 140, height: 8, borderRadius: 4, background: tint(dark ? MONO[0] : MONO[900], 14) }} />
      <div style={{ position: 'absolute', left: 16, top: 32, width: 200, height: 6, borderRadius: 3, background: tint(dark ? MONO[0] : MONO[900], 8) }} />
      <div style={{ position: 'absolute', left: 16, top: 56, width: 80, height: 44, borderRadius: 6, background: tint(dark ? MONO[0] : MONO[900], 6) }} />
      <div style={{ position: 'absolute', left: 108, top: 56, width: 80, height: 44, borderRadius: 6, background: tint(dark ? MONO[0] : MONO[900], 6) }} />
      <div style={{ position: 'absolute', left: 200, top: 56, width: 80, height: 44, borderRadius: 6, background: tint(dark ? MONO[0] : MONO[900], 6) }} />
      {colors.map((c, i) => (
        <span key={i} style={{ position: 'absolute', left: 30 + i * 44, top: i % 2 ? 46 : 10 }}><Pin c={c} n={i + 1} dark={dark} /></span>
      ))}
      {(dark ? SEV_OK.dark : SEV_OK.light).map((c, i) => (
        <span key={`s${i}`} style={{ position: 'absolute', left: 170 + i * 40, top: i % 2 ? 84 : 66 }}><Pin c={c} n={i + 4} dark={dark} /></span>
      ))}
    </div>
  )
}

function SwatchOptions() {
  const [custom, setCustom] = useState('#3b82f6')
  return (
    <>
      <div style={{ color: C.text3, maxWidth: 880 }}>
        Pins 1–3 are the system’s presets; pins 4–6 are severity (red errors, orange warnings, light yellow suggestions) for comparison. Every system keeps its hues between 200° and 330°, away from red (~25°), orange (~55°), yellow (~95°) and Fixed green (~145°). The fourth swatch is always “Custom”.
      </div>
      {SYSTEMS.map((s) => (
        <Option key={s.letter} letter={s.letter} title={s.title} why={s.why}>
          <Backdrop dark={false} colors={s.light} />
          <Backdrop dark colors={s.dark} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, ...TAB }}>
            {s.light.map((c, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ width: 14, height: 14, borderRadius: 7, background: c }} />
                <span style={{ width: 14, height: 14, borderRadius: 7, background: s.dark[i] }} />
                <span style={{ color: C.text3 }}>{c} / {s.dark[i]}</span>
              </div>
            ))}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <label style={{ position: 'relative', width: 30, height: 14, display: 'grid', placeItems: 'center', borderRadius: 7, boxShadow: `inset 0 0 0 1.5px ${C.icon}`, color: C.text3, cursor: 'pointer' }}>
                {ic(IconPlusMedium, 10)}
                <input type="color" value={custom} onChange={(e) => setCustom(e.target.value)} aria-label="Custom colour" style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }} />
              </label>
              <span style={{ color: C.text3 }}>Custom (picker; hues near 25°–145° are nudged away)</span>
            </div>
          </div>
        </Option>
      ))}
    </>
  )
}

// ── 4. skills.sh ─────────────────────────────────────────────────────────────

function RegShell({ children, right, q = 'react' }: { children: ReactNode; right?: ReactNode; q?: string }) {
  return (
    <div style={{ padding: 12, display: 'flex', flexDirection: 'column', minHeight: 0, flex: 1 }}>
      <Header>skills.sh</Header>
      <Search value={q} placeholder="Search skills.sh" />
      {right}
      <div style={{ marginTop: SP.item, overflow: 'hidden', flex: 1 }}>{children}</div>
    </div>
  )
}
type Rg = (typeof REG)[number]
const RegName = ({ r }: { r: Rg }) => (
  <a href="#" onClick={(e) => e.preventDefault()} className="opt-link" style={{ color: C.text, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', ...UNDER }}>{r.name}</a>
)
const Installed = () => <span style={{ color: C.text3, flexShrink: 0 }}>Installed</span>

function RegistryOptions() {
  const rowA = (r: Rg, i: number, hoverOnly = false) => (
    <div key={r.name} className="opt-row" data-hover={(hoverOnly && i === 0) || undefined} style={{ display: 'flex', alignItems: 'center', gap: SP.item, padding: ROW_PAD, borderRadius: R.row }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', minWidth: 0 }}><RegName r={r} /></div>
        <Sub style={TAB}>{r.installs} installs · {r.source}</Sub>
      </div>
      {r.installed ? <Installed /> : hoverOnly ? <span className="opt-hoveronly"><Btn>Install</Btn></span> : <Btn kind="quiet">Install</Btn>}
    </div>
  )
  return (
    <>
      <Option letter="A" title="Today’s list, cleaned" why="No external icon; the underlined name is the link, the install count leads the second line so it never truncates, Install is quiet until hovered.">
        <Panel on="registry" h={420}><RegShell>{REG.map((r, i) => rowA(r, i))}</RegShell></Panel>
      </Option>
      <Option letter="B" title="Install appears on hover" why="Results read as a calm list of names; the one action shows on the row you’re pointing at, with a real housing so it’s clearly a separate target from the link.">
        <Panel on="registry" h={420}><RegShell>{REG.map((r, i) => rowA(r, i, true))}</RegShell></Panel>
      </Option>
      <Option letter="C" title="Best match up top" why="Search is usually for one skill: the top result gets its description and a filled Install; the rest stay compact under “More results”.">
        <Panel on="registry" h={420}>
          <RegShell>
            <div style={{ background: C.fill, borderRadius: 12, padding: 12, display: 'flex', flexDirection: 'column', gap: SP.item }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: SP.item }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex' }}><RegName r={REG[0]} /></div>
                  <div style={{ color: C.text3 }}>{REG[0].desc}</div>
                </div>
                <Btn kind="primary">Install</Btn>
              </div>
              <div style={{ color: C.text3, ...TAB }}>{REG[0].installs} installs · {REG[0].source}</div>
            </div>
            <Label>More results</Label>
            {REG.slice(1).map((r) => (
              <div key={r.name} className="opt-row" style={{ display: 'flex', alignItems: 'center', gap: SP.item, padding: '5px 8px', borderRadius: R.row }}>
                <div style={{ flex: 1, minWidth: 0, display: 'flex' }}><RegName r={r} /></div>
                {r.installed ? <Installed /> : <span style={{ color: C.text3, ...TAB }}>{r.installs}</span>}
              </div>
            ))}
          </RegShell>
        </Panel>
      </Option>
      <Option letter="D" title="Grouped by source" why="Many results come from the same repo; grouping says who made them once and leaves each row just the skill name and its installs.">
        <Panel on="registry" h={420}>
          <RegShell>
            {[...new Set(REG.map((r) => r.source))].map((src, gi) => (
              <div key={src}>
                <Label style={{ marginTop: gi ? SP.part : 4 }}>{src}</Label>
                {REG.filter((r) => r.source === src).map((r) => (
                  <div key={r.name} className="opt-row" style={{ display: 'flex', alignItems: 'center', gap: SP.item, padding: '5px 8px', borderRadius: R.row }}>
                    <div style={{ flex: 1, minWidth: 0, display: 'flex' }}><RegName r={r} /></div>
                    <span style={{ color: C.text3, ...TAB }}>{r.installs}</span>
                    {r.installed ? <Installed /> : <Btn kind="quiet" style={{ height: 24 }}>Install</Btn>}
                  </div>
                ))}
              </div>
            ))}
          </RegShell>
        </Panel>
      </Option>
      <Option letter="E" title="Sort control + count" why="A one-line bar under the field says how many came back and lets you switch between best match and most installed, the two ways people pick from a registry.">
        <Panel on="registry" h={420}>
          <RegShell
            right={
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 8px 0' }}>
                <span style={{ color: C.text3, ...TAB }}>100 results</span>
                <span style={{ display: 'flex', gap: 2 }}>
                  <span style={{ padding: '0 8px', borderRadius: 7, background: C.fill, height: 22, display: 'inline-flex', alignItems: 'center' }}>Best match</span>
                  <span style={{ padding: '0 8px', color: C.text3, height: 22, display: 'inline-flex', alignItems: 'center' }}>Most installed</span>
                </span>
              </div>
            }
          >
            {REG.map((r, i) => rowA(r, i))}
          </RegShell>
        </Panel>
      </Option>
      <Option letter="F" title="Description first, numbers on the right" why="The skill’s one-line description is what tells you if it fits; installs sit right-aligned in a tidy column you can compare at a glance.">
        <Panel on="registry" h={420}>
          <RegShell>
            {REG.map((r, i) => (
              <div key={r.name}>
                {i > 0 && <Hr />}
                <div className="opt-row" style={{ display: 'flex', alignItems: 'center', gap: SP.part, padding: ROW_PAD, borderRadius: R.row }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex' }}><RegName r={r} /></div>
                    <Sub>{r.desc}</Sub>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', flexShrink: 0 }}>
                    <span style={TAB}>{r.installs}</span>
                    {r.installed ? <span style={{ color: C.text3 }}>Installed</span> : <span className="opt-link" style={{ color: C.text3, cursor: 'pointer' }}>Install</span>}
                  </div>
                </div>
              </div>
            ))}
          </RegShell>
        </Panel>
      </Option>
    </>
  )
}

// ── Page ─────────────────────────────────────────────────────────────────────

const PAGE_CSS = (theme: Theme) => `
  [data-overlay-root] { --opt-page: ${theme === 'dark' ? `color-mix(in srgb, ${MONO[900]} 55%, #000)` : MONO[200]}; --opt-under: ${theme === 'dark' ? tint(MONO[0], 45) : tint(MONO[900], 30)};
    --opt-err: ${theme === 'dark' ? SEV_OK.dark[0] : SEV_OK.light[0]}; --opt-warn: ${theme === 'dark' ? SEV_OK.dark[1] : SEV_OK.light[1]}; --opt-sug: ${theme === 'dark' ? SEV_OK.dark[2] : SEV_OK.light[2]}; }
  [data-overlay-root] * { box-sizing: border-box; }
  .opt-row { transition: background-color 120ms ease; }
  .opt-row:hover, .opt-row[data-hover] { background: ${C.hover}; }
  .opt-run { opacity: .9; transition: background-color 120ms ease, opacity 120ms ease; }
  .opt-row:hover .opt-run, .opt-row[data-hover] .opt-run { background: ${C.fill2}; opacity: 1; }
  .opt-run:hover { background: ${C.track} !important; }
  .opt-swap .opt-swap-in { opacity: 0; pointer-events: none; transition: opacity 120ms ease; }
  .opt-swap .opt-swap-out { transition: opacity 120ms ease; }
  .opt-swap:hover .opt-swap-in, .opt-swap[data-hover] .opt-swap-in { opacity: 1; pointer-events: auto; }
  .opt-swap:hover .opt-swap-out, .opt-swap[data-hover] .opt-swap-out { opacity: 0; }
  .opt-hoveronly { opacity: 0; transition: opacity 120ms ease; }
  .opt-row:hover .opt-hoveronly, .opt-row[data-hover] .opt-hoveronly { opacity: 1; }
  .opt-tip { opacity: 0; transform: translateY(2px); transition: opacity 120ms ease, transform 120ms ease; }
  .opt-tipwrap:hover .opt-tip, .opt-tipwrap:focus-visible .opt-tip { opacity: 1; transform: none; }
  .opt-quiet:hover, .opt-x:hover { background: ${C.hover} !important; color: ${C.text} !important; }
  .opt-link { transition: text-decoration-color 120ms ease; }
  .opt-link:hover { text-decoration-color: currentColor !important; text-decoration-line: underline; text-underline-offset: 3px; }
`

const SECTIONS: [string, string, () => ReactNode][] = [
  ['skills', '1 · Skills tab (#45, with #35–#38, #41, #42, #44)', SkillsOptions],
  ['detail', '2 · Skill detail (#49, with #46–#48, #50, #51)', DetailOptions],
  ['swatches', '3 · Pin colour systems in OKLCH (#52)', SwatchOptions],
  ['registry', '4 · skills.sh tab (#53, #56, with #54, #55)', RegistryOptions],
]

export default function OptionsSkills() {
  const [theme, setTheme] = useState<Theme>('light')
  return (
    <div data-overlay-root style={{ minHeight: '100vh', background: 'var(--opt-page)', color: C.text, padding: '0 32px 120px', ...T.body }}>
      <style>{themeCSS(theme) + GLOBAL_CSS + PAGE_CSS(theme)}</style>
      <div style={{ position: 'sticky', top: 0, zIndex: 5, background: 'var(--opt-page)', display: 'flex', flexWrap: 'wrap', whiteSpace: 'nowrap', alignItems: 'center', gap: SP.block, padding: '16px 0', borderBottom: `1px solid ${C.hairline}` }}>
        <span>Options · Skills, skill detail, pin colours, skills.sh</span>
        <span style={{ color: C.text3 }}>Temporary page: pick a letter per section.</span>
        <span style={{ flex: 1 }} />
        {SECTIONS.map(([id, label]) => (
          <a key={id} href={`#${id}`} style={{ color: C.text3, textDecoration: 'none' }}>{label.split(' (')[0]}</a>
        ))}
        <div role="radiogroup" aria-label="Theme" style={{ display: 'flex', background: C.fill, borderRadius: R.seg, padding: 2, gap: 2 }}>
          {(['light', 'dark'] as Theme[]).map((t) => (
            <button key={t} role="radio" aria-checked={theme === t} onClick={() => setTheme(t)} style={{ height: 24, padding: '0 10px', border: 0, borderRadius: R.segInner, background: theme === t ? C.raised : 'transparent', color: theme === t ? C.text : C.text3, cursor: 'pointer', ...T.control, fontFamily: 'inherit' }}>
              {t === 'light' ? 'Light' : 'Dark'}
            </button>
          ))}
        </div>
      </div>
      {SECTIONS.map(([id, label, Body]) => (
        <section key={id} id={id} style={{ paddingTop: 40, display: 'flex', flexDirection: 'column', gap: 40, scrollMarginTop: 60 }}>
          <div style={{ color: C.text, borderBottom: `1px solid ${C.hairline}`, paddingBottom: SP.item }}>{label}</div>
          <Body />
        </section>
      ))}
    </div>
  )
}
