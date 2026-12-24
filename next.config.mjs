import { fileURLToPath } from 'node:url'
import path from 'node:path'
const root = path.dirname(fileURLToPath(import.meta.url))
/** @type {import('next').NextConfig} */
export default { reactStrictMode: true, outputFileTracingRoot: root,
  // Lets "Open in Cursor" build an absolute path. The overlay is dev-only.
  env: { NEXT_PUBLIC_BALLOON_ROOT: root, NEXT_PUBLIC_BALLOON_DEMO: '1' },
}
