'use client'
// Pictures for the empty and start screens: one balloon in a different state on
// each. The balloons are the pins' own (balloon.ts), so they blow up, sway and
// lean from the pointer the same way; what's around them has the same light.
import { useEffect, useId, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { Balloon, BODY, FOLDS, KNOT, LIP, PLEATS, WRAP } from './balloon'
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

/** Anything that isn't a whole balloon: the same light from the upper left, and the same two shadows. `box` is x, y, width, height of what it covers; `soft` scales the shadows. */
function Solid({ fill, box: [x, y, w, h], shape, style, soft = 1, children }: { fill: string; soft?: number; box: [number, number, number, number]; shape: (paint: string) => ReactNode; style?: CSSProperties; children?: ReactNode }) {
  const id = useId()
  return (
    <g style={style}>
      <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={x + w * 0.2} y1={y} x2={x + w * 0.8} y2={y + h}>
        <stop offset={0.25} stopOpacity={0} />
        <stop offset={1} stopOpacity={0.28} />
      </linearGradient>
      <g opacity={0.16} transform={`translate(${4 * soft} ${8 * soft})`} style={{ filter: `blur(${5 * soft}px)` }}>{shape('#000')}</g>
      <g opacity={0.15} transform={`translate(${soft} ${2 * soft})`} style={{ filter: `blur(${1.3 * soft}px)` }}>{shape('#000')}</g>
      {shape(fill)}
      {shape(`url(#${id})`)}
      {children}
    </g>
  )
}

const shine = { fill: 'none', stroke: '#fff', strokeLinecap: 'round' } as const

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
/** Printed on, so the lines go round with it and down into the folds. */
const GLOBE = `<clipPath id="ov-globe"><path d="${BODY}"/></clipPath><g clip-path="url(#ov-globe)" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width=".75"><path d="M0 -11C-7 -7.2 -7 6 -.9 12"/><path d="M0 -11C7 -7.2 7 6 .9 12"/><path d="M0 -11V12"/><path d="M-12 -2.2Q0 2.6 12 -2.2"/><path d="M-10.6 -7.4Q0 -4 10.6 -7.4"/><path d="M-11.4 3.2Q0 9 11.4 3.2"/></g>`

/** A dark crease and, beside it, the side that faces the light. Softened: rubber has no hard edges. */
function Crease({ d, dark, soft, by = [0.5, 1.1] }: { d: string; dark: number; soft: number; by?: [number, number] }) {
  return (
    <g style={{ filter: `blur(${soft}px)` }}>
      <path d={d} fill="#fff" fillOpacity={dark * 0.95} transform={`translate(${by[0]} ${by[1]})`} />
      <path d={d} fillOpacity={dark} />
    </g>
  )
}

/** Never blown up: lying on its side, creased where the air was let out, gathered into a rolled lip. */
function Flat() {
  const id = useId()
  const hue = 'var(--ov-magenta)'
  const body = 'M46 62C38 76 44 94 62 98C82 102 98 92 110 84C121 77 130 75 141 77L143 64C129 60 118 61 106 59C92 57 84 48 70 47C59 46 51 53 46 62Z'
  const lip = { cx: 143, cy: 70.6, rx: 5, ry: 11.4, transform: 'rotate(9 143 70.6)' }
  return (
    <Solid fill={hue} box={[40, 46, 106, 54]} shape={(c) => <path d={body} fill={c} />}>
      <clipPath id={`${id}c`}>
        <path d={body} />
      </clipPath>
      <linearGradient id={`${id}l`} gradientUnits="userSpaceOnUse" x1={137} y1={60} x2={149} y2={82}>
        <stop stopColor="#fff" stopOpacity={0.26} />
        <stop offset={0.4} stopColor="#fff" stopOpacity={0} />
        <stop offset={0.5} stopOpacity={0.06} />
        <stop offset={1} stopOpacity={0.4} />
      </linearGradient>
      <g clipPath={`url(#${id}c)`}>
        {/* Where it has sunk in. */}
        <Crease d="M100 63C88 66 78 77 60 78C78 83 91 76 100 63Z" dark={0.2} soft={1.1} />
        <Crease d="M57 87C66 93 79 92.5 91 85C81 96.5 65 97 57 87Z" dark={0.18} soft={0.9} />
        <Crease d="M80 53.5C87 55.5 92 60 101 61.8C92 64.5 84 60 80 53.5Z" dark={0.2} soft={0.8} />
        {/* Gathered into the lip. */}
        <Crease d="M141 64.8C131 63.2 121 64.8 107 62.6C120 66.8 131 65.8 141 67Z" dark={0.34} soft={0.35} />
        <Crease d="M141 68.2C129 67.2 117 71 99 70C116 74 129 70.4 141 70.4Z" dark={0.38} soft={0.35} />
        <Crease d="M141 71.6C129 71.4 119 76.6 103 80.4C119 79.4 130 74.4 141 74Z" dark={0.36} soft={0.35} />
        <Crease d="M141 74.6C133 74.4 125 76 116 79.6C126 78.2 133 76.6 141 76.6Z" dark={0.3} soft={0.35} />
        {/* The lip's own shade on the neck, and the page's light coming back up under the belly. */}
        <ellipse {...lip} cx={140.4} fillOpacity={0.3} style={{ filter: 'blur(1.4px)' }} />
        <path d="M50 92C62 102 84 98.5 104 85" fill="none" stroke="#fff" strokeOpacity={0.2} strokeWidth={1.6} style={{ filter: 'blur(.7px)' }} />
      </g>
      <path d="M51.5 70C54 61.5 61.5 55.5 70.5 56.2C71.8 56.4 71.8 59 70.4 59C63 58.8 57.5 63 55 71C54.2 73 50.9 72.4 51.5 70Z" fill="#fff" fillOpacity={0.74} />
      <path d="M52 77.5h.01" {...shine} strokeWidth={3.4} strokeOpacity={0.58} />
      {/* Rolled, and open at the end. */}
      <ellipse {...lip} fill={hue} />
      <ellipse {...lip} fill={`url(#${id}l)`} />
      <ellipse {...lip} cx={144.2} rx={2.5} ry={7.9} fillOpacity={0.5} />
      <path d="M146.2 64.5C147.2 68.5 146.8 73.5 145.2 77.4" fill="none" stroke="#fff" strokeOpacity={0.3} strokeWidth={0.7} strokeLinecap="round" />
      <path d="M140.9 62.8C139.7 65.2 139.2 68 139.1 71" {...shine} strokeWidth={1.3} strokeOpacity={0.66} />
    </Solid>
  )
}

/** The neck of the popped one, still tied. */
function Stub() {
  const id = useId()
  return (
    <>
      <g transform="translate(100.5 58.5) scale(2.1)">
        <Solid fill="var(--ov-cyan)" box={[-5.6, 4, 11.4, 11.6]} soft={0.45} shape={(c) => <path d={STUB} fill={c} />}>
          <clipPath id={id}>
            <path d={STUB} />
          </clipPath>
          <g clipPath={`url(#${id})`}>
            <g style={{ filter: 'blur(.16px)' }}>
              <path d={FOLDS} fill="#fff" fillOpacity={0.34} transform="translate(.55 -.1)" />
              <path d={FOLDS} fillOpacity={0.36} />
              <path d={PLEATS} fillOpacity={0.34} />
              <path d={LIP} fill="#fff" fillOpacity={0.5} />
            </g>
            <path d={KNOT} fillOpacity={0.14} />
            <path d={TORN} fillOpacity={0.34} />
          </g>
          <g fill="none" strokeLinecap="round">
            <path d={WRAP.join('')} stroke={CORD} strokeWidth={0.85} />
            <path d={WRAP.join('')} stroke="#fff" strokeOpacity={0.3} strokeWidth={0.16} transform="translate(-.1 -.2)" />
          </g>
        </Solid>
      </g>
      {/* Off the front of the knot, as on a pin. */}
      <g fill="none">
        <path d={TAIL} stroke={CORD} strokeWidth={1.9} strokeLinecap="round" />
        <path d={TAIL} stroke="#000" strokeOpacity={0.11} strokeWidth={1.7} strokeDasharray=".45 1.05" />
        <path d={TAIL} stroke="#fff" strokeOpacity={0.34} strokeWidth={0.5} transform="translate(-.4 -.2)" />
      </g>
    </>
  )
}
const TAIL = 'M101 86.2C100.4 89 100.6 91.2 102.2 94C105.5 100 95.5 104 99.6 110.5C101.8 114 99 117 100 120'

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
      <path d="M-14.2 91.5L-16.6 101.8" {...shine} strokeWidth={2.6} strokeOpacity={0.66} />
      <path d="M-17.7 106.6h.01" {...shine} strokeWidth={2.6} strokeOpacity={0.5} />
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
    <g style={{ transform: tied ? `translateX(${100 - WEIGHT_X - 2}px)` : 'none', transition: still() || reduced() ? undefined : `transform 620ms ${EIO}` }}>
      <g transform={`translate(${WEIGHT_X} 0)`}>
        <Weight />
      </g>
      <g ref={host} transform={`translate(69 110) scale(${s})`} />
      {/* Wound round the ring once it gets there, as it is round the neck. */}
      <g fill="none" strokeLinecap="round" transform={`translate(${WEIGHT_X} 0)`} style={{ opacity: tied ? 1 : 0, transition: tied && !still() && !reduced() ? 'opacity 100ms linear 470ms' : undefined }}>
        <path d={HITCH} stroke={CORD} strokeWidth={1.9} />
        <path d={HITCH} stroke="#fff" strokeOpacity={0.3} strokeWidth={0.4} transform="translate(-.4 -.1)" />
      </g>
      <circle cx={tied ? WEIGHT_X + 8 : 68} cy={tied ? 9 : 39} r={12 * s} fill="transparent" onPointerEnter={() => bal.current?.point(true, 1)} onPointerLeave={() => bal.current?.point(false)} />
    </g>
  )
}
const WEIGHT_X = 129
const HITCH = 'M-1.7 66.4Q-.7 69.2 -1.5 72.1M.7 66.2Q1.7 69.2 .9 72.1'

