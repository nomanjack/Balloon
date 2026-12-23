// The pin: a balloon tied by a string to the corner of the element it's about.
// Plain DOM and no React, so the string, the sway and the flight never cost a
// render. 0,0 is the tie; the body rests at a place the caller gives. One loop
// moves every balloon that's still moving, and stops when they've all settled.

/** 22 wide, its knot 15.3 under its centre. */
export const BODY = 'M0 -11C6.4 -11 11 -6.4 11 -.5C11 5.2 6.2 10.2 1.5 11.9L3 14.1Q3.6 15.15 2.4 15.35Q0 15.8 -2.4 15.35Q-3.6 15.15 -3 14.1L-1.5 11.9C-6.2 10.2 -11 5.2 -11 -.5C-11 -6.4 -6.4 -11 0 -11Z'
/** Where the knot starts to darken and where it's darkest: nothing at the neck, so it runs out of the balloon without a line. */
export const NECK = [11.9, 15.3]
// Lit like a product shot: a big soft key light from the upper left, and a rim
// light behind on the right. Nothing is shaded with black. Every shade is the
// balloon's own colour, deeper, so it stays clean where it turns away.
/** Older browsers, without relative colours or with the first draft of them, get a plain mix: without it they'd shade in black. */
const RICH = typeof CSS === 'undefined' || CSS.supports('color', 'oklch(from red calc(l + (1 - l) * .5) calc(c * 1.1) calc(h + 10))')
/** Its colour is `--ov-lit`; `--ov-turn` moves the hue of its shades, in degrees. */
const tone = (l: string, c: number, turn: boolean, plain: string) => (RICH ? `oklch(from var(--ov-lit) ${l} calc(c * ${c}) ${turn ? 'calc(h + var(--ov-turn))' : 'h'})` : `color-mix(in srgb, var(--ov-lit) ${plain})`)
/** Turned away from the light. */
export const DEEP = tone('calc(l * .8)', 1.12, true, '80%, #000')
/** In a fold. */
export const DARK = tone('calc(l * .6)', 1, true, '58%, #000')
/** Facing it. */
export const GLOW = tone('calc(l + (1 - l) * .55)', 0.8, false, '52%, #fff')
const thin = (c: string, a: number) => `color-mix(in srgb, ${c} ${a}%, transparent)`
/** On something this small a full turn would make yellow look orange, and those two have to stay apart. */
export const pinTurn = (hue: string) => turnOf(hue) / 4
/** A round pin under the balloons' light, much fainter: lighter at the upper left, deeper at the lower right, and close to its own colour under the numeral, which is checked against it. */
export const PIN_WASH = `radial-gradient(circle at 28% -12%, ${thin(GLOW, 74)}, ${thin(GLOW, 30)} 20%, ${thin(GLOW, 0)} 35%), radial-gradient(circle at 32% 12%, ${thin(DEEP, 0)} 18%, ${thin(DEEP, 64)} 100%)`
/** The line round a pin or a balloon on a page: its own colour, a step deeper and just as clean. See-through or darker, it would go grey against the page. `--ov-rim` turns its hue: a deeper yellow is olive unless it leans to amber. */
const RIM = RICH ? 'oklch(from var(--ov-lit) calc(l * .86) calc(c * 1.12) calc(h + var(--ov-rim, 0)))' : 'color-mix(in srgb, var(--ov-lit) 86%, #000)'
/** Its edge: light along the top, a fainter line of it all round, shade along the bottom, then the rim. */
export const PIN_EDGE = `inset 0 1px .5px ${thin('#fff', 46)}, inset 0 0 0 .75px ${thin('#fff', 14)}, inset 0 -1px 1.5px ${thin(DEEP, 40)}, 0 0 0 .5px ${RIM}`
/** Its shadow, in its own colour: where it touches the page, and how far off it is. */
export const PIN_CAST = `0 1px 2.5px .5px ${thin(DEEP, 38)}, 0 4px 8px ${thin(DEEP, 28)}`
/** What it throws on the page: light that came through the rubber. */
export const CAST = tone('calc(l * var(--ov-cast, .72))', 0.9, false, '70%, #000')
/** Yellow and orange go olive and brown as they darken, so their shades lean to red. */
export const turnOf = (hue: string) => (/yellow/.test(hue) ? -28 : /orange/.test(hue) ? -12 : 0)
/** The colour under studio light, for pictures. Pins keep the exact hue: their numerals are checked against it. */
export const bright = (hue: string) => (RICH ? `oklch(from ${hue} calc(l + (1 - l) * .14) calc(c * 1.08) h)` : `color-mix(in srgb, ${hue} 92%, #fff)`)
// Typed, so the light can cross from one colour to the next with the balloon.
if (typeof window !== 'undefined')
  try {
    CSS.registerProperty({ name: '--ov-lit', syntax: '<color>', inherits: true, initialValue: '#888' })
  } catch {
    // Already registered, or can't be: it changes at once instead.
  }
export const KNOT = 'M1.5 11.9L3 14.1Q3.6 15.15 2.4 15.35Q0 15.8 -2.4 15.35Q-3.6 15.15 -3 14.1L-1.5 11.9Q0 12.5 1.5 11.9Z'
/** A band bent round the balloon's middle, between two angles (degrees, 0 is right, 270 is up): `out` is its outer radius, `wide` its width at the fullest, `lop` where along it that is. */
const band = (from: number, to: number, out: number, wide: number, round: number, lop = 1) => {
  const n = 28
  const at = (deg: number, r: number) => `${(Math.cos((deg * Math.PI) / 180) * r).toFixed(2)} ${(Math.sin((deg * Math.PI) / 180) * r - 0.4).toFixed(2)}`
  const a: string[] = []
  const b: string[] = []
  for (let i = 0; i <= n; i++) {
    const deg = from + ((to - from) * i) / n
    const w = wide * Math.sin(Math.PI * (i / n) ** lop) ** round
    a.push(at(deg, out - (wide - w) * 0.3))
    b.unshift(at(deg, out - (wide - w) * 0.3 - w))
  }
  return `M${a.join('L')}L${b.join('L')}Z`
}
/** The softbox, mirrored in the rubber: broad, bent with the surface, brightest where it's nearest the light. */
const SOFTBOX = band(188, 268, 9.3, 3.5, 0.5, 0.9)
/** Its brightest part. */
const HOT = band(200, 250, 8.9, 1.5, 0.8)
/** A strip light low on the other side: thin, and much fainter. */
const STRIP = band(8, 62, 9.5, 0.9, 0.9)
/** Where the rubber is gathered into the neck: folds that run out of it and taper away, no two the same length. They start under the string, so they have no visible end. Drawn twice, the dark and beside it the side that faces the light, and softened together: rubber has no hard edges. */
export const FOLDS = [
  'M-.95 12.5C-3 11 -6 8.6 -7.4 5.2C-5.4 7.8 -3 9.6 -.7 12.5Z',
  'M-.5 12.5C-1.9 10.2 -3.6 8.4 -4.1 5.8C-2.8 7.6 -1.3 9.5 -.2 12.5Z',
  'M-.1 12.5C-.5 10.4 -.7 8.9 -.4 7.2C0 8.9 .25 10.4 .2 12.5Z',
  'M.3 12.5C1.3 9.8 2.5 7.8 2.95 5.2C3.4 8 2 10.3 .6 12.5Z',
  'M.7 12.5C2.9 10.1 5 8.4 6.4 6.1C5.6 8.9 3.2 11 .95 12.5Z',
].join('')
/** The same gathers below the string, and the crease above the rolled lip they end in. */
export const PLEATS = 'M-.6 13C-1 13.6 -1.5 14.1 -2.1 14.5C-1.2 14.2 -.6 13.7 -.2 13ZM.4 13C.8 13.6 1.2 14.1 1.9 14.5C1.5 13.9 1.2 13.5 .8 13ZM-3 14.35Q0 15.05 3 14.35Q0 14.7 -3 14.35Z'
/** The light along the top of the lip, strongest on the left. */
export const LIP = 'M-2.85 14.75Q-1.5 15.2 .9 15.1Q-1.4 14.8 -2.85 14.75Z'
/** Light thrown back by the page onto the shaded edge, just inside it. */
const BOUNCE = 'M9.95 .6C9.7 3.2 8.6 5.6 6.8 7.4C8.1 5.4 9.2 3.1 9.95 .6Z'
/** The string, wound twice round the neck and pulled tight. */
export const WRAP = ['M-1.5 12.15Q0 12.6 1.5 12.2', 'M-1.65 12.95Q0 13.4 1.65 13']
/** Where the string comes out from under it, from the bottom of the knot. */
const OFF = -2.3
/** Scraps of a popped balloon: an edge that was stretched round, a torn one, and the torn one curling over to show the inside. */
const SCRAPS = [
  ['M-3.5 1.2C-3.6 -1.1 -2 -2.6 0 -2.7C2 -2.7 3.5 -1.4 3.9 0.6C2.6 0.7 1.7 1.5 1.4 3.1C0.7 2.2 0.1 1.9 -.6 2.2C-1.2 1.2 -2.3 0.8 -3.5 1.2Z', 'M3.9 0.6C2.6 0.7 1.7 1.5 1.4 3.1C0.7 2.2 0.1 1.9 -.6 2.2C-1.2 1.2 -2.3 0.8 -3.5 1.2C-2.3 0.1 -1.2 0.3 -.5 1.1C0.2 0.9 0.8 1.1 1.2 1.6C1.6 0.4 2.5 -.2 3.9 0.6Z'],
  ['M-2.9 2.8C-3.8 0.3 -2.8 -2.2 -.4 -2.5C1.7 -2.7 3.5 -1.7 4.3 -.4C2.9 -.5 1.9 0.4 1 0.9C0.3 1.2 -1.4 1.3 -2.9 2.8Z', 'M4.3 -.4C2.9 -.5 1.9 0.4 1 0.9C0.3 1.2 -1.4 1.3 -2.9 2.8C-2.2 0.8 -.6 0.5 0.5 0.1C1.4 -.3 2.5 -1.3 4.3 -.4Z'],
]
export const CHECK = 'M-4.2 .2L-1.4 3L4.3 -3.2'
const KNOT_Y = 15.3

