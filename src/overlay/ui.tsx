'use client'
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { C, EASE_OUT, EIO, LINK, MONO, PRESS, R, SLOW, SP, T, TAB, inkOf, onMark, reduced } from './tokens'
import type { CentralIconBaseProps } from '@central-icons-react/round-outlined-radius-2-stroke-2/CentralIconBase'
import { IconBulletList } from '@central-icons-react/round-outlined-radius-2-stroke-2/IconBulletList'
import { IconLayoutGrid2 } from '@central-icons-react/round-outlined-radius-2-stroke-2/IconLayoutGrid2'
import { IconGlobe } from '@central-icons-react/round-outlined-radius-2-stroke-2/IconGlobe'
import { IconExpand45 } from '@central-icons-react/round-outlined-radius-2-stroke-2/IconExpand45'
import { IconMinimize45 } from '@central-icons-react/round-outlined-radius-2-stroke-2/IconMinimize45'
import { IconSettingsSliderHor } from '@central-icons-react/round-outlined-radius-2-stroke-2/IconSettingsSliderHor'
import { IconChevronDownMedium } from '@central-icons-react/round-outlined-radius-2-stroke-2/IconChevronDownMedium'
import { IconChevronRightMedium } from '@central-icons-react/round-outlined-radius-2-stroke-2/IconChevronRightMedium'
import { IconChevronLeftMedium } from '@central-icons-react/round-outlined-radius-2-stroke-2/IconChevronLeftMedium'
import { IconCheckmark1Medium } from '@central-icons-react/round-outlined-radius-2-stroke-2/IconCheckmark1Medium'
import { IconMagnifyingGlass } from '@central-icons-react/round-outlined-radius-2-stroke-2/IconMagnifyingGlass'
import { IconSquareBehindSquare1 } from '@central-icons-react/round-outlined-radius-2-stroke-2/IconSquareBehindSquare1'
import { IconCrossMedium } from '@central-icons-react/round-outlined-radius-2-stroke-2/IconCrossMedium'
import { IconFolder1 } from '@central-icons-react/round-outlined-radius-2-stroke-2/IconFolder1'
import { IconArrowUpRight } from '@central-icons-react/round-outlined-radius-2-stroke-2/IconArrowUpRight'
import { IconPlay as IconPlayFilled } from '@central-icons-react/round-filled-radius-2-stroke-2/IconPlay'
import { IconStop as IconStopFilled } from '@central-icons-react/round-filled-radius-2-stroke-2/IconStop'

// ── Icons: Central Icons, round outlined, 2px radius, 2px stroke ───────────
// Play and Stop come from the filled set of the same family: at 7–10px an
// outlined triangle or square thins to a hairline. Medium chevrons, check and
// cross match the glyph extents of the hand-drawn icons they replace, so
// sizes and optical alignment are unchanged. All render in currentColor and
// are aria-hidden by default.
const ic = (Icon: React.ComponentType<CentralIconBaseProps>, def: number) => (s = def) => <Icon size={s} />
export const I = {
  findings: ic(IconBulletList, 16),
  skills: ic(IconLayoutGrid2, 16),
  registry: ic(IconGlobe, 16),
  expand: ic(IconExpand45, 15),
  compact: ic(IconMinimize45, 15),
  settings: ic(IconSettingsSliderHor, 16),
  chevDown: ic(IconChevronDownMedium, 12),
  chevRight: ic(IconChevronRightMedium, 12),
  back: ic(IconChevronLeftMedium, 14),
  play: ic(IconPlayFilled, 10),
  // The filled square spans 18 of 24 units; callers pass the old full-bleed size, so scale it up.
  stop: (s = 8) => <IconStopFilled size={Math.round((s * 24) / 18)} />,
  check: ic(IconCheckmark1Medium, 12),
  search: ic(IconMagnifyingGlass, 14),
  copy: ic(IconSquareBehindSquare1, 12),
  close: ic(IconCrossMedium, 12),
  folder: ic(IconFolder1, 12),
  external: ic(IconArrowUpRight, 12),
}

