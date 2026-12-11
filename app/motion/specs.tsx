'use client'
// Every motion and loading state in Overlay, each on the surface it lives on,
// with four ways to play it. A is what ships today, built from the overlay's
// own tokens; B–D are alternatives. Nothing here changes the overlay.
import type { CSSProperties } from 'react'
import { C, EASE_OUT, EASE_PIN, EASE_POP, M, MONO, SHIFT, SPRING, tint } from '../../src/overlay/tokens'
import {
  $, $$, B0, Bar, Check, Chev, Dot, Head, LAYER, LINKISH, Notch, Num, Panel, Pin, Popup, Row, Site, T0, Tip, X0,
  bl, d, go, mo, pair, raw, sc, stop, tx, ty, v,
  type Ctx, type Spec,
} from './kit'

const CIRC = 2 * Math.PI * 10.5
// Option E: Emil Kowalski's rules. Strong ease-out to enter, a faster exit,
// ease-in-out for things moving on screen, linear for constant motion,
// origin-aware scale from 97%, a 2px blur to bridge a cross-fade, short
// non-uniform staggers, and no motion on keyboard actions.
const EIO = 'cubic-bezier(0.77, 0, 0.175, 1)'
const DRAWER = 'cubic-bezier(0.32, 0.72, 0, 1)'
const EMIL = 'Emil'
/** The overlay's values before the picks shipped: option A ("Before") plays them as they were. */
const OLD = { pillIn: '180ms', pillInDelay: '60ms', pillOut: '100ms', freshMs: 3000, pinOut: '150ms', popupInMs: 200, popupOutMs: 120 }
const SEL = (c: Ctx) => v(c, 'selected')

// ════ Notch ═════════════════════════════════════════════════════════════════

const W0 = 116
const W1 = 196
const resize = (fn: (c: Ctx, out: HTMLElement, into: HTMLElement, n: HTMLElement) => void) => (c: Ctx) => {
  const [o, i] = pair(c, 'a', 'b')
  fn(c, o, i, $(c, 'n')!)
}

const notchResize: Spec = {
  id: 'notch-resize',
  group: 'Notch',
  title: 'Notch changes size',
  what: '“Nothing run yet” becomes “3 issues · Fix all” after a run.',
  h: 110,
  stage: () => (
    <>
      <Site />
      <Notch w={W0}>
        <div data-k="a" style={{ ...LAYER, color: C.text2 }}>Nothing run yet</div>
        <div data-k="b" style={{ ...LAYER, opacity: 0 }}>
          <Dot c={C.red} />3 issues<span style={LINKISH}>Fix all</span>
        </div>
      </Notch>
    </>
  ),
  opts: [
    {
      name: 'Current',
      note: `Width springs ${M.morphMs}ms. Text blurs out ${OLD.pillOut}, in ${OLD.pillIn} after ${OLD.pillInDelay}.`,
      play: resize((c, o, i, n) => {
        go(n, { width: `${c.on ? W1 : W0}px` }, { ms: mo(c, M.morphMs), ease: SPRING })
        const hid = { opacity: 0, filter: bl(c, 4), transform: sc(c, 0.98) }
        go(o, hid, { ms: c.t(100) })
        go(i, { opacity: 1, filter: B0, transform: 'scale(1)' }, { ms: d(c, 180), delay: c.t(60), from: hid })
      }),
    },
    {
      name: 'Edges uncover',
      note: 'Width springs; the text swaps in 60ms and the moving edge reveals or clips it.',
      play: resize((c, o, i, n) => {
        go(n, { width: `${c.on ? W1 : W0}px` }, { ms: mo(c, M.morphMs), ease: SPRING })
        go(o, { opacity: 0 }, { ms: c.t(60), ease: 'linear' })
        go(i, { opacity: 1 }, { ms: c.t(60), ease: 'linear', from: { opacity: 0 } })
      }),
    },
    {
      name: 'Out, resize, in',
      note: 'One thing at a time: text out 100ms, width 300ms, text in 150ms.',
      play: resize((c, o, i, n) => {
        go(o, { opacity: 0 }, { ms: c.t(100) })
        go(n, { width: `${c.on ? W1 : W0}px` }, { ms: mo(c, 300), delay: c.t(100) })
        go(i, { opacity: 1 }, { ms: d(c, 150), delay: c.t(c.rm ? 100 : 380), from: { opacity: 0 } })
      }),
    },
    {
      name: 'Ease-out, no overshoot',
      note: 'Width eases out in 250ms; text cross-fades over the same 150ms.',
      play: resize((c, o, i, n) => {
        go(n, { width: `${c.on ? W1 : W0}px` }, { ms: mo(c, 250), ease: EASE_OUT })
        go(o, { opacity: 0 }, { ms: c.t(150) })
        go(i, { opacity: 1 }, { ms: c.t(150), from: { opacity: 0 } })
      }),
    },
    {
      name: 'Morph, blur the swap',
      note: 'The width moves on screen, so ease-in-out, 250ms. Text cross-fades through a 2px blur; out 120ms, in 180ms.',
      tag: EMIL,
      play: resize((c, o, i, n) => {
        go(n, { width: `${c.on ? W1 : W0}px` }, { ms: mo(c, 250), ease: EIO })
        go(o, { opacity: 0, filter: bl(c, 2) }, { ms: c.t(120) })
        go(i, { opacity: 1, filter: B0 }, { ms: c.t(180), from: { opacity: 0, filter: bl(c, 2) } })
      }),
    },
  ],
}

const handle = (
  <span style={{ display: 'flex', gap: 2, width: 36 }}>
    <span style={{ width: 20, height: 5, borderRadius: 2.5, background: C.red }} />
    <span style={{ width: 14, height: 5, borderRadius: 2.5, background: C.purple }} />
  </span>
)
const ticker = (swap: (c: Ctx, o: HTMLElement, i: HTMLElement) => void, skipReduced = false) => (c: Ctx) => {
  if (skipReduced && c.rm) return
  const L = ['h', 'i', 's', 'h'].map((k) => $(c, k)!)
  for (let k = 1; k < 4; k++) c.later(() => swap(c, L[k - 1], L[k]), c.t(250 + (k - 1) * 1400))
}
const notchTicker: Spec = {
  id: 'notch-ticker',
  group: 'Notch',
  title: 'Counts take turns',
  what: 'Closed with findings open: handle, then issues, then suggestions, then back. Every 2.5s in the app, 1.4s here.',
  h: 110,
  trigger: 'seq',
  seq: 4400,
  stage: () => (
    <>
      <Site />
      <Notch w={160}>
        <div data-k="h" style={LAYER}>{handle}</div>
        <div data-k="i" style={{ ...LAYER, opacity: 0 }}>
          <Dot c={C.red} />3 issues
        </div>
        <div data-k="s" style={{ ...LAYER, opacity: 0 }}>
          <Dot c={C.purple} />2 suggestions
        </div>
      </Notch>
    </>
  ),
  opts: [
    {
      name: 'Current',
      note: `Out ${M.tickerMs}ms, then in ${M.tickerMs}ms: 4px blur, ${SHIFT}px drop. Off with Reduce Motion.`,
      play: ticker((c, o, i) => {
        const hid = { opacity: 0, filter: bl(c, 4), transform: ty(c, SHIFT) }
        go(o, hid, { ms: c.t(M.tickerMs), ease: 'ease' })
        go(i, { opacity: 1, filter: B0, transform: T0 }, { ms: c.t(M.tickerMs), ease: 'ease', delay: c.t(M.tickerMs), from: hid })
      }, true),
    },
    {
      name: 'Cross-fade',
      note: 'Both at once, 150ms, opacity only.',
      play: ticker((c, o, i) => {
        go(o, { opacity: 0 }, { ms: c.t(150), ease: 'ease' })
        go(i, { opacity: 1 }, { ms: c.t(150), ease: 'ease', from: { opacity: 0 } })
      }),
    },
    {
      name: 'Roll up',
      note: 'Old rises 3px as it fades, new comes up from 3px below. 200ms.',
      play: ticker((c, o, i) => {
        go(o, { opacity: 0, transform: ty(c, -SHIFT) }, { ms: c.t(200) })
        go(i, { opacity: 1, transform: T0 }, { ms: c.t(200), from: { opacity: 0, transform: ty(c, SHIFT) } })
      }),
    },
    {
      name: 'Fade through',
      note: 'Out 100ms, in 200ms, 60ms apart. Opacity only.',
      play: ticker((c, o, i) => {
        go(o, { opacity: 0 }, { ms: c.t(100) })
        go(i, { opacity: 1 }, { ms: c.t(200), delay: c.t(60), from: { opacity: 0 } })
      }),
    },
    {
      name: 'Fewer frames',
      note: 'Seen often, so it does less: a 150ms ease-out cross-fade through a 2px blur, no drop.',
      tag: EMIL,
      play: ticker((c, o, i) => {
        go(o, { opacity: 0, filter: bl(c, 2) }, { ms: c.t(150) })
        go(i, { opacity: 1, filter: B0 }, { ms: c.t(150), from: { opacity: 0, filter: bl(c, 2) } })
      }),
    },
  ],
}

