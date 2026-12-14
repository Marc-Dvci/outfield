// The Field view without 3D graphics: the same satellite tiles, fields, villages and season, drawn on a plain canvas. It answers the
// calls field.js makes to MapLibre, so the panels, the swipe, the story and the links work the same. Web Mercator, no tilt.
import { mx, my, PROTOCOLS, softWave } from './geo.js?v=56c7beee'

const R2D = Math.PI / 180, lonOf = x => x * 360 - 180, latOf = y => Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) / R2D
const ease = t => t * t * t * (t * (t * 6 - 15) + 10), U = 4096
const at = (e, z) => { // a number, or ['interpolate', ['linear'], ['zoom'], z0, v0, z1, v1, ...]
  if (!Array.isArray(e)) return e
  for (let i = 3; i < e.length; i += 2) if (z <= e[i]) return i === 3 ? e[4] : e[i - 1] + (e[i + 1] - e[i - 1]) * (z - e[i - 2]) / (e[i] - e[i - 2])
  return e[e.length - 1]
}
const path = g => { const p = new Path2D(); const ring = r => { r.forEach(([x, y], i) => p[i ? 'lineTo' : 'moveTo'](mx(x) * U, my(Math.max(-84, Math.min(84, y))) * U)) }
  for (const f of g.features ?? [g]) { const { type, coordinates: c } = f.geometry; if (type === 'LineString') ring(c); else if (type === 'Polygon') c.forEach(r => { ring(r); p.closePath() }); else if (type === 'MultiPolygon') c.flat().forEach(r => { ring(r); p.closePath() }) } return p }

