'use client'
// Pictures for the empty and start screens: one balloon in a different state on
// each. The balloons are the pins' own (balloon.ts), so they blow up, sway and
// lean from the pointer the same way; what's around them has the same light.
import { useEffect, useId, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { Balloon } from './balloon'
import { EASE_OUT, EIO, FRAME, SLOW, reduced } from './tokens'
import { input } from './ui'

export type SceneId = 'first' | 'running' | 'clear' | 'noagent' | 'connect' | 'noskills' | 'nomatch' | 'registry'

const INK = '#18181B'
const CORD = 'var(--ov-text2)'
const still = () => FRAME || input.key

/** A balloon `s` times a pin's size: its string ends at `tie`, its middle rests at `at` (both in the picture). */
function Toy({ tie, at, s, hue, ink = INK, label = '', i = 0, dot, check, art }: { tie: [number, number]; at: [number, number]; s: number; hue: string; ink?: string; label?: string; i?: number; dot?: boolean; check?: boolean; art?: string }) {
  const host = useRef<SVGGElement>(null)
  const bal = useRef<Balloon | null>(null)
  useLayoutEffect(() => {
    const b = new Balloon({ hue, ink, label, at: [(at[0] - tie[0]) / s, (at[1] - tie[1]) / s], green: hue, greenInk: INK, delay: (60 + i * 90) * SLOW, still: still(), reduced: reduced(), slow: SLOW, picture: { cord: CORD, tied: dot, dot, check, art } })
    host.current!.appendChild(b.svg)
    bal.current = b
    return () => b.destroy()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <g ref={host} transform={`translate(${tie[0]} ${tie[1]}) scale(${s})`} />
      <circle
        cx={at[0]}
        cy={at[1]}
        r={12 * s}
        fill="transparent"
        onPointerEnter={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          if (e.pointerType !== 'touch') bal.current?.point(true, e.clientX < r.left + r.width / 2 ? 1 : -1)
        }}
        onPointerLeave={() => bal.current?.point(false)}
      />
    </>
  )
}

/** Anything that isn't a whole balloon: the same light from the upper left, and the same two shadows. `box` is x, y, width, height of what it covers. */
function Solid({ fill, box: [x, y, w, h], shape, style, children }: { fill: string; box: [number, number, number, number]; shape: (paint: string) => ReactNode; style?: CSSProperties; children?: ReactNode }) {
  const id = useId()
  return (
    <g style={style}>
      <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={x + w * 0.2} y1={y} x2={x + w * 0.8} y2={y + h}>
        <stop offset={0.25} stopOpacity={0} />
        <stop offset={1} stopOpacity={0.28} />
      </linearGradient>
      <g opacity={0.16} transform="translate(4 8)" style={{ filter: 'blur(5px)' }}>{shape('#000')}</g>
      <g opacity={0.15} transform="translate(1 2)" style={{ filter: 'blur(1.3px)' }}>{shape('#000')}</g>
      {shape(fill)}
      {shape(`url(#${id})`)}
      {children}
    </g>
  )
}

const shine = { fill: 'none', stroke: '#fff', strokeLinecap: 'round' } as const

/** Popped: each piece, the box it covers, its light, and the way back to the middle it flew from. */
const PIECES: { d: string; box: [number, number, number, number]; light: string; from: [number, number] }[] = [
  { d: 'M78 31C86 20 101 25 99 36C93 39 89 45 82 46C74 44 73 37 78 31Z', box: [76, 24, 24, 23], light: 'M81 33.5C83 30.5 86 29 89.5 29', from: [14, 26] },
  { d: 'M117 22C128 19 137 28 131 38C124 37 118 41 112 37C109 31 111 24 117 22Z', box: [110, 20, 24, 20], light: 'M114.5 30C114.5 27.5 116 26 118.5 25.5', from: [-20, 28] },
  { d: 'M61 57C69 53 79 58 76 67C69 68 64 74 58 70C54 65 55 59 61 57Z', box: [56, 54, 21, 17], light: 'M59.5 63.500C59.5 61.5 61 60.3 63 60', from: [34, 2] },
  { d: 'M134 55C143 54 149 63 143 70C137 68 131 70 127 65C126 59 129 55 134 55Z', box: [126, 54, 20, 17], light: 'M130.5 62C130.5 60 132 58.8 134 58.7', from: [-35, 2] },
]
const GLOBE = '<g fill="none" stroke="#fff" stroke-opacity=".55" stroke-width=".9" stroke-linecap="round"><path d="M0 -11C-6.4 -6 -6.4 6 -.6 11.9"/><path d="M0 -11C6.4 -6 6.4 6 .6 11.9"/><path d="M-11 -.4H11"/><path d="M-9.3 -6H9.3"/><path d="M-9.2 5.4H9.2"/></g>'

/** Out from the middle once, as the picture arrives. */
const burst = ([x, y]: [number, number]) =>
  ({ '--bx': `${x}px`, '--by': `${y}px`, transformBox: 'fill-box', transformOrigin: '50% 50%', animation: still() || reduced() ? undefined : `ov-burst ${460 * SLOW}ms ${EASE_OUT} ${60 * SLOW}ms backwards` }) as CSSProperties

/**
 * A run, and how it ended when there was nothing to find: one balloon, blown
 * up as the run goes, that turns green. The others join it then.
 */
function Run({ running, progress }: SceneProps) {
  const host = useRef<SVGGElement>(null)
  const bal = useRef<Balloon | null>(null)
  const ran = useRef(running)
  const s = 2.75
  useLayoutEffect(() => {
    const b = new Balloon({ hue: running ? '#8E8E96' : 'var(--ov-green)', ink: INK, label: '', at: [1.1, -28], green: 'var(--ov-green)', greenInk: INK, delay: running ? 0 : 60 * SLOW, full: running ? LIMP : 1, still: still() || running, reduced: reduced(), slow: SLOW, picture: { cord: CORD, check: !running } })
    host.current!.appendChild(b.svg)
    bal.current = b
    return () => b.destroy()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    const b = bal.current!
    if (running) {
      b.work(true)
      return () => b.work(false)
    }
    if (!ran.current) return
    ran.current = false
    b.grow(1)
    b.fix(false)
  }, [running])
  useEffect(() => {
    if (running) bal.current!.grow(LIMP + (1 - LIMP) * progress)
  }, [running, progress])
  return (
    <>
      {!running && <Toy tie={[44, 66]} at={[47, 27]} s={1.1} hue="var(--ov-yellow)" i={ran.current ? 3 : 1} />}
      {!running && <Toy tie={[153, 62]} at={[157, 22]} s={1.15} hue="var(--ov-orange)" i={ran.current ? 4 : 2} />}
      <g ref={host} transform={`translate(97 120) scale(${s})`} />
      <circle cx={100} cy={43} r={12 * s} fill="transparent" onPointerEnter={() => bal.current?.point(true)} onPointerLeave={() => bal.current?.point(false)} />
    </>
  )
}
/** How full a balloon is before anyone has blown into it. */
const LIMP = 0.4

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
          <stop stopOpacity={0.1} />
          <stop offset={0.26} stopOpacity={0} />
          <stop offset={0.6} stopOpacity={0.14} />
          <stop offset={1} stopOpacity={0.46} />
        </linearGradient>
        <linearGradient id={`${id}b`} gradientUnits="userSpaceOnUse" x1={0} y1={100} x2={0} y2={114}>
          <stop stopOpacity={0} />
          <stop offset={1} stopOpacity={0.2} />
        </linearGradient>
        <linearGradient id={`${id}c`} gradientUnits="userSpaceOnUse" x1={-8} y1={69} x2={8} y2={86}>
          <stop offset={0.2} stopOpacity={0} />
          <stop offset={1} stopOpacity={0.44} />
        </linearGradient>
        <linearGradient id={`${id}e`} gradientUnits="userSpaceOnUse" x1={0} y1={84} x2={0} y2={96}>
          <stop stopColor="#fff" stopOpacity={0.36} />
          <stop offset={1} stopColor="#fff" stopOpacity={0} />
        </linearGradient>
        <clipPath id={`${id}d`}>
          <path d={body} />
        </clipPath>
      </defs>
      {/* It stands on something: a dark line of contact, then the soft shadow falling away from the light. */}
      <ellipse cx={5} cy={114.5} rx={27} ry={4} opacity={0.2} style={{ filter: 'blur(3px)' }} />
      <ellipse cx={1} cy={114} rx={21} ry={1.6} opacity={0.34} style={{ filter: 'blur(.8px)' }} />
      <g fill={IRON} stroke={IRON}>{ring}</g>
      <g stroke={`url(#${id}c)`}>{ring}</g>
      <path d="M-7.6 73.6A8.4 8.4 0 0 1 -2.4 69" {...shine} strokeWidth={1.5} strokeOpacity={0.7} />
      <path d={body} fill={IRON} />
      <g clipPath={`url(#${id}d)`}>
        {/* Where the ring meets it, and its own shadow on the shoulder. */}
        <ellipse cx={1.5} cy={84.5} rx={9} ry={2.6} opacity={0.34} style={{ filter: 'blur(.9px)' }} />
        <path d={body} fill={`url(#${id}a)`} />
        <path d={body} fill={`url(#${id}b)`} />
        <path d={body} fill="none" stroke={`url(#${id}e)`} strokeWidth={1.6} transform="translate(.5 .7)" />
      </g>
      <path d="M-14.2 91.500L-16.6 101.8" {...shine} strokeWidth={2.6} strokeOpacity={0.66} />
      <path d="M-17.7 106.600h.01" {...shine} strokeWidth={2.6} strokeOpacity={0.5} />
    </g>
  )
}
/** Between the string and the panel, so light and shade both show on it. */
const IRON = 'color-mix(in srgb, var(--ov-text2) 68%, #7A7A86)'