const STEPS = [0.125, 0.375, 0.625, 0.875, 1]
const runRing = (step: (c: Ctx, p: number, last: boolean) => void, start?: (c: Ctx) => void) => (c: Ctx) => {
  start?.(c)
  STEPS.forEach((p, k) => c.later(() => step(c, p, k === STEPS.length - 1), c.t(150 + k * 600)))
  c.later(() => c.reset(), c.t(150 + STEPS.length * 600 + 700))
}
const stopSq = <span style={{ width: 7, height: 7, borderRadius: 1.5, background: C.text, flex: '0 0 7px' }} />
const notchRun: Spec = {
  id: 'run-progress',
  group: 'Notch',
  title: 'A run in progress',
  what: 'The notch while a skill runs: progress around the stop button, then done.',
  h: 110,
  trigger: 'seq',
  seq: 4000,
  stage: (i) => (
    <>
      <Site />
      <Notch w={200}>
        {i !== 3 ? (
          <div style={{ display: 'flex', alignItems: 'center', height: '100%', padding: '0 14px 0 3px', gap: 8, whiteSpace: 'nowrap' }}>
            <span style={{ position: 'relative', width: 26, height: 26, flex: '0 0 26px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <svg data-k="rot" width="26" height="26" viewBox="0 0 26 26" style={{ position: 'absolute', inset: 0 }} aria-hidden>
                <circle cx="13" cy="13" r="10.5" fill="none" stroke="var(--ov-ring)" strokeWidth="2" />
                <circle data-k="p" cx="13" cy="13" r="10.5" fill="none" stroke={C.text} strokeWidth="2" strokeLinecap="round" strokeDasharray={CIRC} transform="rotate(-90 13 13)" style={{ strokeDashoffset: i === 2 ? CIRC * 0.75 : CIRC }} />
              </svg>
              {stopSq}
            </span>
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>web-design-guidelines</span>
          </div>
        ) : (
          <>
            <span data-k="bar" style={{ position: 'absolute', left: 0, top: 0, height: 2, width: 0, background: C.text }} />
            <div style={{ ...LAYER, justifyContent: 'flex-start', padding: '0 14px', gap: 10 }}>
              {stopSq}
              <span>web-design-guidelines</span>
            </div>
          </>
        )}
      </Notch>
    </>
  ),
  opts: [
    {
      name: 'Current',
      note: `The ring springs to each step, ${M.morphMs}ms.`,
      play: runRing((c, p) => go($(c, 'p'), { strokeDashoffset: `${CIRC * (1 - p)}px` }, { ms: mo(c, M.morphMs), ease: SPRING })),
    },
    {
      name: 'Ease-out steps',
      note: 'Same ring, 300ms ease-out, no overshoot.',
      play: runRing((c, p) => go($(c, 'p'), { strokeDashoffset: `${CIRC * (1 - p)}px` }, { ms: mo(c, 300) })),
    },
    {
      name: 'Spinning arc',
      note: 'Says “working”, not how far. A quarter arc turns until it’s done, then closes.',
      play: runRing(
        (c, p, last) => last && go($(c, 'p'), { strokeDashoffset: '0px' }, { ms: c.t(300) }),
        (c) => raw($(c, 'rot'), [{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }], { ms: c.t(900), ease: 'linear', iterations: Infinity }),
      ),
    },
    {
      name: 'Edge line',
      note: 'A 2px line fills along the notch’s top edge. Frees the stop button.',
      play: runRing((c, p) => go($(c, 'bar'), { width: `${p * 100}%` }, { ms: mo(c, M.morphMs), ease: SPRING })),
    },
    {
      name: 'Linear, never stops',
      note: 'Progress is constant motion, so linear: the ring travels the whole 600ms to each step instead of jumping and waiting.',
      tag: EMIL,
      play: runRing((c, p) => go($(c, 'p'), { strokeDashoffset: `${CIRC * (1 - p)}px` }, { ms: mo(c, 600), ease: 'linear' })),
    },
  ],
}

const notchTip: Spec = {
  id: 'notch-tooltip',
  group: 'Notch',
  title: 'Notch tooltip',
  what: 'Hover the notch: both counts. Hover the stage to try it.',
  h: 110,
  trigger: 'hover',
  stage: () => (
    <>
      <Site />
      <Tip style={{ opacity: 0, transform: 'translateY(2px)' }}>3 issues · 2 suggestions</Tip>
      <Notch w={160}>
        <div style={LAYER}>
          <Dot c={C.red} />3 issues
        </div>
      </Notch>
    </>
  ),
  opts: [
    {
      name: 'Current',
      note: `Waits 150ms, then ${M.tooltip} fade and a 2px rise. Leaves at once.`,
      play: (c) =>
        c.on
          ? go($(c, 'tip'), { opacity: 1, transform: T0 }, { ms: c.t(135), ease: 'ease', delay: c.t(150) , from: { opacity: 0, transform: ty(c, 2) } })
          : go($(c, 'tip'), { opacity: 0, transform: ty(c, 2) }, { ms: c.t(135), ease: 'ease' }),
    },
    {
      name: 'No wait',
      note: 'Fades in 100ms the moment you arrive. Flashes when you cross the notch.',
      play: (c) => go($(c, 'tip'), { opacity: c.on ? 1 : 0, transform: T0 }, { ms: c.t(100), ease: 'ease', from: { opacity: c.on ? 0 : 1, transform: T0 } }),
    },
    {
      name: 'Long wait',
      note: 'The rail’s 400ms wait: only for someone who stops on it.',
      play: (c) =>
        c.on
          ? go($(c, 'tip'), { opacity: 1, transform: T0 }, { ms: c.t(135), ease: 'ease', delay: c.t(400) , from: { opacity: 0, transform: ty(c, 2) } })
          : go($(c, 'tip'), { opacity: 0, transform: ty(c, 2) }, { ms: c.t(135), ease: 'ease' }),
    },
    {
      name: 'Grow from the notch',
      note: 'Scales from 96% at its bottom edge, 150ms after a 100ms wait.',
      play: (c) =>
        c.on
          ? go($(c, 'tip'), { opacity: 1, transform: 'scale(1)' }, { ms: d(c, 150), delay: c.t(100), from: { opacity: 0, transform: sc(c, 0.96) } })
          : go($(c, 'tip'), { opacity: 0, transform: sc(c, 0.96) }, { ms: c.t(100) }),
    },
    {
      name: 'Wait once, then instant',
      note: 'First hover waits 150ms, then grows from 97% at the notch in 125ms. Come back within a second and it’s there at once.',
      tag: EMIL,
      play: (c) => {
        const tip = $(c, 'tip')!
        const recent = performance.now() - Number(tip.dataset.left ?? 0) < 1000
        if (c.on) {
          if (recent) go(tip, { opacity: 1, transform: 'scale(1)' }, { ms: 1 })
          else go(tip, { opacity: 1, transform: 'scale(1)' }, { ms: c.t(125), delay: c.t(150), from: { opacity: 0, transform: sc(c, 0.97) } })
        } else {
          tip.dataset.left = String(performance.now())
          go(tip, { opacity: 0, transform: sc(c, 0.97) }, { ms: c.t(100) })
        }
      },
    },
  ],
}

const notchStatus: Spec = {
  id: 'notch-waiting',
  group: 'Notch',
  title: 'Waiting on the agent',
  what: '“Connecting…” and other waits with no progress to show.',
  h: 100,
  trigger: 'loop',
  stage: (i) => (
    <>
      <Site />
      <Notch w={150}>
        <div style={LAYER}>
          {i === 0 && <span style={{ animation: 'mo-breathe 1.2s ease-in-out infinite' }}>Connecting…</span>}
          {i === 1 && <span data-shimmer style={{ animation: 'mo-shimmer 1.6s linear infinite' }}>Connecting…</span>}
          {i === 2 && (
            <span>
              Connecting
              {[0, 1, 2].map((k) => (
                <span key={k} style={{ animation: `mo-dot 1.2s ${k * 0.2}s infinite both` }}>.</span>
              ))}
            </span>
          )}
          {i >= 3 && (
            <>
              <span style={{ width: 10, height: 10, borderRadius: '50%', border: '1.5px solid var(--ov-ring)', borderTopColor: C.text, animation: `mo-spin ${i === 4 ? '.6s' : '.8s'} linear infinite` }} />
              Connecting
            </>
          )}
        </div>
      </Notch>
    </>
  ),
  opts: [
    { name: 'Current', note: 'The words breathe: opacity 1 → 45%, 1.2s.' },
    { name: 'Shimmer', note: 'A light band sweeps the words, 1.6s.' },
    { name: 'Counting dots', note: 'Three dots appear one by one in a fixed-width cell.' },
    { name: 'Small spinner', note: 'A 10px ring turns beside still words.' },
    { name: 'A quicker spinner', note: 'The same small ring at .6s. A faster spinner makes the wait feel shorter.', tag: EMIL },
  ],
}

// ════ Panel ═════════════════════════════════════════════════════════════════

const findingsList = (
  <>
    <Head>Findings</Head>
    <Row n={1} c={C.red} text="Button has no label" />
    <Row n={2} text="Low contrast on hero" />
    <Row n={3} c={C.purple} text="Spacing off the scale" />
  </>
)

const PW = 228
const panelOpen: Spec = {
  id: 'panel-open',
  group: 'Panel',
  title: 'Panel opens from the notch',
  what: 'Click the notch: the panel grows out of it. Click again to close.',
  h: 250,
  stage: (i) => (
    <>
      <Site />
      <Notch w={160}>
        <div style={LAYER}>
          <Dot c={C.red} />3 issues
        </div>
      </Notch>
      <Panel style={i === 3 ? { bottom: 0, width: 160, height: 32, opacity: 0 } : { bottom: 40, height: 140, opacity: 0, transformOrigin: 'bottom center' }}>
        <div data-k="in" style={{ position: 'absolute', left: '50%', translate: '-50% 0', bottom: 0, height: 140, width: PW, paddingBottom: 6 }}>
          {findingsList}
        </div>
      </Panel>
    </>
  ),
  opts: [
    {
      name: 'Current',
      note: `Width springs from the notch’s, ${M.morphMs}ms; fades up ${SHIFT}px. Content blurs in 200ms, 120ms behind.`,
      play: (c) => {
        const p = $(c, 'p')
        const inner = $(c, 'in')
        if (c.on) {
          go(p, { width: `${PW}px` }, { ms: mo(c, M.morphMs), ease: SPRING, from: { width: '160px' } })
          go(p, { opacity: 1, transform: T0 }, { ms: d(c, 200), from: { opacity: 0, transform: ty(c, SHIFT) } })
          go(inner, { opacity: 1, filter: B0 }, { ms: d(c, 200), delay: c.rm ? 0 : c.t(120), from: { opacity: 0, filter: bl(c, 5) } })
        } else {
          go(inner, { opacity: 0, filter: bl(c, 5) }, { ms: c.t(120) })
          go(p, { width: '160px' }, { ms: mo(c, M.morphMs), ease: SPRING })
          go(p, { opacity: 0, transform: ty(c, SHIFT) }, { ms: d(c, 200) })
        }
      },
    },
    {
      name: 'Clip reveal',
      note: 'The panel is drawn full size and uncovered from a notch-sized window, 350ms ease-out.',
      play: (c) => {
        const p = $(c, 'p')
        const small = 'inset(108px 34px 0px 34px round 16px)'
        // Open, the window reaches past the edges so the panel keeps its shadow.
        const full = 'inset(-40px -40px -40px -40px round 56px)'
        if (c.on) {
          go(p, { opacity: 1 }, { ms: c.t(60), from: { opacity: 0 } })
          go(p, { clipPath: full }, { ms: mo(c, 350), from: { clipPath: small } })
          go($(c, 'in'), { opacity: 1 }, { ms: d(c, 150), delay: c.t(100), from: { opacity: 0 } })
        } else {
          go($(c, 'in'), { opacity: 0 }, { ms: c.t(100) })
          go(p, { clipPath: small }, { ms: mo(c, 300) })
          go(p, { opacity: 0 }, { ms: c.t(60), delay: c.rm ? 0 : c.t(260) })
        }
      },
    },
    {
      name: 'Scale from the bottom',
      note: 'A popover’s open: 98% to 100% from its bottom edge, with a fade. 200ms.',
      play: (c) =>
        c.on
          ? go($(c, 'p'), { opacity: 1, transform: 'scale(1)' }, { ms: d(c, 200), from: { opacity: 0, transform: sc(c, 0.98) } })
          : go($(c, 'p'), { opacity: 0, transform: sc(c, 0.98) }, { ms: d(c, 150) }),
    },
    {
      name: 'One surface',
      note: 'The notch itself grows into the panel: width, height and place spring together.',
      tag: 'Animates layout',
      play: (c) => {
        const p = $(c, 'p')
        const small = { width: '160px', height: '32px', bottom: '0px' }
        if (c.on) {
          go(p, { opacity: 1 }, { ms: c.rm ? d(c, 150) : 1, from: { opacity: 0 } })
          go(p, { width: `${PW}px`, height: '140px', bottom: '40px' }, { ms: mo(c, M.morphMs), ease: SPRING, from: small })
          go($(c, 'in'), { opacity: 1, filter: B0 }, { ms: d(c, 200), delay: c.rm ? 0 : c.t(150), from: { opacity: 0, filter: bl(c, 5) } })
        } else {
          go($(c, 'in'), { opacity: 0, filter: bl(c, 5) }, { ms: c.t(100) })
          go(p, small, { ms: mo(c, M.morphMs), ease: SPRING })
          go(p, { opacity: 0 }, { ms: c.rm ? d(c, 150) : c.t(60), delay: c.rm ? 0 : c.t(340) })
        }
      },
    },
    {
      name: 'From the notch, drawer curve',
      note: 'Scales from 97% at its bottom edge (where it comes from) on the iOS drawer curve, 300ms. Closes faster: 180ms.',
      tag: EMIL,
      play: (c) =>
        c.on
          ? go($(c, 'p'), { opacity: 1, transform: 'scale(1)' }, { ms: d(c, 300), ease: DRAWER, from: { opacity: 0, transform: sc(c, 0.97) } })
          : go($(c, 'p'), { opacity: 0, transform: sc(c, 0.97) }, { ms: d(c, 180) }),
    },
  ],
}

// The same open, with the notch widening underneath (what the overlay does):
// the four alternatives from Fable's review, 2026-12-08. A is what ships now.
const NW = 108
const openStage = (clip?: boolean) => () => (
  <>
    <Site />
    <Notch w={NW}>
      <div data-k="msg" style={LAYER}>
        <Dot c={C.red} />3 issues
      </div>
      <div data-k="hd" style={{ ...LAYER, opacity: 0 }}>
        <span style={{ width: 36, height: 5, borderRadius: 2.5, background: C.text3 }} />
      </div>
    </Notch>
    <Panel style={{ bottom: 40, height: 140, opacity: 0, transformOrigin: 'bottom center', ...(clip ? { clipPath: 'inset(100% -40px -40px -40px round 16px)' } : {}) }}>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 140, paddingBottom: 6 }}>{findingsList}</div>
    </Panel>
  </>
)
/** The notch's width and its words → handle swap, at the given timings. */
const notchTo = (c: Ctx, open: { ms: number; ease: string; delay?: number }, close: { ms: number; ease: string }) => {
  const n = $(c, 'n')
  const [out, inn] = c.on ? [$(c, 'msg'), $(c, 'hd')] : [$(c, 'hd'), $(c, 'msg')]
  const t = c.on ? open : close
  go(n, { width: `${c.on ? PW : NW}px` }, { ms: mo(c, t.ms), ease: t.ease, delay: c.rm ? 0 : c.t((c.on && open.delay) || 0) })
  go(out, { opacity: 0, filter: bl(c, 2) }, { ms: c.t(120) })
  go(inn, { opacity: 1, filter: B0 }, { ms: d(c, 180), from: { opacity: 0, filter: bl(c, 2) } })
}
const panelOpenNotch: Spec = {
  id: 'panel-open-notch',
  group: 'Panel',
  title: 'Panel opens, notch widens under it',
  what: 'Click: the notch widens to the panel’s width while the panel appears above it. Click again to close.',
  h: 250,
  stage: (i) => openStage(i === 4)(),
  opts: [
    {
      name: 'Shipping now',
      note: 'Panel scales from 97% at its bottom edge, notch widens with it: both 300ms on the drawer curve. Close: both 180ms ease-out.',
      play: (c) => {
        notchTo(c, { ms: 300, ease: DRAWER }, { ms: 180, ease: EASE_OUT })
        c.on
          ? go($(c, 'p'), { opacity: 1, transform: 'scale(1)' }, { ms: d(c, 300), ease: DRAWER, from: { opacity: 0, transform: sc(c, 0.97) } })
          : go($(c, 'p'), { opacity: 0, transform: sc(c, 0.97) }, { ms: d(c, 180), ease: EASE_OUT })
      },
    },
    {
      name: 'Notch leads',
      note: 'The notch widens first (220ms), the panel rises off it 30ms later from 98% (260ms). Close: panel 150ms, notch 180ms.',
      play: (c) => {
        notchTo(c, { ms: 220, ease: DRAWER }, { ms: 180, ease: EASE_OUT })
        c.on
          ? go($(c, 'p'), { opacity: 1, transform: 'scale(1)' }, { ms: d(c, 260), ease: DRAWER, delay: c.rm ? 0 : c.t(30), from: { opacity: 0, transform: sc(c, 0.98) } })
          : go($(c, 'p'), { opacity: 0, transform: sc(c, 0.98) }, { ms: d(c, 150), ease: EASE_OUT })
      },
    },
    {
      name: 'Rises, sides still',
      note: 'The panel grows in height only (96% to 100%), so its sides stay over the notch’s edges. 240ms with the notch; close 160ms.',
      play: (c) => {
        notchTo(c, { ms: 240, ease: DRAWER }, { ms: 160, ease: EASE_OUT })
        const small = c.rm ? 'scale(1)' : 'scale(1, 0.96)'
        c.on
          ? go($(c, 'p'), { opacity: 1, transform: 'scale(1)' }, { ms: d(c, 240), ease: DRAWER, from: { opacity: 0, transform: small } })
          : go($(c, 'p'), { opacity: 0, transform: small }, { ms: d(c, 160), ease: EASE_OUT })
      },
    },
    {
      name: 'Fade only',
      note: 'The panel just fades, 150ms; only the notch moves (250ms). Close: fade 100ms, notch 180ms. Nothing inside moves.',
      play: (c) => {
        notchTo(c, { ms: 250, ease: DRAWER }, { ms: 180, ease: EASE_OUT })
        c.on ? go($(c, 'p'), { opacity: 1 }, { ms: c.t(150), ease: EASE_OUT, from: { opacity: 0 } }) : go($(c, 'p'), { opacity: 0 }, { ms: c.t(100), ease: EASE_OUT })
      },
    },
    {
      name: 'Uncovered upward',
      note: 'The panel is drawn in place and uncovered from the bottom up, 260ms, with the notch. Content stays still. Close 160ms.',
      tag: 'Showier',
      play: (c) => {
        notchTo(c, { ms: 260, ease: DRAWER }, { ms: 160, ease: EASE_OUT })
        const shut = 'inset(100% -40px -40px -40px round 16px)'
        const full = 'inset(-40px -40px -40px -40px round 16px)'
        const p = $(c, 'p')
        if (c.rm) return c.on ? go(p, { opacity: 1, clipPath: full }, { ms: d(c, 150), from: { opacity: 0, clipPath: full } }) : go(p, { opacity: 0 }, { ms: d(c, 150) })
        if (c.on) {
          go(p, { opacity: 1 }, { ms: c.t(60), from: { opacity: 0 } })
          go(p, { clipPath: full }, { ms: c.t(260), ease: DRAWER, from: { clipPath: shut } })
        } else {
          go(p, { clipPath: shut }, { ms: c.t(160), ease: EASE_OUT })
          go(p, { opacity: 0 }, { ms: c.t(40), delay: c.t(140) })
        }
      },
    },
  ],
}

