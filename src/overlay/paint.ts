// Brush-stroke painter for illustration options. Written fresh in WebGL2 in the
// spirit of r3f.maximeheckel.com/painting9 (oriented strokes on a grid,
// bristles, relief light, strokes that overhang the paper); none of its code
// or assets are used.
//
// One shared offscreen WebGL2 context renders each picture once and copies it
// into a plain 2D canvas, so a page full of pictures holds a single context and
// runs no loop unless a picture is painting itself in.

export type Pal = { ink: string; mid: string; soft: string; faint: string; accent: string; good: string; ring: string; paper: string }
export type Draw = (c: CanvasRenderingContext2D, w: number, h: number, p: Pal) => void
export type PaintOpts = {
  /** Cell size in CSS px: roughly the width of one stroke's footprint. */
  grid: number
  /** Stroke half-length and half-width, in cells. */
  len: number
  wid: number
  seed?: number
  /** Direction strokes take where the picture has no edge to follow (radians). */
  angle?: number
  /** Lightness change between strokes, 0–1. */
  variation?: number
  /** How raised the paint looks. */
  relief?: number
  /** Dry-brush breakup toward a stroke's tail, 0–1. */
  dry?: number
  /** Share of strokes kept, 0–1: below 1 the ground shows between dabs. */
  density?: number
  /** A second pass of half-size strokes along edges. */
  detail?: boolean
  /** A paper card, inset by this many CSS px; strokes may overhang it. */
  paper?: number | null
}

const VS = `#version 300 es
in vec2 aPos; void main(){ gl_Position = vec4(aPos, 0., 1.); }`