/** Drop undefined keys so optional overrides don't wipe defaults. */
export const clean = (st?: CSSProperties): CSSProperties => Object.fromEntries(Object.entries(st ?? {}).filter(([, v]) => v !== undefined))

// ── Controls ─────────────────────────────────────────────────────────────────

export function Switch({ on, onChange, disabled, label }: { on: boolean; onChange?: (v: boolean) => void; disabled?: boolean; label: string }) {
  return (
    <button
      data-hit
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation()
        onChange?.(!on)
      }}
      style={{
        position: 'relative',
        flex: '0 0 26px',
        width: 26,
        height: 16,
        borderRadius: 8,
        background: on ? C.primary : C.track,
        opacity: disabled ? 0.4 : 1,
        cursor: disabled ? 'not-allowed' : 'pointer',
        transition: `background .15s ease, ${PRESS}`,
      }}
    >
      <span
        data-rm-still
        style={{
          position: 'absolute',
          top: 2,
          left: 2,
          width: 12,
          // Slides on the compositor: a transform, not left.
          transform: `translateX(${on ? 10 : 0}px)`,
          height: 12,
          borderRadius: '50%',
          background: on ? C.onPrimary : MONO[0],
          // The knob moves on screen: ease-in-out. Reduce Motion: it's there at once.
          transition: input.key ? 'none' : `transform .2s ${EIO}, background .15s ease`,
        }}
      />
    </button>
  )
}

/**
 * Tabs on Glaze's glass track (no edge), with one floating background that
 * slides to the chosen tab: 200ms ease-in-out on transform and width, as CSS
 * transitions, so a second click mid-slide turns round from where it is. It is
 * placed without motion on first paint, on resize and from the keyboard.
 * Reduce Motion: it moves at once.
 */
export function Seg<V extends string>({ value, options, onChange, label }: { value: V; options: [V, string][]; onChange: (v: V) => void; label: string }) {
  const track = useRef<HTMLDivElement>(null)
  const bg = useRef<HTMLSpanElement>(null)
  const placed = useRef(false)
  const place = (slide: boolean) => {
    const t = track.current
    const b = bg.current
    const on = t?.querySelector<HTMLElement>('[data-seg][aria-checked="true"]')
    if (!t || !b || !on) return
    b.style.transition = slide && placed.current && !input.key && !reduced() ? `transform ${200 * SLOW}ms ${EIO}, width ${200 * SLOW}ms ${EIO}` : 'none'
    b.style.transform = `translateX(${on.offsetLeft}px)`
    b.style.width = `${on.offsetWidth}px`
    b.style.opacity = '1'
    placed.current = true
  }
  useLayoutEffect(() => place(true), [value]) // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    const t = track.current
    if (!t) return
    const ro = new ResizeObserver(() => place(false))
    ro.observe(t)
    return () => ro.disconnect()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div ref={track} role="radiogroup" aria-label={label} data-glass="track" style={{ position: 'relative', display: 'flex', background: 'var(--ov-glass)', borderRadius: R.seg, padding: 2, gap: 2, flexShrink: 0 }}>
      <span ref={bg} aria-hidden style={{ position: 'absolute', left: 0, top: 2, bottom: 2, width: 0, borderRadius: R.segInner, background: 'var(--ov-glass-on)', opacity: 0, pointerEvents: 'none' }} />
      {options.map(([v, l]) => (
        <button
          key={v}
          data-seg
          role="radio"
          aria-checked={v === value}
          onClick={() => onChange(v)}
          style={{
            ...T.meta,
            position: 'relative',
            fontWeight: 500,
            padding: '3px 8px',
            borderRadius: R.segInner,
            color: v === value ? C.text : C.text3,
            transition: `color .15s ease, ${PRESS}`,
            whiteSpace: 'nowrap',
          }}
        >
          {l}
        </button>
      ))}
    </div>
  )
}

