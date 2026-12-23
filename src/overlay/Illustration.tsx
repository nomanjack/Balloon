'use client'
// Pictures for the empty and start screens: one balloon in a different state on
// each. The balloons are the pins' own (balloon.ts), so they blow up, sway and
// lean from the pointer the same way; what's around them has the same light.
import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { Balloon, BODY, CAST, DARK, DEEP, FOLDS, GLOW, KNOT, LIP, PLEATS, WRAP, bright, soft, turnOf } from './balloon'
import { EASE_OUT, EIO, FRAME, SLOW, reduced } from './tokens'
import { Leave, input } from './ui'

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

/** Anything that isn't a whole balloon: the same light from the upper left, and the same two shadows. `box` is x, y, width, height of what it covers; `near` scales the shadows. */
function Solid({ fill, box: [x, y, w, h], shape, style, near = 1, children }: { fill: string; near?: number; box: [number, number, number, number]; shape: (paint: string) => ReactNode; style?: CSSProperties; children?: ReactNode }) {
  const id = useId()
  return (
    <g style={{ ...style, '--ov-lit': fill, '--ov-turn': turnOf(fill) } as CSSProperties}>
      <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={x + w * 0.2} y1={y} x2={x + w * 0.8} y2={y + h}>
        <stop stopOpacity={0.6} style={{ stopColor: GLOW }} />
        <stop offset={0.36} stopOpacity={0} style={{ stopColor: GLOW }} />
        <stop offset={0.36} stopOpacity={0} style={{ stopColor: DEEP }} />
        <stop offset={1} stopOpacity={0.8} style={{ stopColor: DEEP }} />
      </linearGradient>
      <Soft by={5 * near} opacity={0.36} transform={`translate(${4 * near} ${8 * near})`}>{shape(CAST)}</Soft>
      <Soft by={1.3 * near} opacity={0.26} transform={`translate(${near} ${2 * near})`}>{shape(CAST)}</Soft>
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

/** Popped: each piece, its torn edge curling over to show the inside, the box it covers, its light, and the way back to the middle it flew from. */
const PIECES: { d: string; inside: string; box: [number, number, number, number]; light: string; from: [number, number] }[] = [
  { d: 'M77.1 42.6C72.7 35.9 74.9 28.8 80.9 25.2C86.9 21.5 93.4 22.8 98.2 28.1C94.5 30.8 93.2 34.5 95.1 39.7C91.4 38.4 89.2 38.6 87.5 40.5C84 38.6 80 39.6 77.1 42.6Z', inside: 'M98.2 28.1C94.5 30.8 93.2 34.5 95.1 39.7C91.4 38.4 89.2 38.6 87.5 40.5C84 38.6 80 39.6 77.1 42.6C78.7 37.3 82.4 36.1 85.9 37.1C87.5 35.4 89.7 35.1 91.9 35.9C90.9 31.6 92.5 28.1 98.2 28.1Z', box: [75, 23, 23, 20], light: 'M78.2 32Q80.7 27 86.7 25.9', from: [15, 28] },
  { d: 'M111.6 33.1C113.1 25.3 119.5 20.3 126.1 23C132.2 25.6 135.2 30.9 135.5 35.7C131.8 33.4 127.7 34.2 124.8 34.1C122.4 33.9 117.7 31.4 111.6 33.1Z', inside: 'M135.5 35.7C131.8 33.4 127.7 34.2 124.8 34.1C122.4 33.9 117.7 31.4 111.6 33.1C116.6 28.9 121.2 30.6 124.5 31.2C127.7 31.7 131.9 30.7 135.5 35.7Z', box: [112, 22, 24, 13], light: 'M114.9 30.8Q117.4 25.5 121.6 24.9', from: [-22, 31] },
  { d: 'M71.6 68.2C65.1 71.3 58 69.3 56.5 63C55.1 57.1 57.4 52 60.8 49.3C61.1 53.3 63.9 55.8 65.3 58C66.5 59.9 67.1 64.7 71.6 68.2Z', inside: 'M60.8 49.3C61.1 53.3 63.9 55.8 65.3 58C66.5 59.9 67.1 64.7 71.6 68.2C65.9 66.8 64.6 62.5 63.4 59.8C62 57.2 59 54.6 60.8 49.3Z', box: [56, 50, 16, 20], light: 'M59.3 62.5Q58.9 57.5 61.2 54.6', from: [37, 1] },
  { d: 'M133.9 53.6C139.7 51.9 144.3 55.2 145.6 60.4C146.8 65.6 144.4 70 139.4 72.2C138.3 68.9 136 67.1 131.7 67.2C133.6 64.9 133.9 63.3 132.9 61.5C135.1 59.5 135.4 56.3 133.9 53.6Z', inside: 'M139.4 72.2C138.3 68.9 136 67.1 131.7 67.2C133.6 64.9 133.9 63.3 132.9 61.5C135.1 59.5 135.4 56.3 133.9 53.6C137.3 55.9 137.3 58.9 135.8 61.2C136.6 62.8 136.3 64.4 135.2 65.8C138.6 66.1 140.7 68.1 139.4 72.2Z', box: [132, 53, 14, 19], light: 'M135.6 56Q140 55.4 142.2 58.8', from: [-37, 0] },
]
/** What's left on the string, in a pin's own units: the neck, torn off above the folds. */
const STUB = 'M-5.6 9C-5.2 7.2 -4.2 6.2 -3.7 4.3C-2.2 5.7 -1.2 6.2 .2 4.9C1 6.5 2.3 6.7 4.1 5.2C4.1 7 4.8 8 5.7 8.9C4.5 10.3 3 11.3 1.5 11.9L3 14.1Q3.6 15.15 2.4 15.35Q0 15.8 -2.4 15.35Q-3.6 15.15 -3 14.1L-1.5 11.9C-3 11.3 -4.4 10.4 -5.6 9Z'
const TORN = 'M-5.6 9C-5.2 7.2 -4.2 6.2 -3.7 4.3C-2.2 5.7 -1.2 6.2 .2 4.9C1 6.5 2.3 6.7 4.1 5.2C4.1 7 4.8 8 5.7 8.9C4.4 8.5 3.7 7.9 3.3 7C2.2 7.8 1 7.6 .1 6.6C-1.1 7.6 -2.2 7.3 -3.1 6.5C-3.4 7.8 -4.4 8.6 -5.6 9Z'

/** Half out of air: the crown has slumped to the right, with a fold where it gives, and the sides run straight down into the neck. */
const SAG = 'M-3.4 -9.2C.2 -10 4.6 -9.1 7.6 -6.7C10.3 -4.4 10.6 -1.2 8.5 1C6.9 2.7 5.6 3.9 4.7 6.3C3.8 8.5 2.2 10 1.5 11.9L3 14.1Q3.6 15.15 2.4 15.35Q0 15.8 -2.4 15.35Q-3.6 15.15 -3 14.1L-1.5 11.9C-2.1 9.8 -4.4 8.4 -6.3 6C-8.5 3.3 -10 .9 -9.7 -2.4C-9.3 -6.4 -6.9 -8.4 -3.4 -9.2Z'
/** Printed on, so the lines go round with it and down into the folds. */
const GLOBE = `<clipPath id="ov-globe"><path d="${BODY}"/></clipPath><g clip-path="url(#ov-globe)" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width=".75"><path d="M0 -11C-7 -7.2 -7 6 -.9 12"/><path d="M0 -11C7 -7.2 7 6 .9 12"/><path d="M0 -11V12"/><path d="M-12 -2.2Q0 2.6 12 -2.2"/><path d="M-10.6 -7.4Q0 -4 10.6 -7.4"/><path d="M-11.4 3.2Q0 9 11.4 3.2"/></g>`
/** Something gave, and it can be mended. */
const PLASTER = `${soft('ov-plaster-b', 0.4)}<g transform="translate(.6 -1) rotate(-28)"><g opacity=".22" transform="translate(.35 .6)" filter="url(#ov-plaster-b)"><rect x="-6.2" y="-2" width="12.4" height="4" rx="2"/><rect x="-2" y="-6.2" width="4" height="12.4" rx="2"/></g>${[90, 0]
  .map((r) => `<g transform="rotate(${r})"><rect x="-6.2" y="-2" width="12.4" height="4" rx="2" fill="#F9CFA9"/><rect x="-6.2" y=".9" width="12.4" height="1.1" rx=".55" fill="#D98F5E" fill-opacity=".35"/><g fill="#C97F50" fill-opacity=".55">${[-4.7, -3.5, 3.5, 4.7].map((x) => `<circle cx="${x}" cy="-.6" r=".32"/><circle cx="${x}" cy=".7" r=".32"/>`).join('')}</g></g>`)
  .join('')}<rect x="-1.9" y="-1.9" width="3.8" height="3.8" rx=".8" fill="#FDE6D0"/></g>`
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
    const b = new Balloon({ hue: grey ? PEARL : 'var(--ov-green)', ink: INK, label: '', at: [1.1, -28], green: 'var(--ov-green)', greenInk: INK, delay: 60 * SLOW, full: running ? LIMP : stopped ? HALF : 1, still: still(), reduced: reduced(), slow: SLOW, picture: { cord: CORD, check: !grey, cords: cords.current, mover: { el: box.current!, k: s * PX, at: [97 * PX, 120 * PX] } } })
    host.current!.appendChild(b.el)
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
          {/* A run's own balloon goes up first, then the air shows. */}
          <div style={{ ...BOX, animation: seen && !off ? `ov-section-in 240ms ${EASE_OUT} 420ms backwards` : undefined }}>
          {PUFFS.map(([way, start, r], i) => (
            <Layer key={i} tie={[0, 0]} motion={`ov-puff-${way} ${BREATH}s linear ${(-BREATH * (1.22 - start)).toFixed(3)}s infinite ${breathing ? 'running' : 'paused'}`}>
              <circle r={r} fill={CORD} transform={off ? `translate(${84 - (i % 3) * 3} ${(i < 3 ? 111 : 97) - (i % 3) * 3})` : undefined} />
            </Layer>
          ))}
          </div>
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
        <Strand out={cords.current} g={g} s={s} knot={[100, 85]} long={38} float={float} />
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
    host.current!.appendChild(b.el)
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
          <Strand out={cords.current} g={g} s={s} knot={LOOSE} long={46} float={drift} />
        </Idle>
      </Idle>
      {/* Wound round the ring once it gets there, as it is round the neck. */}
      <Layer tie={[WEIGHT_X, 114]} motion={caught ? 'ov-tug 560ms linear 500ms' : undefined}>
        <g fill="none" strokeLinecap="round" transform={`translate(${WEIGHT_X} 0)`} style={{ opacity: tied ? 1 : 0, transition: caught && !off ? 'opacity 100ms linear 470ms' : undefined }}>
          <path d={HITCH} stroke={CORD} strokeWidth={1.9} />
          <path d={HITCH} stroke="#fff" strokeOpacity={0.3} strokeWidth={0.4} transform="translate(-.4 -.1)" />
        </g>
      </Layer>
    </div>
  )
}
/** Its knot, while it's loose. */
const LOOSE: [number, number] = [68, 68]
/** When the weight starts to fall, and when it lands. */
const DROP = 340
const THUD = 590
const WEIGHT_X = 129
const HITCH = 'M-1.7 66.4Q-.7 69.2 -1.5 72.1M.7 66.2Q1.7 69.2 .9 72.1'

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

