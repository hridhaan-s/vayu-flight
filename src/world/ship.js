import * as T from 'three'
import {BEND, HAZE} from './surface.js'
import {kit, mat, box, tube, coat} from './base.js'

const H = 18.6, R = 206.7, RAMP = -81, BOW = -131, STERN = 131, CANT = 8 * Math.PI / 180
const STAR = [[-131, 8], [-112, 15], [-84, 20], [-52, 23], [-36, 25], [-30, 32], [60, 33], [72, 26], [104, 23], [131, 21]]
const PORT = [[-131, -8], [-110, -17], [-93, -22], [-86, -33], [-74, -44], [-48, -43], [-10, -38], [30, -31], [66, -26], [104, -23], [131, -19]]
const WATER = [[-131, .2], [-124, .6], [-116, 4.5], [-100, 11], [-70, 16], [-40, 17], [100, 17], [120, 15.5], [131, 13.5]]
const UPPER = [[-131, 3], [-120, 9], [-100, 15], [-70, 19], [110, 19], [131, 17.5]]
const LANE = {x: -2, z: 131, dx: -Math.sin(CANT), dz: -Math.cos(CANT), length: 204, half: 12.5, wires: [46, 58, 70], aim: 65, slope: 3.5 * Math.PI / 180}
const SPOT = {x: 0, z: 64}, PAD = {x: -12, z: 92}

const edge = (chain, z) => {
  for (let i = 1; i < chain.length; i++) if (z <= chain[i][0]) { const a = chain[i - 1], b = chain[i]; return a[1] + (b[1] - a[1]) * Math.max(0, z - a[0]) / (b[0] - a[0]) }
  return chain[chain.length - 1][1]
}
const rise = (x, z) => {
  if (z >= RAMP) return 0
  const s = Math.min(50, RAMP - z), k = Math.min(1, Math.max(0, (x + 22) / 6))
  return (R - Math.sqrt(R * R - s * s)) * k * k * (3 - 2 * k)
}

function grid(rows) {
  const n = rows[0].length, pos = [], idx = []
  for (const r of rows) for (const p of r) pos.push(p[0], p[1], p[2])
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; idx.push(a, c, b, b, c, d) }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

const local = geo => {
  const p = geo.attributes.position, u = geo.attributes.uv
  for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i), p.getZ(i))
  return geo
}

const foamVertex = `
attribute float fade;
varying float vFade;
varying vec2 vWorld;
varying vec2 vUv;
varying vec2 vLane;
varying vec3 vView;
${BEND}
void main() {
  vFade = fade;
  vUv = uv;
  vLane = position.xz;
  vWorld = (modelMatrix * vec4(position, 1.)).xz;
  vec4 mv = bend(position);
  vView = mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`