type BtnKind = 'primary' | 'secondary' | 'quiet'
export function Btn({
  kind = 'secondary',
  onClick,
  children,
  style,
  disabled,
  label,
  submit,
  focusOnMount,
  title,
  icon,
}: {
  kind?: BtnKind
  /** Icon only: a 28px square of glass (Glaze's iconOnly glass button). */
  icon?: boolean
  onClick?: (e: React.MouseEvent) => void
  children: ReactNode
  style?: CSSProperties
  disabled?: boolean
  label?: string
  title?: string
  /** Submits its form. Everything else is type=button, so a click never also submits. */
  submit?: boolean
  /** Enter then answers the page. Held keys are ignored, so the press that opened it can't. */
  focusOnMount?: boolean
}) {
  const [h, setH] = useState(false)
  const el = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (focusOnMount) el.current?.focus({ preventScroll: true })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // A disabled button gets no mouseleave: drop its hover, or it sticks.
  useEffect(() => {
    if (disabled) setH(false)
  }, [disabled])
  // Glass (Glaze): secondary and icon buttons rest on glass and fill on hover;
  // the primary keeps its colour and takes the glass material where it exists.
  // A quiet icon has no housing: only a faint fill under the pointer.
  const glass = kind === 'secondary' || (icon && kind !== 'quiet')
  const bg = kind === 'primary' ? (h ? C.primaryHover : C.primary) : glass ? (h ? C.fill : 'var(--ov-glass)') : icon && h ? C.hover : 'transparent'
  return (
    <button
      ref={el}
      data-glass={kind === 'primary' ? 'accent' : glass ? '' : undefined}
      onKeyDown={(e) => {
        if (focusOnMount && e.repeat) e.preventDefault()
      }}
      type={submit ? 'submit' : 'button'}
      aria-label={label}
      title={title}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation()
        onClick?.(e)
      }}
      {...enterLeave(() => !disabled && setH(true), () => setH(false))}
      style={{
        ...T.control,
        fontWeight: 500,
        height: 28,
        width: icon ? 28 : undefined,
        justifyContent: icon ? 'center' : undefined,
        padding: icon ? 0 : kind === 'quiet' ? '0 4px' : '0 12px',
        // Quiet buttons are text: pull the padding out so the label sits on the edge.
        margin: kind === 'quiet' && !icon ? '0 -4px' : undefined,
        borderRadius: R.chip,
        background: bg,
        color: kind === 'primary' ? C.onPrimary : kind === 'quiet' && !icon ? (h ? C.text : C.text3) : C.text,
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        whiteSpace: 'nowrap',
        opacity: disabled ? 0.4 : 1,
        transition: `background .15s ease, color .15s ease, ${PRESS}`,
        // Skip undefined overrides so they don't wipe the kind's colours.
        ...clean(style),
      }}
    >
      {children}
    </button>
  )
}

export function Dot({ color, n, size = 18, fixed }: { color: string; n?: number | string; size?: number; fixed?: boolean }) {
  return (
    <span
      style={{
        flex: `0 0 ${size}px`,
        width: size,
        height: size,
        borderRadius: '50%',
        background: fixed ? C.green : color,
        color: onMark(fixed ? C.green : color),
        fontSize: 10, // mark: numeral in the 18px row dot
        fontWeight: 500,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        ...TAB,
      }}
    >
      {fixed ? I.check(9) : n}
    </span>
  )
}

export function GroupLabel({ children, right, style }: { children: ReactNode; right?: ReactNode; style?: CSSProperties }) {
  return (
    <div data-label style={{ ...T.meta, color: C.text3, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: SP.item, ...style }}>
      <span style={TAB}>{children}</span>
      {right}
    </div>
  )
}

/** `textRight`: the right side is a text action, so it insets 8px to line up with row controls. */
export function Header({ children, right, textRight }: { children: ReactNode; right?: ReactNode; textRight?: boolean }) {
  return (
    <div data-head style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', minHeight: 28, paddingLeft: SP.item, gap: SP.part }}>
      <div style={{ ...T.body, fontWeight: 500, display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>{children}</div>
      {right && <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0, paddingRight: textRight ? 8 : 0 }}>{right}</div>}
    </div>
  )
}