/** The ball a print is wrapped round: tighter than the balloon, or it wouldn't show this small. Turned down and a touch to the right, away from the light, so its lines bow that way. */
const BALL = 8
const YAW = 0.09
const PITCH = 0.42
/** Bent, a print covers less: this much bigger, it's the size it was. */
const WIDER = 1.1
const onBall = (x: number, y: number): [number, number] => {
  const far = Math.hypot(x, y) / BALL
  const k = far ? Math.sin(far) / far / BALL : 1 / BALL
  const [bx, by, bz] = [x * k, y * k, Math.cos(far)]
  const z = bz * Math.cos(YAW) - bx * Math.sin(YAW)
  // Back to where it was meant to be: only the bend is wanted, not the move.
  return [WIDER * BALL * (bx * Math.cos(YAW) + bz * Math.sin(YAW) - Math.sin(YAW)), WIDER * BALL * (by * Math.cos(PITCH) + z * Math.sin(PITCH) - Math.cos(YAW) * Math.sin(PITCH))]
}
/** An outline (absolute M, L, H, V, C and Z) as it lies on the round rubber: straight lines bend too. `turn` rotates it first, in degrees, after `from` has moved it. */
export const bent = (d: string, turn = 0, from = [0, 0]) => {
  const [c, s] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)]
  const at = (u: number, v: number) => onBall((u + from[0]) * c - (v + from[1]) * s, (u + from[0]) * s + (v + from[1]) * c).map((v) => v.toFixed(2)).join(' ')
  let [x, y, x0, y0] = [0, 0, 0, 0]
  const line = (to: number, down: number) => {
    const p = (k: number) => at(x + (to - x) * k, y + (down - y) * k)
    const out = `C${p(1 / 3)} ${p(2 / 3)} ${p(1)}`
    ;[x, y] = [to, down]
    return out
  }
  return d.replace(/([MLHVCZ])([^MLHVCZ]*)/g, (_, op: string, rest: string) => {
    const n = (rest.match(/-?(?:\d+\.?\d*|\.\d+)/g) ?? []).map(Number)
    if (op === 'Z') return `${line(x0, y0)}Z`
    if (op === 'H') return line(n[0], y)
    if (op === 'V') return line(x, n[0])
    if (op === 'L') return line(n[0], n[1])
    if (op === 'M') [x0, y0] = n
    const out = op + [0, 2, 4].filter((i) => i < n.length).map((i) => at(n[i], n[i + 1])).join(' ')
    ;[x, y] = n.slice(-2)
    return out
  })
}
/** A bar with round corners, its middle at 0,0. */
export const bar = (w: number, h: number, r: number) => {
  const [x, y, k] = [w / 2, h / 2, r * 0.448]
  return `M${r - x} ${-y}H${x - r}C${x - k} ${-y} ${x} ${k - y} ${x} ${r - y}V${y - r}C${x} ${y - k} ${x - k} ${y} ${x - r} ${y}H${r - x}C${k - x} ${y} ${-x} ${y - k} ${-x} ${y - r}V${r - y}C${-x} ${k - y} ${k - x} ${-y} ${r - x} ${-y}Z`
}
/** From one point to another, as thick as `w`, with round ends. */
const stroke = (x: number, y: number, x1: number, y1: number, w: number) => {
  const [a, l] = [Math.atan2(y1 - y, x1 - x), Math.hypot(x1 - x, y1 - y)]
  const [c, s] = [Math.cos(a), Math.sin(a)]
  const n = (bar(l + w, w, w / 2 - 0.001).match(/[A-Z]|-?[\d.]+(?:e-?\d+)?/g) ?? []) as string[]
  let [out, px, py, op, i] = ['', 0, 0, '', 0]
  const put = (u: number, v: number) => `${((x + x1) / 2 + u * c - v * s).toFixed(3)} ${((y + y1) / 2 + u * s + v * c).toFixed(3)} `
  while (i < n.length) {
    if (/[A-Z]/.test(n[i])) {
      op = n[i++]
      out += op === 'H' || op === 'V' ? 'L' : op
      continue
    }
    if (op === 'H') px = +n[i++]
    else if (op === 'V') py = +n[i++]
    else [px, py] = [+n[i++], +n[i++]]
    out += put(px, py)
  }
  return out
}
/** What pictures print: the numbers they use, and the check. */
const PRINTS: Record<string, string> = {
  1: bent('M.3 3.9V-2.55L-1.75 -1.15V-2.4L.4 -3.9H1.55V3.9Z'),
  2: bent('M-2.5 3.9V3L.35 .1C1.1 -.67 1.4 -1.17 1.4 -1.8C1.4 -2.5 .83 -2.98 0 -2.98C-.87 -2.98 -1.42 -2.45 -1.42 -1.6H-2.6C-2.6 -3.08 -1.53 -4.02 .05 -4.02C1.58 -4.02 2.64 -3.12 2.64 -1.85C2.64 -.98 2.23 -.3 1.17 .75L-.87 2.8V2.86H2.75V3.9Z'),
  check: bent(stroke(-4.2, 0.2, -1.4, 3, 1.8) + stroke(-1.4, 3, 4.3, -3.2, 1.8)),
}
/** Ink on rubber: thin enough that its grain shows through, lit by the same light as the balloon, and with an edge of its own. Its shades are the balloon's, from `--ov-lit`. */
export const print = (id: string, d: string, ink: string) => `<defs>
    <filter id="${id}n" filterUnits="userSpaceOnUse" x="-9" y="-9" width="18" height="18" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="2.1" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1.5 0 0 0 .1"/><feComposite in="SourceGraphic" operator="in"/></filter>
    <linearGradient id="${id}l" gradientUnits="userSpaceOnUse" x1="-4.6" y1="-4.6" x2="3.6" y2="4.2"><stop stop-color="#fff" stop-opacity=".34"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset=".55" stop-opacity="0" style="stop-color:${DEEP}"/><stop offset="1" stop-opacity=".42" style="stop-color:${DEEP}"/></linearGradient>
  </defs>
  <path d="${d}" transform="translate(.13 .17)" fill-opacity=".55" style="fill:${GLOW}"/><path d="${d}" fill-opacity=".72" style="fill:${ink}"/><g filter="url(#${id}n)"><path d="${d}" style="fill:${ink}"/></g><path d="${d}" fill="url(#${id}l)"/>`


export interface Look {
  /** Any CSS colour, a variable included. */
  hue: string
  ink: string
  label: string
}
export interface Options extends Look {
  /** The body's centre at rest, from the tie. */
  at: [number, number]
  green: string
  greenInk: string
  delay?: number
  /** The round pin's shadow: a balloon on a page can turn into one. */
  ring?: string
  /** It takes over from a round pin, this far from the tie: it starts as that pin, and becomes the balloon. */
  pin?: [number, number]
  /** Already there: no landing. */
  still?: boolean
  reduced?: boolean
  /** Motion slowed for review. */
  slow?: number
  /** In a picture on the panel, not on someone's page: no white edge, a string in this colour. Not `tied`, the string hangs loose; `dot` draws the tie. `art` is printed on the rubber, `patch` stuck on top of it. `body` is another outline on the same neck, `tilt` how far it leans at rest, in degrees. `cords` draw the string instead of it, so it can hang on its own, and `knob` is where it's tied; both wait for the balloon. `mover` is the box the whole drawing sits in: the balloon is painted once and the box is moved, `k` pixels to a unit, from a tie at `at`. */
  picture?: { cord: string; tied?: boolean; dot?: boolean; check?: boolean; art?: string; patch?: string; body?: string; tilt?: number; cords?: SVGPathElement[]; knob?: SVGElement | null; mover?: { el: HTMLElement; k: number; at: [number, number] } }
  /** How full it starts, 0 to 1. */
  full?: number
}