const foamFragment = `
uniform sampler2D grain;
uniform float night;
varying float vFade;
varying vec2 vWorld;
varying vec2 vUv;
varying vec2 vLane;
varying vec3 vView;
${HAZE}
void main() {
  float g = texture2D(grain, vWorld / 19.2).r * .5 + texture2D(grain, vWorld / 64.).r * .5;
  float streak = texture2D(grain, vec2(vLane.x / 7., vLane.y / 150.)).r;
  float side = 1. - abs(vUv.x * 2. - 1.), body = vFade * smoothstep(0., .55, side);
  float froth = smoothstep(.66 - .4 * body, .78 - .34 * body, g * .62 + streak * .38);
  float light = clamp(sun.y * 2.2 + .25, .12, 1.) * (1. - night * .85);
  vec3 col = mix(vec3(.16, .46, .5), vec3(.86, .91, .93), froth) * light;
  gl_FragColor = vec4(veil(col, vView, 0.), body * (.22 + .72 * froth));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

function ribbon(rows) {
  const pos = [], uv = [], fade = [], idx = []
  rows.forEach((r, j) => {
    pos.push(r[0], .14, r[1], r[2], .14, r[3])
    uv.push(0, j, 1, j)
    fade.push(r[4], r[4])
    if (j) { const a = (j - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3) }
  })
  return {pos, uv, fade, idx}
}

function foam(land) {
  const parts = [], main = [], port = [], star = []
  for (let i = 0; i <= 40; i++) {
    const t = i / 40, z = 96 + 1900 * t * t, w = 15 + 46 * Math.pow(t, .6)
    main.push([-w, z, w, z, Math.pow(1 - t, 1.5) * Math.min(1, i / 2)])
  }
  for (let i = 0; i <= 24; i++) {
    const t = i / 24, z = -121 + 520 * t, x = 3 + 185 * t, w = 2.5 + 13 * t, f = Math.pow(1 - t, 1.3) * .8 * Math.min(1, i / 1.5)
    port.push([-x - w, z, -x + w * .4, z, f])
    star.push([x - w * .4, z, x + w, z, f])
  }
  parts.push(ribbon(main), ribbon(port), ribbon(star))
  const pos = [], uv = [], fade = [], idx = []
  for (const p of parts) { const base = pos.length / 3; pos.push(...p.pos); uv.push(...p.uv); fade.push(...p.fade); idx.push(...p.idx.map(i => i + base)) }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setAttribute('fade', new T.Float32BufferAttribute(fade, 1))
  geo.setIndex(idx)
  const m = new T.Mesh(geo, new T.ShaderMaterial({uniforms: {...land.shared}, vertexShader: foamVertex, fragmentShader: foamFragment, transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3}))
  m.frustumCulled = false
  m.renderOrder = 1
  return m
}

export function carrier(scene, land, options = {}) {
  const group = new T.Group(), solid = coat(land), top = coat(land, {DECK: 1}), paint = coat(land, {DECK: 1}, {polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2})
  const k = kit(), d = kit(), m = kit()
  const GREY = 0x858c91, DARK = 0x5e656b, BOOT = 0x1b1d1f, WHITE = 0xd4d4cc, YELLOW = 0xc9a227, RED = 0xb23a2e

  const zs = new Set([-81])
  for (const c of [STAR, PORT]) for (const p of c) zs.add(p[0])
  for (let z = -126; z < -81; z += 5) zs.add(z)
  for (let z = -70; z < 131; z += 14) zs.add(z)
  const rows = [...zs].sort((a, b) => a - b).map(z => {
    const a = edge(PORT, z), b = edge(STAR, z), row = []
    for (let i = 0; i <= 8; i++) { const x = a + (b - a) * i / 8; row.push([x, H + rise(x, z), z]) }
    return row
  })
  d.put(grid(rows), 0x3b3e42, null, .16)

  const stations = [-131, -128, -124, -120, -116, -110, -100, -93, -86, -84, -74, -62, -52, -48, -36, -30, -10, 10, 30, 60, 66, 72, 90, 104, 120, 131]
  const section = z => {
    const p = edge(PORT, z), s = edge(STAR, z), bw = edge(WATER, z), bu = edge(UPPER, z), yb = -2.5 + (H - 3.5) * Math.min(1, Math.max(0, (-122 - z) / 9)), yw = Math.max(1.7, yb + .3), yu = H - 5.5
    return [[p, H + rise(p, z), z], [p, H - 2.2 + rise(p, z), z], [Math.max(p + .3, -bu), yu, z], [-bw - .5, yw, z], [-bw, yb, z], [bw, yb, z], [bw + .5, yw, z], [Math.min(s - .3, bu), yu, z], [s, H - 2.2 + rise(s, z), z], [s, H + rise(s, z), z]]
  }
  const cuts = stations.map(section), tones = [0x7a8187, DARK, GREY, BOOT, BOOT, BOOT, GREY, DARK, 0x7a8187]
  for (let i = 0; i < 9; i++) k.put(grid(cuts.map(c => [c[i], c[i + 1]])), tones[i])
  const aft = cuts[cuts.length - 1]
  k.put(grid([[aft[1], aft[8]], [aft[2], aft[7]], [aft[3], aft[6]]]), GREY)
  k.put(grid([[aft[3], aft[6]], [aft[4], aft[5]]]), BOOT)

  k.put(box(9.5, 14, 54), 0x8a9196, mat(27, H + 7, 3))
  k.put(box(10.6, 3.2, 26), 0x8f969b, mat(27, H + 15.6, -6))
  k.put(box(10.8, 1.1, 24.6), 0x16212b, mat(27, H + 16, -6), .55)
  k.put(box(3, 3, 9), 0x8f969b, mat(21.6, H + 12.5, 14))
  k.put(box(3.3, 1.1, 8.5), 0x16212b, mat(21.5, H + 13, 14), .55)
  k.put(box(7, 3, 12), 0x8a9196, mat(27, H + 18.7, -8))
  k.put(box(7.2, .9, 10.6), 0x16212b, mat(27, H + 19.1, -8), .5)
  k.put(box(6.5, 9, 11), 0x7e858a, mat(27.4, H + 18.5, 18, 0, -.1))
  k.put(box(6.9, 1.2, 11.4), 0x2a2c2e, mat(27.4, H + 23.3, 18.5, 0, -.1))
  k.put(box(5, 4, 6), 0x8a9196, mat(27, H + 16, 26.5))
  k.put(tube(.45, .9, 18, 8), 0x7e858a, mat(27, H + 29.2, -8))
  k.put(box(11, .35, .35), 0x7e858a, mat(27, H + 31.5, -8))
  k.put(box(.35, .35, 7), 0x7e858a, mat(27, H + 27.5, -8))
  k.put(new T.SphereGeometry(2.1, 12, 8), 0xb9bdbf, mat(27, H + 39.4, -8))
  k.put(new T.SphereGeometry(1.7, 10, 7), 0xb9bdbf, mat(27, H + 19.6, 27))
  k.put(box(9.9, 1.3, 54.4), 0x6f767b, mat(27, H + .65, 3))
  for (const y of [5.2, 9.6]) { k.put(box(10.9, .22, 55.4), 0x70777c, mat(27, H + y, 3)); k.put(box(10.9, .9, .12), 0x9aa0a4, mat(27, H + y + .55, -24.7)); k.put(box(.12, .9, 55.4), 0x9aa0a4, mat(21.6, H + y + .55, 3)) }
  for (let z = -20; z <= 26; z += 4.6) for (const y of [3.2, 7.4, 11.6]) k.put(box(.14, .8, 1.5), 0x16212b, mat(22.2, H + y, z), .5)
  for (let z = -20; z <= 26; z += 4.6) k.put(box(.14, .8, 1.5), 0x16212b, mat(31.8, H + 7.4, z), .5)
  for (const p of [[23.4, -22], [30.6, -22], [30.6, 28], [24, 12]]) k.put(tube(.05, .09, 9, 5), 0x2a2c2e, mat(p[0], H + 21, p[1]))
  k.put(box(1.2, 1.6, 1.2), 0x7e858a, mat(27, H + 21.6, -1))
  k.put(tube(1.5, 1.5, .5, 14), 0x9aa0a4, mat(27, H + 22.6, -1))
  for (const z of [-118, -96, 20, 84, 118]) for (const side of [-1, 1]) { const x = edge(side < 0 ? PORT : STAR, z); k.put(tube(.04, .07, 7, 5), 0x2a2c2e, mat(x + side * 1.1, H + 1.2, z, 0, 0, -side * .9)) }
  for (const z of [-66, -8, 52, 100]) { k.put(box(1.6, 2.6, 9), 0x70777c, mat(edge(STAR, z) + .7, H - 4, z)); k.put(box(1.6, 2.6, 9), 0x70777c, mat(edge(PORT, z) - .7, H - 4, z)) }
  const crew = [[19.6, -12, 0xd9b500], [20.2, -3, 0xd9b500], [19.4, 6, 0x2f8f4e], [20.4, 22, 0xb23a2e], [19.8, 36, 0x2f8f4e], [14, 74, 0xd9b500], [12.6, 76.5, 0x7a4ea3], [21, -34, 0xe8e6dc], [9.5, -44, 0x2f8f4e], [18.6, 64, 0x3b6fb5]]
  for (const c of crew) { k.put(box(.46, .78, .3), 0x2b2f36, mat(c[0], H + .39, c[1])); k.put(box(.52, .62, .34), c[2], mat(c[0], H + 1.09, c[1])); k.put(box(.26, .26, .26), 0xe8e2d2, mat(c[0], H + 1.55, c[1])) }
  k.put(box(1.7, 1, 3.1), 0xc9c4b0, mat(18.5, H + .7, 30, .3))
  k.put(box(1.5, .5, 1.3), 0x2b2f36, mat(18.4, H + 1.4, 30.5, .3))
  k.put(box(1.7, 1, 3.1), 0xc9c4b0, mat(11, H + .7, -56, -2.2))
  k.put(box(3.6, .3, 5.4), DARK, mat(-30.8, H - .25, 44))
  k.put(box(.5, 2.7, 1.2), 0x1c1e21, mat(-30.8, H + 1.5, 44))
  k.put(box(4.6, .2, .2), 0x35c46b, mat(-30.8, H + 1.5, 44.2), 1)
  for (let y = 1; y < 9; y++) k.put(box(.3, .7, .2), y % 2 ? 0xe8e6dc : RED, mat(LANE.x, H - .6 - y, 131.15), 1)

  const along = (a, across = 0) => [LANE.x + LANE.dx * a + Math.cos(CANT) * across, LANE.z + LANE.dz * a - Math.sin(CANT) * across]
  const line = (a0, a1, across, wide, tone, lamp = 0) => { const p = along((a0 + a1) / 2, across); m.put(box(wide, .02, a1 - a0), tone, mat(p[0], H + .02, p[1], CANT), lamp) }
  line(2, LANE.length, 0, .7, WHITE)
  line(2, LANE.length, -LANE.half, .35, WHITE)
  line(2, LANE.length, LANE.half, .35, WHITE)
  for (let a = 8; a < LANE.length - 8; a += 7) line(a, a + 3.2, LANE.half + 1.6, .4, RED)
  for (let a = 6; a < LANE.length; a += 9) { const p = along(a); m.put(box(.26, .07, .26), 0xf2efe2, mat(p[0], H + .04, p[1]), 1) }
  const track = []
  for (let z = 68; z >= -130.5; z -= z > -80 ? 12 : 3.5) track.push([[-.3, H + rise(0, z) + .02, z], [.3, H + rise(0, z) + .02, z]])
  m.put(grid(track), WHITE)
  m.put(box(9, .02, .5), WHITE, mat(0, H + .02, 68.5))
  m.put(box(9, .02, .5), WHITE, mat(0, H + .02, -4))
  m.put(box(34, .02, .4), YELLOW, mat(1, H + .02, -81))
  const frame = (x0, x1, z0, z1) => { m.put(box(x1 - x0, .02, .3), YELLOW, mat((x0 + x1) / 2, H + .02, z0)); m.put(box(x1 - x0, .02, .3), YELLOW, mat((x0 + x1) / 2, H + .02, z1)); m.put(box(.3, .02, z1 - z0), YELLOW, mat(x0, H + .02, (z0 + z1) / 2)); m.put(box(.3, .02, z1 - z0), YELLOW, mat(x1, H + .02, (z0 + z1) / 2)) }
  frame(12.5, 22.5, -56, -40)
  frame(21.5, 31.5, 42, 58)
  for (let i = 0; i < 10; i++) m.put(box(3.6, .02, 2.2), i % 2 ? WHITE : RED, mat(-16.6 + i * 3.8, H + .02, 129.6))
  { const p = [PAD.x, PAD.z]; for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; m.put(box(1.5, .02, .3), WHITE, mat(p[0] + Math.sin(a) * 7, H + .02, p[1] + Math.cos(a) * 7, a)) } m.put(box(.4, .02, 5), WHITE, mat(p[0] - 1.6, H + .02, p[1])); m.put(box(.4, .02, 5), WHITE, mat(p[0] + 1.6, H + .02, p[1])); m.put(box(3.2, .02, .4), WHITE, mat(p[0], H + .02, p[1])) }
  for (let z = -125; z <= 125; z += 10) for (const c of [PORT, STAR]) { const x = edge(c, z); m.put(box(.22, .1, .22), 0x3f7dff, mat(x - Math.sign(x) * .5, H + rise(x, z) + .06, z), 1) }

  const parked = [[17, 90, .6, 1], [17, 104, .6, 2], [16.5, 118, .6, 1], [16, -64, -2.2, 2], [17, -49, -2.2, 1]]
  if (options.parked) for (const j of parked) {
    const model = options.parked(j[3])
    if (!model) continue
    k.frame.copy(mat(j[0], H + model.lift, j[1], j[2]))
    k.put(model.geo, null, null, .2)
  }
  k.frame.identity()

  const hull = new T.Mesh(k.build(), solid), plate = new T.Mesh(local(d.build(true)), top), marks = new T.Mesh(local(m.build(true)), paint), wake = foam(land)
  const bar = new T.Mesh(box(7.5, 2.2, .45), coat(land)), ball = new T.Mesh(box(.62, .36, .2), new T.MeshBasicMaterial({color: 0xffb02e})), blast = new T.Mesh(box(11, 3.6, .3), coat(land))
  const tint = (mesh, hex) => { const n = mesh.geometry.attributes.position.count, a = new Uint8Array(n * 4); for (let i = 0; i < n; i++) a.set([hex >> 16 & 255, hex >> 8 & 255, hex & 255, 0], i * 4); mesh.geometry.setAttribute('tint', new T.BufferAttribute(a, 4, true)) }
  tint(bar, 0x7e858a)
  const steel = coat(land), strand = () => { const o = new T.Mesh(box(1, .1, .14), steel); tint(o, 0x121316); return o }
  const wires = LANE.wires.map(w => { const o = strand(); o.scale.x = 25.4; o.position.set(LANE.x + LANE.dx * w, H + .06, LANE.z + LANE.dz * w); o.rotation.y = CANT; return o })
  const ropes = [strand(), strand()]
  ropes.forEach(o => { o.visible = false })
  tint(blast, 0x565b60)
  bar.position.set(27, H + 24.6, -14)
  ball.position.set(-30.8, H + 1.5, 44.75)
  blast.position.set(0, H + 1.25, 78)
  blast.rotation.x = -.9
  blast.visible = false
  marks.renderOrder = 3
  let lamps = null, spark = null
  if (options.glow) {
    const pos = [], hue = [], put = (x, y, z, r, g, b, size) => { pos.push(x, y, z); hue.push(r, g, b, size * 3.2) }
    for (let z = -125; z <= 125; z += 10) for (const c of [PORT, STAR]) { const x = edge(c, z); put(x - Math.sign(x) * .5, H + rise(x, z) + .3, z, .4, .58, 1, .8) }
    for (let a = 6; a < LANE.length; a += 9) { const p = along(a); put(p[0], H + .3, p[1], 1, .96, .86, .85) }
    for (let a = 4; a < LANE.length; a += 20) for (const side of [-1, 1]) { const p = along(a, side * LANE.half); put(p[0], H + .3, p[1], 1, .9, .7, .7) }
    for (let c = -LANE.half; c <= LANE.half; c += 3.1) { const p = along(1, c); put(p[0], H + .3, p[1], .2, 1, .35, 1) }
    for (let y = 1; y < 9; y++) put(LANE.x, H - .6 - y, 131.3, 1, .14, .1, 1.1)
    for (const x of [-2.2, -1.5, -.8, .8, 1.5, 2.2]) put(-30.8 + x, H + 1.5, 44.4, .2, 1, .35, .9)
    put(27, H + 41.8, -8, 1, .1, .08, 1.3)
    put(27.4, H + 24.2, 18.5, 1, .1, .08, 1)
    for (const z of [-20, -4, 12, 26]) put(21.4, H + 13.6, z, 1, .8, .5, 1.5)
    put(-7.5, H + 6.4, -130.5, 1, .7, .2, 1)
    put(7.5, H + 6.4, -130.5, 1, .7, .2, 1)
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    geo.setAttribute('hue', new T.Float32BufferAttribute(hue, 4))
    geo.setAttribute('slope', new T.Float32BufferAttribute(new Float32Array(pos.length / 3), 1))
    lamps = new T.Points(geo, options.glow)
    const one = new T.BufferGeometry()
    one.setAttribute('position', new T.Float32BufferAttribute([-30.8, H + 1.5, 44.5], 3))
    one.setAttribute('hue', new T.Float32BufferAttribute([1, .66, .15, 4.5], 4))
    one.setAttribute('slope', new T.Float32BufferAttribute([0], 1))
    spark = new T.Points(one, options.glow)
    lamps.frustumCulled = spark.frustumCulled = false
    const lit = new T.Group()
    lit.renderOrder = -4
    lit.add(lamps, spark)
    group.add(lit)
  }
  const under = new T.Group()
  under.renderOrder = -5
  under.add(wake)
  group.add(hull, plate, marks, under, bar, ball, blast, ...wires, ...ropes)
  group.renderOrder = 2
  scene.add(group)

  let sin = 0, cos = 1
  const self = {
    group, x: 0, z: 0, heading: 0, speed: 0, vx: 0, vz: 0, height: H, lane: LANE, spot: SPOT, pad: PAD, cant: CANT, length: STERN - BOW,
    place(x, z, heading, speed) {
      self.x = x; self.z = z; self.heading = heading; self.speed = speed
      sin = Math.sin(heading); cos = Math.cos(heading)
      self.vx = sin * speed; self.vz = -cos * speed
      group.rotation.y = -heading
      group.position.set(x, 0, z)
    },
    advance(dt) { self.x += self.vx * dt; self.z += self.vz * dt },
    tick(dt) {
      group.position.set(self.x, 0, self.z)
      bar.rotation.y += dt * 1.7
    },
    local(x, z, out) { const dx = x - self.x, dz = z - self.z; out.x = dx * cos + dz * sin; out.z = -dx * sin + dz * cos; return out },
    world(lx, lz, out) { out.x = self.x + lx * cos - lz * sin; out.z = self.z + lx * sin + lz * cos; return out },
    deck(x, z) {
      const dx = x - self.x, dz = z - self.z
      if (dx * dx + dz * dz > 21100) return null
      const lx = dx * cos + dz * sin, lz = -dx * sin + dz * cos
      if (lz < BOW || lz > STERN || lx < edge(PORT, lz) || lx > edge(STAR, lz)) return null
      return H + rise(lx, lz)
    },
    hit(x, y, z) {
      const dx = x - self.x, dz = z - self.z
      if (dx * dx + dz * dz > 21100 || y > H + 42) return ''
      const lx = dx * cos + dz * sin, lz = -dx * sin + dz * cos
      if (lx > 21.5 && lx < 32.5 && lz > -25 && lz < 31 && y < H + 24) return 'the island'
      if (lx > 24 && lx < 30 && lz > -11 && lz < -5 && y < H + 41) return 'the mast'
      if (lz > BOW && lz < STERN && lx > edge(PORT, lz) && lx < edge(STAR, lz) && y < H + rise(lx, lz) - 1.4) return 'the ship'
      return ''
    },
    lens(v) { ball.position.y = H + 1.5 + Math.max(-1, Math.min(1, v)) * 1.15; ball.material.color.setHex(v < -.62 ? 0xff3b30 : 0xffb02e); if (spark) spark.position.y = ball.position.y - H - 1.5 },
    shield(on) { blast.visible = on },
    cable(i, lx, lz) {
      wires.forEach((o, k) => { o.visible = k !== i })
      ropes.forEach((o, k) => {
        o.visible = i >= 0
        if (i < 0) return
        const w = LANE.wires[i], side = k ? 12.7 : -12.7, ax = LANE.x + LANE.dx * w + Math.cos(CANT) * side, az = LANE.z + LANE.dz * w - Math.sin(CANT) * side, dx = lx - ax, dz = lz - az
        o.position.set((ax + lx) / 2, H + .22, (az + lz) / 2)
        o.rotation.y = Math.atan2(-dz, dx)
        o.scale.x = Math.hypot(dx, dz)
      })
    },
    dispose() {
      scene.remove(group)
      for (const o of [hull, plate, marks, wake, bar, ball, blast, ...wires, ...ropes]) { o.geometry.dispose(); o.material.dispose() }
      if (lamps) { lamps.geometry.dispose(); spark.geometry.dispose() }
    }
  }
  return self
}