const H1 = 128
const H2 = 176
const pagePush: Spec = {
  id: 'page-push',
  group: 'Panel',
  title: 'Into a finding and back',
  what: 'Findings list → one finding (a taller page). Click again for ‹ Back.',
  h: 250,
  stage: () => (
    <>
      <Site />
      <Notch w={160} />
      <Panel style={{ bottom: 40, height: H1 }}>
        <div data-k="p1" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: H1 }}>
          {findingsList}
        </div>
        <div data-k="p2" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: H2, opacity: 0, padding: '10px 10px 12px', display: 'flex', flexDirection: 'column', gap: 8 }}>
          <span style={{ color: C.text2 }}>‹ Findings</span>
          <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <Num n={2} c={C.orange} />
            Low contrast on hero
          </span>
          <Bar w="92%" />
          <Bar w="70%" />
          <Bar w="80%" />
          <span style={{ marginTop: 'auto', alignSelf: 'flex-start', height: 24, padding: '0 10px', borderRadius: 12, background: C.primary, color: C.onPrimary, display: 'flex', alignItems: 'center' }}>Fix</span>
        </div>
      </Panel>
    </>
  ),
  opts: [
    {
      name: 'Current',
      note: `Old page out ${M.pageOutMs}ms, new in ${M.pageInMs}ms with ${SHIFT}px of travel and a 4px blur. Height springs.`,
      play: (c) => {
        const dir = c.on ? 1 : -1
        const [o, i] = pair(c, 'p1', 'p2')
        go($(c, 'p'), { height: `${c.on ? H2 : H1}px` }, { ms: mo(c, M.morphMs), ease: SPRING })
        go(o, { opacity: 0, filter: bl(c, 4), transform: tx(c, -SHIFT * dir) }, { ms: c.t(M.pageOutMs) })
        go(i, { opacity: 1, filter: B0, transform: X0 }, { ms: d(c, M.pageInMs), from: { opacity: 0, filter: bl(c, 4), transform: tx(c, SHIFT * dir) } })
      },
    },
    {
      name: 'Plain cross-fade',
      note: 'No travel, no blur: 150ms fade. Height springs.',
      play: (c) => {
        const [o, i] = pair(c, 'p1', 'p2')
        go($(c, 'p'), { height: `${c.on ? H2 : H1}px` }, { ms: mo(c, M.morphMs), ease: SPRING })
        go(o, { opacity: 0 }, { ms: c.t(150) })
        go(i, { opacity: 1 }, { ms: c.t(150), from: { opacity: 0 } })
      },
    },
    {
      name: 'Push across',
      note: 'The new page slides in from the side, iOS-style. 300ms.',
      tag: 'Travels past 3px',
      play: (c) => {
        const dir = c.on ? 1 : -1
        const [o, i] = pair(c, 'p1', 'p2')
        go($(c, 'p'), { height: `${c.on ? H2 : H1}px` }, { ms: mo(c, M.morphMs), ease: SPRING })
        go(o, { opacity: 0, transform: tx(c, `${-30 * dir}%`) }, { ms: d(c, 300) })
        go(i, { opacity: 1, transform: X0 }, { ms: d(c, 300), from: { opacity: 0, transform: tx(c, `${100 * dir}%`) } })
      },
    },
    {
      name: 'Room first',
      note: 'Height springs first; the old page goes in 100ms, the new one fades in once there’s room.',
      play: (c) => {
        const [o, i] = pair(c, 'p1', 'p2')
        go($(c, 'p'), { height: `${c.on ? H2 : H1}px` }, { ms: mo(c, M.morphMs), ease: SPRING })
        go(o, { opacity: 0 }, { ms: c.t(100) })
        go(i, { opacity: 1 }, { ms: d(c, 200), delay: c.rm ? 0 : c.t(250), from: { opacity: 0 } })
      },
    },
    {
      name: 'Blur bridges it',
      note: 'Height eases in and out, 300ms. Pages cross-fade through a 2px blur: out 150ms, in 200ms.',
      tag: EMIL,
      play: (c) => {
        const [o, i] = pair(c, 'p1', 'p2')
        go($(c, 'p'), { height: `${c.on ? H2 : H1}px` }, { ms: mo(c, 300), ease: EIO })
        go(o, { opacity: 0, filter: bl(c, 2) }, { ms: c.t(150) })
        go(i, { opacity: 1, filter: B0 }, { ms: c.t(200), from: { opacity: 0, filter: bl(c, 2) } })
      },
    },
  ],
}

const notice = (
  <div data-k="nt" style={{ display: 'none', alignItems: 'center', gap: 8, height: 36, margin: '0 8px 4px', padding: '0 10px', borderRadius: 10, background: C.fill, overflow: 'hidden', whiteSpace: 'nowrap' }}>
    <Dot c={C.orange} />
    <span style={{ flex: 1 }}>No agent connected</span>
    <span style={LINKISH}>Connect</span>
  </div>
)
const growPage = (fn: (c: Ctx, nt: HTMLElement, p: HTMLElement) => void) => (c: Ctx) => fn(c, $(c, 'nt')!, $(c, 'p')!)
const panelGrow: Spec = {
  id: 'panel-grow',
  group: 'Panel',
  title: 'Something appears inside a page',
  what: 'A notice lands at the top of Findings; the panel makes room. Click again to remove it.',
  h: 250,
  stage: () => (
    <>
      <Site />
      <Notch w={160} />
      <Panel style={{ bottom: 40, height: H1 }}>
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}>
          <Head>Findings</Head>
          {notice}
          <Row n={1} c={C.red} text="Button has no label" />
          <Row n={2} text="Low contrast on hero" />
          <Row n={3} c={C.purple} text="Spacing off the scale" style={{ marginBottom: 0 }} />
        </div>
      </Panel>
    </>
  ),
  opts: [
    {
      name: 'Current',
      note: `The notice is placed at once and fades in ${M.sectionMs}ms; the panel springs to its new height.`,
      play: growPage((c, nt, p) => {
        nt.style.display = c.on ? 'flex' : 'none'
        if (c.on) go(nt, { opacity: 1 }, { ms: c.t(M.sectionMs), ease: 'ease', from: { opacity: 0 } })
        go(p, { height: `${c.on ? H1 + 40 : H1}px` }, { ms: mo(c, M.morphMs), ease: SPRING })
      }),
    },
    {
      name: 'Unfold',
      note: 'The notice unfolds from 0 height while the panel grows with it, both 220ms ease-out.',
      play: growPage((c, nt, p) => {
        nt.style.display = 'flex'
        go(nt, { height: c.on ? '36px' : '0px', marginBottom: c.on ? '4px' : '0px' }, { ms: mo(c, 220), from: c.on ? { height: '0px', marginBottom: '0px' } : undefined })
        go(nt, { opacity: c.on ? 1 : 0 }, { ms: d(c, 220), from: c.on ? { opacity: 0 } : undefined })
        go(p, { height: `${c.on ? H1 + 40 : H1}px` }, { ms: mo(c, 220) })
      }),
    },
    {
      name: 'Instant room',
      note: 'The panel takes its new height at once; only the notice fades, 150ms.',
      play: growPage((c, nt, p) => {
        nt.style.display = c.on ? 'flex' : 'none'
        if (c.on) go(nt, { opacity: 1 }, { ms: c.t(150), from: { opacity: 0 } })
        go(p, { height: `${c.on ? H1 + 40 : H1}px` }, { ms: 1 })
      }),
    },
    {
      name: 'Room, then notice',
      note: 'The panel springs first; the notice fades in 200ms later. Leaving runs it backwards.',
      play: growPage((c, nt, p) => {
        if (c.on) {
          nt.style.display = 'flex'
          go(nt, { opacity: 1 }, { ms: c.t(150), delay: c.rm ? 0 : c.t(200), from: { opacity: 0 } })
          go(p, { height: `${H1 + 40}px` }, { ms: mo(c, M.morphMs), ease: SPRING })
        } else {
          go(nt, { opacity: 0 }, { ms: c.t(100) })
          c.later(() => {
            nt.style.display = 'none'
            go(p, { height: `${H1}px` }, { ms: mo(c, M.morphMs), ease: SPRING })
          }, c.t(100))
        }
      }),
    },
    {
      name: 'Height and opacity tuned together',
      note: 'In: height 250ms ease-in-out, opacity follows 50ms later. Out: opacity goes first (120ms), then the height (200ms).',
      tag: EMIL,
      play: growPage((c, nt, p) => {
        nt.style.display = 'flex'
        if (c.on) {
          go(nt, { height: '36px', marginBottom: '4px' }, { ms: mo(c, 250), ease: EIO, from: { height: '0px', marginBottom: '0px' } })
          go(nt, { opacity: 1 }, { ms: d(c, 200), delay: c.rm ? 0 : c.t(50), from: { opacity: 0 } })
          go(p, { height: `${H1 + 40}px` }, { ms: mo(c, 250), ease: EIO })
        } else {
          go(nt, { opacity: 0 }, { ms: c.t(120) })
          go(nt, { height: '0px', marginBottom: '0px' }, { ms: mo(c, 200), ease: EIO, delay: c.rm ? 0 : c.t(80) })
          go(p, { height: `${H1}px` }, { ms: mo(c, 200), ease: EIO, delay: c.rm ? 0 : c.t(80) })
        }
      }),
    },
  ],
}

const icon = (k: number) => <span key={k} style={{ position: 'absolute', left: 13, top: 13 + k * 32, width: 14, height: 14, borderRadius: 4, background: k === 2 ? C.icon : MONO[500] }} />
const skillRows = ['web-design-guidelines', 'emil-design-eng', 'fix-layout-shift'].map((t) => <Row key={t} text={t} right={<span style={{ color: C.text2 }}>Run</span>} />)
const section = (fn: (c: Ctx, o: HTMLElement, i: HTMLElement, dir: number) => void, rail: (c: Ctx) => void) => (c: Ctx) => {
  const [o, i] = pair(c, 's1', 's2')
  fn(c, o, i, c.on ? 1 : -1)
  rail(c)
}
/** The rail's highlight: the old one fades out as the new one fades in. */
const railFade = (ms: number) => (c: Ctx) => {
  const [o, i] = pair(c, 'h0', 'h1')
  go(o, { opacity: 0 }, { ms: ms === 1 ? 1 : c.t(ms), ease: 'ease' })
  go(i, { opacity: 1 }, { ms: ms === 1 ? 1 : c.t(ms), ease: 'ease', from: { opacity: 0 } })
}
const sectionSwitch: Spec = {
  id: 'section-switch',
  group: 'Panel',
  title: 'Switching sections on the rail',
  what: 'Findings → Skills from the rail. Same height, different content.',
  h: 220,
  stage: (i) => (
    <>
      <Site />
      <Notch w={160} />
      <Panel style={{ bottom: 40, height: 140 }}>
        <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 40 }}>
          {i === 2 || i === 4 ? (
            <span data-k="hl" style={{ position: 'absolute', left: 6, top: 6, width: 28, height: 28, borderRadius: 8, background: C.fill2 }} />
          ) : (
            <>
              <span data-k="h0" style={{ position: 'absolute', left: 6, top: 6, width: 28, height: 28, borderRadius: 8, background: C.fill2 }} />
              <span data-k="h1" style={{ position: 'absolute', left: 6, top: 38, width: 28, height: 28, borderRadius: 8, background: C.fill2, opacity: 0 }} />
            </>
          )}
          {[0, 1, 2].map(icon)}
        </div>
        <div style={{ position: 'absolute', left: 40, right: 0, top: 0, bottom: 0 }}>
          <div data-k="s1" style={{ position: 'absolute', inset: 0 }}>
            {findingsList}
          </div>
          <div data-k="s2" style={{ position: 'absolute', inset: 0, opacity: 0 }}>
            <Head>Skills</Head>
            {skillRows}
          </div>
        </div>
      </Panel>
    </>
  ),
  opts: [
    {
      name: 'Current',
      note: `A pure cross-fade: old page blurs out ${M.pageOutMs}ms, new one sharpens in ${M.pageInMs}ms. The rail’s highlight fades across, 150ms.`,
      play: section((c, o, i) => {
        go(o, { opacity: 0, filter: bl(c, 4) }, { ms: c.t(M.pageOutMs) })
        go(i, { opacity: 1, filter: B0 }, { ms: d(c, M.pageInMs), from: { opacity: 0, filter: bl(c, 4) } })
      }, railFade(150)),
    },
    {
      name: 'Plain fade',
      note: `Old page goes at once; the new one fades in ${M.sectionMs}ms. No blur.`,
      play: section((c, o, i) => {
        go(o, { opacity: 0, filter: B0 }, { ms: 1 })
        go(i, { opacity: 1, filter: B0 }, { ms: c.t(M.sectionMs), ease: 'ease', from: { opacity: 0, filter: B0 } })
      }, railFade(1)),
    },
    {
      name: 'Follows the rail',
      note: 'The highlight glides to its icon; content arrives from 3px in the same direction.',
      play: section((c, o, i, dir) => {
        go(o, { opacity: 0, transform: T0 }, { ms: 1 })
        go(i, { opacity: 1, transform: T0 }, { ms: d(c, 150), from: { opacity: 0, transform: ty(c, SHIFT * dir) } })
      }, (c) => go($(c, 'hl'), { transform: `translateY(${c.on ? 32 : 0}px)` }, { ms: mo(c, 300), ease: SPRING })),
    },
    {
      name: 'Instant',
      note: 'No motion: what a keyboard switch already does. The rail shows where you are.',
      play: section((c, o, i) => {
        go(o, { opacity: 0 }, { ms: 1 })
        go(i, { opacity: 1 }, { ms: 1 })
      }, railFade(1)),
    },
    {
      name: 'Quick, and none from the keyboard',
      note: 'Switching is frequent: a 120ms fade through 2px of blur, and the highlight slides 200ms ease-in-out. From the keyboard, nothing animates.',
      tag: EMIL,
      play: section((c, o, i) => {
        go(o, { opacity: 0, filter: B0 }, { ms: 1 })
        go(i, { opacity: 1, filter: B0 }, { ms: c.t(120), from: { opacity: 0, filter: bl(c, 2) } })
      }, (c) => go($(c, 'hl'), { transform: `translateY(${c.on ? 32 : 0}px)` }, { ms: mo(c, 200), ease: EIO })),
    },
  ],
}