type P = { x: number; y: number; px: number; py: number }
const N = 7
const STEP = 1 / 120
/** Seconds a breath takes, while a fix is being made. */
const BEAT = 0.95
/** Each puff of air: when in the breath it's let go, how far out from the string, how big. Close ones run into one cloud. */
const PUFFS = [[0, 0.4, 1.9], [0.08, 2.6, 1.3], [0.14, 0.2, 1.4], [0.5, 0.5, 1.8], [0.57, 2.4, 1.4], [0.65, 0.1, 1.3]]
/** Seconds from letting go to gone. */
const FLY = 1.15
const NS = 'http://www.w3.org/2000/svg'
/** A blur, as an SVG filter: Safari ignores CSS ones on anything inside an SVG. The box is in the shape's own units, since a straight string has no width to take a share of. */
export const soft = (id: string, by: number, box = '-60 -70 120 120') => {
  const [x, y, w, h] = box.split(' ')
  return `<filter id="${id}" filterUnits="userSpaceOnUse" x="${x}" y="${y}" width="${w}" height="${h}" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="${by}"/></filter>`
}
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const r2 = (v: number) => Math.round(v * 100) / 100
let ids = 0

const awake = new Set<Balloon>()
let raf = 0
let last = 0
function loop(t: number) {
  // A slow frame moves things on by as long as it took, so they keep time with
  // the CSS beside them. A long gap (a hidden tab) plays as one ordinary frame.
  const gap = last ? (t - last) / 1000 : 1 / 60
  const dt = gap > 0.3 ? 1 / 60 : gap
  last = t
  for (const b of [...awake]) b.frame(dt)
  if (awake.size) raf = requestAnimationFrame(loop)
  else raf = last = 0
}

/** How many balloons can be on the page and still have layers of their own as they move. Past that, making and dropping them costs more than it saves. */
const LAYERED = 12
let onPage = 0

export class Balloon {
  /** What to put on the page. */
  readonly el: HTMLElement | SVGSVGElement
  private svg: SVGSVGElement
  /** The boxes that move with the balloon, and the one that keeps the numeral level in them. */
  private layered = false
  /** The round pin it turns from, and back into: 0 is that pin, 1 the balloon. Where it's headed, and since when. */
  private disc?: HTMLElement
  private g = 1
  private goal = 1
  private turnAt = 0
  private touched = false
  private low = false
  private greened = false
  private part = 1
  private mv?: { els: HTMLElement[]; face?: HTMLElement; k: number; at: [number, number] }
  private q: Record<'cast' | 'wide' | 'fade' | 'cordCast' | 'ring' | 'case' | 'cord' | 'tie' | 'body' | 'light' | 'folds' | 'bounce' | 'strip' | 'wrap' | 'knot' | 'mark' | 'num' | 'fill' | 'green' | 'greenClip' | 'check' | 'air' | 'bits', SVGElement>
  private o: Options
  private pts: P[] = []
  // The knot: a spring toward its rest, so it overshoots a little and sways back.
  private x = 0
  private y = 0
  private vx = 0
  private vy = 0
  private a = 0
  private va = 0
  /** Size, and how squashed: both springs too. */
  private size = 1
  private sq = 0
  private vsq = 0
  private t = 0
  private phase = Math.random() * 6.28
  private mode: 'tied' | 'landing' | 'flying' | 'popped' = 'tied'
  private lift = 0
  /** How full it is, and is getting. */
  private full = 1
  private fullTo = 1
  private adrift = false
  /** Where the string ends; moves only while it's carried to something new. */
  private ax = 0
  private ay = 0
  private carried?: { since: number; from: [number, number]; to: [number, number]; at0: [number, number]; at1: [number, number] }
  /** A loose string is off the ground. Until then it's paid out from there as the balloon goes up. */
  private hung = true
  /** With a mover: the pose it was last painted in, and what shows of how limp and how tilted it was. */
  private base?: { x: number; y: number; line: { x: number; y: number }[] }
  private look0 = ''
  private away = false
  private down = false
  private working = false
  private from = 0
  private quiet = 0
  private acc = 0
  private since = 0
  private fixedAt = -1
  private done?: () => void
  private shards: { el: SVGElement; x: number; y: number; vx: number; vy: number; r: number; vr: number }[] = []

