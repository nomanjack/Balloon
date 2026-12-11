'use client'
// Painted pictures for empty and start screens (picked from /options/illustrations, E).
// Each screen has its own pair of Apple system swatches; red, orange, yellow and
// pink stay out because they read as severity. A picture paints itself in the
// first time it shows on a page load; after that, and from review frames or
// with reduced motion, it's the finished picture.
import { useEffect, useRef, useState } from 'react'
import { FRAME, MONO, reduced } from './tokens'
import { paint, paintIn, type Pal, type PaintOpts } from './paint'
import { SCENES, type SceneId } from './scenes'
import { useOv } from './store'

// Apple's system swatches, as in tokens.ts (HUE), per theme. Purple is Indigo.
const SW = {
  light: { blue: '#0088FF', purple: '#6155F5', violet: '#CB30E0', pink: '#FF2D55', teal: '#00C3D0', green: '#34C759', brown: '#AC7F5E' },
  dark: { blue: '#0091FF', purple: '#6D7CFF', violet: '#DB34F2', pink: '#FF375F', teal: '#00D2E0', green: '#30D158', brown: '#B78A66' },
}
type Sw = keyof (typeof SW)['light']
// Main colour paints the subject, the second one its detail (pins, plug, handle, label).
const COMP: Record<SceneId, [Sw, Sw]> = {
  first: ['blue', 'violet'],
  clear: ['teal', 'green'],
  noagent: ['purple', 'teal'],
  noskills: ['brown', 'purple'],
  nomatch: ['violet', 'blue'],
  registry: ['green', 'blue'],
}
const mixHex = (a: string, b: string, k: number) => {
  const ch = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16)
  return '#' + [0, 1, 2].map((i) => Math.round(ch(a, i) * (1 - k) + ch(b, i) * k).toString(16).padStart(2, '0')).join('')
}
export function compPal(id: SceneId, theme: 'light' | 'dark'): Pal {
  const sw = SW[theme]
  const [m, x] = COMP[id]
  const panel = theme === 'dark' ? MONO[900] : MONO[0]
  const main = sw[m]
  const second = sw[x]
  return {
    faint: mixHex(main, panel, theme === 'dark' ? 0.62 : 0.68),
    soft: main,
    mid: mixHex(main, '#000000', theme === 'dark' ? 0 : 0.22),
    ink: mixHex(second, '#000000', theme === 'dark' ? 0 : 0.12),
    accent: second,
    good: sw.green,
    ring: panel,
    paper: panel,
  }
}

export const ILLO = { w: 168, h: 100, drawMs: 2400 }
const OPTS: PaintOpts = { grid: 6, len: 1.4, wid: 0.62, relief: 1.2, dry: 0.35, density: 0.85, variation: 0.2 }
const drawn = new Set<SceneId>()

/** The overlay's resolved theme, read from its own panel colour so "auto" follows the system. */
function useTheme(ref: React.RefObject<HTMLElement | null>, pref: string) {
  const [dark, setDark] = useState<boolean | null>(null)
  useEffect(() => {
    const read = () => {
      const el = ref.current
      if (!el) return
      const v = getComputedStyle(el).getPropertyValue('--ov-panel').trim().toUpperCase()
      setDark(v !== '' && v !== MONO[0])
    }
    read()
    const mq = window.matchMedia('(prefers-color-scheme: light)')
    mq.addEventListener('change', read)
    return () => mq.removeEventListener('change', read)
  }, [ref, pref])
  return dark
}

export function Illustration({ scene }: { scene: SceneId }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const dark = useTheme(ref, useOv().s.settings.theme)
  useEffect(() => {
    const el = ref.current
    if (!el || dark === null) return
    const pal = compPal(scene, dark ? 'dark' : 'light')
    const draw = SCENES[scene].draw
    if (!drawn.has(scene) && !FRAME && !reduced()) {
      // Counted as drawn once it finishes, so a remount mid-way (or Strict Mode) draws it again.
      const stop = paintIn(el, ILLO.w, ILLO.h, draw, pal, OPTS, ILLO.drawMs)
      const done = setTimeout(() => drawn.add(scene), ILLO.drawMs)
      return () => {
        stop()
        clearTimeout(done)
      }
    }
    paint(el, ILLO.w, ILLO.h, draw, pal, OPTS)
  }, [scene, dark])
  return <canvas ref={ref} aria-hidden style={{ width: ILLO.w, height: ILLO.h, display: 'block', flexShrink: 0 }} />
}
