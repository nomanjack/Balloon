'use client'
// Pins, element outlines and the finding popup, positioned in document
// coordinates so they scroll with the page.
import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Finding } from './model'
import { elementGone, present, useHover, useOv, visibleFindings } from './store'
import { isOverlayNode } from './dom'
import { C, EASE_OUT, FRAME, M, PIN_SHADOW, R, SLOW, Z, nodeColor, onMark, pageW, reduced } from './tokens'
import { Balloon, PIN_CAST, PIN_EDGE, PIN_WASH, pinTurn, restFor, turnOf } from './balloon'
import { look, queue, queued, unqueue, watch } from './turns'
import { I, dur, enterLeave, input, tween } from './ui'
import { FindingCard } from './FindingCard'
import { useExt } from './extension'
import { hiddenNow, origin, ovQuery, peek } from './host'

interface Placed {
  f: Finding
  /** Where the string is tied: the element's top-right corner. */
  x: number
  y: number
  /** The balloon's centre, from the tie. */
  at: [number, number]
  /** The page's right edge. */
  right: number
  rect: { left: number; top: number; width: number; height: number }
  /** No element to point at: the popup floats over the overlay instead. */
  floating?: boolean
}

/** Pin to pin: 22 and its edge, and 5 of air. */
const STEP = 28

export function usePlacements(findings: Finding[], balloons: boolean) {
  const [placed, setPlaced] = useState<Placed[]>([])
  // Re-measure when the set of findings changes, not on every new array.
  const ref = useRef(findings)
  ref.current = findings
  const key = findings.map((f) => `${f.id}:${f.status}:${f.selector}`).join('|')
  const els = useRef<Element[]>([])
  const measure = useCallback(() => {
    const findings = ref.current
    const out: Placed[] = []
    const stack = new Map<Element, number>()
    const vw = pageW()
    present.clear()
    els.current = []
    for (const f of findings) {
      let el: Element | null = null
      try {
        el = document.querySelector(f.selector)
      } catch {
        el = null
      }
      present.set(f.selector, !!el)
      if (!el) continue
      els.current.push(el)
      const r = el.getBoundingClientRect()
      if (r.width === 0 && r.height === 0) continue
      const k = stack.get(el) ?? 0
      stack.set(el, k + 1)
      const left = r.left + window.scrollX
      const top = r.top + window.scrollY
      // Top-right corner; extra findings on the same element step left.
      const right = window.scrollX + vw
      // A round pin sits on the corner itself; a balloon floats off it.
      const edge = balloons ? 4 : 14
      const rest = (x: number, y: number): [number, number] => (balloons ? restFor(x, y, right) : [0, 0])
      const tall = balloons ? 29 : 24
      let x = Math.max(edge, Math.min(left + r.width - k * STEP, right - edge))
      let y = Math.max(top, 14)
      // Pins of neighbouring elements can land on each other: step left until
      // clear, and drop a line when there's no room on the left.
      const x0 = x
      const clear = () => {
        const [bx, by] = rest(x, y)
        return out.every((o) => Math.abs(o.x + o.at[0] - x - bx) >= 24 || Math.abs(o.y + o.at[1] - y - by) >= tall)
      }
      for (let i = 0; i < 200 && !clear(); i++) {
        x -= STEP
        if (x < 14) {
          x = x0
          y += STEP
        }
      }
      // Whole pixels: fractional scroll offsets otherwise blur pins and the popup.
      out.push({ f, x: Math.round(x), y: Math.round(y), at: rest(Math.round(x), Math.round(y)), right, rect: { left, top, width: r.width, height: r.height } })
    }
    setPlaced((prev) => (samePlacement(prev, out) ? prev : out))
  }, [key, balloons]) // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    measure()
  }, [measure])
  // No polling: measure again when the page changes, an element resizes, the
  // window resizes, a page transition ends or fonts land. At most once a frame.
  useEffect(() => {
    let raf = 0
    // Observing fires once straight away; that first report isn't a change.
    let primed = false
    let watched: Element[] = []
    const ro = new ResizeObserver(() => {
      if (primed) soon()
      primed = true
    })
    const watch = () => {
      const next = els.current
      if (next.length === watched.length && next.every((el, i) => el === watched[i])) return
      watched = [...next]
      primed = false
      ro.disconnect()
      ro.observe(document.documentElement)
      watched.forEach((el) => ro.observe(el))
    }
    function soon() {
      if (raf) return
      raf = requestAnimationFrame(() => {
        raf = 0
        measure()
        watch()
      })
    }
    watch()
    const mo = new MutationObserver((records) => {
      // The overlay's own chrome changing doesn't move anything on the page.
      if (records.every((r) => isOverlayNode(r.target instanceof Element ? r.target : (r.target.parentElement ?? document.body)))) return
      soon()
    })
    mo.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true })
    const settle = (e: Event) => {
      if (e.target instanceof Element && !isOverlayNode(e.target)) soon()
    }
    window.addEventListener('resize', soon)
    document.addEventListener('transitionend', settle, true)
    document.addEventListener('animationend', settle, true)
    document.fonts?.ready.then(soon)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      mo.disconnect()
      window.removeEventListener('resize', soon)
      document.removeEventListener('transitionend', settle, true)
      document.removeEventListener('animationend', settle, true)
    }
  }, [measure])
  return placed
}

