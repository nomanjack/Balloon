'use client'
// Pictures for the empty and start screens: one balloon in a different state on
// each. The balloons are the pins' own (balloon.ts), so they blow up, sway and
// lean from the pointer the same way; what's around them has the same light.
import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { Balloon, CAST, DARK, DEEP, GLOW, bright, soft, turnOf } from './balloon'
import { EASE_OUT, EIO, FRAME, SLOW, reduced } from './tokens'
import { input } from './ui'

export type SceneId = 'first' | 'running' | 'clear' | 'stopped' | 'failed' | 'noagent' | 'connect' | 'noskills' | 'nomatch' | 'registry'

const INK = '#18181B'
const CORD = 'var(--ov-text2)'
const still = () => FRAME || input.key

/** What's in it, blurred, in a way every browser does inside an SVG. */
function Soft({ by, children, ...rest }: { by: number; children: ReactNode; opacity?: number; transform?: string }) {
  const id = useId()
  return (
    <g {...rest}>
      <filter id={id} filterUnits="userSpaceOnUse" x={-130} y={-40} width={350} height={210} colorInterpolationFilters="sRGB">
        <feGaussianBlur stdDeviation={by} />
      </filter>
      <g filter={`url(#${id})`}>{children}</g>
    </g>
  )
}

/** Anything that isn't a whole balloon: the same light from the upper left, and the same two shadows. `box` is x, y, width, height of what it covers. */
function Solid({ fill, box: [x, y, w, h], shape, style, children }: { fill: string; box: [number, number, number, number]; shape: (paint: string) => ReactNode; style?: CSSProperties; children?: ReactNode }) {
  const id = useId()
  return (
    <g style={{ ...style, '--ov-lit': fill, '--ov-turn': turnOf(fill) } as CSSProperties}>
      <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={x + w * 0.2} y1={y} x2={x + w * 0.8} y2={y + h}>
        <stop stopOpacity={0.6} style={{ stopColor: GLOW }} />
        <stop offset={0.36} stopOpacity={0} style={{ stopColor: GLOW }} />
        <stop offset={0.36} stopOpacity={0} style={{ stopColor: DEEP }} />
        <stop offset={1} stopOpacity={0.8} style={{ stopColor: DEEP }} />
      </linearGradient>
      <Soft by={5} opacity={0.36} transform="translate(4 8)">{shape(CAST)}</Soft>
      <Soft by={1.3} opacity={0.26} transform="translate(1 2)">{shape(CAST)}</Soft>
      {shape(bright(fill))}
      {shape(`url(#${id})`)}
      {children}
    </g>
  )
}

/** The same reflection on anything else: a hot middle that falls off to nothing, no edge to it. */
function Shine({ d, w, o }: { d: string; w: number; o: number }) {
  return (
    <g fill="none" stroke="#fff" strokeLinecap="round">
      <Soft by={w * 0.6}><path d={d} strokeWidth={w * 2.4} strokeOpacity={o * 0.3} /></Soft>
      <Soft by={w * 0.24}><path d={d} strokeWidth={w * 1.15} strokeOpacity={o * 0.6} /></Soft>
      <Soft by={w * 0.12}><path d={d} strokeWidth={w * 0.5} strokeOpacity={o} /></Soft>
    </g>
  )
}

/** Popped. The outside edge of each scrap is still the balloon's curve; the rest is torn, in bites that end in points. `under` is a corner curled over, `from` the way back to the middle it flew from. */
const PIECES: { d: string; box: [number, number, number, number]; light?: string; under?: string; from: [number, number] }[] = [
  { d: 'M47 45C51 31 63 21 80 20C78 25 79 29 83 33C77 33 74 36 75 42C69 39 64 41 62 47C58 43 53 43 47 45Z', box: [47, 20, 36, 27], light: 'M54.5 36.5C58 30.5 63 27 69 25', under: 'M75 42C69 39 64 41 62 47C63.5 41 66 36.5 71 35.5C73 36.5 74.5 39 75 42Z', from: [35, 26] },
  { d: 'M121 17C135 18 147 27 151 41C146 38 141 39 138 44C137 37 133 33 126 34C128 28 126 22 121 17Z', box: [121, 17, 30, 27], light: 'M130 23.5C133.5 25 136.5 27.5 138.7 30.5', under: 'M138 44C137 37 133 33 126 34C131 30.5 137 31 139.5 35.5C140 38.5 139.3 41.5 138 44Z', from: [-34, 28] },
  { d: 'M37 73C40 66 47 62 55 63C52 66 52 69 54 73C48 71 43 71 37 73Z', box: [37, 62, 18, 11], light: 'M43 68.5C44.5 67 46 66.2 48 65.8', from: [52, -8] },
  { d: 'M152 62C158 64 162 70 162 78C159 74 155 73 151 75C153 70 153 66 152 62Z', box: [151, 62, 11, 16], from: [-54, -8] },
  { d: 'M99 9C104 8 109 10 112 14C107 14 104 16 103 21C102 16 101 12 99 9Z', box: [99, 8, 13, 13], from: [-4, 44] },
]
/** What's left on the string: the neck, and the skin round it torn open. */
const STUB = 'M97.3 85C95 81 85 79 79 68C84 70 87 69 88 65C89 61 87 57 85 53C91 56 95 60 97 64C99 58 101 53 106 48C106 54 107 58 110 61C113 63 117 61 121 58C120 68 113 78 102.7 85L105.3 89.5Q106 91.6 103.5 91.9Q100 92.5 96.5 91.9Q94 91.6 94.7 89.5Z'
const STUB_FOLDS = 'M98.5 84C96 78 91 74 86 71.5C92 76 96 80 97.6 84ZM99.6 84C99 77 97.5 71 96.5 67C99.5 72 100.7 78 100.5 84ZM101.3 84C104 77 109 70 114 65.5C110 73 106 79 102.3 84Z'

