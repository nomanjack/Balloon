import type { ReactNode } from 'react'
import './globals.css'
import { OverlayMount } from './overlay-mount'

export const metadata = { title: 'Relay · Overlay prototype' }

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <OverlayMount />
      </body>
    </html>
  )
}
