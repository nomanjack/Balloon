'use client'
// Painted pictures for empty and start screens, one PNG per screen and theme
// (1008×600, shown at 168×100 so they stay crisp on any display).
import { useEffect, useRef, useState } from 'react'
import { MONO } from './tokens'
import { useOv } from './store'
import firstLight from './illustrations/first-light.png'
import firstDark from './illustrations/first-dark.png'
import clearLight from './illustrations/clear-light.png'
import clearDark from './illustrations/clear-dark.png'
import noagentLight from './illustrations/noagent-light.png'
import noagentDark from './illustrations/noagent-dark.png'
import noskillsLight from './illustrations/noskills-light.png'
import noskillsDark from './illustrations/noskills-dark.png'
import nomatchLight from './illustrations/nomatch-light.png'
import nomatchDark from './illustrations/nomatch-dark.png'
import registryLight from './illustrations/registry-light.png'
import registryDark from './illustrations/registry-dark.png'

export type SceneId = 'first' | 'clear' | 'noagent' | 'noskills' | 'nomatch' | 'registry'

// Next hands an image import over as an object, Vite as its URL.
const url = (m: string | { src: string }) => (typeof m === 'string' ? m : m.src)
const PICTURES: Record<SceneId, { light: string; dark: string }> = {
  first: { light: url(firstLight), dark: url(firstDark) },
  clear: { light: url(clearLight), dark: url(clearDark) },
  noagent: { light: url(noagentLight), dark: url(noagentDark) },
  noskills: { light: url(noskillsLight), dark: url(noskillsDark) },
  nomatch: { light: url(nomatchLight), dark: url(nomatchDark) },
  registry: { light: url(registryLight), dark: url(registryDark) },
}
const ILLO = { w: 168, h: 100 }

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
  const ref = useRef<HTMLDivElement>(null)
  const dark = useTheme(ref, useOv().s.settings.theme)
  return (
    <div ref={ref} aria-hidden style={{ width: ILLO.w, height: ILLO.h, flexShrink: 0 }}>
      {dark !== null && <img src={PICTURES[scene][dark ? 'dark' : 'light']} alt="" width={ILLO.w} height={ILLO.h} draggable={false} style={{ display: 'block', width: ILLO.w, height: ILLO.h }} />}
    </div>
  )
}