/** Half out of air: the crown has slumped to the right, with a fold where it gives, and the sides run straight down into the neck. */
const SAG = 'M-3.4 -9.2C.2 -10 4.6 -9.1 7.6 -6.7C10.3 -4.4 10.6 -1.2 8.5 1C6.9 2.7 5.6 3.9 4.7 6.3C3.8 8.5 2.2 10 1.5 11.9L3 14.1Q3.6 15.15 2.4 15.35Q0 15.8 -2.4 15.35Q-3.6 15.15 -3 14.1L-1.5 11.9C-2.1 9.8 -4.4 8.4 -6.3 6C-8.5 3.3 -10 .9 -9.7 -2.4C-9.3 -6.4 -6.9 -8.4 -3.4 -9.2Z'
const GLOBE = `${soft('ov-sag-b', 0.25)}<clipPath id="ov-sag"><path d="${SAG}"/></clipPath><g clip-path="url(#ov-sag)"><g fill="none" stroke="#fff" stroke-opacity=".5" stroke-width=".8"><path d="M.6 -10C-5.6 -6 -5.4 3 -.7 11.6"/><path d="M1.4 -10C7 -6 5.2 3 .7 11.6"/><path d="M-11 -1.8C-5 .3 4 .7 11 -1.6"/><path d="M-10 -6.4C-4 -4.6 4 -4.4 10 -6"/><path d="M-9 4.2C-3 6.5 2.4 6.6 7 4.4"/></g><path d="M9.6 .4C7 .6 4.8 1.7 3.2 3.7C5.6 2.7 7.4 2.4 8.6 2.6Z" fill-opacity=".55" style="fill:${DARK}" filter="url(#ov-sag-b)"/></g>`
/** Something gave, and it can be mended. */
const PLASTER = `${soft('ov-plaster-b', 0.4)}<g transform="translate(.6 -1) rotate(-28)"><g opacity=".22" transform="translate(.35 .6)" filter="url(#ov-plaster-b)"><rect x="-6.2" y="-2" width="12.4" height="4" rx="2"/><rect x="-2" y="-6.2" width="4" height="12.4" rx="2"/></g>${[90, 0]
  .map((r) => `<g transform="rotate(${r})"><rect x="-6.2" y="-2" width="12.4" height="4" rx="2" fill="#F9CFA9"/><rect x="-6.2" y=".9" width="12.4" height="1.1" rx=".55" fill="#D98F5E" fill-opacity=".35"/><g fill="#C97F50" fill-opacity=".55">${[-4.7, -3.5, 3.5, 4.7].map((x) => `<circle cx="${x}" cy="-.6" r=".32"/><circle cx="${x}" cy=".7" r=".32"/>`).join('')}</g></g>`)
  .join('')}<rect x="-1.9" y="-1.9" width="3.8" height="3.8" rx=".8" fill="#FDE6D0"/></g>`
/** Lying on its side: flat where it rests, fallen in on top, its neck to the right. */
const LIMP_BODY = 'M119 92C111 90.5 104 87 97 82.5C91 78.5 86 77.5 81 78C76 78.5 73 77 69 74.5C62 70.5 50 71 42 78C34 85 33 96 41 100.5C48 104.5 58 102.5 68 103.2C80 104.5 96 104 106 101.5C111 100.3 115 99 119 98.5L124.5 101.3Q127 101.8 127 99L127.6 92Q127.6 89.3 125.2 89.7Z'

/** Puffs of air, the pins' own: round, flat, and close ones run into one cloud. Two clouds of three in a breath: which way up the string each goes, how far into the breath it's let go, how big. */
const PUFFS: [string, number, number][] = [
  ['a', 0, 6.2],
  ['b', 0.08, 4.3],
  ['c', 0.14, 4.7],
  ['a', 0.5, 6],
  ['b', 0.58, 4.6],
  ['c', 0.65, 4.3],
]
const NECK_AT: [number, number] = [100, 86]
/** Seconds a breath takes. */
const BREATH = 1.2

