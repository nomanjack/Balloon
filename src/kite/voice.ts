// Listening and answering, with the browser's own speech.
import { useCallback, useEffect, useRef, useState } from 'react'
import { at, resting } from './page'
import { pointers, type Said } from './words'

interface Alternative { transcript: string }
interface Result { isFinal: boolean; 0: Alternative }
interface Recognizer {
  lang: string
  continuous: boolean
  interimResults: boolean
  processLocally?: boolean
  onresult: ((e: { results: ArrayLike<Result> }) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
  abort(): void
}
type RecognizerClass = { new (): Recognizer; available?: (o: { langs: string[]; processLocally: boolean }) => Promise<string> }
const Speech = (): RecognizerClass | undefined => {
  const w = window as unknown as { SpeechRecognition?: RecognizerClass; webkitSpeechRecognition?: RecognizerClass }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition
}
export const canListen = () => !!Speech()

/** Words reach us a little after they're said: look back this far for where the pointer was. */
const LAG = 350
/** Hands-free: this much quiet means you've finished. */
const QUIET = 1800

const WHY: Record<string, string> = {
  'not-allowed': 'The microphone is blocked for this page. Allow it in the address bar.',
  'service-not-allowed': 'This browser won’t transcribe speech here. Point and type instead.',
  'audio-capture': 'No microphone found.',
  network: 'Your browser’s speech service can’t be reached. Point and type instead.',
  'language-not-supported': 'Your browser can’t transcribe this language. Point and type instead.',
}

/** A pointing word, and what the pointer was on when it was said. */
export interface Pointed extends Said {
  el: HTMLElement | null
}
export interface Heard {
  text: string
  pointed: Pointed[]
  /** Clicked while talking: the surest kind of pointing. */
  pinned: HTMLElement[]
  /** Under the pointer for longest, for when nothing was pointed at in words. */
  dwelt: HTMLElement | null
}

/** From where the pointer was to the thing that was named: "this table" on a cell is the table. */
function named(el: HTMLElement | null, noun?: string): HTMLElement | null {
  if (!el) return null
  const hit = noun && el.closest<HTMLElement>(noun)
  // Nobody redesigns one cell: without a name, a cell means its table.
  return hit || (/^(TD|TH|TR|TBODY|THEAD)$/.test(el.tagName) && el.closest<HTMLElement>('table')) || el
}

export function useVoice({ onHeard, onError }: { onHeard: (h: Heard) => void; onError: (why: string) => void }) {
  const [on, setOn] = useState(false)
  const [heard, setHeard] = useState<Heard>({ text: '', pointed: [], pinned: [], dwelt: null })
  const [local, setLocal] = useState(false)
  const cb = useRef({ onHeard, onError })
  cb.current = { onHeard, onError }
  const live = useRef<null | { rec: Recognizer; text: string; before: string; trail: { t: number; el: HTMLElement | null }[]; at: (HTMLElement | null)[]; pinned: HTMLElement[]; held: boolean; sending: boolean; quiet: number; off: () => void }>(null)

  // On this device when the browser can: then no audio leaves it.
  useEffect(() => {
    // Not in an automated browser: nobody talks there, and headless Chromium's tab crashes when asked.
    if (navigator.webdriver) return
    Speech()?.available?.({ langs: [navigator.language], processLocally: true }).then((a) => setLocal(a === 'available'), () => {})
  }, [])

  const read = (l: NonNullable<typeof live.current>): Heard => {
    const time = new Map<HTMLElement, number>()
    l.trail.forEach((p, i) => p.el && time.set(p.el, (time.get(p.el) ?? 0) + (l.trail[i + 1]?.t ?? performance.now()) - p.t))
    const dwelt = [...time].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
    return { text: l.text, pointed: pointers(l.text).map((p, i) => ({ ...p, el: named(l.at[i] ?? null, p.noun) })), pinned: l.pinned, dwelt: named(dwelt) }
  }
  const end = useCallback((send: boolean) => {
    const l = live.current
    if (!l) return
    live.current = null
    clearTimeout(l.quiet)
    l.off()
    l.rec.onend = l.rec.onresult = l.rec.onerror = null
    l.rec.abort()
    setOn(false)
    if (send && l.text.trim()) cb.current.onHeard(read(l))
  }, [])
  /** Done talking: takes in the last words still on their way, then sends. */
  const finish = useCallback(() => {
    const l = live.current
    if (!l || l.sending) return
    l.sending = true
    clearTimeout(l.quiet)
    l.rec.onend = () => end(true)
    l.rec.stop()
    l.quiet = window.setTimeout(() => end(true), 1200)
  }, [end])
  const cancel = useCallback(() => end(false), [end])

  const start = useCallback(
    (held: boolean) => {
      if (live.current) return
      const R = Speech()
      if (!R) return cb.current.onError('This browser can’t transcribe speech. Point and type instead.')
      window.speechSynthesis?.cancel()
      const rec = new R()
      rec.lang = navigator.language
      rec.continuous = true
      rec.interimResults = true
      if (local) rec.processLocally = true
      const move = (e: MouseEvent) => see(e.clientX, e.clientY, e.composedPath())
      const see = (x: number, y: number, path: EventTarget[]) => {
        const l = live.current
        if (!l) return
        const ours = path.some((n) => n instanceof HTMLElement && n.dataset.overlay === 'host')
        const el = ours ? null : at(x, y)
        if (l.trail.at(-1)?.el !== el) l.trail.push({ t: performance.now(), el })
      }
      // Scrolling moves the page under a still pointer: look again once it has.
      const scrolled = (e: WheelEvent) => {
        const path = e.composedPath()
        requestAnimationFrame(() => see(e.clientX, e.clientY, path))
      }
      window.addEventListener('pointermove', move, true)
      window.addEventListener('wheel', scrolled, { capture: true, passive: true })
      // Where the pointer already rests: it may not move at all.
      const l = (live.current = { rec, text: '', before: '', trail: [{ t: performance.now(), el: resting() }], at: [] as (HTMLElement | null)[], pinned: [] as HTMLElement[], held, sending: false, quiet: 0, off: () => {
        window.removeEventListener('pointermove', move, true)
        window.removeEventListener('wheel', scrolled, true)
      } })
      const settle = (ms: number) => {
        clearTimeout(l.quiet)
        if (!l.held && !l.sending) l.quiet = window.setTimeout(() => (l.text.trim() ? finish() : end(false)), ms)
      }
      rec.onresult = (e) => {
        l.text = `${l.before} ${Array.from(e.results, (r) => r[0].transcript).join(' ')}`.replace(/\s+/g, ' ').trim()
        // Each new pointing word takes what was under the pointer as it was said. A
        // rewrite of earlier words keeps their places: they're matched by order.
        const n = pointers(l.text).length
        const then = performance.now() - LAG
        while (l.at.length < n) l.at.push((l.trail.findLast((p) => p.t <= then) ?? l.trail[0]).el)
        setHeard(read(l))
        settle(QUIET)
      }
      rec.onerror = (e) => {
        if (e.error === 'no-speech' || e.error === 'aborted') return
        end(false)
        cb.current.onError(WHY[e.error] ?? 'Couldn’t listen. Try again, or point and type.')
      }
      // The browser ends a session when it likes: carry on until you've finished.
      rec.onend = () => {
        l.before = l.text
        try {
          rec.start()
        } catch {
          end(true)
        }
      }
      setHeard({ text: '', pointed: [], pinned: [], dwelt: null })
      setOn(true)
      settle(8000)
      try {
        rec.start()
      } catch {
        end(false)
        cb.current.onError('Couldn’t listen. Try again, or point and type.')
      }
    },
    [end, finish, local],
  )
  /** Let go quickly: it was a tap, so keep listening until there's quiet. */
  const release = useCallback(
    (tap: boolean) => {
      const l = live.current
      if (!l || !l.held) return
      if (!tap) return finish()
      l.held = false
      l.quiet = window.setTimeout(() => (l.text.trim() ? finish() : end(false)), l.text ? QUIET : 8000)
    },
    [end, finish],
  )
  const pin = useCallback((el: HTMLElement) => {
    const l = live.current
    if (!l || l.pinned.includes(el)) return
    l.pinned = [...l.pinned, el]
    setHeard(read(l))
  }, [])
  useEffect(() => () => end(false), [end])
  return { on, heard, local, start, finish, release, cancel, pin }
}

/** Says something short out loud. The voice is the system's. */
export function speak(text: string) {
  const synth = window.speechSynthesis
  if (!synth || document.hidden) return
  synth.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.rate = 1.08
  synth.speak(u)
}
