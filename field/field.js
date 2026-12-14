// Outfield, Field view: every village and every field of a country, before and now.
import { FlatMap } from '../lib/flat.js?v=708a51e4'
import { webgl, grab, baseStyle, Columns, Wave, Gate, Pack, packProtocol, unlock, decrypt, inflate, circle, feature, collection, DATES, LOSS, reduced, ease } from '../lib/geo.js?v=708a51e4'

const $ = id => document.getElementById(id), B = document.body
const D = 'data/'
const nf = new Intl.NumberFormat('en-GB'), pct = x => `${Math.round(Math.abs(x) * 100)}%`
const round = x => x >= 20000 ? Math.round(x / 1000) * 1000 : x >= 1000 ? Math.round(x / 100) * 100 : x >= 100 ? Math.round(x / 10) * 10 : Math.round(x)
const sig = x => x >= 1e6 ? (x / 1e6).toFixed(1) + ' million' : nf.format(round(x))
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const json = async u => (await grab(u)).json()
const params = () => Object.fromEntries(new URLSearchParams(location.hash.slice(1)))
const wait = ms => new Promise(r => setTimeout(r, ms))
const small = () => innerWidth <= 820
const D0 = ms => reduced ? 0 : ms

const CFG = await json(D + 'config.json')
let V = [], CUR = null, STORY = [], AREA = null, SHARP = {} // SHARP: the 10 m places, sealed with the country
let sel = -1, shown = [], limit = 60, look = 'fields', mode = 'loss', storyRun = 0
const swipe = { x: 0.5, off: true }
const F = { loss: 0, prov: '', order: 'people', alarm: false, weather: false, p1: false, p2: false }

// ---------------------------------------------------------------- data
async function open(code) {
  let d, key = null, meta, read = f => json(D + f)
  if (code) {
    key = await unlock(code, await json(D + CFG.country.keys))
    const get = async f => JSON.parse(new TextDecoder().decode(await inflate(await decrypt(key, await (await grab(D + f)).arrayBuffer()))))
    d = await get(CFG.country.villages); meta = await get(CFG.country.cls); AREA = CFG.country; read = get
  } else { d = await json(D + CFG.open.villages); meta = await json(D + CFG.open.cls); AREA = CFG.open }
  const c = d.cols
  V = c.lon.map((_, i) => { const o = { i }; for (const k in c) o[k] = c[k][i]; return o })
  CUR = Uint8Array.from(atob(d.curves), x => x.charCodeAt(0)); STORY = d.story || []
  SHARP = Object.fromEntries(await Promise.all(Object.entries(AREA.img).map(async ([k, f]) => [k, new Pack(D, await read(f), key)])))
  return new Pack(D, meta, key)
}
const curve = (i, k, t) => Array.from(CUR.subarray(i * 80 + k * 40 + t * 20, i * 80 + k * 40 + t * 20 + 20), x => x ? (x - 1) / 250 : null)
const code0 = params().k || ''
let clsPack
try { clsPack = await open(code0) } catch (e) { if (!code0) throw e; clsPack = await open(''); $('gate-msg').textContent = 'That code does not open the country.' }
const full = AREA === CFG.country
packProtocol('cls-before', clsPack, 'before'); packProtocol('cls-now', clsPack, 'now')
await Promise.all(Object.entries(CFG.img).map(async ([k, f]) => packProtocol('img-' + k, new Pack(D, await json(D + f)))))
for (const k in SHARP) packProtocol('img-' + k, SHARP[k])

