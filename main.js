// Outfield, main page: the hero pair, the towns, the season, the charts and the explorer.
import { baseStyle, DATES, reduced, ease, webgl, circle, feature, collection } from './lib/geo.js?v=2fa9d316'

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)]
const D = JSON.parse($('#data').textContent)
const pct = x => `${Math.round(Math.abs(x) * 100)}%`, sgn = x => (Math.round(x * 100) > 0 ? '+' : Math.round(x * 100) < 0 ? '−' : '') + pct(x)
const NS = 'http://www.w3.org/2000/svg'
const tween = (ms, f, done) => { const t0 = performance.now(); const go = t => { const q = Math.min(1, (t - t0) / (reduced ? 1 : ms)); f(ease(q)); if (q < 1) requestAnimationFrame(go); else if (done) done() }; requestAnimationFrame(go) }
const seen = (el, f, m = '0px 0px -18% 0px') => { const o = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { o.disconnect(); f() } }, { rootMargin: m }); o.observe(el) }
$$('.reveal').forEach(e => seen(e, () => e.classList.add('in'), '0px 0px -8% 0px'))
addEventListener('scroll', () => $('#nav').classList.toggle('solid', scrollY > innerHeight * .7), { passive: true })

// ---------------------------------------------------------------- hero: one town, two seasons
{
  const ba = $('#hero .ba'), btn = $('button', ba); let x = 100, on = false, run = 0
  const set = v => { x = Math.max(0, Math.min(100, v)); ba.style.setProperty('--x', x + '%'); $('.yr.a', ba).style.opacity = x > 9 ? 1 : 0; $('.yr.z', ba).style.opacity = x < 88 ? 1 : 0 }
  const go = (to, ms) => new Promise(r => { const a = x, id = ++run, t0 = performance.now(); const f = t => { if (id !== run) return; const q = Math.min(1, (t - t0) / (reduced ? 1 : ms)); set(a + (to - a) * ease(q)); q < 1 ? requestAnimationFrame(f) : r() }; requestAnimationFrame(f) })
  btn.addEventListener('pointerdown', e => { on = true; run++; btn.setPointerCapture(e.pointerId); e.preventDefault() })
  btn.addEventListener('pointermove', e => { if (on) { const b = ba.getBoundingClientRect(); set((e.clientX - b.left) / b.width * 100) } })
  btn.addEventListener('pointerup', () => { on = false })
  btn.addEventListener('keydown', e => { const d = { ArrowLeft: -4, ArrowRight: 4 }[e.key]; if (d) { run++; set(x + d); e.preventDefault() } })
  set(100)
  Promise.all($$('img', ba).map(i => i.decode().catch(() => 0))).then(async () => { await new Promise(r => setTimeout(r, reduced ? 0 : 1300)); await go(innerWidth < 980 ? 12 : 24, 3600) })
  window.hero = { set, go }
}

// ---------------------------------------------------------------- draggable pairs
$$('.cmp').forEach(c => {
  const btn = $('button', c); let x = 0, on = false, run = 0
  const set = v => { x = Math.max(0, Math.min(100, v)); c.style.setProperty('--x', x + '%'); $('.yr.a', c).style.opacity = x > 16 ? 1 : 0; $('.yr.z', c).style.opacity = x < 88 ? 1 : 0 }
  btn.addEventListener('pointerdown', e => { on = true; run++; btn.setPointerCapture(e.pointerId); e.preventDefault() })
  btn.addEventListener('pointermove', e => { if (on) { const b = c.getBoundingClientRect(); set((e.clientX - b.left) / b.width * 100) } })
  btn.addEventListener('pointerup', () => { on = false })
  btn.addEventListener('keydown', e => { const d = { ArrowLeft: -4, ArrowRight: 4 }[e.key]; if (d) { run++; set(x + d); e.preventDefault() } })
  set(reduced ? +c.dataset.x : 0); seen(c, () => { const id = ++run; tween(2600, q => { if (id === run) set(q * +c.dataset.x) }) }, '0px 0px -30% 0px')
})

