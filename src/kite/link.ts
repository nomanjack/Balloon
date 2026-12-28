// The page's side of the Kite server (server/kite-server.mjs).
import { useEffect, useState } from 'react'
import type { Context } from './page'

export type Kind = 'explore' | 'states' | 'fit' | 'tidy'
/** Measured on the page by itself, with no agent. */
export type CheckId = 'responsive' | 'speed'
export interface Take {
  id: string
  /** The brief it was drawn to: "Refine", "Empty", "Riff 1". */
  name: string
  status: 'waiting' | 'working' | 'ready' | 'failed'
  activity?: string
  startedAt?: number
  error?: string
  title?: string
  why?: string
  html?: string
  css?: string
  from?: string
  ask?: string
  spoken?: boolean
}
export interface Job {
  id: string
  /** Its pin's number. */
  n: number
  kind: Kind | CheckId | 'plugin'
  plugin?: { id: string; name: string }
  /** What a check measured. It has no takes: Fix goes straight to the code. */
  found?: { rule: string; message: string; detail: string; severity: 'error' | 'warning' | 'suggestion'; width?: number }
  brief: string
  spoken?: boolean
  label: string
  selector: string
  page: string
  at: number
  takes: Take[]
  kept: null | { takeId: string; status: 'writing' | 'done' | 'failed'; activity?: string; startedAt?: number; summary?: string; files: string[]; before?: string; checked?: { ok: boolean; text: string } }
}
export interface Session {
  project: string
  jobs: Job[]
  /** The skills on this machine. Any of them can design here. */
  plugins: { id: string; name: string; description: string; folder: string; tag?: 'error'; errorText?: string }[]
}

/** Null until the server answers, and again whenever it goes away. */
export function useSession(base: string): { session: Session | null; tried: boolean } {
  const [st, setSt] = useState<{ session: Session | null; tried: boolean }>({ session: null, tried: false })
  useEffect(() => {
    const es = new EventSource(`${base}/events`)
    es.onmessage = (e) => setSt({ session: JSON.parse(e.data) as Session, tried: true })
    es.onerror = () => setSt({ session: null, tried: true })
    return () => es.close()
  }, [base])
  return st
}

export type Post = (path: string, body: Record<string, unknown>) => Promise<{ id?: string; error?: string }>
export const poster =
  (base: string): Post =>
  async (path, body) => {
    try {
      const r = await fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
      return (await r.json()) as { id?: string; error?: string }
    } catch {
      return { error: 'Kite isn’t running' }
    }
  }

export interface Draft {
  selector: string
  label: string
  context: Context
}
