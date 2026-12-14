// Outfield map library: base style, village columns, the season wave, satellite swipe, tile packs. MapLibre GL JS 5.
export const LOSS = '#f47230', KEPT = '#5f7dff', NEWF = '#c08bff', LIME = '#a5e07c'
export const DATES = (() => { const out = []; for (const [m, n] of [['May', 21], ...['June', 'July', 'August', 'September', 'October', 'November'].flatMap(m => [[m, 1], [m, 11], [m, 21]]), ['December', 1]]) out.push(`${n} ${m}`); return out })()
export const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
export const webgl = (() => { // false when the browser has 3D graphics off, or blocks them after a graphics driver crash
  try { const gl = document.createElement('canvas').getContext('webgl2'); if (!gl) return false; gl.getExtension('WEBGL_lose_context')?.loseContext(); return true } catch { return false }
})()
export const ease = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * x * (x * (x * 6 - 15) + 10)
export const mx = lon => (180 + lon) / 360
export const my = lat => (180 - 180 / Math.PI * Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360))) / 360

const EOX = 'https://tiles.maps.eox.at/wmts/1.0.0/'
export function baseStyle(root = '') {
  return {
    version: 8, projection: { type: 'globe' },
    sky: { 'sky-color': '#0b1512', 'horizon-color': '#1d3a33', 'fog-color': '#0b1512', 'sky-horizon-blend': 0.8,
      'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 5, 0.9, 7, 0] },
    sources: {
      s2: { type: 'raster', tileSize: 256, maxzoom: 14, tiles: [EOX + 's2cloudless_3857/default/g/{z}/{y}/{x}.jpg'],
        attribution: '<a href="https://s2maps.eu">Sentinel-2 cloudless 2016</a> by EOX' },
      borders: { type: 'geojson', data: root + 'geo/borders.geojson' },
    },
    layers: [
      { id: 'ground', type: 'background', paint: { 'background-color': '#08100d' } },
      { id: 's2', type: 'raster', source: 's2', paint: {
        'raster-saturation': ['interpolate', ['linear'], ['zoom'], 4, -0.55, 9, -0.3],
        'raster-brightness-max': ['interpolate', ['linear'], ['zoom'], 2, 0.5, 5, 0.33, 10, 0.5], 'raster-contrast': 0.1 } },
      { id: 'borders', type: 'line', source: 'borders', paint: { 'line-color': '#dfeee6',
        'line-opacity': ['interpolate', ['linear'], ['zoom'], 2, 0.16, 5, 0.42], 'line-width': ['interpolate', ['linear'], ['zoom'], 2, 0.4, 7, 1.1] } },
    ],
  }
}

// ---------------------------------------------------------------- WebGL helpers
function program(gl, vs, fs, what) {
  const p = gl.createProgram()
  for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o)
    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(what + ': ' + gl.getShaderInfoLog(o))
    gl.attachShader(p, o)
  }
  gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(what + ': ' + gl.getProgramInfoLog(p))
  const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = gl.getUniformLocation(p, a.name) }
  return { p, u }
}
function projection(gl, u, args) {
  const d = args.defaultProjectionData
  gl.uniformMatrix4fv(u.u_projection_matrix, false, d.mainMatrix)
  if (u.u_projection_fallback_matrix) gl.uniformMatrix4fv(u.u_projection_fallback_matrix, false, d.fallbackMatrix)
  if (u.u_projection_tile_mercator_coords) gl.uniform4f(u.u_projection_tile_mercator_coords, ...d.tileMercatorCoords)
  if (u.u_projection_clipping_plane) gl.uniform4f(u.u_projection_clipping_plane, ...d.clippingPlane)
  if (u.u_projection_transition) gl.uniform1f(u.u_projection_transition, d.projectionTransition)
}
class GLLayer { // one program per projection variant (globe or mercator)
  constructor(id, mode) { this.id = id; this.type = 'custom'; this.renderingMode = mode; this.progs = {} }
  prog(gl, args, vs, fs, key) {
    const k = args.shaderData.variantName + key
    if (!this.progs[k]) this.progs[k] = program(gl, `#version 300 es\n${args.shaderData.vertexShaderPrelude}\n${args.shaderData.define}\n${vs}`, `#version 300 es\nprecision highp float; precision highp int;\n${fs}`, this.id)
    return this.progs[k]
  }
  onAdd(map, gl) { this.map = map; this.gl = gl; this.setup(gl) }
}

