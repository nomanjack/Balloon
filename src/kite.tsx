'use client'
import { useMemo } from 'react'
import { Overlay } from './overlay/Overlay'
import { makeKite } from './kite/Kite'
import { inFrame } from './kite/measure'

export interface KiteProps {
  /** The port your Kite server listens on, when you changed it with KITE_PORT. Default 4849. */
  port?: number
}

/** Mount once, anywhere in your app. A development tool: it renders nothing in production. */
export function Kite({ port = 4849 }: KiteProps) {
  const kite = useMemo(() => makeKite(`http://127.0.0.1:${port}`), [port])
  if (process.env.NODE_ENV === 'production') return null
  // The copy of your page it measures at other widths is only your page.
  if (inFrame()) return null
  return <Overlay extension={kite} stateControl={false} />
}