/**
 * Inner pages: the back arrow on its own line, the title under it, both on
 * the same left edge. Every inner page's content starts at the same place.
 */
export function BackTitle({ onBack, children }: { onBack: () => void; children: ReactNode }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: SP.label, minWidth: 0, flex: 1 }}>
      <button data-hit aria-label="Back" title="Back (Esc)" onClick={onBack} style={{ color: C.text2, display: 'flex', alignItems: 'center', height: 24, margin: '0 0 0 -4px', padding: '0 4px', borderRadius: 6 }}>
        {I.back()}
      </button>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, maxWidth: '100%' }}>{children}</div>
    </div>
  )
}

/** One line about the page, right under its title. */
export const Desc = ({ children }: { children: ReactNode }) => (
  <div data-desc style={{ ...T.meta, color: C.text2, padding: `0 ${SP.item}px`, marginBottom: SP.part, textWrap: 'pretty' }}>{children}</div>
)


/** A list row with the hairline separator used across sections. */
export function Row({
  children,
  onClick,
  first,
  style,
}: {
  children: ReactNode
  onClick?: () => void
  first?: boolean
  style?: CSSProperties
}) {
  // Background and divider live in GLOBAL_CSS ([data-row]): hovering a row also
  // hides its neighbour's divider, which inline styles can't do.
  return (
    <div
      data-row={first ? 'first' : 'line'}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={(e) => {
        if (onClick && (e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) {
          e.preventDefault()
          onClick()
        }
      }}
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: SP.part,
        padding: SP.item,
        // One row height whatever the control: text, switch, segmented or a 28px button.
        minHeight: 44,
        borderRadius: R.row,
        cursor: onClick ? 'pointer' : 'default',
        ...clean(style),
      }}
    >
      {children}
    </div>
  )
}

