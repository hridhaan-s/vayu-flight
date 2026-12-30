import * as T from 'three'

const MARK = [0xff7818, 0xffffff, 0x158346]

function camo() {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const p = c.getContext('2d')
  let seed = 7
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  p.fillStyle = '#ffffff'
  p.fillRect(0, 0, 64, 64)
  for (let i = 0; i < 150; i++) {
    const k = rnd()
    p.fillStyle = k < .42 ? '#b3b9ae' : k < .74 ? '#7d8a80' : '#e4e3d6'
    const w = 2 + (rnd() * 4 | 0) * 2, h = 2 + (rnd() * 3 | 0) * 2
    p.fillRect((rnd() * 32 | 0) * 2, (rnd() * 32 | 0) * 2, w, h)
  }
  const t = new T.CanvasTexture(c)
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.magFilter = T.NearestFilter
  t.colorSpace = T.SRGBColorSpace
  return t
}

function smear(blades, tint) {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const p = c.getContext('2d')
  const g = p.createRadialGradient(128, 128, 0, 128, 128, 128)
  g.addColorStop(0, 'rgba(22,26,28,0)')
  g.addColorStop(.1, 'rgba(22,26,28,.1)')
  g.addColorStop(.55, 'rgba(22,26,28,.09)')
  g.addColorStop(.93, 'rgba(22,26,28,.16)')
  g.addColorStop(.94, tint)
  g.addColorStop(.985, tint)
  g.addColorStop(1, 'rgba(22,26,28,0)')
  p.fillStyle = g
  p.fillRect(0, 0, 256, 256)
  p.globalCompositeOperation = 'source-atop'
  for (let i = 0; i < blades; i++) {
    const a = i / blades * Math.PI * 2
    const s = p.createConicGradient(a, 128, 128)
    s.addColorStop(0, 'rgba(14,16,18,.3)')
    s.addColorStop(.07, 'rgba(14,16,18,0)')
    s.addColorStop(.93, 'rgba(14,16,18,0)')
    s.addColorStop(1, 'rgba(14,16,18,.3)')
    p.fillStyle = s
    p.fillRect(0, 0, 256, 256)
  }
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  return t
}

function loft(rows, mat, seg = 22) {
  const pos = [], uv = [], idx = [], n = seg + 1
  rows.forEach(([z, y, w, h, e = 3]) => {
    for (let i = 0; i <= seg; i++) {
      const a = i / seg * Math.PI * 2 - Math.PI / 2, c = Math.cos(a), s = Math.sin(a)
      pos.push(Math.sign(c) * Math.pow(Math.abs(c), 2 / e) * w, y + Math.sign(s) * Math.pow(Math.abs(s), 2 / e) * h, z)
      uv.push(z * .19, i / seg * 2.6)
    }
  })
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < seg; i++) {
    const a = j * n + i, b = a + 1, c = a + n, d = c + 1
    idx.push(a, c, b, b, c, d)
  }
  for (const end of [0, rows.length - 1]) {
    const [z, y] = rows[end], at = pos.length / 3
    pos.push(0, y, z)
    uv.push(z * .19, 0)
    for (let i = 0; i < seg; i++) end ? idx.push(at, end * n + i + 1, end * n + i) : idx.push(at, i, i + 1)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return new T.Mesh(g, mat)
}

function sheet(points, mat) {
  const pos = [], uv = [], idx = []
  points.forEach(q => { const at = pos.length / 3; for (const p of q) { pos.push(p[0], p[1], p[2]); uv.push(p[2] * .19, p[1] * .19) } idx.push(at, at + 1, at + 2, at, at + 2, at + 3) })
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return new T.Mesh(g, mat)
}

function plate(outline, depth, mat, flat) {
  const g = new T.ExtrudeGeometry(new T.Shape(outline.map(([a, b]) => new T.Vector2(a, b))), {depth, bevelEnabled: false})
  g.translate(0, 0, -depth / 2)
  const u = g.attributes.uv
  for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * .19, u.getY(i) * .19)
  if (flat) g.rotateX(Math.PI / 2)
  const m = new T.Mesh(g, mat)
  if (!flat) m.rotation.y = -Math.PI / 2
  return m
}