/**
 * A run, and how it ended when there was nothing to find: one balloon, blown
 * up as the run goes, that turns green. The others join it then. The balloon
 * is only drawn again when the run gets further; the breathing is its finished
 * picture being scaled, so a long run costs nothing.
 */
function Run({ running, waiting, stopped, progress }: SceneProps) {
  const host = useRef<SVGGElement>(null)
  const cords = useRef<SVGPathElement[]>([])
  const box = useRef<HTMLDivElement>(null)
  const bal = useRef<Balloon | null>(null)
  /** Still grey. */
  const ran = useRef(running || stopped)
  const [off] = useState(() => still() || reduced())
  // Seen through to the end, the others wait for the check.
  const [seen] = useState(running)
  const s = 2.75
  useLayoutEffect(() => {
    const grey = running || stopped
    const b = new Balloon({ hue: grey ? PEARL : 'var(--ov-green)', ink: INK, label: '', at: [1.1, -28], green: 'var(--ov-green)', greenInk: INK, delay: running ? 0 : 60 * SLOW, full: running ? LIMP : stopped ? HALF : 1, still: still() || running, reduced: reduced(), slow: SLOW, picture: { cord: CORD, check: !grey, cords: cords.current, mover: { el: box.current!, k: s * PX, at: [97 * PX, 120 * PX] } } })
    host.current!.appendChild(b.svg)
    bal.current = b
    return () => b.destroy()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    if (running || !ran.current) return
    // Stopped, it keeps what it has.
    if (stopped) return bal.current!.grow(HALF)
    ran.current = false
    bal.current!.grow(1)
    bal.current!.fix(false)
  }, [running, stopped]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (running) bal.current!.grow(waiting ? LIMP : LIMP + (1 - LIMP) * progress)
  }, [running, waiting, progress])
  const breathing = running && !waiting
  const float: Float | undefined = waiting ? { name: 'bob', time: '8s linear 600ms 6' } : running ? undefined : { name: 'bob', time: `8.4s linear ${seen ? 1300 : 1100}ms 5` }
  const g = `translate(97 120) scale(${s})`
  return (
    <>
      {!running && !stopped && (
        <>
          <Flying tie={[44, 66]} at={[47, 27]} s={1.1} hue="var(--ov-yellow)" wait={seen ? 430 : 240} float={{ name: 'bob', time: `7s linear ${seen ? 1500 : 1300}ms 6` }} />
          <Flying tie={[153, 62]} at={[157, 22]} s={1.15} hue="var(--ov-orange)" wait={seen ? 560 : 380} float={{ name: 'bob', time: `6.2s linear ${seen ? 1750 : 1550}ms 6` }} />
        </>
      )}
      {/* One see-through box round solid puffs, so where two meet there's no darker overlap. */}
      {!reduced() && (
        <div style={{ ...BOX, opacity: breathing ? 0.55 : 0, transition: off ? undefined : `opacity ${breathing ? 240 : 140}ms ${EASE_OUT}` }}>
          {PUFFS.map(([way, start, r], i) => (
            <Layer key={i} tie={[0, 0]} motion={`ov-puff-${way} ${BREATH}s linear ${(-BREATH * (1.22 - start)).toFixed(3)}s infinite ${breathing ? 'running' : 'paused'}`}>
              <circle r={r} fill={CORD} transform={off ? `translate(${84 - (i % 3) * 3} ${(i < 3 ? 111 : 97) - (i % 3) * 3})` : undefined} />
            </Layer>
          ))}
        </div>
      )}
      <Idle at={NECK_AT} motion={play(float)}>
        <Idle at={NECK_AT} motion={play(float, '-lean')}>
          {/* The gulps swell the balloon and leave its string alone. */}
          <Idle at={NECK_AT} motion={breathing ? `ov-lung ${BREATH}s linear infinite` : undefined}>
            <Vessel box={box} host={host} g={g} at={[100, 43]} s={s} onPoint={(on) => bal.current?.point(on)}>
              <rect x={91.5} y={34.5} width={17} height={17} rx={4.6} fill={INK} style={{ opacity: stopped ? 1 : 0, transition: off ? undefined : `opacity 200ms ${EASE_OUT}` }} />
            </Vessel>
          </Idle>
        </Idle>
        <Strand out={cords.current} g={g} knot={[100, 85]} long={38} float={float} />
      </Idle>
    </>
  )
}
/** How full a balloon is before anyone has blown into it. */
const LIMP = 0.4
/** And when it was stopped on the way. */
const HALF = 0.82
/** Before a run has an answer. */
const PEARL = '#B2B5C8'

