import * as T from 'three'
import ports from './airports.json'
import {frame as makeFrame, CIRCLE, mercX, mercY, mercLat} from './geo.js'
import {surfaceMaterial, fieldMaterial, grain} from './surface.js'
import {refine} from './aero.js'

const IMAGERY = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/'
const ELEVATION = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/'
const RAD = Math.PI / 180
const ROOT = 6, DEEP = 18, DEMZ = 12
const ring = new Float32Array(49)

function mend(data, z, y) {
  const lat = Math.atan(Math.sinh(Math.PI * (1 - 2 * (y + .5) / 2 ** z))), step = 40075000 * Math.cos(lat) / (256 * 2 ** z), steep = 2.9 * step, odd = 4 * step
  let flag = null
  for (let j = 0, k = 0; j < 256; j++) for (let i = 0; i < 256; i++, k++) {
    const h = data[k]
    if ((i < 255 && Math.abs(h - data[k + 1]) > steep) || (j < 255 && Math.abs(h - data[k + 256]) > steep)) (flag || (flag = [])).push(k)
  }
  if (!flag || flag.length > 600) return
  const seen = new Uint8Array(65536), fix = []
  for (const k of flag) {
    const ci = k & 255, cj = k >> 8
    for (let b = -2; b <= 3; b++) for (let a = -2; a <= 3; a++) {
      const i = ci + a, j = cj + b
      if (i < 0 || j < 0 || i > 255 || j > 255 || seen[j * 256 + i]) continue
      seen[j * 256 + i] = 1
      let n = 0
      for (let v = Math.max(0, j - 3); v <= Math.min(255, j + 3); v++) for (let u = Math.max(0, i - 3); u <= Math.min(255, i + 3); u++) ring[n++] = data[v * 256 + u]
      const mid = ring.subarray(0, n).sort()[n >> 1]
      if (Math.abs(data[j * 256 + i] - mid) > odd) fix.push(j * 256 + i, mid)
    }
  }
  for (let q = 0; q < fix.length; q += 2) data[fix[q]] = fix[q + 1]
}
const REACH = 420000
const FRONT = 1.45, BACK = 0.62
const BUDGET = 400
const EDGE = 240, SIDE = 130, BLEND = 340

const cells = new Map()
for (const p of ports) {
  const k = Math.floor(p[5]) + ',' + Math.floor(p[6])
  if (!cells.has(k)) cells.set(k, [])
  cells.get(k).push(p)
}

export function airportsNear(lat, lon, km) {
  const out = [], span = Math.ceil(km / 111) + 1, wide = Math.ceil(km / (111 * Math.max(0.2, Math.cos(lat * RAD)))) + 1
  for (let i = -span; i <= span; i++) for (let j = -wide; j <= wide; j++) {
    const list = cells.get((Math.floor(lat) + i) + ',' + (Math.floor(lon) + j))
    if (!list) continue
    for (const p of list) {
      const d = Math.hypot((p[5] - lat) * 111.2, (p[6] - lon) * 111.2 * Math.cos(lat * RAD))
      if (d <= km) out.push({row: p, km: d})
    }
  }
  return out.sort((a, b) => a.km - b.km)
}

const lattices = new Map()
function lattice(n) {
  let g = lattices.get(n)
  if (g) return g
  const m = n + 1, count = m * m + 4 * m, uv = new Float32Array(count * 2), index = [], edge = []
  for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { uv[(j * m + i) * 2] = i / n; uv[(j * m + i) * 2 + 1] = j / n }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * m + i; index.push(a, a + m, a + 1, a + 1, a + m, a + m + 1) }
  for (let i = 0; i < m; i++) edge.push(i)
  for (let i = 0; i < m; i++) edge.push(n * m + i)
  for (let j = 0; j < m; j++) edge.push(j * m)
  for (let j = 0; j < m; j++) edge.push(j * m + n)
  for (let e = 0; e < 4; e++) for (let k = 0; k < n; k++) {
    const s = m * m + e * m + k, a = edge[e * m + k], b = edge[e * m + k + 1]
    index.push(a, b, s, b, s + 1, s)
  }
  edge.forEach((v, k) => { uv[(m * m + k) * 2] = uv[v * 2]; uv[(m * m + k) * 2 + 1] = uv[v * 2 + 1] })
  g = {n, m, count, edge, uv: new T.BufferAttribute(uv, 2), index: new T.BufferAttribute(new Uint16Array(index), 1)}
  lattices.set(n, g)
  return g
}

