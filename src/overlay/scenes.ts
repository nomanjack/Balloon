import type { Draw, Pal } from './paint'

// Each picture is drawn flat here, in a 200×120 box centred in the canvas;
// the painter turns it into strokes. Shapes are blocky on purpose: strokes
// follow their edges, and fine detail is lost below a stroke's width.

const fit = (c: CanvasRenderingContext2D, w: number, h: number, k = 1) => {
  const s = Math.min(w / 200, h / 120) * k
  c.translate((w - 200 * s) / 2, (h - 120 * s) / 2)
  c.scale(s, s)
}
const rr = (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, fill: string) => {
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  c.fillStyle = fill
  c.fill()
}
const dot = (c: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string, ring?: string) => {
  if (ring) {
    c.beginPath()
    c.arc(x, y, r + 3, 0, Math.PI * 2)
    c.fillStyle = ring
    c.fill()
  }
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
  c.fillStyle = fill
  c.fill()
}
const line = (c: CanvasRenderingContext2D, pts: number[], w: number, stroke: string) => {
  c.beginPath()
  c.moveTo(pts[0], pts[1])
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1])
  c.lineWidth = w
  c.lineCap = 'round'
  c.lineJoin = 'round'
  c.strokeStyle = stroke
  c.stroke()
}

function page(c: CanvasRenderingContext2D, p: Pal) {
  rr(c, 44, 12, 112, 96, 12, p.faint)
  rr(c, 58, 26, 46, 9, 4, p.mid)
  rr(c, 58, 42, 78, 7, 3, p.soft)
  rr(c, 58, 58, 84, 36, 6, p.soft)
}

export type SceneId = 'first' | 'clear' | 'noagent' | 'noskills' | 'nomatch' | 'registry'

export const SCENES: Record<SceneId, { title: string; sub: string; button: string; draw: Draw }> = {
  first: {
    title: 'Findings show up here',
    sub: 'Run a skill and it pins what it finds.',
    button: 'Run emil-design-eng',
    draw: (c, w, h, p) => {
      fit(c, w, h)
      page(c, p)
      dot(c, 136, 34, 10, p.accent, p.ring)
      dot(c, 84, 78, 10, p.accent, p.ring)
    },
  },
  clear: {
    title: 'All clear',
    sub: 'Nothing open on this page.',
    button: 'Run emil-design-eng',
    draw: (c, w, h, p) => {
      fit(c, w, h)
      page(c, p)
      dot(c, 140, 84, 20, p.good, p.ring)
      line(c, [131, 84, 138, 91, 150, 77], 6, p.ring)
    },
  },
  noagent: {
    title: 'Connect an agent first',
    sub: 'Skills run through it.',
    button: 'Set up your agent',
    draw: (c, w, h, p) => {
      fit(c, w, h)
      c.beginPath()
      c.moveTo(-10, 96)
      c.bezierCurveTo(30, 96, 40, 60, 66, 60)
      c.lineWidth = 9
      c.lineCap = 'round'
      c.strokeStyle = p.mid
      c.stroke()
      rr(c, 62, 42, 34, 36, 8, p.ink)
      rr(c, 94, 50, 16, 6, 3, p.mid)
      rr(c, 94, 64, 16, 6, 3, p.mid)
      rr(c, 126, 36, 40, 48, 10, p.soft)
      rr(c, 126, 50, 8, 6, 2, p.faint)
      rr(c, 126, 64, 8, 6, 2, p.faint)
      c.beginPath()
      c.moveTo(166, 60)
      c.bezierCurveTo(186, 60, 190, 26, 214, 24)
      c.lineWidth = 9
      c.strokeStyle = p.soft
      c.stroke()
    },
  },
  noskills: {
    title: 'No skills found',
    sub: 'Looked in ~/.claude/skills.',
    button: 'Add a folder',
    draw: (c, w, h, p) => {
      fit(c, w, h)
      rr(c, 50, 20, 44, 22, 7, p.soft)
      rr(c, 50, 30, 100, 72, 10, p.faint)
      rr(c, 50, 44, 100, 58, 10, p.soft)
      rr(c, 66, 58, 40, 8, 4, p.accent)
    },
  },
  nomatch: {
    title: 'No match for “tables”',
    sub: 'Try another word, or look on skills.sh.',
    button: 'Search skills.sh',
    draw: (c, w, h, p) => {
      fit(c, w, h)
      dot(c, 92, 54, 30, p.faint)
      c.beginPath()
      c.arc(92, 54, 30, 0, Math.PI * 2)
      c.lineWidth = 11
      c.strokeStyle = p.mid
      c.stroke()
      line(c, [115, 77, 140, 102], 14, p.ink)
    },
  },
  registry: {
    title: 'Nothing on skills.sh for “zzqxv”',
    sub: 'Check the spelling, or try a shorter word.',
    button: 'Clear search',
    draw: (c, w, h, p) => {
      fit(c, w, h)
      dot(c, 100, 60, 44, p.faint)
      c.lineWidth = 7
      c.strokeStyle = p.mid
      c.beginPath()
      c.arc(100, 60, 44, 0, Math.PI * 2)
      c.stroke()
      c.lineWidth = 5
      c.strokeStyle = p.soft
      c.beginPath()
      c.ellipse(100, 60, 18, 44, 0, 0, Math.PI * 2)
      c.stroke()
      line(c, [58, 60, 142, 60], 6, p.accent)
      line(c, [66, 38, 134, 38], 4, p.soft)
      line(c, [66, 82, 134, 82], 4, p.soft)
    },
  },
}

/** A wide field behind the subject: strokes everywhere, falling back to the painter's angle. */
export const withField =
  (draw: Draw): Draw =>
  (c, w, h, p) => {
    // An oval of paint whose alpha falls off, so the field ends in a ragged
    // edge of strokes rather than a rectangle.
    c.save()
    c.translate(w / 2, h / 2)
    // Wider than the canvas: full bleed at the sides, ragged at top and bottom.
    c.scale(w * 0.75, h / 2)
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1)
    g.addColorStop(0, p.paper)
    g.addColorStop(0.6, p.faint)
    // Same colour at zero alpha: fading to 'transparent' would pass through grey.
    g.addColorStop(1, p.faint + '00')
    c.fillStyle = g
    c.fillRect(-1, -1, 2, 2)
    c.restore()
    c.save()
    draw(c, w, h, p)
    c.restore()
  }