/** A piece of your page: a sheet lying under the balloons, so their shadows land on it. */
function Card() {
  const box = { x: 48, y: 56, width: 104, height: 60, rx: 11 }
  return (
    <>
      <rect {...box} opacity={0.1} transform="translate(2 5)" style={{ filter: 'blur(4px)' }} />
      <rect {...box} opacity={0.12} transform="translate(.4 1)" style={{ filter: 'blur(.9px)' }} />
      <rect {...box} fill="color-mix(in srgb, var(--ov-text) 7%, var(--ov-panel))" />
      <rect x={48.4} y={56.4} width={103.2} height={59.2} rx={10.6} fill="none" stroke="#fff" strokeOpacity={0.06} strokeWidth={0.8} />
    </>
  )
}

interface SceneProps {
  running?: boolean
  /** Of the run, 0 to 1. */
  progress: number
  tied?: boolean
}
const SCENES: Record<SceneId, (p: SceneProps) => ReactNode> = {
  first: () => (
    <>
      <Card />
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
  noskills: () => <Flat />,
  nomatch: () => (
    <>
      <Stub />
      {PIECES.map((p, i) => (
        <Solid key={i} fill="var(--ov-cyan)" box={p.box} shape={(c) => <path d={p.d} fill={c} />} style={burst(p.from)}>
          <path d={p.inside} fillOpacity={0.36} />
          <path d={p.light} {...shine} strokeWidth={2} strokeOpacity={0.66} />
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