  constructor(o: Options) {
    this.o = o
    const id = `ov-balloon-${++ids}`
    const svg = (this.svg = document.createElementNS(NS, 'svg'))
    svg.setAttribute('width', '1')
    svg.setAttribute('height', '1')
    svg.setAttribute('aria-hidden', 'true')
    svg.style.cssText = 'position:absolute;overflow:visible;pointer-events:none;display:block'
    // A deep edge, then the colour: it holds on any page. The dark string keeps a white one. Every layer is flat.
    svg.innerHTML = `
      <defs>${soft(`${id}b_16`, 0.16)}${soft(`${id}b_22`, 0.22)}${soft(`${id}b_32`, 0.32)}${soft(`${id}b_4`, 0.4)}${soft(`${id}b_5`, 0.5)}${soft(`${id}b1_1`, 1.1)}${soft(`${id}b1_3`, 1.3)}${soft(`${id}b5`, 5)}<clipPath id="${id}g"><circle data-q="greenClip" cx="0" cy="14" r="0"/></clipPath><linearGradient id="${id}s" data-q="fade" gradientUnits="userSpaceOnUse"><stop stop-opacity=".2"/><stop offset="1" stop-opacity=".05"/></linearGradient><radialGradient id="${id}d" gradientUnits="userSpaceOnUse" cx="-3.4" cy="-4.4" r="17.5"><stop offset=".4" stop-opacity="0" style="stop-color:${DEEP}"/><stop offset=".72" stop-opacity=".42" style="stop-color:${DEEP}"/><stop offset="1" stop-opacity=".95" style="stop-color:${DEEP}"/></radialGradient><radialGradient id="${id}g1" gradientUnits="userSpaceOnUse" ${o.picture ? `cx="-5" cy="-6.4" r="13"` : `cx="-6.6" cy="-7" r="4.8"`}><stop stop-opacity=".95" style="stop-color:${GLOW}"/><stop offset=".45" stop-opacity=".45" style="stop-color:${GLOW}"/><stop offset="1" stop-opacity="0" style="stop-color:${GLOW}"/></radialGradient><linearGradient id="${id}w" gradientUnits="userSpaceOnUse" x1="-7.6" y1="-7.4" x2="-3.4" y2="-3.2"><stop offset=".08" stop-color="#fff" stop-opacity=".98"/><stop offset=".45" stop-color="#fff" stop-opacity=".6"/><stop offset="1" stop-color="#fff" stop-opacity=".04"/></linearGradient><radialGradient id="${id}e" gradientUnits="userSpaceOnUse" cx="-2.2" cy="-2.6" r="13.8"><stop offset=".84" stop-opacity="0" style="stop-color:${GLOW}"/><stop offset=".97" stop-opacity=".85" style="stop-color:${GLOW}"/></radialGradient><linearGradient id="${id}k" gradientUnits="userSpaceOnUse" x1="0" y1="${NECK[0]}" x2="0" y2="${NECK[1]}"><stop stop-opacity="0" style="stop-color:${DARK}"/><stop offset="1" stop-opacity=".6" style="stop-color:${DARK}"/></linearGradient><linearGradient id="${id}f" gradientUnits="userSpaceOnUse" x1="0" y1="5.2" x2="0" y2="12.4"><stop stop-opacity=".05" style="stop-color:${DARK}"/><stop offset=".8" stop-opacity=".8" style="stop-color:${DARK}"/><stop offset="1" stop-opacity=".6" style="stop-color:${DARK}"/></linearGradient><linearGradient id="${id}r" gradientUnits="userSpaceOnUse" x1="0" y1="5.2" x2="0" y2="11.8"><stop stop-color="#fff" stop-opacity=".1"/><stop offset=".5" stop-color="#fff" stop-opacity=".42"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
      <path data-q="wide" d="${BODY}" filter="url(#${id}b5)" style="fill:${CAST}"/>
      <path data-q="cast" d="${BODY}" filter="url(#${id}b1_3)" style="fill:${CAST}"/>
      <path data-q="cordCast" fill="none" stroke="url(#${id}s)" stroke-width="1.6" stroke-linecap="round" filter="url(#${id}b_5)"/>
      <circle data-q="ring" r="2.4" fill="#fff"/>
      <path data-q="case" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      <path data-q="air" fill="#C4C4CB" stroke="#fff" stroke-width=".8" paint-order="stroke" style="opacity:0;transition:opacity .18s"/>
      <g data-q="body">
        <path data-edge d="${BODY}" stroke-width="1" stroke-linejoin="round" style="fill:${RIM};stroke:${RIM}"/>
        <path data-edge d="${WRAP.join('')}" fill="none" stroke="#fff" stroke-width="1.85" stroke-linecap="round"/>
        <path data-q="fill" d="${BODY}"/>
        <path data-q="green" d="${BODY}" clip-path="url(#${id}g)"/>
        <path d="${BODY}" fill="url(#${id}d)"/><path d="${BODY}" fill="url(#${id}g1)"/><path d="${BODY}" fill="url(#${id}e)"/>
        <path d="${KNOT}" fill="url(#${id}k)"/>
        <g filter="url(#${id}b_16)">
          <g data-q="folds"><path d="${FOLDS}" fill="url(#${id}r)" transform="translate(.55 -.1)"/><path d="${FOLDS}" fill="url(#${id}f)"/></g>
          <path d="${PLEATS}" fill-opacity=".7" style="fill:${DARK}"/><path d="${LIP}" fill="#fff" fill-opacity=".5"/><path data-q="bounce" d="${BOUNCE}" fill="#fff" fill-opacity=".3"/>
        </g>
        <g data-q="light" fill="#fff"><path d="${SOFTBOX}" fill-opacity=".34" filter="url(#${id}b1_1)"/><path d="${SOFTBOX}" fill="url(#${id}w)" filter="url(#${id}b_22)"/><path d="${HOT}" fill-opacity=".95" filter="url(#${id}b_32)"/><path data-q="strip" d="${STRIP}" fill-opacity=".5" filter="url(#${id}b_4)"/></g>
        <g data-q="mark"><text data-q="num" y="3.6" text-anchor="middle" style="font-size:11px;font-weight:500;font-variant-numeric:tabular-nums"></text><path data-q="check" d="${CHECK}" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" pathLength="1" stroke-dasharray="1 2" stroke-dashoffset="1.2"/></g>
      </g>
      <path data-q="cord" fill="none" stroke="#18181B" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round"/>
      <g data-q="knot" fill="none" stroke-linecap="round"><path data-q="wrap" d="${WRAP.join('')}" stroke="#18181B" stroke-width=".85"/><path d="${WRAP.join('')}" stroke="#fff" stroke-opacity=".3" stroke-width=".16" transform="translate(-.1 -.2)"/></g>
      <circle data-q="tie" r="1.9" fill="#18181B"/>
      <g data-q="bits"/>`
    this.q = {} as typeof this.q
    svg.querySelectorAll<SVGElement>('[data-q]').forEach((e) => (this.q[e.dataset.q as keyof typeof this.q] = e))
    const m = o.picture?.mover
    if (m) this.mv = { els: [m.el], k: m.k, at: m.at }
    this.el = o.picture ? svg : this.layers()
    if (!o.picture) onPage++
    this.look(o)
    if (o.picture) this.frameless(o.picture)
    // On someone's page, whatever the panel's theme: it has to hold on light and dark.
    else this.el.style.setProperty('--ov-cast', '.64')
    this.q.green.style.fill = o.picture ? bright(o.green) : o.green
    this.q.check.style.stroke = o.picture ? '#fff' : o.greenInk
    this.full = this.fullTo = this.size = o.full ?? 1
    // `delay` is already slowed, and so is this clock.
    this.t = -(o.delay ?? 0) / 1000 / (o.slow ?? 1)
    const [x, y] = this.rest()
    if (o.still || o.reduced || this.mv) {
      this.x = x
      this.y = y
      // A pin's string is drawn as it goes, so where it would settle isn't needed yet.
      this.settleString(!o.still && !o.reduced && !o.picture)
      this.rebase()
    }
    if (o.still || o.reduced) {
      // A picture fades in as a whole, strings and all (Illustration.tsx).
      if (!o.still && !o.picture) this.el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150, delay: o.delay ?? 0, fill: 'backwards' })
      this.draw()
    } else if (o.pin) this.sprout(o.delay)
    else this.land(o.delay)
  }

  /**
   * On a page: shadows, string, balloon, string again, each its own drawing.
   * The costly ones, with every blur, are painted once and moved. Only the
   * string is drawn as it sways, and the numeral has a box that keeps it level.
   */
  private layers() {
    const { q, svg } = this
    const box = (...inside: Element[]) => {
      const e = document.createElement('div')
      e.style.cssText = 'position:absolute;left:0;top:0;width:0;height:0;pointer-events:none'
      e.append(...inside)
      return e
    }
    const sheet = (...parts: Element[]) => {
      const e = svg.cloneNode(false) as SVGSVGElement
      e.append(...parts)
      return e
    }
    const shade = box(sheet(q.wide, q.cast))
    const back = sheet(q.cordCast, q.ring, q.case, q.air)
    const front = sheet(q.cord, q.tie, q.bits)
    const face = box(sheet(q.mark))
    // The round pin lies between the rubber and the numeral, so the number never changes hands.
    const disc = (this.disc = box())
    disc.style.cssText += ';width:22px;height:22px;border-radius:50%;visibility:hidden'
    disc.style.backgroundImage = PIN_WASH
    const body = box(svg, disc, face)
    this.mv = { els: [shade, body], face, k: 1, at: [0, 0] }
    return box(shade, back, body, front)
  }

  /** The knot's rest: under the body, higher while its card is open or it's pointed at. */
  private rest(): [number, number] {
    const [x, y] = this.o.at
    const side = Math.abs(x - this.ax) > 14 // beside its tie, at the top of a page: there's no room to rise
    return [x, y + KNOT_Y - (side ? 0 : this.lift) + (this.down ? 4 : 0)]
  }

  private frameless({ cord, dot, check, art, patch, body, cords }: NonNullable<Options['picture']>) {
    const { q } = this
    for (const e of [q.ring, q.case, ...q.body.querySelectorAll<SVGElement>('[data-edge]')]) e.style.display = 'none'
    q.cord.style.stroke = q.wrap.style.stroke = q.tie.style.fill = cord
    if (!dot) q.tie.style.display = 'none'
    if (cords) q.cord.style.display = 'none'
    if (body) {
      for (const e of this.svg.querySelectorAll(`path[d="${BODY}"]`)) e.setAttribute('d', body)
      // They follow the round edge, which isn't there.
      q.bounce.style.display = q.strip.style.display = 'none'
    }
    if (art) q.green.insertAdjacentHTML('afterend', art)
    if (patch) q.mark.insertAdjacentHTML('beforeend', patch)
    else {
      // Printed, so the light slides over it. The check is uncovered by its own line, drawn wide.
      q.light.before(q.mark)
      const id = `ov-print-${ids}`
      const g = (html: string) => {
        const e = document.createElementNS(NS, 'g')
        e.innerHTML = html
        return e
      }
      const { label, ink, greenInk } = this.o
      if (PRINTS[label]) {
        q.num.replaceWith((q.num = g(print(`${id}a`, PRINTS[label], ink))))
      }
      q.check.setAttribute('d', bent(CHECK))
      q.check.setAttribute('stroke-width', '4')
      const mask = g(`<mask id="${id}m" maskUnits="userSpaceOnUse" x="-9" y="-9" width="18" height="18"></mask><g mask="url(#${id}m)">${print(`${id}b`, PRINTS.check, greenInk)}</g>`)
      mask.firstElementChild!.append(q.check)
      q.mark.append(mask)
    }
    if (!check) return
    q.check.setAttribute('stroke-dashoffset', '0')
    // Drawn once the balloon is up.
    if (!this.o.still && !this.o.reduced) q.check.animate([{ strokeDashoffset: 1.2 }, { strokeDashoffset: 0 }], { duration: 300 * (this.o.slow ?? 1), delay: (this.o.delay ?? 0) + 520 * (this.o.slow ?? 1), easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards' })
  }

  look(l: Look) {
    this.o = { ...this.o, ...l }
    this.q.fill.style.fill = this.o.picture ? bright(l.hue) : l.hue
    if (!this.greened) this.light(l.hue)
    this.q.num.style.fill = l.ink
    if (this.q.num instanceof SVGTextElement) this.q.num.textContent = l.label
  }

  private light(hue: string) {
    if (this.disc) {
      this.disc.style.backgroundColor = hue
      this.disc.style.setProperty('--ov-turn', String(pinTurn(hue)))
    }
    this.el.style.setProperty('--ov-lit', hue)
    this.el.style.setProperty('--ov-turn', String(turnOf(hue)))
    this.el.style.setProperty('--ov-rim', String(turnOf(hue) * 0.7))
  }

  /** Blown up, or let down, to this much of its size. */
  grow(to: number) {
    if (this.fullTo === to) return
    this.fullTo = to
    if (this.o.reduced) this.full = this.size = to
    this.wake()
  }
  /** Loose, and moving a little on its own. */
  drift(on: boolean) {
    this.adrift = on
    this.wake()
  }
  /** The loose end of its string swings over to `to` and is tied there; the balloon comes after it, to `at`. */
  tieTo(to: [number, number], at: [number, number], now = false) {
    this.adrift = false
    this.o.picture = { ...this.o.picture!, tied: true }
    if (now || this.o.reduced) {
      ;[this.ax, this.ay] = to
      this.o.at = at
      ;[this.x, this.y] = this.rest()
      this.settleString()
      this.draw()
    } else this.carried = { since: this.t, from: [this.pts[0].x, this.pts[0].y], to, at0: this.o.at, at1: at }
    this.wake()
  }
  /** Lets go of its tie, as it is. */
  free(done?: () => void) {
    this.done = done
    if (this.o.reduced) return void (this.el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, fill: 'forwards' }).onfinish = () => done?.())
    if (this.mode === 'landing') this.arrive()
    this.vy -= 60
    this.letGo()
    this.wake()
  }

  /** It moved to a new rest (the element is near an edge now). */
  move(at: [number, number]) {
    this.o.at = at
    this.wake()
  }

  /** Blown up at the tie in two breaths, then let up until the string catches it. */
  land(delay = 0) {
    this.mode = 'landing'
    this.hung = false
    this.t = -delay / 1000 / (this.o.slow ?? 1)
    this.x = 0
    this.y = -1
    this.vx = this.vy = this.a = this.va = this.sq = this.vsq = 0
    this.size = 0
    this.show(!delay)
    this.settleString(true)
    this.draw()
    this.wake()
  }

  /** From a round pin: it sits a beat, fills, and is let up off the corner on its string. */
  private sprout(delay = 0) {
    this.t = -delay / 1000 / (this.o.slow ?? 1)
    this.g = 0
    this.x = this.ax + this.o.pin![0]
    this.y = this.ay + KNOT_Y + this.o.pin![1]
    this.vx = this.vy = 0
    this.settleString(true)
    this.turn(1)
    this.draw()
  }
  /** Which way it's turning. Changed halfway, it goes on from where it is. */
  private turn(goal: number) {
    this.goal = goal
    this.low = true
    this.turnAt = Math.max(0, this.t)
    this.touched = false
    if (goal && this.g < 0.3) this.vsq -= 3
    this.wake()
  }
  /** Back into a round pin: the string is reeled in and it goes flat on the corner. */
  flatten(done?: () => void) {
    this.done = done
    this.lift = 0
    this.down = false
    this.work(false)
    if (this.mode === 'landing') this.arrive()
    if (this.o.reduced || this.mode !== 'tied') return this.fade(done)
    this.turn(0)
  }
  /** Called back up before it got there. */
  rise() {
    this.done = undefined
    if (this.goal === 0) this.turn(1)
  }

  point(on: boolean, from = 0) {
    this.lift = on ? 3 : 0
    // Brushed by the pointer: it gives a little, away from the side you came in on.
    if (on) this.push(from * 34, 0)
    this.wake()
  }
  open(on: boolean) {
    this.lift = on ? 5 : 0
    this.wake()
  }
  press(on: boolean) {
    if (this.down === on) return
    this.down = on
    this.vsq += on ? 2.2 : -1.6
    this.wake()
  }
  /** Two tugs on the string, when its row is pointed at. */
  tug() {
    if (this.mode !== 'tied' || this.o.reduced) return
    this.vy += 95
    this.vx += 22 * (this.phase > 3 ? 1 : -1)
    this.vsq += 1.5
    this.wake()
  }
  push(vx: number, vy: number) {
    if (this.mode !== 'tied' || this.o.reduced) return
    this.vx += vx
    this.vy += vy
    this.wake()
  }
  /** Its tie moved by this much on screen: the balloon is left behind for a moment. `placed`: it was given a new place, not scrolled. */
  drag(dx: number, dy: number, placed = false) {
    if (this.mode !== 'tied' || this.o.reduced) return
    // Turning, it isn't near its rest. Its tie moved, so it's drawn from there: it stays where it was on the page.
    if (this.g < 1 || !this.goal) {
      if (!placed) return
      this.x -= dx
      this.y -= dy
      return this.wake()
    }
    const [rx, ry] = this.rest()
    // Still on its way up: scrolling doesn't hurry it.
    if (Math.abs(this.x - rx) > 14 || this.y - ry > 12 || ry - this.y > 14) return
    this.x = clamp(this.x - dx * 0.3, rx - 12, rx + 12)
    this.y = clamp(this.y - dy * 0.3, ry - 7, ry + 9)
    this.wake()
  }

  /** Its fix is being made: air is drawn up the string, and each breath swells it a little. */
  work(on: boolean) {
    if (this.working === on) return
    this.working = on
    this.from = this.t
    this.q.air.style.opacity = on && !this.o.reduced ? '1' : '0'
    // Reduce Motion: no air, so the numeral steps back instead.
    if (this.o.reduced) this.q.num.style.opacity = on ? '.5' : '1'
    this.wake()
  }

  /** Green runs up from the knot and the check draws. Then, if asked, it lets go. */
  fix(fly: boolean, done?: () => void) {
    this.work(false)
    this.done = done
    const ms = (v: number) => v * (this.o.slow ?? 1)
    const quick = this.o.reduced
    if (this.mode === 'landing') this.arrive()
    this.greened = true
    this.q.greenClip.setAttribute('r', '30')
    // The light on it changes with it.
    if (!quick && this.g > 0) this.el.animate([{ '--ov-lit': this.o.hue }, { '--ov-lit': this.o.green }] as Keyframe[], { duration: ms(320), easing: 'cubic-bezier(.3,0,.3,1)' })
    this.light(this.o.green)
    this.q.check.setAttribute('stroke-dashoffset', '0')
    this.q.num.style.opacity = '0'
    // From a round pin, whose check is finer.
    if (!quick && this.g === 0) this.q.check.animate([{ strokeWidth: '1.3px', transform: 'scale(.8)' }, { strokeWidth: '1.8px', transform: 'none' }], { duration: ms(200), delay: ms(Math.max(0, -this.t) * 1000 + 60), easing: 'ease-out', fill: 'backwards' })
    if (!quick && (fly || this.o.picture)) {
      this.q.greenClip.animate([{ r: '0px' }, { r: '30px' }], { duration: ms(320), easing: 'cubic-bezier(.3,0,.3,1)' })
      this.q.num.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms(140) })
      this.q.check.animate([{ strokeDashoffset: 1.2 }, { strokeDashoffset: 0 }], { duration: ms(260), delay: ms(150), easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards' })
      this.vy -= 70
      this.vsq -= 1.4
    }
    if (!fly) return
    if (quick) {
      const a = this.el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, delay: 700, fill: 'forwards' })
      a.onfinish = () => done?.()
      return
    }
    this.fixedAt = this.t
    this.wake()
  }

  private letGo() {
    this.g = this.goal = 1
    this.low = false
    this.mode = 'flying'
    this.fixedAt = -1
    this.since = this.t
    for (const e of [this.q.tie, this.q.ring]) e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180 * (this.o.slow ?? 1), fill: 'forwards' })
    // The string was holding it back: the free end kicks up.
    const end = this.pts[0]
    end.py = end.y + 1.1
    end.px = end.x - 0.5 * Math.sign(this.x || 1)
  }

  /** Swells, bursts, and the string drops. */
  pop(done?: () => void) {
    this.done = done
    this.work(false)
    if (this.o.reduced) {
      this.el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, fill: 'forwards' }).onfinish = () => done?.()
      return
    }
    this.mode = 'popped'
    this.g = this.goal = 1
    this.low = false
    this.since = this.t
    const cy = this.y - KNOT_Y
    const fill = this.q.fill.style.fill
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 6.283 + 0.35 + Math.random() * 0.3
      const el = document.createElementNS(NS, 'g')
      // Torn pieces, curled, no two alike.
      const s = 0.75 + Math.random() * 0.55
      const [out, inside] = SCRAPS[i % 3 ? 0 : 1]
      el.innerHTML = `<path d="${out}"/><path d="${inside}" fill="#000" fill-opacity=".3"/><path d="M-1.8 -1.2Q-1.2 -1.9 -.4 -2" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width=".7" stroke-linecap="round"/>`
      el.style.fill = fill
      el.dataset.s = String(s)
      const v = 120 + Math.random() * 90
      this.shards.push({ el, x: this.x + Math.cos(a) * 8, y: cy + Math.sin(a) * 9, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, r: a * 57, vr: (Math.random() - 0.5) * 900 })
    }
    this.wake()
  }

  /** Only fades: a filter hid it, nothing happened to it. */
  fade(done?: () => void) {
    this.el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120 * (this.o.slow ?? 1), fill: 'forwards' }).onfinish = () => done?.()
  }

  destroy() {
    if (this.mv?.face) onPage--
    awake.delete(this)
    this.done = undefined
    this.el.remove()
  }

  private shown = true
  private show(on: boolean) {
    if (this.shown === on) return
    this.shown = on
    for (const e of [this.o.picture?.mover?.el ?? this.el, ...(this.o.picture?.cords ?? []).map((c) => c.parentElement), this.o.picture?.knob]) if (e) e.style.opacity = on ? '' : '0'
  }
  private arrive() {
    this.mode = 'tied'
    this.size = this.full
    this.show(true)
  }
  private wake() {
    this.quiet = 0
    if (this.o.reduced) return void ([this.x, this.y] = this.rest(), this.settleString(), this.draw())
    awake.add(this)
    if (!this.mv?.face) this.hint('transform')
    if (!raf) raf = requestAnimationFrame(loop)
  }

  private hint(v: string) {
    this.layered = !!v
    if (this.mv) for (const e of [...this.mv.els, this.mv.face]) if (e) e.style.willChange = v
  }

  frame(dt: number) {
    // A pin gets its layers once it's near full size: made while it's a dot, they'd show it soft on the
    // way up. And only while there are few.
    if (this.mv?.face && !this.layered && onPage <= LAYERED && (this.mode !== 'landing' || this.size > 0.85)) this.hint('transform')
    this.acc += dt / (this.o.slow ?? 1)
    while (this.acc >= STEP) {
      this.acc -= STEP
      this.tick(STEP)
    }
    this.draw()
    const speed = Math.abs(this.vx) + Math.abs(this.vy) + Math.abs(this.va) * 6 + Math.abs(this.vsq) * 12
    const loose = this.pts.reduce((m, p) => Math.max(m, Math.abs(p.x - p.px) + Math.abs(p.y - p.py)), 0)
    this.quiet = this.mode === 'tied' && this.g === 1 && this.goal === 1 && !this.working && !this.adrift && !this.carried && this.full === this.fullTo && this.fixedAt < 0 && speed < 0.6 && loose < 0.004 ? this.quiet + 1 : 0
    if (this.quiet > 8) {
      awake.delete(this)
      if (!this.mv) return
      this.hint('')
      // Tied somewhere new: painted there, so its string's shadow is right.
      if (Math.hypot(this.x - this.base!.x, this.y - this.base!.y) > 6) this.rebase()
      this.draw()
    }
  }

  private tick(h: number) {
    this.t += h
    if (this.t < 0) return
    const t = this.t
    if (this.mode === 'landing') {
      this.show(true)
      // Two breaths in: to just under half, a catch, then full and a touch over.
      const ease = (u: number) => 1 - (1 - clamp(u, 0, 1)) ** 3
      this.size = t < 0.17 ? 0.46 * ease(t / 0.14) : 0.46 + 0.54 * ease((t - 0.17) / 0.24)
      this.size *= this.full
      if (t > 0.17 && t - h <= 0.17) this.vsq -= 3.4
      if (t > 0.46) this.arrive()
    }
    if (this.fixedAt >= 0 && t - this.fixedAt > 0.62) this.letGo()

    if (this.mode === 'flying') {
      const f = t - this.since
      // Up about 70px on a slow weave, easing off as it goes: it's gone before it has crossed the page.
      const up = -(24 + 78 * Math.min(1, f / 0.35) * (1 - 0.35 * clamp((f - 0.6) / 0.6, 0, 1)))
      const side = Math.cos(f * 3.1 + this.phase) * Math.min(20, f * 50)
      this.size = 1 - 0.1 * clamp((f - 0.3) / (FLY - 0.3), 0, 1)
      this.vy += (up - this.vy) * Math.min(1, h * 5)
      this.vx += (side - this.vx) * Math.min(1, h * 4)
      if (f > FLY) return this.finish()
    } else if (this.mode === 'popped') {
      const f = t - this.since
      this.size = f < 0.07 ? 1 + 1.9 * f : 0
      if (f >= 0.07 && !this.q.bits.childElementCount) {
        this.shards.forEach((s) => this.q.bits.appendChild(s.el))
        for (const e of [this.q.tie, this.q.ring]) e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, delay: 160, fill: 'forwards' })
      }
      if (f >= 0.07)
        for (const s of this.shards) {
          // Scraps of rubber: fast out, dragged to a stop by the air, then they fall.
          const drag = Math.exp(-h * 6.5)
          s.vx *= drag
          s.vy = s.vy * drag + 620 * h
          s.x += s.vx * h
          s.y += s.vy * h
          s.r += s.vr * h
          s.vr *= drag
        }
      if (f > 0.62) return this.finish()
    } else {
      if (this.carried) {
        const c = this.carried
        const u = clamp((t - c.since) / 0.52, 0, 1)
        const e = u < 0.5 ? 4 * u ** 3 : 1 - (2 - 2 * u) ** 3 / 2
        const mix = (a: number, b: number) => a + (b - a) * e
        this.ax = mix(c.from[0], c.to[0])
        this.ay = mix(c.from[1], c.to[1]) - Math.sin(u * Math.PI) * 8
        this.o.at = [mix(c.at0[0], c.at1[0]), mix(c.at0[1], c.at1[1])]
        if (u === 1) {
          // Pulled tight as it catches.
          this.carried = undefined
          this.vy += 70
        }
      }
      const held = this.mode === 'landing' && t < 0.24
      const age = t - this.turnAt
      // Turning from a round pin or back into one: how far along, and on the corner until it has filled.
      const down = this.goal === 0 && age > 0
      const flat = down || (this.goal === 1 && this.g < 1 && age < 0.07)
      if (age > (this.goal ? 0.05 : 0) && this.g !== this.goal) this.g = clamp(this.g + (this.goal ? h / 0.2 : -h / 0.15), 0, 1)
      const [tx, ty] = held ? [0, -1] : flat ? [this.ax, this.ay + KNOT_Y] : this.rest()
      // While its fix is being made, a slow drift: alive, not busy.
      const drift = this.working || this.adrift ? Math.sin(t * 2.1 + this.phase) * 1.2 : 0
      const k = held ? 900 : flat ? 520 : 165
      const c = held ? 60 : flat ? 44 : 12.5
      const across = flat ? 1 : 0.62
      this.vx += ((tx + drift - this.x) * k * across - this.vx * c * across) * h
      this.vy += ((ty - this.y) * k - this.vy * c) * h
      if (down) {
        const off = Math.hypot(tx - this.x, ty - this.y)
        // It gives a little as it lands.
        if (off < 4 && !this.touched) {
          this.touched = true
          this.vsq -= 2
        }
        if (this.g === 0 && off < 0.3 && Math.abs(this.sq) < 0.006 && Math.abs(this.vsq) < 0.15) return this.finish()
      }
    }
    if (this.mode !== 'popped' || t - this.since < 0.07) {
      this.x += this.vx * h
      this.y += this.vy * h
    }
    if (this.mode === 'tied') {
      const u = this.working ? ((t - this.from) % BEAT) / BEAT : 0
      const full = u > 0.62 ? 1 + 0.085 * Math.sin(((u - 0.62) / 0.38) * Math.PI) : 1
      this.full += (this.fullTo - this.full) * Math.min(1, h * 4.5)
      if (Math.abs(this.fullTo - this.full) < 0.001) this.full = this.fullTo
      this.size += (full * this.full - this.size) * Math.min(1, h * 26)
    }
    // Leans into its own movement, a beat late.
    const lean = clamp(this.vx * 0.22, -17, 17)
    this.va += ((lean - this.a) * 120 - this.va * 13) * h
    this.a += this.va * h
    this.vsq += ((clamp(-this.vy * 0.00035, -0.06, 0.06) - this.sq) * 420 - this.vsq * 17) * h
    this.sq += this.vsq * h
    this.string(h)
  }

  private finish() {
    awake.delete(this)
    this.el.style.display = 'none'
    const d = this.done
    this.done = undefined
    d?.()
  }

  /** The string: a chain of points with a little weight, a little more string than it needs. */
  private get loose() {
    return !!this.o.picture && !this.o.picture.tied
  }
  private string(h: number) {
    const p = this.pts
    const held = this.mode !== 'popped' || this.t - this.since < 0.07
    const [rx, ry] = [this.o.at[0], this.o.at[1] + KNOT_Y]
    const full = Math.hypot(rx - this.ax, ry - this.ay) * 1.09
    const far = Math.hypot(this.x - this.ax, this.y - this.ay)
    if (this.mode === 'tied' && far * 1.12 > full) this.hung = true
    const tied = this.mode !== 'flying' && (!this.loose || !this.hung)
    const len = tied && held ? Math.max(far * 1.012, Math.min(full, far * 1.25 + 1)) : full
    const seg = len / (N - 1)
    // In a picture it's seen up close: thread, with the air slowing it, not wire.
    const thread = !!this.o.picture
    const g = held ? (thread ? 640 : 190) : 900
    const drag = held ? (thread ? 0.955 : 0.972) : 0.99
    for (let i = 0; i < N; i++) {
      const q = p[i]
      const nx = q.x + (q.x - q.px) * drag
      const ny = q.y + (q.y - q.py) * drag + g * h * h
      q.px = q.x
      q.py = q.y
      q.x = nx
      q.y = ny
    }
    // Thread doesn't fold: each point leans towards the middle of its neighbours.
    if (thread)
      for (let i = 1; i < N - 1; i++) {
        p[i].x += ((p[i - 1].x + p[i + 1].x) / 2 - p[i].x) * 0.16
        p[i].y += ((p[i - 1].y + p[i + 1].y) / 2 - p[i].y) * 0.16
      }
    // In a crowd nobody follows one string.
    const passes = awake.size > LAYERED ? 4 : 10
    for (let k = 0; k < passes; k++) {
      if (tied) (p[0].x = this.ax), (p[0].y = this.ay)
      if (held) (p[N - 1].x = this.x), (p[N - 1].y = this.y)
      for (let i = 1; i < N; i++) {
        const a = p[i - 1]
        const b = p[i]
        const dx = b.x - a.x
        const dy = b.y - a.y
        const d = Math.hypot(dx, dy) || 0.001
        // Pulled, it holds. Pushed together, it mostly just goes slack.
        const m = ((d - seg) / d) * (thread && d < seg ? 0.06 : 0.5)
        const fa = i === 1 && tied ? 0 : 1
        const fb = i === N - 1 && held ? 0 : 1
        const w = fa + fb === 1 ? 2 : 1
        a.x += dx * m * fa * w
        a.y += dy * m * fa * w
        b.x -= dx * m * fb * w
        b.y -= dy * m * fb * w
      }
    }
    if (tied) (p[0].x = this.ax), (p[0].y = this.ay)
    if (held) (p[N - 1].x = this.x), (p[N - 1].y = this.y)
  }
  private settleString(flat = false) {
    this.pts = Array.from({ length: N }, (_, i) => {
      const u = i / (N - 1)
      // Starts on the curve it will settle near, so nothing twitches on the first frame.
      const b = flat ? 0 : Math.sin(u * Math.PI) * 2.2
      const x = this.ax + (this.x - this.ax) * u + b
      const y = this.ay + (this.y - this.ay) * u + b * 0.4
      return { x, y, px: x, py: y }
    })
    if (!flat) for (let i = 0; i < 240; i++) this.string(STEP)
    this.pts.forEach((p) => ((p.px = p.x), (p.py = p.y)))
  }

  /** Little puffs, let go by the tie, drifting up the open side of the string and into the knot. They keep clear of the string the whole way. */
  private air() {
    const p = this.pts
    let d = ''
    // The side the string curves away from, so there's room for them and its shadow falls the other way.
    const lane = this.o.at[0] < 0 ? 1 : -1
    PUFFS.forEach(([start, out, size], j) => {
      const age = (this.t - this.from) / (BEAT * 1.25) - start
      if (age < 0) return
      const u = age % 1
      // Slow to leave, quicker as the balloon takes it in.
      const s = 0.1 + 0.86 * (0.55 * u + 0.45 * u * u)
      const k = Math.min(s, 1) * (N - 1)
      const i = Math.min(N - 2, Math.floor(k))
      const dx = p[i + 1].x - p[i].x
      const dy = p[i + 1].y - p[i].y
      const l = Math.hypot(dx, dy) || 1
      const r = r2(size * clamp(u / 0.28, 0, 1) * (1 - 0.3 * u) * clamp((1 - u) / 0.2, 0, 1))
      const off = lane * (2.3 + r + (out + 0.5 + Math.sin(this.t * 3 + j * 2.1) * 0.5) * (1 - s * s))
      const x = r2(p[i].x + dx * (k - i) - (dy / l) * off)
      const y = r2(p[i].y + dy * (k - i) + (dx / l) * off)
      d += `M${r2(x - r)} ${y}a${r} ${r} 0 1 0 ${r2(r * 2)} 0a${r} ${r} 0 1 0 ${r2(-r * 2)} 0Z`
    })
    return d
  }

  private curve(p: { x: number; y: number }[]) {
    const last = p.length - 1
    let d = `M${r2(p[0].x)} ${r2(p[0].y)}`
    for (let i = 0; i < last; i++) {
      const a = p[Math.max(0, i - 1)]
      const b = p[i]
      const c = p[i + 1]
      const e = p[Math.min(last, i + 2)]
      d += `C${r2(b.x + (c.x - a.x) / 6)} ${r2(b.y + (c.y - a.y) / 6)} ${r2(c.x - (e.x - b.x) / 6)} ${r2(c.y - (e.y - b.y) / 6)} ${r2(c.x)} ${r2(c.y)}`
    }
    return d
  }

  /** The string as it's drawn: every point eased towards its neighbours, so a tight bend stays round however big it is. Tied to nothing, it keeps a little of its curl. */
  private line() {
    let p: { x: number; y: number }[] = this.pts
    for (let k = this.o.picture ? 2 : 1; k; k--) p = p.map((c, i) => (i % (N - 1) ? { x: (p[i - 1].x + 2 * c.x + p[i + 1].x) / 4, y: (p[i - 1].y + 2 * c.y + p[i + 1].y) / 4 } : c))
    if (!this.loose) return p
    // Only once there's enough of it out to curl.
    const curl = 1.1 * Math.min(1, Math.hypot(p[N - 1].x - p[0].x, p[N - 1].y - p[0].y) / 12)
    return p.map((c, i) => ({ x: c.x + Math.sin((1 - i / (N - 1)) * 7.5) * curl, y: c.y }))
  }
  private one = false
  private whole(on: boolean) {
    const cords = this.o.picture!.cords!
    if (this.one === on || cords.length < 2) return
    this.one = on
    cords.forEach((c, i) => {
      if (i) c.parentElement!.style.visibility = on ? 'hidden' : ''
      else for (const e of [...c.parentElement!.children] as SVGPathElement[]) e.style.strokeDasharray = on ? e.dataset.twist ?? 'none' : ''
    })
  }
  /** The string, and the twist and the light drawn over it. */
  private lay(c: SVGPathElement, d: string) {
    for (const e of c.parentElement!.children) e.setAttribute('d', d)
  }
  private rebase() {
    this.base = { x: this.x, y: this.y, line: this.line() }
    this.look0 = ''
  }
  private draw() {
    const p = this.pts
    const line = this.line()
    const { q } = this
    // It runs on over the front of the knot, and in under where it's tied.
    // Drawn apart, the string lies on top of its balloon, so it stops at the wraps instead of crossing them.
    const up = (this.o.picture?.cords || !this.o.picture ? -1.35 : OFF) * Math.max(0, this.size)
    const lean = this.a + (this.o.picture?.tilt ?? 0)
    const tilt = (lean * Math.PI) / 180
    const d = this.curve(up ? [...line, { x: p[N - 1].x - Math.sin(tilt) * up, y: p[N - 1].y + Math.cos(tilt) * up }] : line)
    if (this.working && !this.o.reduced) q.air.setAttribute('d', this.air())
    if (!this.o.picture) q.case.setAttribute('d', d)
    // In lengths, only the first is drawn while it moves, whole: one path a frame and not three.
    const cords = this.o.picture?.cords
    if (!cords) q.cord.setAttribute('d', d)
    else if (awake.has(this)) {
      this.whole(true)
      this.lay(cords[0], d)
    } else {
      for (const c of cords) this.lay(c, d)
      this.whole(false)
    }
    const s = Math.max(0, this.size)
    if (this.disc) this.turned()
    // Let go or burst, it isn't one shape any more: drawn as it goes.
    const m = this.mode === 'flying' || this.mode === 'popped' ? undefined : this.mv
    if (!m) {
      if (this.mv && this.look0 !== 'free') {
        this.look0 = 'free'
        for (const e of [...this.mv.els, this.mv.face]) if (e) e.style.transform = 'none'
      }
      return this.paint(line, this.x, this.y, s, this.a, this.sq, clamp((1 - s) / 0.6, 0, 1))
    }
    // Painted once, at full size, and again only when its folds or its light would look different.
    const b = this.base!
    const slack = Math.round(clamp((1 - s) / 0.6, 0, 1) * 5) / 5
    const tip = Math.round(this.a / 4) * 4
    // Coming up, or on its way to a new tie, the string isn't where its shadow was painted.
    this.away = !m.face && (this.mode === 'landing' || !!this.carried || Math.hypot(this.x - b.x, this.y - b.y) > 6)
    const look = `${slack} ${tip} ${this.away}`
    if (look !== this.look0) {
      this.look0 = look
      this.paint(b.line, b.x, b.y, 1, 0, 0, slack, tip)
      // The string doesn't shrink with a limp balloon, but its shadow is in the balloon's box: scaled back up, or it hides behind the string.
      if (!m.face) q.cordCast.setAttribute('transform', `translate(${r2(b.x)} ${r2(b.y)}) scale(${r2(1 / (1 - 0.6 * slack))}) translate(${r2(-b.x)} ${r2(-b.y)})`)
      const at = (y: number) => `${r2(m.at[0] + b.x * m.k)}px ${r2(m.at[1] + y * m.k)}px`
      for (const e of m.els) e.style.transformOrigin = at(b.y)
      if (m.face) {
        m.face.style.transformOrigin = at(b.y - KNOT_Y)
        // Level comes from its box here, not from the drawing.
        q.mark.setAttribute('transform', `translate(${r2(b.x)} ${r2(b.y - KNOT_Y)})`)
        this.part = 1
      }
    }
    const to = `translate(${r2((this.x - b.x) * m.k)}px, ${r2((this.y - b.y) * m.k)}px) rotate(${r2(this.a)}deg) scale(${(s * (1 - this.sq * 0.8)).toFixed(4)}, ${(s * (1 + this.sq)).toFixed(4)})`
    for (const e of m.els) e.style.transform = to
    if (!m.face) return
    m.face.style.transform = `rotate(${r2(-this.a)}deg)`
    // Landing, its shadows part from it as it leaves the page.
    const near = this.mode === 'landing' ? clamp(Math.hypot(this.x, this.y) / 14, 0, 1) : 1
    const part = near < 1 ? r2(near / Math.max(s, 0.2)) : 1
    if (part !== this.part) {
      this.part = part
      q.cast.setAttribute('transform', `translate(${r2(b.x + 1.1 * part)} ${r2(b.y + 2.2 * part - KNOT_Y)})`)
      q.wide.setAttribute('transform', `translate(${r2(b.x + 4 * part)} ${r2(b.y + 8.5 * part - KNOT_Y)})`)
    }
    this.cordShadow(line, 4 * near, 8.5 * near, 0)
  }

  /** Part pin, part balloon: the flat disc clears off the rubber, the knot comes out from under it, and what hangs under it shows once it's off the corner. */
  private turned() {
    const { mv, disc, g } = this
    const b = this.base
    if (!mv || !disc || !b) return
    // The tie and the string show once the balloon is off them, however it turned round.
    const off = Math.hypot(this.x - this.ax, this.y - KNOT_Y - this.ay) - 14
    if (g === 1 && this.goal && off > 5) this.low = false
    const on = g < 1 || !this.goal
    const e = g * g * (3 - 2 * g)
    const [shade, body] = mv.els
    const [back, front] = [shade.nextElementSibling as SVGElement, body.nextElementSibling as SVGElement]
    const under = this.low ? String(r2(clamp(off / 5, 0, 1))) : ''
    disc.style.visibility = on ? 'visible' : 'hidden'
    disc.style.opacity = String(r2(1 - clamp((g - 0.1) / 0.6, 0, 1)))
    back.style.opacity = front.style.opacity = under
    shade.style.opacity = on ? String(r2(e)) : ''
    const [x, y] = [b.x, b.y - KNOT_Y]
    // The rubber is as wide as the pin. Only the knot isn't: it's let out from under it.
    this.svg.style.clipPath = on ? `circle(${r2(11.4 + 6 * e)}px at ${r2(x)}px ${r2(y)}px)` : ''
    if (!on) return
    disc.style.left = `${r2(x - 11)}px`
    disc.style.top = `${r2(y - 11)}px`
    disc.style.boxShadow = this.o.ring ?? ''
  }

  private cordShadow(line: { x: number; y: number }[], dx: number, dy: number, high: number) {
    const { q } = this
    // The string's shadow starts at the tie and parts from the string as it climbs, fading into the shadow of the knot.
    const free = clamp(high * 5, 0, 1)
    const lift = (c: { x: number; y: number }, i: number) => {
      const k = Math.max(free, i / (N - 1))
      return { x: c.x + dx * k, y: c.y + dy * k }
    }
    const end = lift(line[N - 1], N - 1)
    for (const [k, v] of [['x1', line[0].x], ['y1', line[0].y], ['x2', end.x], ['y2', end.y]] as const) q.fade.setAttribute(k, String(r2(v)))
    q.cordCast.setAttribute('d', this.curve(line.map(lift)))
    q.cordCast.style.opacity = this.away ? '0' : String(1 - high)
  }

  /** The balloon and its shadows, in this pose. */
  private paint(line: { x: number; y: number }[], x: number, y: number, s: number, a: number, sq: number, slack: number, tip = a) {
    const { q } = this
    const lean = a + (this.o.picture?.tilt ?? 0)
    // How far off the page it is: the shadow slides down, softens and thins as it climbs.
    const high = this.mode === 'flying' ? clamp((this.t - this.since) / 0.9, 0, 1) : 0
    if (high) {
      // Fades from a third of the way up, through a little blur, so there's no moment it stops being there.
      const u = clamp((this.t - this.since - 0.32) / (FLY - 0.32), 0, 1)
      const e = u * u * (3 - 2 * u)
      this.el.style.opacity = String(r2(1 - e))
      this.el.style.filter = e ? `blur(${r2(2.4 * e)}px)` : ''
    }
    const near = this.mode === 'landing' && !this.mv ? clamp(Math.hypot(x, y) / 14, 0, 1) : 1
    const sx = s * (1 - sq * 0.8)
    const sy = s * (1 + sq)
    const turn = `rotate(${r2(lean)}) scale(${r2(sx * 100) / 100} ${r2(sy * 100) / 100}) translate(0 ${-KNOT_Y})`
    for (const e of [q.body, q.knot]) e.setAttribute('transform', `translate(${r2(x)} ${r2(y)}) ${turn}`)
    // Two shadows, lit from the upper left like the highlight: a tight one that keeps the edge crisp, and a wide one that says how high it floats.
    const dx = 4 * near + 9 * high
    const dy = 8.5 * near + 26 * high
    q.cast.setAttribute('transform', `translate(${r2(x + 1.1 * near + 9 * high)} ${r2(y + 2.2 * near + 26 * high)}) ${turn}`)
    q.cast.style.opacity = String(s === 0 ? 0 : r2(0.3 * (1 - high)))
    q.wide.setAttribute('transform', `translate(${r2(x + dx)} ${r2(y + dy)}) ${turn}`)
    q.wide.style.opacity = String(s === 0 ? 0 : r2(0.42 * (1 - 0.8 * high)))
    this.cordShadow(line, dx, dy, high)
    // Limp, the folds run deep and far up; each breath of air pulls them smooth.
    const reach = r2(1 + 0.45 * slack)
    q.folds.setAttribute('transform', `translate(0 12.5) scale(${this.o.picture?.body ? 0.62 : 1} ${reach}) translate(0 -12.5)`)
    q.folds.style.opacity = String(r2(clamp(0.78 + 0.22 * slack - 3 * Math.max(0, s - 1) - 2 * sq, 0.35, 1)))
    // The light stays where it is while the balloon turns under it, so its reflection slides over the rubber. The numeral stays level.
    q.light.setAttribute('transform', `rotate(${r2(-tip * 1.7)})`)
    q.mark.setAttribute('transform', `${this.mv?.face ? `translate(${r2(x)} ${r2(y)}) ${turn} ` : ''}rotate(${r2(-tip)})`)
    if (this.mode === 'popped') {
      const f = this.t - this.since
      q.bits.style.opacity = String(clamp((0.62 - f) / 0.26, 0, 1))
      for (const e of [q.case, q.cord, q.cordCast]) e.style.opacity = String(clamp((0.6 - f) / 0.22, 0, 1))
      for (const b of this.shards) b.el.setAttribute('transform', `translate(${r2(b.x)} ${r2(b.y)}) rotate(${r2(b.r)}) scale(${b.el.dataset.s})`)
    }
  }
}

/**
 * Where the body rests for a tie at x, y in a page this wide: up and to the
 * right, clear of the element; to the left when the page ends there; and beside
 * the tie when there's no room above it.
 */
export function restFor(x: number, y: number, right: number): [number, number] {
  const u = clamp((50 - y) / 34, 0, 1)
  const out = 8 + 17 * u
  const dir = x + out + 14 > right ? -1 : 1
  return [Math.round(dir * out), Math.round(-32 + 33 * u)]
}