export function Sub({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return <div style={{ ...T.meta, color: C.text3, marginTop: SP.line, ...TAB, ...clean(style) }}>{children}</div>
}

export function Tag({ kind, children }: { kind: 'new' | 'error' | 'warn' | 'muted'; children: ReactNode }) {
  const map = {
    new: null,
    error: C.red,
    warn: C.orange,
    muted: null,
  } as const
  const dot = map[kind]
  return (
    <span style={{ ...T.meta, display: 'inline-flex', alignItems: 'center', gap: 4, padding: '0 6px', borderRadius: 6, background: C.fill, color: kind === 'muted' ? C.text3 : C.text, whiteSpace: 'nowrap' }}>
      {dot && <Mark color={dot} />}
      {children}
    </span>
  )
}

/** Status in a line of text: the hue sits in a 6px dot, the words stay mono. */
export const Mark = ({ color }: { color: string }) => <span aria-hidden style={{ width: 6, height: 6, flex: '0 0 6px', borderRadius: '50%', background: color }} />
/**
 * A status as a wash, not a dot: the words start in a little of the status
 * hue and settle into the ink by their end. Subtle on purpose: the meaning is
 * in the words, the hue only says which kind.
 */
export function wash(color: string, ink: string = C.text): CSSProperties {
  return {
    backgroundImage: `linear-gradient(90deg, color-mix(in srgb, ${inkOf(color)} 60%, ${ink}), ${ink})`,
    WebkitBackgroundClip: 'text',
    backgroundClip: 'text',
    WebkitTextFillColor: 'transparent',
    color: ink,
  }
}

/**
 * Enter and leave from pointerover/pointerout. React's onMouseEnter never fires
 * when the pointer comes from the page: across the shadow root, the page side
 * sees only the host, so React decides nothing was entered.
 * Touch doesn't hover: a tap would leave the effect stuck on, so it's ignored.
 */
export function enterLeave<T extends Element>(enter?: (e: React.PointerEvent<T>) => void, leave?: (e: React.PointerEvent<T>) => void) {
  const crossed = (e: React.PointerEvent<T>) => e.pointerType !== 'touch' && !(e.relatedTarget instanceof Node && e.currentTarget.contains(e.relatedTarget))
  return {
    onPointerOver: enter && ((e: React.PointerEvent<T>) => void (crossed(e) && enter(e))),
    onPointerOut: leave && ((e: React.PointerEvent<T>) => void (crossed(e) && leave(e))),
  }
}

export function Status({ color, ink, children }: { color: string; ink?: string; children: ReactNode }) {
  return <span style={{ minWidth: 0, maxWidth: '100%', ...wash(color, ink) }}>{children}</span>
}

/**
 * A label that changes in place. Every label it can show is laid out in the
 * same cell, so the control is always as wide as the longest and never shifts
 * its neighbours.
 */
export function Hold({ all, children, align = 'center', busy }: { all: string[]; children: string; align?: 'center' | 'end'; busy?: boolean }) {
  // Every label stacked in one cell: the widest sets the width, so a swap never
  // moves anything. The old word goes in 100ms; the new one sharpens from 2px
  // of blur and 97% in 160ms. Waiting turns a small, quick ring where the
  // ellipsis was (about the same width).
  const rm = reduced()
  return (
    <span style={{ display: 'inline-grid', verticalAlign: 'top', justifyItems: align, textDecoration: 'inherit' }}>
      {[...new Set([...all, children])].map((l) => {
        const on = l === children
        const ms = on ? (rm ? 150 : 160) : 100
        return (
          <span
            key={l}
            aria-hidden={!on}
            style={{
              gridArea: '1 / 1',
              textDecoration: 'inherit',
              whiteSpace: 'nowrap',
              opacity: on ? 1 : 0,
              filter: on || rm ? 'blur(0px)' : 'blur(2px)',
              transform: on || rm ? 'none' : 'scale(.97)',
              transition: `opacity ${ms}ms ${EASE_OUT}, filter ${ms}ms ${EASE_OUT}, transform ${ms}ms ${EASE_OUT}`,
            }}
          >
            {on && busy && l.endsWith('…') ? (
              // The ellipsis keeps its room (so the width can't change); the ring turns over it.
              <span style={{ position: 'relative' }}>
                {l.slice(0, -1)}
                <span style={{ visibility: 'hidden' }}>…</span>
                <span
                  aria-hidden
                  style={{ position: 'absolute', right: 0, top: '50%', width: 10, height: 10, marginTop: -5, borderRadius: '50%', border: '1.5px solid color-mix(in srgb, currentColor 30%, transparent)', borderTopColor: 'currentColor', animation: 'ov-spin .6s linear infinite' }}
                />
              </span>
            ) : (
              l
            )}
          </span>
        )
      })}
    </span>
  )
}

// ── How the last move was made ──────────────────────────────────────────────
// Keyboard moves (1, 2, comma, ↑/↓) swap instantly: triage is repeated far
// too often to wait on a fade. A pointer press switches it back.
export const input = { key: false }
if (typeof document !== 'undefined') {
  document.addEventListener('pointerdown', () => (input.key = false), true)
  // Any key that acts (Enter, Space, Esc, arrows, a shortcut with a modifier)
  // makes the next change instant. Plain typing in a field doesn't count.
  document.addEventListener('keydown', (e) => {
    const t = e.composedPath()[0] as HTMLElement | undefined
    const typing = !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)
    const acts = e.key === 'Enter' || e.key === 'Escape' || e.altKey || e.metaKey || e.ctrlKey || (!typing && (e.key === ' ' || e.key.startsWith('Arrow') || e.key.length === 1))
    if (acts) input.key = true
  }, true)
}
/** A duration in ms, slowed for review, or 0 when the change came from the keyboard. */
export const dur = (ms: number) => (input.key ? 0 : ms * SLOW)

// ── Rows coming and going ────────────────────────────────────────────────────
// A row that leaves keeps its place for a moment and folds to nothing; one that
// arrives unfolds. Whatever sits below glides instead of jumping a row's height.

const FOLD_MS = 220

/**
 * Height tweens in flight (a row or folder folding). While any runs, the
 * panel and popup follow their content's height frame by frame instead of
 * tweening it a second time, so the two never pull against each other.
 */