const RS_H = 96
const folder = (fn: (c: Ctx, rs: HTMLElement, ch: HTMLElement) => void) => (c: Ctx) => fn(c, $(c, 'rs')!, $(c, 'ch')!)
const chev = (c: Ctx, ch: HTMLElement, ms: number) => go(ch, { transform: c.on ? 'rotate(-90deg)' : 'rotate(0deg)' }, { ms, ease: 'ease' })
const folderOpen: Spec = {
  id: 'folder',
  group: 'Panel',
  title: 'A folder opens and closes',
  what: 'Skills grouped by folder. Click to close “Installed”; what’s below has to move.',
  h: 230,
  stage: () => (
    <>
      <Site />
      <Panel style={{ top: 12 }}>
        <div style={{ padding: '6px 0' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, height: 28, padding: '0 10px', color: C.text2 }}>
            Installed
            <span data-k="ch" style={{ display: 'flex' }}>
              <Chev />
            </span>
          </div>
          <div data-k="rs" style={{ overflow: 'hidden', height: RS_H }}>
            {skillRows}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, height: 28, padding: '0 10px', color: C.text2 }}>
            Project
            <span style={{ display: 'flex' }}>
              <Chev />
            </span>
          </div>
          <Row text="check-tokens" right={<span style={{ color: C.text2 }}>Run</span>} />
        </div>
      </Panel>
    </>
  ),
  opts: [
    {
      name: 'Current',
      note: 'The chevron turns 200ms; the rows come and go at once and what’s below jumps. (The panel itself glides to its new height.)',
      play: folder((c, rs, ch) => {
        chev(c, ch, c.t(200))
        rs.style.display = c.on ? 'none' : 'block'
      }),
    },
    {
      name: 'Fold',
      note: 'Rows fold to nothing and back, 220ms ease-out; what’s below glides with them.',
      play: folder((c, rs, ch) => {
        chev(c, ch, c.t(200))
        go(rs, { height: c.on ? '0px' : `${RS_H}px` }, { ms: mo(c, 220) })
        go(rs, { opacity: c.on ? 0 : 1 }, { ms: d(c, 220) })
      }),
    },
    {
      name: 'Spring fold, rows in turn',
      note: `Height springs ${M.morphMs}ms; opening, each row fades in 30ms after the last.`,
      play: folder((c, rs, ch) => {
        chev(c, ch, c.t(200))
        go(rs, { height: c.on ? '0px' : `${RS_H}px` }, { ms: mo(c, c.on ? 220 : M.morphMs), ease: c.on ? EASE_OUT : SPRING })
        ;[...rs.children].forEach((r, k) => go(r, { opacity: c.on ? 0 : 1 }, { ms: d(c, c.on ? 120 : 180), delay: c.on || c.rm ? 0 : c.t(60 + k * 30), from: c.on ? undefined : { opacity: 0 } }))
      }),
    },
    {
      name: 'Instant',
      note: 'Nothing moves, the chevron included.',
      play: folder((c, rs, ch) => {
        chev(c, ch, 1)
        rs.style.display = c.on ? 'none' : 'block'
      }),
    },
    {
      name: 'Fold, rows in turn',
      note: 'Opens in 200ms, closes in 150ms. Rows settle down 3px at 0, 40 and 70ms. Chevron 150ms ease-out.',
      tag: EMIL,
      play: folder((c, rs, ch) => {
        go(ch, { transform: c.on ? 'rotate(-90deg)' : 'rotate(0deg)' }, { ms: c.t(150) })
        go(rs, { height: c.on ? '0px' : `${RS_H}px` }, { ms: mo(c, c.on ? 150 : 200), ease: EIO })
        ;[...rs.children].forEach((r, k) =>
          c.on
            ? go(r, { opacity: 0, transform: T0 }, { ms: c.t(100) })
            : go(r, { opacity: 1, transform: T0 }, { ms: d(c, 200), delay: c.rm ? 0 : c.t([0, 40, 70][k] ?? 90), from: { opacity: 0, transform: ty(c, -SHIFT) } }),
        )
      }),
    },
  ],
}