// ---------------------------------------------------------------- one column per village
const COL_VS = `
in vec4 a_v; // x, y on the unit hexagon, height 0..1, shade
in vec2 i_xy; in vec4 i_c0; in vec4 i_c1; in vec3 i_h; // height before, height after, delay
uniform float u_r, u_hs, u_z, u_t, u_lat; uniform int u_glow;
out vec4 v_c; out float v_h; out vec2 v_q;
void main() {
  float t = clamp(u_t * 1.7 - i_h.z * 0.7, 0.0, 1.0); t = t * t * (3.0 - 2.0 * t);
  vec4 c = mix(i_c0, i_c1, t); float h = mix(i_h.x, i_h.y, t);
  float r = u_r * (u_glow == 1 ? 4.6 * sqrt(max(h, 0.0)) + 1.2 : 1.0) * (c.a < 0.004 ? 0.0 : 1.0);
  vec2 p = i_xy + a_v.xy * r;
  float z = u_glow == 1 ? 30.0 : a_v.z * h * u_hs;
  v_c = vec4(c.rgb * a_v.w, c.a); v_h = a_v.z; v_q = a_v.xy;
  gl_Position = projectTileFor3D(p, z * u_z);
}`
const COL_FS = `in vec4 v_c; in float v_h; in vec2 v_q; uniform int u_glow; uniform float u_a; out vec4 o;
void main() {
  if (u_glow == 1) { float d = length(v_q); float g = pow(max(0.0, 1.0 - d), 2.2); o = vec4(v_c.rgb, 1.0) * g * 0.42 * v_c.a * u_a; o.a = 0.0; return; }
  vec3 c = v_c.rgb * mix(0.42, 1.12, v_h * v_h * 0.6 + v_h * 0.4); o = vec4(min(c, 1.0), 1.0) * v_c.a * u_a;
}`
export class Columns extends GLLayer {
  // pts: [{lon, lat}]; set(values 0..1, colours [r,g,b,a][], delays?) animates from the state on screen
  constructor(id, pts) { super(id, '3d'); this.pts = pts; this.n = pts.length; this.alpha = 1; this.height = 46000
    this.xy = new Float32Array(this.n * 2); pts.forEach((p, i) => { this.xy[2 * i] = mx(p.lon); this.xy[2 * i + 1] = my(p.lat) })
    this.h0 = new Float32Array(this.n); this.h1 = new Float32Array(this.n); this.del = new Float32Array(this.n)
    this.c0 = new Float32Array(this.n * 4); this.c1 = new Float32Array(this.n * 4); this.t = 1; this.dirty = true }
  setup(gl) {
    const v = [], S = 6, P = i => [Math.cos((i + .5) * Math.PI / 3), Math.sin((i + .5) * Math.PI / 3)]
    for (let i = 0; i < S; i++) { const a = P(i), b = P(i + 1), s = 0.62 + 0.38 * Math.max(0, -(a[0] + b[0]) * 0.36 - (a[1] + b[1]) * 0.36 + 0.35)
      v.push(...a, 0, s, ...b, 0, s, ...b, 1, s, ...a, 0, s, ...b, 1, s, ...a, 1, s, 0, 0, 1, 1.18, ...a, 1, 1.18, ...b, 1, 1.18) }
    this.nv = v.length / 4
    this.geo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.geo); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW)
    this.quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 0, 1, 1, -1, 0, 1, 1, 1, 0, 1, -1, -1, 0, 1, 1, 1, 0, 1, -1, 1, 0, 1]), gl.STATIC_DRAW)
    this.inst = gl.createBuffer(); this.dirty = true
  }
  set(h, c, del, ms = 1400) {
    const now = this.progress()
    for (let i = 0; i < this.n; i++) {
      const q0 = Math.min(1, Math.max(0, now * 1.7 - this.del[i] * 0.7)), q = q0 * q0 * (3 - 2 * q0)
      this.h0[i] += (this.h1[i] - this.h0[i]) * q
      for (let k = 0; k < 4; k++) this.c0[4 * i + k] += (this.c1[4 * i + k] - this.c0[4 * i + k]) * q
      this.h1[i] = h[i]; this.c1.set(c[i], 4 * i); this.del[i] = del ? del[i] : 0
    }
    this.start = performance.now(); this.ms = reduced ? 1 : ms; this.dirty = true; this.map && this.map.triggerRepaint()
  }
  progress() { return this.start === undefined ? 1 : Math.min(1, (performance.now() - this.start) / this.ms) }
  current(i) { const q0 = Math.min(1, Math.max(0, this.progress() * 1.7 - this.del[i] * 0.7)), q = q0 * q0 * (3 - 2 * q0); return this.h0[i] + (this.h1[i] - this.h0[i]) * q }
  radius() { const z = this.map.getZoom(), px = 1 / (512 * 2 ** z); return Math.max(1.35, Math.min(5, 1.5 + (z - 6) * 1.1)) * px }
  render(gl, args) {
    if (this.alpha <= 0.002) return
    if (this.dirty) {
      const A = new Float32Array(this.n * 13)
      for (let i = 0, o = 0; i < this.n; i++, o += 13) { A[o] = this.xy[2 * i]; A[o + 1] = this.xy[2 * i + 1]; for (let k = 0; k < 4; k++) { A[o + 2 + k] = this.c0[4 * i + k]; A[o + 6 + k] = this.c1[4 * i + k] } A[o + 10] = this.h0[i]; A[o + 11] = this.h1[i]; A[o + 12] = this.del[i] }
      gl.bindBuffer(gl.ARRAY_BUFFER, this.inst); gl.bufferData(gl.ARRAY_BUFFER, A, gl.DYNAMIC_DRAW); this.dirty = false
    }
    const { p, u } = this.prog(gl, args, COL_VS, COL_FS, 'c'), t = this.progress(), merc = args.shaderData.variantName === 'mercator'
    gl.useProgram(p); projection(gl, u, args)
    gl.uniform1f(u.u_r, this.radius()); gl.uniform1f(u.u_hs, this.height * (this.scale ?? 1)); gl.uniform1f(u.u_t, t); gl.uniform1f(u.u_a, this.alpha)
    gl.uniform1f(u.u_z, merc ? maplibregl.MercatorCoordinate.fromLngLat(this.map.getCenter(), 0).meterInMercatorCoordinateUnits() : 1)
    const bind = (buf, glow) => {
      const at = (nm, n, st, off, div, b) => { const l = gl.getAttribLocation(p, nm); if (l < 0) return; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, st, off); gl.vertexAttribDivisor(l, div); this.used.push(l) }
      this.used = []; at('a_v', 4, 16, 0, 0, buf); at('i_xy', 2, 52, 0, 1, this.inst); at('i_c0', 4, 52, 8, 1, this.inst); at('i_c1', 4, 52, 24, 1, this.inst); at('i_h', 3, 52, 40, 1, this.inst)
      gl.uniform1i(u.u_glow, glow)
    }
    gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND)
    gl.disable(gl.DEPTH_TEST); gl.blendFunc(gl.ONE, gl.ONE); bind(this.quad, 1); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, this.n)
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); bind(this.geo, 0)
    gl.drawArraysInstanced(gl.TRIANGLES, 0, this.nv, this.n)
    for (const l of this.used) gl.vertexAttribDivisor(l, 0)
    if (t < 1) this.map.triggerRepaint()
  }
}

