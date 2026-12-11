'use client'
import { usePathname } from 'next/navigation'
import { Overlay } from '../src/overlay/Overlay'

export function OverlayMount() {
  // The review and motion pages show the overlay's parts themselves, not the overlay on top.
  const path = usePathname() ?? ''
  if (path.startsWith('/review') || path.startsWith('/motion')) return null
  return <Overlay />
}