/** Two strands twisted together: every turn throws a small shade across it, and the light runs down its left. The balloon draws all three lines as one (`lay` in balloon.ts). `part` is which third of the string this is, `turns` how many twists a third has. */
function Twine({ at, part, turns = 6 }: { at: (e: SVGPathElement | null) => void; part?: number; turns?: number }) {
  const thirds = part === undefined ? {} : { pathLength: 3, strokeDashoffset: part - 2 }
  const seen = part === undefined ? undefined : part === 0 ? '2 9' : '1.02 9'
  const n = part === 0 ? turns * 2 : turns
  // A whole number of twists to a third, so they carry on from one to the next.
  const twist = part === undefined ? '.24 .56' : Array.from({ length: n }, (_, i) => `${0.3 / turns} ${0.7 / turns + (i === n - 1 ? 9 : 0)}`).join(' ')
  return (
    <g fill="none">
      <path ref={at} {...thirds} strokeDasharray={seen} stroke={CORD} strokeWidth={1.15} strokeLinecap="round" strokeLinejoin="round" />
      <path {...thirds} strokeDasharray={twist} data-twist={part === undefined ? undefined : `${0.3 / turns} ${0.7 / turns}`} stroke="#000" strokeOpacity={0.11} strokeWidth={1.05} />
      <path {...thirds} strokeDasharray={seen} stroke="#fff" strokeOpacity={0.34} strokeWidth={0.3} transform="translate(-.24 -.1)" />
    </g>
  )
}
/** The same string where it doesn't move. `w` is how wide. */
const Cord = ({ d, w = 1.9 }: { d: string; w?: number }) => (
  <g fill="none">
    <path d={d} stroke={CORD} strokeWidth={w} strokeLinecap="round" />
    <path d={d} stroke="#000" strokeOpacity={0.11} strokeWidth={w * 0.9} strokeDasharray={`${w * 0.24} ${w * 0.55}`} />
    <path d={d} stroke="#fff" strokeOpacity={0.34} strokeWidth={w * 0.26} transform={`translate(${-w * 0.21} ${-w * 0.1})`} />
  </g>
)