export const tween = { n: 0 }
const own = (a: Animation) => {
  tween.n++
  a.finished.then(
    () => tween.n--,
    () => tween.n--,
  )
  return a
}

/** The list as it should be drawn: current items, plus the ones just removed, still at their old place. */
export function useWithLeaving<T extends { id: string }>(items: T[]) {
  const [leaving, setLeaving] = useState<{ item: T; index: number }[]>([])
  const prev = useRef(items)
  const born = useRef<Set<string> | null>(null)
  // Ids present on first draw don't unfold: only what arrives later does.
  if (born.current === null) born.current = new Set(items.map((x) => x.id))
  const ids = items.map((x) => x.id).join('|')
  useLayoutEffect(() => {
    const now = new Set(items.map((x) => x.id))
    const gone = prev.current.map((item, index) => ({ item, index })).filter((x) => !now.has(x.item.id))
    prev.current = items
    if (!gone.length) return
    setLeaving((l) => [...l.filter((x) => !now.has(x.item.id) && !gone.some((g) => g.item.id === x.item.id)), ...gone])
    window.setTimeout(() => setLeaving((l) => l.filter((x) => !gone.includes(x))), FOLD_MS * SLOW + 30)
  }, [ids]) // eslint-disable-line react-hooks/exhaustive-deps
  const out = items.map((item) => ({ item, leaving: false, arriving: !born.current!.has(item.id) }))
  for (const g of [...leaving].sort((a, b) => a.index - b.index)) {
    if (!items.some((x) => x.id === g.item.id)) out.splice(Math.min(g.index, out.length), 0, { item: g.item, leaving: true, arriving: false })
  }
  for (const x of items) born.current!.add(x.id)
  return out
}

/**
 * Folds its row in (arriving) or out (leaving). Leaving: it fades and shrinks
 * to 97% from its left edge in 120ms, then the gap closes (180ms ease-in-out).
 * Arriving: the room opens (200ms ease-in-out) while the row settles down 3px.
 */