const canvas = document.createElement('canvas')
canvas.width = canvas.height = 256
const pen = canvas.getContext('2d', {willReadFrequently: true})

function sample(dem, mx, my) {
  const fx = mx * dem.scale - dem.x * 256 - 0.5, fy = my * dem.scale - dem.y * 256 - 0.5
  let i = Math.floor(fx), j = Math.floor(fy)
  i = i < 0 ? 0 : i > 254 ? 254 : i
  j = j < 0 ? 0 : j > 254 ? 254 : j
  let u = fx - i, v = fy - j
  u = u < -0.5 ? -0.5 : u > 1.5 ? 1.5 : u
  v = v < -0.5 ? -0.5 : v > 1.5 ? 1.5 : v
  const d = dem.data, k = j * 256 + i, a = d[k], b = d[k + 1], c = d[k + 256], e = d[k + 257]
  return a + (b - a) * u + (c - a) * v + (a - b - c + e) * u * v
}

export function terrain(scene, spot, options = {}) {
  const F = makeFrame(spot.lat, spot.lon)
  const group = new T.Group()
  const abort = new AbortController(), signal = abort.signal
  const roots = new Map(), dems = new Map(), pads = new Map()
  const shared = {
    curve: {value: 0.5 / F.R}, haze: {value: new T.Color(0xc6dffa)}, glow: {value: new T.Color(0x000000)},
    sun: {value: new T.Vector3(0.5, 0.6, 0.3).normalize()}, density: {value: 2.3e-5}, night: {value: 0}, relief: {value: 0.55},
    grain: {value: grain()}, shade: {value: null}, shadeBox: {value: new T.Vector4()}, jetShade: {value: null}, jetBox: {value: new T.Vector4()}, cloudShade: {value: null}, cloudBox: {value: new T.Vector4()}, clock: {value: 0}
  }
  const anisotropy = options.anisotropy || 4
  const tmp = {x: 0, z: 0}, g = {lat: 0, lon: 0}, p1 = {x: 0, z: 0}, p2 = {x: 0, z: 0}
  const frustum = new T.Frustum(), matrix = new T.Matrix4(), ball = new T.Sphere(), look = new T.Vector3()
  let frame = 0, loading = 0, last = null, active = [], shown = [], previous = [], wanted = [], ready = [], stale = []
  let deepest = DEEP, count = 0, focusDepth = 0, fetched = 0, disposed = false, padScan = -1e9

  const wrap = (x, z) => { const n = 2 ** z; return (x % n + n) % n }

  async function grab(url, timeout) {
    const r = await fetch(url, {signal: AbortSignal.any([signal, AbortSignal.timeout(timeout)])})
    fetched++
    return r
  }

  async function fetchImage(z, x, y) {
    const r = await grab(IMAGERY + z + '/' + y + '/' + wrap(x, z), 16000)
    if (r.status === 404) return null
    if (!r.ok) throw Error('imagery ' + r.status)
    const blob = await r.blob()
    if (z > 12 && blob.size === 2521) return null
    return createImageBitmap(blob, {colorSpaceConversion: 'none'})
  }

  async function fetchDem(e) {
    const r = await grab(ELEVATION + e.z + '/' + wrap(e.x, e.z) + '/' + e.y + '.png', 20000)
    if (!r.ok) throw Error('elevation ' + r.status)
    const bmp = await createImageBitmap(await r.blob(), {colorSpaceConversion: 'none', premultiplyAlpha: 'none'})
    pen.globalCompositeOperation = 'copy'
    pen.drawImage(bmp, 0, 0)
    bmp.close()
    const px = pen.getImageData(0, 0, 256, 256).data, data = new Float32Array(65536)
    for (let k = 0; k < 65536; k++) data[k] = px[k * 4] * 256 + px[k * 4 + 1] + px[k * 4 + 2] / 256 - 32768
    mend(data, e.z, e.y)
    e.data = data
    return e
  }

  function dem(z, x, y) {
    const key = z + '/' + x + '/' + y
    let e = dems.get(key)
    if (!e) {
      e = {z, x, y, key, data: null, scale: 2 ** z * 256, used: frame, promise: null, tries: 0}
      const attempt = () => fetchDem(e).catch(err => {
        if (signal.aborted || ++e.tries > 3) { dems.delete(key); throw err }
        return new Promise(r => setTimeout(r, 900 * e.tries)).then(attempt)
      })
      e.promise = attempt()
      e.promise.catch(() => {})
      dems.set(key, e)
    }
    e.used = frame
    return e.promise
  }

  function raw(x, z) {
    F.geo(x, z, g)
    const mx = mercX(g.lon), my = mercY(g.lat)
    if (last && Math.floor(mx * 4096) === last.x && Math.floor(my * 4096) === last.y) return sample(last, mx, my)
    for (let zd = DEMZ; zd >= 0; zd--) {
      const s = 2 ** zd, e = dems.get(zd + '/' + Math.floor(mx * s) + '/' + Math.floor(my * s))
      if (e && e.data) { if (zd === DEMZ) last = e; e.used = frame; return sample(e, mx, my) }
    }
    return 0
  }

  function level(list, x, z, h) {
    for (const p of list) {
      if (!p.ready || x < p.x0 || x > p.x1 || z < p.z0 || z > p.z1) continue
      let d = Infinity
      for (const s of p.strips) {
        const rx = x - s.ax, rz = z - s.az, along = rx * s.ux + rz * s.uz, across = Math.abs(rz * s.ux - rx * s.uz)
        const dl = Math.max(-along - EDGE, along - s.len - EDGE, 0), dw = Math.max(across - s.half - SIDE, 0)
        const q = Math.sqrt(dl * dl + dw * dw)
        if (q < d) d = q
      }
      if (d < BLEND) {
        const t = d / BLEND, w = 1 - t * t * (3 - 2 * t)
        h += (p.a + p.b * x + p.c * z - h) * w
      }
    }
    return h
  }

  const height = (x, z) => level(active, x, z, Math.max(0, raw(x, z)))

  function surface(x, z) {
    for (const p of active) {
      if (!p.ready || x < p.x0 || x > p.x1 || z < p.z0 || z > p.z1) continue
      for (const s of p.strips) {
        const rx = x - s.ax, rz = z - s.az, along = rx * s.ux + rz * s.uz, across = Math.abs(rz * s.ux - rx * s.uz)
        if (along > -EDGE && along < s.len + EDGE && across < s.half + SIDE) return s.paved && along > -70 && along < s.len + 70 && across < s.half + 9 ? 0 : 3
      }
    }
    const r = raw(x, z)
    return r < -0.6 || r < 0.5 && raw(x + 60, z) < 0.5 && raw(x - 60, z) < 0.5 && raw(x, z + 60) < 0.5 && raw(x, z - 60) < 0.5 ? 2 : 1
  }

  function strip(r) {
    F.local(r[1], r[2], p1)
    F.local(r[4], r[5], p2)
    const len = Math.hypot(p2.x - p1.x, p2.z - p1.z)
    return {ax: p1.x, az: p1.z, bx: p2.x, bz: p2.z, ux: (p2.x - p1.x) / len, uz: (p2.z - p1.z) / len, len, half: r[6] / 2, paved: r[7] !== 1, kind: r[7], lit: !!r[8], ids: [r[0], r[3]], inset: [r[9], r[10]], ha: 0, hb: 0}
  }

  function bounds(p) {
    const xs = p.strips.flatMap(s => [s.ax, s.bx]), zs = p.strips.flatMap(s => [s.az, s.bz]), m = EDGE + SIDE + BLEND
    p.x0 = Math.min(...xs) - m; p.x1 = Math.max(...xs) + m; p.z0 = Math.min(...zs) - m; p.z1 = Math.max(...zs) + m
  }

  function field(row) {
    let p = pads.get(row)
    if (p) return p
    F.local(row[5], row[6], p1)
    p = {row, strips: row[10].map(strip), x: p1.x, z: p1.z, x0: 0, x1: 0, z0: 0, z1: 0, ready: false, a: 0, b: 0, c: 0, promise: null}
    bounds(p)
    pads.set(row, p)
    let probes
    p.promise = refine(row).then(list => {
      if (disposed) return
      if (list !== row[10]) { p.strips = list.map(strip); bounds(p) }
      const strips = p.strips, needs = new Map()
      probes = []
      for (const s of strips) for (let t = 0; t <= 1.001; t += 0.125) for (const o of [-s.half - 45, 0, s.half + 45]) probes.push([s.ax + s.ux * s.len * t - s.uz * o, s.az + s.uz * s.len * t + s.ux * o])
      for (const [x, z] of probes) {
        F.geo(x, z, g)
        const tx = Math.floor(mercX(g.lon) * 4096), ty = Math.floor(mercY(g.lat) * 4096)
        needs.set(tx + '/' + ty, [tx, ty])
      }
      return Promise.all([...needs.values()].map(([x, y]) => dem(DEMZ, x, y)))
    }).then(() => {
      const strips = p.strips
      if (disposed) return p
      const pts = probes.map(([x, z]) => [x, z, Math.max(0, raw(x, z))]), n = pts.length
      const mx = pts.reduce((v, e) => v + e[0], 0) / n, mz = pts.reduce((v, e) => v + e[1], 0) / n, mh = pts.reduce((v, e) => v + e[2], 0) / n
      let sxx = 0, sxz = 0, szz = 0, sxh = 0, szh = 0
      for (const e of pts) { const x = e[0] - mx, z = e[1] - mz, h = e[2] - mh; sxx += x * x; sxz += x * z; szz += z * z; sxh += x * h; szh += z * h }
      const det = sxx * szz - sxz * sxz, s = strips[0]
      let b = 0, c = 0
      if (det > 1e-6 * sxx * szz) { b = (sxh * szz - szh * sxz) / det; c = (szh * sxx - sxh * sxz) / det }
      const along = T.MathUtils.clamp(b * s.ux + c * s.uz, -0.02, 0.02), across = T.MathUtils.clamp(-b * s.uz + c * s.ux, -0.015, 0.015)
      p.b = along * s.ux - across * s.uz
      p.c = along * s.uz + across * s.ux
      p.a = mh - p.b * mx - p.c * mz
      for (const s of strips) {
        s.ha = p.a + p.b * s.ax + p.c * s.az
        s.hb = p.a + p.b * s.bx + p.c * s.bz
      }
      p.ready = true
      const mark = n => {
        if (n.z >= 10 && n.state === 2 && n.cx + n.half > p.x0 && n.cx - n.half < p.x1 && n.cz + n.half > p.z0 && n.cz - n.half < p.z1 && !n.stale) { n.stale = true; stale.push(n) }
        if (n.kids) n.kids.forEach(mark)
      }
      roots.forEach(mark)
      return p
    })
    p.promise.catch(() => { pads.delete(row) })
    return p
  }

  function scan(x, z) {
    F.geo(x, z, g)
    const list = airportsNear(g.lat, g.lon, 45).slice(0, 14).map(a => field(a.row))
    if (home && !list.includes(home)) list.push(home)
    active = list
  }

  function make(z, x, y, parent) {
    const scale = 2 ** z, lat = mercLat((y + 0.5) / scale)
    F.local(lat, (x + 0.5) / scale * 360 - 180, tmp)
    const size = CIRCLE * Math.cos(lat * RAD) / scale
    return {z, x, y, parent, kids: null, state: 0, cx: tmp.x, cz: tmp.z, size, half: size / 2, lo: parent ? parent.lo : 0, hi: parent ? parent.hi : 0, r: size, mesh: null, tex: null, dem: null, used: frame, top: false, split: false, stale: false, dead: false, tries: 0, retry: 0, pri: 0}
  }

  function shape(n) {
    const d = n.dem, cells = n.z >= 16 ? 16 : 32, L = lattice(cells), m = L.m, w = cells + 3, scale = 2 ** n.z
    const hs = new Float64Array(w * w), xs = new Float64Array(w * w), zs = new Float64Array(w * w), cd = new Float64Array(w), sd = new Float64Array(w), mxs = new Float64Array(w)
    for (let i = 0; i < w; i++) {
      mxs[i] = (n.x + (i - 1) / cells) / scale
      const dl = (mxs[i] * 360 - 180) * RAD - F.l0
      cd[i] = Math.cos(dl)
      sd[i] = Math.sin(dl)
    }
    const flat = n.z >= 10 ? active.filter(p => p.ready && n.cx + n.half + n.size / cells > p.x0 && n.cx - n.half - n.size / cells < p.x1 && n.cz + n.half + n.size / cells > p.z0 && n.cz - n.half - n.size / cells < p.z1) : []
    for (let j = 0; j < w; j++) {
      const my = (n.y + (j - 1) / cells) / scale, lat = mercLat(my) * RAD, sp = Math.sin(lat), cp = Math.cos(lat)
      for (let i = 0; i < w; i++) {
        const k = 2 * F.R / (1 + F.s0 * sp + F.c0 * cp * cd[i]), x = k * cp * sd[i], z = -k * (F.c0 * sp - F.s0 * cp * cd[i])
        let h = Math.max(0, sample(d, mxs[i], my))
        if (flat.length) h = level(flat, x, z, h)
        const q = j * w + i
        xs[q] = x
        zs[q] = z
        hs[q] = h
      }
    }
    const pos = new Float32Array(L.count * 3), nor = new Int8Array(L.count * 3)
    let lo = Infinity, hi = -Infinity
    for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
      const q = (j + 1) * w + i + 1, v = (j * m + i) * 3, h = hs[q]
      pos[v] = xs[q] - n.cx
      pos[v + 1] = h
      pos[v + 2] = zs[q] - n.cz
      if (h < lo) lo = h
      if (h > hi) hi = h
      const gx = (hs[q + 1] - hs[q - 1]) / (xs[q + 1] - xs[q - 1]), gz = (hs[q + w] - hs[q - w]) / (zs[q + w] - zs[q - w]), s = 127 / Math.sqrt(gx * gx + gz * gz + 1)
      nor[v] = -gx * s
      nor[v + 1] = s
      nor[v + 2] = -gz * s
    }
    const drop = Math.max(25, n.size * 0.07)
    L.edge.forEach((src, k) => {
      const v = (m * m + k) * 3, s = src * 3
      pos[v] = pos[s]
      pos[v + 1] = pos[s + 1] - drop
      pos[v + 2] = pos[s + 2]
      nor[v] = nor[s]
      nor[v + 1] = nor[s + 1]
      nor[v + 2] = nor[s + 2]
    })
    const geo = new T.BufferGeometry()
    geo.setIndex(L.index)
    geo.setAttribute('position', new T.BufferAttribute(pos, 3))
    geo.setAttribute('normal', new T.BufferAttribute(nor, 3, true))
    geo.setAttribute('uv', L.uv)
    n.lo = lo
    n.hi = hi
    n.r = Math.hypot(n.size * 0.72, (hi - lo) / 2 + drop)
    return geo
  }

  function paint(n) {
    const sx = ((n.cx % 1920) + 1920) % 1920, sz = ((n.cz % 1920) + 1920) % 1920, list = []
    if (n.z >= 12) for (const p of active) {
      if (!p.ready || n.cx + n.half < p.x0 || n.cx - n.half > p.x1 || n.cz + n.half < p.z0 || n.cz - n.half > p.z1) continue
      for (const s of p.strips) {
        const m = s.half + 12
        if (s.paved && Math.min(s.ax, s.bx) - m < n.cx + n.half && Math.max(s.ax, s.bx) + m > n.cx - n.half && Math.min(s.az, s.bz) - m < n.cz + n.half && Math.max(s.az, s.bz) + m > n.cz - n.half) list.push(s)
      }
    }
    n.strips = list.length
    return list.length ? fieldMaterial(shared, n.tex, sx, sz, list.slice(0, 4), n.cx, n.cz) : surfaceMaterial(shared, n.tex, sx, sz)
  }

  function finish(item) {
    const {n, bmp, d} = item
    if (n.dead || disposed) { bmp.close(); return }
    n.dem = d
    const tex = new T.Texture(bmp)
    tex.colorSpace = T.SRGBColorSpace
    tex.flipY = false
    tex.anisotropy = anisotropy
    tex.minFilter = T.LinearMipmapLinearFilter
    tex.onUpdate = () => bmp.close()
    tex.needsUpdate = true
    n.tex = tex
    n.material = paint(n)
    n.mesh = new T.Mesh(shape(n), n.material)
    n.mesh.position.set(n.cx, 0, n.cz)
    n.mesh.frustumCulled = false
    n.mesh.matrixAutoUpdate = false
    n.mesh.updateMatrix()
    n.mesh.visible = false
    group.add(n.mesh)
    n.state = 2
    count++
  }

  function load(n) {
    n.state = 1
    loading++
    const zd = Math.max(0, Math.min(DEMZ, n.z - 3)), s = n.z - zd
    Promise.all([fetchImage(n.z, n.x, n.y), dem(zd, n.x >> s, n.y >> s)]).then(([bmp, d]) => {
      loading--
      if (n.dead || disposed) { bmp?.close(); return }
      if (!bmp) { n.state = 3; if (n.parent) n.parent.top = true; return }
      ready.push({n, bmp, d})
    }, () => {
      loading--
      n.state = 0
      n.tries++
      n.retry = performance.now() + Math.min(30000, 1200 * 2 ** n.tries)
    })
  }

  function drop(n) {
    n.dead = true
    if (n.kids) { n.kids.forEach(drop); n.kids = null }
    if (n.state === 2) {
      group.remove(n.mesh)
      n.mesh.geometry.dispose()
      n.material.dispose()
      n.tex.dispose()
      n.tex.image?.close?.()
      n.mesh = n.tex = n.material = null
      count--
    }
    n.state = 0
  }

  function range(n, cam) {
    const dx = Math.max(Math.abs(cam.x - n.cx) - n.half, 0), dz = Math.max(Math.abs(cam.z - n.cz) - n.half, 0)
    const dy = cam.y < n.lo ? n.lo - cam.y : cam.y > n.hi ? cam.y - n.hi : 0
    return Math.sqrt(dx * dx + dy * dy + dz * dz)
  }

  function visit(n, cam, show) {
    n.used = frame
    const d = range(n, cam), ox = n.cx - cam.x, oz = n.cz - cam.z, flat = Math.sqrt(ox * ox + oz * oz)
    const behind = flat > n.size * 0.85 && ox * look.x + oz * look.z < flat * 0.42
    const reach = (behind ? BACK : FRONT) * n.size * (n.split ? 1.12 : 1)
    n.split = n.z < deepest && !n.top && d < reach
    if (n.split) {
      if (!n.kids) n.kids = [make(n.z + 1, n.x * 2, n.y * 2, n), make(n.z + 1, n.x * 2 + 1, n.y * 2, n), make(n.z + 1, n.x * 2, n.y * 2 + 1, n), make(n.z + 1, n.x * 2 + 1, n.y * 2 + 1, n)]
      let all = true
      for (const k of n.kids) {
        k.used = frame
        if (k.state === 2) continue
        all = false
        if (k.state === 0) { k.pri = d / n.size + (behind ? 1.5 : 0) + (show ? 0 : 0.4); wanted.push(k) }
      }
      if (all && !n.top && show) { for (const k of n.kids) visit(k, cam, true); return }
      for (const k of n.kids) if (k.state !== 3) visit(k, cam, false)
    }
    if (show && n.state === 2) shown.push(n)
  }

  function prune(n, age) {
    if (!n.kids) return
    if (n.kids.every(k => frame - k.used > age)) { n.kids.forEach(drop); n.kids = null; return }
    n.kids.forEach(k => prune(k, age))
  }

  function tick(cam, focus, speed = 0, budget = 5) {
    if (disposed) return
    frame++
    const now = performance.now()
    shared.clock.value = now / 1000 % 4000
    if (now - padScan > 1500) { padScan = now; scan(focus.x, focus.z) }
    F.geo(focus.x, focus.z, g)
    const here = Math.max(0.15, Math.cos(g.lat * RAD)), fx = Math.floor(mercX(g.lon) * 4096), fy = Math.floor(mercY(g.lat) * 4096)
    deepest = T.MathUtils.clamp(Math.floor(Math.log2(CIRCLE * here * 2 * FRONT / (Math.max(speed, 55) * 6))), 14, DEEP)

    F.geo(cam.position.x, cam.position.z, g)
    const scale = 2 ** ROOT, mx = mercX(g.lon), my = mercY(g.lat), span = REACH / (CIRCLE * Math.max(0.15, Math.cos(g.lat * RAD)))
    for (let x = Math.floor((mx - span) * scale); x <= Math.floor((mx + span) * scale); x++) for (let y = Math.max(0, Math.floor((my - span) * scale)); y <= Math.min(scale - 1, Math.floor((my + span) * scale)); y++) {
      const key = x + '/' + y
      if (!roots.has(key)) roots.set(key, make(ROOT, x, y, null))
    }
    cam.getWorldDirection(look)
    look.y = 0
    look.normalize()
    wanted = []
    previous = shown
    shown = []
    for (const [key, n] of roots) {
      if (range(n, cam.position) > REACH * 1.3) { drop(n); roots.delete(key); continue }
      if (n.state === 0 && now >= n.retry) { n.pri = -1; wanted.push(n) }
      visit(n, cam.position, n.state === 2)
    }
    wanted.sort((a, b) => a.pri - b.pri)
    for (const n of wanted) {
      if (loading >= 10) break
      if (n.state === 0 && now >= n.retry) load(n)
    }
    dem(DEMZ, fx, fy).catch(() => {})
    if (frame > 90) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) dem(DEMZ, fx + i, fy + j).catch(() => {})
    const start = performance.now()
    let built = 0
    while (ready.length && (built < 2 || performance.now() - start < budget)) { finish(ready.shift()); built++ }
    while (stale.length && performance.now() - start < budget) {
      const n = stale.shift()
      n.stale = false
      if (n.state !== 2) continue
      n.mesh.geometry.dispose()
      n.mesh.geometry = shape(n)
      n.material.dispose()
      n.mesh.material = n.material = paint(n)
    }
    matrix.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
    frustum.setFromProjectionMatrix(matrix)
    for (const n of previous) if (n.mesh) n.mesh.visible = false
    focusDepth = 0
    for (const n of shown) {
      const dx = n.cx - cam.position.x, dz = n.cz - cam.position.z
      ball.center.set(n.cx, (n.lo + n.hi) / 2 - (dx * dx + dz * dz) * shared.curve.value, n.cz)
      ball.radius = n.r
      n.mesh.visible = frustum.intersectsSphere(ball)
      if (Math.abs(focus.x - n.cx) <= n.half && Math.abs(focus.z - n.cz) <= n.half) focusDepth = n.z
    }
    if (frame % 90 === 0) {
      const age = count > BUDGET ? 120 : count > BUDGET * 0.8 ? 600 : 2400
      roots.forEach(n => prune(n, age))
      if (dems.size > 110) for (const [key, e] of dems) if (e.data && frame - e.used > 2400 && e !== last) dems.delete(key)
    }
  }

  let home = null
  if (spot.airport) home = field(spot.airport)

  const timing = {}
  async function prepare(view, wait = 14000) {
    const t0 = performance.now(), goal = view.ground ? 15 : 13, cam = new T.PerspectiveCamera(60, 1.6, 1, 900000)
    cam.position.set(view.x, 4000, view.z)
    cam.updateMatrixWorld()
    tick(cam, view, 0, 30)
    if (home) await home.promise
    timing.pad = Math.round(performance.now() - t0)
    for (;;) {
      if (disposed) return
      const y = (view.y ?? height(view.x, view.z)) + 40
      cam.position.set(view.x - Math.sin(view.heading || 0) * 60, y, view.z + Math.cos(view.heading || 0) * 60)
      cam.rotation.set(-0.2, -(view.heading || 0), 0, 'YXZ')
      cam.updateMatrixWorld()
      tick(cam, view, 0, 30)
      const rooted = [...roots.values()].some(n => n.state === 2)
      if (rooted && !timing.root) timing.root = Math.round(performance.now() - t0)
      timing.depth = focusDepth
      timing.done = Math.round(performance.now() - t0)
      if (rooted && focusDepth >= Math.min(goal, deepest)) break
      if (performance.now() - t0 > wait) { if (!rooted) throw Error('terrain unavailable'); break }
      await new Promise(r => setTimeout(r, 50))
    }
    await dem(DEMZ, ...(() => { F.geo(view.x, view.z, g); return [Math.floor(mercX(g.lon) * 4096), Math.floor(mercY(g.lat) * 4096)] })()).catch(() => {})
  }

  function dispose() {
    disposed = true
    abort.abort()
    roots.forEach(drop)
    roots.clear()
    for (const item of ready) item.bmp.close()
    ready = []
    scene.remove(group)
    dems.clear()
  }

  return {
    frame: F, group, shared, height, surface, raw, tick, prepare, dispose, field,
    need(x, z) { F.geo(x, z, g); return dem(DEMZ, Math.floor(mercX(g.lon) * 4096), Math.floor(mercY(g.lat) * 4096)) },
    get pads() { return active },
    get home() { return home },
    get shown() { return shown },
    timing,
    get stats() { return {shown: shown.length, visible: shown.filter(n => n.mesh.visible).length, tiles: count, loading, queued: wanted.length, depth: focusDepth, deepest, fetched, dems: dems.size} },
    show() { scene.add(group) }
  }
}