// ---------------------------------------------------------------- the season as a film on the map
const WAVE_VS = `in vec2 a_q; uniform vec4 u_box; out vec2 v_q; void main() { v_q = a_q; gl_Position = projectTile(mix(u_box.xy, u_box.zw, a_q)); }`
const WAVE_FS = `in vec2 v_q; uniform sampler2D u_a, u_b; uniform float u_f, u_o; out vec4 o;
vec3 ramp(float v) {
  vec3 a = vec3(.33, .22, .15), b = vec3(.71, .53, .32), c = vec3(.70, .70, .34), d = vec3(.33, .58, .26), e = vec3(.06, .33, .19);
  if (v < .16) return mix(a, b, smoothstep(.04, .16, v)); if (v < .31) return mix(b, c, (v - .16) / .15);
  if (v < .52) return mix(c, d, (v - .31) / .21); return mix(d, e, clamp((v - .52) / .26, 0.0, 1.0)); }
void main() {
  float x = texture(u_a, v_q).r, y = texture(u_b, v_q).r; float m = smoothstep(0.02, 0.07, min(x, y));
  float v = mix(x, y, u_f) * 1.02 - 0.06; o = vec4(ramp(v), 1.0) * u_o * m; }`
export class Wave extends GLLayer {
  // meta: {box: [lon0, lat0, lon1, lat1], files: [20 grey images, value = 255 (NDVI + 0.06) / 1.02, 0 = outside]}
  constructor(id, meta, root) { super(id, '2d'); this.meta = meta; this.root = root; this.pos = 0; this.alpha = 0; this.tex = [] }
  setup(gl) {
    const n = 48, v = []
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = i / n, b = j / n, c = (i + 1) / n, d = (j + 1) / n; v.push(a, b, c, b, c, d, a, b, c, d, a, d) }
    this.nv = v.length / 2; this.buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW)
  }
  load() {
    return this.loading ??= Promise.all(this.meta.files.map(async (f, i) => {
      const r = await fetch(this.root + f); const im = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), gl = this.gl, t = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, im)
      for (const [k, x] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, x)
      this.tex[i] = t })).then(() => { this.ready = true; this.map.triggerRepaint() })
  }
  render(gl, args) {
    if (!this.ready || this.alpha <= 0.002) return
    const { p, u } = this.prog(gl, args, WAVE_VS, WAVE_FS, 'w'), b = this.meta.box, q = Math.max(0, Math.min(18.999, this.pos)), i = Math.floor(q)
    gl.useProgram(p); projection(gl, u, args)
    gl.uniform4f(u.u_box, mx(b[0]), my(b[3]), mx(b[2]), my(b[1])); gl.uniform1f(u.u_f, q - i); gl.uniform1f(u.u_o, this.alpha)
    for (const [k, t, nm] of [[0, this.tex[i], 'u_a'], [1, this.tex[i + 1], 'u_b']]) { gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u[nm], k) }
    const l = gl.getAttribLocation(p, 'a_q'); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0)
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.TRIANGLES, 0, this.nv)
  }
}

