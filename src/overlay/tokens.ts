// Overlay design tokens. Every colour is a CSS custom property so the theme is
// a variable swap on the overlay root (the pattern from linted's tokens.ts).

// ── Geometry (notch geometry is linted's) ────────────────────────────────────
export const NOTCH_H = 32
export const NOTCH_R = 16
export const EAR_W = 28
// The concave ear must start where the 16px top corner ends (32 − 16 = 16px up
// the side), so the convex corner and the concave flare share one vertical
// tangent and read as a single S-curve. linted's 21px ear started 5px inside
// the corner's curve and left a pinch and a kink at the join.
export const EAR_H = NOTCH_H - NOTCH_R
export const PANEL_GAP = 8
export const RAIL_W = 52
export const PANEL_W = { compact: 432, expanded: 640 } as const
/** The window the panel lives in: 8px clear on each side at any width. */
const room = () => (typeof document === 'undefined' ? Infinity : document.documentElement.clientWidth - 16)
export const fit = (w: number) => Math.min(w, room())
/** Two columns need 640px. Below that Expanded shows as Compact; the choice itself is kept. */
/** Expanded is off for v1: no button, no shortcut, saved choices open compact. */
export const EXPAND_ON = false
export const canExpand = () => EXPAND_ON && room() >= PANEL_W.expanded
/** Page width. Phones lay out an overflowing page wider than clientWidth; a desktop scrollbar doesn't count. */
export const pageW = () => (window.innerWidth - document.documentElement.clientWidth > 20 ? window.innerWidth : document.documentElement.clientWidth)
/** Collapsed notch widths. Messages size to their words, never under min. */
export const NOTCH_W = { min: 108, findings: 160 }

export const earMask = (cx: number) =>
  `radial-gradient(${EAR_W}px ${EAR_H}px at ${cx}px 0px, transparent calc(100% - 0.5px), black calc(100% + 0.5px))`

export const R = { panel: 22, popup: 16, row: 10, seg: 9, segInner: 7, chip: 14, highlight: 4 }

// ── Space ────────────────────────────────────────────────────────────────────
// Each step is a relationship, not a size to pick by eye. Closer means more
// related, and every level is at least 1.3x the one inside it.
export const SP = {
  /** A title and its detail. */
  line: 2,
  /** A label and the list it names; an icon and its word use 6. */
  label: 8,
  /** Siblings: buttons in a row, a row's own padding. */
  item: 8,
  /** Parts of one block; the panel's inset. */
  part: 12,
  /** Blocks inside a page or card. */
  block: 16,
  /** Sections. */
  section: 24,
}

// ── Colour ───────────────────────────────────────────────────────────────────
// The mono ramp is the only source of neutrals. Nothing in the overlay writes a
// grey, a white or a black of its own: it uses a role below, and every role is
// one of these ten, solid, or one of them at an opacity (tints and shadows:
// the ramp has no step between 800 and 900 for a dark hover).
export const MONO = {
  0: '#FFFFFF',
  100: '#FAFAFA',
  200: '#F7F7F7',
  300: '#F0F0F0',
  400: '#ECECEC',
  500: '#BFBFBF',
  600: '#999999',
  700: '#858585',
  800: '#525252',
  900: '#18181B',
} as const
/** A mono token at an opacity. */
export const tint = (c: string, pct: number) => `color-mix(in srgb, ${c} ${pct}%, transparent)`

export const C = {
  notch: 'var(--ov-panel)',
  panel: 'var(--ov-panel)',
  popup: 'var(--ov-panel)',
  hover: 'var(--ov-hover)',
  selected: 'var(--ov-selected)',
  hairline: 'var(--ov-hairline)',
  // Three text roles, all 4.5:1 or better. 700 only draws icons and edges.
  text: 'var(--ov-text)',
  text2: 'var(--ov-text2)',
  text3: 'var(--ov-text3)',
  icon: MONO[700],
  fill: 'var(--ov-fill)',
  fill2: 'var(--ov-fill2)',
  // The chosen segment, and the track of a switch that's off.
  raised: 'var(--ov-raised)',
  track: 'var(--ov-track)',
  // The one main action on a page, and anything that's on.
  primary: 'var(--ov-primary)',
  primaryHover: 'var(--ov-primary-hover)',
  onPrimary: 'var(--ov-on-primary)',
  shadow: 'var(--ov-shadow)',
  // Hue means status, and only in marks (pins, dots, the handle, a check) and
  // the Delete button. Never in text, links or surfaces.
  // Apple's system swatches, a set per theme (HUE below). Purple is Apple's Indigo.
  green: 'var(--ov-green)',
  red: 'var(--ov-red)',
  // Error pins and their dots: deeper than red, so a white numeral reads (4.65:1) and it stands clear of orange.
  error: 'var(--ov-error)',
  orange: 'var(--ov-orange)',
  purple: 'var(--ov-purple)',
  // Suggestions: a light yellow. Marks only; text on it is dark (onMark).
  yellow: 'var(--ov-yellow)',
  // Skill colours (picked per skill, for its pins and dots only): the Vivid set.
  cyan: 'var(--ov-cyan)',
  indigo: 'var(--ov-indigo)',
  magenta: 'var(--ov-magenta)',
  onHue: MONO[0],
}

// The notch and its tooltips are the panel's material, in both themes.
export const N = { text: C.text, text2: C.text2, text3: C.text3, idle: MONO[700], track: 'var(--ov-ring)' }
export const TIP_SHADOW = 'var(--ov-tip-shadow)'
/** Text that does something inside a line of text. The underline only shows on hover. */
export const LINK = { color: C.text, textDecorationLine: 'underline', textDecorationColor: 'transparent', textUnderlineOffset: 3 } as const

// Apple HIG system colours: Green, Red, Orange, Indigo (default contrast). Skill
// colours are the Vivid set (/options/skills, D): high chroma so pins hold up
// on busy, colourful pages, with hues kept clear of severity's red to yellow.
// --ov-cast is how light a balloon's coloured shadow is: on the dark panel it
// has to stay a shadow, not a glow.
const HUE = {
  light: '--ov-cast:.72; --ov-green:#34C759; --ov-red:#FF383C; --ov-error:#E5173A; --ov-orange:#FF8D28; --ov-purple:#6155F5; --ov-yellow:#FFD426; --ov-cyan:oklch(0.65 0.16 215); --ov-indigo:oklch(0.55 0.24 275); --ov-magenta:oklch(0.55 0.245 330);',
  dark: '--ov-cast:.4; --ov-green:#30D158; --ov-red:#FF4245; --ov-error:#E5173A; --ov-orange:#FF9230; --ov-purple:#6D7CFF; --ov-yellow:#FFE16B; --ov-cyan:oklch(0.75 0.15 215); --ov-indigo:oklch(0.66 0.22 275); --ov-magenta:oklch(0.7 0.23 330);',
}
// Readable versions of each hue, checked to WCAG AA (4.5:1) on the panel:
// --ov-on-X is the numeral on a pin or dot of that hue (dark, except on the
// light theme's Indigo, Vivid indigo and Vivid magenta, where white reads better), and --ov-X-ink is the hue as text, mixed
// toward the ink only as far as it needs (light yellow most, dark not at all).
const INK_MIX = { light: { green: 60, red: 75, error: 75, orange: 60, purple: 75, yellow: 45, cyan: 60, indigo: 75, magenta: 75 }, dark: { green: 75, red: 75, error: 55, orange: 75, purple: 75, yellow: 75, cyan: 75, indigo: 75, magenta: 75 } }
const readable = (t: 'light' | 'dark') =>
  Object.entries(INK_MIX[t])
    .map(([h, p]) => `--ov-on-${h}:${h === 'error' || (t === 'light' && (h === 'purple' || h === 'indigo' || h === 'magenta')) ? MONO[0] : MONO[900]}; --ov-${h}-ink:color-mix(in srgb, var(--ov-${h}) ${p}%, ${t === 'light' ? MONO[900] : MONO[0]});`)
    .join(' ')
HUE.light += readable('light')
HUE.dark += readable('dark')
/** The numeral colour on a mark of this hue. */
export const onMark = (hue: string) => (/^var\(--ov-[a-z]+\)$/.test(hue) ? hue.replace('var(--ov-', 'var(--ov-on-') : C.onHue)
/** This hue as readable text on the panel. Only hues have an ink: anything else (the text colour itself) is used as it is. */
export const inkOf = (hue: string) => {
  const name = /^var\(--ov-([a-z]+)\)$/.exec(hue)?.[1]
  return name && name in INK_MIX.light ? `var(--ov-${name}-ink)` : hue
}

// ── Elevation ────────────────────────────────────────────────────────────────
// Florian Kiem's Smooth Shadow scale (shadow.floriankiem.com, MIT): five soft
// layers at 1–7%, and the 1px edge folded in as the last layer, so a surface
// never has a border and a shadow drawn side by side. The edge is black 5% in
// light and white 18% in dark: it paints on the page behind the surface, so a
// dark surface needs a brighter one to show at all.
const LAYERS = {
  sm: [[18, 47, 0, 3], [7.5, 19, 0, 2], [4, 10.5, 0, 2], [2.3, 5.8, 0, 1], [1.2, 3.1, 0, 1], [0.5, 1.3, 0, 1]],
  md: [[17.54, 23.39, 0, 4], [9.4, 12.5, 0, 3], [5.25, 7, 0, 2], [2.79, 3.72, -2, 1], [1.16, 1.5, 0, 1]],
  lg: [[25, 50, 0, 5], [12, 24, 0, 4], [6, 12, 0, 3], [3, 6, 0, 2], [1.5, 3, 0, 2]],
  xl: [[40, 80, 0, 6], [20, 40, 0, 5], [10, 20, 0, 4], [5, 10, 0, 3], [2, 4, 0, 2]],
} as const
/** One step of the scale in the mono ink, with or without the edge. */
export const smooth = (size: keyof typeof LAYERS, edge = true) =>
  LAYERS[size].map(([y, b, sp, a]) => `0 ${y}px ${b}px ${sp}px ${tint(MONO[900], a)}`).join(',') + (edge ? ',0 0 0 1px var(--ov-edge)' : '')
