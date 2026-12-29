import {decode} from './mvt.js'
import {mercX, mercY, mercLat} from './geo.js'

const META = 'https://tiles.openfreemap.org/planet', RAD = Math.PI / 180, WANT = new Set(['aeroway'])
let template = null

export function source() {
  if (!template) {
    template = fetch(META).then(r => { if (!r.ok) throw Error('tiles ' + r.status); return r.json() }).then(j => j.tiles[0])
    template.catch(() => { template = null })
  }
  return template
}

export async function vector(z, x, y, want, signal) {
  const url = (await source()).replace('{z}', z).replace('{x}', x).replace('{y}', y)
  const r = await fetch(url, {signal})
  if (r.status === 404 || r.status === 204) return {}
  if (!r.ok) throw Error('vector ' + r.status)
  return decode(await r.arrayBuffer(), want)
}

const tidy = s => String(s || '').toUpperCase().trim().replace(/^0+(?=\d)/, '')
const bare = s => tidy(s).replace(/[LRC]$/, '')

async function match(row) {
  const Z = 13, n = 2 ** Z, lat0 = row[5], lon0 = row[6], ky = 111195, kx = ky * Math.cos(lat0 * RAD)
  const runs = row[10].map(r => {
    const ax = (r[2] - lon0) * kx, ay = (r[1] - lat0) * ky, bx = (r[5] - lon0) * kx, by = (r[4] - lat0) * ky, len = Math.hypot(bx - ax, by - ay)
    return {r, ax, ay, ux: (bx - ax) / len, uy: (by - ay) / len, len, a: tidy(r[0]), b: tidy(r[3])}
  })
  const got = new Set(), segs = []
  async function pull(points) {
    const jobs = []
    for (const [x, y] of points) {
      const tx = Math.floor(mercX(lon0 + x / kx) * n), ty = Math.floor(mercY(lat0 + y / ky) * n), id = tx + '/' + ty
      if (got.has(id)) continue
      got.add(id)
      jobs.push(vector(Z, tx, ty, WANT).then(d => {
        const layer = d.aeroway
        if (!layer) return
        for (const f of layer.features) {
          if (f.props.class !== 'runway' || f.type !== 2) continue
          for (const ring of f.rings) {
            const pts = []
            for (let i = 0; i < ring.length; i += 2) pts.push(((tx + ring[i] / layer.extent) / n * 360 - 180 - lon0) * kx, (mercLat((ty + ring[i + 1] / layer.extent) / n) - lat0) * ky)
            for (let i = 0; i + 3 < pts.length; i += 2) segs.push({x0: pts[i], y0: pts[i + 1], x1: pts[i + 2], y1: pts[i + 3], ref: f.props.ref || '', used: false})
          }
        }
      }))
    }
    await Promise.all(jobs)
    return jobs.length
  }
  const spread = (q, lo, hi) => {
    const out = []
    for (let t = lo; t < hi + 700; t += 700) for (const o of [-160, 0, 160]) out.push([q.ax + q.ux * Math.min(t, hi) - q.uy * o, q.ay + q.uy * Math.min(t, hi) + q.ux * o])
    return out
  }
  await pull(runs.flatMap(q => spread(q, -Math.max(700, q.len * 0.25), q.len + Math.max(700, q.len * 0.25))))

  function groups(q) {
    const cand = []
    for (const s of segs) {
      const dx = s.x1 - s.x0, dy = s.y1 - s.y0, sl = Math.hypot(dx, dy)
      if (s.used || sl < 15 || Math.abs(dx * q.ux + dy * q.uy) < sl * 0.9962) continue
      const a0 = (s.x0 - q.ax) * q.ux + (s.y0 - q.ay) * q.uy, c0 = (s.y0 - q.ay) * q.ux - (s.x0 - q.ax) * q.uy
      const a1 = (s.x1 - q.ax) * q.ux + (s.y1 - q.ay) * q.uy, c1 = (s.y1 - q.ay) * q.ux - (s.x1 - q.ax) * q.uy
      if (Math.abs(c0 + (c1 - c0) * (q.len / 2 - a0) / (a1 - a0)) > 220 || Math.max(a0, a1) < -900 || Math.min(a0, a1) > q.len + 900) continue
      cand.push({s, a0, c0, a1, c1, sl})
    }
    cand.sort((a, b) => b.sl - a.sl)
    const out = []
    for (const c of cand) {
      let g = out.find(g => Math.abs(g.c0 + g.k * (c.a0 - g.a0) - c.c0) < 10 && Math.abs(g.c0 + g.k * (c.a1 - g.a0) - c.c1) < 10)
      if (!g) out.push(g = {a0: c.a0, c0: c.c0, k: (c.c1 - c.c0) / (c.a1 - c.a0), list: []})
      g.list.push(c)
    }
    for (const g of out) {
      let n = 0, sa = 0, sc = 0, saa = 0, sac = 0
      g.lo = Infinity; g.hi = -Infinity; g.exact = false; g.near = false; g.named = false
      for (const c of g.list) {
        for (const [a, v] of [[c.a0, c.c0], [c.a1, c.c1]]) { n++; sa += a; sc += v; saa += a * a; sac += a * v; if (a < g.lo) g.lo = a; if (a > g.hi) g.hi = a }
        const ref = c.s.ref.split('/').map(tidy)
        if (ref.length === 2) {
          g.named = true
          if (ref.includes(q.a) && ref.includes(q.b)) g.exact = true
          else if (ref.map(bare).includes(bare(q.a)) && ref.map(bare).includes(bare(q.b))) g.near = true
        }
      }
      const det = n * saa - sa * sa
      g.beta = det > 1 ? (n * sac - sa * sc) / det : 0
      g.alpha = (sc - g.beta * sa) / n
      g.cover = g.hi - g.lo
      g.off = Math.abs(g.alpha + g.beta * q.len / 2)
      g.score = (g.exact ? 60 : g.near ? 30 : g.named ? 0 : 10) - g.off + 100 * Math.min(1, g.cover / q.len)
    }
    return out.filter(g => g.cover > q.len * 0.55 && g.cover < q.len * 1.6 + 300).sort((a, b) => b.score - a.score)
  }

  let picks = []
  for (let round = 0; round < 3; round++) {
    for (const s of segs) s.used = false
    picks = runs.map(() => null)
    for (;;) {
      let best = null, at = -1
      runs.forEach((q, i) => {
        if (picks[i]) return
        const g = groups(q)[0]
        if (g && (!best || g.score > best.score)) { best = g; at = i }
      })
      if (!best) break
      for (const c of best.list) c.s.used = true
      picks[at] = best
    }
    const more = []
    runs.forEach((q, i) => {
      const g = picks[i]
      if (g) for (const a of [g.lo - 60, g.hi + 60]) more.push([q.ax + q.ux * a - q.uy * (g.alpha + g.beta * a), q.ay + q.uy * a + q.ux * (g.alpha + g.beta * a)])
    })
    if (!(await pull(more))) break
  }

  return runs.map((q, i) => {
    const g = picks[i], r = q.r
    if (!g) return r
    const at = a => {
      const c = g.alpha + g.beta * a
      return [lat0 + (q.ay + q.uy * a + q.ux * c) / ky, lon0 + (q.ax + q.ux * a - q.uy * c) / kx]
    }
    const le = at(g.lo), he = at(g.hi)
    const same = Math.abs(g.cover - q.len) < 80
    return [r[0], le[0], le[1], r[3], he[0], he[1], r[6], r[7], r[8], same ? r[9] : 0, same ? r[10] : 0]
  })
}

const done = new Map()
export function refine(row) {
  let p = done.get(row[0])
  if (!p) {
    let timer
    p = Promise.race([match(row), new Promise((_, no) => { timer = setTimeout(no, 4000, Error('slow')) })]).finally(() => clearTimeout(timer))
    p = p.catch(() => { done.delete(row[0]); return row[10] })
    done.set(row[0], p)
  }
  return p
}
