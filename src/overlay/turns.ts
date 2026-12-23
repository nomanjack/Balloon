// Who turns next. Pins become balloons only where you can see them, and only a
// few in any one frame: making a balloon is the costly part, so 60 at once
// would be one long frame.

/** Turns a frame at 60 frames a second: 120 a second, more than fit on a screen. When frames run long, up to twice that, so the wave doesn't drag. */
const EACH = 2
/** Pixels a millisecond. Faster than this you're passing through, and nothing starts. */
const FAST = 1.5

const jobs = new Map<object, { at: number; go: () => void }>()
let raf = 0
let last = 0

/**
 * Where the page is scrolled to, and how fast it's going. Kept from the scroll
 * event, when the layout is already done: asking in the middle of a frame that
 * has moved something makes the browser lay the page out again, every time.
 */
export const view = { x: 0, y: 0, w: 0, h: 0 }
let speed = 0
let moved = 0
let listening = false
export function look() {
  if (listening) return view
  listening = true
  const size = () => {
    view.w = window.innerWidth
    view.h = window.innerHeight
  }
  const at = () => {
    const [x, y, now] = [window.scrollX, window.scrollY, performance.now()]
    const ms = now - moved
    // The first one after a rest has nothing to compare with: a jump, or the start of a scroll.
    speed = ms < 300 ? Math.hypot(x - view.x, y - view.y) / Math.max(8, ms) : 0
    moved = now
    view.x = x
    view.y = y
  }
  size()
  at()
  window.addEventListener('scroll', at, { passive: true })
  window.addEventListener('resize', size)
  return view
}

function run(now: number) {
  raf = 0
  const ms = last && now - last < 400 ? now - last : 16
  last = now
  // Still going: no scroll for a moment is a stop.
  if (speed > FAST && performance.now() - moved < 140) return void (raf = requestAnimationFrame(run))
  const due = [...jobs].filter(([, j]) => j.at <= now).sort((a, b) => a[1].at - b[1].at)
  for (const [key, j] of due.slice(0, Math.min(EACH * 2, Math.max(EACH, Math.round(ms / 8))))) {
    jobs.delete(key)
    j.go()
  }
  if (jobs.size) raf = requestAnimationFrame(run)
  else last = 0
}

/** Its turn comes after `wait` ms, or a little later if others are ahead. */
export function queue(key: object, wait: number, go: () => void) {
  look()
  jobs.set(key, { at: performance.now() + wait, go })
  if (!raf) raf = requestAnimationFrame(run)
}
export const queued = (key: object) => jobs.has(key)
export function unqueue(key: object) {
  jobs.delete(key)
}

const watched = new Map<Element, (on: boolean) => void>()
let io: IntersectionObserver | null = null

/** Says when at least half of `el` comes into view, and when it goes. One observer for every pin; nothing runs on scroll. */
export function watch(el: Element, seen: (on: boolean) => void) {
  io ??= new IntersectionObserver((list) => list.forEach((e) => watched.get(e.target)?.(e.isIntersecting)), { threshold: 0.5 })
  watched.set(el, seen)
  io.observe(el)
  return () => {
    watched.delete(el)
    io?.unobserve(el)
  }
}