export function Fold({ leaving, arriving, children }: { leaving?: boolean; arriving?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const runs = useRef<Animation[]>([])
  const seen = useRef<boolean | null>(null)
  useLayoutEffect(() => {
    const el = ref.current
    const first = seen.current === null
    if (!el || seen.current === !!leaving) return
    seen.current = !!leaving
    if (first && !leaving && !arriving) return
    // Turned round mid-way (an undo while it was folding out): carry on from what's on screen.
    const moving = runs.current.some((a) => a.playState === 'running' || a.playState === 'finished')
    const cs = getComputedStyle(el)
    const now = { opacity: cs.opacity, transform: cs.transform, height: `${el.offsetHeight}px` }
    runs.current.forEach((a) => a.cancel())
    runs.current = []
    // Its own height, read with nothing playing.
    const h = el.offsetHeight
    const rm = reduced()
    el.style.overflow = 'hidden'
    const done = (a: Animation) => {
      if (!leaving) a.onfinish = () => (el.style.overflow = '')
      return a
    }
    if (rm) {
      runs.current = [done(el.animate([{ opacity: moving ? now.opacity : leaving ? 1 : 0 }, { opacity: leaving ? 0 : 1 }], { duration: dur(150), fill: leaving ? 'forwards' : 'backwards' }))]
      return
    }
    if (leaving) {
      el.style.transformOrigin = 'left center'
      runs.current = [
        el.animate([moving ? now : { opacity: '1', transform: 'scale(1)' }, { opacity: '0', transform: 'scale(.97)' }].map(({ opacity, transform }) => ({ opacity, transform })), { duration: dur(120), easing: EASE_OUT, fill: 'forwards' }),
        own(el.animate([{ height: moving ? now.height : `${h}px` }, { height: '0px' }], { duration: dur(180), delay: moving ? 0 : dur(40), easing: EIO, fill: 'both' })),
      ]
      return
    }
    runs.current = [
      done(own(el.animate([{ height: moving ? now.height : '0px' }, { height: `${h}px` }], { duration: dur(200), easing: EIO, fill: 'backwards' }))),
      el.animate([moving ? { opacity: now.opacity, transform: now.transform } : { opacity: '0', transform: 'translateY(-3px)' }, { opacity: '1', transform: 'none' }], { duration: dur(220), easing: EASE_OUT, fill: 'backwards' }),
    ]
  }, [leaving]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div ref={ref} data-fold aria-hidden={leaving || undefined} style={{ overflow: leaving || arriving ? 'hidden' : undefined, pointerEvents: leaving ? 'none' : undefined }}>
      {children}
    </div>
  )
}

/**
 * A folder's rows: the room opens in 200ms and closes in 150ms (ease-in-out);
 * opening, the rows settle down 3px at 0, 40 and 70ms. Stays mounted until it
 * has closed. Reduce Motion: a fade.
 */
export function Collapse({ open, children }: { open: boolean; children: ReactNode }) {
  const [mounted, setMounted] = useState(open)
  if (open && !mounted) setMounted(true)
  const ref = useRef<HTMLDivElement>(null)
  const was = useRef(open)
  const runs = useRef<Animation[]>([])
  useLayoutEffect(() => {
    const el = ref.current
    if (was.current === open || !el) return
    was.current = open
    const moving = runs.current.some((a) => a.playState === 'running')
    const from = moving ? el.offsetHeight : open ? 0 : el.offsetHeight
    const rows = [...el.children]
    // Turned round mid-way: every row carries on from where it is.
    const now = moving ? rows.map((r) => { const cs = getComputedStyle(r); return { opacity: cs.opacity, transform: cs.transform } }) : null
    runs.current.forEach((a) => a.cancel())
    runs.current = []
    const done = () => {
      el.style.overflow = ''
      if (!open) setMounted(false)
    }
    if (reduced()) {
      const a = el.animate([{ opacity: open ? 0 : 1 }, { opacity: open ? 1 : 0 }], { duration: dur(150), fill: open ? 'none' : 'forwards' })
      a.onfinish = done
      runs.current = [a]
      return
    }
    el.style.overflow = 'hidden'
    const h = own(el.animate([{ height: `${from}px` }, { height: `${open ? el.scrollHeight : 0}px` }], { duration: dur(open ? 200 : 150), easing: EIO, fill: open ? 'none' : 'forwards' }))
    h.onfinish = done
    runs.current = [
      h,
      ...rows.map((r, k) =>
        open
          ? r.animate([now?.[k] ?? { opacity: 0, transform: 'translateY(-3px)' }, { opacity: 1, transform: 'none' }], { duration: dur(200), delay: now ? 0 : dur([0, 40, 70][k] ?? 90), easing: EASE_OUT, fill: 'backwards' })
          : r.animate([now?.[k] ?? { opacity: 1, transform: 'none' }, { opacity: 0, transform: 'none' }], { duration: dur(100), easing: EASE_OUT, fill: 'forwards' }),
      ),
    ]
  }, [open])
  if (!mounted) return null
  return (
    <div ref={ref} aria-hidden={!open || undefined}>
      {children}
    </div>
  )
}

/**
 * Loading: a lighter band sweeps across placeholder lines (linear, 1.4s). Each
 * bar sits centred in an 18px line, like the row it stands in for, and starts
 * where that row's words start (inset).
 */
export function Skeleton({ w1 = 170, w2 = 100, inset = 0 }: { w1?: number; w2?: number; inset?: number }) {
  const line = (w: number, h: number, o = 1) => (
    <span style={{ height: 18, display: 'flex', alignItems: 'center' }}>
      <span data-shimmer-bar style={{ width: w, height: h, borderRadius: h / 2, opacity: o }} />
    </span>
  )
  return (
    <div aria-hidden style={{ display: 'flex', flexDirection: 'column', gap: SP.line, padding: `${SP.item}px ${SP.item}px ${SP.item}px ${SP.item + inset}px` }}>
      {line(w1, 10)}
      {line(w2, 8, 0.6)}
    </div>
  )
}

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <span style={{ ...T.meta, color: C.text3, background: C.fill, borderRadius: 6, padding: '1px 6px', minWidth: 20, textAlign: 'center', display: 'inline-block' }}>{children}</span>
  )
}