const COMPACT = 150
const WIDE = 236
const panelSize: Spec = {
  id: 'panel-size',
  group: 'Panel',
  title: 'Compact ↔ Expanded',
  what: 'The panel widens to two columns (list and detail). Click again to go back.',
  h: 220,
  stage: () => (
    <>
      <Site />
      <Notch w={150} />
      <Panel style={{ bottom: 40, width: COMPACT, height: 140 }}>
        <div data-k="c1" style={{ position: 'absolute', left: '50%', translate: '-50% 0', top: 0, width: COMPACT }}>
          {findingsList}
        </div>
        <div data-k="c2" style={{ position: 'absolute', left: '50%', translate: '-50% 0', top: 0, width: WIDE, display: 'flex', opacity: 0 }}>
          <div style={{ width: 110, flex: '0 0 110px', borderRight: `1px solid ${C.hairline}` }}>
            <Head>Findings</Head>
            {[1, 2, 3].map((n) => (
              <Row key={n} n={n} c={[C.red, C.orange, C.purple][n - 1]} text={['No label', 'Contrast', 'Spacing'][n - 1]} style={n === 2 ? { background: C.selected, margin: '0 4px', borderRadius: 8, padding: '0 6px' } : undefined} />
            ))}
          </div>
          <div style={{ flex: 1, padding: '10px 10px', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <span>Low contrast</span>
            <Bar w="90%" />
            <Bar w="70%" />
            <Bar w="80%" />
          </div>
        </div>
      </Panel>
    </>
  ),
  opts: [
    {
      name: 'Current',
      note: `Width springs ${M.morphMs}ms. The old layout goes at once; the new one sharpens in ${M.pageInMs}ms.`,
      play: (c) => {
        const [o, i] = pair(c, 'c1', 'c2')
        go($(c, 'p'), { width: `${c.on ? WIDE : COMPACT}px` }, { ms: mo(c, M.morphMs), ease: SPRING })
        go(o, { opacity: 0, filter: B0 }, { ms: 1 })
        go(i, { opacity: 1, filter: B0 }, { ms: d(c, M.pageInMs), from: { opacity: 0, filter: bl(c, 4) } })
      },
    },
    {
      name: 'Cross-fade',
      note: 'Width springs; the two layouts cross-fade over 150ms.',
      play: (c) => {
        const [o, i] = pair(c, 'c1', 'c2')
        go($(c, 'p'), { width: `${c.on ? WIDE : COMPACT}px` }, { ms: mo(c, M.morphMs), ease: SPRING })
        go(o, { opacity: 0 }, { ms: c.t(150) })
        go(i, { opacity: 1 }, { ms: c.t(150), from: { opacity: 0 } })
      },
    },
    {
      name: 'Out, resize, in',
      note: 'Old layout out 100ms, width 300ms ease-out, new layout in 150ms.',
      play: (c) => {
        const [o, i] = pair(c, 'c1', 'c2')
        go(o, { opacity: 0 }, { ms: c.t(100) })
        go($(c, 'p'), { width: `${c.on ? WIDE : COMPACT}px` }, { ms: mo(c, 300), delay: c.t(100) })
        go(i, { opacity: 1 }, { ms: d(c, 150), delay: c.t(c.rm ? 100 : 400), from: { opacity: 0 } })
      },
    },
    {
      name: 'Settle, then show',
      note: 'The old layout fades as the width springs; the new one waits until it has settled.',
      play: (c) => {
        const [o, i] = pair(c, 'c1', 'c2')
        go($(c, 'p'), { width: `${c.on ? WIDE : COMPACT}px` }, { ms: mo(c, M.morphMs), ease: SPRING })
        go(o, { opacity: 0 }, { ms: c.t(150) })
        go(i, { opacity: 1 }, { ms: d(c, 150), delay: c.rm ? 0 : c.t(350), from: { opacity: 0 } })
      },
    },
    {
      name: 'Morph and blur',
      note: 'Width eases in and out, 300ms. The layouts cross-fade through a 2px blur: out 120ms, in 200ms.',
      tag: EMIL,
      play: (c) => {
        const [o, i] = pair(c, 'c1', 'c2')
        go($(c, 'p'), { width: `${c.on ? WIDE : COMPACT}px` }, { ms: mo(c, 300), ease: EIO })
        go(o, { opacity: 0, filter: bl(c, 2) }, { ms: c.t(120) })
        go(i, { opacity: 1, filter: B0 }, { ms: c.t(200), from: { opacity: 0, filter: bl(c, 2) } })
      },
    },
  ],
}

const switchRow: Spec = {
  id: 'switch',
  group: 'Panel',
  title: 'Switch',
  what: 'A setting turned on and off.',
  h: 90,
  stage: () => (
    <>
      <Site />
      <Panel style={{ top: '50%', transform: 'translateY(-50%)' }}>
        <Row
          text="Show pins on the page"
          style={{ height: 40 }}
          right={
            <span data-k="tr" style={{ position: 'relative', width: 26, height: 16, flex: '0 0 26px', borderRadius: 8, background: C.track }}>
              <span data-k="th" style={{ position: 'absolute', left: 2, top: 2, width: 12, height: 12, borderRadius: 6, background: MONO[0] }} />
            </span>
          }
        />
      </Panel>
    </>
  ),
  opts: [
    {
      name: 'Current',
      note: 'The knob slides 200ms ease-out; the track colours in 200ms.',
      play: (c) => {
        go($(c, 'tr'), { backgroundColor: v(c, c.on ? 'primary' : 'track') }, { ms: c.t(200), ease: 'ease' })
        go($(c, 'th'), { transform: `translateX(${c.on ? 10 : 0}px)`, backgroundColor: c.on ? v(c, 'on-primary') : MONO[0] }, { ms: c.t(200) })
      },
    },
    {
      name: 'Spring',
      note: `The knob springs ${M.morphMs}ms and settles with a hair of overshoot.`,
      play: (c) => {
        go($(c, 'tr'), { backgroundColor: v(c, c.on ? 'primary' : 'track') }, { ms: c.t(200), ease: 'ease' })
        go($(c, 'th'), { transform: `translateX(${c.on ? 10 : 0}px)`, backgroundColor: c.on ? v(c, 'on-primary') : MONO[0] }, { ms: c.t(M.morphMs), ease: SPRING })
      },
    },
    {
      name: 'Stretch',
      note: 'The knob stretches to 16px as it leaves, then lands at 12px. 260ms.',
      play: (c) => {
        go($(c, 'tr'), { backgroundColor: v(c, c.on ? 'primary' : 'track') }, { ms: c.t(200), ease: 'ease' })
        const [a, b] = c.on ? [0, 10] : [10, 0]
        raw($(c, 'th'), [
          { transform: `translateX(${a}px)`, width: '12px', backgroundColor: c.on ? MONO[0] : v(c, 'on-primary') },
          { transform: `translateX(${c.on ? 0 : 6}px)`, width: c.rm ? '12px' : '16px', offset: 0.35 },
          { transform: `translateX(${b}px)`, width: '12px', backgroundColor: c.on ? v(c, 'on-primary') : MONO[0] },
        ], { ms: c.t(260) })
      },
    },
    {
      name: 'Instant',
      note: 'Snaps. The state is the feedback.',
      play: (c) => {
        go($(c, 'tr'), { backgroundColor: v(c, c.on ? 'primary' : 'track') }, { ms: 1 })
        go($(c, 'th'), { transform: `translateX(${c.on ? 10 : 0}px)`, backgroundColor: c.on ? v(c, 'on-primary') : MONO[0] }, { ms: 1 })
      },
    },
    {
      name: 'Ease-in-out slide',
      note: 'The knob moves on screen, so ease-in-out, 200ms. The track’s colour is a plain ease, 150ms.',
      tag: EMIL,
      play: (c) => {
        go($(c, 'tr'), { backgroundColor: v(c, c.on ? 'primary' : 'track') }, { ms: c.t(150), ease: 'ease' })
        go($(c, 'th'), { transform: `translateX(${c.on ? 10 : 0}px)`, backgroundColor: c.on ? v(c, 'on-primary') : MONO[0] }, { ms: c.t(200), ease: EIO })
      },
    },
  ],
}

const label = (fn: (c: Ctx, o: HTMLElement, i: HTMLElement) => void) => (c: Ctx) => {
  fn(c, $(c, 'l1')!, $(c, 'l2')!)
  c.later(() => fn(c, $(c, 'l2')!, $(c, 'l1')!), c.t(1400))
}
const labelSwap: Spec = {
  id: 'label-swap',
  group: 'Panel',
  title: 'A label changes in place',
  what: 'Copy prompt → Copied → Copy prompt. Its cell fits the longest word, so “Open” never moves.',
  h: 90,
  trigger: 'seq',
  seq: 1900,
  stage: () => (
    <>
      <Site />
      <Panel style={{ top: '50%', transform: 'translateY(-50%)' }}>
        <Row
          text="Prompt for #2"
          style={{ height: 40 }}
          right={
            <span style={{ display: 'flex', gap: 12 }}>
              <span style={{ display: 'inline-grid', justifyItems: 'end', ...LINKISH }}>
                <span data-k="l1" style={{ gridArea: '1/1' }}>Copy prompt</span>
                <span data-k="l2" style={{ gridArea: '1/1', opacity: 0 }}>Copied</span>
              </span>
              <span style={LINKISH}>Open</span>
            </span>
          }
        />
      </Panel>
    </>
  ),
  opts: [
    { name: 'Current', note: 'Swaps at once. Quick and quiet.', play: label((c, o, i) => (go(o, { opacity: 0 }, { ms: 1 }), go(i, { opacity: 1 }, { ms: 1 }))) },
    {
      name: 'Cross-fade',
      note: '150ms fade between the two words.',
      play: label((c, o, i) => (go(o, { opacity: 0 }, { ms: c.t(150), ease: 'ease' }), go(i, { opacity: 1 }, { ms: c.t(150), ease: 'ease', from: { opacity: 0 } }))),
    },
    {
      name: 'Roll',
      note: 'Old word rises 3px out, new one rises 3px in. 150ms.',
      play: label((c, o, i) => (go(o, { opacity: 0, transform: ty(c, -SHIFT) }, { ms: c.t(150) }), go(i, { opacity: 1, transform: T0 }, { ms: c.t(150), from: { opacity: 0, transform: ty(c, SHIFT) } }))),
    },
    {
      name: 'Blur swap',
      note: 'Cross-fade through a 3px blur, 150ms.',
      play: label((c, o, i) => (go(o, { opacity: 0, filter: bl(c, 3) }, { ms: c.t(150) }), go(i, { opacity: 1, filter: B0 }, { ms: c.t(150), from: { opacity: 0, filter: bl(c, 3) } }))),
    },
    {
      name: 'Blur and settle',
      note: 'Old word out in 100ms; the new one sharpens from 2px of blur and 97% size in 160ms.',
      tag: EMIL,
      play: label((c, o, i) => (go(o, { opacity: 0, filter: bl(c, 2), transform: 'scale(1)' }, { ms: c.t(100) }), go(i, { opacity: 1, filter: B0, transform: 'scale(1)' }, { ms: c.t(160), from: { opacity: 0, filter: bl(c, 2), transform: sc(c, 0.97) } }))),
    },
  ],
}

// ════ Findings ══════════════════════════════════════════════════════════════

const rowLeave = (fn: (c: Ctx, r: HTMLElement) => void) => (c: Ctx) => fn(c, $(c, 'r2')!)
const leaveRow: Spec = {
  id: 'row-leave',
  group: 'Findings',
  title: 'A finding leaves the list',
  what: '#2 is dismissed; the rows under it close the gap. Click again to bring it back.',
  h: 220,
  stage: () => (
    <>
      <Site />
      <Panel style={{ top: 12 }}>
        <Head>Findings</Head>
        <Row n={1} c={C.red} text="Button has no label" />
        <Row k="r2" n={2} text="Low contrast on hero" />
        <div data-k="below">
          <Row n={3} c={C.purple} text="Spacing off the scale" />
          <Row n={4} c={C.purple} text="Two type sizes in a row" />
          <div style={{ padding: '4px 10px 10px', color: C.text2 }}>4 open</div>
        </div>
      </Panel>
    </>
  ),
  opts: [
    {
      name: 'Current',
      note: 'Folds to nothing as it fades, 220ms ease-out; rows below glide up with it.',
      play: rowLeave((c, r) => {
        go(r, { height: c.on ? '0px' : '32px' }, { ms: mo(c, 220) })
        go(r, { opacity: c.on ? 0 : 1 }, { ms: d(c, 220) })
      }),
    },
    {
      name: 'Fade, then close',
      note: 'Fades in 120ms where it is, then the gap closes over 200ms.',
      play: rowLeave((c, r) => {
        go(r, { opacity: c.on ? 0 : 1 }, { ms: d(c, c.on ? 120 : 150), delay: c.on || c.rm ? 0 : c.t(150) })
        go(r, { height: c.on ? '0px' : '32px' }, { ms: mo(c, 200), delay: c.on && !c.rm ? c.t(100) : 0 })
      }),
    },
    {
      name: 'Rows spring up',
      note: 'It fades in place; then it’s gone and the rows below spring into the gap.',
      play: (c) => {
        const r = $(c, 'r2')!
        const below = $(c, 'below')!
        if (c.on) {
          go(r, { opacity: 0 }, { ms: d(c, 120) })
          c.later(() => {
            r.style.display = 'none'
            raw(below, [{ transform: c.rm ? T0 : 'translateY(32px)' }, { transform: T0 }], { ms: mo(c, M.morphMs), ease: SPRING })
          }, c.t(120))
        } else {
          r.style.display = 'flex'
          raw(below, [{ transform: c.rm ? T0 : 'translateY(-32px)' }, { transform: T0 }], { ms: mo(c, M.morphMs), ease: SPRING })
          go(r, { opacity: 1 }, { ms: d(c, 150), delay: c.rm ? 0 : c.t(150) })
        }
      },
    },
    {
      name: 'Nudge and fold',
      note: 'Slides 3px right as it fades (150ms), then folds (220ms).',
      play: rowLeave((c, r) => {
        go(r, { opacity: c.on ? 0 : 1, transform: c.on ? tx(c, SHIFT) : X0 }, { ms: d(c, 150), delay: c.on || c.rm ? 0 : c.t(120) })
        go(r, { height: c.on ? '0px' : '32px' }, { ms: mo(c, 220), delay: c.on && !c.rm ? c.t(60) : 0 })
      }),
    },
    {
      name: 'Quick out, then close',
      note: 'Fades and shrinks to 97% from its left edge in 120ms; the gap closes 180ms ease-in-out. Coming back is slower: 200ms.',
      tag: EMIL,
      play: rowLeave((c, r) => {
        r.style.transformOrigin = 'left center'
        if (c.on) {
          go(r, { opacity: 0, transform: sc(c, 0.97) }, { ms: c.t(120) })
          go(r, { height: '0px' }, { ms: mo(c, 180), ease: EIO, delay: c.rm ? 0 : c.t(40) })
        } else {
          go(r, { height: '32px' }, { ms: mo(c, 200), ease: EIO })
          go(r, { opacity: 1, transform: 'scale(1)' }, { ms: d(c, 200), delay: c.rm ? 0 : c.t(80) })
        }
      }),
    },
  ],
}

const arrive = (fold: false | { ms: number; ease: string }, glow: number) => (c: Ctx) => {
  if (!c.on) return c.reset()
  const r = $(c, 'nr')!
  r.style.display = 'flex'
  if (fold && !c.rm) raw(r, [{ height: '0px', opacity: 0 }, { height: '32px', opacity: 1 }], { ms: c.t(fold.ms), ease: fold.ease })
  else if (fold) raw(r, [{ opacity: 0 }, { opacity: 1 }], { ms: c.t(150) })
  if (glow) raw(r, [{ backgroundColor: SEL(c) }, { backgroundColor: SEL(c), offset: 0.8 }, { backgroundColor: 'rgba(0,0,0,0)' }], { ms: c.t(glow), ease: 'ease' }, 'glow')
}
const arriveRow: Spec = {
  id: 'row-arrive',
  group: 'Findings',
  title: 'A new finding arrives',
  what: 'A run reports #1 while the list is open. Click again to reset.',
  h: 220,
  stage: () => (
    <>
      <Site />
      <Panel style={{ top: 12 }}>
        <Head>Findings</Head>
        <Row k="nr" n={1} c={C.red} text="Button has no label" style={{ display: 'none', overflow: 'hidden' }} />
        <Row n={2} text="Low contrast on hero" />
        <Row n={3} c={C.purple} text="Spacing off the scale" />
        <Row n={4} c={C.purple} text="Two type sizes in a row" />
        <div style={{ padding: '4px 10px 10px', color: C.text2 }}>From web-design-guidelines</div>
      </Panel>
    </>
  ),
  opts: [
    { name: 'Current', note: `Unfolds in 220ms and stays highlighted, fading out over ${OLD.freshMs / 1000}s.`, play: arrive({ ms: 220, ease: EASE_OUT }, OLD.freshMs) },
    { name: 'Unfold only', note: 'Unfolds in 220ms. No highlight.', play: arrive({ ms: 220, ease: EASE_OUT }, 0) },
    { name: 'Highlight only', note: 'Placed at once (rows below jump); the highlight marks it.', play: arrive(false, OLD.freshMs) },
    { name: 'Spring, short glow', note: `Unfolds on the ${M.morphMs}ms spring; highlight fades over 1.5s.`, play: arrive({ ms: M.morphMs, ease: SPRING }, 1500) },
    {
      name: 'Unfold, settle, brief glow',
      note: 'Opens 200ms ease-in-out while the row settles down 3px on ease-out; the highlight fades over 1s.',
      tag: EMIL,
      play: (c) => {
        if (!c.on) return c.reset()
        const r = $(c, 'nr')!
        r.style.display = 'flex'
        if (!c.rm) raw(r, [{ height: '0px' }, { height: '32px' }], { ms: c.t(200), ease: EIO }, 'h')
        go(r, { opacity: 1, transform: T0 }, { ms: d(c, 220), from: { opacity: 0, transform: ty(c, -SHIFT) } })
        raw(r, [{ backgroundColor: SEL(c) }, { backgroundColor: SEL(c), offset: 0.4 }, { backgroundColor: 'rgba(0,0,0,0)' }], { ms: c.t(1000), ease: 'ease' }, 'glow')
      },
    },
  ],
}

const fixed = (c: Ctx, how: 'instant' | 'fade' | 'pop') => {
  const pop = how === 'pop'
  go($(c, 'ck'), { opacity: 1, transform: 'scale(1)' }, { ms: how === 'instant' ? 1 : d(c, pop ? 250 : 150), ease: pop ? EASE_POP : 'ease', from: { opacity: 0, transform: pop ? sc(c, 0.8) : 'scale(1)' } })
  go($(c, 'l2'), { opacity: 0 }, { ms: c.t(120) })
}
const note = (c: Ctx, how: 'fade' | 'fold' | 'drop') => {
  const n = $(c, 'note')!
  n.style.display = 'block'
  if (how === 'fold' && !c.rm) raw(n, [{ height: '0px', opacity: 0 }, { height: `${n.scrollHeight}px`, opacity: 1 }], { ms: c.t(220) })
  else go(n, { opacity: 1, transform: T0 }, { ms: d(c, 200), from: { opacity: 0, transform: how === 'drop' ? ty(c, -SHIFT) : T0 } })
}
const fixFlow = (wait: (c: Ctx) => void, done: (c: Ctx) => void) => (c: Ctx) => {
  if (!c.on) return c.reset()
  go($(c, 'l1'), { opacity: 0 }, { ms: 1 })
  go($(c, 'l2'), { opacity: 1 }, { ms: 1 })
  wait(c)
  c.later(() => done(c), c.t(1500))
}
const fix: Spec = {
  id: 'fix',
  group: 'Findings',
  title: 'Fix → Sent → Fixed',
  what: 'Press Fix: sent to the agent, it works, it reports back with a note. Click again to reset.',
  h: 140,
  stage: () => (
    <>
      <Site />
      <Panel style={{ top: 22 }}>
        <div style={{ height: 40, display: 'flex', alignItems: 'center', gap: 8, padding: '0 10px', whiteSpace: 'nowrap' }}>
          <span style={{ position: 'relative', width: 18, height: 18, flex: '0 0 18px' }}>
            <Num k="num" n={2} c={C.orange} />
            <Num k="ck" n={<Check />} c={C.green} style={{ position: 'absolute', inset: 0, opacity: 0 }} />
            <span data-k="sp" style={{ position: 'absolute', inset: -3, borderRadius: '50%', border: '2px solid transparent', borderTopColor: C.text, display: 'none' }} />
            <svg data-k="rg" width="26" height="26" viewBox="0 0 26 26" style={{ position: 'absolute', left: -4, top: -4, display: 'none' }} aria-hidden>
              <circle data-k="rgc" cx="13" cy="13" r="11.5" fill="none" stroke={C.text} strokeWidth="2" strokeLinecap="round" strokeDasharray={2 * Math.PI * 11.5} transform="rotate(-90 13 13)" style={{ strokeDashoffset: 2 * Math.PI * 11.5 }} />
            </svg>
          </span>
          <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis' }}>Low contrast on hero</span>
          <span style={{ display: 'inline-grid', justifyItems: 'end' }}>
            <span data-k="l1" style={{ gridArea: '1/1', ...LINKISH }}>Fix</span>
            <span data-k="l2" style={{ gridArea: '1/1', opacity: 0, color: C.text2 }}>Sent</span>
          </span>
        </div>
        <div data-k="note" style={{ display: 'none', overflow: 'hidden' }}>
          <div style={{ padding: '0 10px 12px 36px', color: C.text2 }}>Raised the text to 4.5:1.</div>
        </div>
      </Panel>
    </>
  ),
  opts: [
    {
      name: 'Current',
      note: 'A ring turns .8s while it waits; then the dot is a green check at once, and the note fades in 200ms.',
      play: fixFlow(
        (c) => {
          const sp = $(c, 'sp')!
          sp.style.display = 'block'
          raw(sp, [{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }], { ms: c.t(800), ease: 'linear', iterations: Infinity })
        },
        (c) => {
          $(c, 'sp')!.style.display = 'none'
          fixed(c, 'instant')
          note(c, 'fade')
        },
      ),
    },
    {
      name: 'Check pops, note unfolds',
      note: 'Same ring; the check pops from 80%, and the note unfolds so the row grows smoothly.',
      play: fixFlow(
        (c) => {
          const sp = $(c, 'sp')!
          sp.style.display = 'block'
          raw(sp, [{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }], { ms: c.t(800), ease: 'linear', iterations: Infinity })
        },
        (c) => {
          $(c, 'sp')!.style.display = 'none'
          fixed(c, 'pop')
          note(c, 'fold')
        },
      ),
    },
    {
      name: 'Breathing dot',
      note: 'No ring: the number breathes while it waits. The note drops 3px into place.',
      play: fixFlow(
        (c) => raw($(c, 'num'), [{ opacity: 1 }, { opacity: 0.4 }, { opacity: 1 }], { ms: c.t(1200), ease: 'ease-in-out', iterations: Infinity }),
        (c) => {
          stop($(c, 'num'))
          fixed(c, 'fade')
          note(c, 'drop')
        },
      ),
    },
    {
      name: 'Filling ring',
      note: 'A ring fills toward 90% while it waits and closes when the agent reports.',
      play: fixFlow(
        (c) => {
          $(c, 'rg')!.style.display = 'block'
          go($(c, 'rgc'), { strokeDashoffset: `${2 * Math.PI * 11.5 * 0.1}px` }, { ms: c.t(1400) })
        },
        (c) => {
          go($(c, 'rgc'), { strokeDashoffset: '0px' }, { ms: c.t(200) })
          c.later(() => {
            go($(c, 'rg'), { opacity: 0 }, { ms: c.t(150) })
            fixed(c, 'fade')
            note(c, 'fold')
          }, c.t(220))
        },
      ),
    },
    {
      name: 'Fast ring, blurred check',
      note: 'A quicker .6s ring (the wait feels shorter). The check cross-fades in through 2px of blur, 150ms; the note unfolds 200ms.',
      tag: EMIL,
      play: fixFlow(
        (c) => {
          const sp = $(c, 'sp')!
          sp.style.display = 'block'
          raw(sp, [{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }], { ms: c.t(600), ease: 'linear', iterations: Infinity })
        },
        (c) => {
          $(c, 'sp')!.style.display = 'none'
          go($(c, 'ck'), { opacity: 1, filter: B0 }, { ms: c.t(150), from: { opacity: 0, filter: bl(c, 2) } })
          go($(c, 'l2'), { opacity: 0 }, { ms: c.t(100) })
          note(c, 'fold')
        },
      ),
    },
  ],
}

const loaded = (fn: (c: Ctx, real: HTMLElement) => void) => (c: Ctx) => {
  if (!c.on) return c.reset()
  $(c, 'sk')!.style.display = 'none'
  const real = $(c, 'real')!
  real.style.display = 'block'
  fn(c, real)
}
const skelBars = (i: number) =>
  [150, 110, 130].map((w, k) => (
    <div key={k} style={{ height: 32, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 5, padding: '0 10px', animation: i === 3 ? `mo-skel 1.2s ease-in-out ${k * 0.15}s infinite` : undefined }}>
      {i === 1 ? (
        <>
          <span data-shimmer-bar style={{ width: w, height: 8, borderRadius: 4 }} />
          <span data-shimmer-bar style={{ width: w * 0.6, height: 6, borderRadius: 3 }} />
        </>
      ) : (
        <>
          <Bar w={w} h={8} />
          <Bar w={w * 0.6} h={6} o={0.6} />
        </>
      )}
    </div>
  ))
const skeleton: Spec = {
  id: 'loading-list',
  group: 'Findings',
  title: 'A list loading',
  what: 'Skills while the folders are read. Click to load; again to reset.',
  h: 180,
  stage: (i) => (
    <>
      <Site />
      <Panel style={{ top: 12 }}>
        <Head>Skills</Head>
        <div style={{ paddingBottom: 8 }}>
          <div data-k="sk" style={{ animation: i === 0 ? 'mo-skel 1.2s ease-in-out infinite' : i === 4 ? 'mo-late 200ms cubic-bezier(0.23, 1, 0.32, 1) 300ms both' : undefined }}>
            {skelBars(i)}
          </div>
          <div data-k="real" style={{ display: 'none' }}>
            {skillRows}
          </div>
        </div>
      </Panel>
    </>
  ),
  opts: [
    { name: 'Current', note: 'Bars pulse together, 50% to 100%, 1.2s. Rows replace them at once.', play: loaded(() => {}) },
    { name: 'Shimmer', note: 'A light band sweeps across the bars, 1.4s. Rows fade in 150ms.', play: loaded((c, r) => go(r, { opacity: 1 }, { ms: c.t(150), from: { opacity: 0 } })) },
    { name: 'Still bars', note: 'Bars don’t move: most folders load in a blink. Rows fade in 200ms.', play: loaded((c, r) => go(r, { opacity: 1 }, { ms: c.t(200), from: { opacity: 0 } })) },
    {
      name: 'Rows in turn',
      note: 'Each bar pulses 150ms after the one above; rows fade in 40ms apart.',
      play: loaded((c, r) => [...r.children].forEach((x, k) => go(x, { opacity: 1 }, { ms: c.t(150), delay: c.t(k * 40), from: { opacity: 0 } }))),
    },
    {
      name: 'No flash, then in turn',
      note: 'Bars only fade in if loading takes over 300ms, so a quick load never flashes them. Rows settle in at 0, 40 and 70ms.',
      tag: EMIL,
      play: loaded((c, r) => [...r.children].forEach((x, k) => go(x, { opacity: 1, transform: T0 }, { ms: d(c, 200), delay: c.rm ? 0 : c.t([0, 40, 70][k] ?? 90), from: { opacity: 0, transform: ty(c, SHIFT) } }))),
    },
  ],
}

const press = (down: (c: Ctx, b: HTMLElement, r: HTMLElement) => void, up: (c: Ctx, b: HTMLElement, r: HTMLElement) => void) => (c: Ctx) => {
  const b = $(c, 'btn')!
  const r = $(c, 'row')!
  down(c, b, r)
  c.later(() => up(c, b, r), c.t(260))
}
const rowBg = (c: Ctx, r: HTMLElement, on: boolean, ms: number) => go(r, { backgroundColor: on ? v(c, 'fill2') : 'rgba(0,0,0,0)' }, { ms, ease: 'ease' })
const pressFeedback: Spec = {
  id: 'press',
  group: 'Findings',
  title: 'Pressing a row and a button',
  what: 'What a press looks like on a finding row and on Fix all. Plays a press and release.',
  h: 140,
  trigger: 'seq',
  seq: 700,
  stage: () => (
    <>
      <Site />
      <Panel style={{ top: 18 }}>
        <div style={{ padding: 6 }}>
          <Row k="row" n={2} text="Low contrast on hero" style={{ borderRadius: 10, padding: '0 4px' }} right={<span style={{ color: C.text2 }}>›</span>} />
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '0 10px 10px' }}>
          <span data-k="btn" style={{ height: 24, padding: '0 10px', borderRadius: 12, background: C.primary, color: C.onPrimary, display: 'flex', alignItems: 'center' }}>Fix all</span>
        </div>
      </Panel>
    </>
  ),
  opts: [
    {
      name: 'Current',
      note: 'Button: 97% and dimmed, at once. Row darkens at once and lightens over 120ms.',
      play: press(
        (c, b, r) => (go(b, { transform: sc(c, 0.97), opacity: 0.7 }, { ms: 1 }), rowBg(c, r, true, 1)),
        (c, b, r) => (go(b, { transform: 'scale(1)', opacity: 1 }, { ms: 1 }), rowBg(c, r, false, c.t(120))),
      ),
    },
    {
      name: 'Soft release',
      note: 'Pressed at once, released over 200ms ease-out.',
      play: press(
        (c, b, r) => (go(b, { transform: sc(c, 0.97), opacity: 0.7 }, { ms: 1 }), rowBg(c, r, true, 1)),
        (c, b, r) => (go(b, { transform: 'scale(1)', opacity: 1 }, { ms: c.t(200) }), rowBg(c, r, false, c.t(200))),
      ),
    },
    {
      name: 'Press in, no dim',
      note: 'Button scales to 97% over 80ms without dimming; back in 150ms.',
      play: press(
        (c, b, r) => (go(b, { transform: sc(c, 0.97), opacity: 1 }, { ms: c.t(80) }), rowBg(c, r, true, c.t(80))),
        (c, b, r) => (go(b, { transform: 'scale(1)', opacity: 1 }, { ms: c.t(150) }), rowBg(c, r, false, c.t(150))),
      ),
    },
    {
      name: 'Dim only',
      note: 'Nothing scales: the button dims to 70%, the row darkens. Back in 150ms.',
      play: press(
        (c, b, r) => (go(b, { transform: 'scale(1)', opacity: 0.7 }, { ms: 1 }), rowBg(c, r, true, 1)),
        (c, b, r) => (go(b, { transform: 'scale(1)', opacity: 1 }, { ms: c.t(150) }), rowBg(c, r, false, c.t(150))),
      ),
    },
    {
      name: 'His button',
      note: 'transform: scale(.97) on press with a 160ms ease-out both ways. No dim. The row darkens at once, lightens in 150ms.',
      tag: EMIL,
      play: press(
        (c, b, r) => (go(b, { transform: sc(c, 0.97), opacity: 1 }, { ms: c.t(160) }), rowBg(c, r, true, 1)),
        (c, b, r) => (go(b, { transform: 'scale(1)', opacity: 1 }, { ms: c.t(160) }), rowBg(c, r, false, c.t(150))),
      ),
    },
  ],
}