/** Round pins sit on the page itself: the white ring carries the edge, the scale's sm step the lift. */
export const PIN_SHADOW = smooth('sm', false)
const ELEVATION = `
  --ov-shadow:${smooth('xl')};
  --ov-pop-shadow:${smooth('lg')};
  --ov-tip-shadow:${smooth('md')};
`

const DARK = `
  ${HUE.dark}
  --ov-panel:${MONO[900]};
  --ov-hover:${tint(MONO[0], 5)}; --ov-selected:${tint(MONO[0], 9)}; --ov-hairline:${tint(MONO[0], 8)};
  --ov-text:${MONO[0]}; --ov-text2:${MONO[500]}; --ov-text3:${MONO[600]};
  --ov-fill:${tint(MONO[0], 8)}; --ov-fill2:${tint(MONO[0], 14)}; --ov-raised:${tint(MONO[0], 14)}; --ov-track:${MONO[800]};
  --ov-primary:${MONO[0]}; --ov-primary-hover:${MONO[400]}; --ov-on-primary:${MONO[900]};
  --ov-glass:${tint(MONO[0], 7)}; --ov-glass-edge:${tint(MONO[0], 10)}; --ov-glass-on:${tint(MONO[0], 20)};
  ${ELEVATION}
  --ov-ring:${MONO[800]}; --ov-edge:${tint(MONO[0], 18)}; --ov-notch-shadow:drop-shadow(0 0 .5px ${MONO[700]}) drop-shadow(0 0 4px ${tint(MONO[900], 4)}) drop-shadow(0 0 24px ${tint(MONO[900], 6)});
`
const LIGHT = `
  ${HUE.light}
  --ov-panel:${MONO[0]};
  --ov-hover:${MONO[200]}; --ov-selected:${MONO[300]}; --ov-hairline:${MONO[400]};
  --ov-text:${MONO[900]}; --ov-text2:${MONO[800]}; --ov-text3:${MONO[800]};
  --ov-fill:${MONO[300]}; --ov-fill2:${MONO[400]}; --ov-raised:${MONO[0]}; --ov-track:${MONO[500]};
  --ov-primary:${MONO[900]}; --ov-primary-hover:${MONO[800]}; --ov-on-primary:${MONO[0]};
  --ov-glass:${tint(MONO[900], 6)}; --ov-glass-edge:${tint(MONO[900], 10)}; --ov-glass-on:${MONO[0]};
  ${ELEVATION}
  --ov-ring:${MONO[400]}; --ov-edge:${tint(MONO[900], 5)}; --ov-notch-shadow:drop-shadow(0 0 .5px ${MONO[700]}) drop-shadow(0 0 4px ${tint(MONO[900], 4)}) drop-shadow(0 0 24px ${tint(MONO[900], 6)});
`
export function themeCSS(theme: 'auto' | 'dark' | 'light') {
  const sel = '[data-overlay-root]'
  if (theme === 'dark') return `${sel}{${DARK}}`
  if (theme === 'light') return `${sel}{${LIGHT}}`
  return `${sel}{${DARK}} @media (prefers-color-scheme: light){${sel}{${LIGHT}}}`
}

// ── Type ─────────────────────────────────────────────────────────────────────
export const FONT = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
// One size, one weight, one line height for every word in the overlay.
// Hierarchy comes from colour (t1 → t40) and spacing, never a second size or
// a bolder cut. The only exceptions are numerals inside fixed shapes (pin 11,
// row dot 10, rail badge 9), which are marks sized to fit.
export const FONT_SIZE = 13
export const FONT_WEIGHT = 500
export const LINE = '18px'
const TYPE = { fontSize: FONT_SIZE, lineHeight: LINE, fontWeight: FONT_WEIGHT } as const
export const T = { body: TYPE, control: TYPE, meta: TYPE }
export const TAB = { fontVariantNumeric: 'tabular-nums' as const }

// ── Motion ───────────────────────────────────────────────────────────────────
// Prototype debug: ?slow=10 plays every overlay motion at 0.1x. CSS animations
// and transitions are slowed by Overlay through the Web Animations API; JS
// timers that wait on a motion use these scaled values.
/**
 * Review frames: /?frame=1&state=<id>&theme=light|dark opens straight into one
 * state and holds it (no timers clear it), without reading or saving prefs.
 */
const QS = typeof window === 'undefined' ? null : new URLSearchParams(window.location.search)
export const FRAME = !!QS?.has('frame')
/** ?first: as if this browser had never seen Balloon. */
export const FIRST = !!QS?.has('first')
export const FRAME_STATE = QS?.get('state') ?? null
export const FRAME_THEME = QS?.get('theme') === 'dark' ? 'dark' : QS?.get('theme') === 'light' ? 'light' : null
export const SLOW = typeof window === 'undefined' ? 1 : Math.max(1, Number(new URLSearchParams(window.location.search).get('slow')) || 1)
export const EASE_POP = 'cubic-bezier(0.34,1.56,0.64,1)'
export const EASE_PIN = 'cubic-bezier(0.22,1,0.36,1)'
// The iamnoman notch's container spring (stiffness 400, damping 30, ζ 0.75):
// settles in 400ms with a 2.8% overshoot. Written as linear() so it runs as a
// CSS transition (one curve for notch width, panel width and height, and
// slow motion still applies).
export const SPRING = 'linear(0, 0.018, 0.0652, 0.1322, 0.2117, 0.2977, 0.3856, 0.4718, 0.5539, 0.63, 0.6992, 0.7607, 0.8146, 0.8609, 0.9, 0.9324, 0.9587, 0.9796, 0.9959, 1.008, 1.0168, 1.0227, 1.0262, 1.028, 1.0283, 1.0276, 1.0261, 1.0241, 1.0218, 1.0194, 1.0169, 1.0145, 1.0122, 1.01, 1.0081, 1.0064, 1.005, 1.0037, 1.0026, 1.0017, 1)'
export const SPRING_MS = 400
// One strong ease-out for everything that enters, leaves or answers a press:
// fast off the mark, long soft landing (Emil Kowalski's ease-out).
export const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)'
/** Strong ease-in-out: for things moving on screen (a width, a knob, a highlight). */
export const EIO = 'cubic-bezier(0.77, 0, 0.175, 1)'
/** The iOS drawer curve (Ionic): the panel opening out of the notch. */
export const DRAWER = 'cubic-bezier(0.32, 0.72, 0, 1)'
/**
 * How far anything entering or leaving may move. It only hints at a direction:
 * opacity and blur do the work. Scales are kept to the same few pixels.
 * (Containers are different: the notch and panel still morph to their size.)
 */
export const SHIFT = 3
/** Add to a button's own transition list so its press (scale .97) still eases. */
export const PRESS = `scale 160ms ${EASE_OUT}`
/** Reduce Motion: fades stay (about 150ms), anything that travels, grows or blurs goes. Read live. */
export const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
export const M = {
  // Container morphs (notch width, panel width / left / height): the spring.
  morph: `400ms ${SPRING}`,
  morphMs: 400,
  popupInMs: 150,
  popupOutMs: 100,
  // A width or a highlight moving on screen.
  resize: `250ms ${EIO}`,
  resizeMs: 250,
  tooltip: '135ms',
  tickerMs: 150, // iamnoman pill crossfade
  sectionMs: 120,
  labelDelayMs: 80,
  tickerEvery: 2500,
  // A new row: settles in 220ms, its highlight fades over 1s.
  freshMs: 1000,
  railTipDelay: 400 * SLOW,
  // Page cross-over: out 120, in 200 with no wait, on the strong ease-out; a hint of travel on push/back.
  pageOutMs: 120,
  pageInMs: 200,
  pageTravel: SHIFT,
  // Height between pages: the Rover housing's 270ms tween.
  pageH: `400ms ${SPRING}`,
  // Panel open/close: the housing and the notch's width move together.
  // Open 300ms on DRAWER; close 180ms on the ease-out. Keyboard: no motion.
  panelInMs: 300,
  panelOutMs: 180,
  pillIn: '180ms',
  pillInDelay: '0ms',
  pillOut: '120ms',
}
export const SEV_COLOR = { error: C.error, warning: C.orange, suggestion: C.yellow } as const
/** Text on a filled mark: light yellow is too light for white. */
/** The swatches a skill can pick, in order. */
export const SKILL_HUE = { cyan: C.cyan, indigo: C.indigo, magenta: C.magenta } as const
/** A finding's node colour: its skill's colour if it has one, else its severity's. */
// Picked per skill name, so copies of a skill in other folders share it.
export const nodeColor = (f: { severity: keyof typeof SEV_COLOR; sourceName: string }, colors: Partial<Record<string, keyof typeof SKILL_HUE>>) => {
  const c = colors[f.sourceName]
  return c ? SKILL_HUE[c] : SEV_COLOR[f.severity]
}

export const Z = 99_990