/** Copies, and says whether it worked: a copy icon that turns into a check. */
export function CopyLink({ text, label, copy }: { text: string; label: string; copy: (t: string) => Promise<boolean> }) {
  const [done, setDone] = useState<null | boolean>(null)
  return (
    <Btn
      icon
      kind="quiet"
      label={label}
      title={done === null ? label : done ? 'Copied' : 'Copy failed'}
      style={{ color: done ? C.green : C.text2 }}
      onClick={async () => {
        setDone(await copy(text))
        setTimeout(() => setDone(null), 1400)
      }}
    >
      {done === null ? I.copy(14) : done ? I.check(14) : I.close(14)}
    </Btn>
  )
}

// What a panel page remembers while the panel is open (search, open folders,
// scroll), so ‹ Back returns you to where you were.
const kept = new Map<string, unknown>()
export const forgetPages = () => kept.clear()
export function useKeep<V>(key: string, init: V): [V, (v: V) => void] {
  const [v, setV] = useState<V>(() => (kept.has(key) ? (kept.get(key) as V) : init))
  return [
    v,
    (x: V) => {
      kept.set(key, x)
      setV(x)
    },
  ]
}
export const keptValue = (key: string) => kept.get(key)
export const keepValue = (key: string, v: unknown) => kept.set(key, v)

/** Fades the top/bottom 16px only when there is more content past that edge. */
export function useScrollFade() {
  const ref = useRef<HTMLDivElement>(null)
  // The mask is written straight to the element: reaching an edge (or a size
  // change moving one) never re-renders the list inside.
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const F = 16
    let was = ''
    const update = () => {
      const top = el.scrollTop > 1
      const bottom = el.scrollTop + el.clientHeight < el.scrollHeight - 1
      const mask = `linear-gradient(to bottom, ${top ? 'transparent' : MONO[900]} 0, ${MONO[900]} ${F}px, ${MONO[900]} calc(100% - ${F}px), ${bottom ? 'transparent' : MONO[900]} 100%)`
      if (mask === was) return
      was = mask
      el.style.webkitMaskImage = mask
      el.style.maskImage = mask
    }
    update()
    el.addEventListener('scroll', update, { passive: true })
    const ro = new ResizeObserver(update)
    ro.observe(el)
    if (el.firstElementChild) ro.observe(el.firstElementChild)
    const mo = new MutationObserver(update)
    mo.observe(el, { childList: true, subtree: true })
    return () => {
      el.removeEventListener('scroll', update)
      ro.disconnect()
      mo.disconnect()
    }
  }, [])
  // contain: a list's own scroll never carries on into the page behind.
  return { ref, style: { overscrollBehavior: 'contain' } as React.CSSProperties }
}

/**
 * Shortened in the middle, where a selector's least useful part is: the end
 * (the element itself) always shows. Hovering shows all of it.
 */
export function MidEllipsis({ text, style, keep }: { text: string; style?: CSSProperties; keep?: number }) {
  // Keep the last element whole (" p.hero-sub"), else its class, else the last 10 characters.
  // With keep: a name, so just its last few characters (where names differ).
  const fits = (i: number) => i > 0 && text.length - i <= 16
  const el = Math.max(text.lastIndexOf(' '), text.lastIndexOf('>'))
  const cls = text.lastIndexOf('.')
  const at = keep ? Math.max(0, text.length - keep) : fits(el) ? el : fits(cls) ? cls : Math.max(0, text.length - 10)
  return (
    <span title={text} style={{ display: 'flex', minWidth: 0, whiteSpace: 'nowrap', ...style }}>
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 }}>{text.slice(0, at)}</span>
      <span style={{ flexShrink: 0 }}>{text.slice(at)}</span>
    </span>
  )
}