// ---------------------------------------------------------------- eight towns
{
  const box = $('.discs')
  const W = 260, H = 74, X = i => 2 + i * (W - 4) / 14, Y = v => H - 16 - v * (H - 22)
  const path = a => a.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join('')
  box.innerHTML = D.towns.map(t => `<div class="disc"><figure><img loading="lazy" src="img/${t.key}_2025.webp" alt="${t.name} after the 2025 harvest"><img loading="lazy" class="old" src="img/${t.key}_2018.webp" alt="${t.name} after the 2018 harvest"><span class="rk">5 km</span></figure>
    <div class="nm"><span>${t.name}</span><b>−${pct(t.loss)}</b></div>
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Share of land farmed by distance from ${t.name}, 2017-2018 and 2025"><path d="${path(t.before)}L${X(14)} ${Y(0)}L${X(0)} ${Y(0)}Z" fill="var(--kept)" opacity=".2"/><path d="${path(t.now)}L${X(14)} ${Y(0)}L${X(0)} ${Y(0)}Z" fill="var(--loss)" opacity=".3"/>
    <path d="${path(t.before)}" fill="none" stroke="var(--kept)" stroke-width="2"/><path d="${path(t.now)}" fill="none" stroke="var(--loss)" stroke-width="2.4"/><text x="0" y="${H - 2}">town</text><text x="${X(5)}" y="${H - 2}" text-anchor="middle">5 km</text><text x="${X(10)}" y="${H - 2}" text-anchor="middle">10</text><text x="${W}" y="${H - 2}" text-anchor="end">15 km</text></svg></div>`).join('')
  const set = y => { box.classList.toggle('now', y === '2025'); $$('#towns .yrs button').forEach(b => b.classList.toggle('on', b.dataset.y === y)) }
  let touched = false
  $$('#towns .yrs button').forEach(b => b.addEventListener('click', () => { touched = true; set(b.dataset.y) }))
  $$('.disc', box).forEach((d, i) => { $('.old', d).style.transitionDelay = `${i * 90}ms` })
  seen(box, () => setTimeout(() => { if (!touched) set('2025') }, reduced ? 0 : 1100), '0px 0px -45% 0px')
}