/**
 * A string of its own, hanging from the knot. It's one line shown in three
 * lengths, each turning about the end of the one above: how much was worked
 * out once, by swinging a real one (weight, and air that slows it) under the
 * same movement, so it stays near upright, trails, and its end moves last.
 */
function Strand({ out, g, s, knot, long, float }: { out: SVGPathElement[]; g: string; s: number; knot: [number, number]; long: number; float?: Float }) {
  const turns = Math.max(3, Math.round(long / s / 3 / 0.8))
  const part = (i: number): ReactNode => (
    <Idle at={[knot[0], knot[1] + (long * i) / 3]} motion={play(float, `-${i + 1}`)}>
      <Sheet>
        <g transform={g}>
          {/* The line runs from its loose end up, and on over the knot. */}
          <Twine at={(e) => void (e && (out[i] = e))} part={i} turns={turns} />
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
    host.current!.appendChild(b.el)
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
            <Twine at={(e) => void (e && (cords.current[0] = e))} />
            <circle ref={knob} r={1.9} fill={CORD} />
          </g>
        </Sheet>
      ) : (
        <Strand out={cords.current} g={g} s={s} knot={knot} long={Math.hypot(knot[0] - tie[0], knot[1] - tie[1]) * 1.09} float={float} />
      )}
    </Idle>
  )
}
/** When each balloon is let up, and when its string catches. */
const UP = [120, 260]
const CAUGHT = 400

