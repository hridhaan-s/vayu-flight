import * as T from 'three'
import {BEND, HAZE} from './surface.js'
import {vector} from './aero.js'
import {mercX, mercY, mercLat} from './geo.js'

const vertex = `
attribute float ground;
attribute vec4 tint;
varying vec3 vColor;
varying vec3 vNormal;
varying vec3 vView;
varying float vTop;
varying float vLamp;
varying vec2 vWorld;
varying vec2 vUv;
${BEND}
void main() {
  vec3 p = vec3(position.x, ground + position.y, position.z);
  vec4 w = modelMatrix * vec4(p, 1.);
  vNormal = mat3(modelMatrix) * normal;
  vColor = pow(tint.rgb, vec3(2.2));
  vLamp = tint.a;
  vTop = w.y;
  vWorld = w.xz;
  vUv = uv;
  vec4 mv = bend(p);
  vView = mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`

const fragment = `
uniform float night;
uniform float relief;
uniform sampler2D grain;
uniform sampler2D shade;
uniform sampler2D jetShade;
uniform vec4 shadeBox;
uniform vec4 jetBox;
uniform sampler2D cloudShade;
uniform vec4 cloudBox;
varying vec3 vColor;
varying vec3 vNormal;
varying vec3 vView;
varying float vTop;
varying float vLamp;
varying vec2 vWorld;
varying vec2 vUv;
${HAZE}
void main() {
  vec3 n = normalize(vNormal), col = vColor;
  if (!gl_FrontFacing) n = -n;
  float glowing = max(vLamp - .25, 0.) * 1.33, flood = min(vLamp, .25) * 4.;
  #ifdef DECAL
  float g1 = texture2D(grain, vWorld / 5.3).r, g2 = texture2D(grain, vWorld / 47.).r;
  col *= .8 + .42 * g1 * g2;
  vec2 fw = fwidth(vUv);
  float joint = max(1. - smoothstep(0., .1 + fw.x, abs(mod(vUv.x + 3.75, 7.5) - 3.75)), 1. - smoothstep(0., .1 + fw.y, abs(mod(vUv.y + 3.75, 7.5) - 3.75)));
  col *= 1. - .3 * joint * (1. - vLamp) * min(1., .16 / (max(fw.x, fw.y) + .03));
  col *= mix(1., .58 + .66 * clamp(sun.y * 1.25 + .1, 0., 1.), relief) * 1.12;
  float dark = 0.;
  vec2 su = (vWorld - shadeBox.xy) * shadeBox.z + .5, se = min(su, 1. - su);
  if (shadeBox.w > 0. && se.x > 0. && se.y > 0.) dark = texture2D(shade, su).r * smoothstep(0., .05, min(se.x, se.y)) * shadeBox.w;
  vec2 ju = (vWorld - jetBox.xy) * jetBox.z + .5, je = min(ju, 1. - ju);
  if (jetBox.w > 0. && je.x > 0. && je.y > 0.) dark = max(dark, texture2D(jetShade, ju).r * jetBox.w);
  col *= mix(vec3(1.), vec3(.5, .54, .66), dark);
  glowing = 0.;
  flood = 1.;
  #else
  float lit = clamp(dot(n, sun) * 1.1 + .1, 0., 1.) * clamp(sun.y * 6. + .25, 0., 1.);
  col *= (.44 + .14 * n.y + .74 * lit) * 1.12;
  #ifdef DECK
  float d1 = texture2D(grain, vUv / 5.3).r, d2 = texture2D(grain, vUv / 47.).r;
  col *= .8 + .44 * d1 * d2;
  vec2 ju = (vWorld - jetBox.xy) * jetBox.z + .5, je = min(ju, 1. - ju);
  if (jetBox.w > 0. && je.x > 0. && je.y > 0.) col *= mix(vec3(1.), vec3(.5, .54, .66), texture2D(jetShade, ju).r * jetBox.w * step(.5, n.y));
  #endif
  #endif
  if (cloudBox.w > 0.) col *= mix(vec3(1.), vec3(.56, .6, .7), min(1., texture2D(cloudShade, (vWorld - cloudBox.xy) * cloudBox.z + .5).r) * cloudBox.w);
  if (night > 0.) col = mix(col, col * (vec3(.06, .1, .2) + vec3(1., .8, .56) * .42 * flood) + vec3(1., .78, .48) * glowing, night);
  gl_FragColor = vec4(veil(col, vView, vTop), 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

export const mat = (x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), new T.Vector3(sx, sy, sz))
export const box = (w, h, d) => new T.BoxGeometry(w, h, d)
export const tube = (top, bottom, h, n = 10, open = false, from = 0, sweep = Math.PI * 2, rows = 1) => new T.CylinderGeometry(top, bottom, h, n, rows, open, from, sweep)
const rnd = (a, b = 0) => { const t = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return t - Math.floor(t) }

export function kit(high) {
  const pos = [], nor = [], tin = [], gnd = [], uvs = [], idx = []
  const frame = new T.Matrix4(), full = new T.Matrix4(), nm = new T.Matrix3(), v = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), la = new T.Vector3(), lb = new T.Vector3(), lc = new T.Vector3()
  let ground = 0, count = 0
  return {
    frame,
    at(g) { ground = g },
    put(geo, color, local, lamp = 0) {
      full.copy(frame)
      if (local) full.multiply(local)
      nm.getNormalMatrix(full)
      const fn = typeof color === 'function', own = color === null ? geo.attributes.tint : null
      const g = fn && geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, n = g.attributes.normal, base = count, glow = Math.round(lamp * 255)
      let hex = fn ? 0 : color
      for (let i = 0; i < p.count; i++) {
        if (fn && i % 3 === 0) {
          la.fromBufferAttribute(p, i); lb.fromBufferAttribute(p, i + 1); lc.fromBufferAttribute(p, i + 2)
          a.copy(la).applyMatrix4(full); b.copy(lb).applyMatrix4(full); c.copy(lc).applyMatrix4(full)
          const face = b.clone().sub(a).cross(c.clone().sub(a)).normalize()
          hex = color(i / 3, face, a.add(b).add(c).multiplyScalar(1 / 3), la.add(lb).add(lc).multiplyScalar(1 / 3))
        }
        v.fromBufferAttribute(p, i).applyMatrix4(full)
        pos.push(v.x, v.y, v.z)
        v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize()
        nor.push(v.x, v.y, v.z)
        if (own) tin.push(own.getX(i) * 255, own.getY(i) * 255, own.getZ(i) * 255, glow)
        else tin.push(hex >> 16 & 255, hex >> 8 & 255, hex & 255, glow)
        gnd.push(ground)
        uvs.push(0, 0)
      }
      if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(base + g.index.getX(i))
      else for (let i = 0; i < p.count; i++) idx.push(base + i)
      count += p.count
    },
    slab(corners, hex, paint = 0, lift = .06) {
      const base = count
      for (const q of corners) {
        pos.push(q[0], 0, q[1])
        nor.push(0, 1, 0)
        tin.push(hex >> 16 & 255, hex >> 8 & 255, hex & 255, paint * 255)
        gnd.push(high(q[4], q[5]) + lift)
        uvs.push(q[2], q[3])
      }
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3)
      count += 4
    },
    get size() { return count },
    build(flat) {
      const geo = new T.BufferGeometry()
      geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
      geo.setAttribute('normal', new T.Float32BufferAttribute(nor, 3))
      geo.setAttribute('tint', new T.BufferAttribute(new Uint8Array(tin), 4, true))
      if (high) geo.setAttribute('ground', new T.Float32BufferAttribute(gnd, 1))
      if (flat) geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
      geo.setIndex(count > 65535 ? new T.Uint32BufferAttribute(idx, 1) : new T.Uint16BufferAttribute(idx, 1))
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, g0 = Infinity, g1 = -Infinity
      for (let i = 0; i < count; i++) {
        const x = pos[i * 3], z = pos[i * 3 + 2], g = (high ? gnd[i] : 0) + pos[i * 3 + 1]
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; if (g < g0) g0 = g; if (g > g1) g1 = g
      }
      geo.boundingSphere = count ? new T.Sphere(new T.Vector3((x0 + x1) / 2, (g0 + g1) / 2, (z0 + z1) / 2), Math.hypot(x1 - x0, z1 - z0, g1 - g0) / 2 + 2) : new T.Sphere()
      return geo
    }
  }
}

export function statue(made) {
  const root = made.jet, pose = made.gear.children.map(l => [l.rotation.x, l.position.y]), shown = made.gear.visible, p0 = root.position.clone(), q0 = root.quaternion.clone()
  root.position.set(0, 0, 0)
  root.quaternion.identity()
  made.gear.visible = true
  for (const l of made.gear.children) { l.rotation.x = 0; l.position.y = -.4 }
  root.updateMatrixWorld(true)
  const k = kit(null)
  root.traverse(o => {
    if (!o.isMesh || made.flames.includes(o)) return
    const m = o.material, g = o.geometry
    if (!g.attributes.normal || m.isShaderMaterial || m.blending === T.AdditiveBlending || m.map && m.isMeshBasicMaterial) return
    let seen = true
    for (let q = o; q && q !== root; q = q.parent) if (!q.visible && q !== made.gear) seen = false
    if (!seen) return
    k.put(g, m.isMeshPhysicalMaterial || m.transparent ? 0x1a2830 : m.color ? m.color.getHex() : 0x808080, o.matrixWorld)
  })
  made.gear.visible = shown
  made.gear.children.forEach((l, i) => { l.rotation.x = pose[i][0]; l.position.y = pose[i][1] })
  root.position.copy(p0)
  root.quaternion.copy(q0)
  root.updateMatrixWorld(true)
  const geo = k.build()
  geo.computeBoundingBox()
  return {geo, lift: -geo.boundingBox.min.y}
}

const CAMO = [0x7a745c, 0x55603f, 0x655340, 0x8a836a]
const camo = seed => (t, n, c) => CAMO[Math.floor(rnd(Math.floor(c.x / 8) + seed * 13, Math.floor(c.z / 10) + Math.floor(c.y / 4) * 7) * CAMO.length)]
const turf = seed => (t, n) => n.y > .6 ? [0x6c7743, 0x626f3f, 0x767c4b][Math.floor(rnd(t, seed) * 3)] : [0x837556, 0x786b4d, 0x8c7e5d][Math.floor(rnd(t + 9, seed) * 3)]

function berm(len, low = 8, high = 2.4, h = 4.8) {
  const g = box(low, h + 2, len), p = g.attributes.position
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setX(i, p.getX(i) * high / low)
  g.translate(0, h / 2 - 1, 0)
  g.computeVertexNormals()
  return g
}

function vault(r, depth, n = 14, rows = 4) {
  const g = tube(r, r, depth, n, true, Math.PI / 2, Math.PI, rows)
  g.rotateX(Math.PI / 2)
  return g
}

function shelter(k, seed) {
  const R = 11.5, D = 32, H = .72
  k.put(vault(R, D), camo(seed), mat(0, 0, 0, 0, 0, 0, 1, H, 1))
  k.put(new T.CircleGeometry(R, 14, 0, Math.PI), 0x8a846c, mat(0, 0, D / 2, 0, 0, 0, 1, H, 1))
  k.put(new T.CircleGeometry(R, 14, 0, Math.PI), 0x7c765f, mat(0, 0, -D / 2, Math.PI, 0, 0, 1, H, 1))
  k.put(box(15.5, 5.6, .3), 0x0c0d0e, mat(0, 2.8, D / 2 + .1))
  k.put(box(5.4, 5.9, .5), 0x475040, mat(-6.2, 2.95, D / 2 + .45))
  k.put(box(5.4, 5.9, .5), 0x475040, mat(6.2, 2.95, D / 2 + .45))
  k.put(box(2 * R + 1.5, 2.2, D + 1.5), 0x77735f, mat(0, -1, 0))
  k.put(box(20, 2.2, 16), 0x8c8a82, mat(0, -1.02, D / 2 + 8))
  k.put(box(5, 2.6, 3), 0x6a6756, mat(0, 5.2, -D / 2 - 1.2))
}

function pen(k, seed) {
  const W = 25, D = 30, paint = turf(seed)
  k.put(berm(D), paint, mat(-(W / 2 + 4), 0, 0))
  k.put(berm(D), paint, mat(W / 2 + 4, 0, 0))
  k.put(berm(W + 16), paint, mat(0, 0, -(D / 2 + 4), Math.PI / 2))
  k.put(box(W, 2.2, D + 8), 0x8c8a82, mat(0, -1.02, 4))
}

function hangar(k, seed) {
  const W = 44, D = 56, H = 9, paint = camo(seed)
  k.put(box(W, H + 2, D), paint, mat(0, H / 2 - 1, 0))
  k.put(vault(W / 2, D, 12, 3), paint, mat(0, H, 0, 0, 0, 0, 1, .3, 1))
  k.put(new T.CircleGeometry(W / 2, 12, 0, Math.PI), 0x6a705c, mat(0, H, D / 2, 0, 0, 0, 1, .3, 1))
  k.put(new T.CircleGeometry(W / 2, 12, 0, Math.PI), 0x6a705c, mat(0, H, -D / 2, Math.PI, 0, 0, 1, .3, 1))
  k.put(box(34, 8, .4), 0x3f463a, mat(0, 4, D / 2 + .15))
  for (const x of [-8.5, 0, 8.5]) k.put(box(.3, 8, .5), 0x2a2f28, mat(x, 4, D / 2 + .2))
  k.put(box(W + 8, 2.2, 26), 0x8c8a82, mat(0, -1.02, D / 2 + 13))
}

function tower(k) {
  const turn = Math.PI / 8
  k.put(box(26, 9, 15), 0xb7b19f, mat(0, 3, -5))
  k.put(box(26.8, .5, 15.8), 0x7f7c70, mat(0, 7.7, -5))
  k.put(box(21, 1.3, .2), 0x1d2c34, mat(0, 5.1, 2.6), .45)
  k.put(box(21, 1.3, .2), 0x1d2c34, mat(0, 2, 2.6), .2)
  k.put(box(7, 27, 7), 0xc6c0ae, mat(0, 11.5, 7))
  k.put(box(7.2, 1, 7.2), 0x9a3a2c, mat(0, 21.6, 7))
  k.put(box(7.2, 1, 7.2), 0xe6e2d4, mat(0, 20.6, 7))
  k.put(tube(6.8, 5, 1.4, 8), 0x8f8b7e, mat(0, 25.5, 7, turn))
  k.put(tube(7.4, 6.5, 3.3, 8, true), 0x1d3038, mat(0, 27.85, 7, turn), .6)
  k.put(tube(7.9, 7.9, .5, 8), 0x7f7c70, mat(0, 29.75, 7, turn))
  k.put(box(1.2, 1, 1.2), 0x4c5154, mat(0, 30.5, 7))
  k.put(tube(.1, .15, 8, 6), 0xd9d7cf, mat(2.6, 34, 7))
  k.put(tube(.07, .09, 5, 6), 0xd9d7cf, mat(-2.4, 32.5, 5.5))
}

function mast(k) {
  k.put(tube(2.7, 3.6, 17, 10), 0xb3ae9e, mat(0, 6.5, 0))
  k.put(tube(4.9, 4.5, .6, 10), 0x7f7c70, mat(0, 15.3, 0))
  k.put(box(9, 5, 7), 0x9d998b, mat(8.5, 1.5, 0))
  k.put(box(9.4, .4, 7.4), 0x7f7c70, mat(8.5, 4.2, 0))
}

function shed(k) {
  k.put(box(20, 7, 10), 0x99958a, mat(0, 2.5, 0))
  k.put(box(20.8, .4, 10.8), 0x5e5b52, mat(0, 6.2, 0))
  for (const x of [-6.2, 0, 6.2]) k.put(box(5, 4.4, .3), 0x8f2219, mat(x, 2.2, 5.1))
  k.put(box(3.2, 10, 3.2), 0x99958a, mat(8.4, 4, -3.4))
  k.put(box(3.6, 1.7, 3.6), 0x1d2c34, mat(8.4, 9.8, -3.4), .5)
  k.put(box(4, .3, 4), 0x5e5b52, mat(8.4, 10.8, -3.4))
}

function caravan(k) {
  k.put(new T.BoxGeometry(5.2, 2.4, 2.4, 4, 2, 2), (t, n, c, l) => Math.floor((l.x + 2.6) / 1.3 + .001) + Math.floor((l.y + 1.2) / 1.2 + .001) + Math.floor((l.z + 1.2) / 1.2 + .001) & 1 ? 0xb8281d : 0xe9e5d9, mat(0, 1.75, 0))
  k.put(box(1.7, .9, 1.7), 0x1d2c34, mat(.6, 3.35, 0), .5)
  k.put(box(4.4, .5, 2), 0x151617, mat(0, .35, 0))
}

const SEG = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgecd', 'abc', 'abcdefg', 'abfgcd']

const BAY = {R: 13.5, D: 36, H: .78, T: 1}

function bay(k, seed, n) {
  const {R, D, H, T: thick} = BAY, out = R + thick, wall = 0xa9a99c
  k.put(vault(out, D, 20, 5), camo(seed), mat(0, 0, 0, 0, 0, 0, 1, H, 1))
  k.put(vault(R, D, 20, 1), wall, mat(0, 0, 0, 0, 0, 0, 1, H, 1), .18)
  for (const e of [1, -1]) k.put(new T.RingGeometry(R - .02, out + .02, 20, 1, 0, Math.PI), 0x8d8a76, mat(0, 0, e * D / 2, 0, 0, 0, 1, H, 1))
  for (const e of [1, -1]) {
    k.put(box(thick + .1, 3.2, D), 0x77735f, mat(e * (R + thick / 2), -1.3, 0))
    k.put(box(.9, 9.4, 1.1), 0x565f4d, mat(e * (R + 9.8), 4.7, D / 2 + 1))
    k.put(box(9, 9, .7), 0x5d674f, mat(e * (R + 5), 4.5, D / 2 + 1))
    for (let i = 0; i < 4; i++) k.put(box(.25, 9, .95), 0x434b3b, mat(e * (R + 1.4 + i * 2.4), 4.5, D / 2 + 1))
    for (let i = 0; i < 5; i++) k.put(box(.35, .16, 4.4), 0xf6f3e4, mat(e * 4.2, (R - .5) * H * Math.sqrt(1 - (4.2 / R) ** 2), -D / 2 + 4.5 + i * 6.75), 1)
  }
  for (let i = 0; i < 6; i++) k.put(tube(R - .02, R - .02, .5, 20, true, Math.PI / 2, Math.PI).rotateX(Math.PI / 2), 0x868779, mat(0, 0, -D / 2 + 3 + i * 6, 0, 0, 0, .985, H * .985, 1), .18)
  for (const [x, z, w, h, d, c] of [[-10.6, -9, 1.5, 1.2, 2.6, 0xb8892a], [-10.7, -4, 1.2, 1.7, 1.2, 0x8e2f27], [-10.6, 3, 1.4, .9, 3.4, 0x4d5a45], [10.7, -10, 1.3, 1.6, 2, 0x3d5268], [10.6, -5.6, 1.5, 1, 2.8, 0xb8892a], [10.8, 5, .9, 1.5, .9, 0x8e2f27]]) k.put(box(w, h, d), c, mat(x, h / 2 + .1, z), .18)
  k.put(box(4.2, 2.2, .12), 0x23281f, mat(0, (R + thick) * H + 1.2, D / 2 - .4))
  String(n).split('').forEach((ch, i, all) => digit(k, +ch, (i - (all.length - 1) / 2) * 1.2, (R + thick) * H + 1.2, D / 2 - .3, 1.3))
  k.put(box(.3, 1.6, .3), 0x565f4d, mat(-1.6, (R + thick) * H - .1, D / 2 - .5))
  k.put(box(.3, 1.6, .3), 0x565f4d, mat(1.6, (R + thick) * H - .1, D / 2 - .5))
}

function digit(k, d, x, y, z, s) {
  const w = .62 * s, h = 1.2 * s, t = .17 * s
  const bars = {a: [0, h / 2, 1], d: [0, -h / 2, 1], g: [0, 0, 1], f: [-w / 2, h / 4, 0], b: [w / 2, h / 4, 0], e: [-w / 2, -h / 4, 0], c: [w / 2, -h / 4, 0]}
  for (const ch of SEG[d]) {
    const q = bars[ch]
    k.put(q[2] ? box(w + t, t, .04) : box(t, h / 2 + t, .04), 0xf3f1e7, mat(x + q[0], y + q[1], z), 1)
  }
}

function board(k, n) {
  k.put(box(2.1, 2.1, .14), 0x0d0e0f, mat(0, 2.15, 0))
  k.put(box(.12, 1.2, .12), 0x585b5d, mat(-.7, .55, 0))
  k.put(box(.12, 1.2, .12), 0x585b5d, mat(.7, .55, 0))
  if (n < 10) digit(k, n, 0, 2.15, .09, 1.1)
  else { digit(k, Math.floor(n / 10) % 10, -.47, 2.15, .09, .8); digit(k, n % 10, .47, 2.15, .09, .8) }
}

function post(k) {
  for (let i = 0; i < 5; i++) k.put(box(.7, 1.4, .7), i & 1 ? 0x161616 : 0xd9a61d, mat(0, .3 + i * 1.4, 0))
  k.put(box(2.4, 2.4, 2.4), 0x545c45, mat(2.2, .6, 0))
}

function pole(k) {
  k.put(tube(.07, .11, 8.6, 6), 0xdedbd0, mat(0, 3.3, 0))
  k.put(tube(.13, .13, 1, 6), 0xb8281d, mat(0, 2, 0))
  k.put(tube(.12, .12, 1, 6), 0xb8281d, mat(0, 5, 0))
}

function lamp(k, h = 11) {
  k.put(box(.22, h + 1, .22), 0x6d7072, mat(0, h / 2 - .5, 0))
  k.put(box(1.4, .3, .5), 0x3c3f41, mat(0, h, .2))
}

function sock() {
  const k = kit(null), g = tube(.26, .56, 3.6, 10, true, 0, Math.PI * 2, 5)
  g.rotateZ(-Math.PI / 2)
  g.translate(1.8, 0, 0)
  k.put(g, (t, n, c, l) => Math.floor(l.x / .72) & 1 ? 0xeeeae0 : 0xea6a1a, null)
  return k.build()
}

function tender() {
  const k = kit(null)
  k.put(box(2.7, .9, 9.2), 0x1a1b1c, mat(0, 1.05, 0))
  k.put(box(2.8, 2.3, 6), 0xa81a11, mat(0, 2.6, -1.5))
  k.put(box(2.8, 2.1, 2.6), 0xa81a11, mat(0, 2.5, 3.2))
  k.put(box(2.84, .9, 1.7), 0x16222a, mat(0, 3, 3.75))
  k.put(box(2.86, .28, 6.02), 0xe9e5d9, mat(0, 2.2, -1.5))
  k.put(tube(.5, .6, .5, 8), 0x8f9294, mat(0, 3.95, .2))
  k.put(box(.2, .2, 2.2), 0x8f9294, mat(0, 4.15, 1.3))
  k.put(box(1.5, .22, .4), 0x2a4fb0, mat(0, 3.68, 3.4))
  for (const z of [-3.4, -1.9, 3.1]) for (const x of [-1.25, 1.25]) {
    const w = tube(.62, .62, .5, 10)
    w.rotateZ(Math.PI / 2)
    k.put(w, 0x101112, mat(x, .62, z))
  }
  return k.build()
}

export function dish() {
  const k = kit(null), panel = tube(9, 9, 4.4, 8, true, -.55, 1.1, 4)
  panel.translate(0, 0, -8.6)
  k.put(panel, (t, n, c, l) => Math.floor((l.y + 2.2) / 1.1 + .001) & 1 ? 0xdcd9cf : 0xc94a1f, mat(0, 3.7, 0))
  k.put(box(.3, .3, 4.4), 0x9a9c9c, mat(0, 2.7, -2.3, 0, .22))
  k.put(box(.9, .7, .7), 0x6f7273, mat(0, 3.2, -4.5))
  k.put(box(2.2, 1.6, 2.2), 0x8b8e8e, mat(0, .8, 0))
  k.put(box(.25, 3.4, .25), 0x8b8e8e, mat(-2.4, 2.5, .3, 0, 0, .7))
  k.put(box(.25, 3.4, .25), 0x8b8e8e, mat(2.4, 2.5, .3, 0, 0, -.7))
  return k.build()
}

const SOLID = {shelter: [12.5, 17, 9, 'a shelter'], pen: [18, 21, 5.2, 'a blast pen'], hangar: [23, 29, 17, 'a hangar'], tower: [13.5, 13, 35, 'the tower'], mast: [5, 5, 22, 'the radar'], shed: [10.6, 5.6, 7, 'the crash bay'], jet: [7.5, 10.5, 6.5, 'a parked aircraft'], caravan: [2.9, 1.5, 3.9, 'the runway caravan'], board: [1.2, .3, 3.4, 'a distance board'], post: [1.8, 1.4, 6.6, 'the barrier'], pole: [.4, .4, 7.8, 'the windsock'], lamp: [.4, .4, 11.5, 'a floodlight']}

const SHIFTS = [[0, 0]]
for (const dc of [0, 70, 140, 210, 280]) for (const da of [0, 90, -90, 180, -180, 270, -270]) if (dc || da) SHIFTS.push([da, dc])

export const coat = (land, defines = {}, extra = {}) => new T.ShaderMaterial({uniforms: {...land.shared}, vertexShader: vertex, fragmentShader: fragment, side: T.DoubleSide, defines, ...extra})

export function airbase(scene, land, glow, options = {}) {
  const group = new T.Group(), bases = new Map(), high = land.height
  const solid = new T.ShaderMaterial({uniforms: {...land.shared}, vertexShader: vertex, fragmentShader: fragment, side: T.DoubleSide})
  const flat = new T.ShaderMaterial({uniforms: {...land.shared}, vertexShader: vertex, fragmentShader: fragment, defines: {DECAL: 1}, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8, depthWrite: false})
  let version = 0, disposed = false, frame = 0, time = 0, shapes = null
  group.renderOrder = 2
  scene.add(group)
  const lit = new T.Group()
  lit.renderOrder = -4
  group.add(lit)

  const hash = s => { let h = 7; for (const ch of String(s)) h = Math.imul(h, 31) + ch.charCodeAt(0) | 0; return Math.abs(h) }

  async function survey(p) {
    const F = land.frame, Z = 14, n = 2 ** Z, g = {lat: 0, lon: 0}, o = {x: 0, z: 0}, want = new Set(['building', 'aeroway', 'water', 'landcover']), ids = new Map(), site = {blocks: [], ways: [], aprons: [], wet: []}
    for (const s of p.strips) for (let t = -300; t <= s.len + 300; t += 300) for (const c of [-640, -320, 0, 320, 640]) {
      F.geo(s.ax + s.ux * t - s.uz * c, s.az + s.uz * t + s.ux * c, g)
      const tx = Math.floor(mercX(g.lon) * n), ty = Math.floor(mercY(g.lat) * n)
      ids.set(tx + '/' + ty, [tx, ty])
    }
    const jobs = [...ids.values()].slice(0, 20).map(([tx, ty]) => vector(Z, tx, ty, want).then(d => {
      const trace = (layer, ring) => { const pts = []; for (let i = 0; i < ring.length; i += 2) { F.local(mercLat((ty + ring[i + 1] / layer.extent) / n), (tx + ring[i] / layer.extent) / n * 360 - 180, o); pts.push(o.x, o.z) } return pts }
      if (d.building) for (const f of d.building.features) for (const ring of f.rings) {
        const pts = trace(d.building, ring)
        let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity
        for (let i = 0; i < pts.length; i += 2) { x0 = Math.min(x0, pts[i]); x1 = Math.max(x1, pts[i]); z0 = Math.min(z0, pts[i + 1]); z1 = Math.max(z1, pts[i + 1]) }
        site.blocks.push([(x0 + x1) / 2, (z0 + z1) / 2, Math.hypot(x1 - x0, z1 - z0) / 2])
      }
      if (d.aeroway) for (const f of d.aeroway.features) {
        const kind = f.props.class
        if (f.type === 2 && (kind === 'taxiway' || kind === 'runway')) for (const ring of f.rings) { const pts = trace(d.aeroway, ring); for (let i = 0; i + 3 < pts.length; i += 2) site.ways.push([pts[i], pts[i + 1], pts[i + 2], pts[i + 3]]) }
        else if (f.type === 3 && kind === 'apron') for (const ring of f.rings) site.aprons.push(trace(d.aeroway, ring))
      }
      for (const name of ['water', 'landcover']) if (d[name]) for (const f of d[name].features) {
        if (f.type !== 3 || name === 'landcover' && !/sand|rock|wetland|ice/.test(f.props.class || '')) continue
        for (const ring of f.rings) {
          const pts = trace(d[name], ring)
          let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity
          for (let i = 0; i < pts.length; i += 2) { x0 = Math.min(x0, pts[i]); x1 = Math.max(x1, pts[i]); z0 = Math.min(z0, pts[i + 1]); z1 = Math.max(z1, pts[i + 1]) }
          site.wet.push({pts, x0, x1, z0, z1})
        }
      }
    }).catch(() => {}))
    await Promise.race([Promise.all(jobs), new Promise(r => setTimeout(r, 4000))])
    return site
  }

  function free(p, x, z, r, own, site, taken) {
    if (land.surface(x, z) === 2) return false
    for (const s of p.strips) {
      const dx = x - s.ax, dz = z - s.az, along = dx * s.ux + dz * s.uz, across = Math.abs(dx * s.uz - dz * s.ux)
      if (s === own) { if (across < s.half + 30 + r) return false; continue }
      if (along > -260 - r && along < s.len + 260 + r && across < s.half + 70 + r) return false
    }
    const g = high(x, z)
    let lo = g, hi = g
    for (const [ox, oz] of [[r, 0], [-r, 0], [0, r], [0, -r]]) { const h = high(x + ox, z + oz); if (h < lo) lo = h; if (h > hi) hi = h }
    if (hi - lo > r * .22 + 1.5) return false
    for (const q of taken) if (Math.hypot(x - q.x, z - q.z) < r + q.r + 8) return false
    for (const q of site.blocks) { const m = r + q[2] + 8; if (Math.abs(x - q[0]) < m && Math.abs(z - q[1]) < m && Math.hypot(x - q[0], z - q[1]) < m) return false }
    for (const w of site.ways) {
      const ax = w[2] - w[0], az = w[3] - w[1], len = ax * ax + az * az || 1, t = Math.max(0, Math.min(1, ((x - w[0]) * ax + (z - w[1]) * az) / len))
      if (Math.hypot(x - w[0] - ax * t, z - w[1] - az * t) < r + 16) return false
    }
    for (const ring of site.aprons) if (within(ring, x, z)) return false
    const m = r + 30
    for (const w of site.wet) {
      if (x < w.x0 - m || x > w.x1 + m || z < w.z0 - m || z > w.z1 + m) continue
      if (within(w.pts, x, z) || within(w.pts, x + m, z) || within(w.pts, x - m, z) || within(w.pts, x, z + m) || within(w.pts, x, z - m)) return false
    }
    return true
  }

  function within(ring, x, z) {
    let inside = false
    for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) if (ring[i + 1] > z !== ring[j + 1] > z && x < (ring[j] - ring[i]) * (z - ring[i + 1]) / (ring[j + 1] - ring[i + 1]) + ring[i]) inside = !inside
    return inside
  }

  function crossed(p, x, z, own) {
    for (const s of p.strips) {
      if (s === own) continue
      const dx = x - s.ax, dz = z - s.az, along = dx * s.ux + dz * s.uz, across = Math.abs(dx * s.uz - dz * s.ux)
      if (along > -90 && along < s.len + 90 && across < s.half + 95) return true
    }
    return false
  }

  function burrow(p, site) {
    const want = options.den, s = p.strips[want.strip] || p.strips[0], L = s.len, end = want.end, dir = end ? -1 : 1
    const nx = -s.uz, nz = s.ux, at = (t, c) => { const a = end ? L - t : t; return [s.ax + s.ux * a + nx * c, s.az + s.uz * a + nz * c] }
    const e = L < 1200 ? 40 : 205, reach = s.half + 85
    let best = null
    for (const k of [1, -1]) for (const t of [360, 440, 300, 520, 600, 700, 820]) for (const c of [160, 185, 210]) {
      if (t - e < 80 || t > L - 60) continue
      const mid = at(t, k * (s.half + c)), knots = [mid, at(t, k * reach), at(e, k * reach), at(e, 0)]
      let cost = (t - 360) * .02 + (c - 160) * .1
      const spots = [[mid[0], mid[1], 24, 3]]
      for (let i = 0; i < 3; i++) for (let f = 0; f < 1; f += .1) spots.push([knots[i][0] + (knots[i + 1][0] - knots[i][0]) * f, knots[i][1] + (knots[i + 1][1] - knots[i][1]) * f, 13, 1])
      for (const [x, z, r, w] of spots) {
        for (const q of site.blocks) if (Math.hypot(x - q[0], z - q[1]) < r + q[2]) cost += 40 * w
        for (const q of site.wet) if (x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1 && within(q.pts, x, z)) cost += 60 * w
        if (land.surface(x, z) === 2) cost += 200 * w
        for (const o of p.strips) if (o !== s) { const dx = x - o.ax, dz = z - o.az, al = dx * o.ux + dz * o.uz; if (al > -40 && al < o.len + 40 && Math.abs(dx * o.uz - dz * o.ux) < o.half + r + 10) cost += 60 * w }
      }
      const h = [[0, 0], [18, 0], [-18, 0], [0, 18], [0, -18]].map(q => high(mid[0] + q[0], mid[1] + q[1]))
      cost += Math.max(0, Math.max(...h) - Math.min(...h) - .5) * 25
      if (!best || cost < best.cost) best = {cost, k, t, c: s.half + c, knots, mid}
    }
    if (!best) return null
    const {k, knots, mid} = best, fx = -k * nx, fz = -k * nz, route = [[mid[0] - fx * 24, mid[1] - fz * 24]], turn = 36
    const run = (a, b) => { const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(len / 12)); for (let i = 1; i <= n; i++) route.push([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]) }
    let from = route[0]
    for (let i = 1; i < 3; i++) {
      const c = knots[i], a = knots[i - 1], b = knots[i + 1], la = Math.hypot(a[0] - c[0], a[1] - c[1]), lb = Math.hypot(b[0] - c[0], b[1] - c[1])
      const p0 = [c[0] + (a[0] - c[0]) / la * turn, c[1] + (a[1] - c[1]) / la * turn], p1 = [c[0] + (b[0] - c[0]) / lb * turn, c[1] + (b[1] - c[1]) / lb * turn], o = [p0[0] + p1[0] - c[0], p0[1] + p1[1] - c[1]]
      run(from, p0)
      for (let j = 1; j <= 12; j++) { const f = j / 12 * Math.PI / 2, ca = Math.cos(f), sa = Math.sin(f); route.push([o[0] + (p0[0] - o[0]) * ca + (p1[0] - o[0]) * sa, o[1] + (p0[1] - o[1]) * ca + (p1[1] - o[1]) * sa]) }
      from = p1
    }
    run(from, knots[3])
    const dist = [0]
    for (let i = 1; i < route.length; i++) dist.push(dist[i - 1] + Math.hypot(route[i][0] - route[i - 1][0], route[i][1] - route[i - 1][1]))
    const xs = route.map(q => q[0]), zs = route.map(q => q[1])
    return {x: mid[0], z: mid[1], fx, fz, heading: Math.atan2(fx, -fz), yaw: Math.atan2(fx, fz), route, dist, length: dist[dist.length - 1], hold: dist[dist.length - 1] - s.half - 45, half: s.half, strip: s, box: [Math.min(...xs) - 14, Math.max(...xs) + 14, Math.min(...zs) - 14, Math.max(...zs) + 14]}
  }

  function near(den, x, z) {
    const r = den.route
    let best = Infinity, along = 0
    for (let i = 1; i < r.length; i++) {
      const ax = r[i][0] - r[i - 1][0], az = r[i][1] - r[i - 1][1], t = Math.max(0, Math.min(1, ((x - r[i - 1][0]) * ax + (z - r[i - 1][1]) * az) / (ax * ax + az * az || 1)))
      const d = Math.hypot(x - r[i - 1][0] - ax * t, z - r[i - 1][1] - az * t)
      if (d < best) { best = d; along = den.dist[i - 1] + (den.dist[i] - den.dist[i - 1]) * t }
    }
    return {off: best, along}
  }

  function paved(x, z) {
    const b = land.home && bases.get(land.home), d = b && b.den
    return !!d && x > d.box[0] && x < d.box[1] && z > d.box[2] && z < d.box[3] && near(d, x, z).off < 11.5
  }

  function plan(p, k, site, den) {
    const s = p.strips.reduce((a, b) => (b.paved ? b.len : b.len * .5) > (a.paved ? a.len : a.len * .5) ? b : a), L = s.len, half = s.half, mil = !!p.row[9], seed = hash(p.row[0])
    const nx = -s.uz, nz = s.ux, items = [], pads = [], lost = [], taken = den ? [{x: den.x, z: den.z, r: 26}, ...den.route.map(q => ({x: q[0], z: q[1], r: 11}))] : []
    const at = (a, c) => [s.ax + s.ux * a + nx * c, s.az + s.uz * a + nz * c]
    const face = Math.atan2(-k * nx, -k * nz), up = Math.atan2(s.ux, s.uz), down = Math.atan2(-s.ux, -s.uz)
    const far = c => k * (half + c)
    const place = (kind, a, c, yaw, r, more) => {
      for (const [da, dc] of r ? SHIFTS : [[0, 0]]) {
        const q = at(a + da, c + k * dc)
        if (r ? !free(p, q[0], q[1], r, s, site, taken) : crossed(p, q[0], q[1], s)) continue
        const item = {kind, x: q[0], z: q[1], yaw, r, ...more}
        items.push(item)
        if (r) taken.push(item)
        return item
      }
      lost.push(kind)
      return null
    }
    const big = L >= 1700
    place('tower', L * .5 + 70, far(250), face, 16)
    const bay = place('shed', L * .5 - 50, far(108), face, 0)
    if (bay) {
      bay.trucks = [at(L * .5 - 57, far(84)), at(L * .5 - 43, far(84))]
      pads.push({a0: L * .5 - 59, a1: L * .5 - 41, c0: far(2.5), c1: far(72)}, {a0: L * .5 - 76, a1: L * .5 - 24, c0: far(72), c1: far(122)})
    }
    place('pole', Math.min(330, L * .2), -far(70), 0, 0)
    place('pole', L - Math.min(330, L * .2), -far(70), 0, 0)
    if (mil) {
      for (const end of [0, 1]) {
        if (!big && end) continue
        const dir = end ? -1 : 1, a = t => end ? L - t : t
        if (crossed(p, ...at(a(100), far(50)), s)) continue
        pads.push({a0: Math.min(a(22), a(178)), a1: Math.max(a(22), a(178)), c0: far(2.5), c1: far(92), line: true})
        for (const t of [72, 124]) {
          const d = [-k * nx * .82 + dir * s.ux * .57, -k * nz * .82 + dir * s.uz * .57]
          place('jet', a(t), far(52), Math.atan2(-d[0], -d[1]), 0, {type: 0})
        }
        place('lamp', a(30), far(88), face, 0)
        place('lamp', a(170), far(88), face, 0)
        place('caravan', a(215), -far(40), up, 0)
        for (const c of [-(half + 5), half + 5]) place('post', a(-46), c, c > 0 ? down : up, 0)
      }
      if (L >= 1500) {
        for (let m = 1; L - m * 304.8 > 140; m++) place('board', L - m * 304.8, -(half + 9), down, 0, {n: m})
        for (let m = 1; m * 304.8 < L - 140; m++) place('board', m * 304.8, half + 9, up, 0, {n: m})
      }
      if (big) {
        const n = L > 2400 ? 6 : 4
        for (let i = 0; i < n; i++) place('shelter', L * .1 + 60 + i * 80, far(220 + (i % 2) * 110), face, 20, {seed: seed + i})
        for (let i = 0; i < 4; i++) place('pen', L * .62 + i * 58, far(205), face, 21, {seed: seed + i * 3, type: 1})
        for (let i = 0; i < 2; i++) place('hangar', L * .62 + 40 + i * 76, far(370), face, 32, {seed: seed + 40 + i})
        place('mast', L * .93, far(290), face, 9)
      }
    }
    if (den) {
      for (let i = items.length - 1; i >= 0; i--) if (!items[i].r && near(den, items[i].x, items[i].z).off < (items[i].kind === 'jet' ? 24 : 14)) items.splice(i, 1)
      items.push({kind: 'bay', x: den.x, z: den.z, yaw: den.yaw, r: 26, seed: seed + 70, n: 1 + seed % 9})
    }
    let crowd = 0
    for (const q of site.blocks) {
      const dx = q[0] - s.ax, dz = q[1] - s.az, along = dx * s.ux + dz * s.uz, across = (dx * nx + dz * nz) * k
      if (along > -100 && along < L + 100 && across > half + 130 && across < half + 600) crowd++
    }
    return {s, k, items, pads, lost, mil, seed, at, face, score: lost.length * 40 + crowd}
  }

  function raise(p) {
    const b = {p, ready: false, dead: false, meshes: [], movers: [], items: [], alarm: 0}
    bases.set(p, b)
    b.promise = (async () => {
      const s = p.strips[0], probes = []
      for (let t = 0; t <= 1.001; t += .25) for (const c of [-420, 420]) probes.push([s.ax + s.ux * s.len * t - s.uz * c, s.az + s.uz * s.len * t + s.ux * c])
      await Promise.all(probes.map(q => land.need(q[0], q[1]).catch(() => {})))
      if (b.dead || disposed) return
      const site = await survey(p)
      if (b.dead || disposed) return
      const den = options.den && p === land.home ? burrow(p, site) : null, one = plan(p, 1, site, den), two = plan(p, -1, site, den), pick = one.score < two.score || one.score === two.score && hash(p.row[0]) % 2 ? one : two
      b.plan = pick
      b.den = den
      b.items = pick.items
      construct(b)
      b.ready = true
    })().catch(() => {})
    return b
  }

  function construct(b) {
    for (const m of b.meshes) { m.removeFromParent(); m.geometry.dispose() }
    for (const m of b.movers) group.remove(m.mesh)
    b.meshes = []
    b.movers = []
    const p = b.p, plan = b.plan, k = kit(high), d = kit(high), type = options.type ? options.type() : 0, fleet = options.fleet ? options.fleet() : 1
    if (!shapes) shapes = {sock: sock(), tender: tender(), dish: dish()}
    const still = [], flash = [], jets = []
    const light = (list, x, y, z, r, g, bl, size) => list.push(x - p.x, y, z - p.z, r, g, bl, size)
    for (const it of b.items) {
      if (it.gone) continue
      const g = high(it.x, it.z)
      it.g = g
      k.at(g)
      k.frame.copy(mat(it.x - p.x, 0, it.z - p.z, it.yaw))
      if (it.kind === 'shelter') shelter(k, it.seed)
      else if (it.kind === 'bay') bay(k, it.seed, it.n)
      else if (it.kind === 'pen') { pen(k, it.seed); jets.push({x: it.x, z: it.z, yaw: it.yaw + Math.PI, g, type: it.type}) }
      else if (it.kind === 'hangar') { hangar(k, it.seed); light(still, it.x, g + 16.4, it.z, 1, .1, .08, 3.2) }
      else if (it.kind === 'tower') { tower(k); const c = Math.cos(it.yaw), sn = Math.sin(it.yaw); it.top = [it.x + sn * 7, g + 31.4, it.z + c * 7]; light(still, it.x + sn * 7 + c * 2.6, g + 38.2, it.z + c * 7 - sn * 2.6, 1, .1, .08, 3.6) }
      else if (it.kind === 'mast') { mast(k); light(still, it.x, g + 21.5, it.z, 1, .1, .08, 3.2); const m = new T.Mesh(shapes.dish, solid); m.position.set(it.x, g + 15.6, it.z); group.add(m); b.movers.push({kind: 'dish', mesh: m}) }
      else if (it.kind === 'shed') {
        shed(k)
        for (const [i, q] of it.trucks.entries()) {
          const m = new T.Mesh(shapes.tender, solid), t = {kind: 'truck', mesh: m, x: q[0], z: q[1], yaw: it.yaw, v: 0, home: [q[0], q[1], it.yaw], goal: null, slot: i}
          m.position.set(t.x, high(t.x, t.z), t.z)
          m.rotation.y = t.yaw
          group.add(m)
          b.movers.push(t)
        }
      }
      else if (it.kind === 'caravan') caravan(k)
      else if (it.kind === 'board') board(k, it.n)
      else if (it.kind === 'post') post(k)
      else if (it.kind === 'lamp') { lamp(k); light(still, it.x, g + 11.1, it.z, 1, .93, .8, 6) }
      else if (it.kind === 'pole') {
        pole(k)
        const m = new T.Mesh(shapes.sock, solid)
        m.position.set(it.x, g + 7.5, it.z)
        m.rotation.order = 'YZX'
        group.add(m)
        b.movers.push({kind: 'sock', mesh: m, seed: it.x})
      }
      else if (it.kind === 'jet') jets.push({x: it.x, z: it.z, yaw: it.yaw, g, type: it.type, lit: .25})
    }
    for (const j of jets) {
      const model = options.parked ? options.parked((type + j.type) % fleet) : null
      if (!model) continue
      k.at(j.g)
      k.frame.copy(mat(j.x - p.x, model.lift, j.z - p.z, j.yaw))
      k.put(model.geo, null, null, j.lit || 0)
    }
    for (const pad of plan.pads) {
      const c0 = Math.min(pad.c0, pad.c1), c1 = Math.max(pad.c0, pad.c1), q = (a, c) => { const w = plan.at(a, c); return [w[0] - p.x, w[1] - p.z, a, c, w[0], w[1]] }
      const world = (a, c) => { const w = plan.at(a, c); return [w[0], w[1]] }
      d.slab([q(pad.a0, c0), q(pad.a1, c0), q(pad.a1, c1), q(pad.a0, c1)], 0x8f8e89, 0, .05)
      if (pad.line) {
        const mid = (pad.a0 + pad.a1) / 2, edge = plan.k > 0 ? c0 : c1, deep = plan.k > 0 ? c0 + 50 : c1 - 50, w = .22
        d.slab([q(mid - w, edge), q(mid + w, edge), q(mid + w, deep), q(mid - w, deep)], 0xc7a02a, 1, .08)
        d.slab([q(pad.a0 + 14, deep - w), q(pad.a1 - 14, deep - w), q(pad.a1 - 14, deep + w), q(pad.a0 + 14, deep + w)], 0xc7a02a, 1, .08)
        for (let a = pad.a0; a <= pad.a1 + .1; a += 26) for (const c of [plan.k > 0 ? c1 : c0]) { const w2 = world(a, c); light(still, w2[0], high(w2[0], w2[1]) + .35, w2[1], .16, .32, 1, 1.5) }
      }
    }
    if (b.den) {
      const den = b.den, r = den.route, side = r.map((q, i) => { const a = r[Math.max(0, i - 1)], c = r[Math.min(r.length - 1, i + 1)], l = Math.hypot(c[0] - a[0], c[1] - a[1]); return [-(c[1] - a[1]) / l, (c[0] - a[0]) / l] })
      const q = (i, o) => { const x = r[i][0] + side[i][0] * o, z = r[i][1] + side[i][1] * o; return [x - p.x, z - p.z, den.dist[i], o, x, z] }
      const last = r.findIndex((w, i) => den.dist[i] > den.length - den.half - 1), stop = last < 0 ? r.length - 1 : last
      const ribbon = (o0, o1, hex, paint, lift, to) => { for (let i = 1; i <= to; i++) d.slab([q(i - 1, o0), q(i, o0), q(i, o1), q(i - 1, o1)], hex, paint, lift) }
      ribbon(-11, 0, 0x85847f, 0, .05, stop)
      ribbon(0, 11, 0x85847f, 0, .05, stop)
      ribbon(-.2, .2, 0xd9a91f, 1, .09, r.length - 1)
      ribbon(-10.6, -10.35, 0xd9a91f, 1, .09, stop - 1)
      ribbon(10.35, 10.6, 0xd9a91f, 1, .09, stop - 1)
      const e = r[r.length - 1], f = r[r.length - 2], l = Math.hypot(e[0] - f[0], e[1] - f[1]), ux = (e[0] - f[0]) / l, uz = (e[1] - f[1]) / l
      const bar = (back, w, o0, o1) => d.slab([[back, o0], [back - w, o0], [back - w, o1], [back, o1]].map(([a, o]) => { const x = e[0] - ux * a - uz * o, z = e[1] - uz * a + ux * o; return [x - p.x, z - p.z, a, o, x, z] }), 0xe0b024, 1, .1)
      const hold = den.length - den.hold
      bar(hold + 1.6, .35, -10.3, 10.3)
      bar(hold + .8, .35, -10.3, 10.3)
      for (let o = -10.2; o < 10; o += 2) { bar(hold, .35, o, o + 1); bar(hold - .8, .35, o, o + 1) }
      let next = 60
      for (let i = 1; i < stop; i++) if (den.dist[i] > next) { next += 24; for (const o of [-12, 12]) { const w = q(i, o); light(still, w[4], high(w[4], w[5]) + .4, w[5], .16, .32, 1, 1.6) } }
      for (const o of [-12.5, 12.5]) { const x = e[0] - ux * hold - uz * o, z = e[1] - uz * hold + ux * o; light(still, x, high(x, z) + .7, z, 1, .7, .1, 2.4) }
    }
    if (k.size) {
      const m = new T.Mesh(k.build(), solid)
      m.position.set(p.x, 0, p.z)
      m.layers.enable(3)
      m.updateMatrixWorld()
      group.add(m)
      b.meshes.push(m)
    }
    if (d.size) {
      const m = new T.Mesh(d.build(true), flat)
      m.position.set(p.x, 0, p.z)
      m.renderOrder = 1
      m.updateMatrixWorld()
      group.add(m)
      b.meshes.push(m)
    }
    const tow = b.items.find(i => i.kind === 'tower' && !i.gone)
    if (tow) flash.push({kind: 'beacon', at: tow.top})
    for (const t of b.movers) if (t.kind === 'truck') flash.push({kind: 'truck', truck: t})
    const points = (list, n) => {
      const geo = new T.BufferGeometry(), pos = new Float32Array(n * 3), hue = new Float32Array(n * 4)
      for (let i = 0; i < n; i++) { pos[i * 3] = list[i * 7]; pos[i * 3 + 1] = list[i * 7 + 1]; pos[i * 3 + 2] = list[i * 7 + 2]; hue[i * 4] = list[i * 7 + 3]; hue[i * 4 + 1] = list[i * 7 + 4]; hue[i * 4 + 2] = list[i * 7 + 5]; hue[i * 4 + 3] = list[i * 7 + 6] }
      geo.setAttribute('position', new T.BufferAttribute(pos, 3))
      geo.setAttribute('hue', new T.BufferAttribute(hue, 4))
      geo.setAttribute('slope', new T.BufferAttribute(new Float32Array(n), 1))
      const o = new T.Points(geo, glow)
      o.position.set(p.x, 0, p.z)
      o.frustumCulled = false
      o.updateMatrixWorld()
      lit.add(o)
      b.meshes.push(o)
      return o
    }
    if (glow && still.length) points(still, still.length / 7)
    b.flash = flash
    b.blink = glow && flash.length ? points(new Array(flash.length * 7).fill(0), flash.length) : null
    version++
  }

  function raze(b) {
    b.dead = true
    for (const m of b.meshes) { m.removeFromParent(); m.geometry.dispose() }
    for (const m of b.movers) group.remove(m.mesh)
    b.meshes = []
    b.movers = []
    version++
  }

  function scan(cam) {
    const near = []
    for (const p of land.pads) {
      if (!p.ready) continue
      const d = Math.hypot(p.x - cam.position.x, p.z - cam.position.z)
      if (d < (bases.has(p) ? 17000 : 12000)) near.push([d, p])
    }
    near.sort((a, b) => a[0] - b[0])
    const live = new Set(near.slice(0, 3).map(e => e[1]))
    if (land.home && bases.has(land.home)) live.add(land.home)
    for (const p of live) if (!bases.has(p)) raise(p)
    for (const [p, b] of bases) if (!live.has(p)) { raze(b); bases.delete(p) }
  }

  function animate(b, dt) {
    const wind = options.wind ? options.wind() : null, speed = wind ? Math.hypot(wind.x, wind.z) : 0
    for (const m of b.movers) {
      if (m.kind === 'dish') m.mesh.rotation.y = time * 1.35
      else if (m.kind === 'sock') {
        const sway = Math.sin(time * 1.7 + m.seed) * .5 + Math.sin(time * 4.3 + m.seed * 2) * .25
        m.mesh.rotation.y = (speed > .3 ? Math.atan2(-wind.z, wind.x) : m.seed % 6.28) + sway * (speed > .3 ? .12 : .05)
        m.mesh.rotation.z = -Math.max(.08, 1.32 - speed * .16) + sway * .05 * Math.min(1, speed / 3)
      } else if (m.kind === 'truck') drive(m, dt)
    }
    if (b.blink) {
      const hue = b.blink.geometry.attributes.hue, pos = b.blink.geometry.attributes.position
      b.flash.forEach((f, i) => {
        if (f.kind === 'beacon') {
          pos.setXYZ(i, f.at[0] - b.p.x, f.at[1], f.at[2] - b.p.z)
          const t = time % 2.4, white = t < .14 || b.plan.mil && t > .34 && t < .48, green = t > 1.2 && t < 1.34
          hue.setXYZW(i, white ? 1 : green ? .1 : 0, white || green ? 1 : 0, white ? .95 : green ? .3 : 0, 20)
        } else {
          const tr = f.truck, on = b.alarm > 0, t = (time * 3.2 + tr.slot * .5) % 1
          pos.setXYZ(i, tr.x + Math.sin(tr.yaw) * 3.4 - b.p.x, tr.mesh.position.y + 4.15, tr.z + Math.cos(tr.yaw) * 3.4 - b.p.z)
          if (on) hue.setXYZW(i, t > .5 ? 3 : .3, t > .5 ? .36 : .75, t > .5 ? .3 : 3, 8)
          else hue.setXYZW(i, 0, 0, 0, 0)
        }
      })
      hue.needsUpdate = true
      pos.needsUpdate = true
    }
  }

  function drive(t, dt) {
    const goal = t.goal
    if (!goal) return
    const dx = goal[0] - t.x, dz = goal[1] - t.z, dist = Math.hypot(dx, dz), stop = goal[2]
    if (dist <= stop + .5 && t.v < .5) { t.v = 0; return }
    const want = Math.atan2(dx, dz)
    let turn = want - t.yaw
    turn = Math.atan2(Math.sin(turn), Math.cos(turn))
    t.yaw += Math.max(-1.1 * dt, Math.min(1.1 * dt, turn))
    const cruise = Math.min(25, Math.sqrt(Math.max(0, 2 * 3.2 * (dist - stop)))) * Math.max(.25, Math.cos(turn))
    t.v += Math.max(-6 * dt, Math.min(3.4 * dt, cruise - t.v))
    t.x += Math.sin(t.yaw) * t.v * dt
    t.z += Math.cos(t.yaw) * t.v * dt
    t.mesh.position.set(t.x, high(t.x, t.z), t.z)
    t.mesh.rotation.y = t.yaw
  }

  function tick(cam, dt) {
    if (disposed) return
    time += dt
    if (frame++ % 40 === 0) scan(cam)
    for (const b of bases.values()) {
      if (!b.ready) continue
      animate(b, dt)
    }
  }

  function hit(x, y, z) {
    for (const b of bases.values()) {
      if (!b.ready || Math.abs(x - b.p.x) > 6000 || Math.abs(z - b.p.z) > 6000) continue
      for (const it of b.items) {
        if (it.gone) continue
        if (it.kind === 'bay') {
          const dx = x - it.x, dz = z - it.z, c = Math.cos(it.yaw), s = Math.sin(it.yaw), lx = Math.abs(dx * c - dz * s), lz = dx * s + dz * c
          if (y < it.g + 11.5 && y > it.g - 3 && lx < BAY.R + 10.5) {
            const roof = lx < BAY.R + 1 ? (BAY.R + 1) * BAY.H * Math.sqrt(1 - (lx / (BAY.R + 1)) ** 2) : 0
            if (Math.abs(lz) < BAY.D / 2 && y < it.g + roof + .6 && (lx > 7 || y > it.g + 6.5)) return 'the hangar'
            if (lz > BAY.D / 2 && lz < BAY.D / 2 + 2 && lx > 8.5 && y < it.g + 9.6) return 'the hangar door'
          }
          continue
        }
        const box = SOLID[it.kind]
        if (!box) continue
        const dx = x - it.x, dz = z - it.z
        if (Math.abs(dx) > 40 || Math.abs(dz) > 40 || y > it.g + box[2] || y < it.g - 3) continue
        const c = Math.cos(it.yaw), s = Math.sin(it.yaw), lx = dx * c - dz * s, lz = dx * s + dz * c
        if (Math.abs(lx) < box[0] && Math.abs(lz) < box[1]) return box[3]
      }
      for (const j of b.items) {
        if (j.kind !== 'pen' || j.gone) continue
        const dx = x - j.x, dz = z - j.z
        if (dx * dx + dz * dz < 100 && y < j.g + 6.5) return 'a parked aircraft'
      }
      for (const t of b.movers) if (t.kind === 'truck' && Math.abs(x - t.x) < 5 && Math.abs(z - t.z) < 5 && y < t.mesh.position.y + 4.5) return 'a crash tender'
    }
    return ''
  }

  function crew(level, x, z) {
    for (const b of bases.values()) {
      if (!b.ready) continue
      const trucks = b.movers.filter(m => m.kind === 'truck')
      if (!level) {
        b.alarm = 0
        for (const t of trucks) { t.x = t.home[0]; t.z = t.home[1]; t.yaw = t.home[2]; t.v = 0; t.goal = null; t.mesh.position.set(t.x, high(t.x, t.z), t.z); t.mesh.rotation.y = t.yaw }
        continue
      }
      if (level === 1) { if (b.p === land.home || !land.home) b.alarm = 1; continue }
      if (Math.hypot(x - b.p.x, z - b.p.z) > 5200 && !trucks.some(t => Math.hypot(x - t.x, z - t.z) < 4200)) continue
      b.alarm = 2
      trucks.forEach((t, i) => { const a = i * 2.1 + 1; t.goal = [x + Math.sin(a) * 6, z + Math.cos(a) * 6, 24 + i * 9] })
    }
  }

  function dispose() {
    disposed = true
    for (const b of bases.values()) raze(b)
    bases.clear()
    scene.remove(group)
    solid.dispose()
    flat.dispose()
    if (shapes) for (const g of Object.values(shapes)) g.dispose()
  }

  return {
    tick, hit, crew, dispose, paved,
    get den() { const b = land.home && bases.get(land.home); return b && b.den || null },
    lane(x, z) { const b = land.home && bases.get(land.home); return b && b.den ? near(b.den, x, z) : null },
    spawn(geo, x, z, yaw = 0) { const m = new T.Mesh(geo, solid); m.position.set(x, high(x, z), z); m.rotation.y = yaw; group.add(m); return m },
    remove(m) { group.remove(m) },
    high,
    warm(p) { const b = bases.get(p) || raise(p); return b.promise },
    get version() { return version },
    get bases() { return [...bases.values()] },
    get stats() { return [...bases.values()].map(b => ({code: b.p.row[0], ready: b.ready, items: b.items.filter(i => !i.gone).length, lost: b.plan ? b.plan.lost : [], side: b.plan ? b.plan.k : 0})) }
  }
}