// ---------------------------------------------------------------- map
const raster = (name, minzoom, maxzoom, bounds) => ({ type: 'raster', tileSize: 256, tiles: [name + '://{z}/{x}/{y}'], minzoom, maxzoom, bounds })
const style = baseStyle('../')
style.sources.s2.maxzoom = 8 // our own imagery takes over inside the country
Object.assign(style.sources, {
  before: raster('img-before', 6, 13, CFG.box), now: raster('img-now', 6, 13, CFG.box),
  tbefore: raster('img-tbefore', 13, 14, CFG.box), tnow: raster('img-tnow', 13, 14, CFG.box), outside: { type: 'geojson', data: '../geo/outside_bfa.geojson' },
  fbefore: raster('cls-before', 6, 13, AREA.box), fnow: raster('cls-now', 6, 13, AREA.box),
  prov: { type: 'geojson', data: '../geo/provinces_bfa.geojson' }, provl: { type: 'geojson', data: '../geo/provinces_bfa_labels.geojson' },
  mask: { type: 'geojson', data: collection([]) }, rings: { type: 'geojson', data: collection([]) }, vill: { type: 'geojson', data: collection([]) },
})
const Z = (...s) => ['interpolate', ['linear'], ['zoom'], ...s]
const sat = { 'raster-brightness-max': Z(6, 0.6, 9, 0.8, 10.5, 1), 'raster-saturation': Z(6, -0.3, 10, 0.08), 'raster-contrast': 0.06, 'raster-fade-duration': 250 }
const fld = { 'raster-opacity': Z(8.8, 0, 10.2, 1), 'raster-fade-duration': 200 }
const OPT = { container: 'map', style, center: [-1.2, 8], zoom: small() ? 1.2 : 2.1, minZoom: 1.5, maxZoom: 15.4, maxPitch: 70, attributionControl: { compact: true } }
const KEY = 'outfield-flat', memo = v => { try { return v === undefined ? sessionStorage.getItem(KEY) : v ? sessionStorage.setItem(KEY, v) : sessionStorage.removeItem(KEY) } catch { return null } }
// 3D; if the graphics card refuses, 3D without smoothing; else the same map flat, on a plain canvas
const map = (() => {
  if (webgl && !memo()) for (const o of [{ canvasContextAttributes: { antialias: true } }, { canvasContextAttributes: { antialias: false, powerPreference: 'default' }, pixelRatio: 1 }])
    try { return new maplibregl.Map({ ...OPT, ...o }) } catch (e) { console.warn('3D map:', String(e.message).slice(0, 200)); $('map').replaceChildren(); $('map').removeAttribute('class') }
  return new FlatMap({ ...OPT, center: [-1.2, 12.3], zoom: 5, minZoom: 4.6 }, swipe)
})()
if (map.flat) {
  B.classList.add('flat')
  for (const t of STORY) t.say = t.say.replace('Each column is a village. The taller it stands, the more', 'Each dot is a village. The larger and redder it is, the more').replace('Each column', 'Each dot')
  const n = document.createElement('div'); n.id = 'flatnote'; n.innerHTML = 'Flat map: this browser has 3D graphics off. <button>Try 3D</button>'; n.querySelector('button').onclick = () => { memo(''); location.reload() }; B.append(n)
}
map.addControl(map.flat ? null : new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right')
map.on('error', e => console.warn(e.error && e.error.message))
map.on('webglcontextlost', () => { memo('1'); location.reload() }) // the graphics card stopped answering: come back flat, at the same village
await new Promise(r => map.once('load', r))
const L = l => map.addLayer(l)
const HALO = { 'text-color': '#fff', 'text-halo-color': 'rgba(8,16,13,.85)', 'text-halo-width': 1.5 }, SEMI = { 'text-font': ['Archivo SemiBold'] }
L(new Gate('g0', swipe, 'left'))
L({ id: 'before', type: 'raster', source: 'before', paint: sat, layout: { visibility: 'none' } })
L({ id: 'tbefore', type: 'raster', source: 'tbefore', minzoom: 11.2, paint: { 'raster-fade-duration': 250 }, layout: { visibility: 'none' } })
L({ id: 'fbefore', type: 'raster', source: 'fbefore', paint: fld, layout: { visibility: 'none' } })
L(new Gate('g1', swipe, 'right'))
L({ id: 'now', type: 'raster', source: 'now', paint: sat })
L({ id: 'tnow', type: 'raster', source: 'tnow', minzoom: 11.2, paint: { 'raster-fade-duration': 250 } })
L({ id: 'fnow', type: 'raster', source: 'fnow', paint: fld })
L(new Gate('g2', swipe, null))
L({ id: 'outside', type: 'fill', source: 'outside', paint: { 'fill-color': '#08100d', 'fill-opacity': Z(3, 0, 5, 0.66, 8.5, 0.66, 10.5, 0), 'fill-antialias': false } })
const wave = new Wave('wave', CFG.wave, '../'); L(wave)
L({ id: 'prov', type: 'line', source: 'prov', paint: { 'line-color': '#eaf5ef', 'line-opacity': Z(5, 0.28, 8, 0.4, 11, 0.16), 'line-width': Z(5, 0.5, 9, 1.1) } })
L({ id: 'mask', type: 'fill', source: 'mask', paint: { 'fill-color': '#050a08', 'fill-opacity': 0.46, 'fill-opacity-transition': { duration: 500 } } })
L({ id: 'rings', type: 'line', source: 'rings', paint: { 'line-color': '#fff', 'line-width': 1.6, 'line-dasharray': [2.5, 2.2], 'line-opacity': 0.9 } })
L({ id: 'ringl', type: 'symbol', source: 'rings', layout: { ...SEMI, 'text-field': ['get', 'l'], 'symbol-placement': 'line', 'text-size': 12, 'symbol-spacing': 900, 'text-max-angle': 60 }, paint: HALO })
L({ id: 'vdot', type: 'circle', source: 'vill', minzoom: 8.8, paint: { 'circle-radius': Z(9, 1.6, 12, 4.2), 'circle-color': ['case', ['==', ['get', 'f'], 1], LOSS, '#eef5f0'],
  'circle-stroke-color': '#08100d', 'circle-stroke-width': 1.2, 'circle-opacity': Z(8.8, 0, 9.6, 1), 'circle-stroke-opacity': Z(8.8, 0, 9.6, 1) } })
L({ id: 'vname', type: 'symbol', source: 'vill', minzoom: 9.8, layout: { ...SEMI, 'text-field': ['get', 'n'], 'text-size': Z(10, 11, 13, 14.5), 'text-offset': [0, 0.75], 'text-anchor': 'top',
  'symbol-sort-key': ['-', 0, ['get', 'p']], 'text-padding': 6 }, paint: { ...HALO, 'text-opacity': Z(9.8, 0, 10.4, 1) } })
L({ id: 'provl', type: 'symbol', source: 'provl', minzoom: 5.4, maxzoom: 9.6, layout: { ...SEMI, 'text-field': ['get', 'name'], 'text-size': Z(5.5, 9.5, 8, 14), 'text-letter-spacing': 0.04, 'text-padding': 3 },
  paint: { ...HALO, 'text-color': '#dfeae4', 'text-opacity': Z(5.4, 0, 6, 0.85, 9, 0.85, 9.6, 0) } })
const cols = new Columns('cols', V); L(cols)
map.getSource('vill').setData(collection(V.map(v => feature('Point', [v.lon, v.lat], { n: v.name, f: v.flag, p: v.people, i: v.i }))))

// ---------------------------------------------------------------- colours and filters
const mixc = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t)
const ramp = t => t < .5 ? mixc([1, .74, .5], [.98, .47, .2], t * 2) : mixc([.98, .47, .2], [1, .25, .08], t * 2 - 1)
const pass = v => !full ? true : v.flag && v.loss >= (F.loss || -9) - 1e-9 && (!F.prov || v.district === F.prov) && (!F.alarm || v.alarm) && (!F.weather || v.loss - v.Ef >= .25) &&
  (!(F.p1 || F.p2) || (F.p1 && v.pattern === 1) || (F.p2 && v.pattern === 2))