export class FlatMap {
  constructor({ container, style, center, zoom, minZoom = 4.6, maxZoom = 15.4 }, swipe) {
    Object.assign(this, { swipe, min: minZoom, max: maxZoom, z: Math.max(zoom, minZoom), x: mx(center[0]), y: my(center[1]), style, layers: {}, data: {}, paths: {}, cache: new Map(), wait: new Set(), hs: {}, flat: true })
    const box = document.getElementById(container); box.replaceChildren(); this.box = box
    const cv = this.cv = document.createElement('canvas'); cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;touch-action:none;outline:none'; box.append(cv); this.c = cv.getContext('2d')
    new ResizeObserver(() => this.size()).observe(box); this.size(); this.input()
    Promise.all(Object.entries(style.sources).filter(([, s]) => s.type === 'geojson').map(async ([k, s]) => { const g = typeof s.data === 'string' ? await (await fetch(s.data)).json() : s.data; this.put(k, g) })).then(() => { this.fire('load'); this.triggerRepaint() })
  }
  size() { const d = this.dpr = Math.min(2, devicePixelRatio || 1); this.w = this.box.clientWidth; this.h = this.box.clientHeight; this.cv.width = Math.round(this.w * d); this.cv.height = Math.round(this.h * d); this.triggerRepaint() }
  on(t, f) { (this.hs[t] ??= []).push(f); return this }
  once(t, f) { const g = e => { this.hs[t] = this.hs[t].filter(x => x !== g); f(e) }; return this.on(t, g) }
  fire(t, e = {}) { for (const f of [...(this.hs[t] || [])]) f(e) }
  put(k, g) { this.data[k] = g; this.paths[k] = g && path(g) }
  // ---- what field.js asks of a map
  addLayer(l) { this.layers[l.id] = l; if (l.type === 'custom') { l.map = this; if (l.meta && l.load) l.load = () => l.loading ??= softWave(l.meta.files.map(f => l.root + f)).then(w => { l.soft = w; l.ready = true; this.triggerRepaint() }) } }
  addControl() { const d = document.createElement('div'); d.className = 'maplibregl-ctrl-top-right'; d.innerHTML = '<div class="maplibregl-ctrl maplibregl-ctrl-group"><button class="maplibregl-ctrl-zoom-in" aria-label="Zoom in"><span class="maplibregl-ctrl-icon"></span></button><button class="maplibregl-ctrl-zoom-out" aria-label="Zoom out"><span class="maplibregl-ctrl-icon"></span></button></div>'
    this.box.append(d); d.querySelectorAll('button').forEach((b, i) => b.addEventListener('click', () => this.flyTo({ center: [lonOf(this.x), latOf(this.y)], zoom: this.z + (i ? -1 : 1), duration: 350 }))) }
  getLayer(id) { return this.layers[id] }
  getSource(k) { return { setData: g => { this.put(k, g); this.triggerRepaint() } } }
  setLayoutProperty(id, k, v) { const l = this.layers[id]; (l.layout ??= {})[k] = v; this.triggerRepaint() }
  setPaintProperty(id, k, v) { const l = this.layers[id]; (l.paint ??= {})[k] = v; this.triggerRepaint() }
  getCanvas() { return this.cv } getZoom() { return this.z } getPitch() { return 0 } getBearing() { return 0 } getCenter() { return { lng: lonOf(this.x), lat: latOf(this.y) } }
  areTilesLoaded() { return !this.wait.size && !this.req }
  project([lon, lat]) { const s = 512 * 2 ** this.z; return { x: (mx(lon) - this.x) * s + this.w / 2, y: (my(lat) - this.y) * s + this.h / 2 } }
  cameraForBounds([[a, b], [c, d]], { padding: p = {}, maxZoom = 22 }) {
    const { left = 0, right = 0, top = 0, bottom = 0 } = p, x0 = mx(a), x1 = mx(c), y0 = my(d), y1 = my(b)
    const z = Math.min(maxZoom, Math.log2(Math.max(40, Math.min((this.w - left - right) / Math.max(1e-9, x1 - x0), (this.h - top - bottom) / Math.max(1e-9, y1 - y0))) / 512)), s = 512 * 2 ** z
    return { center: [lonOf((x0 + x1) / 2 - (left - right) / 2 / s), latOf((y0 + y1) / 2 - (top - bottom) / 2 / s)], zoom: z }
  }
  set(x, y, z) { const q = this.z; this.z = Math.max(this.min, Math.min(this.max, z)); this.x = Math.max(.35, Math.min(.65, x)); this.y = Math.max(.3, Math.min(.6, y)); if (q !== this.z) this.fire('zoom'); this.fire('move'); this.triggerRepaint() }
  jumpTo({ center, zoom = this.z }) { this.run = (this.run || 0) + 1; this.set(mx(center[0] ?? center.lng), my(center[1] ?? center.lat), zoom) }
  flyTo({ center, zoom = this.z, padding: p, offset = [0, 0], duration = 2000 }) {
    const id = this.run = (this.run || 0) + 1, z1 = Math.max(this.min, Math.min(this.max, zoom)), s1 = 512 * 2 ** z1, dx = offset[0] + ((p?.left || 0) - (p?.right || 0)) / 2, dy = offset[1] + ((p?.top || 0) - (p?.bottom || 0)) / 2
    const a = { x: this.x, y: this.y, z: this.z }, x1 = mx(center[0] ?? center.lng) - dx / s1, y1 = my(center[1] ?? center.lat) - dy / s1
    // van Wijk and Nuij: out, across and in at an even pace
    const w0 = Math.max(this.w, this.h) / (512 * 2 ** a.z), w1 = Math.max(this.w, this.h) / s1, d = Math.hypot(x1 - a.x, y1 - a.y), rho = 1.3, r2 = rho * rho
    let S, f; if (d < w0 * 1e-4) { S = 1; f = t => [0, w0 * (w1 / w0) ** t] } else {
      const b = i => (w1 * w1 - w0 * w0 + (i ? -1 : 1) * r2 * r2 * d * d) / (2 * (i ? w1 : w0) * r2 * d), r = v => Math.log(Math.sqrt(v * v + 1) - v), r0 = r(b(0)); S = (r(b(1)) - r0) / rho
      f = t => { const s = t * S; return [w0 * (Math.cosh(r0) * Math.tanh(rho * s + r0) - Math.sinh(r0)) / r2 / d, w0 * Math.cosh(r0) / Math.cosh(rho * s + r0)] } }
    const end = () => { this.set(x1, y1, z1); this.fire('moveend') }
    if (!duration) return setTimeout(() => id === this.run && end(), 0)
    const t0 = performance.now(), go = t => { if (id !== this.run) return this.fire('moveend'); const k = Math.min(1, (t - t0) / duration); if (k >= 1) return end(); const [u, w] = f(ease(Math.max(0, k))); this.set(a.x + (x1 - a.x) * u, a.y + (y1 - a.y) * u, Math.log2(Math.max(this.w, this.h) / w / 512)); requestAnimationFrame(go) }
    requestAnimationFrame(go)
  }
  queryRenderedFeatures([[x0, y0], [x1, y1]]) { if (this.z < 8.8 || !this.data.vill) return []; const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, out = []
    for (const f of this.data.vill.features) { const p = this.project(f.geometry.coordinates); if (p.x > x0 - 4 && p.x < x1 + 4 && p.y > y0 - 4 && p.y < y1 + (this.z > 10 ? 18 : 4)) out.push([Math.hypot(p.x - cx, p.y - cy), f]) } return out.sort((a, b) => a[0] - b[0]).map(q => q[1]) }
  triggerRepaint() { this.req ??= requestAnimationFrame(() => { this.req = null; this.draw() }) }
  // ---- fingers and wheel
  input() {
    const cv = this.cv, P = new Map(); let moved = 0, gap = 0
    const zoomAt = (x, y, dz) => { const s0 = 512 * 2 ** this.z, z = Math.max(this.min, Math.min(this.max, this.z + dz)), s1 = 512 * 2 ** z; this.set(this.x + (x - this.w / 2) * (1 / s0 - 1 / s1), this.y + (y - this.h / 2) * (1 / s0 - 1 / s1), z) }
    cv.addEventListener('pointerdown', e => { this.run = (this.run || 0) + 1; cv.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.offsetX, e.offsetY]); if (P.size === 1) moved = 0; gap = 0 })
    cv.addEventListener('pointermove', e => { const q = P.get(e.pointerId); if (!q) return; const dx = e.offsetX - q[0], dy = e.offsetY - q[1], s = 512 * 2 ** this.z; P.set(e.pointerId, [e.offsetX, e.offsetY]); moved += Math.hypot(dx, dy); if (moved < 5) return
      this.set(this.x - dx / s / P.size, this.y - dy / s / P.size, this.z)
      if (P.size === 2) { const [a, b] = [...P.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) zoomAt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.log2(g / gap)); gap = g } })
    const up = e => { if (P.delete(e.pointerId) && e.type === 'pointerup' && !P.size && moved < 5) this.fire('click', { point: { x: e.offsetX, y: e.offsetY } }) }
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up)
    cv.addEventListener('wheel', e => { e.preventDefault(); this.run = (this.run || 0) + 1; zoomAt(e.offsetX, e.offsetY, -Math.max(-120, Math.min(120, e.deltaY * (e.deltaMode ? 30 : 1))) / 260) }, { passive: false })
    cv.addEventListener('dblclick', e => zoomAt(e.offsetX, e.offsetY, 1))
  }
  // ---- tiles
  tile(src, z, x, y) {
    const k = `${src}/${z}/${x}/${y}`, q = this.cache.get(k); if (q) { if (this.cache.size > 300) { this.cache.delete(k); this.cache.set(k, q) } return q.im }
    const e = { im: null }; this.cache.set(k, e); this.wait.add(k)
    if (this.cache.size > 700) for (const o of this.cache.keys()) { if (this.cache.size <= 500) break; if (!this.wait.has(o)) this.cache.delete(o) }
    const url = this.style.sources[src].tiles[0], name = url.split('://')[0], job = PROTOCOLS[name]
      ? PROTOCOLS[name]({ url: `${name}://${z}/${x}/${y}` }, new AbortController()).then(async ({ data }) => data instanceof ArrayBuffer ? createImageBitmap(new Blob([data], { type: 'image/webp' })) : data?.width > 1 ? data : null)
      : new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url.replace('{z}', z).replace('{x}', x).replace('{y}', y) })
    job.then(im => { e.im = im }, () => this.cache.delete(k)).finally(() => { this.wait.delete(k); this.triggerRepaint() })
    return null
  }
  raster(id) {
    const l = this.layers[id], src = l?.source ?? id, s = this.style.sources[src]; if (!s || l?.layout?.visibility === 'none' || (l?.minzoom && this.z < l.minzoom)) return
    const o = at(l?.paint?.['raster-opacity'] ?? 1, this.z); if (o < .01) return
    const z = Math.max(s.minzoom || 0, Math.min(s.maxzoom ?? 14, Math.round(this.z + 1 + (this.dpr > 1.4 ? .5 : 0)))), n = 2 ** z, S = 512 * 2 ** this.z, T = S / n, X0 = this.x * S - this.w / 2, Y0 = this.y * S - this.h / 2, b = s.bounds, c = this.c
    const lim = b ? [mx(b[0]) * n, my(b[3]) * n, mx(b[2]) * n, my(b[1]) * n] : [0, 0, n, n]
    c.globalAlpha = o
    for (let y = Math.max(Math.floor(Y0 / T), Math.floor(lim[1])); y <= Math.min((Y0 + this.h) / T, lim[3]); y++) for (let x = Math.max(Math.floor(X0 / T), Math.floor(lim[0])); x <= Math.min((X0 + this.w) / T, lim[2]); x++) {
      const px = x * T - X0, py = y * T - Y0, im = this.tile(src, z, x, y); if (im) { c.drawImage(im, px, py, T + .6, T + .6); continue }
      for (let up = 1; up <= 5 && z - up >= (s.minzoom || 0); up++) { const a = this.cache.get(`${src}/${z - up}/${x >> up}/${y >> up}`)?.im; if (!a) continue; const k = 2 ** up, w = a.width / k; c.drawImage(a, (x % k) * w, (y % k) * w, w, w, px, py, T + .6, T + .6); break }
    }
    c.globalAlpha = 1
  }
  dim(v) { if (v < 1) { this.c.fillStyle = `rgba(8,16,13,${1 - v})`; this.c.fillRect(0, 0, this.w, this.h) } }
  shape(k, f) { const c = this.c, s = 512 * 2 ** this.z / U; if (!this.paths[k]) return; c.save(); c.translate(this.w / 2 - this.x * s * U, this.h / 2 - this.y * s * U); c.scale(s, s); f(c, this.paths[k], 1 / s); c.restore() }
  text(t, x, y, size, color = '#fff', alpha = 1) { const c = this.c; c.globalAlpha = alpha; c.font = `640 ${size}px Archivo, sans-serif`; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = 3.2; c.strokeStyle = 'rgba(8,16,13,.85)'; c.strokeText(t, x, y); c.fillStyle = color; c.fillText(t, x, y); c.globalAlpha = 1 }
  draw() {
    const c = this.c, z = this.z, L = this.layers, w = this.w, h = this.h; c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); c.fillStyle = '#08100d'; c.fillRect(0, 0, w, h); c.imageSmoothingQuality = 'high'
    this.raster('s2'); this.dim(.42)
    const side = (a, b, ids) => { if (b <= a) return; c.save(); c.beginPath(); c.rect(a, 0, b - a, h); c.clip(); for (const id of ids.slice(0, 2)) this.raster(id); this.dim(at(L[ids[0]]?.paint?.['raster-brightness-max'] ?? 1, z)); this.raster(ids[2]); c.restore() }
    const cut = this.swipe.off ? 0 : w * this.swipe.x; side(0, cut, ['before', 'tbefore', 'fbefore']); side(cut, w, ['now', 'tnow', 'fnow'])
    const out = at(L.outside?.paint['fill-opacity'] ?? 0, z); if (out > .01) this.shape('outside', (c, p) => { c.fillStyle = `rgba(8,16,13,${out})`; c.fill(p, 'evenodd') })
    const W = L.wave; if (W?.soft && W.alpha > .002) { const b = W.meta.box, a = this.project([b[0], b[3]]), e = this.project([b[2], b[1]]), q = Math.max(0, Math.min(18.999, W.pos)); if (W.at !== q) { W.soft.paint(Math.floor(q), q % 1); W.at = q } c.globalAlpha = W.alpha; c.drawImage(W.soft.canvas, a.x, a.y, e.x - a.x, e.y - a.y); c.globalAlpha = 1 }
    this.shape('prov', (c, p, u) => { c.strokeStyle = '#eaf5ef'; c.globalAlpha = at(L.prov?.paint['line-opacity'] ?? .3, z); c.lineWidth = at(L.prov?.paint['line-width'] ?? 1, z) * u; c.stroke(p) })
    this.shape('mask', (c, p) => { c.fillStyle = `rgba(5,10,8,${L.mask?.paint['fill-opacity'] ?? .4})`; c.fill(p, 'evenodd') })
    this.shape('rings', (c, p, u) => { c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 1.6 * u; c.setLineDash([4 * u, 3.6 * u]); c.stroke(p) })
    for (const f of this.data.rings?.features || []) { const g = f.geometry.coordinates, p = this.project(g[12]); this.text(f.properties.l, p.x, p.y, 12) }
    const C = L.cols; if (C && C.alpha > .002) this.villages(C)
    const va = Math.max(0, Math.min(1, (z - 8.8) / .8)); if (va > 0 && this.data.vill) {
      const V = this.data.vill.features.map(f => [f, this.project(f.geometry.coordinates)]).filter(([, p]) => p.x > -60 && p.x < w + 60 && p.y > -20 && p.y < h + 20), r = at(['', '', '', 9, 1.6, 12, 4.2], z); c.globalAlpha = va; c.lineWidth = 1.2; c.strokeStyle = '#08100d'
      for (const [f, p] of V) { c.beginPath(); c.arc(p.x, p.y, r, 0, 7); c.fillStyle = f.properties.f ? '#f47230' : '#eef5f0'; c.fill(); c.stroke() } c.globalAlpha = 1
      const ta = Math.max(0, Math.min(1, (z - 9.8) / .6)), used = [], size = at(['', '', '', 10, 11, 13, 14.5], z); if (ta > 0) for (const [f, p] of V.sort((a, b) => b[0].properties.p - a[0].properties.p)) { c.font = `640 ${size}px Archivo, sans-serif`; const n = c.measureText(f.properties.n).width / 2 + 6, q = [p.x - n, p.y + 2, p.x + n, p.y + size + 14]; if (used.some(u => q[0] < u[2] && q[2] > u[0] && q[1] < u[3] && q[3] > u[1])) continue; used.push(q); this.text(f.properties.n, p.x, p.y + size + 6, size, '#fff', ta) }
    }
    const pa = z < 5.4 || z > 9.6 ? 0 : Math.min(.85, (z - 5.4) / .6, (9.6 - z) / .6); if (pa > 0) for (const f of this.data.provl?.features || []) { const p = this.project(f.geometry.coordinates); if (p.x > 0 && p.x < w && p.y > 0 && p.y < h) this.text(f.properties.name, p.x, p.y, at(['', '', '', 5.5, 9.5, 8, 14], z), '#dfeae4', pa) }
  }
  villages(C) { // a column becomes a disc: the larger and redder, the more farmland is gone
    const c = this.c, s = 512 * 2 ** this.z, X0 = this.x * s - this.w / 2, Y0 = this.y * s - this.h / 2, k = 2 ** ((this.z - 6.3) * .55), t = C.progress(), big = []
    for (let i = 0; i < C.n; i++) { const x = C.xy[2 * i] * s - X0, y = C.xy[2 * i + 1] * s - Y0; if (x < -20 || x > this.w + 20 || y < -20 || y > this.h + 20) continue
      const h = C.current(i), q0 = Math.min(1, Math.max(0, t * 1.7 - C.del[i] * .7)), q = q0 * q0 * (3 - 2 * q0), v = j => C.c0[4 * i + j] + (C.c1[4 * i + j] - C.c0[4 * i + j]) * q, a = v(3) * C.alpha; if (a < .004) continue
      const col = `rgba(${Math.round(v(0) * 255)},${Math.round(v(1) * 255)},${Math.round(v(2) * 255)},${a.toFixed(3)})`
      if (h <= .03) { const r = 2.1 * k; c.fillStyle = col; c.fillRect(x - r / 2, y - r / 2, r, r) } else big.push([h, x, y, col]) }
    big.sort((a, b) => a[0] - b[0]); c.lineWidth = .7; c.strokeStyle = `rgba(8,16,13,${.75 * C.alpha})`; for (const [h, x, y, col] of big) { c.beginPath(); c.arc(x, y, (.9 + 3.6 * h) * k, 0, 7); c.fillStyle = col; c.fill(); c.stroke() }
    if (t < 1) this.triggerRepaint()
  }
}
