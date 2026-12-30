import * as T from 'three'

const BANDS = [0xff7616, 0xffffff, 0x118b42]

export function kit() {
  const jet = new T.Group(), flames = [], paints = new Map(), flats = new Map()
  const paint = c => {
    if (c.isMaterial) return c
    let m = paints.get(c)
    if (!m) { m = new T.MeshStandardMaterial({color: c, metalness: .57, roughness: .34, side: T.DoubleSide}); paints.set(c, m) }
    return m
  }
  const flat = c => {
    let m = flats.get(c)
    if (!m) { m = new T.MeshBasicMaterial({color: c, side: T.DoubleSide}); flats.set(c, m) }
    return m
  }
  const glass = (hex = 0x18334c) => new T.MeshPhysicalMaterial({color: hex, roughness: .12, metalness: .65, clearcoat: 1, envMapIntensity: 1.8})

  function mesh(geo, c, x = 0, y = 0, z = 0) {
    const o = new T.Mesh(geo, paint(c))
    o.position.set(x, y, z)
    jet.add(o)
    return o
  }

  function tube(rows, c, x = 0, p = 1, n = 32) {
    const v = [], f = []
    rows.forEach(([z, w, lo, hi], j) => {
      for (let i = 0; i < n; i++) {
        const a = 2 * Math.PI * i / n, cs = Math.cos(a), sn = Math.sin(a)
        v.push(x + w * Math.sign(cs) * Math.pow(Math.abs(cs), p), (lo + hi + (hi - lo) * Math.sign(sn) * Math.pow(Math.abs(sn), p)) / 2, z)
        if (j) { const k = j * n + i, l = j * n + (i + 1) % n; f.push(k - n, l - n, k, l - n, l, k) }
      }
    })
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(v, 3))
    g.setIndex(f)
    g.computeVertexNormals()
    return mesh(g, c)
  }

  function blade(secs, c) {
    const n = 9, ring = 2 * n - 2, v = [], f = []
    secs.forEach(([x, le, te, t, y = 0], j) => {
      for (let i = 0; i < ring; i++) {
        const top = i < n, u = top ? i / (n - 1) : (ring - i) / (n - 1), th = t * 1.08 * Math.sin(Math.PI * Math.pow(u, .68))
        v.push(x, y + (top ? .5 : -.5) * th, le + (te - le) * u)
        if (j) { const k = j * ring + i, l = j * ring + (i + 1) % ring; f.push(k - ring, l - ring, k, l - ring, l, k) }
      }
    })
    for (const j of [0, secs.length - 1]) { const b = j * ring; for (let i = 1; i < ring - 1; i++) f.push(b, b + i, b + i + 1) }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(v, 3))
    g.setIndex(f)
    g.computeVertexNormals()
    return mesh(g, c)
  }

  function wings(secs, c, y = 0, dihedral = 0) {
    for (const s of [-1, 1]) {
      const o = blade(secs.map(([x, le, te, t, h = 0]) => [s * x, le, te, t, h]), c)
      o.position.y = y
      o.rotation.z = s * dihedral
    }
    return (x, z) => {
      let a = secs[0], b = secs[secs.length - 1]
      for (let i = 1; i < secs.length; i++) if (x <= secs[i][0]) { a = secs[i - 1]; b = secs[i]; break }
      const k = Math.min(1, Math.max(0, (x - a[0]) / Math.max(1e-6, b[0] - a[0]))), le = a[1] + (b[1] - a[1]) * k, te = a[2] + (b[2] - a[2]) * k
      const t = a[3] + (b[3] - a[3]) * k, h = (a[4] || 0) + ((b[4] || 0) - (a[4] || 0)) * k, u = Math.min(1, Math.max(0, (z - le) / Math.max(1e-6, te - le)))
      return y + x * Math.sin(dihedral) + (h + .54 * t * Math.sin(Math.PI * Math.pow(u, .68))) * Math.cos(dihedral)
    }
  }

  function fin(secs, c, x, y, cant = 0) {
    const o = blade(secs, c)
    o.position.set(x, y, 0)
    o.rotation.z = Math.PI / 2 - cant
    return o
  }

  function slab(points, y, thickness, c, vertical = false) {
    const g = new T.ExtrudeGeometry(new T.Shape(points.map(v => new T.Vector2(...v))), {depth: thickness, bevelEnabled: false})
    if (vertical) { g.rotateY(-Math.PI / 2); g.translate(y, 0, 0) } else { g.rotateX(Math.PI / 2); g.translate(0, y, 0) }
    return mesh(g, c)
  }

  function rod(a, b, r, c, r2 = r) {
    const from = new T.Vector3(...a), to = new T.Vector3(...b), o = mesh(new T.CylinderGeometry(r2, r, from.distanceTo(to), 12), c, ...from.clone().lerp(to, .5))
    o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), to.sub(from).normalize())
    return o
  }

  function seam(path, c = 0x233547) {
    jet.add(new T.Line(new T.BufferGeometry().setFromPoints(path.map(p => new T.Vector3(...p))), new T.LineBasicMaterial({color: c, transparent: true, opacity: .7})))
  }

  function roundel(x, y, z, r, tilt = 0) {
    return BANDS.map((c, j) => {
      const o = new T.Mesh(new T.CircleGeometry(r * [1, .667, .34][j], 36), flat(c))
      o.position.set(x, y + .012 + j * .004, z)
      o.rotation.set(-Math.PI / 2, 0, tilt, 'ZYX')
      jet.add(o)
      return o
    })
  }

  function badge(x, y, z, r) {
    BANDS.forEach((c, j) => {
      const o = new T.Mesh(new T.CircleGeometry(r * [1, .667, .34][j], 32), flat(c))
      o.position.set(x + Math.sign(x) * j * .004, y, z)
      o.rotation.y = Math.sign(x) * Math.PI / 2
      jet.add(o)
    })
  }

  function flash(x, y, z, h, len, thick, cant = 0) {
    BANDS.forEach((c, j) => {
      const up = h - (j + .5) * .13, o = new T.Mesh(new T.BoxGeometry(thick, .13, len), flat(c))
      o.position.set(x + Math.sin(cant) * up, y + Math.cos(cant) * up, z)
      o.rotation.z = -cant
      jet.add(o)
    })
  }

  function lamp(x, y, z, hex, r = .05) {
    const o = new T.Mesh(new T.SphereGeometry(r, 10, 6), new T.MeshBasicMaterial({color: hex}))
    o.position.set(x, y, z)
    jet.add(o)
    return o
  }

  function burner(x, y, z, r) {
    const f = new T.Mesh(new T.ConeGeometry(r, r * 9, 28), new T.MeshBasicMaterial({color: 0xff8631, transparent: true, depthWrite: false, blending: T.AdditiveBlending}))
    f.geometry.translate(0, r * 4.5, 0)
    f.rotation.x = Math.PI / 2
    f.position.set(x, y, z)
    jet.add(f)
    flames.push(f)
  }

  function nozzle(x, y, z, r, len, c = 0x39424b, dark = 0x1b2128) {
    const steps = 5
    for (let i = 0; i < steps; i++) {
      const a = z - len + len * i / steps, b = a + len / steps, ra = r * (1.12 - .12 * i / steps), rb = r * (1.12 - .12 * (i + 1) / steps)
      tube([[a, ra, y - ra, y + ra], [b, rb, y - rb, y + rb]], i % 2 ? dark : c, x)
    }
    tube([[z, r, y - r, y + r], [z - .02, r * .86, y - r * .86, y + r * .86], [z - len * .7, .01, y - .01, y + .01]], 0x0e1620, x)
    burner(x, y, z, r * .8)
  }

  function missile(x, y, z, len, r = .065, body = 0xdfe4e8) {
    tube([[z - len / 2, .005, y - .005, y + .005], [z - len / 2 + r * 4, r, y - r, y + r], [z + len / 2, r, y - r, y + r], [z + len / 2 + .01, 0, y, y]], body, x, 1, 12)
    for (const k of [0, 1]) {
      const w = r * 3.6, a = z + len / 2 - .42, o = mesh(new T.BoxGeometry(k ? .012 : w * 2, k ? w * 2 : .012, .34), 0x8d979f, x, y, a + .17)
      o.rotation.z = Math.PI / 4
    }
  }

  return {jet, flames, mesh, tube, blade, wings, fin, slab, rod, seam, roundel, badge, flash, lamp, burner, nozzle, missile, glass, paint}
}