export function chopper() {
  const jet = new T.Group()
  const skin = new T.MeshStandardMaterial({color: 0x6b7469, metalness: .12, roughness: .7, map: camo(), side: T.DoubleSide, envMapIntensity: .55})
  const plain = new T.MeshStandardMaterial({color: 0x5d665d, metalness: .12, roughness: .7, side: T.DoubleSide, envMapIntensity: .55})
  const dark = new T.MeshStandardMaterial({color: 0x23292c, metalness: .35, roughness: .5, envMapIntensity: .6})
  const steel = new T.MeshStandardMaterial({color: 0x8d979c, metalness: .7, roughness: .35})
  const soot = new T.MeshStandardMaterial({color: 0x1b1f21, metalness: .5, roughness: .45, side: T.DoubleSide})
  const tyre = new T.MeshStandardMaterial({color: 0x0f1113, roughness: .9, metalness: 0})
  const glass = new T.MeshPhysicalMaterial({color: 0x0b1c26, metalness: .5, roughness: .1, clearcoat: 1, envMapIntensity: 1.7, side: T.DoubleSide})
  const add = (m, x = 0, y = 0, z = 0, to = jet) => { m.position.set(x, y, z); to.add(m); return m }
  const box = (w, h, d, mat) => new T.Mesh(new T.BoxGeometry(w, h, d), mat)
  const rod = (a, b, r, mat, to = jet) => {
    const p = new T.Vector3(...a), q = new T.Vector3(...b), m = new T.Mesh(new T.CylinderGeometry(r, r, p.distanceTo(q), 10), mat)
    m.position.copy(p).add(q).multiplyScalar(.5)
    m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), q.sub(p).normalize())
    to.add(m)
    return m
  }

  jet.add(loft([
    [-7.25, -.3, .09, .11, 2.2], [-6.95, -.29, .27, .27, 2.5], [-6.4, -.26, .41, .4, 3], [-5.75, -.22, .5, .45, 3.4],
    [-5, -.18, .55, .49, 3.8], [-3.95, -.13, .58, .55, 4], [-3, -.08, .6, .61, 4], [-2.2, -.04, .62, .67, 4],
    [-1.72, .2, .64, 1, 4], [-.6, .24, .66, 1.06, 4], [.9, .26, .64, 1.03, 4], [2, .3, .53, .84, 3.4],
    [3, .38, .37, .54, 2.8], [3.9, .44, .26, .34, 2.3], [5.6, .5, .21, .25, 2], [7.4, .56, .16, .2, 2], [8.3, .6, .1, .13, 2]
  ], skin))

  const st = [
    [-5.78, .2, .4, .16, .22], [-5, .3, .5, .3, .93], [-3.95, .41, .54, .32, 1.02], [-3.72, .46, .55, .33, 1.4], [-2.2, .62, .56, .34, 1.44], [-1.7, .9, .6, .42, 1.26]
  ]
  const panes = [], solid = []
  for (let i = 0; i < st.length - 1; i++) {
    const [z0, s0, w0, t0, y0] = st[i], [z1, s1, w1, t1, y1] = st[i + 1]
    const quads = [
      [[-w0, s0, z0], [-t0, y0, z0], [-t1, y1, z1], [-w1, s1, z1]],
      [[-t0, y0, z0], [t0, y0, z0], [t1, y1, z1], [-t1, y1, z1]],
      [[t0, y0, z0], [w0, s0, z0], [w1, s1, z1], [t1, y1, z1]]
    ]
    ;(i === st.length - 2 ? solid : panes).push(...quads)
  }
  jet.add(sheet(panes, glass))
  jet.add(sheet(solid, plain))
  for (const [z, s, w, t, y] of st.slice(0, 5)) {
    rod([-w, s, z], [-t, y, z], .028, dark)
    rod([w, s, z], [t, y, z], .028, dark)
    rod([-t, y, z], [t, y, z], .028, dark)
  }
  for (let i = 0; i < 4; i++) for (const k of [-1, 1]) {
    rod([k * st[i][3], st[i][4], st[i][0]], [k * st[i + 1][3], st[i + 1][4], st[i + 1][0]], .024, dark)
    rod([k * st[i][2], st[i][1], st[i][0]], [k * st[i + 1][2], st[i + 1][1], st[i + 1][0]], .03, dark)
  }

  for (const k of [-1, 1]) {
    add(loft([[-1.5, .98, .27, .27, 3], [-1.2, .98, .32, .32, 3], [-.2, .98, .35, .35, 3.2], [1.3, 1, .34, .34, 3], [2, 1.04, .26, .26, 2.6]], skin, 16), k * .7)
    const intake = add(new T.Mesh(new T.CircleGeometry(.2, 20), dark), k * .7, .98, -1.505)
    intake.rotation.y = Math.PI
    const pipe = add(new T.Mesh(new T.CylinderGeometry(.23, .19, .85, 16, 1, true), soot), k * .78, 1.3, 2.1)
    pipe.rotation.set(-.95, 0, -k * .32)
  }
  add(loft([[-1.2, 1.38, .2, .12, 2.6], [-.5, 1.46, .34, .2, 3], [.6, 1.46, .34, .2, 3], [1.5, 1.36, .2, .12, 2.6]], plain, 14))

  for (const k of [-1, 1]) {
    jet.add(plate([[k * .56, -.47], [k * .56, .83], [k * 2.33, .66], [k * 2.33, -.14]], .13, skin, true))
    add(box(.07, .34, .8, plain), k * 1.3, -.34, .3)
    const pod = add(new T.Mesh(new T.CylinderGeometry(.2, .2, 1.65, 18), dark), k * 1.3, -.66, .25)
    pod.rotation.x = Math.PI / 2
    const face = add(new T.Mesh(new T.CircleGeometry(.185, 18), steel), k * 1.3, -.66, -.58)
    face.rotation.y = Math.PI
    for (let i = 0; i < 7; i++) {
      const a = i / 6 * Math.PI * 2, hole = add(new T.Mesh(new T.CircleGeometry(.036, 8), tyre), k * 1.3 + (i < 6 ? Math.cos(a) * .115 : 0), -.66 + (i < 6 ? Math.sin(a) * .115 : 0), -.585)
      hole.rotation.y = Math.PI
    }
    add(box(.07, .3, .6, plain), k * 2.08, -.42, .32)
    for (const side of [-1, 1]) {
      const m = add(new T.Mesh(new T.CylinderGeometry(.055, .055, 1.5, 10), steel), k * 2.08 + side * .13, -.64, .25)
      m.rotation.x = Math.PI / 2
      const tip = add(new T.Mesh(new T.ConeGeometry(.055, .2, 10), dark), k * 2.08 + side * .13, -.64, -.6)
      tip.rotation.x = -Math.PI / 2
    }
    add(box(.5, .05, .08, plain), k * 2.08, -.55, .3)
  }

  const turret = add(new T.Mesh(new T.SphereGeometry(.27, 18, 12), dark), 0, -.78, -5.5)
  turret.scale.set(1, .8, 1.25)
  rod([0, -.86, -5.6], [0, -.9, -7.15], .04, steel)
  rod([0, -.86, -6.2], [0, -.88, -6.75], .062, dark)
  add(box(.2, .2, .45, dark), 0, -.6, -5.5)
  add(new T.Mesh(new T.SphereGeometry(.23, 18, 14), dark), 0, .06, -6.72)
  add(new T.Mesh(new T.CylinderGeometry(.12, .16, .24, 14), plain), 0, -.06, -6.72)
  const lens = add(new T.Mesh(new T.CircleGeometry(.11, 16), glass), 0, .08, -6.955)
  lens.rotation.y = Math.PI
  rod([0, 1.0, -5.05], [0, 1.42, -5.2], .018, steel)
  rod([0, -.66, -4.6], [0, -1.02, -4.74], .018, steel)
  rod([.3, .12, -6.3], [.3, .12, -6.95], .014, steel)

  for (const k of [-1, 1]) {
    rod([k * .5, -.52, -1.7], [k * 1.2, -1.74, -1.85], .06, steel)
    rod([k * .46, -.62, -2.55], [k * 1.12, -1.58, -1.9], .034, steel)
    rod([k * .5, -.3, -1.82], [k * .95, -1.3, -1.84], .045, dark)
    const wheel = add(new T.Mesh(new T.CylinderGeometry(.31, .31, .2, 22), tyre), k * 1.24, -1.74, -1.85)
    wheel.rotation.z = Math.PI / 2
    const hub = add(new T.Mesh(new T.CylinderGeometry(.14, .14, .22, 14), steel), k * 1.24, -1.74, -1.85)
    hub.rotation.z = Math.PI / 2
  }
  jet.add(plate([[6.9, .42], [8.15, .5], [7.95, -.55], [7.5, -1.2], [7.2, -1.2]], .09, skin))
  rod([0, -1.02, 7.42], [0, -1.4, 7.4], .04, steel)
  const tail = add(new T.Mesh(new T.CylinderGeometry(.2, .2, .13, 18), tyre), 0, -1.4, 7.4)
  tail.rotation.z = Math.PI / 2

  jet.add(plate([[7.35, .6], [8.35, .62], [9.15, 2.72], [8.42, 2.72]], .13, skin))
  MARK.forEach((c, i) => jet.add(plate([[8.42 + i * .2, 2.1], [8.62 + i * .2, 2.1], [8.76 + i * .2, 2.46], [8.56 + i * .2, 2.46]], .15, new T.MeshBasicMaterial({color: c}))))
  add(box(3, .07, .72, skin), 0, .62, 6.85)
  for (const k of [-1, 1]) {
    add(plate([[6.5, .15], [7.25, .15], [7.4, 1.05], [6.85, 1.05]], .06, skin), k * 1.5, 0, 0)
    MARK.forEach((c, i) => {
      const ring = add(new T.Mesh(new T.CircleGeometry([.2, .135, .068][i], 28), new T.MeshBasicMaterial({color: c})), k * (.24 + i * .004), .52, 5.05)
      ring.rotation.y = k * Math.PI / 2
    })
  }

  add(new T.Mesh(new T.CylinderGeometry(.15, .2, .95, 16), dark), 0, 1.86, 0)
  add(new T.Mesh(new T.CylinderGeometry(.44, .44, .06, 24), steel), 0, 1.78, 0)
  const rotor = add(new T.Group(), 0, 2.3, 0)
  add(new T.Mesh(new T.CylinderGeometry(.36, .4, .24, 20), dark), 0, 0, 0, rotor)
  add(new T.Mesh(new T.SphereGeometry(.2, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), steel), 0, .1, 0, rotor)
  const bladeMat = new T.MeshStandardMaterial({color: 0x202528, metalness: .25, roughness: .6, transparent: true})
  const tipMat = new T.MeshStandardMaterial({color: 0xe7b53c, metalness: .1, roughness: .6, transparent: true})
  const flaps = []
  for (let i = 0; i < 4; i++) {
    const arm = new T.Group(), flap = new T.Group()
    arm.rotation.y = i * Math.PI / 2
    flap.position.x = .4
    const blade = box(5.57, .05, .42, bladeMat)
    blade.geometry.translate(3.125, 0, 0)
    const grip = box(.6, .1, .2, dark)
    grip.position.x = .18
    const end = box(.34, .05, .42, tipMat)
    end.geometry.translate(6.08, 0, 0)
    flap.add(blade, grip, end)
    arm.add(flap)
    rotor.add(arm)
    flaps.push(flap)
  }
  const disc = new T.Mesh(new T.CircleGeometry(6.65, 48), new T.MeshBasicMaterial({map: smear(4, 'rgba(231,181,60,.22)'), transparent: true, depthWrite: false, side: T.DoubleSide, opacity: 0}))
  disc.rotation.x = -Math.PI / 2
  disc.renderOrder = 3
  add(disc, 0, 2.34, 0)

  const prop = add(new T.Group(), .36, 1.72, 8.56)
  add(new T.Mesh(new T.CylinderGeometry(.1, .1, .3, 12), dark), 0, 0, 0, prop).rotation.z = Math.PI / 2
  for (let i = 0; i < 4; i++) {
    const b = box(.04, 1.22, .2, bladeMat)
    b.geometry.translate(0, .68, 0)
    b.rotation.x = i * Math.PI / 2
    prop.add(b)
  }
  const side = new T.Mesh(new T.CircleGeometry(1.3, 32), new T.MeshBasicMaterial({map: smear(4, 'rgba(231,181,60,.2)'), transparent: true, depthWrite: false, side: T.DoubleSide, opacity: 0}))
  side.rotation.y = Math.PI / 2
  side.renderOrder = 3
  add(side, .38, 1.72, 8.56)
  rod([.1, 1.72, 8.56], [.36, 1.72, 8.56], .07, dark)

  for (const [x, c] of [[-2.32, 0xff2412], [2.32, 0x24ff63]]) add(new T.Mesh(new T.SphereGeometry(.05, 8, 6), new T.MeshBasicMaterial({color: c})), x, -.2, .3)
  add(new T.Mesh(new T.SphereGeometry(.06, 8, 6), new T.MeshBasicMaterial({color: 0xff2412})), 0, 2.78, 8.8)

  const gear = new T.Group()
  jet.add(gear)
  let shimmer = 0
  function spin(nr, angle, dt, load = 0) {
    const blur = Math.min(1, Math.max(0, (nr - .3) / .45)), solid = 1 - blur * .86
    shimmer -= dt * (2 + nr * 5)
    rotor.rotation.y = -angle
    prop.rotation.x = angle * 4.6
    disc.rotation.z = shimmer
    side.rotation.x = shimmer * 1.7
    bladeMat.opacity = tipMat.opacity = solid
    disc.material.opacity = blur
    side.material.opacity = blur
    disc.visible = side.visible = blur > .01
    const cone = -.035 + Math.min(1, nr * nr) * (.035 + .05 * Math.min(1.6, Math.max(0, load)))
    for (const f of flaps) f.rotation.z = cone
    disc.position.y = 2.34 + Math.sin(Math.max(0, cone)) * 4.4
    disc.scale.setScalar(Math.cos(cone))
  }
  spin(0, 0, 0)
  return {jet, flames: [], gear, plumes() {}, spin, heli: true, spec: {name: 'LCH Prachand', length: 15.8, span: 13.3, mass: 5800, heli: true, eye: [0, 1.04, -2.92], chase: 1.22}}
}
