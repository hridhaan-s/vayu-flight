import * as T from 'three'

const PI = Math.PI

function shape() {
  const pos = [], nor = [], col = []
  const v = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), mid = new T.Vector3(), tint = new T.Color()
  return {
    add(geo, color, m) {
      const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, flip = m && m.determinant() < 0
      for (let i = 0; i < p.count; i += 3) {
        a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + (flip ? 2 : 1)); c.fromBufferAttribute(p, i + (flip ? 1 : 2))
        if (m) { a.applyMatrix4(m); b.applyMatrix4(m); c.applyMatrix4(m) }
        mid.copy(a).add(b).add(c).multiplyScalar(1 / 3)
        tint.set(typeof color === 'function' ? color(mid) : color)
        v.copy(b).sub(a).cross(mid.copy(c).sub(a)).normalize()
        for (const q of [a, b, c]) { pos.push(q.x, q.y, q.z); nor.push(v.x, v.y, v.z); col.push(tint.r, tint.g, tint.b) }
      }
    },
    done() {
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
      g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3))
      g.setAttribute('color', new T.Float32BufferAttribute(col, 3))
      g.computeBoundingSphere()
      return g
    }
  }
}

function wing(root, tip, span, sweep, rise, thick) {
  const t = thick / 2, k = t * .45
  const p = [
    [0, t, 0], [0, t, root], [span, rise + k, sweep + tip], [span, rise + k, sweep],
    [0, -t, 0], [0, -t, root], [span, rise - k, sweep + tip], [span, rise - k, sweep]
  ]
  const quads = [[0, 1, 2, 3], [7, 6, 5, 4], [0, 3, 7, 4], [1, 5, 6, 2], [3, 2, 6, 7], [0, 4, 5, 1]], out = []
  for (const q of quads) for (const i of [0, 1, 2, 0, 2, 3]) out.push(...p[q[i]])
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(out, 3))
  return g
}

const at = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(sx, sy, sz))

