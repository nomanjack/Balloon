// Prototype only: a registry skill's SKILL.md through the dev server, for when
// your agent's Overlay server isn't running. Same module, same cache.
// @ts-ignore plain ESM without types
import { skillInfo } from '../../../server/registry.mjs'

export const dynamic = 'force-dynamic'

export async function GET(req: Request) {
  const url = new URL(req.url)
  const r = await skillInfo(url.searchParams.get('source'), url.searchParams.get('name'))
  return Response.json(r, { status: r.error ? (r.error.code === 'bad' ? 400 : r.error.code === 'missing' ? 404 : 502) : 200 })
}