/** A cast weight, lit like the balloons: from the upper left, rounding off to the right, with a worn top edge. Its middle is x 0, its foot y 114. */
function Weight() {
  const id = useId()
  const body = 'M-18.36 89.84Q-17 84 -11 84L11 84Q17 84 18.36 89.84L22.64 108.16Q24 114 18 114L-18 114Q-24 114 -22.64 108.16Z'
  const ring = <circle cy={77} r={8} fill="none" strokeWidth={5} />
  return (
    <g>
      <defs>
        {/* Round the middle: a light band left of centre, darkest at the right edge. */}
        <linearGradient id={`${id}a`} gradientUnits="userSpaceOnUse" x1={-24} y1={92} x2={24} y2={104}>
          <stop stopColor={STEEL} stopOpacity={0.1} />
          <stop offset={0.26} stopColor={STEEL} stopOpacity={0} />
          <stop offset={0.6} stopColor={STEEL} stopOpacity={0.14} />
          <stop offset={1} stopColor={STEEL} stopOpacity={0.46} />
        </linearGradient>
        <linearGradient id={`${id}b`} gradientUnits="userSpaceOnUse" x1={0} y1={100} x2={0} y2={114}>
          <stop stopColor={STEEL} stopOpacity={0} />
          <stop offset={1} stopColor={STEEL} stopOpacity={0.2} />
        </linearGradient>
        <linearGradient id={`${id}c`} gradientUnits="userSpaceOnUse" x1={-8} y1={69} x2={8} y2={86}>
          <stop offset={0.2} stopColor={STEEL} stopOpacity={0} />
          <stop offset={1} stopColor={STEEL} stopOpacity={0.44} />
        </linearGradient>
        <linearGradient id={`${id}e`} gradientUnits="userSpaceOnUse" x1={0} y1={84} x2={0} y2={96}>
          <stop stopColor="#fff" stopOpacity={0.8} />
          <stop offset={1} stopColor="#fff" stopOpacity={0} />
        </linearGradient>
        <clipPath id={`${id}d`}>
          <path d={body} />
        </clipPath>
      </defs>
      <g fill={IRON} stroke={IRON}>{ring}</g>
      <g stroke={`url(#${id}c)`}>{ring}</g>
      <Shine d="M-7.6 73.6A8.4 8.4 0 0 1 -2.4 69" w={1.5} o={0.92} />
      <path d={body} fill={IRON} />
      <g clipPath={`url(#${id}d)`}>
        {/* Where the ring meets it, and its own shadow on the shoulder. */}
        <Soft by={0.9}><ellipse fill={STEEL} cx={1.5} cy={84.5} rx={9} ry={2.6} opacity={0.34} /></Soft>
        <path d={body} fill={`url(#${id}a)`} />
        <path d={body} fill={`url(#${id}b)`} />
        <path d={body} fill="none" stroke={`url(#${id}e)`} strokeWidth={1.6} transform="translate(.5 .7)" />
      </g>
      <Shine d="M-14.2 91.5L-16.6 101.8" w={2.6} o={0.88} />
      <Shine d="M-17.7 106.6h.01" w={2.6} o={0.72} />
    </g>
  )
}
/** It stands on something: a dark line of contact, then the soft shadow falling away from the light. */
const Footing = () => (
  <>
    <Soft by={3}><ellipse fill={STEEL} cx={5} cy={114.5} rx={27} ry={4} opacity={0.2} /></Soft>
    <Soft by={0.8}><ellipse fill={STEEL} cx={1} cy={114} rx={21} ry={1.6} opacity={0.34} /></Soft>
  </>
)
/** Pale steel, a little lighter than the string in the light theme and a little darker in the dark, and the cool shade on it. */
const IRON = 'color-mix(in srgb, var(--ov-text2) 10%, #C3C6D8)'
const STEEL = '#4A4E7A'

/**
 * Your agent: loose beside the weight until one connects, then the string
 * swings over and ties on. The pair sits in the middle of the picture before
 * and after. Loose it drifts, tied it swings from the ring: each is its own
 * box, so one can hand over to the other without a jump.
 */