/** A piece of your page: a sheet lying under the balloons, so their shadows land on it. */
function Card() {
  const box = { x: 48, y: 56, width: 104, height: 60, rx: 11 }
  return (
    <>
      <Soft by={4} opacity={0.1} transform="translate(2 5)"><rect {...box} /></Soft>
      <Soft by={0.9} opacity={0.12} transform="translate(.4 1)"><rect {...box} /></Soft>
      <rect {...box} fill="color-mix(in srgb, var(--ov-text) 7%, var(--ov-panel))" />
      <rect x={48.4} y={56.4} width={103.2} height={59.2} rx={10.6} fill="none" stroke="#fff" strokeOpacity={0.06} strokeWidth={0.8} />
    </>
  )
}

/** What a skill does, once: a page, then a pin for each thing it finds on it. */
function First() {
  return (
    <>
      <Layer motion={`ov-card-in 320ms ${EASE_OUT} backwards`}>
        <Card />
        <rect x={61} y={69} width={38} height={8} rx={4} fill="color-mix(in srgb, var(--ov-text) 13%, transparent)" />
        <rect x={61} y={84} width={66} height={7} rx={3.5} fill="color-mix(in srgb, var(--ov-text) 13%, transparent)" />
        <rect x={61} y={98} width={48} height={7} rx={3.5} fill="color-mix(in srgb, var(--ov-text) 13%, transparent)" />
      </Layer>
      {/* Marked as its pin catches, the way an element is on the page. */}
      <Layer hidden motion={`ov-mark 760ms linear ${UP[0] + CAUGHT}ms`}>
        <rect x={57.5} y={65.5} width={45} height={15} rx={5.5} fill="var(--ov-error)" fillOpacity={0.14} stroke="var(--ov-error)" strokeOpacity={0.7} strokeWidth={1.5} />
      </Layer>
      <Layer hidden motion={`ov-mark 760ms linear ${UP[1] + CAUGHT}ms`}>
        <rect x={48} y={56} width={104} height={60} rx={11} fill="none" stroke="var(--ov-yellow)" strokeWidth={1.8} />
      </Layer>
      {/* Tied on as pins are: to the top right corner of what they're about. The smaller one is lighter, so it goes further and later. */}
      <Flying tie={[99, 70]} at={[111, 23]} s={1.47} hue="var(--ov-error)" ink="#fff" label="1" wait={UP[0]} tied float={{ name: 'breeze-a', time: `8s linear ${UP[0] + 1300}ms 5` }} />
      <Flying tie={[150, 58]} at={[160, 20]} s={1.18} hue="var(--ov-yellow)" label="2" wait={UP[1]} tied float={{ name: 'breeze-b', time: `8s linear ${UP[0] + 1480}ms 5` }} />
    </>
  )
}