// ════ Pins and popup ════════════════════════════════════════════════════════

const PINS: [string, number, string][] = [
  ['22%', 22, C.red],
  ['76%', 40, C.orange],
  ['20%', 88, C.purple],
  ['64%', 132, C.orange],
]
const manyPins = (style?: CSSProperties) => PINS.map(([x, y, col], k) => <Pin key={k} n={k + 1} x={x} y={y} c={col} style={style} />)
const pinsIn = (fn: (c: Ctx, p: HTMLElement, k: number) => void) => (c: Ctx) => $$(c, 'pin').forEach((p, k) => fn(c, p, k))
const pinIn: Spec = {
  id: 'pins-appear',
  group: 'Pins and popup',
  title: 'Pins appear after a run',
  what: 'Four findings land on the page. Click again to clear them.',
  h: 160,
  stage: () => <Site>{manyPins({ opacity: 0 })}</Site>,
  opts: [
    {
      name: 'Current',
      note: 'All at once: 80% to 100% with a fade, 250ms. Out: back to 80%, 150ms.',
      play: pinsIn((c, p) =>
        c.on
          ? go(p, { opacity: 1, transform: 'scale(1)' }, { ms: d(c, 250), ease: EASE_PIN, from: { opacity: 0, transform: sc(c, 0.8) } })
          : go(p, { opacity: 0, transform: sc(c, 0.8) }, { ms: d(c, 150) }),
      ),
    },
    {
      name: 'In number order',
      note: 'Same, each 40ms after the one before: reads 1, 2, 3, 4.',
      play: pinsIn((c, p, k) =>
        c.on
          ? go(p, { opacity: 1, transform: 'scale(1)' }, { ms: d(c, 250), ease: EASE_PIN, delay: c.t(k * 40), from: { opacity: 0, transform: sc(c, 0.8) } })
          : go(p, { opacity: 0, transform: sc(c, 0.8) }, { ms: d(c, 150), delay: c.t(k * 20) }),
      ),
    },
    {
      name: 'Fade only',
      note: '150ms fade, nothing grows.',
      play: pinsIn((c, p) => go(p, { opacity: c.on ? 1 : 0, transform: 'scale(1)' }, { ms: c.t(150), from: c.on ? { opacity: 0, transform: 'scale(1)' } : undefined })),
    },
    {
      name: 'Pop',
      note: 'Grows past 100% by about a pixel and settles. 300ms.',
      play: pinsIn((c, p) =>
        c.on
          ? go(p, { opacity: 1, transform: 'scale(1)' }, { ms: d(c, 300), ease: EASE_POP, from: { opacity: 0, transform: sc(c, 0.8) } })
          : go(p, { opacity: 0, transform: sc(c, 0.8) }, { ms: d(c, 150) }),
      ),
    },
    {
      name: 'Uneven stagger, quick exit',
      note: 'From 90% and transparent, 200ms ease-out, at 0, 50, 90 and 120ms. They all leave together in 120ms.',
      tag: EMIL,
      play: pinsIn((c, p, k) =>
        c.on
          ? go(p, { opacity: 1, transform: 'scale(1)' }, { ms: d(c, 200), delay: c.t([0, 50, 90, 120][k]), from: { opacity: 0, transform: sc(c, 0.9) } })
          : go(p, { opacity: 0, transform: sc(c, 0.9) }, { ms: c.t(120) }),
      ),
    },
  ],
}

const onePin = (fn: (c: Ctx, p: HTMLElement) => void) => (c: Ctx) => fn(c, $(c, 'pin')!)
const pinOut: Spec = {
  id: 'pin-leaves',
  group: 'Pins and popup',
  title: 'A pin leaves',
  what: 'Its finding is dismissed. Click again to bring it back.',
  h: 120,
  stage: () => (
    <Site>
      <Pin n={2} x="50%" y={60} c={C.orange} />
    </Site>
  ),
  opts: [
    {
      name: 'Current',
      note: `Shrinks to 80% as it fades, ${OLD.pinOut}. Returns in 250ms.`,
      play: onePin((c, p) =>
        c.on ? go(p, { opacity: 0, transform: sc(c, 0.8) }, { ms: d(c, 150) }) : go(p, { opacity: 1, transform: 'scale(1)' }, { ms: d(c, 250), ease: EASE_PIN }),
      ),
    },
    { name: 'Fade', note: '120ms fade, no shrink.', play: onePin((c, p) => go(p, { opacity: c.on ? 0 : 1 }, { ms: c.t(c.on ? 120 : 150) })) },
    {
      name: 'Shrink away',
      note: 'Down to 50% as it fades, 200ms.',
      tag: 'Moves 5px',
      play: onePin((c, p) =>
        c.on ? go(p, { opacity: 0, transform: sc(c, 0.5) }, { ms: d(c, 200) }) : go(p, { opacity: 1, transform: 'scale(1)' }, { ms: d(c, 250), ease: EASE_PIN }),
      ),
    },
    {
      name: 'Blur out',
      note: 'Fades through a 3px blur, 150ms.',
      play: onePin((c, p) => go(p, { opacity: c.on ? 0 : 1, filter: c.on ? bl(c, 3) : B0 }, { ms: c.t(150) })),
    },
    {
      name: 'Exit faster than entry',
      note: 'Out to 90% in 120ms ease-out; back in 200ms.',
      tag: EMIL,
      play: onePin((c, p) =>
        c.on ? go(p, { opacity: 0, transform: sc(c, 0.9) }, { ms: c.t(120) }) : go(p, { opacity: 1, transform: 'scale(1)' }, { ms: d(c, 200) }),
      ),
    },
  ],
}