const lon0 = Math.min(...V.map(v => v.lon)), lon1 = Math.max(...V.map(v => v.lon))
const delay = V.map(v => (v.lon - lon0) / Math.max(.01, lon1 - lon0))
function draw(ms = 1300, rise = false) {
  const h = new Float32Array(V.length), c = new Array(V.length), on = new Uint8Array(V.length)
  for (const v of shown) on[v.i] = 1
  for (const v of V) {
    if (on[v.i]) { const t = Math.max(.04, Math.min(1, v.loss)); h[v.i] = t; c[v.i] = [...ramp(t), 1] }
    else { h[v.i] = .012; c[v.i] = F.prov && v.district !== F.prov ? [.4, .55, .5, .12] : v.flag ? [.75, .5, .38, .3] : [.5, .72, .64, .42] }
  }
  cols.set(h, c, rise ? delay : null, ms)
}
function num(id, to, f = sig) {
  const e = $(id), a = e._v || 0; e._v = to
  if (reduced || document.hidden) { e.textContent = f(to); return }
  const t0 = performance.now(), k = e._k = (e._k || 0) + 1
  const go = t => { if (e._k !== k) return; const q = ease(Math.min(1, (t - t0) / 700)); e.textContent = f(a + (to - a) * q); if (q < 1) requestAnimationFrame(go) }
  requestAnimationFrame(go)
}
function apply(rise) {
  shown = V.filter(pass)
  const by = { people: v => -v.people, loss: v => -v.loss, ha: v => -v.ha_lost }[F.order]
  shown.sort((a, b) => by(a) - by(b)); scr = null
  const s = k => shown.reduce((x, v) => x + v[k], 0)
  if (!full) { // the open area is calm: what held, not what was lost
    num('t-n', shown.filter(v => !v.flag).length, x => nf.format(Math.round(x))); num('t-p', s('people')); num('t-h', s('ha_ref') - s('ha_lost')); num('t-f', (s('ha_ref') - s('ha_lost')) * 1080 / 190)
    num('t-w', Math.min(...shown.map(v => v.ev_km)), x => `${Math.round(x)} km`); limit = 60; list(); draw(rise ? 2600 : 900, rise); return
  }
  num('t-n', shown.length, x => nf.format(Math.round(x))); num('t-p', s('people')); num('t-h', s('ha_lost')); num('t-f', s('fed_lost'))
  num('t-w', shown.length ? Math.max(0, s('Ef') / Math.max(1e-6, s('loss'))) : 0, pct)
  $('t-l').textContent = `villages lost ${F.loss > .25 ? Math.round(F.loss * 100) + '%' : 'a quarter'} or more of their farmland`
  $('thr').textContent = F.loss ? `${Math.round(F.loss * 100)}% or more` : 'all flagged villages'
  limit = 60; list(); hist(); draw(rise ? 2600 : 900, rise)
}
function list() {
  $('list').innerHTML = shown.slice(0, limit).map(v => `<li data-i="${v.i}"${v.i === sel ? ' class="on"' : ''}><span class="nm">${esc(v.name)}<small>${esc(v.district)}</small></span>` +
    `<span class="pp num">${sig(v.people)}</span><span class="ls num${v.flag ? '' : ' ok'}">${Math.round(v.loss * 100) > 0 ? '−' : Math.round(v.loss * 100) < 0 ? '+' : ''}${pct(v.loss)}</span></li>`).join('')
  $('more').hidden = shown.length <= limit
}
function hist() {
  const n = new Array(20).fill(0), m = new Array(20).fill(0), q = v => Math.min(19, Math.max(0, Math.floor(v.loss * 20)))
  for (const v of V) if (v.flag) n[q(v)]++
  for (const v of shown) m[q(v)]++
  const k = Math.max(...n, 1), r = (x, i, f, o) => `<rect x="${i * 15 + 1}" width="13" y="${44 - 42 * x / k}" height="${42 * x / k}" fill="${f}" opacity="${o}"/>`
  $('hist').querySelector('svg').innerHTML = n.map((x, i) => r(x, i, '#dfeee6', .14) + r(m[i], i, LOSS, .5 + i / 40)).join('')
}
$('loss').value = 0
$('loss').addEventListener('input', e => { F.loss = +e.target.value / 100; apply() })
$('chips').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; F[b.dataset.f] = !F[b.dataset.f]; b.classList.toggle('on', F[b.dataset.f]); b.setAttribute('aria-pressed', F[b.dataset.f]); apply() })
$('order').addEventListener('change', e => { F.order = e.target.value; apply() })
{
  const n = {}; V.forEach(v => { n[v.district] = (n[v.district] || 0) + v.flag })
  $('prov').innerHTML = `<option value="">All provinces</option>` + Object.keys(n).sort().map(k => `<option value="${esc(k)}">${esc(k)} (${n[k]})</option>`).join('')
}
$('prov').addEventListener('change', e => { F.prov = e.target.value; apply(); if (F.prov) { deselect(false); fit(V.filter(v => v.district === F.prov), 9.2) } else home() })
$('list').addEventListener('click', e => { const li = e.target.closest('li'); if (li) { stopStory(); select(+li.dataset.i) } })
$('list').addEventListener('mouseover', e => { const li = e.target.closest('li'); if (li && !zoomed()) tipAt(V[+li.dataset.i]) })
$('list').addEventListener('mouseleave', () => tip(null))
$('more').addEventListener('click', () => { limit += 100; list() })
$('csv').addEventListener('click', () => {
  const H = [['name', 'village'], ['district', 'province'], ['lon', 'lon'], ['lat', 'lat'], ['people', 'people'], ['loss', 'farmland_lost_0_5km'], ['L_0_2', 'farmland_lost_0_2km'], ['L_2_5', 'farmland_lost_2_5km'],
    ['Ef', 'loss_weather_explains'], ['ha5_lost', 'cereal_hectares_lost_5km'], ['fed5', 'people_fed_per_year_lost_5km'], ['confidence', 'confidence'], ['alarm', 'seen_by_10_september'], ['ev_km', 'nearest_deadly_event_km'], ['ev_date', 'event_month']]
  const q = x => x === null ? '' : /[",\n]/.test(x) ? `"${String(x).replace(/"/g, '""')}"` : x
  const b = new Blob(['﻿' + [H.map(h => h[1]).join(','), ...shown.map(v => H.map(h => q(v[h[0]])).join(','))].join('\n')], { type: 'text/csv' })
  const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `outfield_${CFG.year}_villages.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000)
})

// ---------------------------------------------------------------- camera
const NOPAD = { left: 0, right: 0, top: 0, bottom: 0 }
const pad = (right = 60) => small() ? { left: 20, right: 20, top: 150, bottom: 90 } : { left: 390, right, top: 40, bottom: 90 }
const boundsOf = P => [[Math.min(...P.map(v => v.lon)), Math.min(...P.map(v => v.lat))], [Math.max(...P.map(v => v.lon)), Math.max(...P.map(v => v.lat))]]
function fit(P, maxZoom = 12, ms = 2600) {
  const c = map.cameraForBounds(boundsOf(P), { padding: pad(), maxZoom, bearing: 0 })
  map.flyTo({ ...c, padding: NOPAD, pitch: 46, duration: D0(ms), essential: true })
}
function home(ms = 3200) {
  deselect(false)
  const b = AREA.box, c = map.cameraForBounds([[b[0], b[1]], [b[2], b[3]]], { padding: pad(20) })
  map.flyTo({ center: c.center, zoom: c.zoom + (small() ? -.12 : full ? .1 : .05), pitch: full ? 50 : 38, bearing: full ? -9 : 0, offset: full && !small() ? [-30, 30] : [0, 0], padding: NOPAD, duration: D0(ms), essential: true, curve: 1.3 })
}
const zoomed = () => map.getZoom() >= 10

// ---------------------------------------------------------------- columns far away, fields close up
let close = null, k1 = 1
function scale() {
  const z = map.getZoom()
  k1 = Math.max(0, Math.min(1, (10.1 - z) / 1.5))
  if (mode !== 'season') cols.alpha = k1
  cols.scale = Math.min(1, 2 ** (8.2 - z)) * (z < 5 ? 1 + (5 - z) * .55 : 1)
  const c = z >= 10; if (c === close) return
  close = c; swipe.off = !c
  for (const l of ['before', 'tbefore', 'fbefore']) map.setLayoutProperty(l, 'visibility', c && (l !== 'fbefore' || look === 'fields') ? 'visible' : 'none')
  $('swipe').hidden = !c; $('look').hidden = !c; $('key').hidden = !c || look !== 'fields'; $('modes').hidden = c; tip(null)
  if (c && mode === 'season') setMode('loss')
  $('time').hidden = c || mode !== 'season'
}
function tones() { // the satellite steps back under the field colours, and comes forward alone
  const f = look === 'fields'
  for (const l of ['before', 'now', 'tbefore', 'tnow']) { map.setPaintProperty(l, 'raster-saturation', f ? Z(6, -0.3, 10, -0.45) : Z(6, -0.3, 10, 0.12)); map.setPaintProperty(l, 'raster-brightness-max', f ? Z(6, 0.6, 9, 0.72, 10.5, 0.74) : Z(6, 0.6, 9, 0.85, 10.5, 1)); map.setPaintProperty(l, 'raster-contrast', f ? 0 : 0.14) }
  map.setPaintProperty('mask', 'fill-opacity', f ? 0.46 : 0.16)
}
function setLook(v) {
  look = v; document.querySelectorAll('#look button').forEach(b => b.classList.toggle('on', b.dataset.v === v))
  map.setLayoutProperty('fnow', 'visibility', v === 'fields' ? 'visible' : 'none'); map.setLayoutProperty('fbefore', 'visibility', v === 'fields' && close ? 'visible' : 'none')
  $('key').hidden = !close || v !== 'fields'; tones()
}
$('look').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setLook(b.dataset.v) })
function setX(x) { swipe.x = Math.max(.02, Math.min(.98, x)); $('swipe').style.left = `${swipe.x * 100}%`; map.triggerRepaint() }
{
  const h = $('swipe').querySelector('button'); let on = false
  h.addEventListener('pointerdown', e => { on = true; h.setPointerCapture(e.pointerId); stopStory(); e.preventDefault() })
  h.addEventListener('pointermove', e => { if (on) setX(e.clientX / innerWidth) })
  h.addEventListener('pointerup', () => { on = false })
  h.addEventListener('keydown', e => { const d = { ArrowLeft: -.03, ArrowRight: .03 }[e.key]; if (d) { setX(swipe.x + d); e.preventDefault() } })
}
const glide = (to, ms) => new Promise(done => {
  const a = swipe.x, t0 = performance.now(), id = storyRun
  const go = t => { if (id !== storyRun) return done(); const q = Math.min(1, (t - t0) / (reduced ? 1 : ms)); setX(a + (to - a) * ease(q)); q < 1 ? requestAnimationFrame(go) : done() }
  requestAnimationFrame(go)
})

