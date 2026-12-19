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
const HUE = {
  light: '--ov-green:#34C759; --ov-red:#FF383C; --ov-error:#E5173A; --ov-orange:#FF8D28; --ov-purple:#6155F5; --ov-yellow:#FFD426; --ov-cyan:oklch(0.65 0.16 215); --ov-indigo:oklch(0.55 0.24 275); --ov-magenta:oklch(0.6 0.25 330);',
  dark: '--ov-green:#30D158; --ov-red:#FF4245; --ov-error:#E5173A; --ov-orange:#FF9230; --ov-purple:#6D7CFF; --ov-yellow:#FFE16B; --ov-cyan:oklch(0.75 0.15 215); --ov-indigo:oklch(0.66 0.22 275); --ov-magenta:oklch(0.7 0.23 330);',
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