const FS = `#version 300 es
precision highp float;
uniform sampler2D uSrc;
uniform vec2 uRes;
uniform float uDpr, uGrid, uSeed, uAngle, uVar, uRelief, uDry, uDetail, uProgress, uPaperOn, uDensity;
uniform vec2 uShape;
uniform vec4 uPaper;
uniform vec3 uPaperCol;
out vec4 o;

float h12(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 h22(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h12(i), h12(i + vec2(1, 0)), f.x), mix(h12(i + vec2(0, 1)), h12(i + 1.), f.x), f.y); }

vec4 S(vec2 p, float lod){ return textureLod(uSrc, p / uRes, lod); }
float L(vec4 c){ return dot(c.rgb, vec3(.3, .59, .11)) + c.a * .6; }

struct Hit { float z; vec3 c; float a; float h; };

void layer(vec2 p, float g, float salt, float minEdge, inout Hit A, inout Hit B) {
  vec2 cell = floor(p / g);
  float lod = max(log2(g * .6), 0.);
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) {
    vec2 id = cell + vec2(i, j);
    vec2 r = h22(id + salt * 17.31 + uSeed);
    vec2 ctr = (id + .15 + .7 * r) * g;
    vec4 s = S(ctr, 0.);
    if (s.a < .55) continue;
    if (salt < .5 && h12(id + 7.7 + uSeed) > uDensity) continue;
    float e = g * .75;
    float gx = L(S(ctr + vec2(e, 0), lod)) - L(S(ctr - vec2(e, 0), lod));
    float gy = L(S(ctr + vec2(0, e), lod)) - L(S(ctr - vec2(0, e), lod));
    float mag = length(vec2(gx, gy));
    if (mag < minEdge) continue;
    float rr = h12(id * 1.7 + salt + uSeed * 3.1);
    float ang = uAngle + (rr - .5) * .45;
    vec2 base = vec2(cos(ang), sin(ang));
    vec2 tang = mag > 1e-4 ? vec2(-gy, gx) / mag : base;
    tang *= dot(tang, base) < 0. ? -1. : 1.;
    vec2 dir = normalize(mix(base, tang, smoothstep(.02, .12, mag)) + 1e-5);
    float len = g * uShape.x * (.8 + .4 * h12(id + 3.3 + salt));
    float wid = g * uShape.y * (.85 + .3 * h12(id + 5.1 + salt));
    vec2 d = p - ctr;
    float u = dot(d, dir) / len;
    float v = dot(d, vec2(-dir.y, dir.x)) / wid;
    if (abs(u) > 1.1 || abs(v) > 1.1) continue;
    float t0 = rr * .82 + salt * .1;
    float prog = clamp((uProgress - t0) / .1, 0., 1.);
    if (prog <= 0.) continue;
    float along = u * .5 + .5;
    float taper = 1. - .22 * along;
    float sd = pow(abs(u), 3.) + pow(abs(v) / taper, 2.);
    float aa = 1.2 / wid;
    float cov = 1. - smoothstep(1. - aa * 3., 1., sd);
    float b = .6 * vn(vec2(v * 6. + rr * 40., along * 1.4)) + .4 * vn(vec2(v * 17. + rr * 13., along * 2.6));
    float dry = uDry * smoothstep(.3, 1., along) * .8;
    cov *= smoothstep(dry - .08, dry + .08, b);
    cov *= 1. - smoothstep(prog * 1.1 - .06, prog * 1.1, along);
    if (cov <= .002) continue;
    float z = rr + salt;
    vec3 col = s.rgb / max(s.a, 1e-3);
    float vv = (h12(id + 9.7 + salt) - .5) * uVar;
    col = clamp(col * (1. + vv) + vv * .12, 0., 1.);
    col *= .95 + .1 * b;
    float ht = (1. - v * v) * .45 + b * .45 + smoothstep(.55, .95, abs(v)) * .3 + (1. - along) * .25;
    if (z > A.z) { B = A; A = Hit(z, col, cov, ht); }
    else if (z > B.z) { B = Hit(z, col, cov, ht); }
  }
}

void main() {
  vec2 p = gl_FragCoord.xy;
  Hit A = Hit(-1., vec3(0), 0., 0.);
  Hit B = A;
  layer(p, uGrid, 0., 0., A, B);
  if (uDetail > .5) layer(p, uGrid * .5, 1., .1, A, B);

  vec2 q = p / uDpr;
  float grain = vn(q * .9) * .5 + vn(q * 2.3) * .3 + vn(q * 6.) * .2;
  float inside = uPaperOn * step(uPaper.x, p.x) * step(p.x, uPaper.z) * step(uPaper.y, p.y) * step(p.y, uPaper.w);
  vec4 P = vec4(uPaperCol * (.985 + .02 * grain), 1.) * inside;
  // Bare panel sits at the paint's mean height, so a stroke's outer edge gets no dark rim.
  float h = mix(.55, grain * .12 + .45, inside);
  P = vec4(B.c, 1.) * B.a + P * (1. - B.a); h = mix(h, B.h, B.a);
  P = vec4(A.c, 1.) * A.a + P * (1. - A.a); h = mix(h, A.h, A.a);

  vec3 n = normalize(vec3(-dFdx(h) * uRelief, -dFdy(h) * uRelief, 1.));
  vec3 Ld = normalize(vec3(-.45, .55, .7));
  float dif = dot(n, Ld) - Ld.z;
  float spec = pow(max(dot(reflect(-Ld, n), vec3(0, 0, 1)), 0.), 28.) * .22 * max(A.a, B.a);
  vec3 c = P.a > 0. ? P.rgb / P.a : vec3(0);
  c = c * (1. + dif * .8) + spec;
  o = vec4(clamp(c, 0., 1.) * P.a, P.a);
}`

type GLState = { gl: WebGL2RenderingContext; prog: WebGLProgram; tex: WebGLTexture; u: Record<string, WebGLUniformLocation | null> }
let st: GLState | null = null
let glCanvas: HTMLCanvasElement | null = null
let srcCanvas: HTMLCanvasElement | null = null

