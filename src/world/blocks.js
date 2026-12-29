import earcut from 'three/src/extras/lib/earcut.js'
import {frame, mercLat} from './geo.js'
import {decode, area} from './mvt.js'

const IMAGERY = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/'
const WANT = new Set(['building'])
const WALLS = [[226, 218, 203], [205, 199, 190], [214, 198, 172], [190, 183, 174], [224, 208, 192], [200, 205, 208]]

function hash(a, b) {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263)
  h = Math.imul(h ^ h >>> 13, 1274126177)
  return ((h ^ h >>> 16) >>> 0) / 4294967296
}

async function photo(z, x, y) {
  if (typeof OffscreenCanvas === 'undefined') return null
  try {
    const canvas = new OffscreenCanvas(512, 512), pen = canvas.getContext('2d', {willReadFrequently: true})
    const parts = await Promise.all([0, 1, 2, 3].map(async k => {
      const r = await fetch(IMAGERY + (z + 1) + '/' + (y * 2 + (k >> 1)) + '/' + (x * 2 + (k & 1)))
      if (!r.ok) throw Error('imagery')
      const blob = await r.blob()
      if (blob.size === 2521) throw Error('blank')
      return createImageBitmap(blob)
    }))
    parts.forEach((bmp, k) => { pen.drawImage(bmp, (k & 1) * 256, (k >> 1) * 256); bmp.close() })
    return pen.getImageData(0, 0, 512, 512).data
  } catch (e) {
    return null
  }
}

function clip(ring, E) {
  let lo = Infinity, hi = -Infinity
  for (let i = 0; i < ring.length; i++) { if (ring[i] < lo) lo = ring[i]; if (ring[i] > hi) hi = ring[i] }
  if (lo >= 0 && hi <= E) return ring
  let pts = ring
  for (let side = 0; side < 4 && pts.length; side++) {
    const out = [], n = pts.length, axis = side >> 1, lim = side & 1 ? E : 0, sign = side & 1 ? -1 : 1
    let px = pts[n - 2], py = pts[n - 1], pin = sign * ((axis ? py : px) - lim) >= 0
    for (let i = 0; i < n; i += 2) {
      const x = pts[i], y = pts[i + 1], inside = sign * ((axis ? y : x) - lim) >= 0
      if (inside !== pin) {
        const t = (lim - (axis ? py : px)) / ((axis ? y : x) - (axis ? py : px))
        out.push(axis ? px + (x - px) * t : lim, axis ? lim : py + (y - py) * t)
      }
      if (inside) out.push(x, y)
      px = x; py = y; pin = inside
    }
    pts = out
  }
  const out = []
  for (let i = 0; i < pts.length; i += 2) {
    const j = (i + pts.length - 2) % pts.length
    if (Math.abs(pts[i] - pts[j]) > 0.01 || Math.abs(pts[i + 1] - pts[j + 1]) > 0.01) out.push(pts[i], pts[i + 1])
  }
  out.cut = true
  return out
}

