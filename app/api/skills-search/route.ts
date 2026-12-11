// Prototype only: skills.sh search through the dev server, for when your
// agent's Overlay server isn't running. Same module, same cache rules.
// @ts-ignore plain ESM without types
import { registryIndexCompact, searchRegistry, warmRegistry } from '../../../server/registry.mjs'

export const dynamic = 'force-dynamic'

export async function GET(req: Request) {
  const url = new URL(req.url)
  if (url.searchParams.has('index')) return Response.json({ skills: await registryIndexCompact() })
  if (url.searchParams.has('warm')) {
    warmRegistry()
    return Response.json({ ok: true })
  }
  const r = await searchRegistry(url.searchParams.get('q') ?? '', url.searchParams.get('owner') ?? undefined)
  return Response.json(r, { status: r.error ? (r.error.code === 'short' ? 400 : 502) : 200 })
}