// ---------------------------------------------------------------- swipe: layers between two gates draw on one side only
export class Gate {
  // side 'left' | 'right' | null (stop clipping); state.x = position of the divider, 0..1 of the canvas width
  constructor(id, state, side) { this.id = id; this.type = 'custom'; this.renderingMode = '2d'; this.state = state; this.side = side }
  onAdd() {} prerender() {}
  render(gl) {
    if (!this.side || this.state.off) { gl.disable(gl.SCISSOR_TEST); return }
    const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, x = Math.round(w * this.state.x)
    gl.enable(gl.SCISSOR_TEST); this.side === 'left' ? gl.scissor(0, 0, x, h) : gl.scissor(x, 0, w - x, h)
  }
}

// ---------------------------------------------------------------- tile packs, read with range requests; AES-256-GCM when a key is given
export async function grab(url, o = {}) { // one lost request must not stop the map
  for (let k = 0; ; k++) {
    try { const r = await fetch(url, k ? { ...o, cache: 'no-store' } : o); if (r.ok) return r; throw new Error(`${url.split('/').pop()}: ${r.status}`) } catch (e) { if (k >= 2 || o.signal?.aborted) throw e }
    await new Promise(r => setTimeout(r, 500 * 3 ** k))
  }
}
export class Pack {
  constructor(base, meta, key) { this.base = base; this.meta = meta; this.key = key; this.at = new Map(); this.cache = new Map()
    let o = 0, f = 0; const T = meta.tiles
    for (let i = 0; i < T.n.length; i++) { if (f + 1 < meta.files.length && i >= meta.files[f + 1].first) { f++; o = 0 } this.at.set(T.z[i] * 2 ** 40 + T.x[i] * 2 ** 20 + T.y[i], [f, o, T.n[i]]); o += T.n[i] } }
  has(z, x, y) { return this.at.has(z * 2 ** 40 + x * 2 ** 20 + y) }
  async get(z, x, y, signal) {
    const e = this.at.get(z * 2 ** 40 + x * 2 ** 20 + y); if (!e) return null
    const r = await grab(this.base + this.meta.files[e[0]].name, { headers: { Range: `bytes=${e[1]}-${e[1] + e[2] - 1}` }, signal })
    let b = await r.arrayBuffer(); if (b.byteLength !== e[2]) b = b.slice(e[1], e[1] + e[2])
    return this.key ? decrypt(this.key, b) : b
  }
}
const aes = raw => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt'])
export async function unlock(code, wrapped) { // each access code opens its own copy of the content key
  const k = await aes(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code)))
  for (const w of wrapped) try { return await aes(await decrypt(k, Uint8Array.from(atob(w), c => c.charCodeAt(0)).buffer)) } catch { /* another partner's copy */ }
  throw new Error('code')
}
export async function decrypt(key, b) { return crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, key, b.slice(12)) }
export async function inflate(b) { return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer() }
let EMPTY; const empty = async () => EMPTY ??= await createImageBitmap(new ImageData(1, 1))