// ---------------------------------------------------------------- the season
let tRun = 0
function setT(p) {
  wave.pos = p; $('t-r').value = p; $('t-date').textContent = DATES[Math.min(19, Math.round(p))]
  $('t-note').textContent = [...CFG.notes].reverse().find(n => p >= n[0])?.[1] || ''; map.triggerRepaint()
}
function runT(from = null, ms = 13000) {
  const id = ++tRun, a = from ?? (wave.pos >= 18.9 ? 0 : wave.pos), t0 = performance.now()
  return new Promise(done => { const go = t => { if (id !== tRun) return done(); const p = a + (t - t0) / ms * 19; setT(Math.min(19, p)); p < 19 ? requestAnimationFrame(go) : done() }; requestAnimationFrame(go) })
}
function fade(o, k, to, ms) {
  const a = o[k], t0 = performance.now(), id = o._f = (o._f || 0) + 1
  const go = t => { if (o._f !== id) return; const q = Math.min(1, (t - t0) / (reduced ? 1 : ms)); o[k] = a + (to - a) * q; map.triggerRepaint(); if (q < 1) requestAnimationFrame(go) }
  requestAnimationFrame(go)
}
async function setMode(m, run = true) {
  mode = m; document.querySelectorAll('#modes button').forEach(b => b.classList.toggle('on', b.dataset.m === m)); $('time').hidden = m !== 'season'; tRun++
  if (m === 'season') { tip(null); fade(cols, 'alpha', 0, 500); setT(0); await wave.load(); if (mode !== m) return; fade(wave, 'alpha', 1, 700); if (run) runT(0) }
  else { fade(wave, 'alpha', 0, 500); fade(cols, 'alpha', k1, 700) }
}
$('modes').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { stopStory(); setMode(b.dataset.m) } })
$('t-r').addEventListener('input', e => { tRun++; setT(+e.target.value) })
$('t-play').addEventListener('click', () => runT())