/** A dark crease and, beside it, the side that faces the light. Softened: rubber has no hard edges. */
function Crease({ d, dark, by }: { d: string; dark: number; by: number }) {
  return (
    <Soft by={by}>
      <path d={d} transform="translate(.5 1.1)" fillOpacity={dark * 0.7} style={{ fill: GLOW }} />
      <path d={d} fillOpacity={dark} style={{ fill: DARK }} />
    </Soft>
  )
}

/** Never blown up: lying on its side, creased where the air was let out, gathered into a rolled lip. The last of it goes as the picture arrives; then it only breathes in its sleep. */
function Limp() {
  const id = useId()
  const hue = 'var(--ov-magenta)'
  const body = 'M46 62C38 76 44 94 62 98C82 102 98 92 110 84C121 77 130 75 141 77L143 64C129 60 118 61 106 59C92 57 84 48 70 47C59 46 51 53 46 62Z'
  const lip = { cx: 143, cy: 70.6, rx: 5, ry: 11.4, transform: 'rotate(9 143 70.6)' }
  return (
    <>
      <Sheet>
        {/* In its own colour, like every other shadow here, and only as wide as what touches the floor. */}
        <g style={{ '--ov-lit': hue } as CSSProperties}>
          <Soft by={1.8}><ellipse cx={74} cy={99} rx={26} ry={2.4} opacity={0.42} style={{ fill: CAST }} /></Soft>
        </g>
      </Sheet>
      {/* About where it touches the floor. */}
      <Idle at={[72, 99]} motion="ov-snooze 4.8s linear 1900ms 7">
        <Layer tie={[72, 99]} motion="ov-sigh 1300ms linear 260ms backwards">
          <Solid fill={hue} box={[40, 46, 106, 54]} shape={(c) => <path d={body} fill={c} />}>
            <clipPath id={`${id}c`}>
              <path d={body} />
            </clipPath>
            <linearGradient id={`${id}l`} gradientUnits="userSpaceOnUse" x1={137} y1={60} x2={149} y2={82}>
              <stop stopOpacity={0.6} style={{ stopColor: GLOW }} />
              <stop offset={0.42} stopOpacity={0} style={{ stopColor: GLOW }} />
              <stop offset={0.42} stopOpacity={0} style={{ stopColor: DARK }} />
              <stop offset={1} stopOpacity={0.8} style={{ stopColor: DARK }} />
            </linearGradient>
            <g clipPath={`url(#${id}c)`}>
              {/* Where it has sunk in. */}
              <Crease d="M100 63C88 66 78 77 60 78C78 83 91 76 100 63Z" dark={0.5} by={1.1} />
              <Crease d="M57 87C66 93 79 92.5 91 85C81 96.5 65 97 57 87Z" dark={0.45} by={0.9} />
              <Crease d="M80 53.5C87 55.5 92 60 101 61.8C92 64.5 84 60 80 53.5Z" dark={0.5} by={0.8} />
              {/* Gathered into the lip. */}
              <Crease d="M141 64.8C131 63.2 121 64.8 107 62.6C120 66.8 131 65.8 141 67Z" dark={0.8} by={0.35} />
              <Crease d="M141 68.2C129 67.2 117 71 99 70C116 74 129 70.4 141 70.4Z" dark={0.88} by={0.35} />
              <Crease d="M141 71.6C129 71.4 119 76.6 103 80.4C119 79.4 130 74.4 141 74Z" dark={0.84} by={0.35} />
              <Crease d="M141 74.6C133 74.4 125 76 116 79.6C126 78.2 133 76.6 141 76.6Z" dark={0.72} by={0.35} />
              {/* The lip's own shade on the neck, and the page's light coming back up under the belly. */}
              <Soft by={1.4}><ellipse {...lip} cx={140.4} fillOpacity={0.7} style={{ fill: DARK }} /></Soft>
              <Soft by={0.7}><path d="M50 92C62 102 84 98.5 104 85" fill="none" strokeOpacity={0.5} strokeWidth={1.6} style={{ stroke: GLOW }} /></Soft>
            </g>
            <Shine d="M53.5 70C56 62.5 62 57.8 70 57.6" w={3} o={0.86} />
            <Shine d="M52 77.5h.01" w={3} o={0.66} />
            {/* Rolled, and open at the end. */}
            <ellipse {...lip} fill={bright(hue)} />
            <ellipse {...lip} fill={`url(#${id}l)`} />
            <ellipse {...lip} cx={144.2} rx={2.5} ry={7.9} fillOpacity={0.95} style={{ fill: DARK }} />
            <path d="M146.2 64.5C147.2 68.5 146.8 73.5 145.2 77.4" fill="none" strokeOpacity={0.7} strokeWidth={0.7} strokeLinecap="round" style={{ stroke: GLOW }} />
            <clipPath id={`${id}r`}>
              <ellipse {...lip} />
            </clipPath>
            <g clipPath={`url(#${id}r)`}><Shine d="M140.9 62.8C139.7 65.2 139.2 68 139.1 71" w={1.4} o={0.8} /></g>
          </Solid>
        </Layer>
      </Idle>
    </>
  )
}