function Agent({ tied }: SceneProps) {
  const host = useRef<SVGGElement>(null)
  const cords = useRef<SVGPathElement[]>([])
  const box = useRef<HTMLDivElement>(null)
  const bal = useRef<Balloon | null>(null)
  const was = useRef(tied)
  const [off] = useState(() => still() || reduced())
  // How it was when the picture arrived: tied already, there's nothing to act out.
  const [settled] = useState(!!tied)
  const s = 1.9
  // All from 69,110, where the loose end hangs.
  const u = (x: number, y: number): [number, number] => [(x - 69) / s, (y - 110) / s]
  const ring = u(WEIGHT_X, 67.5)
  const held = u(WEIGHT_X + 8, 9)
  useLayoutEffect(() => {
    const b = new Balloon({ hue: 'var(--ov-indigo)', ink: INK, label: '', at: u(68, 39), green: 'var(--ov-green)', greenInk: INK, delay: 60 * SLOW, still: still() || tied, reduced: reduced(), slow: SLOW, picture: { cord: CORD, cords: cords.current, mover: { el: box.current!, k: s * PX, at: [69 * PX, 110 * PX] } } })
    host.current!.appendChild(b.svg)
    bal.current = b
    if (tied) b.tieTo(ring, held, true)
    // The weight lands beside it, and it jumps.
    const thud = off || tied ? 0 : window.setTimeout(() => b.push(-16, -78), THUD * SLOW)
    return () => {
      clearTimeout(thud)
      b.destroy()
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    if (tied && !was.current) {
      bal.current!.tieTo(ring, held)
    }
    was.current = tied
  }, [tied]) // eslint-disable-line react-hooks/exhaustive-deps
  const caught = tied && !settled
  const drift: Float | undefined = tied ? undefined : { name: 'drift', time: `9s linear ${THUD + 900}ms 5` }
  const sway: Float | undefined = tied ? { name: 'breeze-a', time: `8s linear ${settled ? 500 : 1700}ms 5` } : undefined
  const g = `translate(69 110) scale(${s})`
  return (
    <div style={{ ...BOX, transform: tied ? `translateX(${(100 - WEIGHT_X - 2) * PX}px)` : 'none', transition: off ? undefined : `transform 620ms ${EIO}` }}>
      <Layer tie={[WEIGHT_X, 114]} motion={settled ? undefined : `ov-footing 460ms linear ${DROP}ms backwards`}>
        <g transform={`translate(${WEIGHT_X} 0)`}>
          <Footing />
        </g>
      </Layer>
      <Layer tie={[WEIGHT_X, 114]} motion={caught ? 'ov-tug 560ms linear 500ms' : settled ? undefined : `ov-drop 460ms linear ${DROP}ms backwards`}>
        <g transform={`translate(${WEIGHT_X} 0)`}>
          <Weight />
        </g>
      </Layer>
      <Idle at={LOOSE} motion={play(drift)}>
        <Idle at={[WEIGHT_X, 67.5]} motion={play(sway)}>
          <Idle at={LOOSE} motion={play(drift, '-lean')}>
            <Idle at={[WEIGHT_X + 8, 38]} motion={play(sway, '-lean')}>
              <Vessel box={box} host={host} g={g} at={tied ? [WEIGHT_X + 8, 9] : [68, 39]} s={s} onPoint={(on) => bal.current?.point(on, 1)} />
            </Idle>
          </Idle>
          <Strand out={cords.current} g={g} knot={LOOSE} long={46} float={drift} />
        </Idle>
      </Idle>
    </div>
  )
}
/** Its knot, while it's loose. */
const LOOSE: [number, number] = [68, 68]
/** When the weight starts to fall, and when it lands. */
const DROP = 340
const THUD = 590
const WEIGHT_X = 129

interface SceneProps {
  running?: boolean
  /** The run is asked for, and nobody has started it yet. */
  waiting?: boolean
  /** Of the run, 0 to 1. */
  progress: number
  tied?: boolean
  /** The run was stopped before it had an answer. */
  stopped?: boolean
}
/**
 * One layer of a picture that moves while nothing else happens. Only a whole
 * <svg> can be moved without painting it again (its insides can't), so each
 * moving part is one, and idle motion is only ever transform and opacity on
 * it: no script, no style, no paint while it plays. `tie` is what it turns about.
 */
function Layer({ tie, motion, hidden, children }: { tie?: [number, number]; motion?: string; hidden?: boolean; children: ReactNode }) {
  const [off] = useState(() => still() || reduced())
  return (
    <svg viewBox="0 0 200 120" width={168} height={101} style={{ ...BOX, overflow: 'visible', opacity: hidden ? 0 : undefined, transformOrigin: tie && `${tie[0] * PX}px ${tie[1] * PX}px`, animation: off ? undefined : motion }}>
      {children}
    </svg>
  )
}
/** A layer's box, and the size of one unit of the picture in it. */
const BOX: CSSProperties = { position: 'absolute', inset: 0, pointerEvents: 'none' }
const PX = 0.84
/**
 * A part with idle motion. It's set here and not by React, so when the motion
 * changes or ends the part goes home from wherever it had got to.
 */
function Idle({ at, motion, children }: { at: [number, number]; motion?: string; children?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [off] = useState(() => still() || reduced())
  useLayoutEffect(() => {
    const el = ref.current!
    if (off) return
    const from = getComputedStyle(el).transform
    el.style.animation = ''
    const start = () => {
      el.style.animation = motion ?? ''
    }
    if (from === 'none' || from === 'matrix(1, 0, 0, 1, 0, 0)') return start()
    // One at a time: two on the same part and the browser plays both itself, a frame at a time, instead of handing them to the GPU.
    const home = el.animate([{ transform: from }, { transform: 'none' }], { duration: 420 * SLOW, easing: EASE_OUT })
    home.onfinish = () => {
      home.cancel()
      start()
    }
    return () => home.cancel()
  }, [motion, off])
  return (
    <div ref={ref} style={{ ...BOX, transformOrigin: `${at[0] * PX}px ${at[1] * PX}px` }}>
      {children}
    </div>
  )
}
const Sheet = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 200 120" width={168} height={101} style={{ ...BOX, overflow: 'visible' }}>
    {children}
  </svg>
)
/** What an idle motion is called in tokens.ts, and its timing: duration, delay, times. */
interface Float {
  name: string
  time: string
}
const play = (f: Float | undefined, part = '') => f && `ov-${f.name}${part} ${f.time}`

/**
 * A string of its own, hanging from the knot. It's one line shown in three
 * lengths, each turning about the end of the one above: how much was worked
 * out once, by swinging a real one (weight, and air that slows it) under the
 * same movement, so it stays near upright, trails, and its end moves last.
 */
function Strand({ out, g, knot, long, float }: { out: SVGPathElement[]; g: string; knot: [number, number]; long: number; float?: Float }) {
  const part = (i: number): ReactNode => (
    <Idle at={[knot[0], knot[1] + (long * i) / 3]} motion={play(float, `-${i + 1}`)}>
      <Sheet>
        <g transform={g}>
          {/* The line runs from its loose end up, and on over the knot. */}
          <path ref={(e) => void (e && (out[i] = e))} pathLength={3} strokeDasharray={i === 0 ? '2 9' : '1.02 9'} strokeDashoffset={i - 2} fill="none" stroke={CORD} strokeWidth={1.15} strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </Sheet>
      {i < 2 && part(i + 1)}
    </Idle>
  )
  return part(0)
}

/** The box a balloon is moved in, with its picture painted inside. */
function Vessel({ box, host, g, at, s, onPoint, children }: { box: RefObject<HTMLDivElement | null>; host: RefObject<SVGGElement | null>; g: string; at: [number, number]; s: number; onPoint: (on: boolean, from?: number) => void; children?: ReactNode }) {
  return (
    <div ref={box} style={BOX}>
      <Sheet>
        <g ref={host} transform={g} />
        {children}
        <circle
          cx={at[0]}
          cy={at[1]}
          r={12 * s}
          fill="transparent"
          style={{ pointerEvents: 'auto' }}
          onPointerEnter={(e) => {
            const r = e.currentTarget.getBoundingClientRect()
            if (e.pointerType !== 'touch') onPoint(true, e.clientX < r.left + r.width / 2 ? 1 : -1)
          }}
          onPointerLeave={() => onPoint(false)}
        />
      </Sheet>
    </div>
  )
}

/** A balloon with a string of its own, loose or tied to something at `tie`. Tied, it swings on the string and stays upright by itself: it's the air that holds it up. */
function Flying({ tie, at, s, hue, ink = INK, label = '', wait, tied, float, nod, art, patch, body, tilt = 0 }: { tie: [number, number]; at: [number, number]; s: number; hue: string; ink?: string; label?: string; wait: number; tied?: boolean; float: Float; nod?: boolean; art?: string; patch?: string; body?: string; tilt?: number }) {
  const host = useRef<SVGGElement>(null)
  const bal = useRef<Balloon | null>(null)
  const cords = useRef<SVGPathElement[]>([])
  const knob = useRef<SVGCircleElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const g = `translate(${tie[0]} ${tie[1]}) scale(${s})`
  const knot: [number, number] = [at[0], at[1] + 15.3 * s]
  useLayoutEffect(() => {
    const b = new Balloon({ hue, ink, label, at: [(at[0] - tie[0]) / s, (at[1] - tie[1]) / s], green: hue, greenInk: INK, delay: wait * SLOW, still: still(), reduced: reduced(), slow: SLOW, picture: { cord: CORD, tied, art, patch, body, tilt, cords: cords.current, knob: knob.current, mover: { el: box.current!, k: s * PX, at: [tie[0] * PX, tie[1] * PX] } } })
    host.current!.appendChild(b.svg)
    bal.current = b
    return () => b.destroy()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Idle at={tied ? tie : knot} motion={play(float)}>
      <Idle at={knot} motion={nod ? `ov-nod ${float.time}` : play(float, '-lean')}>
        {/* It leans from the knot, so its middle moves over with it. */}
        <Vessel box={box} host={host} g={g} at={[at[0] + Math.sin((tilt * Math.PI) / 180) * 15.3 * s, at[1] + (1 - Math.cos((tilt * Math.PI) / 180)) * 15.3 * s]} s={s} onPoint={(on, from) => bal.current?.point(on, from)} />
      </Idle>
      {tied ? (
        <Sheet>
          <g transform={g}>
            <path ref={(e) => void (e && (cords.current[0] = e))} fill="none" stroke={CORD} strokeWidth={1.15} strokeLinecap="round" strokeLinejoin="round" />
            <circle ref={knob} r={1.9} fill={CORD} />
          </g>
        </Sheet>
      ) : (
        <Strand out={cords.current} g={g} knot={knot} long={Math.hypot(knot[0] - tie[0], knot[1] - tie[1]) * 1.09} float={float} />
      )}
    </Idle>
  )
}
/** When each balloon is let up, and when its string catches. */
const UP = [260, 560]
const CAUGHT = 400

/** What a skill does, once: a page, then a pin for each thing it finds on it. */
function First() {
  return (
    <>
      <Layer motion={`ov-card-in 320ms ${EASE_OUT} backwards`}>
        <rect x={48} y={56} width={104} height={60} rx={11} fill="var(--ov-fill)" />
        <rect x={61} y={69} width={38} height={8} rx={4} fill="color-mix(in srgb, var(--ov-text) 13%, transparent)" />
        <rect x={61} y={84} width={66} height={7} rx={3.5} fill="color-mix(in srgb, var(--ov-text) 13%, transparent)" />
        <rect x={61} y={98} width={48} height={7} rx={3.5} fill="color-mix(in srgb, var(--ov-text) 13%, transparent)" />
      </Layer>
      {/* Marked as its pin catches, the way an element is on the page. */}
      <Layer hidden motion={`ov-mark 1100ms linear ${UP[0] + CAUGHT}ms`}>
        <rect x={57.5} y={65.5} width={45} height={15} rx={5.5} fill="var(--ov-error)" fillOpacity={0.14} stroke="var(--ov-error)" strokeOpacity={0.7} strokeWidth={1.5} />
      </Layer>
      <Layer hidden motion={`ov-mark 1100ms linear ${UP[1] + CAUGHT}ms`}>
        <rect x={48} y={56} width={104} height={60} rx={11} fill="none" stroke="var(--ov-yellow)" strokeWidth={1.8} />
      </Layer>
      {/* Tied on as pins are: to the top right corner of what they're about. The smaller one is lighter, so it goes further and later. */}
      <Flying tie={[99, 70]} at={[111, 23]} s={1.47} hue="var(--ov-error)" ink="#fff" label="1" wait={UP[0]} tied float={{ name: 'breeze-a', time: `8s linear ${UP[0] + 1300}ms 5` }} />
      <Flying tie={[150, 58]} at={[160, 20]} s={1.18} hue="var(--ov-yellow)" label="2" wait={UP[1]} tied float={{ name: 'breeze-b', time: `8s linear ${UP[0] + 1480}ms 5` }} />
    </>
  )
}

/** Out of air, on the floor beside its own string. The last of it goes as the picture arrives; then it only breathes in its sleep. */
function Limp() {
  return (
    <>
      <Sheet>
        <Soft by={2}><ellipse cx={86} cy={104} rx={46} ry={3} opacity={0.26} /></Soft>
        <Soft by={1}><path d="M126 94C133 88 139 91 138 97C137 103 128 104 130 98C132 92 146 92 151 98C155 103 163 104 169 100" fill="none" strokeWidth={2} strokeLinecap="round" stroke="#000" opacity={0.16} transform="translate(1.5 3.5)" /></Soft>
      </Sheet>
      {/* About the foot of its knot, so the string it's tied with stays put. */}
      <Idle at={[121, 103]} motion="ov-snooze 4.8s linear 1900ms 7">
        <Layer tie={[121, 103]} motion={`ov-sigh 1300ms linear 260ms backwards`}>
          <Solid fill="var(--ov-magenta)" box={[36, 66, 92, 38]} shape={(c) => <path d={LIMP_BODY} fill={c} />}>
            <Soft by={0.4}><path d="M118 93C109 91.5 102 88 95 82.5C100 90 108 94 118 95ZM118 95.5C106 96 95 93 85 87C94 96 107 99 118 97ZM117 97.5C106 100 92 100 78 97C92 103 107 102 118 98.5Z" opacity={0.55} style={{ fill: DARK }} /></Soft>
            <Soft by={0.6}><path d="M71.5 75.5C69 80 70 86 76 91C73 85 73 81 75.5 77.5ZM56 72C54 78 56 85 61 89C58.5 83 58 77 59.5 71.7Z" opacity={0.5} style={{ fill: DARK }} /></Soft>
            <Shine d="M42 86C43.5 81.5 46.5 78.3 50.5 76.6" w={2.8} o={0.82} />
            <Shine d="M80 81.3C82.5 80.9 85 81.3 87.5 82.4" w={2} o={0.64} />
          </Solid>
        </Layer>
      </Idle>
      <Sheet>
        <path d="M119 92Q121 95 119 98.5M121 92Q123 95 121 98.5M121.5 95C128 87 139 89 138 95C137 101 128 102 130 96C132 90 146 90 151 96C155 101 163 102 169 98" fill="none" stroke={CORD} strokeWidth={1.9} strokeLinecap="round" />
      </Sheet>
    </>
  )
}

/** Popped, once and quickly: it's seen while typing. Then the scraps hang in the air and what's left on the string sways. */
function Popped() {
  const [off] = useState(() => still() || reduced())
  return (
    <>
      <Idle at={[100, 121]} motion="ov-breeze-a 8s linear 700ms 4">
        <Layer tie={[100, 121]} motion="ov-recoil 420ms linear">
          <Solid fill="var(--ov-cyan)" box={[79, 48, 42, 44]} shape={(c) => <path d={STUB} fill={c} />}>
            <Soft by={0.4}><path d={STUB_FOLDS} opacity={0.6} style={{ fill: DARK }} /></Soft>
            <Shine d="M84.5 72.5C86.5 75 89 77 91.5 78.5" w={2} o={0.77} />
          </Solid>
          <path d="M96.8 85.5Q100 87 103.2 85.5M96.6 87.6Q100 89 103.4 87.6M100 88C106 97 94 102 100 110C103 114 99 118 100 121" fill="none" stroke={CORD} strokeWidth={1.9} strokeLinecap="round" />
        </Layer>
      </Idle>
      {PIECES.map((p, i) => {
        const [x, y, w, h] = p.box
        return (
          <Idle key={i} at={[x + w / 2, y + h / 2]} motion={`ov-scrap-${i % 2 ? 'b' : 'a'} ${6.4 + i * 0.7}s linear ${620 + i * 90}ms 5`}>
            {/* Out from the middle. */}
            <svg viewBox="0 0 200 120" width={168} height={101} style={{ ...BOX, overflow: 'visible', '--bx': `${p.from[0] * PX}px`, '--by': `${p.from[1] * PX}px`, transformOrigin: `${(x + w / 2) * PX}px ${(y + h / 2) * PX}px`, animation: off ? undefined : `ov-burst 420ms ${EASE_OUT} backwards` } as CSSProperties}>
              <Solid fill="var(--ov-cyan)" box={p.box} shape={(c) => <path d={p.d} fill={c} />}>
                {p.under && <path d={p.under} style={{ fill: DARK }} />}
                {p.light && <Shine d={p.light} w={2.2} o={0.84} />}
              </Solid>
            </svg>
          </Idle>
        )
      })}
    </>
  )
}

const SCENES: Record<SceneId, (p: SceneProps) => ReactNode> = {
  first: First,
  running: Run,
  clear: Run,
  stopped: Run,
  // The run's balloon, with a leak that's been seen to.
  failed: () => <Flying tie={[88, 114]} at={[92, 46]} s={2.6} hue={PEARL} patch={PLASTER} body={SAG} tilt={15} wait={60} nod float={{ name: 'bob', time: '7.5s linear 1200ms 5' }} />,
  noagent: Agent,
  connect: Agent,
  noskills: Limp,
  nomatch: Popped,
  // The search before this one popped a balloon of the same colour. The globe went looking and came back tired.
  registry: () => <Flying tie={[86, 112]} at={[90, 47]} s={2.7} hue="var(--ov-cyan)" art={GLOBE} body={SAG} tilt={24} wait={0} nod float={{ name: 'bob', time: '7s linear 900ms 5' }} />,
}

export function Illustration({ scene, progress = 0, waiting, tied }: { scene: SceneId; progress?: number; waiting?: boolean; tied?: boolean }) {
  const Scene = SCENES[scene]
  const running = scene === 'running'
  // The run's balloon is the one that turns green, or stays as it was when it's stopped, so those share a picture. The next run starts a new one.
  const was = useRef(running)
  const runs = useRef(0)
  if (running && !was.current) runs.current++
  was.current = running
  // Untied again: your agent left, so it starts loose.
  const gone = useRef(0)
  const wasTied = useRef(tied)
  if (wasTied.current && !tied) gone.current++
  wasTied.current = tied
  const picture = <Scene key={`${running || scene === 'stopped' ? 'clear' : scene}${runs.current}.${gone.current}`} running={running} stopped={scene === 'stopped'} waiting={waiting} progress={progress} tied={tied} />
  return (
    <div aria-hidden style={{ position: 'relative', width: 168, height: 101, flexShrink: 0 }}>
      {picture}
    </div>
  )
}