const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))
const STYLES = { // class -> colour, fill opacity; 1 lost, 2 kept, 3 new
  before: { 1: [rgb(KEPT), 0.46], 2: [rgb(KEPT), 0.46] },
  now: { 1: [rgb(LOSS), 0.6], 2: [rgb(KEPT), 0.46], 3: [rgb(NEWF), 0.4] },
}
// 256 x 256 classes -> 512 x 512 picture: rounded corners, a brighter outline on the edge of each patch of fields
function paint(cls, style) {
  const S = STYLES[style], n = 256, N = 512, id = new ImageData(N, N), d = id.data, g = new Uint8Array(N * N)
  const key = c => S[c] ? (style === 'before' ? 2 : c) : 0
  const at = (x, y) => key(cls[(y < 0 ? 0 : y > 255 ? 255 : y) * n + (x < 0 ? 0 : x > 255 ? 255 : x)])
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const c = at(x, y), l = at(x - 1, y), r = at(x + 1, y), t = at(x, y - 1), b = at(x, y + 1), o = 2 * (y * N + x)
    // scale2x: diagonal edges become smooth
    g[2 * y * N + 2 * x] = l === t && l !== b && t !== r ? l : c; g[2 * y * N + 2 * x + 1] = t === r && t !== l && r !== b ? r : c
    g[(2 * y + 1) * N + 2 * x] = l === b && l !== t && b !== r ? l : c; g[(2 * y + 1) * N + 2 * x + 1] = b === r && b !== l && r !== t ? r : c }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = y * N + x, c = g[k]; if (!c) continue
    const e = (x > 0 && g[k - 1] !== c) || (x < N - 1 && g[k + 1] !== c) || (y > 0 && g[k - N] !== c) || (y < N - 1 && g[k + N] !== c)
    const [col, a] = S[c]; d[4 * k] = col[0] + (e ? 18 : 0); d[4 * k + 1] = col[1] + (e ? 18 : 0); d[4 * k + 2] = col[2] + (e ? 18 : 0); d[4 * k + 3] = 255 * (e ? Math.min(1, a + 0.36) : a) }
  return createImageBitmap(id)
}
const scratch = new OffscreenCanvas(256, 256).getContext('2d', { willReadFrequently: true })
async function classes(b) { // lossless WebP, grey = 60 x class
  const im = await createImageBitmap(new Blob([b], { type: 'image/webp' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
  scratch.drawImage(im, 0, 0); const d = scratch.getImageData(0, 0, 256, 256).data, o = new Uint8Array(65536)
  for (let i = 0; i < 65536; i++) o[i] = Math.round(d[4 * i] / 60)
  return o
}
export const PROTOCOLS = {} // the same tile makers, for the map without 3D graphics
export function packProtocol(name, pack, style) {
  // one request and one decode for the two styles of the same class tile
  const job = PROTOCOLS[name] = async (req, ac) => {
    const [z, x, y] = req.url.split('://')[1].split('/').map(Number)
    if (!pack.has(z, x, y)) return { data: await empty() }
    if (!style) return { data: await pack.get(z, x, y, ac.signal) }
    const k = `${z}/${x}/${y}`
    if (!pack.cache.has(k)) { pack.cache.set(k, pack.get(z, x, y).then(classes)); if (pack.cache.size > 220) pack.cache.delete(pack.cache.keys().next().value) }
    try { return { data: await paint(await pack.cache.get(k), style) } } catch (e) { pack.cache.delete(k); throw e }
  }
  maplibregl.addProtocol(name, job)
}

// the season film without 3D graphics: the same colours, computed here on a half-size picture
export async function softWave(files) {
  const canvas = document.createElement('canvas'), w = canvas.width = 750, h = canvas.height = 552, N = w * h, c = canvas.getContext('2d', { willReadFrequently: true })
  const A = [], K = [[.33, .22, .15], [.71, .53, .32], [.70, .70, .34], [.33, .58, .26], [.06, .33, .19]], at = [.04, .16, .31, .52, .78], lut = new Uint32Array(1021) // 4 x value -> opaque ABGR
  for (const f of files) { const im = await createImageBitmap(await (await fetch(f)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); c.clearRect(0, 0, w, h); c.drawImage(im, 0, 0, w, h); im.close()
    const d = c.getImageData(0, 0, w, h).data, r = new Uint8Array(N); for (let j = 0; j < N; j++) r[j] = d[4 * j]; A.push(r) }
  for (let j = 0; j <= 1020; j++) { const v = j / 1020 * 1.02 - .06; let k = 0; while (k < 3 && v > at[k + 1]) k++; let t = Math.max(0, Math.min(1, (v - at[k]) / (at[k + 1] - at[k]))); if (!k) t = t * t * (3 - 2 * t)
    const [r, g, b] = [0, 1, 2].map(z => Math.round(255 * (K[k][z] + (K[k + 1][z] - K[k][z]) * t))); lut[j] = (255 << 24 | b << 16 | g << 8 | r) >>> 0 }
  const img = c.createImageData(w, h), out = new Uint32Array(img.data.buffer)
  return { canvas, paint(i, f) { const a = A[i], b = A[i + 1], g = Math.round(f * 256), q = 256 - g; for (let j = 0; j < N; j++) out[j] = a[j] > 11 && b[j] > 11 ? lut[(a[j] * q + b[j] * g) >> 6] : 0; c.putImageData(img, 0, 0) } }
}


export function circle(lon, lat, km, n = 96) { const p = []; for (let i = 0; i <= n; i++) { const a = i / n * 2 * Math.PI; p.push([lon + km / (111.32 * Math.cos(lat * Math.PI / 180)) * Math.cos(a), lat + km / 110.57 * Math.sin(a)]) } return p }
export const feature = (type, coordinates, properties = {}) => ({ type: 'Feature', properties, geometry: { type, coordinates } })
export const collection = f => ({ type: 'FeatureCollection', features: f })