// Global keyframes and resets for overlay chrome.
export const GLOBAL_CSS = `
[data-overlay-root], [data-overlay-root] * { box-sizing: border-box; }
[data-overlay-root] { color: var(--ov-text); font-family: ${FONT}; font-size: 13px; line-height: 18px; font-weight: 500; -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale;
  /* No faux bold or italic, kerning and optical sizes on, no mobile text inflation. */
  font-synthesis: none; font-kerning: normal; font-optical-sizing: auto; -webkit-text-size-adjust: 100%; text-size-adjust: 100%;
  /* Wrapped lines avoid a lone last word; a long path or selector breaks rather than overflows. */
  text-wrap-style: pretty; overflow-wrap: break-word; }
/* An empty screen sits centred in the space its page has: the scroll area and
   the list it's in become columns only while one shows. */
[data-scroll]:has([data-empty]), [data-scroll]:has([data-empty]) > :has([data-empty]) { display: flex; flex-direction: column; }
[data-scroll]:has([data-empty]) > :has([data-empty]) { flex: 1 0 auto; }
/* Fields take the overlay's type, not the browser's. */
[data-overlay-root] :is(input, textarea, select) { font: inherit; color: inherit; letter-spacing: inherit; }
[data-overlay-root] b, [data-overlay-root] strong { font-weight: inherit; }
[data-overlay-root] code { font-family: inherit; }
/* Every press answers: buttons press in to 97% (under 3px a side up to
   200px wide) on a 160ms ease-out, both ways; rows darken. The notch itself
   stays put when clicked. */
[data-overlay-root] button:active:not(:disabled):not([data-overlay-pin]) { scale: .97; }
/* Full-width folder headers darken like rows instead: 97% would move them 5px a side. */
[data-overlay-root] [data-group]:active:not(:disabled) { scale: none; }
/* Zero specificity: a button with its own transitions lists scale itself (PRESS). */
:where([data-overlay-root] button:not([data-overlay-pin])) { transition: scale 160ms ${EASE_OUT}; }
[data-row][role='button']:active, [data-finding-row]:active { background: var(--ov-fill2) !important; transition: none !important; }
/* Small controls keep their look but take a 28px-tall click (HIG default for macOS). */
[data-overlay-root] [data-hit] { position: relative; }
[data-overlay-root] [data-hit]::after { content: ''; position: absolute; left: -6px; right: -6px; top: 50%; height: 28px; transform: translateY(-50%); }
[data-overlay-root] button { font: inherit; color: inherit; border: 0; background: none; padding: 0; margin: 0; cursor: pointer; }
[data-overlay-root] button:focus-visible, [data-overlay-root] input:focus-visible { outline: 2px solid ${MONO[700]}; outline-offset: 1px; }
[data-overlay-root] [tabindex]:focus-visible { outline: 2px solid ${MONO[700]}; outline-offset: -2px; }
[data-overlay-root] label:has(input:focus-visible) > [data-box] { outline: 2px solid ${MONO[700]}; outline-offset: 2px; }
/* Glass, from the Glaze SDK (@glaze/core .bg-glass / .bg-glass-accent). Where
   WebKit offers Apple's glass material (Glaze's own windows) buttons use it;
   everywhere else, Glaze's fallback: a 6-7% tint and a 10% edge. The edge is an
   inset shadow, not a border, so no button changes size. Glaze's 24px backdrop
   blur is left out: every button sits on a solid surface, where it blurs
   nothing, and Glaze's guide warns against it inside height-animating panels. */
[data-glass=''] { box-shadow: inset 0 0 0 1px var(--ov-glass-edge); }
@supports (-apple-visual-effect: -apple-system-glass-material) {
  [data-overlay-root][data-overlay-root] { --ov-glass: transparent; } /* beats the theme block */
  [data-glass] { -apple-visual-effect: -apple-system-glass-material; box-shadow: none; }
}
[data-overlay-root] ::selection { background: var(--ov-fill2); }
/* A page title and what follows it: its description sits close, its first section one part away. */
[data-head] { margin-bottom: ${SP.part}px; }
[data-head]:has(+ [data-desc]) { margin-bottom: 0; }
[data-label] { margin: ${SP.section}px ${SP.item}px ${SP.label}px; }
/* Folds keep their margins in, so the gaps that used to collapse into each other are taken off here. */
[data-fold] > [data-label] { margin-top: ${SP.section - SP.line}px; }
[data-head] + [data-label], [data-head] + div > [data-label]:first-child, [data-head] + [data-group] > [data-label] { margin-top: ${SP.label}px; }
[data-head] + [data-fold] > [data-label]:first-child, [data-head] + [data-scanning] + [data-fold] > [data-label]:first-child { margin-top: 0; }
/* Rows. The divider belongs to the row below it; a hovered row hides the one
   above and the one under, so its highlight never has a line on its edge. */
[data-row] { position: relative; transition: background .12s ease; }
[data-row='line']::before { content: ''; position: absolute; left: 8px; right: 8px; top: -1px; height: 1px; background: var(--ov-hairline); transition: opacity .12s ease; pointer-events: none; }
[data-row][role='button']:focus-visible::before, [data-row][role='button']:focus-visible + [data-row]::before { opacity: 0; }
/* Rows wrapped to fold in and out ([data-fold]) still hide the line under a focused row. */
[data-fold]:has(> [data-row][role='button']:focus-visible) + [data-fold] > [data-row]::before { opacity: 0; }
/* A checkbox row is clickable edge to edge, like the highlight says. */
[data-row] > label { align-self: stretch; margin: -8px; padding: 8px; }
[data-overlay-root] [data-half]:focus-visible { outline-offset: -2px; }
[data-overlay-pin] > [data-hit-pin] { position: absolute; inset: -3px; border-radius: 50%; }
[data-half] { transition: background .12s ease; }
[data-split] > [data-divider] { transition: opacity .12s ease; }
/* Hover only where there is one: on touch a tap would leave these stuck on. */
@media (hover: hover) and (pointer: fine) {
  [data-row][role='button']:hover, [data-row]:has(> label > input:enabled):hover { background: var(--ov-hover); }
  [data-row][role='button']:hover::before, [data-row]:has(> label > input:enabled):hover::before,
  [data-row][role='button']:hover + [data-row]::before, [data-row]:has(> label > input:enabled):hover + [data-row]::before { opacity: 0; }
  [data-fold]:has(> [data-row][role='button']:hover) + [data-fold] > [data-row]::before { opacity: 0; }
  /* Anything you can press answers a hover. Inline colours need the !important. */
  [data-overlay-root] [data-hit]:not([role='switch']):not(:disabled):hover, [data-seg]:not([aria-checked='true']):hover, [data-group]:hover > div { color: var(--ov-text) !important; }
  [data-overlay-root] button[style*='underline']:hover { text-decoration-color: var(--ov-text3) !important; }
  [data-run] > button { transition: background .12s ease, color .12s ease, scale 160ms ${EASE_OUT} !important; }
  [data-row]:hover [data-run] > button:enabled, [data-run] > button:focus-visible { background: var(--ov-fill) !important; color: var(--ov-text) !important; }
  /* Rail icons draw a 1px line: 1.5 in the 24-unit grid at 16px. */
  [data-rail] svg [stroke-width] { stroke-width: 1.5; }
  [data-stop] { border-radius: 50%; }
  [data-stop]:hover { background: var(--ov-ring); }
  [data-rail]:not([aria-current]):hover { background: var(--ov-hover) !important; color: var(--ov-text) !important; }
  [data-half]:hover { background: var(--ov-fill2); }
  [data-split]:hover > [data-divider] { opacity: 0; }
}
/* Interface text doesn't select. Fields do, and text that's there to be copied sets its own. */
[data-overlay-root] { -webkit-user-select: none; user-select: none; }
[data-overlay-root] :is(input, textarea) { -webkit-user-select: text; user-select: text; }
[data-overlay-root] :is(input, textarea)::placeholder { color: var(--ov-text3); opacity: 1; }
/* No scrollbars (as in the iamnoman notch): scroll areas fade their edges
   when there's more past them, so a bar or a reserved gutter is never drawn. */
[data-overlay-root] * { scrollbar-width: none; }
[data-overlay-root] ::-webkit-scrollbar { display: none; }
/* The hovered row's round pin: a ring grows out and fades. */
@keyframes ov-pulse { from { transform: scale(1); opacity: 1 } to { transform: scale(1.45); opacity: 0 } }
@keyframes ov-spin { to { transform: rotate(360deg) } }
@keyframes ov-fill {
  0% { transform: scale(.4); animation-timing-function: cubic-bezier(.3,0,.2,1) }
  34% { transform: scale(.74); animation-timing-function: ease-in-out }
  44% { transform: scale(.7); animation-timing-function: cubic-bezier(.3,0,.2,1) }
  76% { transform: scale(1) }
  84% { transform: scale(1); animation-timing-function: cubic-bezier(.5,0,.3,1) }
  100% { transform: scale(.4) }
}
/* An empty screen's popped balloon: the pieces fly out from its middle. */
@keyframes ov-burst { from { opacity: 0; transform: translate(var(--bx), var(--by)) scale(.4) } 25% { opacity: 1 } to { opacity: 1; transform: none } }
@keyframes ov-card-in { from { opacity: 0; transform: translateY(6px) scale(.97) } to { opacity: 1; transform: none } }
@keyframes ov-mark { from { opacity: 0 } 11% { opacity: 1 } 45% { opacity: 1 } to { opacity: 0 } }
/* Two gusts and their echoes, sampled from a damped swing: it leaves rest and comes back to it with no jump, so it can loop or stop. */
@keyframes ov-breeze-a { 0% { transform: rotate(0.00deg) } 2.5% { transform: rotate(0.86deg) } 5% { transform: rotate(2.47deg) } 7.5% { transform: rotate(3.85deg) } 10% { transform: rotate(4.42deg) } 12.5% { transform: rotate(4.07deg) } 15% { transform: rotate(3.03deg) } 17.5% { transform: rotate(1.69deg) } 20% { transform: rotate(0.44deg) } 22.5% { transform: rotate(-0.42deg) } 25% { transform: rotate(-0.77deg) } 27.5% { transform: rotate(-0.66deg) } 30% { transform: rotate(-0.22deg) } 32.5% { transform: rotate(0.35deg) } 35% { transform: rotate(0.87deg) } 37.5% { transform: rotate(1.21deg) } 40% { transform: rotate(1.51deg) } 42.5% { transform: rotate(2.36deg) } 45% { transform: rotate(3.20deg) } 47.5% { transform: rotate(3.57deg) } 50% { transform: rotate(3.31deg) } 52.5% { transform: rotate(2.53deg) } 55% { transform: rotate(1.52deg) } 57.5% { transform: rotate(0.55deg) } 60% { transform: rotate(-0.14deg) } 62.5% { transform: rotate(-0.46deg) } 65% { transform: rotate(-0.41deg) } 67.5% { transform: rotate(-0.11deg) } 70% { transform: rotate(0.31deg) } 72.5% { transform: rotate(0.71deg) } 75% { transform: rotate(0.98deg) } 77.5% { transform: rotate(1.07deg) } 80% { transform: rotate(0.97deg) } 82.5% { transform: rotate(0.70deg) } 85% { transform: rotate(0.40deg) } 87.5% { transform: rotate(0.16deg) } 90% { transform: rotate(0.02deg) } 92.5% { transform: rotate(-0.02deg) } 95% { transform: rotate(-0.01deg) } 97.5% { transform: rotate(-0.00deg) } 100% { transform: rotate(0.00deg) } }
@keyframes ov-breeze-a-lean { 0% { transform: rotate(-0.00deg) } 2.5% { transform: rotate(-0.20deg) } 5% { transform: rotate(-1.17deg) } 7.5% { transform: rotate(-2.28deg) } 10% { transform: rotate(-2.99deg) } 12.5% { transform: rotate(-3.04deg) } 15% { transform: rotate(-2.51deg) } 17.5% { transform: rotate(-1.64deg) } 20% { transform: rotate(-0.70deg) } 22.5% { transform: rotate(0.04deg) } 25% { transform: rotate(0.47deg) } 27.5% { transform: rotate(0.53deg) } 30% { transform: rotate(0.32deg) } 32.5% { transform: rotate(-0.05deg) } 35% { transform: rotate(-0.44deg) } 37.5% { transform: rotate(-0.75deg) } 40% { transform: rotate(-0.91deg) } 42.5% { transform: rotate(-1.34deg) } 45% { transform: rotate(-1.98deg) } 47.5% { transform: rotate(-2.43deg) } 50% { transform: rotate(-2.46deg) } 52.5% { transform: rotate(-2.07deg) } 55% { transform: rotate(-1.41deg) } 57.5% { transform: rotate(-0.69deg) } 60% { transform: rotate(-0.10deg) } 62.5% { transform: rotate(0.25deg) } 65% { transform: rotate(0.33deg) } 67.5% { transform: rotate(0.19deg) } 70% { transform: rotate(-0.07deg) } 72.5% { transform: rotate(-0.37deg) } 75% { transform: rotate(-0.61deg) } 77.5% { transform: rotate(-0.74deg) } 80% { transform: rotate(-0.73deg) } 82.5% { transform: rotate(-0.59deg) } 85% { transform: rotate(-0.38deg) } 87.5% { transform: rotate(-0.18deg) } 90% { transform: rotate(-0.05deg) } 92.5% { transform: rotate(0.01deg) } 95% { transform: rotate(0.01deg) } 97.5% { transform: rotate(0.00deg) } 100% { transform: rotate(0.00deg) } }
@keyframes ov-breeze-b { 0% { transform: rotate(0.00deg) } 2.5% { transform: rotate(0.91deg) } 5% { transform: rotate(3.17deg) } 7.5% { transform: rotate(5.16deg) } 10% { transform: rotate(5.78deg) } 12.5% { transform: rotate(4.85deg) } 15% { transform: rotate(2.92deg) } 17.5% { transform: rotate(0.85deg) } 20% { transform: rotate(-0.64deg) } 22.5% { transform: rotate(-1.17deg) } 25% { transform: rotate(-0.79deg) } 27.5% { transform: rotate(0.16deg) } 30% { transform: rotate(1.21deg) } 32.5% { transform: rotate(1.98deg) } 35% { transform: rotate(2.23deg) } 37.5% { transform: rotate(1.98deg) } 40% { transform: rotate(1.50deg) } 42.5% { transform: rotate(2.04deg) } 45% { transform: rotate(3.07deg) } 47.5% { transform: rotate(3.70deg) } 50% { transform: rotate(3.52deg) } 52.5% { transform: rotate(2.63deg) } 55% { transform: rotate(1.44deg) } 57.5% { transform: rotate(0.41deg) } 60% { transform: rotate(-0.14deg) } 62.5% { transform: rotate(-0.16deg) } 65% { transform: rotate(0.23deg) } 67.5% { transform: rotate(0.79deg) } 70% { transform: rotate(1.27deg) } 72.5% { transform: rotate(1.50deg) } 75% { transform: rotate(1.43deg) } 77.5% { transform: rotate(1.12deg) } 80% { transform: rotate(0.68deg) } 82.5% { transform: rotate(0.27deg) } 85% { transform: rotate(0.03deg) } 87.5% { transform: rotate(-0.04deg) } 90% { transform: rotate(-0.01deg) } 92.5% { transform: rotate(0.03deg) } 95% { transform: rotate(0.04deg) } 97.5% { transform: rotate(0.01deg) } 100% { transform: rotate(0.00deg) } }
@keyframes ov-breeze-b-lean { 0% { transform: rotate(-0.00deg) } 2.5% { transform: rotate(-0.14deg) } 5% { transform: rotate(-1.42deg) } 7.5% { transform: rotate(-3.03deg) } 10% { transform: rotate(-3.98deg) } 12.5% { transform: rotate(-3.82deg) } 15% { transform: rotate(-2.74deg) } 17.5% { transform: rotate(-1.26deg) } 20% { transform: rotate(0.02deg) } 22.5% { transform: rotate(0.73deg) } 25% { transform: rotate(0.75deg) } 27.5% { transform: rotate(0.23deg) } 30% { transform: rotate(-0.51deg) } 32.5% { transform: rotate(-1.17deg) } 35% { transform: rotate(-1.52deg) } 37.5% { transform: rotate(-1.51deg) } 40% { transform: rotate(-1.18deg) } 42.5% { transform: rotate(-1.16deg) } 45% { transform: rotate(-1.81deg) } 47.5% { transform: rotate(-2.44deg) } 50% { transform: rotate(-2.60deg) } 52.5% { transform: rotate(-2.19deg) } 55% { transform: rotate(-1.41deg) } 57.5% { transform: rotate(-0.60deg) } 60% { transform: rotate(-0.04deg) } 62.5% { transform: rotate(0.15deg) } 65% { transform: rotate(-0.01deg) } 67.5% { transform: rotate(-0.36deg) } 70% { transform: rotate(-0.75deg) } 72.5% { transform: rotate(-1.00deg) } 75% { transform: rotate(-1.05deg) } 77.5% { transform: rotate(-0.90deg) } 80% { transform: rotate(-0.63deg) } 82.5% { transform: rotate(-0.32deg) } 85% { transform: rotate(-0.08deg) } 87.5% { transform: rotate(0.02deg) } 90% { transform: rotate(0.02deg) } 92.5% { transform: rotate(-0.01deg) } 95% { transform: rotate(-0.03deg) } 97.5% { transform: rotate(-0.02deg) } 100% { transform: rotate(0.00deg) } }
/* A loose balloon: it wanders over, thinks better of it and wanders back, its string trailing. Starts and ends at rest. */
@keyframes ov-drift { 0% { transform: translate(0.00px, -0.00px) } 2.5% { transform: translate(-0.07px, -0.12px) } 5% { transform: translate(-0.26px, -0.49px) } 7.5% { transform: translate(-0.54px, -1.10px) } 10% { transform: translate(-0.87px, -1.91px) } 12.5% { transform: translate(-1.18px, -2.87px) } 15% { transform: translate(-1.42px, -3.88px) } 17.5% { transform: translate(-1.51px, -4.78px) } 20% { transform: translate(-1.41px, -5.46px) } 22.5% { transform: translate(-1.08px, -5.80px) } 25% { transform: translate(-0.50px, -5.75px) } 27.5% { transform: translate(0.33px, -5.35px) } 30% { transform: translate(1.37px, -4.71px) } 32.5% { transform: translate(2.57px, -3.98px) } 35% { transform: translate(3.87px, -3.33px) } 37.5% { transform: translate(5.18px, -2.88px) } 40% { transform: translate(6.41px, -2.66px) } 42.5% { transform: translate(7.48px, -2.67px) } 45% { transform: translate(8.30px, -2.80px) } 47.5% { transform: translate(8.82px, -2.94px) } 50% { transform: translate(9.00px, -3.00px) } 52.5% { transform: translate(8.82px, -2.94px) } 55% { transform: translate(8.30px, -2.80px) } 57.5% { transform: translate(7.48px, -2.67px) } 60% { transform: translate(6.41px, -2.66px) } 62.5% { transform: translate(5.18px, -2.88px) } 65% { transform: translate(3.87px, -3.33px) } 67.5% { transform: translate(2.57px, -3.98px) } 70% { transform: translate(1.37px, -4.71px) } 72.5% { transform: translate(0.33px, -5.35px) } 75% { transform: translate(-0.50px, -5.75px) } 77.5% { transform: translate(-1.08px, -5.80px) } 80% { transform: translate(-1.41px, -5.46px) } 82.5% { transform: translate(-1.51px, -4.78px) } 85% { transform: translate(-1.42px, -3.88px) } 87.5% { transform: translate(-1.18px, -2.88px) } 90% { transform: translate(-0.87px, -1.91px) } 92.5% { transform: translate(-0.54px, -1.10px) } 95% { transform: translate(-0.26px, -0.49px) } 97.5% { transform: translate(-0.07px, -0.12px) } 100% { transform: translate(0.00px, -0.00px) } }
@keyframes ov-drift-lean { 0% { transform: rotate(-0.00deg) } 2.5% { transform: rotate(-0.02deg) } 5% { transform: rotate(-0.12deg) } 7.5% { transform: rotate(-0.28deg) } 10% { transform: rotate(-0.45deg) } 12.5% { transform: rotate(-0.56deg) } 15% { transform: rotate(-0.57deg) } 17.5% { transform: rotate(-0.46deg) } 20% { transform: rotate(-0.24deg) } 22.5% { transform: rotate(0.09deg) } 25% { transform: rotate(0.50deg) } 27.5% { transform: rotate(0.95deg) } 30% { transform: rotate(1.40deg) } 32.5% { transform: rotate(1.82deg) } 35% { transform: rotate(2.15deg) } 37.5% { transform: rotate(2.36deg) } 40% { transform: rotate(2.42deg) } 42.5% { transform: rotate(2.33deg) } 45% { transform: rotate(2.07deg) } 47.5% { transform: rotate(1.66deg) } 50% { transform: rotate(1.13deg) } 52.5% { transform: rotate(0.51deg) } 55% { transform: rotate(-0.14deg) } 57.5% { transform: rotate(-0.79deg) } 60% { transform: rotate(-1.37deg) } 62.5% { transform: rotate(-1.85deg) } 65% { transform: rotate(-2.20deg) } 67.5% { transform: rotate(-2.40deg) } 70% { transform: rotate(-2.43deg) } 72.5% { transform: rotate(-2.30deg) } 75% { transform: rotate(-2.03deg) } 77.5% { transform: rotate(-1.66deg) } 80% { transform: rotate(-1.22deg) } 82.5% { transform: rotate(-0.76deg) } 85% { transform: rotate(-0.32deg) } 87.5% { transform: rotate(0.07deg) } 90% { transform: rotate(0.36deg) } 92.5% { transform: rotate(0.46deg) } 95% { transform: rotate(0.30deg) } 97.5% { transform: rotate(0.09deg) } 100% { transform: rotate(0.00deg) } }
@keyframes ov-drift-1 { 0% { transform: rotate(-0.00deg) } 2.5% { transform: rotate(-0.30deg) } 5% { transform: rotate(-0.70deg) } 7.5% { transform: rotate(-1.00deg) } 10% { transform: rotate(-1.14deg) } 12.5% { transform: rotate(-1.07deg) } 15% { transform: rotate(-0.74deg) } 17.5% { transform: rotate(-0.10deg) } 20% { transform: rotate(0.70deg) } 22.5% { transform: rotate(1.59deg) } 25% { transform: rotate(2.50deg) } 27.5% { transform: rotate(3.35deg) } 30% { transform: rotate(4.03deg) } 32.5% { transform: rotate(4.44deg) } 35% { transform: rotate(4.53deg) } 37.5% { transform: rotate(4.28deg) } 40% { transform: rotate(3.69deg) } 42.5% { transform: rotate(2.84deg) } 45% { transform: rotate(1.79deg) } 47.5% { transform: rotate(0.62deg) } 50% { transform: rotate(-0.58deg) } 52.5% { transform: rotate(-1.74deg) } 55% { transform: rotate(-2.78deg) } 57.5% { transform: rotate(-3.61deg) } 60% { transform: rotate(-4.16deg) } 62.5% { transform: rotate(-4.39deg) } 65% { transform: rotate(-4.29deg) } 67.5% { transform: rotate(-3.90deg) } 70% { transform: rotate(-3.30deg) } 72.5% { transform: rotate(-2.56deg) } 75% { transform: rotate(-1.74deg) } 77.5% { transform: rotate(-0.91deg) } 80% { transform: rotate(-0.11deg) } 82.5% { transform: rotate(0.58deg) } 85% { transform: rotate(1.12deg) } 87.5% { transform: rotate(1.44deg) } 90% { transform: rotate(1.52deg) } 92.5% { transform: rotate(1.14deg) } 95% { transform: rotate(0.49deg) } 97.5% { transform: rotate(0.07deg) } 100% { transform: rotate(-0.00deg) } }
@keyframes ov-drift-2 { 0% { transform: rotate(0.00deg) } 2.5% { transform: rotate(0.22deg) } 5% { transform: rotate(0.16deg) } 7.5% { transform: rotate(0.05deg) } 10% { transform: rotate(-0.08deg) } 12.5% { transform: rotate(-0.18deg) } 15% { transform: rotate(-0.20deg) } 17.5% { transform: rotate(-0.27deg) } 20% { transform: rotate(-0.27deg) } 22.5% { transform: rotate(-0.27deg) } 25% { transform: rotate(-0.23deg) } 27.5% { transform: rotate(-0.17deg) } 30% { transform: rotate(-0.09deg) } 32.5% { transform: rotate(0.03deg) } 35% { transform: rotate(0.15deg) } 37.5% { transform: rotate(0.24deg) } 40% { transform: rotate(0.30deg) } 42.5% { transform: rotate(0.33deg) } 45% { transform: rotate(0.33deg) } 47.5% { transform: rotate(0.33deg) } 50% { transform: rotate(0.31deg) } 52.5% { transform: rotate(0.27deg) } 55% { transform: rotate(0.20deg) } 57.5% { transform: rotate(0.10deg) } 60% { transform: rotate(-0.01deg) } 62.5% { transform: rotate(-0.11deg) } 65% { transform: rotate(-0.18deg) } 67.5% { transform: rotate(-0.22deg) } 70% { transform: rotate(-0.23deg) } 72.5% { transform: rotate(-0.23deg) } 75% { transform: rotate(-0.23deg) } 77.5% { transform: rotate(-0.21deg) } 80% { transform: rotate(-0.18deg) } 82.5% { transform: rotate(-0.13deg) } 85% { transform: rotate(-0.06deg) } 87.5% { transform: rotate(0.03deg) } 90% { transform: rotate(0.11deg) } 92.5% { transform: rotate(0.14deg) } 95% { transform: rotate(0.10deg) } 97.5% { transform: rotate(0.03deg) } 100% { transform: rotate(0.00deg) } }
@keyframes ov-drift-3 { 0% { transform: rotate(0.00deg) } 2.5% { transform: rotate(0.07deg) } 5% { transform: rotate(0.33deg) } 7.5% { transform: rotate(0.10deg) } 10% { transform: rotate(-0.14deg) } 12.5% { transform: rotate(-0.16deg) } 15% { transform: rotate(-0.19deg) } 17.5% { transform: rotate(-0.25deg) } 20% { transform: rotate(-0.30deg) } 22.5% { transform: rotate(-0.27deg) } 25% { transform: rotate(-0.24deg) } 27.5% { transform: rotate(-0.20deg) } 30% { transform: rotate(-0.12deg) } 32.5% { transform: rotate(0.01deg) } 35% { transform: rotate(0.14deg) } 37.5% { transform: rotate(0.24deg) } 40% { transform: rotate(0.30deg) } 42.5% { transform: rotate(0.33deg) } 45% { transform: rotate(0.34deg) } 47.5% { transform: rotate(0.33deg) } 50% { transform: rotate(0.32deg) } 52.5% { transform: rotate(0.28deg) } 55% { transform: rotate(0.22deg) } 57.5% { transform: rotate(0.12deg) } 60% { transform: rotate(0.01deg) } 62.5% { transform: rotate(-0.10deg) } 65% { transform: rotate(-0.18deg) } 67.5% { transform: rotate(-0.22deg) } 70% { transform: rotate(-0.23deg) } 72.5% { transform: rotate(-0.23deg) } 75% { transform: rotate(-0.23deg) } 77.5% { transform: rotate(-0.22deg) } 80% { transform: rotate(-0.20deg) } 82.5% { transform: rotate(-0.15deg) } 85% { transform: rotate(-0.08deg) } 87.5% { transform: rotate(0.01deg) } 90% { transform: rotate(0.10deg) } 92.5% { transform: rotate(0.14deg) } 95% { transform: rotate(0.10deg) } 97.5% { transform: rotate(0.03deg) } 100% { transform: rotate(0.00deg) } }
/* The weight: falls, lands flat, and its shadow gathers under it as it comes. */
@keyframes ov-drop { from { opacity: 0; transform: translateY(-26px); animation-timing-function: cubic-bezier(.5,0,.9,.6) } 30% { opacity: 1 } 54% { transform: scale(1, 1); animation-timing-function: ease-out } 64% { transform: scale(1.06, .92); animation-timing-function: ease-in-out } 82% { transform: scale(.99, 1.02); animation-timing-function: ease-in-out } to { opacity: 1; transform: none } }
@keyframes ov-footing { from { opacity: 0; transform: scale(.6, 1) } 54% { opacity: 1; transform: none } to { opacity: 1; transform: none } }
/* The string catches and it's lifted at one corner for a moment. */
@keyframes ov-tug { from, to { transform: none; animation-timing-function: ease-out } 28% { transform: translateY(-2.5px) rotate(3.2deg); animation-timing-function: ease-in } 62% { transform: scale(1.03, .97); animation-timing-function: ease-in-out } }
/* Hanging in the air. Starts and ends at rest. */
@keyframes ov-bob { 0% { transform: translate(0.00px, -0.00px) } 2.5% { transform: translate(0.00px, -0.09px) } 5% { transform: translate(0.02px, -0.36px) } 7.5% { transform: translate(0.06px, -0.78px) } 10% { transform: translate(0.14px, -1.30px) } 12.5% { transform: translate(0.27px, -1.89px) } 15% { transform: translate(0.43px, -2.47px) } 17.5% { transform: translate(0.63px, -3.00px) } 20% { transform: translate(0.85px, -3.42px) } 22.5% { transform: translate(1.07px, -3.70px) } 25% { transform: translate(1.29px, -3.80px) } 27.5% { transform: translate(1.48px, -3.72px) } 30% { transform: translate(1.61px, -3.46px) } 32.5% { transform: translate(1.68px, -3.04px) } 35% { transform: translate(1.67px, -2.52px) } 37.5% { transform: translate(1.58px, -1.94px) } 40% { transform: translate(1.40px, -1.35px) } 42.5% { transform: translate(1.14px, -0.82px) } 45% { transform: translate(0.81px, -0.39px) } 47.5% { transform: translate(0.44px, -0.11px) } 50% { transform: translate(0.04px, -0.00px) } 52.5% { transform: translate(-0.37px, -0.08px) } 55% { transform: translate(-0.75px, -0.33px) } 57.5% { transform: translate(-1.08px, -0.73px) } 60% { transform: translate(-1.36px, -1.25px) } 62.5% { transform: translate(-1.55px, -1.83px) } 65% { transform: translate(-1.66px, -2.42px) } 67.5% { transform: translate(-1.69px, -2.96px) } 70% { transform: translate(-1.63px, -3.39px) } 72.5% { transform: translate(-1.51px, -3.68px) } 75% { transform: translate(-1.33px, -3.80px) } 77.5% { transform: translate(-1.11px, -3.73px) } 80% { transform: translate(-0.89px, -3.49px) } 82.5% { transform: translate(-0.66px, -3.09px) } 85% { transform: translate(-0.46px, -2.57px) } 87.5% { transform: translate(-0.29px, -1.99px) } 90% { transform: translate(-0.16px, -1.40px) } 92.5% { transform: translate(-0.08px, -0.86px) } 95% { transform: translate(-0.02px, -0.42px) } 97.5% { transform: translate(-0.00px, -0.13px) } 100% { transform: translate(-0.00px, -0.00px) } }
@keyframes ov-bob-lean { 0% { transform: rotate(0.00deg) } 2.5% { transform: rotate(0.00deg) } 5% { transform: rotate(0.01deg) } 7.5% { transform: rotate(0.03deg) } 10% { transform: rotate(0.07deg) } 12.5% { transform: rotate(0.13deg) } 15% { transform: rotate(0.21deg) } 17.5% { transform: rotate(0.30deg) } 20% { transform: rotate(0.38deg) } 22.5% { transform: rotate(0.45deg) } 25% { transform: rotate(0.49deg) } 27.5% { transform: rotate(0.49deg) } 30% { transform: rotate(0.45deg) } 32.5% { transform: rotate(0.37deg) } 35% { transform: rotate(0.25deg) } 37.5% { transform: rotate(0.09deg) } 40% { transform: rotate(-0.09deg) } 42.5% { transform: rotate(-0.28deg) } 45% { transform: rotate(-0.46deg) } 47.5% { transform: rotate(-0.63deg) } 50% { transform: rotate(-0.76deg) } 52.5% { transform: rotate(-0.85deg) } 55% { transform: rotate(-0.89deg) } 57.5% { transform: rotate(-0.88deg) } 60% { transform: rotate(-0.82deg) } 62.5% { transform: rotate(-0.70deg) } 65% { transform: rotate(-0.55deg) } 67.5% { transform: rotate(-0.38deg) } 70% { transform: rotate(-0.19deg) } 72.5% { transform: rotate(0.00deg) } 75% { transform: rotate(0.17deg) } 77.5% { transform: rotate(0.32deg) } 80% { transform: rotate(0.42deg) } 82.5% { transform: rotate(0.48deg) } 85% { transform: rotate(0.50deg) } 87.5% { transform: rotate(0.48deg) } 90% { transform: rotate(0.43deg) } 92.5% { transform: rotate(0.32deg) } 95% { transform: rotate(0.15deg) } 97.5% { transform: rotate(0.04deg) } 100% { transform: rotate(0.00deg) } }
@keyframes ov-bob-1 { 0% { transform: rotate(-0.00deg) } 2.5% { transform: rotate(0.01deg) } 5% { transform: rotate(0.08deg) } 7.5% { transform: rotate(0.19deg) } 10% { transform: rotate(0.34deg) } 12.5% { transform: rotate(0.52deg) } 15% { transform: rotate(0.69deg) } 17.5% { transform: rotate(0.84deg) } 20% { transform: rotate(0.93deg) } 22.5% { transform: rotate(0.95deg) } 25% { transform: rotate(0.87deg) } 27.5% { transform: rotate(0.70deg) } 30% { transform: rotate(0.45deg) } 32.5% { transform: rotate(0.12deg) } 35% { transform: rotate(-0.25deg) } 37.5% { transform: rotate(-0.64deg) } 40% { transform: rotate(-1.02deg) } 42.5% { transform: rotate(-1.34deg) } 45% { transform: rotate(-1.58deg) } 47.5% { transform: rotate(-1.71deg) } 50% { transform: rotate(-1.72deg) } 52.5% { transform: rotate(-1.62deg) } 55% { transform: rotate(-1.41deg) } 57.5% { transform: rotate(-1.12deg) } 60% { transform: rotate(-0.77deg) } 62.5% { transform: rotate(-0.39deg) } 65% { transform: rotate(-0.01deg) } 67.5% { transform: rotate(0.33deg) } 70% { transform: rotate(0.63deg) } 72.5% { transform: rotate(0.86deg) } 75% { transform: rotate(1.01deg) } 77.5% { transform: rotate(1.08deg) } 80% { transform: rotate(1.06deg) } 82.5% { transform: rotate(0.96deg) } 85% { transform: rotate(0.80deg) } 87.5% { transform: rotate(0.60deg) } 90% { transform: rotate(0.37deg) } 92.5% { transform: rotate(0.14deg) } 95% { transform: rotate(-0.01deg) } 97.5% { transform: rotate(-0.03deg) } 100% { transform: rotate(-0.00deg) } }
@keyframes ov-bob-2 { 0% { transform: rotate(0.00deg) } 2.5% { transform: rotate(-0.01deg) } 5% { transform: rotate(-0.05deg) } 7.5% { transform: rotate(-0.07deg) } 10% { transform: rotate(-0.08deg) } 12.5% { transform: rotate(-0.07deg) } 15% { transform: rotate(-0.05deg) } 17.5% { transform: rotate(-0.02deg) } 20% { transform: rotate(0.01deg) } 22.5% { transform: rotate(0.05deg) } 25% { transform: rotate(0.09deg) } 27.5% { transform: rotate(0.12deg) } 30% { transform: rotate(0.14deg) } 32.5% { transform: rotate(0.15deg) } 35% { transform: rotate(0.15deg) } 37.5% { transform: rotate(0.13deg) } 40% { transform: rotate(0.10deg) } 42.5% { transform: rotate(0.06deg) } 45% { transform: rotate(0.01deg) } 47.5% { transform: rotate(-0.04deg) } 50% { transform: rotate(-0.08deg) } 52.5% { transform: rotate(-0.11deg) } 55% { transform: rotate(-0.13deg) } 57.5% { transform: rotate(-0.14deg) } 60% { transform: rotate(-0.13deg) } 62.5% { transform: rotate(-0.12deg) } 65% { transform: rotate(-0.10deg) } 67.5% { transform: rotate(-0.08deg) } 70% { transform: rotate(-0.05deg) } 72.5% { transform: rotate(-0.02deg) } 75% { transform: rotate(0.01deg) } 77.5% { transform: rotate(0.04deg) } 80% { transform: rotate(0.06deg) } 82.5% { transform: rotate(0.09deg) } 85% { transform: rotate(0.10deg) } 87.5% { transform: rotate(0.09deg) } 90% { transform: rotate(0.08deg) } 92.5% { transform: rotate(0.05deg) } 95% { transform: rotate(0.01deg) } 97.5% { transform: rotate(-0.00deg) } 100% { transform: rotate(-0.00deg) } }
@keyframes ov-bob-3 { 0% { transform: rotate(0.00deg) } 2.5% { transform: rotate(-0.00deg) } 5% { transform: rotate(-0.02deg) } 7.5% { transform: rotate(-0.07deg) } 10% { transform: rotate(-0.10deg) } 12.5% { transform: rotate(-0.08deg) } 15% { transform: rotate(-0.05deg) } 17.5% { transform: rotate(-0.03deg) } 20% { transform: rotate(0.00deg) } 22.5% { transform: rotate(0.04deg) } 25% { transform: rotate(0.08deg) } 27.5% { transform: rotate(0.12deg) } 30% { transform: rotate(0.14deg) } 32.5% { transform: rotate(0.16deg) } 35% { transform: rotate(0.16deg) } 37.5% { transform: rotate(0.15deg) } 40% { transform: rotate(0.12deg) } 42.5% { transform: rotate(0.07deg) } 45% { transform: rotate(0.02deg) } 47.5% { transform: rotate(-0.03deg) } 50% { transform: rotate(-0.07deg) } 52.5% { transform: rotate(-0.11deg) } 55% { transform: rotate(-0.13deg) } 57.5% { transform: rotate(-0.14deg) } 60% { transform: rotate(-0.14deg) } 62.5% { transform: rotate(-0.13deg) } 65% { transform: rotate(-0.11deg) } 67.5% { transform: rotate(-0.09deg) } 70% { transform: rotate(-0.06deg) } 72.5% { transform: rotate(-0.03deg) } 75% { transform: rotate(0.00deg) } 77.5% { transform: rotate(0.03deg) } 80% { transform: rotate(0.06deg) } 82.5% { transform: rotate(0.09deg) } 85% { transform: rotate(0.10deg) } 87.5% { transform: rotate(0.10deg) } 90% { transform: rotate(0.09deg) } 92.5% { transform: rotate(0.06deg) } 95% { transform: rotate(0.02deg) } 97.5% { transform: rotate(-0.00deg) } 100% { transform: rotate(-0.00deg) } }
/* A run: puffs swell by the end of the string, bob up beside it and are gulped in at the knot, and the balloon swells as they get there. */
@keyframes ov-puff-a { 0% { transform: translate(78.12px, 98.62px) scale(0.000) } 4.167% { transform: translate(77.23px, 98.00px) scale(0.147) } 8.333% { transform: translate(76.35px, 97.34px) scale(0.290) } 12.5% { transform: translate(75.48px, 96.65px) scale(0.430) } 16.67% { transform: translate(74.63px, 95.91px) scale(0.565) } 20.83% { transform: translate(73.78px, 95.13px) scale(0.698) } 25% { transform: translate(72.95px, 94.31px) scale(0.826) } 29.17% { transform: translate(72.34px, 93.45px) scale(0.912) } 33.33% { transform: translate(72.26px, 92.55px) scale(0.900) } 37.5% { transform: translate(72.19px, 91.61px) scale(0.887) } 41.67% { transform: translate(72.14px, 90.62px) scale(0.875) } 45.83% { transform: translate(72.11px, 89.60px) scale(0.863) } 50% { transform: translate(72.11px, 88.54px) scale(0.850) } 54.17% { transform: translate(72.16px, 87.43px) scale(0.838) } 58.33% { transform: translate(72.26px, 86.29px) scale(0.825) } 62.5% { transform: translate(72.41px, 85.10px) scale(0.812) } 66.67% { transform: translate(72.63px, 83.88px) scale(0.800) } 70.83% { transform: translate(72.90px, 82.61px) scale(0.787) } 75% { transform: translate(73.22px, 81.31px) scale(0.775) } 79.17% { transform: translate(73.58px, 79.96px) scale(0.762) } 83.33% { transform: translate(74.63px, 78.57px) scale(0.625) } 87.5% { transform: translate(75.82px, 77.14px) scale(0.461) } 91.67% { transform: translate(76.96px, 75.67px) scale(0.302) } 95.83% { transform: translate(78.04px, 74.16px) scale(0.148) } 100% { transform: translate(79.03px, 72.61px) scale(0.000) } }
@keyframes ov-puff-b { 0% { transform: translate(72.10px, 98.62px) scale(0.000) } 4.167% { transform: translate(71.75px, 98.00px) scale(0.147) } 8.333% { transform: translate(71.43px, 97.34px) scale(0.290) } 12.5% { transform: translate(71.12px, 96.65px) scale(0.430) } 16.67% { transform: translate(70.82px, 95.91px) scale(0.565) } 20.83% { transform: translate(70.53px, 95.13px) scale(0.698) } 25% { transform: translate(70.24px, 94.31px) scale(0.826) } 29.17% { transform: translate(70.09px, 93.45px) scale(0.912) } 33.33% { transform: translate(70.28px, 92.55px) scale(0.900) } 37.5% { transform: translate(70.46px, 91.61px) scale(0.887) } 41.67% { transform: translate(70.63px, 90.62px) scale(0.875) } 45.83% { transform: translate(70.79px, 89.60px) scale(0.863) } 50% { transform: translate(70.96px, 88.54px) scale(0.850) } 54.17% { transform: translate(71.14px, 87.43px) scale(0.838) } 58.33% { transform: translate(71.35px, 86.29px) scale(0.825) } 62.5% { transform: translate(71.59px, 85.10px) scale(0.812) } 66.67% { transform: translate(71.88px, 83.88px) scale(0.800) } 70.83% { transform: translate(72.22px, 82.61px) scale(0.787) } 75% { transform: translate(72.63px, 81.31px) scale(0.775) } 79.17% { transform: translate(73.09px, 79.96px) scale(0.762) } 83.33% { transform: translate(74.06px, 78.57px) scale(0.625) } 87.5% { transform: translate(75.17px, 77.14px) scale(0.461) } 91.67% { transform: translate(76.31px, 75.67px) scale(0.302) } 95.83% { transform: translate(77.47px, 74.16px) scale(0.148) } 100% { transform: translate(78.64px, 72.61px) scale(0.000) } }
@keyframes ov-puff-c { 0% { transform: translate(79.58px, 98.62px) scale(0.000) } 4.167% { transform: translate(79.13px, 98.00px) scale(0.147) } 8.333% { transform: translate(78.65px, 97.34px) scale(0.290) } 12.5% { transform: translate(78.14px, 96.65px) scale(0.430) } 16.67% { transform: translate(77.59px, 95.91px) scale(0.565) } 20.83% { transform: translate(77.01px, 95.13px) scale(0.698) } 25% { transform: translate(76.39px, 94.31px) scale(0.826) } 29.17% { transform: translate(75.88px, 93.45px) scale(0.912) } 33.33% { transform: translate(75.72px, 92.55px) scale(0.900) } 37.5% { transform: translate(75.52px, 91.61px) scale(0.887) } 41.67% { transform: translate(75.30px, 90.62px) scale(0.875) } 45.83% { transform: translate(75.07px, 89.60px) scale(0.863) } 50% { transform: translate(74.84px, 88.54px) scale(0.850) } 54.17% { transform: translate(74.64px, 87.43px) scale(0.838) } 58.33% { transform: translate(74.47px, 86.29px) scale(0.825) } 62.5% { transform: translate(74.36px, 85.10px) scale(0.812) } 66.67% { transform: translate(74.32px, 83.88px) scale(0.800) } 70.83% { transform: translate(74.35px, 82.61px) scale(0.787) } 75% { transform: translate(74.45px, 81.31px) scale(0.775) } 79.17% { transform: translate(74.64px, 79.96px) scale(0.762) } 83.33% { transform: translate(75.37px, 78.57px) scale(0.625) } 87.5% { transform: translate(76.26px, 77.14px) scale(0.461) } 91.67% { transform: translate(77.17px, 75.67px) scale(0.302) } 95.83% { transform: translate(78.06px, 74.16px) scale(0.148) } 100% { transform: translate(78.94px, 72.61px) scale(0.000) } }
@keyframes ov-lung { 0% { transform: scale(1.0000, 1.0000) } 3.571% { transform: scale(1.0000, 1.0000) } 7.143% { transform: scale(1.0000, 1.0000) } 10.71% { transform: scale(1.0000, 1.0000) } 14.29% { transform: scale(1.0000, 1.0000) } 17.86% { transform: scale(1.0000, 1.0000) } 21.43% { transform: scale(1.0000, 1.0000) } 25% { transform: scale(1.0000, 1.0000) } 28.57% { transform: scale(1.0000, 1.0000) } 32.14% { transform: scale(1.0000, 1.0000) } 35.71% { transform: scale(1.0000, 1.0000) } 39.29% { transform: scale(1.0001, 0.9999) } 42.86% { transform: scale(1.0007, 0.9991) } 46.43% { transform: scale(1.0031, 0.9957) } 50% { transform: scale(1.0100, 0.9862) } 53.57% { transform: scale(1.0226, 0.9690) } 57.14% { transform: scale(1.0358, 0.9511) } 60.71% { transform: scale(1.0401, 0.9468) } 64.29% { transform: scale(1.0329, 0.9639) } 67.86% { transform: scale(1.0233, 0.9978) } 71.43% { transform: scale(1.0209, 1.0394) } 75% { transform: scale(1.0247, 1.0753) } 78.57% { transform: scale(1.0262, 1.0871) } 82.14% { transform: scale(1.0204, 1.0692) } 85.71% { transform: scale(1.0097, 1.0367) } 89.29% { transform: scale(0.9964, 1.0059) } 92.86% { transform: scale(0.9872, 0.9882) } 96.43% { transform: scale(0.9915, 0.9908) } 100% { transform: scale(1.0000, 1.0000) } }
/* A balloon that's lost some air: its head keeps sinking. */
@keyframes ov-nod { 0% { transform: rotate(0.00deg) } 3.125% { transform: rotate(0.04deg) } 6.25% { transform: rotate(0.15deg) } 9.375% { transform: rotate(0.36deg) } 12.5% { transform: rotate(0.69deg) } 15.62% { transform: rotate(1.14deg) } 18.75% { transform: rotate(1.69deg) } 21.88% { transform: rotate(2.30deg) } 25% { transform: rotate(2.90deg) } 28.12% { transform: rotate(3.42deg) } 31.25% { transform: rotate(3.79deg) } 34.38% { transform: rotate(3.98deg) } 37.5% { transform: rotate(4.01deg) } 40.62% { transform: rotate(3.92deg) } 43.75% { transform: rotate(3.77deg) } 46.88% { transform: rotate(3.65deg) } 50% { transform: rotate(3.60deg) } 53.12% { transform: rotate(3.65deg) } 56.25% { transform: rotate(3.77deg) } 59.38% { transform: rotate(3.92deg) } 62.5% { transform: rotate(4.01deg) } 65.62% { transform: rotate(3.98deg) } 68.75% { transform: rotate(3.79deg) } 71.88% { transform: rotate(3.42deg) } 75% { transform: rotate(2.90deg) } 78.12% { transform: rotate(2.30deg) } 81.25% { transform: rotate(1.69deg) } 84.38% { transform: rotate(1.14deg) } 87.5% { transform: rotate(0.69deg) } 90.62% { transform: rotate(0.36deg) } 93.75% { transform: rotate(0.15deg) } 96.88% { transform: rotate(0.04deg) } 100% { transform: rotate(0.00deg) } }
/* Empty: the last breath out, then slow ones in its sleep. */
@keyframes ov-sigh { 0% { transform: scale(0.9400, 1.8500) } 2.778% { transform: scale(0.9400, 1.8500) } 5.556% { transform: scale(0.9400, 1.8500) } 8.333% { transform: scale(0.9400, 1.8500) } 11.11% { transform: scale(0.9400, 1.8500) } 13.89% { transform: scale(0.9461, 1.7642) } 16.67% { transform: scale(0.9559, 1.6246) } 19.44% { transform: scale(0.9661, 1.4805) } 22.22% { transform: scale(0.9759, 1.3417) } 25% { transform: scale(0.9848, 1.2155) } 27.78% { transform: scale(0.9925, 1.1067) } 30.56% { transform: scale(0.9988, 1.0177) } 33.33% { transform: scale(1.0036, 0.9492) } 36.11% { transform: scale(1.0070, 0.9004) } 38.89% { transform: scale(1.0092, 0.8696) } 41.67% { transform: scale(1.0103, 0.8543) } 44.44% { transform: scale(1.0105, 0.8517) } 47.22% { transform: scale(1.0100, 0.8588) } 50% { transform: scale(1.0090, 0.8729) } 52.78% { transform: scale(1.0077, 0.8914) } 55.56% { transform: scale(1.0062, 0.9122) } 58.33% { transform: scale(1.0047, 0.9332) } 61.11% { transform: scale(1.0033, 0.9533) } 63.89% { transform: scale(1.0020, 0.9714) } 66.67% { transform: scale(1.0009, 0.9869) } 69.44% { transform: scale(1.0000, 0.9994) } 72.22% { transform: scale(0.9994, 1.0089) } 75% { transform: scale(0.9989, 1.0156) } 77.78% { transform: scale(0.9986, 1.0197) } 80.56% { transform: scale(0.9985, 1.0216) } 83.33% { transform: scale(0.9985, 1.0217) } 86.11% { transform: scale(0.9986, 1.0204) } 88.89% { transform: scale(0.9987, 1.0182) } 91.67% { transform: scale(0.9989, 1.0154) } 94.44% { transform: scale(0.9991, 1.0123) } 97.22% { transform: scale(0.9993, 1.0093) } 100% { transform: none } }
@keyframes ov-snooze { 0% { transform: scale(1.0000, 1.0000) } 4.167% { transform: scale(0.9999, 1.0002) } 8.333% { transform: scale(0.9996, 1.0011) } 12.5% { transform: scale(0.9991, 1.0034) } 16.67% { transform: scale(0.9985, 1.0072) } 20.83% { transform: scale(0.9978, 1.0125) } 25% { transform: scale(0.9970, 1.0189) } 29.17% { transform: scale(0.9962, 1.0262) } 33.33% { transform: scale(0.9955, 1.0334) } 37.5% { transform: scale(0.9949, 1.0401) } 41.67% { transform: scale(0.9944, 1.0454) } 45.83% { transform: scale(0.9941, 1.0488) } 50% { transform: scale(0.9940, 1.0500) } 54.17% { transform: scale(0.9941, 1.0488) } 58.33% { transform: scale(0.9944, 1.0454) } 62.5% { transform: scale(0.9949, 1.0401) } 66.67% { transform: scale(0.9955, 1.0334) } 70.83% { transform: scale(0.9962, 1.0262) } 75% { transform: scale(0.9970, 1.0189) } 79.17% { transform: scale(0.9978, 1.0125) } 83.33% { transform: scale(0.9985, 1.0072) } 87.5% { transform: scale(0.9991, 1.0034) } 91.67% { transform: scale(0.9996, 1.0011) } 95.83% { transform: scale(0.9999, 1.0002) } 100% { transform: scale(1.0000, 1.0000) } }
/* Popped: what's left springs back, and the scraps hang. */
@keyframes ov-recoil { 0% { transform: scale(1.0500, 0.8400) } 4.167% { transform: scale(1.0335, 0.8929) } 8.333% { transform: scale(1.0107, 0.9656) } 12.5% { transform: scale(0.9916, 1.0270) } 16.67% { transform: scale(0.9814, 1.0595) } 20.83% { transform: scale(0.9808, 1.0614) } 25% { transform: scale(0.9870, 1.0416) } 29.17% { transform: scale(0.9957, 1.0138) } 33.33% { transform: scale(1.0031, 0.9902) } 37.5% { transform: scale(1.0070, 0.9774) } 41.67% { transform: scale(1.0074, 0.9765) } 45.83% { transform: scale(1.0050, 0.9839) } 50% { transform: scale(1.0017, 0.9944) } 54.17% { transform: scale(0.9989, 1.0035) } 58.33% { transform: scale(0.9973, 1.0085) } 62.5% { transform: scale(0.9972, 1.0090) } 66.67% { transform: scale(0.9980, 1.0063) } 70.83% { transform: scale(0.9993, 1.0022) } 75% { transform: scale(1.0004, 0.9987) } 79.17% { transform: scale(1.0010, 0.9968) } 83.33% { transform: scale(1.0011, 0.9965) } 87.5% { transform: scale(1.0008, 0.9976) } 91.67% { transform: scale(1.0003, 0.9991) } 95.83% { transform: scale(0.9999, 1.0005) } 100% { transform: none } }
@keyframes ov-scrap-a { 0% { transform: translate(0.00px, 0.00px) rotate(0.00deg) } 3.125% { transform: translate(0.00px, 0.03px) rotate(0.01deg) } 6.25% { transform: translate(0.02px, 0.13px) rotate(0.11deg) } 9.375% { transform: translate(0.07px, 0.29px) rotate(0.37deg) } 12.5% { transform: translate(0.17px, 0.50px) rotate(0.81deg) } 15.62% { transform: translate(0.30px, 0.76px) rotate(1.44deg) } 18.75% { transform: translate(0.46px, 1.05px) rotate(2.22deg) } 21.88% { transform: translate(0.63px, 1.37px) rotate(3.08deg) } 25% { transform: translate(0.80px, 1.70px) rotate(3.90deg) } 28.12% { transform: translate(0.94px, 2.03px) rotate(4.57deg) } 31.25% { transform: translate(1.02px, 2.35px) rotate(4.98deg) } 34.38% { transform: translate(1.03px, 2.64px) rotate(5.04deg) } 37.5% { transform: translate(0.97px, 2.90px) rotate(4.71deg) } 40.62% { transform: translate(0.81px, 3.11px) rotate(3.97deg) } 43.75% { transform: translate(0.59px, 3.27px) rotate(2.87deg) } 46.88% { transform: translate(0.31px, 3.37px) rotate(1.51deg) } 50% { transform: translate(0.00px, 3.40px) rotate(0.00deg) } 53.12% { transform: translate(-0.31px, 3.37px) rotate(-1.51deg) } 56.25% { transform: translate(-0.59px, 3.27px) rotate(-2.87deg) } 59.38% { transform: translate(-0.81px, 3.11px) rotate(-3.97deg) } 62.5% { transform: translate(-0.97px, 2.90px) rotate(-4.71deg) } 65.62% { transform: translate(-1.03px, 2.64px) rotate(-5.04deg) } 68.75% { transform: translate(-1.02px, 2.35px) rotate(-4.98deg) } 71.88% { transform: translate(-0.94px, 2.03px) rotate(-4.57deg) } 75% { transform: translate(-0.80px, 1.70px) rotate(-3.90deg) } 78.12% { transform: translate(-0.63px, 1.37px) rotate(-3.08deg) } 81.25% { transform: translate(-0.46px, 1.05px) rotate(-2.22deg) } 84.38% { transform: translate(-0.30px, 0.76px) rotate(-1.44deg) } 87.5% { transform: translate(-0.17px, 0.50px) rotate(-0.81deg) } 90.62% { transform: translate(-0.07px, 0.29px) rotate(-0.37deg) } 93.75% { transform: translate(-0.02px, 0.13px) rotate(-0.11deg) } 96.88% { transform: translate(-0.00px, 0.03px) rotate(-0.01deg) } 100% { transform: translate(-0.00px, 0.00px) rotate(-0.00deg) } }
@keyframes ov-scrap-b { 0% { transform: translate(-0.00px, 0.00px) rotate(-0.00deg) } 3.125% { transform: translate(-0.00px, 0.07px) rotate(-0.02deg) } 6.25% { transform: translate(-0.02px, 0.27px) rotate(-0.13deg) } 9.375% { transform: translate(-0.07px, 0.59px) rotate(-0.43deg) } 12.5% { transform: translate(-0.14px, 0.98px) rotate(-0.94deg) } 15.62% { transform: translate(-0.26px, 1.41px) rotate(-1.68deg) } 18.75% { transform: translate(-0.40px, 1.83px) rotate(-2.59deg) } 21.88% { transform: translate(-0.55px, 2.20px) rotate(-3.59deg) } 25% { transform: translate(-0.70px, 2.50px) rotate(-4.55deg) } 28.12% { transform: translate(-0.82px, 2.71px) rotate(-5.33deg) } 31.25% { transform: translate(-0.89px, 2.82px) rotate(-5.81deg) } 34.38% { transform: translate(-0.91px, 2.85px) rotate(-5.89deg) } 37.5% { transform: translate(-0.84px, 2.82px) rotate(-5.49deg) } 40.62% { transform: translate(-0.71px, 2.75px) rotate(-4.63deg) } 43.75% { transform: translate(-0.52px, 2.68px) rotate(-3.35deg) } 46.88% { transform: translate(-0.27px, 2.62px) rotate(-1.76deg) } 50% { transform: translate(-0.00px, 2.60px) rotate(-0.00deg) } 53.12% { transform: translate(0.27px, 2.62px) rotate(1.76deg) } 56.25% { transform: translate(0.52px, 2.68px) rotate(3.35deg) } 59.38% { transform: translate(0.71px, 2.75px) rotate(4.63deg) } 62.5% { transform: translate(0.84px, 2.82px) rotate(5.49deg) } 65.62% { transform: translate(0.91px, 2.85px) rotate(5.89deg) } 68.75% { transform: translate(0.89px, 2.82px) rotate(5.81deg) } 71.88% { transform: translate(0.82px, 2.71px) rotate(5.33deg) } 75% { transform: translate(0.70px, 2.50px) rotate(4.55deg) } 78.12% { transform: translate(0.55px, 2.20px) rotate(3.59deg) } 81.25% { transform: translate(0.40px, 1.83px) rotate(2.59deg) } 84.38% { transform: translate(0.26px, 1.41px) rotate(1.68deg) } 87.5% { transform: translate(0.14px, 0.98px) rotate(0.94deg) } 90.62% { transform: translate(0.07px, 0.59px) rotate(0.43deg) } 93.75% { transform: translate(0.02px, 0.27px) rotate(0.13deg) } 96.88% { transform: translate(0.00px, 0.07px) rotate(0.02deg) } 100% { transform: translate(0.00px, 0.00px) rotate(0.00deg) } }
@keyframes ov-row-in { from { opacity: 0; transform: translateY(-${SHIFT}px) } to { opacity: 1; transform: none } }
/* Loading bars: a lighter band sweeps across them, linear (constant motion). */
@keyframes ov-shimmer { from { background-position: 100% 0 } to { background-position: -100% 0 } }
[data-shimmer-bar] { display: block; background: linear-gradient(90deg, var(--ov-fill2) 0%, var(--ov-fill2) 35%, var(--ov-fill) 50%, var(--ov-fill2) 65%, var(--ov-fill2) 100%) 0 0 / 200% 100%; animation: ov-shimmer 1.4s linear infinite; }
@keyframes ov-breathe { 0%,100% { opacity: 1 } 50% { opacity: .45 } }
/* Words breathe less, so even hued words keep 4.5:1 at the faint end. */
@keyframes ov-breathe-text { 0%,100% { opacity: 1 } 50% { opacity: .85 } }
@keyframes ov-section-in { from { opacity: 0 } to { opacity: 1 } }
/* The notch's content swaps in through 2px of blur. */
@keyframes ov-pill-in { from { opacity: 0; filter: blur(2px) } to { opacity: 1; filter: blur(0px) } }
/* Cross-fades bridged by 2px of blur, so two states read as one changing. */
@keyframes ov-blur-in { from { opacity: 0; filter: blur(2px) } to { opacity: 1; filter: blur(0px) } }
@keyframes ov-section-out { from { opacity: 1 } to { opacity: 0 } }
/* A new row's brief glow: held, then gone by 1s. (Its fold settles it in.) */
@keyframes ov-fresh{ 0%, 40% { background: var(--ov-selected) } 100% { background: transparent } }
/* Reduce Motion: the same keyframes as plain fades. Nothing slides, grows,
   blurs or pulses; containers take their new size at once. */
@media (prefers-reduced-motion: reduce) {
  [data-overlay="notch"], [data-overlay="panel"], [data-overlay="popup"] { transition-property: opacity, background, color !important; }
  /* Things that turn, slide or resize in place take their new state at once. */
  [data-rm-still] { transition: none !important; }
  /* Presses answer by dimming and darkening alone. */
  [data-overlay-root] button:active { scale: none !important; }
  [data-overlay-root] button:active:not(:disabled) { opacity: .7; }
  @keyframes ov-pulse { from { opacity: .8 } to { opacity: .8 } }
  @keyframes ov-row-in { from { opacity: 0 } to { opacity: 1 } }
  @keyframes ov-pill-in { from { opacity: 0 } to { opacity: 1 } }
  @keyframes ov-blur-in { from { opacity: 0 } to { opacity: 1 } }
  @keyframes ov-shimmer { from { background-position: 50% 0 } to { background-position: 50% 0 } }
  @keyframes ov-fresh { from { background: var(--ov-selected) } 40% { background: var(--ov-selected) } to { background: transparent } }
}
`