/** The neck of the popped one, still tied. */
function Stub() {
  const id = useId()
  return (
    <>
      {/* The string's shadow, as a pin's: it leaves the string at the loose end and has parted from it, and faded, by the knot. */}
      <linearGradient id={`${id}s`} gradientUnits="userSpaceOnUse" x1={100} y1={120} x2={101} y2={86.2}>
        <stop stopOpacity={0.2} />
        <stop offset={1} stopOpacity={0.05} />
      </linearGradient>
      <Soft by={0.5 * STUB_S}><path d={TAIL} transform="matrix(1 0 -.2485 .4719 29.82 63.37)" fill="none" stroke={`url(#${id}s)`} strokeWidth={1.6 * STUB_S} strokeLinecap="round" /></Soft>
      <g transform={`translate(100.5 58.5) scale(${STUB_S})`}>
        <Solid fill="var(--ov-cyan)" box={[-5.6, 4, 11.4, 11.6]} near={0.45} shape={(c) => <path d={STUB} fill={c} />}>
          <clipPath id={id}>
            <path d={STUB} />
          </clipPath>
          <g clipPath={`url(#${id})`}>
            <Soft by={0.16}>
              <path d={FOLDS} fillOpacity={0.6} transform="translate(.55 -.1)" style={{ fill: GLOW }} />
              <path d={FOLDS} fillOpacity={0.85} style={{ fill: DARK }} />
              <path d={PLEATS} fillOpacity={0.8} style={{ fill: DARK }} />
              <path d={LIP} fill="#fff" fillOpacity={0.5} />
            </Soft>
            <path d={KNOT} fillOpacity={0.35} style={{ fill: DARK }} />
            <path d={TORN} fillOpacity={0.85} style={{ fill: DARK }} />
          </g>
          <g fill="none" strokeLinecap="round">
            <path d={WRAP.join('')} stroke={CORD} strokeWidth={0.85} />
            <path d={WRAP.join('')} stroke="#fff" strokeOpacity={0.3} strokeWidth={0.16} transform="translate(-.1 -.2)" />
          </g>
        </Solid>
      </g>
      {/* Off the front of the knot, as on a pin. */}
      <Cord d={TAIL} w={1.15 * STUB_S} />
    </>
  )
}
/** How big it's drawn. The string goes with it, as thick for its knot as on a whole balloon. */
const STUB_S = 2.1
const TAIL = 'M101 86.2C100.4 89 100.6 91.2 102.2 94C105.5 100 95.5 104 99.6 110.5C101.8 114 99 117 100 120'