// ---------------------------------------------------------------- hover and click
let scr = null
map.on('move', () => { scr = null })
function pick(x, y) {
  if (zoomed() || mode === 'season' || cols.alpha < .2) return null
  scr ??= shown.map(v => map.project([v.lon, v.lat]))
  const c = map.getCenter(), ppm = 512 * 2 ** map.getZoom() / 40075017 / Math.cos(c.lat * Math.PI / 180) * Math.sin(map.getPitch() * Math.PI / 180) * cols.height * (cols.scale ?? 1)
  let best = null, bd = 9
  shown.forEach((v, j) => {
    const p = scr[j], dx = Math.abs(p.x - x); if (dx > bd) return
    const top = p.y - v.loss * ppm, dy = y > p.y ? y - p.y : y < top ? top - y : 0, d = Math.hypot(dx, dy)
    if (d < bd) { bd = d; best = v }
  })
  return best
}
function tip(v, x, y) {
  const t = $('tip'), cv = map.getCanvas()
  if (!v) { t.style.opacity = 0; cv.style.cursor = ''; return }
  t.innerHTML = `<b>${esc(v.name)}</b>, ${esc(v.district)}<br>${v.loss >= .01 ? `<span>${pct(v.loss)} of its farmland lost</span>` : 'farming held'}<small>${sig(v.people)} people</small>`
  t.style.left = Math.min(x, innerWidth - 280) + 'px'; t.style.top = y + 'px'; t.style.opacity = 1; cv.style.cursor = 'pointer'
}
function tipAt(v) { const p = map.project([v.lon, v.lat]); tip(v, p.x, p.y) }
const atPoint = (x, y, r) => map.queryRenderedFeatures([[x - r, y - r], [x + r, y + r]], { layers: ['vdot', 'vname'] })[0]
let raf = 0
map.getCanvas().addEventListener('pointermove', e => {
  if (raf || e.buttons || B.classList.contains('story')) return
  raf = requestAnimationFrame(() => {
    raf = 0
    if (zoomed()) { const f = atPoint(e.offsetX, e.offsetY, 5); tip(f && f.properties.i !== sel ? V[f.properties.i] : null, e.offsetX, e.offsetY) } else tip(pick(e.offsetX, e.offsetY), e.offsetX, e.offsetY)
  })
})
map.getCanvas().addEventListener('pointerleave', () => tip(null))
map.on('click', e => {
  stopStory()
  if (zoomed()) { const f = atPoint(e.point.x, e.point.y, 8); if (f) select(f.properties.i) } else { const v = pick(e.point.x, e.point.y); if (v) select(v.i) }
})