// ---------------------------------------------------------------- the season, driven by the scroll
{
  const sec = $('#season')
  let cv = $('#wave')
  const gl = webgl ? cv.getContext('webgl2', { premultipliedAlpha: true, antialias: false }) : null
  const prog = gl && (() => {
    const p = gl.createProgram(), sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o) }
    sh(gl.VERTEX_SHADER, `#version 300 es\nout vec2 q; void main(){ vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1); q = vec2(p.x, 1.0 - p.y); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`)
    sh(gl.FRAGMENT_SHADER, `#version 300 es
precision highp float; in vec2 q; uniform sampler2D a, b; uniform float f; out vec4 o;
vec3 ramp(float v) { vec3 k0 = vec3(.33,.22,.15), k1 = vec3(.71,.53,.32), k2 = vec3(.70,.70,.34), k3 = vec3(.33,.58,.26), k4 = vec3(.06,.33,.19);
  if (v < .16) return mix(k0, k1, smoothstep(.04, .16, v)); if (v < .31) return mix(k1, k2, (v - .16) / .15); if (v < .52) return mix(k2, k3, (v - .31) / .21); return mix(k3, k4, clamp((v - .52) / .26, 0., 1.)); }
void main() { float x = texture(a, q).r, y = texture(b, q).r, m = smoothstep(.02, .07, min(x, y)); o = vec4(ramp(mix(x, y, f) * 1.02 - .06), 1.) * m; }`)
    gl.linkProgram(p); return p
  })()
  const u = n => gl.getUniformLocation(prog, n), tex = [] // graphics card
  let ready = false, pos = -1, soft = null
  // without 3D graphics: the same colours, computed here on a half-size picture
  async function software() {
    const n = cv.cloneNode(); n.width = 750; n.height = 552; cv.replaceWith(n); cv = n
    const c = n.getContext('2d', { willReadFrequently: true }), A = [], N = n.width * n.height, K = [[.33, .22, .15], [.71, .53, .32], [.70, .70, .34], [.33, .58, .26], [.06, .33, .19]], at = [.04, .16, .31, .52, .78]
    for (const f of D.wave.files) { const im = await createImageBitmap(await (await fetch(f)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); c.clearRect(0, 0, n.width, n.height); c.drawImage(im, 0, 0, n.width, n.height); im.close()
      const d = c.getImageData(0, 0, n.width, n.height).data, r = new Uint8Array(N); for (let j = 0; j < N; j++) r[j] = d[4 * j]; A.push(r) }
    const lut = new Uint32Array(1021) // value x 4 -> opaque ABGR
    for (let j = 0; j <= 1020; j++) { const v = j / 1020 * 1.02 - .06; let k = 0; while (k < 3 && v > at[k + 1]) k++; let t = Math.max(0, Math.min(1, (v - at[k]) / (at[k + 1] - at[k]))); if (!k) t = t * t * (3 - 2 * t)
      const [r, g, b] = [0, 1, 2].map(z => Math.round(255 * (K[k][z] + (K[k + 1][z] - K[k][z]) * t))); lut[j] = (255 << 24 | b << 16 | g << 8 | r) >>> 0 }
    const img = c.createImageData(n.width, n.height), out = new Uint32Array(img.data.buffer)
    soft = (i, f) => { const a = A[i], b = A[i + 1], g = Math.round(f * 256), h = 256 - g; for (let j = 0; j < N; j++) out[j] = a[j] > 11 && b[j] > 11 ? lut[(a[j] * h + b[j] * g) >> 6] : 0; c.putImageData(img, 0, 0) }
    ready = true; pos = -1; tick()
  }
  if (gl) cv.addEventListener('webglcontextlost', () => { ready = false; software() }, { once: true })
  const draw = p => {
    if (!ready) return
    const q = Math.max(0, Math.min(18.999, p)), i = Math.floor(q); if (soft) return soft(i, q - i)
    gl.viewport(0, 0, cv.width, cv.height); gl.useProgram(prog)
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex[i]); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex[i + 1]); gl.uniform1i(u('a'), 0); gl.uniform1i(u('b'), 1); gl.uniform1f(u('f'), q - i); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }
  seen(sec, async () => {
    if (!gl) return software()
    await Promise.all(D.wave.files.map(async (f, i) => { const im = await createImageBitmap(await (await fetch(f)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, im)
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); tex[i] = t; if (!i) { cv.width = im.width; cv.height = im.height } }))
    if (gl.isContextLost()) return
    ready = true; pos = -1; tick()
  }, '100% 0px')
  // the two kinds of land
  const svg = $('#curve'), W = 560, H = 250, X = j => 8 + j * (W - 16) / 19, Y = v => H - 34 - (v - .08) / .58 * (H - 60)
  const line = c => c.map((v, j) => `${j ? 'L' : 'M'}${X(j).toFixed(1)} ${Y(v).toFixed(1)}`).join('')
  const A = D.curves.kept_now, B = D.curves.lost_now, months = [[1, 'Jun'], [4, 'Jul'], [7, 'Aug'], [10, 'Sep'], [13, 'Oct'], [16, 'Nov'], [19, 'Dec']]
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`)
  svg.innerHTML = months.map(([j, m]) => `<line x1="${X(j)}" x2="${X(j)}" y1="16" y2="${H - 34}" stroke="#dfeee6" opacity=".09"/><text x="${X(j)}" y="${H - 12}" text-anchor="${j === 19 ? 'end' : 'middle'}" fill="var(--faint)" font-size="13">${m}</text>`).join('') +
    `<defs><clipPath id="cp"><rect id="cpr" x="0" y="0" width="0" height="${H}"/></clipPath></defs><g opacity=".16" fill="none" stroke-width="3"><path d="${line(A)}" stroke="var(--kept2)"/><path d="${line(B)}" stroke="var(--loss)"/></g>
     <g clip-path="url(#cp)" fill="none" stroke-width="4" stroke-linejoin="round"><path d="${line(B)}" stroke="var(--loss)"/><path d="${line(A)}" stroke="var(--kept)"/></g><circle id="pa" r="6.5" fill="var(--kept2)"/><circle id="pb" r="6.5" fill="var(--loss2)"/>
     <text x="${X(9) - 8}" y="${Y(.655)}" text-anchor="middle" fill="var(--loss2)" font-size="15" font-weight="640">land no longer farmed</text><text x="${X(13.2)}" y="${Y(.18)}" text-anchor="middle" fill="var(--kept2)" font-size="15" font-weight="640">land still farmed</text>`
  const at = (c, p) => { const i = Math.min(18, Math.floor(p)); return c[i] + (c[i + 1] - c[i]) * (p - i) }
  const steps = $$('#season .steps p'), from = [0, 3.4, 9, 14.6], dt = $('#season .date b')
  const tick = () => {
    const r = sec.getBoundingClientRect(), k = Math.max(0, Math.min(1, -r.top / (r.height - innerHeight))), p = Math.max(0, Math.min(19, (k - .04) / .9 * 19))
    if (Math.abs(p - pos) < .004) return
    pos = p; draw(p); dt.textContent = DATES[Math.min(19, Math.round(p))]
    $('#cpr').setAttribute('width', X(p)); for (const [id, c] of [['pa', A], ['pb', B]]) { const e = svg.getElementById(id); e.setAttribute('cx', X(p)); e.setAttribute('cy', Y(at(c, Math.min(18.999, p)))) }
    let s = 0; from.forEach((f, i) => { if (p >= f) s = i }); steps.forEach((e, i) => e.classList.toggle('on', i === s))
  }
  addEventListener('scroll', () => requestAnimationFrame(tick), { passive: true }); addEventListener('resize', () => { pos = -1; tick() }); tick()
}

// ---------------------------------------------------------------- the nearer the violence, the more farmland is lost
{
  const svg = $('#decay'), nar = innerWidth < 700, W = nar ? 560 : 1180, H = nar ? 380 : 430, L = 54, R = 30, B = 58, T = 34, d = D.decay.filter(q => q.n > 60)
  const X = km => L + Math.min(80, km) / 80 * (W - L - R), Y = v => H - B - v / .6 * (H - B - T), mid = q => (q.from + Math.min(80, q.to)) / 2
  const curve = k => { const P = d.map(q => [X(mid(q)), Y(q[k])]); let s = `M${P[0]}`; for (let i = 1; i < P.length; i++) { const [a, b] = [P[i - 1], P[i]], m = (a[0] + b[0]) / 2; s += `C${m},${a[1]} ${m},${b[1]} ${b}` } return s }
  const x0 = X(mid(d[0])), x1 = X(mid(d[d.length - 1]))
  const band = () => { const P = d.map(q => [X(mid(q)), Y(q.hi)]), Q = d.map(q => [X(mid(q)), Y(q.lo)]).reverse(); return 'M' + [...P, ...Q].map(p => p.join(' ')).join('L') + 'Z' }
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`)
  svg.innerHTML = [0, .2, .4, .6].map(v => `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="#dfeee6" opacity="${v ? .09 : .3}"/><text x="${L - 12}" y="${Y(v) + 5}" text-anchor="end">${v * 100}%</text>`).join('') +
    (nar ? [0, 20, 40, 60, 80] : [0, 10, 20, 40, 60, 80]).map(k => `<text x="${X(k)}" y="${H - B + 26}" text-anchor="${k === 80 ? 'end' : 'middle'}">${k}${k === 80 ? ' km' : ''}</text>`).join('') + `<text x="${L}" y="${H - 8}" fill="var(--faint)">${nar ? 'distance to the nearest deadly attack' : 'distance from the village to the nearest deadly attack, January 2023 to August 2025'}</text>
    <defs><clipPath id="dc"><rect x="0" y="0" width="0" height="${H}"/></clipPath><linearGradient id="dg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#f47230" stop-opacity=".5"/><stop offset="1" stop-color="#f47230" stop-opacity=".04"/></linearGradient></defs>
    <g clip-path="url(#dc)"><path d="${curve('outfield')}L${x1} ${Y(0)}L${x0} ${Y(0)}Z" fill="url(#dg)"/><path d="${band()}" fill="#ff9a63" opacity=".13"/><path d="${curve('greenness')}" fill="none" stroke="#8fa39a" stroke-width="3" stroke-dasharray="2 7" stroke-linecap="round"/><path d="${curve('outfield')}" fill="none" stroke="#f47230" stroke-width="5" stroke-linecap="round"/></g>
    <text class="big" x="${X(6)}" y="${Y(.555)}" fill="#ff9a63" style="fill:#ff9a63">half the villages</text><text x="${X(31)}" y="${Y(.115)}" font-size="14">Outfield</text><text x="${X(46)}" y="${Y(.055)}" style="fill:#8fa39a">greenness index</text><g id="hit"></g><rect class="pick" x="${L}" y="${T}" width="${W - L - R}" height="${H - B - T}" fill="transparent"/>`
  seen(svg, () => tween(2200, q => $('#dc rect').setAttribute('width', L + q * (W - L))))
  svg.addEventListener('pointermove', e => {
    const b = svg.getBoundingClientRect(), km = ((e.clientX - b.left) / b.width * W - L) / (W - L - R) * 80, q = d.find(v => km >= v.from && km < v.to) || (km < 80 && km >= 0 ? d[d.length - 1] : null), g = $('#hit')
    if (!q || km < 0) { g.innerHTML = ''; return }
    const x = X(mid(q)), y = Y(q.outfield), end = x > W * .72; g.innerHTML = `<line x1="${x}" x2="${x}" y1="${T}" y2="${H - B}" stroke="#fff" opacity=".35"/><circle cx="${x}" cy="${y}" r="7" fill="#f47230" stroke="#fff" stroke-width="2"/><text x="${x + (end ? -14 : 14)}" y="${T + 14}" text-anchor="${end ? 'end' : 'start'}" style="fill:#fff;font-weight:640">${q.from} to ${Math.min(80, q.to)} km: ${(q.outfield * 100).toFixed(q.outfield < .1 ? 1 : 0)}% of ${q.n} villages</text>`
  })
  svg.addEventListener('pointerleave', () => { $('#hit').innerHTML = '' })
}