function setup(): GLState | null {
  if (st) return st
  glCanvas = document.createElement('canvas')
  const gl = glCanvas.getContext('webgl2', { premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false, alpha: true })
  if (!gl) return null
  const sh = (type: number, src: string) => {
    const s = gl.createShader(type)!
    gl.shaderSource(s, src)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader')
    return s
  }
  const prog = gl.createProgram()!
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS))
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS))
  gl.linkProgram(prog)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) || 'link')
  gl.useProgram(prog)
  const buf = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buf)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const loc = gl.getAttribLocation(prog, 'aPos')
  gl.enableVertexAttribArray(loc)
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
  const tex = gl.createTexture()!
  gl.bindTexture(gl.TEXTURE_2D, tex)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  const names = ['uSrc', 'uRes', 'uDpr', 'uGrid', 'uSeed', 'uAngle', 'uVar', 'uRelief', 'uDry', 'uDetail', 'uProgress', 'uPaperOn', 'uDensity', 'uShape', 'uPaper', 'uPaperCol']
  const u = Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(prog, n)]))
  st = { gl, prog, tex, u }
  return st
}

const rgb = (hex: string) => {
  const h = hex.replace('#', '')
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as [number, number, number]
}

/** Paints `draw` as brush strokes into `target` at its CSS size. `progress` < 1 shows a stroke-by-stroke reveal. */
export function paint(target: HTMLCanvasElement, w: number, h: number, draw: Draw, pal: Pal, o: PaintOpts, progress = 1) {
  const s = setup()
  if (!s || !glCanvas) return
  const { gl, u } = s
  const dpr = Math.min(2, window.devicePixelRatio || 1)
  const W = Math.round(w * dpr)
  const H = Math.round(h * dpr)
  srcCanvas ??= document.createElement('canvas')
  srcCanvas.width = W
  srcCanvas.height = H
  const c = srcCanvas.getContext('2d')!
  c.setTransform(dpr, 0, 0, dpr, 0, 0)
  c.clearRect(0, 0, w, h)
  draw(c, w, h, pal)

  glCanvas.width = W
  glCanvas.height = H
  gl.viewport(0, 0, W, H)
  gl.bindTexture(gl.TEXTURE_2D, s.tex)
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, srcCanvas)
  gl.generateMipmap(gl.TEXTURE_2D)
  gl.uniform1i(u.uSrc, 0)
  gl.uniform2f(u.uRes, W, H)
  gl.uniform1f(u.uDpr, dpr)
  gl.uniform1f(u.uGrid, o.grid * dpr)
  gl.uniform2f(u.uShape, o.len, o.wid)
  gl.uniform1f(u.uSeed, o.seed ?? 1)
  gl.uniform1f(u.uAngle, o.angle ?? 0.6)
  gl.uniform1f(u.uVar, o.variation ?? 0.18)
  gl.uniform1f(u.uRelief, o.relief ?? 1.2)
  gl.uniform1f(u.uDry, o.dry ?? 0.5)
  gl.uniform1f(u.uDetail, o.detail === false ? 0 : 1)
  gl.uniform1f(u.uDensity, o.density ?? 1)
  gl.uniform1f(u.uProgress, progress >= 1 ? 2 : progress)
  const inset = (o.paper ?? 0) * dpr
  gl.uniform1f(u.uPaperOn, o.paper != null ? 1 : 0)
  gl.uniform4f(u.uPaper, inset, inset, W - inset, H - inset)
  gl.uniform3f(u.uPaperCol, ...rgb(pal.paper))
  gl.clearColor(0, 0, 0, 0)
  gl.clear(gl.COLOR_BUFFER_BIT)
  gl.drawArrays(gl.TRIANGLES, 0, 3)

  target.width = W
  target.height = H
  const t = target.getContext('2d')!
  t.clearRect(0, 0, W, H)
  t.drawImage(glCanvas, 0, 0)
}

/** Plays the reveal once over `ms`, then leaves the finished picture. Returns a cancel. */
export function paintIn(target: HTMLCanvasElement, w: number, h: number, draw: Draw, pal: Pal, o: PaintOpts, ms = 900) {
  let raf = 0
  const t0 = performance.now()
  const tick = (now: number) => {
    const k = Math.min(1, (now - t0) / ms)
    // Ease-out: most strokes land early, the last few settle.
    paint(target, w, h, draw, pal, o, 1 - Math.pow(1 - k, 2))
    if (k < 1) raf = requestAnimationFrame(tick)
  }
  raf = requestAnimationFrame(tick)
  return () => cancelAnimationFrame(raf)
}