// ---------------------------------------------------------------- one village
const some = c => c.filter(x => x !== null)
function rise(c) { // position of the half-way point of the greening
  const m = Math.min(...some(c.slice(0, 8))), M = Math.max(...some(c)), th = m + .5 * (M - m)
  for (let j = 1; j < 20; j++) if (c[j] !== null && c[j - 1] !== null && c[j] >= th && c[j - 1] < th) return j - 1 + (th - c[j - 1]) / (c[j] - c[j - 1])
  return null
}
function chart(i) {
  let a = curve(i, 1, 1); const same = some(a).length > 13, b = curve(i, 0, 1); if (!same) a = curve(i, 0, 0)
  if (some(a).length < 13 || some(b).length < 13) return ''
  const W = 332, H = 138, all = some([...a, ...b]), hi = Math.max(.5, Math.ceil(Math.max(...all) * 10) / 10), lo = .08
  const x = j => 4 + j * (W - 8) / 19, y = v => H - 20 - (v - lo) / (hi - lo) * (H - 34)
  const path = c => { let d = ''; c.forEach((v, j) => { if (v !== null) d += `${d ? 'L' : 'M'}${x(j).toFixed(1)} ${y(v).toFixed(1)}` }); return d }
  const ja = rise(a), jb = rise(b), days = ja !== null && jb !== null ? Math.round((ja - jb) * 10) : 0
  const cap = days >= 4 ? `The land no longer farmed turned green about ${days} days earlier. Wild growth answers the first rains; a sown field stays bare until the millet stands.`
    : `Outfield reads the whole shape of the season, from the first rains to the bare soil a harvest leaves.`
  const months = [[1, 'Jun'], [4, 'Jul'], [7, 'Aug'], [10, 'Sep'], [13, 'Oct'], [16, 'Nov'], [19, 'Dec']]
  return `<h3>${same ? `The ${CFG.year} season within 5 km` : 'The land that stopped being farmed, before and now'}</h3><svg class="curve" viewBox="0 0 ${W} ${H}" role="img" aria-label="Greenness through the season, before and now">` +
    months.map(([j, m]) => `<line x1="${x(j)}" x2="${x(j)}" y1="10" y2="${H - 20}" stroke="#dfeee6" opacity=".08"/><text x="${x(j)}" y="${H - 5}" text-anchor="${j === 19 ? 'end' : 'middle'}">${m}</text>`).join('') +
    `<path d="${path(a)}" fill="none" stroke="var(--kept)" stroke-width="2.6" stroke-linejoin="round"/><path d="${path(b)}" fill="none" stroke="var(--loss)" stroke-width="2.6" stroke-linejoin="round"/></svg>
    <p class="cap"><span style="color:var(--kept2)">${same ? 'Still farmed' : '2017-2018, farmed'},</span> <span style="color:var(--loss2)">${same ? '' : CFG.year + ', '}no longer farmed.</span> ${cap}</p>`
}
const MN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const MONTH = m => { const [y, k] = m.split('-'); return `${MN[k - 1]} ${y}` }
const rainw = v => { const r = Math.exp(v.dr) - 1; return Math.abs(r) < .05 ? 'as in 2017-2018' : `${pct(r)} ${r > 0 ? 'more' : 'less'} than in 2017-2018` }
function say(v) {
  if (!v.flag) return v.loss < -.1 ? `Farming grew here: the land worked within 5 km is ${pct(v.loss)} above 2017-2018.` : 'Farming held here: the land worked within 5 km is close to its 2017-2018 level.'
  const w = v.Ef < .03 ? `The season's weather explains none of the loss.` : `The season's weather explains ${Math.round(v.Ef * 100)} of those ${Math.round(v.loss * 100)} points.`
  const p = v.pattern === 1 ? 'The fields close to the village are still worked. Those from 2 to 5 km are not.' : v.pattern === 2 ? 'Farming stopped close to the village and further out.'
    : v.L_0_2 > v.L_2_5 + .1 ? 'The loss is heaviest close to the village.' : v.L_2_5 > v.L_0_2 + .1 ? 'The loss is heaviest from 2 to 5 km out.' : 'The loss is spread over the whole area.'
  return `${p} ${w}`
}
const sgn = x => x >= .005 ? '−' : x <= -.005 ? '+' : ''
const bar = (l, x) => `<span>${l}</span><div class="b"><i style="width:${Math.max(2, Math.min(100, Math.round((1 - x) * 100)))}%;background:${x >= .25 ? 'var(--loss)' : 'var(--kept)'}"></i></div><b class="num">${sgn(x)}${pct(x)}</b>`
function card(v) {
  const r = [['People, 2025 estimate', sig(v.people)]]
  if (!v.flag) r.push(['Cereal land farmed within 5 km', `${sig(v.ha5 * (1 - v.loss))} ha`])
  else r.push(['Cereal land lost within 5 km', `${sig(v.ha5_lost)} of ${sig(v.ha5)} ha`], ['Harvest lost in a year', `food for ${sig(v.fed5)} people`])
  if (v.flag) { r.push(['First seen', v.alarm ? 'by the 10 September alarm' : 'in the full account']); if (v.confidence) r.push(['Confidence of the flag', v.confidence >= .55 ? 'high' : 'medium']) }
  r.push(['June to September rain', rainw(v)])
  if (v.ev_km < 60) r.push(['Nearest deadly attack', `${v.ev_km < 1 ? 'at the village' : v.ev_km.toFixed(0) + ' km'}, ${MONTH(v.ev_date)}`])
  if (v.deaths10) r.push([`Deaths within 10 km since January ${CFG.year - 2}`, nf.format(v.deaths10)])
  $('card').innerHTML = `<button class="x" aria-label="Close">×</button><h2>${esc(v.name)}</h2><div class="sub">${esc(v.district)} province, ${CFG.year} season</div>
   <div class="hero${v.flag ? '' : ' up'}"><b class="num wide">${sgn(v.loss)}${pct(v.loss)}</b><span>land farmed within<br>5 km, against 2017-2018</span></div>
   <div class="bars">${bar('0 to 2 km', v.L_0_2)}${bar('2 to 5 km', v.L_2_5)}</div><p class="say">${say(v)}</p>${v.flag ? chart(v.i) : ''}
   <dl>${r.map(([a, b]) => `<div><dt>${a}</dt><dd class="num">${b}</dd></div>`).join('')}</dl>
   <div class="act"><button data-a="copy">Copy a brief</button><button data-a="next">Next village</button></div>`
  $('card').scrollTop = 0
}
function brief(v) {
  const s = x => `${x > 0 ? '-' : '+'}${pct(x)}`
  return `${v.name}, ${v.district} province, Burkina Faso. ${CFG.year} season, Outfield.
Land farmed within 5 km: ${s(v.loss)} against 2017-2018 (0-2 km ${s(v.L_0_2)}, 2-5 km ${s(v.L_2_5)}). ${say(v)}
About ${sig(v.ha5_lost)} ha of cereal land no longer farmed within 5 km, what ${sig(v.fed5)} people eat in a year. ${sig(v.people)} people live there.
June-September rain: ${rainw(v)}.${v.ev_km < 60 ? ` Nearest deadly attack: ${v.ev_km < 1 ? 'at the village' : v.ev_km.toFixed(0) + ' km away'}, ${MONTH(v.ev_date)} (UCDP).` : ''}
${v.lat.toFixed(4)}, ${v.lon.toFixed(4)}`
}
$('card').addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return
  stopStory()
  if (b.classList.contains('x')) return home()
  if (b.dataset.a === 'copy') { await navigator.clipboard.writeText(brief(V[sel])); b.textContent = 'Copied'; setTimeout(() => { b.textContent = 'Copy a brief' }, 1500) }
  else if (shown.length) select(shown[(shown.findIndex(v => v.i === sel) + 1) % shown.length].i)
})
function select(i, o = {}) {
  const v = V[i]; sel = i; B.classList.add('sel'); card(v); list(); tip(null); if (mode === 'season') setMode('loss')
  const R = circle(v.lon, v.lat, 5)
  map.getSource('mask').setData(feature('Polygon', [[[-20, 0], [30, 0], [30, 28], [-20, 28], [-20, 0]], R.slice().reverse()]))
  map.getSource('rings').setData(collection([feature('LineString', circle(v.lon, v.lat, 2), { l: '2 km' }), feature('LineString', R, { l: '5 km' })]))
  history.replaceState(null, '', '#' + new URLSearchParams({ ...params(), v: i }))
  const w = small() ? innerWidth - 24 : innerWidth - 400 - 400, h = small() ? innerHeight * .4 : innerHeight - 196
  const z = Math.min(13, Math.log2(Math.min(w, h) * 40075017 * Math.cos(v.lat * Math.PI / 180) / (512 * 10400)))
  if (o.x === undefined) setX(.5)
  return new Promise(r => {
    map.flyTo({ center: [v.lon, v.lat], zoom: o.zoom ?? z, pitch: 0, bearing: 0, padding: small() ? { ...NOPAD, bottom: innerHeight * .42 } : NOPAD, duration: D0(o.ms ?? 3600), essential: true, curve: 1.45 })
    map.once('moveend', r)
  })
}
function deselect(l = true) {
  sel = -1; B.classList.remove('sel'); map.getSource('mask').setData(collection([])); map.getSource('rings').setData(collection([]))
  const p = params(); delete p.v; history.replaceState(null, '', '#' + new URLSearchParams(p)); if (l) list()
}