const OL = { position: 'absolute', left: 'calc(18% - 2px)', top: 62, width: 'calc(64% + 4px)', height: 54, borderRadius: 4 } as const
const pinHover: Spec = {
  id: 'pin-hover',
  group: 'Pins and popup',
  title: 'Hovering a pin',
  what: 'The pin answers and its element is outlined. Hover the stage to try it.',
  h: 150,
  trigger: 'hover',
  stage: () => (
    <Site>
      <span data-k="ol" style={{ ...OL, border: `2px solid ${tint(C.orange, 50)}`, background: tint(C.orange, 4), opacity: 0 }} />
      <Pin n={2} x="18%" y={62} c={C.orange}>
        <span data-k="halo" style={{ position: 'absolute', inset: -4, borderRadius: '50%', border: `2px solid ${tint(C.orange, 35)}`, opacity: 0 }} />
      </Pin>
    </Site>
  ),
  opts: [
    {
      name: 'Current',
      note: `Pin grows to 108%, 150ms; the outline fades in ${M.tooltip}.`,
      play: (c) => {
        go($(c, 'pin'), { transform: c.on ? sc(c, 1.08) : 'scale(1)' }, { ms: c.t(150) })
        go($(c, 'ol'), { opacity: c.on ? 1 : 0 }, { ms: c.t(135), ease: 'ease' })
      },
    },
    {
      name: 'Outline settles',
      note: 'The outline arrives from 98% as it fades, so it settles onto the element.',
      play: (c) => {
        go($(c, 'pin'), { transform: c.on ? sc(c, 1.08) : 'scale(1)' }, { ms: c.t(150) })
        go($(c, 'ol'), { opacity: c.on ? 1 : 0, transform: c.on ? 'scale(1)' : sc(c, 0.98) }, { ms: c.t(150), from: c.on ? { opacity: 0, transform: sc(c, 0.98) } : undefined })
      },
    },
    {
      name: 'Halo',
      note: 'The pin stays its size; a ring fades in around it.',
      play: (c) => {
        go($(c, 'halo'), { opacity: c.on ? 1 : 0, transform: c.on ? 'scale(1)' : sc(c, 0.85) }, { ms: c.t(150), from: c.on ? { opacity: 0, transform: sc(c, 0.85) } : undefined })
        go($(c, 'ol'), { opacity: c.on ? 1 : 0 }, { ms: c.t(135), ease: 'ease' })
      },
    },
    {
      name: 'Outline only',
      note: 'The pin doesn’t move; the element is what you’re asking about.',
      play: (c) => go($(c, 'ol'), { opacity: c.on ? 1 : 0 }, { ms: c.t(135), ease: 'ease' }),
    },
    {
      name: 'Answer at once',
      note: 'Hover happens tens of times a minute: the outline is there instantly; the pin grows to 106% over 150ms; leaving fades 100ms.',
      tag: EMIL,
      play: (c) => {
        go($(c, 'pin'), { transform: c.on ? sc(c, 1.06) : 'scale(1)' }, { ms: c.t(150) })
        go($(c, 'ol'), { opacity: c.on ? 1 : 0 }, { ms: c.on ? 1 : c.t(100) })
      },
    },
  ],
}

const pulseRing = (i: number) =>
  i === 0 ? (
    <span style={{ position: 'absolute', inset: -3, borderRadius: '50%', border: `2px solid ${tint(C.orange, 45)}`, animation: 'mo-pulse 1s ease-out infinite' }} data-still />
  ) : i === 1 ? (
    <span style={{ position: 'absolute', inset: -3, borderRadius: '50%', border: `2px solid ${tint(C.orange, 45)}`, animation: 'mo-pulse-sm 1.4s ease-out infinite' }} data-still />
  ) : i === 3 ? (
    <span style={{ position: 'absolute', inset: -4, borderRadius: '50%', border: `2px solid ${tint(C.orange, 45)}` }} />
  ) : i === 4 ? (
    <span style={{ position: 'absolute', inset: -3, borderRadius: '50%', border: `2px solid ${tint(C.orange, 45)}`, animation: 'mo-ping 1.6s cubic-bezier(0.23, 1, 0.32, 1) infinite' }} data-still />
  ) : null
const pinPulse: Spec = {
  id: 'pin-pulse',
  group: 'Pins and popup',
  title: 'A row hovered: its pin calls out',
  what: 'Hovering a finding in the panel points at its pin on the page.',
  h: 150,
  trigger: 'loop',
  stage: (i) => (
    <>
      <Site>
        <Pin n={2} x="30%" y={56} c={C.orange} style={i === 2 ? { animation: 'mo-breathe 1.2s ease-in-out infinite' } : undefined}>
          {pulseRing(i)}
        </Pin>
      </Site>
      <Panel style={{ bottom: 10, left: 'auto', right: 10, translate: 'none', width: 150 }}>
        <Row n={2} text="Low contrast" style={{ background: C.hover, margin: 4, borderRadius: 8, height: 28, padding: '0 6px' }} />
      </Panel>
    </>
  ),
  opts: [
    { name: 'Current', note: 'A ring swells to 145% and fades, every second.' },
    { name: 'Smaller ring', note: 'Swells to 125% over 1.4s: calmer, still findable.' },
    { name: 'Breathe', note: 'The pin itself breathes; nothing grows.' },
    { name: 'Still ring', note: 'A fixed ring, no motion. Easy to miss on a busy page.' },
    { name: 'One ping, then rest', note: 'A quick 500ms ping, then 1.1s of stillness: points without nagging.', tag: EMIL },
  ],
}

const ringStyle = (i: number, col: string, inset: number): CSSProperties =>
  i === 0
    ? { border: '2px solid transparent', borderTopColor: col, borderRightColor: col, animation: 'mo-spin .7s linear infinite' }
    : i === 1
      ? { border: '2px solid transparent', borderTopColor: col, borderRightColor: col, animation: 'mo-spin 1s cubic-bezier(.45,.05,.55,.95) infinite' }
      : i === 4
        ? { border: '2px solid transparent', borderTopColor: col, borderRightColor: col, animation: 'mo-spin .5s linear infinite' }
      : i === 2
        ? { background: `conic-gradient(from 0deg, transparent, ${col})`, WebkitMask: `radial-gradient(farthest-side, transparent calc(100% - 2px), #000 calc(100% - 2px))`, mask: `radial-gradient(farthest-side, transparent calc(100% - 2px), #000 calc(100% - 2px))`, animation: 'mo-spin .9s linear infinite' }
        : { border: `2px solid ${tint(col, 60)}`, animation: 'mo-breathe 1.2s ease-in-out infinite', inset }
const fixingSpin: Spec = {
  id: 'fixing',
  group: 'Pins and popup',
  title: 'Being fixed',
  what: 'The pin and its row while the agent works on it.',
  h: 140,
  trigger: 'loop',
  stage: (i) => (
    <>
      <Site>
        <Pin n={2} x="26%" y={50} c={C.orange}>
          <span style={{ position: 'absolute', inset: -5, borderRadius: '50%', ...ringStyle(i, C.orange, -5) }} />
        </Pin>
      </Site>
      <Panel style={{ bottom: 10, left: 'auto', right: 10, translate: 'none', width: 150 }}>
        <div style={{ height: 36, display: 'flex', alignItems: 'center', gap: 8, padding: '0 10px' }}>
          <span style={{ position: 'relative', display: 'flex' }}>
            <Num n={2} c={C.orange} />
            <span style={{ position: 'absolute', inset: -3, borderRadius: '50%', ...ringStyle(i, C.text, -3) }} />
          </span>
          <span style={{ color: C.text2 }}>Fixing…</span>
        </div>
      </Panel>
    </>
  ),
  opts: [
    { name: 'Current', note: 'A half arc turns, .7s on the pin (.8s on the row), linear.' },
    { name: 'Eased arc', note: 'Same arc, 1s, speeding up and slowing down each turn.' },
    { name: 'Tail', note: 'A ring that fades along its length, turning .9s.' },
    { name: 'Breathing ring', note: 'A full ring breathes; nothing turns.' },
    { name: 'A quicker turn', note: 'The same arc at .5s, linear. Faster reads as working faster.', tag: EMIL },
  ],
}

const popOpen = (fn: (c: Ctx, p: HTMLElement, below: boolean) => void) => (c: Ctx) => {
  fn(c, $(c, 'pa')!, true)
  fn(c, $(c, 'pb')!, false)
}
const popBody = (t: string, m: string) => (
  <>
    <div>{t}</div>
    <div style={{ color: C.text2 }}>{m}</div>
  </>
)
const popupIn: Spec = {
  id: 'popup-open',
  group: 'Pins and popup',
  title: 'Popup opens at its pin',
  what: 'One pin near the top (popup below it), one near the bottom (popup above). Click to open both.',
  h: 230,
  stage: () => (
    <Site>
      <Pin n={1} x="26%" y={30} c={C.red} />
      <Popup k="pa" style={{ left: 'calc(26% - 11px)', top: 46, opacity: 0, transformOrigin: '11px 0' }}>{popBody('Button has no label', 'button.cta-icon')}</Popup>
      <Pin n={2} x="74%" y={198} c={C.orange} />
      <Popup k="pb" style={{ right: 'calc(26% - 11px)', bottom: 48, opacity: 0, transformOrigin: 'calc(100% - 11px) 100%' }}>{popBody('Low contrast', 'p.hero-sub')}</Popup>
    </Site>
  ),
  opts: [
    {
      name: 'Current',
      note: `Fades and rises ${SHIFT}px, ${OLD.popupInMs}ms; leaves ${OLD.popupOutMs}ms. Same way up, above or below.`,
      play: popOpen((c, p) =>
        c.on
          ? go(p, { opacity: 1, transform: T0 }, { ms: d(c, OLD.popupInMs), from: { opacity: 0, transform: ty(c, SHIFT) } })
          : go(p, { opacity: 0, transform: ty(c, SHIFT) }, { ms: c.t(OLD.popupOutMs) }),
      ),
    },
    {
      name: 'Away from the pin',
      note: 'Moves 3px away from its pin: down when below, up when above.',
      play: popOpen((c, p, below) =>
        c.on
          ? go(p, { opacity: 1, transform: T0 }, { ms: d(c, OLD.popupInMs), from: { opacity: 0, transform: ty(c, below ? -SHIFT : SHIFT) } })
          : go(p, { opacity: 0, transform: ty(c, below ? -SHIFT : SHIFT) }, { ms: c.t(OLD.popupOutMs) }),
      ),
    },
    {
      name: 'Grow from the pin',
      note: 'Scales from 97% out of the corner nearest its pin, 180ms.',
      play: popOpen((c, p) =>
        c.on
          ? go(p, { opacity: 1, transform: 'scale(1)' }, { ms: d(c, 180), from: { opacity: 0, transform: sc(c, 0.97) } })
          : go(p, { opacity: 0, transform: sc(c, 0.97) }, { ms: c.t(OLD.popupOutMs) }),
      ),
    },
    {
      name: 'Blur in',
      note: 'Sharpens from a 4px blur as it fades, 180ms. Nothing moves.',
      play: popOpen((c, p) =>
        c.on
          ? go(p, { opacity: 1, filter: B0 }, { ms: d(c, 180), from: { opacity: 0, filter: bl(c, 4) } })
          : go(p, { opacity: 0, filter: bl(c, 4) }, { ms: c.t(OLD.popupOutMs) }),
      ),
    },
    {
      name: 'From its pin, blur',
      note: 'Grows from 97% at the corner by its pin, through 2px of blur: 150ms in, 100ms out.',
      tag: EMIL,
      play: popOpen((c, p) =>
        c.on
          ? go(p, { opacity: 1, transform: 'scale(1)', filter: B0 }, { ms: d(c, 150), from: { opacity: 0, transform: sc(c, 0.97), filter: bl(c, 2) } })
          : go(p, { opacity: 0, transform: sc(c, 0.97), filter: bl(c, 2) }, { ms: c.t(100) }),
      ),
    },
  ],
}

const activePins = (c: Ctx, ms: number) => {
  const [a, b] = $$(c, 'pin')
  go(a, { transform: c.on ? 'scale(1)' : sc(c, 1.12) }, { ms })
  go(b, { transform: c.on ? sc(c, 1.12) : 'scale(1)' }, { ms })
}
const popupSwitch: Spec = {
  id: 'popup-move',
  group: 'Pins and popup',
  title: 'Popup moves to another pin',
  what: 'One popup open; click the next pin. Click again to go back.',
  h: 180,
  stage: (i) => (
    <Site>
      <Pin n={1} x="18%" y={34} c={C.red} style={{ transform: 'scale(1.12)' }} />
      <Pin n={2} x="80%" y={34} c={C.orange} />
      <Popup k="pop1" style={{ left: 'calc(18% - 11px)', top: 50 }}>
        {i === 1 ? (
          <span style={{ display: 'grid' }}>
            <span data-k="t1" style={{ gridArea: '1/1' }}>{popBody('Button has no label', 'button.cta-icon')}</span>
            <span data-k="t2" style={{ gridArea: '1/1', opacity: 0 }}>{popBody('Low contrast', 'p.hero-sub')}</span>
          </span>
        ) : (
          popBody('Button has no label', 'button.cta-icon')
        )}
      </Popup>
      {i !== 1 && (
        <Popup k="pop2" style={{ right: 'calc(20% - 11px)', top: 50, opacity: 0 }}>
          {popBody('Low contrast', 'p.hero-sub')}
        </Popup>
      )}
    </Site>
  ),
  opts: [
    {
      name: 'Current',
      note: `Nothing travels: the old card fades out where it was (${OLD.popupOutMs}ms), the new one rises in at its pin (${OLD.popupInMs}ms).`,
      play: (c) => {
        activePins(c, c.t(150))
        const [o, i] = pair(c, 'pop1', 'pop2')
        go(o, { opacity: 0, transform: ty(c, SHIFT) }, { ms: c.t(OLD.popupOutMs) })
        go(i, { opacity: 1, transform: T0 }, { ms: d(c, OLD.popupInMs), from: { opacity: 0, transform: ty(c, SHIFT) } })
      },
    },
    {
      name: 'Glide',
      note: `One card glides to the next pin on the ${M.morphMs}ms spring; its words cross-fade on the way.`,
      tag: 'Travels (a container)',
      play: (c) => {
        activePins(c, c.t(150))
        const p = $(c, 'pop1')!
        const dx = p.parentElement!.clientWidth * 0.62 - 110
        go(p, { transform: `translateX(${c.on ? dx : 0}px)` }, { ms: mo(c, M.morphMs), ease: SPRING })
        const [o, i] = pair(c, 't1', 't2')
        go(o, { opacity: 0 }, { ms: c.t(120) })
        go(i, { opacity: 1 }, { ms: c.t(200), delay: c.t(80), from: { opacity: 0 } })
      },
    },
    {
      name: 'Instant',
      note: 'The old card goes and the new one is there. Fast for stepping through pins.',
      play: (c) => {
        activePins(c, 1)
        const [o, i] = pair(c, 'pop1', 'pop2')
        go(o, { opacity: 0 }, { ms: 1 })
        go(i, { opacity: 1 }, { ms: 1 })
      },
    },
    {
      name: 'Out, then in',
      note: 'Old card fades 100ms, then the new one 150ms. Opacity only.',
      play: (c) => {
        activePins(c, c.t(150))
        const [o, i] = pair(c, 'pop1', 'pop2')
        go(o, { opacity: 0 }, { ms: c.t(100) })
        go(i, { opacity: 1 }, { ms: c.t(150), delay: c.t(100), from: { opacity: 0 } })
      },
    },
    {
      name: 'Old goes, new grows',
      note: 'You’ve moved on, so the old card goes at once; the new one grows from 97% at its pin in 150ms.',
      tag: EMIL,
      play: (c) => {
        activePins(c, c.t(150))
        const [o, i] = pair(c, 'pop1', 'pop2')
        i.style.transformOrigin = c.on ? 'calc(100% - 11px) 0' : '11px 0'
        go(o, { opacity: 0, transform: 'scale(1)' }, { ms: 1 })
        go(i, { opacity: 1, transform: 'scale(1)' }, { ms: d(c, 150), from: { opacity: 0, transform: sc(c, 0.97) } })
      },
    },
  ],
}