/**
 * Your agent: loose beside the weight until one connects, then the string
 * swings over and ties on. The pair sits in the middle of the picture before
 * and after.
 */
function Agent({ tied }: SceneProps) {
  const host = useRef<SVGGElement>(null)
  const bal = useRef<Balloon | null>(null)
  const was = useRef(tied)
  const s = 1.9
  // All from 69,110, where the loose end hangs.
  const u = (x: number, y: number): [number, number] => [(x - 69) / s, (y - 110) / s]
  const ring = u(WEIGHT_X, 67.5)
  const held = u(WEIGHT_X + 8, 9)
  useLayoutEffect(() => {
    const b = new Balloon({ hue: 'var(--ov-indigo)', ink: INK, label: '', at: u(68, 39), green: 'var(--ov-green)', greenInk: INK, delay: 60 * SLOW, still: still() || tied, reduced: reduced(), slow: SLOW, picture: { cord: CORD } })
    host.current!.appendChild(b.svg)
    bal.current = b
    if (tied) b.tieTo(ring, held, true)
    return () => b.destroy()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    if (tied && !was.current) bal.current!.tieTo(ring, held)
    was.current = tied
  }, [tied]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <g style={{ transform: tied ? `translateX(${100 - WEIGHT_X - 2}px)` : 'none', transition: still() || reduced() ? undefined : `transform ${620 * SLOW}ms ${EIO}` }}>
      <g transform={`translate(${WEIGHT_X} 0)`}>
        <Weight />
      </g>
      <g ref={host} transform={`translate(69 110) scale(${s})`} />
      <circle cx={tied ? WEIGHT_X + 8 : 68} cy={tied ? 9 : 39} r={12 * s} fill="transparent" onPointerEnter={() => bal.current?.point(true, 1)} onPointerLeave={() => bal.current?.point(false)} />
    </g>
  )
}
const WEIGHT_X = 129