// ---------------------------------------------------------------- search, code, keys
const plain = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
$('q').addEventListener('input', () => {
  const q = plain($('q').value.trim())
  $('hits').innerHTML = q.length < 2 ? '' : V.filter(v => plain(v.name).includes(q)).sort((a, b) => (plain(b.name).startsWith(q) - plain(a.name).startsWith(q)) || b.people - a.people).slice(0, 8)
    .map(v => `<li data-i="${v.i}">${esc(v.name)}<small>${esc(v.district)}</small></li>`).join('')
})
$('hits').addEventListener('click', e => { const li = e.target.closest('li'); if (li) { stopStory(); $('hits').innerHTML = ''; $('q').value = ''; select(+li.dataset.i) } })
$('q').addEventListener('keydown', e => { if (e.key === 'Enter') $('hits').firstElementChild?.click(); if (e.key === 'Escape') $('hits').innerHTML = '' })
$('gate').addEventListener('submit', async e => {
  e.preventDefault(); const c = $('code').value.trim(); if (!c) return
  try { await unlock(c, await json(D + CFG.country.keys)); location.hash = new URLSearchParams({ k: c }) } catch { $('gate-msg').textContent = 'That code does not open the country.' }
})
addEventListener('hashchange', () => { if ((params().k || '') !== code0) location.reload() })
addEventListener('keydown', e => { if (e.target.matches('input,select')) return; if (e.key === 'Escape') { stopStory(); if (sel >= 0 || zoomed()) home() } })