export function liner(kind) {
  const tanker = kind === 'tanker'
  const L = tanker ? 46 : 37, R = tanker ? 2.4 : 2, S = tanker ? 50 : 34
  const skin = tanker ? 0x8f979d : 0xf2f3f1, belly = tanker ? 0x7b838a : 0xb4bac1, dark = 0x161c24, trim = tanker ? 0x767e85 : 0x1b3d73, metal = 0x6a7076, grey = tanker ? 0x858d93 : 0xd9dcde
  const zf = -L * .32, zb = L * .26, s = shape(), seg = c => Math.floor(Math.atan2(c.y, Math.abs(c.x)) / (PI / 10))
  const barrel = new T.CylinderGeometry(R, R, zb - zf, 20, 1, true)
  barrel.rotateX(PI / 2)
  s.add(barrel, c => seg(c) <= -3 ? belly : !tanker && seg(c) === 0 ? dark : skin, at(0, 0, (zf + zb) / 2))
  const nose = new T.SphereGeometry(R, 20, 8, 0, PI * 2, 0, PI / 2)
  nose.rotateX(-PI / 2)
  s.add(nose, c => c.y > R * .2 && c.y < R * .62 && c.z < zf - R * .95 && c.z > zf - R * 1.95 ? dark : seg(c) <= -3 ? belly : skin, at(0, 0, zf, 0, 0, 0, 1, 1, 2.4))
  const cone = new T.CylinderGeometry(R * .2, R, L * .25, 20, 1, false)
  cone.rotateX(PI / 2)
  const lift = new T.Matrix4().set(1, 0, 0, 0, 0, 1, .15, -.15 * zb, 0, 0, 1, 0, 0, 0, 0, 1).multiply(at(0, 0, zb + L * .125))
  s.add(cone, c => seg(c) <= -3 ? belly : skin, lift)
  const wy = tanker ? R * .78 : -R * .55, wz = tanker ? -L * .16 : -L * .12, rise = tanker ? -1.7 : 1.6, half = S / 2 - R * .5
  const main = wing(tanker ? 8.6 : 6.8, tanker ? 2.6 : 1.7, half, tanker ? 10.5 : 8.6, rise, tanker ? .95 : .72)
  s.add(main, grey, at(R * .5, wy, wz))
  s.add(main, grey, at(-R * .5, wy, wz, 0, 0, 0, -1, 1, 1))
  const fh = tanker ? 7.8 : 6.2, fz = zb + L * .04
  s.add(wing(tanker ? 7 : 6, tanker ? 3.4 : 2.2, fh, tanker ? 6 : 5.2, 0, .5), trim, at(0, R * .7, fz, 0, 0, PI / 2))
  const ty = tanker ? R * .7 + fh : R * .25, tz = tanker ? fz + 5.6 : fz + 1.6, stab = wing(tanker ? 3.6 : 3.6, 1.3, tanker ? 7 : 6.2, tanker ? 3.4 : 3.6, tanker ? -.3 : .5, .34)
  s.add(stab, grey, at(.2, ty, tz))
  s.add(stab, grey, at(-.2, ty, tz, 0, 0, 0, -1, 1, 1))
  const pod = new T.CylinderGeometry(1, .78, 1, 14)
  pod.rotateX(PI / 2)
  const pods = tanker ? [[7, 0], [12.6, 2.9]] : [[5.9, 0]]
  for (const [x, back] of pods) for (const side of [-1, 1]) {
    const r = tanker ? .95 : 1.08, len = tanker ? 4.8 : 4.5, y = wy + rise * (x - R * .5) / half - r - .55, z = wz + back + (tanker ? .4 : .2)
    s.add(pod, c => Math.abs(c.z - (z - len / 2)) < .05 ? dark : Math.abs(c.z - (z + len / 2)) < .05 ? 0x2a2d31 : metal, at(side * x, y, z, 0, 0, 0, r, r, len))
    s.add(new T.BoxGeometry(.3, 1, len * .6), grey, at(side * x, y + r + .2, z + len * .15))
  }
  const material = new T.MeshStandardMaterial({vertexColors: true, roughness: .52, metalness: .12, side: T.DoubleSide})
  const group = new T.Group(), hullMesh = new T.Mesh(s.done(), material)
  group.add(hullMesh)
  const g = shape(), leg = new T.BoxGeometry(.28, 1.9, .28), tyre = new T.CylinderGeometry(.55, .55, .9, 10)
  tyre.rotateZ(PI / 2)
  for (const [x, z] of [[0, zf + 1.2], [-2.7, wz + 5.2], [2.7, wz + 5.2]]) {
    g.add(leg, metal, at(x, -R - .8, z))
    g.add(tyre, 0x1b1c1e, at(x, -R - 1.65, z))
  }
  const gear = new T.Mesh(g.done(), material)
  gear.visible = false
  group.add(gear)
  const lamp = (hex, x, y, z, r = .32) => { const m = new T.Mesh(new T.SphereGeometry(r, 8, 6), new T.MeshBasicMaterial({color: hex})); m.position.set(x, y, z); group.add(m); return m }
  const tipz = wz + (tanker ? 10.5 : 8.6) + 1, tipy = wy + rise
  const nav = [lamp(0xff2a22, -S / 2, tipy, tipz), lamp(0x2cff6a, S / 2, tipy, tipz)], strobe = [lamp(0xffffff, -S / 2, tipy, tipz + .5, .4), lamp(0xffffff, S / 2, tipy, tipz + .5, .4)], beacon = lamp(0xff3020, 0, R + .25, 0, .36)
  let hose = null
  const root = new T.Vector3(0, -R * .5, zb + L * .2), drogue = new T.Vector3(0, -R - 5.2, zb + L * .2 + 22), rest = drogue.clone().sub(root), reach = rest.length(), up = new T.Vector3(0, 1, 0), dir = new T.Vector3()
  if (tanker) {
    const h = shape(), line = new T.CylinderGeometry(.07, .07, 1, 6), basket = new T.CylinderGeometry(.14, .85, 1.25, 14, 1, true)
    h.add(line, 0x24272b, at(0, reach / 2, 0, 0, 0, 0, 1, reach, 1))
    h.add(basket, 0xe8e6de, at(0, reach + .55, 0))
    hose = new T.Mesh(h.done(), material)
    hose.position.copy(root)
    hose.quaternion.setFromUnitVectors(up, dir.copy(rest).normalize())
    group.add(hose)
  }
  return {
    group, gear, hose, drogue, length: L, radius: R, span: S, clear: R + 2.2, hull: [S * .46, R * 1.25, L * .5],
    aim(p) {
      if (!hose) return
      dir.copy(p || drogue).sub(root)
      const d = dir.length()
      hose.quaternion.setFromUnitVectors(up, dir.multiplyScalar(1 / d))
      hose.scale.y = d / reach
    },
    lights(t, on) {
      const blink = on && t % 1.1 < .09
      for (const m of nav) m.visible = on
      for (const m of strobe) m.visible = blink
      beacon.visible = on && (t + .5) % 1.1 < .18
    }
  }
}