export async function build(job) {
  const {z, x, y, n} = job, scale = 2 ** z, F = frame(job.lat, job.lon), spot = {x: 0, z: 0}
  const [res, img] = await Promise.all([fetch(job.url), photo(z, x, y)])
  F.local(mercLat((y + 0.5) / scale), (x + 0.5) / scale * 360 - 180, spot)
  const cx = spot.x, cz = spot.z
  const empty = {cx, cz, count: 0, transfer: []}
  if (res.status === 404 || res.status === 204) return empty
  if (!res.ok) throw Error('vector ' + res.status)
  const layer = decode(await res.arrayBuffer(), WANT).building
  if (!layer) return empty
  const E = layer.extent, grid = job.grid
  const lift = (u, v) => {
    const gx = Math.min(Math.max(u, 0), 1) * (n - 1), gy = Math.min(Math.max(v, 0), 1) * (n - 1)
    const i = Math.min(n - 2, Math.floor(gx)), j = Math.min(n - 2, Math.floor(gy)), fx = gx - i, fy = gy - j, k = j * n + i
    return (grid[k] * (1 - fx) + grid[k + 1] * fx) * (1 - fy) + (grid[k + n] * (1 - fx) + grid[k + n + 1] * fx) * fy
  }
  const tone = (u, v, out) => {
    const k = (Math.min(511, Math.max(0, Math.floor(v * 512))) * 512 + Math.min(511, Math.max(0, Math.floor(u * 512)))) * 4
    out[0] += img[k]; out[1] += img[k + 1]; out[2] += img[k + 2]
  }

  const polys = []
  let cur = null
  for (const f of layer.features) {
    if (f.type !== 3) continue
    const tall = Number(f.props.render_height), low = Math.max(0, Number(f.props.render_min_height) || 0), known = tall > 0 && tall !== 5
    cur = null
    for (const ring of f.rings) {
      const a = area(ring)
      if (a > 0) {
        cur = null
        const c = clip(ring, E)
        if (c.length >= 6) polys.push(cur = {rings: [c], tall, low, known})
      } else if (a < 0 && cur) {
        const c = clip(ring, E)
        if (c.length >= 6) cur.rings.push(c)
      }
    }
  }

  let total = 0
  const list = []
  for (const p of polys) {
    const outer = p.rings[0], m = outer.length / 2
    let sx = 0, sy = 0, bx = 0, by = 0, bn = 0, verts = 0
    for (let i = 0; i < outer.length; i += 2) {
      sx += outer[i]; sy += outer[i + 1]
      if (outer[i] === 0 || outer[i] === E || outer[i + 1] === 0 || outer[i + 1] === E) { bx += outer[i]; by += outer[i + 1]; bn++ }
    }
    const ux = sx / m / E, uy = sy / m / E
    p.local = p.rings.map(r => {
      const out = new Float32Array(r.length)
      for (let i = 0; i < r.length; i += 2) {
        F.local(mercLat((y + r[i + 1] / E) / scale), (x + r[i] / E) / scale * 360 - 180, spot)
        out[i] = spot.x - cx
        out[i + 1] = spot.z - cz
      }
      verts += r.length / 2
      return out
    })
    let size = 0
    p.local.forEach((r, k) => {
      let a = 0
      for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length; a += r[i] * r[j + 1] - r[j] * r[i + 1] }
      size += (k ? -1 : 1) * Math.abs(a / 2)
    })
    if (size < 14) continue
    const edge = outer.cut && bn > 0
    const kx = Math.round(x * E + (edge ? bx / bn : sx / m)) >> (edge ? 3 : 0), ky = Math.round(y * E + (edge ? by / bn : sy / m)) >> (edge ? 3 : 0)
    const r1 = hash(kx, ky), r2 = hash(ky + 71, kx - 13), r3 = hash(kx + 977, ky + 331)
    let top = p.tall, base = p.low
    if (!p.known) {
      base = 0
      if (edge) top = 6.4 + 6.4 * Math.floor(r1 * 2)
      else if (size < 40) top = 3 + 2 * r1
      else if (size < 150) top = 3.2 * (1 + Math.floor(r1 * 3)) + 0.6
      else if (size < 600) top = 3.2 * (2 + Math.floor(r1 * 4)) + 0.6
      else if (size < 2500) top = 7 + 9 * r1
      else top = 8 + 8 * r1
    }
    top = Math.min(top, 420)
    if (!(top - base > 1.5)) continue
    const roof = [0, 0, 0]
    if (img) {
      let c = 1
      tone(edge ? bx / bn / E : ux, edge ? by / bn / E : uy, roof)
      if (!edge) for (let i = 0, step = Math.max(2, Math.floor(m / 6) * 2); i < outer.length; i += step) { tone((ux + outer[i] / E) / 2, (uy + outer[i + 1] / E) / 2, roof); c++ }
      roof[0] /= c; roof[1] /= c; roof[2] /= c
      const lum = roof[0] * 0.3 + roof[1] * 0.59 + roof[2] * 0.11, k = lum < 58 ? 58 / Math.max(lum, 12) : 1
      roof[0] *= k; roof[1] *= k; roof[2] *= k
    } else {
      const v = 128 + 60 * r2
      roof[0] = v; roof[1] = v * 0.97; roof[2] = v * 0.93
    }
    const pal = WALLS[Math.floor(r2 * WALLS.length)], k = 0.86 + 0.22 * r3
    p.roof = roof
    p.wall = [(pal[0] * 0.62 + roof[0] * 0.38) * k, (pal[1] * 0.62 + roof[1] * 0.38) * k, (pal[2] * 0.62 + roof[2] * 0.38) * k]
    p.seed = Math.floor(r3 * 255)
    p.top = top
    p.base = base
    p.size = size
    p.ground = lift(ux, uy)
    p.skirt = base > 0 ? 0 : Math.min(14, Math.max(2, Math.sqrt(size) * 0.14))
    p.weight = size * Math.max(top - base, 4)
    p.verts = verts * 5
    list.push(p)
  }
  list.sort((a, b) => b.weight - a.weight)
  let keep = 0
  for (const p of list) { if (total + p.verts > job.budget) break; total += p.verts; keep++ }
  list.length = keep
  if (!keep) return empty

  const position = new Float32Array(total * 3), ground = new Float32Array(total), normal = new Int8Array(total * 3), tint = new Uint8Array(total * 4), run = new Float32Array(total)
  const index = [], ends = new Uint32Array(keep), boxes = new Float32Array(keep * 8), rings = []
  let v = 0, lowest = Infinity, highest = -Infinity
  const put = (px, py, pz, g, nx, ny, nz, c, seed, u) => {
    position[v * 3] = px; position[v * 3 + 1] = py; position[v * 3 + 2] = pz
    ground[v] = g
    normal[v * 3] = nx; normal[v * 3 + 1] = ny; normal[v * 3 + 2] = nz
    tint[v * 4] = c[0]; tint[v * 4 + 1] = c[1]; tint[v * 4 + 2] = c[2]; tint[v * 4 + 3] = seed
    run[v] = u
    return v++
  }
  list.forEach((p, at) => {
    const flat = [], holes = []
    p.local.forEach((r, k) => { if (k) holes.push(flat.length / 2); for (let i = 0; i < r.length; i++) flat.push(r[i]) })
    const first = v, tris = earcut(flat, holes.length ? holes : null, 2)
    for (let i = 0; i < flat.length; i += 2) put(flat[i], p.top, flat[i + 1], p.ground, 0, 127, 0, p.roof, p.seed, 0)
    for (let i = 0; i < tris.length; i += 3) {
      const a = tris[i], b = tris[i + 1], c = tris[i + 2]
      const s = (flat[b * 2] - flat[a * 2]) * (flat[c * 2 + 1] - flat[a * 2 + 1]) - (flat[b * 2 + 1] - flat[a * 2 + 1]) * (flat[c * 2] - flat[a * 2])
      if (s > 0) index.push(first + a, first + c, first + b)
      else index.push(first + a, first + b, first + c)
    }
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity
    p.local.forEach((r, k) => {
      const src = p.rings[k]
      let along = 0
      for (let i = 0; i < r.length; i += 2) {
        const j = (i + 2) % r.length, ax = r[i], az = r[i + 1], bx = r[j], bz = r[j + 1], dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz)
        if (!k) { if (ax < x0) x0 = ax; if (ax > x1) x1 = ax; if (az < z0) z0 = az; if (az > z1) z1 = az }
        if (len < 0.05) continue
        const wall = src.cut && (src[i] === src[j] && (src[i] === 0 || src[i] === E) || src[i + 1] === src[j + 1] && (src[i + 1] === 0 || src[i + 1] === E))
        if (!wall) {
          const nx = Math.round(dz / len * 127), nz = Math.round(-dx / len * 127), bottom = p.base - p.skirt
          const A = put(ax, bottom, az, p.ground, nx, 0, nz, p.wall, p.seed, along), B = put(bx, bottom, bz, p.ground, nx, 0, nz, p.wall, p.seed, along + len)
          const C = put(bx, p.top, bz, p.ground, nx, 0, nz, p.wall, p.seed, along + len), D = put(ax, p.top, az, p.ground, nx, 0, nz, p.wall, p.seed, along)
          index.push(A, C, B, A, D, C)
        }
        along += len
      }
    })
    ends[at] = index.length
    const o = at * 8, outer = p.local[0]
    boxes[o] = x0; boxes[o + 1] = z0; boxes[o + 2] = x1; boxes[o + 3] = z1
    boxes[o + 4] = p.ground + p.top; boxes[o + 5] = rings.length; boxes[o + 6] = outer.length; boxes[o + 7] = p.ground + p.base - 3
    for (let i = 0; i < outer.length; i++) rings.push(outer[i])
    if (p.ground - p.skirt < lowest) lowest = p.ground - p.skirt
    if (p.ground + p.top > highest) highest = p.ground + p.top
  })
  const out = {
    cx, cz, count: keep, used: v, position, ground, normal, tint, run, ends, boxes,
    index: new Uint32Array(index), rings: new Float32Array(rings), low: lowest, high: highest
  }
  out.transfer = [position.buffer, ground.buffer, normal.buffer, tint.buffer, run.buffer, ends.buffer, boxes.buffer, out.index.buffer, out.rings.buffer]
  return out
}
