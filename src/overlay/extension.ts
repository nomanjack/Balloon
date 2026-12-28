import { createContext, useContext, type FC, type ReactNode } from 'react'
import type { Message } from './Notch'
import type { Sub } from './store'

/**
 * Another tool living in Balloon's layout: its own first rail item and its
 * pages, what the notch says, and marks on the page. Kite is one. With an
 * extension the overlay is that tool's: Balloon's own sections, first look and
 * agent link stay off.
 */
export interface Extension {
  /** Where its settings are kept in the browser. */
  id: string
  name: string
  rail: { label: string; icon: ReactNode }
  Provider: FC<{ children: ReactNode }>
  /** Its pages: the list, and a design's own page. */
  Section: FC
  Settings: FC
  shortcuts: { name: string; keys: [string, string][] }[]
  /** What the collapsed notch says. */
  useNotch: () => { message: Message; act?: () => void; /** What opening it shows, when it's about something. */ page?: Sub }
}
export const ExtCtx = createContext<Extension | null>(null)
export const useExt = () => useContext(ExtCtx)