/** Popped, once and quickly: it's seen while typing. Then the scraps hang in the air and what's left on the string sways. */
function Popped() {
  const id = useId()
  const [off] = useState(() => still() || reduced())
  return (
    <>
      <Idle at={[100, 121]} motion="ov-breeze-a 8s linear 700ms 4">
        <Layer tie={[100, 121]} motion="ov-recoil 420ms linear">
          <Stub />
        </Layer>
      </Idle>
      {PIECES.map((p, i) => {
        const [x, y, w, h] = p.box
        return (
          <Idle key={i} at={[x + w / 2, y + h / 2]} motion={`ov-scrap-${i % 2 ? 'b' : 'a'} ${6.4 + i * 0.7}s linear ${620 + i * 90}ms 5`}>
            {/* Out from the middle. */}
            <svg viewBox="0 0 200 120" width={168} height={101} style={{ ...BOX, overflow: 'visible', '--bx': `${p.from[0] * PX}px`, '--by': `${p.from[1] * PX}px`, transformOrigin: `${(x + w / 2) * PX}px ${(y + h / 2) * PX}px`, animation: off ? undefined : `ov-burst 420ms ${EASE_OUT} backwards` } as CSSProperties}>
              <Solid fill="var(--ov-cyan)" box={p.box} shape={(c) => <path d={p.d} fill={c} />}>
                <path d={p.inside} fillOpacity={0.9} style={{ fill: DARK }} />
                <clipPath id={`${id}${i}`}>
                  <path d={p.d} />
                </clipPath>
                <g clipPath={`url(#${id}${i})`}><Shine d={p.light} w={2.2} o={0.84} /></g>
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
  failed: () => <Flying tie={[83, 120]} at={[87, 52]} s={2.6} hue={PEARL} patch={PLASTER} body={SAG} tilt={15} wait={60} nod float={{ name: 'bob', time: '7.5s linear 1200ms 5' }} />,
  noagent: Agent,
  connect: Agent,
  noskills: Limp,
  nomatch: Popped,
  // The search before this one popped a balloon of the same colour.
  registry: () => <Flying tie={[97, 120]} at={[100, 43]} s={2.75} hue="var(--ov-cyan)" art={GLOBE} wait={0} float={{ name: 'bob', time: '7s linear 900ms 5' }} />,
}

/** Reduce Motion: nothing inflates or drops, so the picture fades in as one. */
function Whole({ children }: { children: ReactNode }) {
  const [fade] = useState(() => reduced() && !still())
  return <div style={fade ? { ...BOX, animation: `ov-section-in ${150 * SLOW}ms ${EASE_OUT}` } : BOX}>{children}</div>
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
  const key = `${running || scene === 'stopped' ? 'clear' : scene}${runs.current}.${gone.current}`
  const picture = <Scene running={running} stopped={scene === 'stopped'} waiting={waiting} progress={progress} tied={tied} />
  return (
    <div aria-hidden style={{ position: 'relative', width: 168, height: 101, flexShrink: 0 }}>
      {/* The next one arrives in its own way; the last one fades under it, with the words. */}
      <Leave k={key}>
        <Whole key={key}>{picture}</Whole>
      </Leave>
    </div>
  )
}
