import { createContext, useContext, type FC, type ReactNode } from 'react'
import type { SceneId } from './Illustration'
import type { Finding, Skill } from './model'
import type { Message } from './Notch'
import type { Alert } from './sections'
import type { Settings } from './store'

/**
 * Another tool living in Balloon. Kite is one. It has no screens of its own:
 * it fills Balloon's state (a design is a finding, a kind of design is a skill,
 * drawing is a run) and answers its actions, and says here what those things
 * are called. Balloon's first look, agent link and skills.sh stay off.
 */
export interface Extension {
  /** Where its settings are kept in the browser. */
  id: string
  name: string
  /** What it starts with until you choose otherwise. */
  settings: Partial<Settings>
  words: { one: string; many: string; running: string; failed: string }
  Provider: FC<{ children: ReactNode }>
  groups: (list: Finding[]) => { label: string; items: Finding[] }[]
  /** Under what a card says, above its thread. */
  Card: FC<{ f: Finding }>
  Footer: FC
  /** At the end of a skill's page. */
  Detail: FC<{ k: Skill }>
  /** The rows that stand where Balloon has your agent's. */
  Settings: FC
  setup: { title: string; command: string }
  shortcuts: { name: string; keys: [string, string][] }[]
  /** What it says right now. */
  useSays: () => Says
}
export interface Says {
  /** The collapsed notch. Null while it shows the run. */
  message: Message | null
  act?: () => void
  /** Up and connected, for the setup page. */
  on: boolean
  alerts: Alert[]
  empty: { scene: SceneId; title: string; sub: string; button: ReactNode }
  /** A card's filled button, and its field. No placeholder: no field. */
  card: (f: Finding) => { label: string; disabled?: boolean; placeholder?: string }
}
export const ExtCtx = createContext<Extension | null>(null)
export const useExt = () => useContext(ExtCtx)