// ---------------------------------------------------------------- one dot per village
$$('.seeds canvas').forEach((cv, k) => {
  const n = +cv.dataset.n, m = +cv.dataset.k, col = cv.dataset.c || '#f47230', S = 640, c = cv.getContext('2d'); cv.width = cv.height = S
  let s = 7 + k * 31; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
  const ids = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]] }
  const hit = new Map(ids.slice(0, m).map((v, i) => [v, i / m])), R = S / 2 - 8, r = R / Math.sqrt(n) * .78
  const draw = q => { c.clearRect(0, 0, S, S); for (let i = 0; i < n; i++) { const a = i * 2.399963, d = R * Math.sqrt((i + .5) / n), x = S / 2 + d * Math.cos(a), y = S / 2 + d * Math.sin(a), h = hit.get(i), on = h !== undefined && q * 1.25 - .25 > h; c.beginPath(); c.arc(x, y, on ? r * 1.22 : r, 0, 7); c.fillStyle = on ? col : 'rgba(190,212,201,.27)'; c.fill() } }
  draw(0); seen(cv, () => tween(1900, draw))
})
$$('[data-bars]').forEach(svg => {
  const d = D[svg.dataset.bars], W = 600, H = 320, n = d.length, w = (W - 10) / n, Y = v => H - 70 - v / .65 * (H - 110); svg.setAttribute('viewBox', `0 0 ${W} ${H}`)
  svg.innerHTML = `<line x1="0" x2="${W}" y1="${Y(0)}" y2="${Y(0)}" stroke="#dfeee6" opacity=".3"/>` + d.map((q, i) => { const x = i * w + w * .17, bw = w * .5, t = q.label.split('|'); return `<g><rect data-v="${q.outfield}" x="${x}" width="${bw}" y="${Y(0)}" height="0" rx="3" fill="#f47230"/><rect data-v="${q.greenness}" x="${x + bw + 3}" width="${w * .13}" y="${Y(0)}" height="0" rx="2" fill="#8fa39a"/><text x="${x + bw / 2}" y="${Y(q.outfield) - 10}" text-anchor="middle" style="fill:#fff;font-weight:700;font-size:19px">${pct(q.outfield)}</text>${t.map((s, j) => `<text x="${x + bw / 2}" y="${H - 48 + j * 17}" text-anchor="middle">${s}</text>`).join('')}<text x="${x + bw / 2}" y="${H - 48 + t.length * 17}" text-anchor="middle" style="fill:var(--faint);font-size:12px">${q.n.toLocaleString('en-GB')}</text></g>` }).join('')
  seen(svg, () => tween(1300, q => $$('rect[data-v]', svg).forEach(r => { const v = +r.dataset.v * q; r.setAttribute('y', Y(v)); r.setAttribute('height', Math.max(1, Y(0) - Y(v))) })))
})