interface SceneProps {
  running?: boolean
  /** Of the run, 0 to 1. */
  progress: number
  tied?: boolean
}
const SCENES: Record<SceneId, (p: SceneProps) => ReactNode> = {
  first: () => (
    <>
      <rect x={48} y={56} width={104} height={60} rx={11} fill="var(--ov-fill)" />
      <rect x={61} y={69} width={38} height={8} rx={4} fill="color-mix(in srgb, var(--ov-text) 13%, transparent)" />
      <rect x={61} y={84} width={66} height={7} rx={3.5} fill="color-mix(in srgb, var(--ov-text) 13%, transparent)" />
      <rect x={61} y={98} width={48} height={7} rx={3.5} fill="color-mix(in srgb, var(--ov-text) 13%, transparent)" />
      {/* Tied on as pins are: to the top right corner of what they're about. */}
      <Toy tie={[99, 70]} at={[111, 23]} s={1.47} hue="var(--ov-error)" ink="#fff" label="1" dot />
      <Toy tie={[150, 58]} at={[160, 20]} s={1.18} hue="var(--ov-yellow)" label="2" dot i={1} />
    </>
  ),
  running: Run,
  clear: Run,
  noagent: Agent,
  connect: Agent,
  noskills: () => (
    <Solid
      fill="var(--ov-magenta)"
      box={[40, 46, 106, 54]}
      shape={(c) => (
        <>
          <path d="M46 62C38 76 44 94 62 98C82 102 98 92 110 84C121 77 130 75 141 77L143 64C129 60 118 61 106 59C92 57 84 48 70 47C59 46 51 53 46 62Z" fill={c} />
          <path d="M144.5 60L140.5 82" fill="none" stroke={c} strokeWidth={8.5} strokeLinecap="round" />
        </>
      )}
    >
      <g fill="none" stroke="#000" strokeWidth={2} strokeOpacity={0.2} strokeLinecap="round">
        <path d="M101 72C112 68 122 68 132 70" />
        <path d="M66 84C76 87 86 84 94 79" />
      </g>
      <path d="M54 69C57 61 64 57 72 58" {...shine} strokeWidth={3.6} strokeOpacity={0.72} />
    </Solid>
  ),
  nomatch: () => (
    <>
      <path d="M101 87C107 96 94 101 100 109C103 113 99 117 100 119" fill="none" stroke="var(--ov-text2)" strokeWidth={1.8} strokeLinecap="round" />
      <Solid fill="var(--ov-cyan)" box={[94, 68, 15, 19]} shape={(c) => <path d="M95 71C99 66 107 67 108 73L104 79L107 84Q108 87 105 87H98Q95 87 96 84L99 79Z" fill={c} />} />
      {PIECES.map((p, i) => (
        <Solid key={i} fill="var(--ov-cyan)" box={p.box} shape={(c) => <path d={p.d} fill={c} />} style={burst(p.from)}>
          <path d={p.light} {...shine} strokeWidth={2} strokeOpacity={0.62} />
        </Solid>
      ))}
    </>
  ),
  registry: () => <Toy tie={[97, 120]} at={[100, 43]} s={2.75} hue="var(--ov-green)" art={GLOBE} />,
}

export function Illustration({ scene, progress = 0, tied }: { scene: SceneId; progress?: number; tied?: boolean }) {
  const Scene = SCENES[scene]
  const running = scene === 'running'
  // The run's balloon is the one that turns green, so those two share a picture. The next run starts a new one.
  const was = useRef(running)
  const runs = useRef(0)
  if (running && !was.current) runs.current++
  was.current = running
  // Untied again: your agent left, so it starts loose.
  const gone = useRef(0)
  const wasTied = useRef(tied)
  if (wasTied.current && !tied) gone.current++
  wasTied.current = tied
  return (
    <svg aria-hidden width={168} height={101} viewBox="0 0 200 120" style={{ display: 'block', flexShrink: 0, overflow: 'visible' }}>
      <Scene key={`${running ? 'clear' : scene}${runs.current}.${gone.current}`} running={running} progress={progress} tied={tied} />
    </svg>
  )
}