// ---------------------------------------------------------------- the story: a tour that plays by itself
async function caption(id, text, ms) {
  if (id !== storyRun) return
  const box = $('story'), p = box.querySelector('p'), i = box.querySelector('i')
  box.style.opacity = 0; await wait(260); if (id !== storyRun) return
  p.textContent = text; box.style.opacity = ''; i.style.transition = 'none'; i.style.width = 0; i.offsetWidth; i.style.transition = `width ${ms}ms linear`; i.style.width = '90px'
  await wait(ms)
}
async function play() {
  if (B.classList.contains('story')) return stopStory()
  const id = ++storyRun; B.classList.add('story'); $('play').querySelector('span').textContent = 'Stop'; tip(null)
  for (const s of STORY) {
    if (id !== storyRun) return
    if (s.at === 'season') {
      home(1800); await wait(D0(900)); setMode('season', false); await wave.load(); await wait(D0(500)); await Promise.all([caption(id, s.say, s.ms), runT(0, s.ms)])
    } else if (s.at === 'country') {
      if (mode !== 'loss') setMode('loss')
      home(s.fly ?? 3000)
      if (s.rise) { cols.set(new Float32Array(V.length), V.map(() => [.5, .72, .64, 0]), null, 1); await wait(D0(1400)); draw(3200, true) }
      await caption(id, s.say, s.ms)
    } else {
      if (mode !== 'loss') setMode('loss')
      if (sel !== s.v) { $('story').style.opacity = 0; setX(s.x0 ?? .96); await select(s.v, { x: 1, zoom: s.zoom }) }
      if (id !== storyRun) return
      setLook(s.look ?? 'fields')
      await Promise.all([caption(id, s.say, s.ms), s.x1 !== undefined ? wait(500).then(() => glide(s.x1, s.ms * .62)) : 0])
    }
  }
  if (id === storyRun) { stopStory(); setLook('fields') }
}
function stopStory() {
  if (!B.classList.contains('story')) return
  storyRun++; B.classList.remove('story'); $('story').style.opacity = ''; $('play').querySelector('span').textContent = 'Play the story'; if (mode === 'season') setMode('loss')
}
$('play').addEventListener('click', play)
map.getCanvas().addEventListener('pointerdown', stopStory); map.getCanvas().addEventListener('wheel', stopStory, { passive: true })
$('play').hidden = !STORY.length

// ---------------------------------------------------------------- start
$('where').textContent = AREA.title; $('season').textContent = `${CFG.year} season`
for (const k of ['totals', 'filters', 'rank']) $(k).hidden = false
if (!full) {
  $('filters').hidden = true; $('t-l').textContent = `of ${V.length} villages kept their farmland`; $('totals').classList.add('calm')
  for (const [i, t] of [['t-p', 'people live in this area'], ['t-h', 'ha of cereal land farmed'], ['t-f', 'people it feeds for a year'], ['t-w', 'to the nearest deadly attack']]) $(i).nextElementSibling.textContent = t
}
if (full) $('gate').remove(); else $('gate').hidden = false
map.on('zoom', scale); scale(); tones()
cols.set(new Float32Array(V.length), V.map(() => [.5, .72, .64, 0]), null, 1)
B.classList.remove('loading'); setX(.5)
Object.assign(window, { map, cols, wave, of: { swipe, V, select, play, setMode, setT, setX, setLook, home, stop: stopStory } })
const v0 = params().v
if (v0 !== undefined && V[v0]) { apply(); select(+v0, { ms: 5200 }) } else { home(5200); await wait(D0(2700)); apply(true) }
window.READY = true
