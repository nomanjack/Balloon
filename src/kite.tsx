'use client'
import { useEffect, useState } from 'react'
import { Kite as App } from './kite/Kite'
import { FRAME_NAME } from './kite/Board'

export interface KiteProps {
  /** The port your Kite server listens on, when you changed it with KITE_PORT. Default 4849. */
  port?: number
}

/** Mount once, anywhere in your app. A development tool: it renders nothing in production. */
export function Kite({ port = 4849 }: KiteProps) {
  // Client only, and not inside Kite's own previews of the page.
  const [on, setOn] = useState(false)
  useEffect(() => setOn(window.name !== FRAME_NAME), [])
  if (process.env.NODE_ENV === 'production' || !on) return null
  return <App base={`http://127.0.0.1:${port}`} />
}
