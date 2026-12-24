'use client'
import { Component, createRef, useEffect, useLayoutEffect, useRef, useState, version, type CSSProperties, type ReactNode } from 'react'
import { C, EASE_OUT, EIO, FRAME, LINK, MONO, PRESS, R, SLOW, SP, T, TAB, inkOf, onMark, reduced } from './tokens'
import {
  ArrowUpRight, Check, ChevronDown, ChevronLeft, ChevronRight, Copy, Expand, Folder, Globe,
  LayoutGrid, List, Play, Search, Shrink, Sliders, Stop, X,
} from 'kubai-icons-react/line'

/** React 19 takes a boolean; React 18 only passes on a string. */
export const INERT = (parseInt(version) >= 19 ? true : '') as boolean

// ── Icons: Kubai Icons, line style (MIT), 24 grid, 2px rounded stroke ───────
// Play and Stop use the filled variant: at 7–10px an outline thins to a
// hairline. trigger="none" keeps every glyph still; Kubai's hover motion
// would break the panel's motion rules. All render in currentColor and are
// aria-hidden by default.
const ic = (Icon: typeof List, def: number, variant?: 'fill') => (s = def) => <Icon size={s} trigger="none" variant={variant} />
export const I = {
  findings: ic(List, 16),
  skills: ic(LayoutGrid, 16),
  registry: ic(Globe, 16),
  expand: ic(Expand, 15),
  compact: ic(Shrink, 15),
  settings: ic(Sliders, 16),
  chevDown: ic(ChevronDown, 12),
  chevRight: ic(ChevronRight, 12),
  back: ic(ChevronLeft, 14),
  play: ic(Play, 10, 'fill'),
  // The square spans 16 of 24 units; callers pass the old full-bleed size, so scale it up.
  stop: (s = 8) => <Stop size={Math.round((s * 24) / 16)} trigger="none" variant="fill" />,
  check: ic(Check, 12),
  search: ic(Search, 14),
  copy: ic(Copy, 12),
  close: ic(X, 12),
  folder: ic(Folder, 12),
  external: ic(ArrowUpRight, 12),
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
  hit,
}: {
  kind?: BtnKind
  /** Smaller than 28px: keeps its look, takes a 28px-tall click. */
  hit?: boolean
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
  // A small one sits inside a field, which is already that fill, so it goes a step further.
  // A quiet icon has no housing: only a faint fill under the pointer.
  const glass = kind === 'secondary' || (icon && kind !== 'quiet')
  const bg = kind === 'primary' ? (h ? C.primaryHover : C.primary) : glass ? (h ? (hit ? 'var(--ov-fill2)' : C.fill) : 'var(--ov-glass)') : icon && h ? C.hover : 'transparent'
  return (
    <button
      ref={el}
      data-hit={hit ? '' : undefined}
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
        // Opacity too: a button that goes busy or out of reach dims, it doesn't blink.
        transition: `background .15s ease, color .15s ease, opacity .15s ease, ${PRESS}`,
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

/**
 * A block whose content is swapped for something of another height (a skeleton
 * for what it stood in for): it glides between the two heights, so what's under
 * it moves instead of jumping. `on` names the content.
 */
/** A card growing as it takes something new (a message, the fix's note): slower and softer than a row, so it reads as the card opening rather than a jump. */
// The room opens first and what's new fades in once most of it is there (reveal, ms in), so nothing shows cropped by the edge.
export const GLIDE = { ms: 360, ease: 'cubic-bezier(0.45, 0, 0.2, 1)', reveal: 250 }

export function Settle({ on, glide, children }: { on: unknown; glide?: typeof GLIDE; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  // Unmeasured until it first lays out; after that it glides from any height, nothing included.
  const was = useRef<number | null>(null)
  useLayoutEffect(() => {
    const el = ref.current!
    el.style.height = ''
    const to = el.offsetHeight
    const from = was.current
    was.current = to
    if (from === null || Math.abs(from - to) < 1 || reduced() || input.key) return
    el.style.height = `${from}px`
    void el.offsetHeight
    el.style.transition = `height ${dur(glide?.ms ?? 200)}ms ${glide?.ease ?? EASE_OUT}`
    el.style.height = `${to}px`
    const done = () => {
      el.style.height = ''
      el.style.transition = ''
    }
    el.addEventListener('transitionend', done, { once: true })
    return () => el.removeEventListener('transitionend', done)
  }, [on])
  // flow-root: the content's own margins count in the height; clipped so it can't spill while it glides.
  return <div ref={ref} style={{ display: 'flow-root', overflow: 'clip' }}>{children}</div>
}

/**
 * One state handing over to another (loading bars to results, checking to the
 * findings): the old one blurs out in 120ms, then the new one blurs in over
 * 150ms. With grow, the room glides from the old height to the new one as the
 * new content comes in. From the keyboard, or with Reduce Motion, it swaps at once.
 */
export function Handover({ k, grow, style, children }: { k: string; grow?: boolean; style?: CSSProperties; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [cur, setCur] = useState(k)
  const last = useRef(children)
  if (cur === k) last.current = children
  const outA = useRef<Animation | null>(null)
  const from = useRef(0)
  const swapping = useRef(false)
  useLayoutEffect(() => {
    if (cur === k) return
    const el = ref.current
    if (!el || input.key || reduced()) return setCur(k)
    const cs = getComputedStyle(el)
    outA.current?.cancel()
    const a = el.animate([{ opacity: cs.opacity, filter: cs.filter === 'none' ? 'blur(0px)' : cs.filter }, { opacity: 0, filter: 'blur(2px)' }], { duration: dur(120), easing: 'ease-in', fill: 'forwards' })
    outA.current = a
    a.onfinish = () => {
      from.current = el.offsetHeight
      swapping.current = true
      setCur(k)
    }
    return () => {
      a.onfinish = null
    }
  }, [k, cur])
  useLayoutEffect(() => {
    if (!swapping.current) return
    swapping.current = false
    const el = ref.current!
    outA.current?.cancel()
    outA.current = null
    el.animate([{ opacity: 0, filter: 'blur(2px)', transform: 'translateY(2px)' }, { opacity: 1, filter: 'blur(0px)', transform: 'none' }], { duration: dur(150), easing: EASE_OUT, fill: 'backwards' })
    if (!grow) return
    const to = el.offsetHeight
    if (Math.abs(to - from.current) < 1) return
    el.style.overflow = 'clip'
    const h = el.animate([{ height: `${from.current}px` }, { height: `${to}px` }], { duration: dur(220), easing: EIO })
    h.onfinish = () => (el.style.overflow = '')
  }, [cur]) // eslint-disable-line react-hooks/exhaustive-deps
  return <div ref={ref} style={grow ? { display: 'flow-root', ...style } : style}>{cur === k ? children : last.current}</div>
}

/** One line about the page, right under its title. */
// A page's description reads with its title: 4px under it, not a block's gap away. Under anything
// else (a status line), it keeps the gap.
export const Desc = ({ children, underTitle = true }: { children: ReactNode; underTitle?: boolean }) => (
  <div data-desc style={{ ...T.meta, color: C.text2, padding: `0 ${SP.item}px`, marginTop: underTitle ? -(SP.part - 4) : 0, marginBottom: SP.part, textWrap: 'pretty' }}>{children}</div>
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

/** Transit's button: the old label goes up and out, then the new one rises in, while the button slides to the new width. */
const MORPH = { out: 140, in: 200, width: 260, ease: 'cubic-bezier(0.25, 0.46, 0.45, 0.94)' }
// For a label that changes twice in a row (Fix, Fixing…, Fixed): the gap between words stays short.
const QUICK = { out: 70, in: 150 }

/**
 * A button's label, for buttons that change what they say. The button always
 * fits what it says now: on a change it slides to the new width while the old
 * label goes up and out through a little blur and the new one rises in after
 * it. A waiting label ("Connecting…", "Fixing…") gets a turning ring in front.
 * `lead` is an icon in front of the label (Copied's check), part of the same
 * change. `hue` washes the words from that colour, and comes and goes with
 * them. Until it settles the button doesn't press in and ignores clicks.
 */
export function Hold({ children, lead, hue, quick }: { children: string; lead?: ReactNode; hue?: string; quick?: boolean }) {
  const M = quick ? { ...MORPH, ...QUICK } : MORPH
  const box = useRef<HTMLSpanElement>(null)
  const ruler = useRef<HTMLSpanElement>(null)
  const face = useRef<HTMLSpanElement>(null)
  // What's on the button now; it only changes once the old label has gone.
  const [shown, setShown] = useState({ label: children, lead, hue })
  const key = children + (lead ? ' +' : '')
  const was = useRef(key)
  const busy = useRef(false)
  const entering = useRef(false)

  const fitTo = (animate: boolean) => {
    const b = box.current
    // The button can go away in the middle of a change (an alert closing as your agent connects).
    if (!b || !ruler.current) return
    const w = ruler.current.offsetWidth
    b.style.transition = animate && !reduced() ? `width ${dur(MORPH.width)}ms ${MORPH.ease}` : 'none'
    b.style.width = `${w}px`
  }
  useLayoutEffect(() => fitTo(false), []) // eslint-disable-line react-hooks/exhaustive-deps
  // The font arriving, or anything else that resizes the words without a change of label.
  useEffect(() => {
    const ro = new ResizeObserver(() => !busy.current && fitTo(false))
    ro.observe(ruler.current!)
    return () => ro.disconnect()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // While it changes, the button neither presses in nor takes a click.
  useEffect(() => {
    const btn = box.current!.closest('button')
    if (!btn) return
    const stop = (e: Event) => {
      if (!busy.current) return
      e.stopPropagation()
      e.preventDefault()
    }
    btn.addEventListener('click', stop, true)
    return () => btn.removeEventListener('click', stop, true)
  }, [])
  const settle = (on: boolean) => {
    busy.current = on
    const btn = box.current?.closest('button')
    if (btn) on ? btn.setAttribute('data-morphing', '') : btn.removeAttribute('data-morphing')
  }

  useLayoutEffect(() => {
    if (was.current === key) return
    was.current = key
    settle(true)
    fitTo(true)
    const rm = reduced()
    // From wherever it is: a change can land while the last one is still playing.
    const cs = getComputedStyle(face.current!)
    const now = { opacity: cs.opacity, transform: cs.transform, filter: cs.filter }
    face.current!.getAnimations().forEach((x) => x.cancel())
    const out = face.current!.animate(
      [now, rm ? { opacity: 0 } : { opacity: 0, transform: 'translateY(-4px)', filter: 'blur(3px)' }],
      { duration: dur(rm ? 100 : M.out), easing: 'ease-in', fill: 'forwards' },
    )
    out.onfinish = () => {
      entering.current = true
      setShown({ label: children, lead, hue })
    }
    return () => {
      out.onfinish = null
    }
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  // Same label, a newer icon: no change to play.
  useEffect(() => {
    if (!busy.current && shown.label === children && shown.lead !== lead) setShown({ label: children, lead, hue })
  }, [lead]) // eslint-disable-line react-hooks/exhaustive-deps

  useLayoutEffect(() => {
    if (!entering.current) return
    entering.current = false
    const rm = reduced()
    face.current!.getAnimations().forEach((a) => a.cancel())
    const inn = face.current!.animate(
      [rm ? { opacity: 0 } : { opacity: 0, transform: 'translateY(4px)', filter: 'blur(3px)' }, { opacity: 1, transform: 'none', filter: 'blur(0px)' }],
      { duration: dur(rm ? 150 : M.in), easing: M.ease, fill: 'backwards' },
    )
    inn.onfinish = () => {
      // A newer change may already be on its way out.
      if (was.current === shown.label + (shown.lead ? ' +' : '')) settle(false)
    }
  }, [shown])

  const say = (label: string, icon: ReactNode, tint?: string) => (
    <>
      {label.endsWith('…') ? <Ring /> : icon}
      <span style={tint ? wash(tint, C.text2) : undefined}>{label}</span>
    </>
  )
  const row: CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap' }
  return (
    // Clipped across, not up and down: the words blur a little past their line as they go.
    <span ref={box} style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', verticalAlign: 'top', overflowX: 'clip', textDecoration: 'inherit' }}>
      {/* Holds the line's height; the words sit over it. */}
      <span aria-hidden>{'\u200b'}</span>
      <span ref={ruler} aria-hidden style={{ ...row, position: 'absolute', left: 0, top: 0, visibility: 'hidden' }}>
        {say(children, lead)}
      </span>
      <span ref={face} aria-live="polite" style={{ ...row, position: 'absolute', inset: 0, justifyContent: 'center', textDecoration: 'inherit' }}>
        {say(shown.label, shown.lead, shown.hue)}
      </span>
    </span>
  )
}

function Ring() {
  return <span aria-hidden style={{ flex: '0 0 10px', width: 10, height: 10, borderRadius: '50%', border: '1.5px solid color-mix(in srgb, currentColor 30%, transparent)', borderTopColor: 'currentColor', animation: 'ov-spin .6s linear infinite' }} />
}

// ── One thing taking another's place ────────────────────────────────────────
/**
 * When `k` changes, what was here fades out (120ms) in the pose it had, over
 * what takes its place; with `enter`, that fades in as the words do (180ms).
 * What leaves is a still copy, as in PageSwap. From the keyboard it swaps.
 */
export class Leave extends Component<{ k: React.Key | null; enter?: boolean; style?: CSSProperties; row?: CSSProperties; children: ReactNode }> {
  live = createRef<HTMLDivElement>()
  host = createRef<HTMLDivElement>()
  focused = false
  getSnapshotBeforeUpdate(prev: { k: React.Key | null }) {
    const el = this.live.current
    this.focused = prev.k !== this.props.k && !!el?.contains((el.getRootNode() as Document | ShadowRoot).activeElement)
    if (prev.k === this.props.k || !el || input.key || FRAME) return null
    const copy = el.cloneNode(true) as HTMLElement
    const [from, to] = [el, copy].map((e) => [e, ...e.querySelectorAll<HTMLElement>('*')])
    // Moving parts stop where they are; in a copy they'd start over, the finished ones too.
    for (const e of to) if (e.style.animation) e.style.animation = 'none'
    for (const a of el.getAnimations({ subtree: true })) {
      const at = from.indexOf((a.effect as KeyframeEffect).target as HTMLElement)
      if (at < 0) continue
      const { transform, opacity } = getComputedStyle(from[at])
      Object.assign(to[at].style, { transition: 'none', transform, opacity })
    }
    return copy
  }
  componentDidUpdate(_p: unknown, _s: unknown, copy: HTMLElement | null) {
    const { live, host, props } = this
    // The button that had focus is gone: the one in its place takes it.
    if (this.focused) live.current?.querySelector('button')?.focus({ preventScroll: true })
    if (!copy || !live.current || !host.current) return
    host.current.replaceChildren(copy)
    copy.animate([{ opacity: copy.style.opacity || 1 }, { opacity: 0 }], { duration: 120 * SLOW, easing: EASE_OUT, fill: 'forwards' }).onfinish = () => copy.remove()
    if (props.enter) live.current.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180 * SLOW, delay: 40 * SLOW, easing: EASE_OUT, fill: 'backwards' })
  }
  render() {
    const { style, row, children } = this.props
    return (
      <div style={{ position: 'relative', height: '100%', ...style }}>
        <div ref={this.live} style={{ height: '100%', ...row }}>
          {children}
        </div>
        <div ref={this.host} aria-hidden inert={INERT} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }} />
      </div>
    )
  }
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
 * `fade`: no room opening or closing, for a whole list landing at once; the
 * panel's own resize carries the height.
 */
export function Fold({ leaving, arriving, fade, glide, children }: { leaving?: boolean; arriving?: boolean; fade?: boolean; glide?: typeof GLIDE; children: ReactNode }) {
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
    if (fade) {
      const down = reduced() ? 'none' : 'translateY(-3px)'
      runs.current = [
        leaving
          ? el.animate([{ opacity: moving ? now.opacity : '1' }, { opacity: '0' }], { duration: dur(120), easing: EASE_OUT, fill: 'forwards' })
          : el.animate([moving ? { opacity: now.opacity, transform: now.transform } : { opacity: '0', transform: down }, { opacity: '1', transform: 'none' }], { duration: dur(220), easing: EASE_OUT, fill: 'backwards' }),
      ]
      return
    }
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
      done(own(el.animate([{ height: moving ? now.height : '0px' }, { height: `${h}px` }], { duration: dur(glide?.ms ?? 200), easing: glide?.ease ?? EIO, fill: 'backwards' }))),
      el.animate([moving ? { opacity: now.opacity, transform: now.transform } : { opacity: '0', transform: 'translateY(-3px)' }, { opacity: '1', transform: 'none' }], { duration: dur(glide ? 180 : 220), delay: glide ? dur(glide.reveal) : 0, easing: EASE_OUT, fill: 'backwards' }),
    ]
  }, [leaving]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    // flow-root: margins inside count the same while it's clipped and at rest. Without
    // it they collapse out when the clip comes off, and the list jumps by a label's gap.
    <div ref={ref} data-fold aria-hidden={leaving || undefined} style={{ display: 'flow-root', pointerEvents: leaving ? 'none' : undefined }}>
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
