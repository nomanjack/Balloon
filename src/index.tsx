'use client'
import { Overlay } from './overlay/Overlay'

export interface BalloonProps {
  /** The port your agent's Balloon server listens on, when you changed it with BALLOON_PORT. Default 4848. */
  port?: number
}

/** Mount once, anywhere in your app. A development tool: it renders nothing in production. */
export function Balloon({ port }: BalloonProps) {
  if (process.env.NODE_ENV === 'production') return null
  return <Overlay port={port} />
}