// ---------------------------------------------------------------- the explorer
// The explorer without 3D graphics: the districts as a flat drawing that answers the same calls as the globe.
function flatMap(box, on) {
  const X = lon => (lon + 7.2) * 100, Y = lat => (16.8 - lat) * 103, svg = document.createElementNS(NS, 'svg'), hooks = {}; let G = null, P = {}, year = '25'
  svg.setAttribute('viewBox', '0 0 1700 620'); svg.classList.add('flat'); box.append(svg)
  const ramp = v => { const S = [[0, [53, 81, 74]], [.12, [109, 95, 76]], [.25, [176, 105, 63]], [.5, [244, 114, 48]], [1, [255, 61, 20]]]; let k = 0; while (k < 3 && v > S[k + 1][0]) k++; const t = (v - S[k][0]) / (S[k + 1][0] - S[k][0]); return `rgb(${S[k][1].map((a, i) => Math.round(a + (S[k + 1][1][i] - a) * Math.max(0, Math.min(1, t))))})` }
  const paint = () => { if (G) for (const f of G.features) { const v = f.properties['s' + year], e = P[f.id]; e.style.display = v === undefined ? 'none' : ''; if (v !== undefined) e.setAttribute('fill', ramp(v)) } }
  fetch('districts.geojson').then(r => r.json()).then(g => {
    G = g; const ring = r => 'M' + r.map(([x, y]) => `${X(x).toFixed(1)} ${Y(y).toFixed(1)}`).join('L') + 'Z'
    svg.innerHTML = g.features.map(f => `<path data-i="${f.id}" d="${(f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).flat().map(ring).join('')}"/>`).join('') +
      D.cases.filter(c => c.marker !== false && c.center[0] > -7 && c.center[0] < 10).map(c => `<g data-k="${c.key}" transform="translate(${X(c.center[0])} ${Y(c.center[1])})"><circle r="9"/><text x="17" y="8">${c.title.split(',')[0]}</text></g>`).join('')
    for (const e of svg.querySelectorAll('path')) P[e.dataset.i] = e
    const pick = e => { const p = e.target.closest('path'); if (p) on.district(G.features.find(f => String(f.id) === p.dataset.i)) }
    svg.addEventListener('pointerover', pick); svg.addEventListener('click', e => { const c = e.target.closest('g'); c ? on.place(c.dataset.k) : pick(e) }); paint()
  })
  const pic = document.createElement('img'); pic.className = 'flatpic'; pic.hidden = true; pic.alt = ''; box.append(pic)
  return { on() {}, flyTo() {}, getLayer: () => null, getSource: () => ({ setData() {} }), setPaintProperty() {}, setLayoutProperty() {}, cameraForBounds: () => ({}),
    setFeatureState: ({ id }, s) => { const e = P[id]; if (e) { e.classList.toggle('on', s.hover); if (s.hover) e.parentNode.insertBefore(e, svg.querySelector('g')) } },
    year: y => { year = y; paint() }, picture: f => { pic.hidden = !f; svg.style.visibility = f ? 'hidden' : ''; if (f) pic.src = f } }
}
function explorer() {
  const CASES = D.cases, ACC = D.acc, small = () => innerWidth < 980
  const style = webgl ? baseStyle('') : { sources: {} }
  style.sources.dist = { type: 'geojson', data: 'districts.geojson', attribution: 'Districts: geoBoundaries' }
  const map = window.map = !webgl ? flatMap($('#map'), { district: f => { if (!cur) { tab('acct'); point(f) } }, place: k => openCase(k) }) : new maplibregl.Map({ container: 'map', center: [8, 4], zoom: 1.7, minZoom: 1, maxZoom: 14, maxPitch: 65, cooperativeGestures: true, attributionControl: { compact: true }, style, canvasContextAttributes: { antialias: true } })
  if (webgl) {
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right')
    map.on('webglcontextlost', () => { const m = document.createElement('div'); m.className = 'lost'; m.innerHTML = '<p>The graphics card stopped answering and the map closed.</p><button>Open it again</button>'; m.querySelector('button').onclick = () => { location.hash = 'explore'; location.reload() }; $('#map').append(m) })
  }
  let year = '25', hover = null, cur = null, view = 'farm', G = null
  const s = () => ['coalesce', ['get', 's' + year], 0], hot = ['boolean', ['feature-state', 'hover'], false]
  const col = () => ['interpolate', ['linear'], s(), 0, '#35514a', .12, '#6d5f4c', .25, '#b0693f', .5, '#f47230', 1, '#ff3d14'], height = () => ['interpolate', ['linear'], ['zoom'], 5, ['+', 2500, ['*', 95000, s()]], 8, ['+', 600, ['*', 20000, s()]]]
  const HOME = () => ({ center: small() ? [1.6, 13.4] : [-.6, 12.9], zoom: small() ? 4.2 : 5.35, pitch: 48, bearing: -10 })
  map.on('load', () => {
    map.addLayer({ id: 'd3', type: 'fill-extrusion', source: 'dist', filter: ['has', 's' + year], paint: { 'fill-extrusion-color': ['case', hot, '#ffd9c2', col()], 'fill-extrusion-height': 0, 'fill-extrusion-height-transition': { duration: 1600 }, 'fill-extrusion-color-transition': { duration: 500 }, 'fill-extrusion-opacity': .93, 'fill-extrusion-vertical-gradient': true } })
    map.addLayer({ id: 'dline', type: 'line', source: 'dist', paint: { 'line-color': '#eaf5ef', 'line-width': .8, 'line-opacity': .3 } })
    CASES.forEach(c => { if (!c.corners) return; ['farm', 'green'].forEach(k => { map.addSource(c.key + '_' + k, { type: 'image', url: `cases/${c.key}_${k}.png`, coordinates: c.corners }); map.addLayer({ id: c.key + '_' + k, type: 'raster', source: c.key + '_' + k, paint: { 'raster-opacity': 0, 'raster-opacity-transition': { duration: 600 }, 'raster-resampling': 'nearest', 'raster-fade-duration': 0 } }) }) })
    map.addSource('rings', { type: 'geojson', data: collection([]) })
    map.addLayer({ id: 'rings', type: 'line', source: 'rings', paint: { 'line-color': '#fff', 'line-width': 1.6, 'line-dasharray': [2.5, 2.2] } })
    map.addSource('lab', { type: 'geojson', data: collection([['Mali', -4.9, 16.6], ['Burkina Faso', -2.6, 10.3], ['Niger', 8.6, 15.6], ['Mauritania', -10.6, 18], ['Nigeria', 7.6, 10], ['Ghana', -1.2, 8], ['Chad', 17.6, 14], ['Sudan', 29.5, 15], ['Senegal', -14.6, 14.4], ['Benin', 2.3, 9.4], ["Côte d'Ivoire", -5.6, 7.6]].map(([n, x, y]) => feature('Point', [x, y], { n }))) })
    map.addLayer({ id: 'lab', type: 'symbol', source: 'lab', maxzoom: 8, layout: { 'text-field': ['get', 'n'], 'text-font': ['Archivo SemiBold'], 'text-size': ['interpolate', ['linear'], ['zoom'], 2, 10, 6, 17], 'text-letter-spacing': .08 }, paint: { 'text-color': '#dfeae4', 'text-opacity': .72, 'text-halo-color': 'rgba(8,16,13,.7)', 'text-halo-width': 1.4 } })
    map.on('mousemove', 'd3', e => { if (cur) return; point(e.features[0]); map.getCanvas().style.cursor = 'pointer' })
    map.on('mouseleave', 'd3', () => { point(null); map.getCanvas().style.cursor = '' })
    map.on('click', 'd3', e => { if (!cur) { tab('acct'); point(e.features[0]) } })
    CASES.filter(c => c.marker !== false).forEach(c => { const el = document.createElement('div'); el.className = 'mk'; el.innerHTML = '<i></i>' + c.title.split(',')[0]; el.addEventListener('click', ev => { ev.stopPropagation(); openCase(c.key) }); el.dataset.x = c.center[0]; el.dataset.y = c.center[1]; new maplibregl.Marker({ element: el, anchor: 'left', opacityWhenCovered: '0' }).setLngLat(c.center).addTo(map) })
    map.on('render', () => { const edge = small() ? -1 : 452; $$('.mk').forEach(m => { if (m.dataset.off !== '1') m.style.visibility = map.project([+m.dataset.x, +m.dataset.y]).x < edge ? 'hidden' : '' }) })
    map.flyTo({ ...HOME(), duration: reduced ? 0 : 5200, essential: true, curve: 1.4 })
    setTimeout(() => map.setPaintProperty('d3', 'fill-extrusion-height', height()), reduced ? 0 : 2600)
  })
  const load = async () => G ??= await (await fetch('districts.geojson')).json()
  function point(f) { if (hover !== null) map.setFeatureState({ source: 'dist', id: hover }, { hover: false }); hover = f ? f.id : null; if (f) { map.setFeatureState({ source: 'dist', id: hover }, { hover: true }); show(f.properties) } }
  function show(p) { const v = p['s' + year]; if (v === undefined) return; $('#dist').innerHTML = `<h3>${p.name}</h3><div class="m">${p.country}, 20${year} season</div><div class="big">${pct(v)}</div><div class="bigl">of its ${p['n' + year]} villages lost a quarter or more of their farmland</div><div class="kv"><div><b>${sgn(p['f' + year])}</b><span>median change in farmed land</span></div><div><b>${sgn(p['w' + year])}</b><span>change the weather explains</span></div><div><b>${sgn(p['r' + year])}</b><span>June to September rain</span></div></div>` }
  function list() { $('#top').innerHTML = ACC.top[year].map(r => `<li data-n="${r.district}"><span>${r.district}<small>${r.country}</small></span><b>${pct(r.share)}</b></li>`).join(''); $$('#top li').forEach(li => li.addEventListener('click', () => zoomTo(li.dataset.n))) }
  async function zoomTo(n) { const g = await load(), f = g.features.find(x => x.properties.name === n && x.properties['s' + year] !== undefined); if (!f) return; const b = new maplibregl.LngLatBounds(); const walk = c => typeof c[0] === 'number' ? b.extend(c) : c.forEach(walk); walk(f.geometry.coordinates); const c = map.cameraForBounds(b, { padding: { left: small() ? 40 : 480, right: 80, top: 130, bottom: 100 }, bearing: -10, maxZoom: 7.6 }); map.flyTo({ ...c, pitch: 48, duration: reduced ? 0 : 2400, essential: true }); point(f) }
  function setYear(y) { year = y; $$('#yrs button').forEach(b => b.classList.toggle('on', b.dataset.y === y)); $('#acc-line').textContent = ACC.line[y]; $('#acc-what').textContent = ACC.what[y]; $('#dist').innerHTML = ''; list(); if (!webgl) map.year(y); if (map.getLayer('d3')) { map.setFilter('d3', ['has', 's' + y]); map.setPaintProperty('d3', 'fill-extrusion-color', ['case', hot, '#ffd9c2', col()]); map.setPaintProperty('d3', 'fill-extrusion-height', height()) } }
  const flat = on => { map.setPaintProperty('d3', 'fill-extrusion-opacity', on ? 0 : .93); map.setLayoutProperty('d3', 'visibility', on ? 'none' : 'visible'); map.setPaintProperty('s2', 'raster-brightness-max', on ? .72 : ['interpolate', ['linear'], ['zoom'], 2, .5, 5, .33, 10, .5]); map.setPaintProperty('s2', 'raster-saturation', on ? -.15 : ['interpolate', ['linear'], ['zoom'], 4, -.55, 9, -.3]) }
  function layers() { if (!webgl) { const c = CASES.find(c => c.key === cur); map.picture(c && c.corners ? `cases/${c.key}_${view}.png` : null) } CASES.forEach(c => { if (c.corners && map.getLayer(c.key + '_farm')) ['farm', 'green'].forEach(k => map.setPaintProperty(c.key + '_' + k, 'raster-opacity', cur === c.key && view === k ? .86 : 0)) }) }
  const marks = on => $$('.mk').forEach(m => { m.dataset.off = on ? '0' : '1'; m.style.display = on ? '' : 'none' })
  function tab(t) { $$('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.t === t)); $('#t-acct').hidden = t !== 'acct'; $('#t-case').hidden = t !== 'case'; if (t === 'acct' && cur) close() }
  function cases() { $('#case').innerHTML = '<p class="m">Places documented in public reports, conflict areas in 1 km cells. Switch between what a greenness index sees and what Outfield sees.</p><ul class="cases">' + CASES.map(c => `<li data-k="${c.key}"><b>${c.title}</b><span>${c.big} ${c.bigl}</span></li>`).join('') + '</ul>'; $$('.cases li').forEach(li => li.addEventListener('click', () => openCase(li.dataset.k))) }
  function close() { cur = null; marks(true); layers(); flat(false); map.getSource('rings').setData(collection([])); cases(); map.flyTo({ ...HOME(), duration: reduced ? 0 : 3000, essential: true }) }
  function legend(c, base) {
    const el = $('#lg'), k = (a, b) => `<span><i style="background:${a}"></i>${b}</span>`; if (!el) return
    el.innerHTML = '<div class="lg">' + (view === 'green' ? k('#2ecc71', `greener than in ${base} by 8% or more`) + k('#964b1e', 'browner by 8% or more') : c.cell_m >= 1000 ? k('#f47230', `half or more of the ${base} farmland not farmed`) + k('rgba(244,114,48,.55)', 'a quarter to half') + k('#4f6bed', 'farming held') : k('#f47230', `farmed in ${base}, not in ${c.season}`) + k('#4f6bed', 'farmed in both') + k('#b07cff', `farmed only in ${c.season}`)) + '</div>'
  }
  function openCase(key) {
    tab('case'); const c = CASES.find(x => x.key === key); cur = key; view = c.corners ? 'green' : 'farm'; marks(!c.corners); flat(!!c.corners); layers()
    map.getSource('rings').setData(collection(c.rings ? [3, 10].map(km => feature('LineString', circle(...c.center, km))) : []))
    const base = c.base ? `${c.base[0]}-${c.base[c.base.length - 1]}` : ''
    $('#case').innerHTML = `<button class="back">← All cases</button><h3>${c.title}</h3><div class="m">Season ${c.season}${base ? ', against ' + base : ''}</div><div class="big">${c.big}</div><div class="bigl">${c.bigl}</div>${c.corners ? '<div class="sg" id="views"><button data-v="green" class="on">Greenness</button><button data-v="farm">Outfield</button></div><div id="lg"></div>' : ''}<p>${c.text}</p>${c.rings && webgl ? '<p class="m">Dashed circles: 3 km and 10 km from the town centre.</p>' : ''}`
    $('#case .back').addEventListener('click', close); legend(c, base); $('#pane').scrollTop = 0
    const sw = v => { view = v; $$('#views button').forEach(x => x.classList.toggle('on', x.dataset.v === v)); layers(); legend(c, base) }
    $$('#views button').forEach(b => b.addEventListener('click', () => { clearTimeout(auto); sw(b.dataset.v) }))
    let auto; if (c.corners) auto = setTimeout(() => { if (cur === key) sw('farm') }, reduced ? 0 : 6800)
    map.flyTo({ center: c.center, zoom: c.zoom - (small() ? 1 : 0), pitch: 0, bearing: 0, offset: [small() ? 0 : 210, 0], duration: reduced ? 0 : 4200, essential: true })
  }
  $$('.tabs button').forEach(b => b.addEventListener('click', () => tab(b.dataset.t))); $$('#yrs button').forEach(b => b.addEventListener('click', () => setYear(b.dataset.y)))
  cases(); tab('acct'); setYear('25'); Object.assign(window, { openCase, setYear, tab, zoomTo, closeCase: close })
}
seen($('#explore'), explorer, '35% 0px')
{ const v = $('#field video'); if (v) seen($('#field'), () => { v.src = v.dataset.src; if (!reduced) v.play().catch(() => 0) }, '60% 0px') }
window.READY = true