function samePlacement(a: Placed[], b: Placed[]) {
  if (a.length !== b.length) return false
  return a.every((p, i) => p.f === b[i].f && p.x === b[i].x && p.y === b[i].y && p.at[0] === b[i].at[0] && p.at[1] === b[i].at[1] && p.rect.width === b[i].rect.width && p.rect.height === b[i].rect.height)
}

/** The line around the element you're on. */
export const outlined = (hue: string) => ({ border: `2px solid color-mix(in srgb, ${hue} 50%, transparent)`, background: `color-mix(in srgb, ${hue} 4%, transparent)`, borderRadius: R.highlight })

export function Pins() {
  const { s, d } = useOv()
  const filter = s.settings.livePins
  const findings = visibleFindings(s).filter((f) => (filter === 'off' ? false : filter === 'errors' ? f.severity !== 'suggestion' : true))
  // The popup can outlive its pin's filter, so measure it separately.
  const popupFinding = s.findings.find((f) => f.id === s.popupId)
  const placed = usePlacements(popupFinding && !findings.includes(popupFinding) ? [...findings, popupFinding] : findings, s.settings.balloons)
  const [pinHover, setPinHover] = useState<string | null>(null)
  const rowHover = useHover()
  const outlineId = pinHover ?? rowHover
  const byId = new Map(findings.map((f) => [f.id, f]))
  const live = placed.filter((p) => byId.has(p.f.id)).map((p) => ({ ...p, f: byId.get(p.f.id)! }))
  // A pin that just went stays mounted until it has finished going: a dismissed
  // one pops, one that's only filtered out fades.
  const kept = useRef(new Map<string, Placed>())
  const [, redraw] = useState(0)
  const onGone = useCallback((id: string) => {
    if (kept.current.delete(id)) redraw((n) => n + 1)
  }, [])
  const liveIds = new Set(live.map((p) => p.f.id))
  const going = [...kept.current.values()].filter((p) => !liveIds.has(p.f.id))
  useLayoutEffect(() => {
    for (const p of live) kept.current.set(p.f.id, p)
  })
  useDragged()
  // Pins that arrive together come in turn, on uneven gaps (0, 50, 90, 120ms…).
  // Fixed per pin once given, so a redraw never restarts its entrance.
  const delays = useRef(new Map<string, number>())
  // Back again (an undo): it comes in at once, not in an old turn.
  going.forEach((p) => delays.current.delete(p.f.id))
  const fresh = live.filter((p) => !delays.current.has(p.f.id))
  fresh.forEach((p, k) => delays.current.set(p.f.id, k < 4 ? [0, 50, 90, 120][k] : Math.min(250, 120 + (k - 3) * 20)))
  // The outline answers a hover at once and fades out in 100ms.
  const [fading, setFading] = useState<Placed | null>(null)
  const lastOutline = useRef<Placed | undefined>(undefined)
  // Stable, so a pin only redraws when its own finding, place or state changes.
  const popupRef = useRef(s.popupId)
  popupRef.current = s.popupId
  const toggle = useCallback((id: string) => d({ type: 'popup', id: popupRef.current === id ? null : id }), [d])
  const outline = placed.find((p) => p.f.id === outlineId)
  useEffect(() => {
    const was = lastOutline.current
    lastOutline.current = outline
    if (outline || !was) return setFading(null)
    setFading(was)
    const t = window.setTimeout(() => setFading(null), 100 * SLOW)
    return () => clearTimeout(t)
  }, [outline?.f.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const ol = outline ?? fading
  const popup =
    placed.find((p) => p.f.id === s.popupId) ??
    (popupFinding && elementGone(popupFinding) ? { f: popupFinding, x: 0, y: 0, at: [0, 0] as [number, number], right: 0, rect: { left: 0, top: 0, width: 0, height: 0 }, floating: true } : undefined)

  return (
    <>
    <div data-overlay="pins" style={{ position: 'absolute', left: 0, top: 0, width: 0, height: 0, zIndex: Z - 1 }}>
      {ol && (
        <div
          key={ol.f.id}
          aria-hidden
          style={{
            animation: outline ? undefined : `ov-section-out 100ms ${EASE_OUT} forwards`,
            position: 'absolute',
            left: ol.rect.left - 2,
            top: ol.rect.top - 2,
            width: ol.rect.width + 4,
            height: ol.rect.height + 4,
            ...outlined(ol.f.status === 'fixed' ? C.green : nodeColor(ol.f, s.settings.skillColors)),
            pointerEvents: 'none',
          }}
        />
      )}
      {/* Match by id, not identity: a finding object is replaced whenever it
          changes (age, thread), and the old identity check hid its pin until
          the next re-measure. Always draw the current object. */}
      {/* In a steady order, so a pin that's leaving never moves in the list: under
          Strict Mode a moved one starts its effects again, and a new balloon would
          land where the popped one was. */}
      {[...live, ...going].sort((a, b) => a.f.n - b.f.n).map((p) => {
        const leaving = !liveIds.has(p.f.id)
        return (
          <Mark
            key={p.f.id}
            balloons={s.settings.balloons}
            p={p}
            hue={nodeColor(p.f, s.settings.skillColors)}
            delay={delays.current.get(p.f.id) ?? 0}
            pulse={rowHover === p.f.id}
            active={s.popupId === p.f.id}
            leaving={!leaving ? undefined : s.findings.find((f) => f.id === p.f.id)?.status === 'dismissed' ? 'pop' : 'fade'}
            onHover={setPinHover}
            onToggle={toggle}
            onGone={onGone}
          />
        )
      })}
    </div>
    {/* The popup sits above the panel; pins sit below it. */}
    <div data-overlay="popup-layer" style={{ position: 'absolute', left: 0, top: 0, width: 0, height: 0, zIndex: Z + 3 }}>
      {/* The card lines up with the balloon, not with where it's tied. */}
      <Popup placed={popup && { ...popup, x: popup.x + popup.at[0], y: popup.y + popup.at[1] }} />
    </div>
    </>
  )
}

interface MarkProps {
  p: Placed
  hue: string
  delay?: number
  pulse: boolean
  active: boolean
  leaving?: 'pop' | 'fade'
  onHover: (id: string | null) => void
  onToggle: (id: string) => void
  onGone: (id: string) => void
  /** See Mark. */
  turned?: [number, number] | null
}

/** Its edge, then its shadows. The tinted ones take the pin's colour from `--ov-lit`. */
const RING = `${PIN_EDGE}, ${PIN_CAST}, ${PIN_SHADOW}`

/** When Balloon mode is turned on or off, the pins in view turn one after another, outwards from the panel you did it in. Off screen: null. */
function wave(p: Placed): number | null {
  const v = look()
  const x = p.x - v.x
  const y = p.y - v.y
  if (y < -20 || y > v.h + 20 || x < -20 || x > v.w + 20) return null
  return Math.min(240, Math.hypot(x - v.w / 2, y - v.h) * 0.24)
}

/** Scrolled to, a pin has to stay in view this long before it turns, so flying past a hundred of them starts nothing. */
const DWELL = 80

/** Where a round pin goes while it waits to be a balloon: a balloon can be tied closer to the page's edge than a round pin fits. */
function roundAt(p: Placed): Placed {
  const x = Math.max(14, Math.min(p.x, p.right - 14))
  return x === p.x ? p : { ...p, x }
}

/**
 * A pin or a balloon, by the setting. In balloon mode a pin you haven't seen
 * is still a round one, and turns when you get to it. Changed while it's on
 * screen, the one turns into the other, and back from halfway.
 */
function Mark({ balloons, ...o }: MarkProps & { balloons: boolean }) {
  // In view as it arrives, a balloon comes up as one. A fixed one has nothing to show.
  const [round, setRound] = useState(() => !balloons || !(FRAME || o.p.f.status === 'fixed' || wave(o.p) !== null))
  // It took over from the other one, so it makes no entrance: how far from its place the balloon starts.
  const [turned, setTurned] = useState<[number, number] | null>(null)
  const key = useRef({})
  const dot = useRef<HTMLButtonElement>(null)

  // Changing the setting can shift a pin's place a little. On screen, it goes there as it turns and not before.
  const mode = useRef(balloons)
  const home = useRef(o.p)
  const held = useRef<Placed | null>(null)
  if (mode.current !== balloons) {
    mode.current = balloons
    held.current = balloons && wave(home.current) !== null ? home.current : null
  }
  if (!balloons) home.current = o.p
  const at = balloons ? (held.current ?? roundAt(o.p)) : o.p
  const now = useRef({ at, p: o.p })
  now.current = { at, p: o.p }

  const due = balloons && round && !o.leaving
  useLayoutEffect(() => {
    if (!due) return
    const k = key.current
    const go = () => {
      const { at, p } = now.current
      held.current = null
      setTurned([at.x - p.x, at.y - p.y])
      setRound(false)
    }
    if (FRAME) return go()
    const wait = wave(now.current.at)
    if (wait !== null) queue(k, wait * SLOW, go)
    const stop = watch(dot.current!, (on) => {
      if (!on) unqueue(k)
      else if (!queued(k)) queue(k, DWELL * SLOW, go)
    })
    return () => {
      stop()
      unqueue(k)
    }
  }, [due])
  const onRound = useCallback((seen: boolean) => {
    setRound(true)
    setTurned(seen ? [0, 0] : null)
  }, [])
  if (round) return <Dot {...o} p={at} turned={turned} dot={dot} />
  return <Pin {...o} turned={turned} flat={!balloons} onRound={onRound} />
}

/** The standard pin: a numbered circle on the element's corner, green with a check once fixed. */
const Dot = memo(function Dot({ p, hue, delay = 0, pulse, active, leaving, onHover, onToggle, onGone, turned = null, dot }: MarkProps & { dot: React.RefObject<HTMLButtonElement | null> }) {
  const { f } = p
  const fixed = f.status === 'fixed'
  const color = fixed ? C.green : hue
  const ref = dot
  const one = useExt()?.words.one ?? 'Finding'
  const run = useRef<Animation | null>(null)
  const out = !!leaving
  const came = useRef(false)
  // In from 90% (200ms), out faster (120ms). Turned round halfway, it goes on from where it was.
  useLayoutEffect(() => {
    const el = ref.current!
    if (FRAME) return void (out && onGone(f.id))
    if (!out && !run.current && turned !== null && !came.current) return void (came.current = true)
    came.current = true
    const was = run.current
    const { opacity, scale } = getComputedStyle(el)
    was?.cancel()
    const small = reduced() ? '1' : '.9'
    const from = was ? { opacity, scale: scale === 'none' ? '1' : scale } : { opacity: out ? '1' : '0', scale: out ? '1' : small }
    const a = el.animate([from, out ? { opacity: '0', scale: small } : { opacity: '1', scale: '1' }], { duration: dur(out ? 120 : 200), delay: was || out ? 0 : delay * SLOW, easing: EASE_OUT, fill: out ? 'both' : 'backwards' })
    run.current = a
    a.onfinish = () => {
      if (out) return onGone(f.id)
      if (run.current === a) run.current = null
    }
  }, [out]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <button
      ref={ref}
      data-overlay-pin={f.id}
      aria-label={`${one} ${f.n}: ${f.message}`}
      {...enterLeave<HTMLButtonElement>(() => onHover(f.id), () => onHover(null))}
      onClick={(e) => {
        e.stopPropagation()
        onToggle(f.id)
      }}
      style={{
        position: 'absolute',
        left: -11,
        top: -11,
        // Placed with a transform, not left/top: moving a pin never lays the page out.
        translate: `${p.x}px ${p.y}px`,
        width: 22,
        height: 22,
        borderRadius: '50%',
        '--ov-lit': color,
        '--ov-turn': pinTurn(color),
        '--ov-rim': turnOf(color) * 0.7,
        backgroundColor: color,
        backgroundImage: PIN_WASH,
        color: onMark(color),
        fontSize: 11, // mark: numeral in the 22px pin
        fontWeight: 500,
        fontVariantNumeric: 'tabular-nums',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        transform: active ? 'scale(1.12)' : 'none',
        boxShadow: RING,
        pointerEvents: out ? 'none' : undefined,
        // No glide between places: a pin is where its element is.
        // Its light and shadows cross to green with it.
        transition: `background-color .3s ease, --ov-lit .3s ease, transform .15s ${EASE_OUT}`,
        cursor: 'pointer',
      } as React.CSSProperties}
    >
      {fixed ? I.check(11) : f.n}
      {/* 28px to click, 22px to see. */}
      <span data-hit-pin aria-hidden />
      {pulse && <span aria-hidden style={{ position: 'absolute', inset: -3, borderRadius: '50%', border: `2px solid color-mix(in srgb, ${color} 45%, transparent)`, pointerEvents: 'none', animation: 'ov-pulse 1s ease-out infinite' }} />}
      {f.status === 'fixing' && <span aria-hidden style={{ position: 'absolute', inset: -5, borderRadius: '50%', border: '2px solid transparent', borderTopColor: color, borderRightColor: color, animation: 'ov-spin .5s linear infinite' }} />}
    </button>
  )
})

/** How many balloons a scroll pulls on. */
const SWAY = 12
const tied = new Set<{ b: Balloon; y: () => number }>()
/** The page scrolls, the ties go with it, and the balloons are left behind for a moment. */
function useDragged() {
  useEffect(() => {
    let x = window.scrollX
    let y = window.scrollY
    const on = () => {
      const dx = window.scrollX - x
      const dy = window.scrollY - y
      x += dx
      y += dy
      // A jump (a link, a finding scrolled to from far away) isn't a pull.
      if (Math.abs(dx) > 400 || Math.abs(dy) > 400) return
      // In a crowd only some sway, spread out among the rest: every string costs a little.
      const near = [...tied].filter((t) => t.y() > y - 60 && t.y() < y + window.innerHeight + 60)
      const step = Math.ceil(near.length / SWAY)
      for (let i = 0; i < near.length; i += step) near[i].b.drag(-dx, -dy)
    }
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
}

/**
 * React says what the pin is (open, being fixed, fixed, dismissed); the balloon
 * moves itself. Once fixed it lets go and is gone from the page; it's back,
 * green and tied, while that finding's card is open.
 */
const Pin = memo(function Pin({ p, hue, delay = 0, pulse, active, leaving, onHover, onToggle, onGone, turned = null, flat, onRound }: MarkProps & { flat: boolean; onRound: (seen: boolean) => void }) {
  const { f, at } = p
  const fixed = f.status === 'fixed'
  const fixing = f.status === 'fixing'
  const one = useExt()?.words.one ?? 'Finding'
  const [away, setAway] = useState(fixed && !active && turned === null)
  // Counts up to tie a new balloon where the last one left from.
  const [turn, setTurn] = useState(0)
  const host = useRef<HTMLSpanElement>(null)
  const bal = useRef<Balloon | null>(null)
  const flying = useRef(false)
  // A round pin a moment ago: only the first balloon comes from it.
  const pin = useRef(turned)
  const now = useRef({ p, hue, delay, fixed, fixing, active })
  now.current = { p, hue, delay, fixed, fixing, active }
  const was = useRef({ fixed, fixing, active, pulse, leaving: undefined as typeof leaving, x: p.x, y: p.y })

  useLayoutEffect(() => {
    if (away || !host.current) return
    const o = now.current
    const from = pin.current
    pin.current = null
    const b = new Balloon({ ring: RING, pin: from ?? undefined, hue: o.hue, ink: onMark(o.hue), label: String(o.p.f.n), at: o.p.at, green: C.green, greenInk: onMark(C.green), delay: from !== null || turn ? 0 : o.delay * SLOW, still: FRAME, reduced: reduced(), slow: SLOW })
    host.current.appendChild(b.el)
    flying.current = false
    if (o.fixed) b.fix(false)
    else if (o.fixing) b.work(true)
    if (o.active) b.open(true)
    const t = { b, y: () => now.current.p.y }
    tied.add(t)
    bal.current = b
    // Already fixed: as a balloon it has no reason to stay, so it comes up green and is let go.
    let leave = 0
    if (from !== null && o.fixed && !o.active) {
      flying.current = true
      leave = window.setTimeout(() => b.free(() => setAway(true)), 700 * SLOW)
    }
    return () => {
      clearTimeout(leave)
      tied.delete(t)
      bal.current = null
      b.destroy()
    }
  }, [away, turn]) // eslint-disable-line react-hooks/exhaustive-deps

  useLayoutEffect(() => {
    bal.current?.look({ hue, ink: onMark(hue), label: String(f.n) })
  }, [hue, f.n])
  // Balloon mode went off, or came back on before this one was down.
  const wasFlat = useRef(false)
  const key = useRef({})
  useLayoutEffect(() => {
    if (wasFlat.current === flat) return
    wasFlat.current = flat
    const b = bal.current
    const k = key.current
    unqueue(k)
    if (!flat) {
      b?.move(now.current.p.at)
      return b?.rise()
    }
    if (!b) return onRound(false)
    // Off screen nothing is played: once those in view have started, a round pin takes its place. Scrolled to before that, it turns.
    queue(k, (wave(now.current.p) ?? 250) * SLOW, () => (wave(now.current.p) === null ? onRound(true) : b.flatten(() => onRound(!reduced()))))
  }, [flat]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => unqueue(key.current), [])
  useLayoutEffect(() => {
    // On its way to being round, where it would rest as a balloon no longer matters.
    if (!flat) bal.current?.move(at)
  }, [at[0], at[1]]) // eslint-disable-line react-hooks/exhaustive-deps

  useLayoutEffect(() => {
    const w = was.current
    was.current = { fixed, fixing, active, pulse, leaving, x: p.x, y: p.y }
    const again = () => {
      flying.current = false
      setAway(false)
      setTurn((n) => n + 1)
    }
    const b = bal.current
    if (leaving) {
      if (w.leaving) return
      if (!b) return onGone(f.id)
      return leaving === 'pop' ? b.pop(() => onGone(f.id)) : b.fade(() => onGone(f.id))
    }
    // Undone before it had finished going.
    if (w.leaving) return fixed && !active ? setAway(true) : again()
    if (w.fixing !== fixing) b?.work(fixing)
    if (!w.fixed && fixed) {
      flying.current = true
      if (b) b.fix(true, () => setAway(true))
      else setAway(true)
    } else if (w.fixed && !fixed) again()
    if (w.active !== active) {
      b?.open(active)
      if (active && away) again()
      else if (!active && fixed && !flying.current) b?.fade(() => setAway(true))
    }
    if (pulse && !w.pulse) b?.tug()
    // Its element moved under it (a panned canvas, a layout change): the string pulls it along.
    const dx = p.x - w.x
    const dy = p.y - w.y
    if ((dx || dy) && Math.abs(dx) + Math.abs(dy) < 300) b?.drag(dx, dy, true)
  })

  return (
    <span data-pin style={{ position: 'absolute', left: 0, top: 0, width: 0, height: 0, translate: `${p.x}px ${p.y}px` }}>
      <span ref={host} aria-hidden />
      {!away && !leaving && (
        <button
          data-overlay-pin={f.id}
          aria-label={`${one} ${f.n}: ${f.message}`}
          {...enterLeave<HTMLButtonElement>(
            (e) => {
              const r = e.currentTarget.getBoundingClientRect()
              bal.current?.point(true, e.clientX < r.left + r.width / 2 ? 1 : -1)
              onHover(f.id)
            },
            () => {
              bal.current?.press(false)
              bal.current?.point(false)
              if (now.current.active) bal.current?.open(true)
              onHover(null)
            },
          )}
          onPointerDown={() => bal.current?.press(true)}
          onPointerUp={() => bal.current?.press(false)}
          onClick={(e) => {
            e.stopPropagation()
            onToggle(f.id)
          }}
          // The balloon is drawn beside this: what you press holds still while it sways.
          style={{ position: 'absolute', left: at[0] - 11, top: at[1] - 11, width: 22, height: 22, borderRadius: '50%', cursor: 'pointer' }}
        >
          {/* 28px to click, 22px to see. */}
          <span data-hit-pin aria-hidden />
        </button>
      )}
    </span>
  )
}, (a, b) => a.flat === b.flat && a.p.f === b.p.f && a.hue === b.hue && a.p.x === b.p.x && a.p.y === b.p.y && a.p.at[0] === b.p.at[0] && a.p.at[1] === b.p.at[1] && a.pulse === b.pulse && a.active === b.active && a.leaving === b.leaving && a.onHover === b.onHover && a.onToggle === b.onToggle && a.onGone === b.onGone)

const POP_W = 300

function Popup({ placed }: { placed?: Placed }) {
  const ext = useExt()
  const { s, d } = useOv()
  // Keep the last popup mounted through its exit animation.
  const [shown, setShown] = useState<Placed | undefined>(placed)
  const [phase, setPhase] = useState<'in' | 'out'>('in')
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (placed) {
      // Another finding: you've moved on, so the old card goes at once and
      // the new one grows at its own pin. Nothing travels between pins.
      setShown(placed)
      setPhase('in')
    } else if (shown) {
      setPhase('out')
      const t = setTimeout(() => {
        anchor.current = null
        setShown(undefined)
      }, M.popupOutMs * SLOW)
      return () => clearTimeout(t)
    }
  }, [placed?.f.id, placed?.x, placed?.y, !!placed]) // eslint-disable-line react-hooks/exhaustive-deps

  // In and out by Web Animations, from whatever is on screen: clicking a pin
  // twice quickly turns the card around where it is instead of blinking it.
  const anim = useRef<Animation | null>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || !shown) return
    const prev = anim.current
    const same = !!prev && (prev.effect as KeyframeEffect | null)?.target === el
    // Read before cancelling: a computed style is live.
    const cs = same ? getComputedStyle(el) : null
    const now = cs ? { opacity: cs.opacity, transform: cs.transform, filter: cs.filter } : null
    prev?.cancel()
    // Grows from 97% at the corner by its pin, through 2px of blur: in 150ms, out 100ms.
    const rm = reduced()
    const small = { opacity: 0, transform: rm ? 'none' : 'scale(.97)', filter: rm ? 'blur(0px)' : 'blur(2px)' }
    const full = { opacity: 1, transform: 'none', filter: 'blur(0px)' }
    const into = phase === 'in'
    const from = now ?? (into ? small : full)
    anim.current = el.animate([from, into ? full : small], {
      duration: dur(into ? M.popupInMs : M.popupOutMs),
      easing: EASE_OUT,
      fill: into ? 'backwards' : 'forwards',
    })
  }, [phase, shown?.f.id]) // eslint-disable-line react-hooks/exhaustive-deps

  // Click outside closes. Rows and pins manage their own clicks.
  useEffect(() => {
    if (!s.popupId) return
    const onDown = (e: MouseEvent) => {
      // Hidden, or ⌥ held to use the page: leave the popup as it is.
      if (hiddenNow.on || peek.on) return
      const t = origin(e)
      if (!t || ref.current?.contains(t)) return
      if (t.closest('[data-overlay-pin]') || t.closest('[data-overlay="panel"]') || t.closest('[data-overlay="state"]')) return
      d({ type: 'popup', id: null })
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [s.popupId, d])

  // The card's own height, per finding: the popup grows with it (a thread
  // opening) and uses it to stay clear of the notch. A new finding starts at
  // its natural height, so the card never animates from the last one's size.
  const anchor = useRef<{ key: string; id: string; x: number; y: number; vh: number; panel?: { left: number; right: number; top: number; bottom: number } } | null>(null)
  const inner = useRef<HTMLDivElement>(null)
  const [hs, setHs] = useState<{ id: string; h: number }>({ id: '', h: 0 })
  // Where the card sits, from the last render: lets a fold be followed
  // without one.
  const geom = useRef<{ id: string; up: boolean; edge: number; minTop: number; floor: number; placedTop: number } | null>(null)
  useLayoutEffect(() => {
    const el = inner.current
    const id = shown?.f.id
    if (!el || !id) return
    setHs({ id, h: el.offsetHeight })
    // A fold inside the card (a thread opening) changes its height every
    // frame. Re-rendering the card each time would blow the frame budget, so
    // the height and the slide clear of the notch are written straight to the
    // element, and React catches up once, when the fold ends.
    let raf = 0
    let held: string | null = null
    const commit = () => {
      raf = 0
      if (tween.n > 0) return void (raf = requestAnimationFrame(commit))
      const box = ref.current
      if (box && held !== null) {
        // Settle the written height first, so turning the spring back on doesn't play it.
        void box.offsetHeight
        box.style.transition = held
      }
      held = null
      setHs({ id, h: el.offsetHeight })
    }
    const ro = new ResizeObserver(() => {
      const g = geom.current
      const box = ref.current
      if (tween.n === 0 || !box || g?.id !== id) return setHs({ id, h: el.offsetHeight })
      const outerH = el.offsetHeight + 32
      const top = Math.round(Math.max(g.minTop, g.up ? g.edge - outerH : Math.min(g.edge, g.floor - outerH)))
      if (held === null) held = box.style.transition
      box.style.transition = 'none'
      box.style.height = `${outerH}px`
      box.style.translate = top === g.placedTop ? 'none' : `0 ${top - g.placedTop}px`
      if (!raf) raf = requestAnimationFrame(commit)
    })
    ro.observe(el)
    return () => {
      ro.disconnect()
      cancelAnimationFrame(raf)
    }
  }, [shown?.f.id, !!shown])

  // The panel and the popup never cover each other. Whichever you touched
  // last wins: opening a finding closes the panel; opening the panel closes
  // the finding. Decided once per placement, before the frame is drawn, so
  // neither flickers and they can't close each other in a loop.
  const clash = useRef<{ key: string; covers: boolean; done: boolean } | null>(null)
  const spot = useRef<{ key: string; l: number; right: boolean; up: boolean; edge: number; shown?: boolean; t0?: number } | null>(null)
  // A finding opened over the panel: the panel closes before the frame is
  // drawn, and the popup is placed again with the page to itself.
  useLayoutEffect(() => {
    const c = clash.current
    if (!c || c.done || !c.covers || !s.open) return
    c.done = true
    anchor.current = null
    d({ type: 'close' })
  })
  // The panel opened over a finding: the popup stays where it is (it never
  // jumps to make room) and fades out if the panel lands on it. The panel is
  // still growing out of the notch, so it's checked against its live edges
  // until it settles.
  const wasOpen = useRef(s.open)
  useEffect(() => {
    const opened = s.open && !wasOpen.current
    wasOpen.current = s.open
    if (!opened || !shown || phase !== 'in') return
    let raf = 0
    const until = performance.now() + 300 * SLOW + 100
    const check = () => {
      const pr = ovQuery('[data-overlay="panel"]')?.getBoundingClientRect()
      const pop = ref.current?.getBoundingClientRect()
      if (pr && pop) {
        const pinX = shown.x - window.scrollX
        const pinY = shown.y - window.scrollY
        const overPop = pop.left < pr.right + 8 && pop.right > pr.left - 8 && pop.bottom > pr.top - 8 && pop.top < pr.bottom
        const overPin = !shown.floating && pinX > pr.left - 11 && pinX < pr.right + 11 && pinY > pr.top - 11 && pinY < pr.bottom + 11
        if (overPop || overPin) return d({ type: 'popup', id: null })
      }
      if (performance.now() < until) raf = requestAnimationFrame(check)
    }
    raf = requestAnimationFrame(check)
    return () => cancelAnimationFrame(raf)
  }, [s.open]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!shown) return null
  const f = s.findings.find((x) => x.id === shown.f.id) ?? shown.f
  const vw = pageW()
  const h = hs.id === shown.f.id ? hs.h : 0
  const outerH = h + 32
  // Placed once, against the viewport it opened in. Reading the live scroll on
  // every render would move an open popup whenever anything else changed.
  // Not keyed on the panel being open: opening or closing it never moves an open popup.
  const anchorKey = `${shown.f.id}|${s.size}`
  if (anchor.current?.key !== anchorKey) {
    const pr = s.open ? ovQuery('[data-overlay="panel"]')?.getBoundingClientRect() : undefined
    anchor.current = { key: anchorKey, id: shown.f.id, y: window.scrollY, x: window.scrollX, vh: window.innerHeight, panel: pr && { left: pr.left, right: pr.right, top: pr.top, bottom: pr.bottom } }
    clash.current = { key: anchorKey, covers: false, done: false }
  }
  const { x: sx, y: sy, vh, panel: pr } = anchor.current
  // Header line (16px pad + half of an 18px line) lines up with the pin's centre.
  // Near the bottom it slides up to stay clear of the notch (32 + 8px).
  const floor = sy + vh - 40
  const minTop = sy + 8
  const baseTop = Math.max(minTop, Math.min(shown.y - 25, floor - outerH))
  // Beside the pin, on whichever side keeps it off the panel you're reading;
  // if both sides hit it, lift it above the panel.
  const maxL = sx + vw - 8 - POP_W
  const hits = (l: number, t: number) => !!pr && l < pr.right + sx + 8 && l + POP_W > pr.left + sx - 8 && t + outerH > pr.top + sy - 8 && t < pr.bottom + sy
  const inside = (l: number) => l >= sx + 8 && l <= maxL
  const clampL = (l: number) => Math.min(maxL, Math.max(sx + 8, l))
  const aboveT = shown.y - 20 - outerH
  // In order of preference: beside the pin, then above it (slid clear of the
  // panel), then lifted over the panel.
  const spots = [
    { l: shown.x + 22, t: baseTop, right: true },
    { l: shown.x - 22 - POP_W, t: baseTop, right: false },
    ...[shown.x - POP_W / 2, ...(pr ? [pr.right + sx + 8, pr.left + sx - 8 - POP_W] : [])].map((l) => ({ l: clampL(l), t: aboveT, right: l > shown.x - POP_W / 2 })),
  ]
  // Narrow windows have no room beside the pin: go under it before covering it.
  spots.splice(2, 0, { l: clampL(shown.x - POP_W / 2), t: shown.y + 22, right: true })
  // Only the panel is in the way: still beside the pin, up clear of it, rather than on what it's about.
  const lifted = pr ? pr.top + sy - 8 - outerH : baseTop
  if (ext && lifted <= shown.y && lifted + outerH >= shown.y) spots.splice(1, 0, { l: shown.x + 22, t: lifted, right: true })
  const nearPin = (l: number) => l <= shown.x + 22 && l + POP_W >= shown.x - 22
  const ok = spots.find((p, i) => inside(p.l) && p.t >= minTop && p.t + outerH <= floor && !hits(p.l, p.t) && (i < 2 || p.l === shown.x - 22 - POP_W || nearPin(p.l)))
  const lift = { l: clampL(shown.x + 22), t: pr ? Math.max(minTop, pr.top + sy - 8 - outerH) : baseTop, right: true }
  // No pin to sit beside: centred above the panel (or the notch), else over its top.
  const float = { l: clampL(sx + (vw - POP_W) / 2), t: Math.max(minTop, (pr ? pr.top + sy - 8 : floor) - outerH), right: true }
  const pick = shown.floating ? float : (ok ?? lift)
  // Chosen once, when the card's height is first known. After that a thread
  // opening grows the card in place: it keeps its side, and only slides up
  // as far as it must to stay clear of the notch (or grows upward when it
  // sits above its pin). Re-picking as it grew made it hop mid-growth.
  if (h && spot.current?.key !== anchorKey) {
    const up = pick.t + outerH <= shown.y - 20 || pick === float || (pick === lift && !!pr)
    spot.current = { key: anchorKey, l: pick.l, right: pick.right, up, edge: up ? pick.t + outerH : pick.t }
  }
  const p = h && spot.current?.key === anchorKey ? spot.current : null
  // The render that first knows the height places the card; only growth after that glides.
  const justPlaced = !!p && !p.shown
  if (p) p.shown = true
  const left = p ? p.l : pick.l
  const right = p ? p.right : pick.right
  const rawTop = p ? Math.max(minTop, p.up ? p.edge - outerH : Math.min(p.edge, floor - outerH)) : pick.t
  // Covered: the pin is behind the panel, or no spot keeps the popup off it.
  const pinHidden = !!pr && !shown.floating && shown.x > pr.left + sx - 11 && shown.x < pr.right + sx + 11 && shown.y > pr.top + sy - 11 && shown.y < pr.bottom + sy + 11
  // Only once the card's height is known: before that, the fit is a guess.
  if (clash.current && !clash.current.done && h) clash.current.covers = !!pr && phase === 'in' && (pinHidden || hits(left, rawTop))
  const top = Math.round(rawTop)
  // \`top\` stays where the card was placed; sliding clear of the notch as it
  // grows is a \`translate\`, so the move runs on the compositor. (\`translate\`,
  // not \`transform\`: the in/out animation owns \`transform\`.)
  if (p && p.t0 === undefined) p.t0 = top
  const placedTop = p?.t0 ?? top
  geom.current = p ? { id: shown.f.id, up: p.up, edge: p.edge, minTop, floor, placedTop } : null
  return (
    <div
      ref={ref}
      key={shown.f.id}
      data-overlay="popup"
      role="dialog"
      aria-modal={false}
      aria-label={`${ext?.words.one ?? 'Finding'} ${f.n}`}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation()
          d({ type: 'popup', id: null })
        }
      }}
      style={{
        position: 'absolute',
        left: Math.max(sx + 8, left),
        top: placedTop,
        translate: top === placedTop ? 'none' : `0 ${top - placedTop}px`,
        width: POP_W,
        height: h ? outerH : undefined,
        overflow: 'hidden',
        background: C.popup,
        color: C.text,
        borderRadius: R.popup,
        boxShadow: 'var(--ov-pop-shadow)',
        transformOrigin: `${top + 25 >= shown.y ? 'top' : 'bottom'} ${right ? 'left' : 'right'}`,
        // Height follows its own content (a thread opening), never another card's.
        // Follows a fold inside it frame by frame; otherwise grows on the spring.
        transition: tween.n > 0 || input.key || !p || justPlaced ? 'none' : `height ${M.morph}, translate ${M.morph}`,
        zIndex: Z,
        fontSize: 13,
      }}
    >
      <div
        ref={inner}
        key={f.id}
        style={{ position: 'absolute', left: 16, right: 16, top: 16 }}
      >
        <FindingCard f={f} variant="popup" onDone={() => d({ type: 'popup', id: null })} />
      </div>
    </div>
  )
}