const peek = (fn: (c: Ctx, p: HTMLElement) => void) => (c: Ctx) => $$(c, 'pin').forEach((p) => fn(c, p))
const peekPins: Spec = {
  id: 'hold-option',
  group: 'Pins and popup',
  title: 'Hold ⌥ to click through pins',
  what: 'While ⌥ is held the page gets the pointer. Click to hold, again to let go.',
  h: 160,
  stage: () => <Site>{manyPins()}</Site>,
  opts: [
    { name: 'Current', note: 'Pins dim to 20%, 120ms.', play: peek((c, p) => go(p, { opacity: c.on ? 0.2 : 1 }, { ms: c.t(120), ease: 'ease' })) },
    { name: 'Dim and shrink', note: 'Down to 20% and 90% size (2px), 120ms.', play: peek((c, p) => go(p, { opacity: c.on ? 0.2 : 1, transform: c.on ? sc(c, 0.9) : 'scale(1)' }, { ms: c.t(120) })) },
    {
      name: 'Hollow',
      note: 'Pins become rings: you still see where they are, and what’s under them.',
      play: peek((c, p) => go(p, { backgroundColor: c.on ? 'rgba(0,0,0,0)' : p.dataset.c!.startsWith('var') ? v(c, p.dataset.c!.slice(9, -1)) : p.dataset.c!, color: c.on ? MONO[900] : MONO[0], boxShadow: c.on ? `0 0 0 1.5px ${MONO[900]}, 0 0 0 0 rgba(0,0,0,0)` : `0 0 0 1.5px ${MONO[0]}, 0 1px 3px ${tint(MONO[900], 18)}` }, { ms: c.t(120), ease: 'ease' })),
    },
    { name: 'Gone', note: 'Pins fade out completely, 120ms.', play: peek((c, p) => go(p, { opacity: c.on ? 0 : 1 }, { ms: c.t(120), ease: 'ease' })) },
    { name: 'Instant, it’s a key', note: 'Keyboard actions never animate: pins drop to 20% in one frame and come back the same way.', tag: EMIL, play: peek((c, p) => go(p, { opacity: c.on ? 0.2 : 1 }, { ms: 1 })) },
  ],
}

// ════ Agent ═════════════════════════════════════════════════════════════════

const bubble = (from: 'you' | 'agent', text: string, k?: string, style?: CSSProperties) => (
  <div data-k={k} style={{ alignSelf: from === 'you' ? 'flex-end' : 'flex-start', maxWidth: '85%', padding: '6px 12px', borderRadius: 12, background: from === 'you' ? C.primary : C.fill, color: from === 'you' ? C.onPrimary : C.text, transformOrigin: from === 'you' ? '100% 100%' : '0 100%', ...style }}>
    {text}
  </div>
)
const thread = (extra: React.ReactNode) => (
  <Site>
    <Popup style={{ left: '50%', translate: '-50% 0', top: 14, width: 210, display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 2 }}>
        <Num n={2} c={C.orange} />
        Low contrast on hero
      </div>
      {bubble('agent', 'Raised it to 4.5:1.')}
      {extra}
      <div style={{ height: 28, borderRadius: 8, background: C.fill, color: C.text2, display: 'flex', alignItems: 'center', padding: '0 10px', marginTop: 2 }}>Reply…</div>
    </Popup>
  </Site>
)
const send = (fn: (c: Ctx, b: HTMLElement) => void) => (c: Ctx) => {
  if (!c.on) return c.reset()
  const b = $(c, 'nb')!
  b.style.display = 'block'
  fn(c, b)
}
/** The card's height springs from what it was to what it is now. */
const makeRoom = (c: Ctx, b: HTMLElement) => {
  const card = b.parentElement!
  const to = card.offsetHeight
  b.style.display = 'none'
  const from = card.offsetHeight
  b.style.display = 'block'
  if (c.rm) return
  card.style.overflow = 'hidden'
  raw(card, [{ height: `${from}px` }, { height: `${to}px` }], { ms: c.t(M.morphMs), ease: SPRING, fill: 'none' }, 'room')
}
const threadMsg: Spec = {
  id: 'message',
  group: 'Agent',
  title: 'You reply in a thread',
  what: 'Your message joins the thread on a finding; the card makes room. Click again to reset.',
  h: 200,
  stage: () => thread(bubble('you', 'Why this colour?', 'nb', { display: 'none' })),
  opts: [
    {
      name: 'Current',
      note: `The card springs to its new height (${M.morphMs}ms); the message fades in from ${SHIFT}px above, 200ms.`,
      play: send((c, b) => {
        makeRoom(c, b)
        go(b, { opacity: 1, transform: T0 }, { ms: d(c, 200), ease: 'ease', from: { opacity: 0, transform: ty(c, -SHIFT) } })
      }),
    },
    {
      name: 'Room, then message',
      note: 'The card springs first; the message fades in once there’s room, 200ms later.',
      play: send((c, b) => {
        makeRoom(c, b)
        go(b, { opacity: 1 }, { ms: d(c, 150), delay: c.rm ? 0 : c.t(200), from: { opacity: 0 } })
      }),
    },
    {
      name: 'Grow from the corner',
      note: 'The card grows at once; the message scales from 97% out of its bottom-right corner, 180ms.',
      play: send((c, b) => go(b, { opacity: 1, transform: 'scale(1)' }, { ms: d(c, 180), from: { opacity: 0, transform: sc(c, 0.97) } })),
    },
    { name: 'Fade', note: 'The card grows at once; the message fades in 150ms.', play: send((c, b) => go(b, { opacity: 1 }, { ms: c.t(150), from: { opacity: 0 } })) },
    {
      name: 'Rises from the input',
      note: 'It comes from where you typed: up 3px from below, 200ms ease-out. The card grows 250ms ease-in-out.',
      tag: EMIL,
      play: send((c, b) => {
        const card = b.parentElement!
        const to = card.offsetHeight
        b.style.display = 'none'
        const from = card.offsetHeight
        b.style.display = 'block'
        if (!c.rm) {
          card.style.overflow = 'hidden'
          raw(card, [{ height: `${from}px` }, { height: `${to}px` }], { ms: c.t(250), ease: EIO, fill: 'none' }, 'room')
        }
        go(b, { opacity: 1, transform: T0 }, { ms: d(c, 200), from: { opacity: 0, transform: ty(c, SHIFT) } })
      }),
    },
  ],
}

const typingFor = (i: number) =>
  i < 2 || i === 4 ? (
    <div style={{ alignSelf: 'flex-start', display: 'flex', gap: 4, padding: 12, borderRadius: 12, background: C.fill }}>
      {[0, 1, 2].map((k) => (
        <span key={k} data-still={i === 1 || undefined} style={{ width: 6, height: 6, borderRadius: '50%', background: C.text2, animation: i === 0 ? `mo-breathe 1.2s ease-in-out ${k * 0.15}s infinite` : i === 4 ? `mo-breathe .9s ease-in-out ${[0, 0.09, 0.15][k]}s infinite` : `mo-bounce 1s ease-in-out ${k * 0.12}s infinite` }} />
      ))}
    </div>
  ) : i === 2 ? (
    <span style={{ color: C.text2, animation: 'mo-breathe 1.2s ease-in-out infinite' }}>Replying…</span>
  ) : (
    <span data-shimmer style={{ animation: 'mo-shimmer 1.6s linear infinite', alignSelf: 'flex-start' }}>Replying…</span>
  )
const typing: Spec = {
  id: 'agent-replying',
  group: 'Agent',
  title: 'The agent is replying',
  what: 'After you send, until the answer lands.',
  h: 200,
  trigger: 'loop',
  stage: (i) => thread(<>{bubble('you', 'Why this colour?')}{typingFor(i)}</>),
  opts: [
    { name: 'Current', note: 'Three dots breathe in turn, 1.2s.' },
    { name: 'Bounce', note: 'Three dots hop 2px in turn, 1s.' },
    { name: 'Words', note: '“Replying…” breathes. No bubble.' },
    { name: 'Shimmer words', note: 'A light band sweeps “Replying…”.' },
    { name: 'Quicker, uneven', note: 'Dots breathe at .9s with uneven gaps (0, 90, 150ms): reads as busier, less mechanical.', tag: EMIL },
  ],
}

// ════ The whole overlay ═════════════════════════════════════════════════════

const hideAll = (fn: (c: Ctx, n: HTMLElement, pins: HTMLElement[]) => void) => (c: Ctx) => fn(c, $(c, 'n')!, $$(c, 'pin'))
const hide: Spec = {
  id: 'hide',
  group: 'The whole overlay',
  title: '⌥H hides everything',
  what: 'Notch and pins go, so you can see the page as it is. Click again to show.',
  h: 170,
  stage: () => (
    <>
      <Site>{manyPins().slice(0, 3)}</Site>
      <Notch w={160}>
        <div style={LAYER}>
          <Dot c={C.red} />3 issues
        </div>
      </Notch>
    </>
  ),
  opts: [
    {
      name: 'Current',
      note: 'Everything fades together, 150ms.',
      play: hideAll((c, n, pins) => [n, ...pins].forEach((el) => go(el, { opacity: c.on ? 0 : 1 }, { ms: c.t(150), ease: 'ease' }))),
    },
    {
      name: 'Notch sinks',
      note: 'Pins fade; the notch sinks 3px as it fades. Showing, it rises back.',
      play: hideAll((c, n, pins) => {
        pins.forEach((el) => go(el, { opacity: c.on ? 0 : 1 }, { ms: c.t(150), ease: 'ease' }))
        go(n, { opacity: c.on ? 0 : 1, transform: c.on ? ty(c, SHIFT) : T0 }, { ms: c.t(150) })
      }),
    },
    {
      name: 'Pins first',
      note: 'Pins go (120ms), then the notch (150ms, 60ms later). Showing runs it backwards.',
      play: hideAll((c, n, pins) => {
        pins.forEach((el) => go(el, { opacity: c.on ? 0 : 1 }, { ms: c.t(120), delay: c.on ? 0 : c.t(60), ease: 'ease' }))
        go(n, { opacity: c.on ? 0 : 1 }, { ms: c.t(150), delay: c.on ? c.t(60) : 0, ease: 'ease' })
      }),
    },
    { name: 'Instant', note: 'Gone and back in one frame. It’s a shortcut you hold the result of.', play: hideAll((c, n, pins) => [n, ...pins].forEach((el) => go(el, { opacity: c.on ? 0 : 1 }, { ms: 1 }))) },
    {
      name: 'Hide at once, ease back',
      note: 'A keyboard action: hiding is instant. Showing gets a 100ms fade so things don’t blink in.',
      tag: EMIL,
      play: hideAll((c, n, pins) => [n, ...pins].forEach((el) => go(el, { opacity: c.on ? 0 : 1 }, { ms: c.on ? 1 : c.t(100), from: c.on ? undefined : { opacity: 0 } }))),
    },
  ],
}

/** The option the overlay ships, per motion (picked 2026-12-05). Unlisted: A, as before. */
export const SHIPS: Record<string, number> = {
  'notch-resize': 4, 'notch-ticker': 4, 'run-progress': 4, 'notch-tooltip': 4, 'notch-waiting': 4,
  'panel-open': 4, 'panel-open-notch': 0, 'panel-size': 4, 'page-push': 2, 'panel-grow': 4, 'section-switch': 4, folder: 4, switch: 4, 'label-swap': 4,
  'row-leave': 4, 'row-arrive': 4, fix: 4, 'loading-list': 1, press: 4,
  'pins-appear': 4, 'pin-leaves': 4, 'pin-hover': 4, 'pin-pulse': 0, fixing: 4, 'popup-open': 4, 'popup-move': 4, 'hold-option': 4,
  message: 0, 'agent-replying': 4, hide: 4,
}

export const SPECS: Spec[] = [
  notchResize, notchTicker, notchRun, notchTip, notchStatus,
  panelOpen, panelOpenNotch, panelSize, pagePush, panelGrow, sectionSwitch, folderOpen, switchRow, labelSwap,
  leaveRow, arriveRow, fix, skeleton, pressFeedback,
  pinIn, pinOut, pinHover, pinPulse, fixingSpin, popupIn, popupSwitch, peekPins,
  threadMsg, typing,
  hide,
]
