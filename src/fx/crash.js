import * as T from 'three'

function glow(stops) {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [k, v] of stops) r.addColorStop(k, v)
  g.fillStyle = r
  g.fillRect(0, 0, 128, 128)
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  return t
}

function cloud(seed) {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')
  let s = seed
  const r = () => (s = s * 16807 % 2147483647) / 2147483647
  for (let i = 0; i < 26; i++) {
    const a = r() * 6.283, d = r() * 30, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, size = 13 + r() * 21, v = 150 + r() * 100 | 0
    const q = g.createRadialGradient(x, y, 0, x, y, size)
    q.addColorStop(0, `rgba(${v},${v},${v},.46)`)
    q.addColorStop(1, `rgba(${v},${v},${v},0)`)
    g.fillStyle = q
    g.fillRect(x - size, y - size, size * 2, size * 2)
  }
  g.globalCompositeOperation = 'source-atop'
  const lit = g.createLinearGradient(0, 14, 0, 114)
  lit.addColorStop(0, 'rgba(255,255,255,.2)')
  lit.addColorStop(1, 'rgba(0,0,0,.3)')
  g.fillStyle = lit
  g.fillRect(0, 0, 128, 128)
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  return t
}

const rnd = (a, b) => a + Math.random() * (b - a)
const HOT = new T.Color(0x8a4d22), SOOT = new T.Color(0x24211f), ASH = new T.Color(0x5c5956), SAND = new T.Color(0xcfc5b4), WHITE = new T.Color(0xffffff), CHAR = new T.Color(0x0d0c0b)

export function crashFx(scene) {
  const group = new T.Group()
  scene.add(group)
  const fire = glow([[0, '#fffbe6'], [0.16, '#ffdc84'], [0.4, '#ff7d1fd8'], [0.72, '#b4260066'], [1, '#5a0f0000']])
  const flash = glow([[0, '#fffdf2'], [0.3, '#ffe9b0c0'], [0.7, '#ffb45c40'], [1, '#ff8a2a00']])
  const spray = glow([[0, '#ffffffe6'], [0.5, '#e6f2f8a0'], [1, '#d8eaf200']])
  const chip = glow([[0, '#ffffffff'], [0.6, '#ffffffe0'], [1, '#ffffff00']])
  const puffs = [cloud(7), cloud(91), cloud(1234)]
  const items = [], wind = {x: 0, z: 0}, tone = new T.Color()
  let fires = [], dim = 1

  function add(map, additive, x, y, z, o) {
    const mat = new T.SpriteMaterial({map, transparent: true, depthWrite: false, opacity: 0, blending: additive ? T.AdditiveBlending : T.NormalBlending, rotation: o.still ? rnd(-0.5, 0.5) : Math.random() * 6.28})
    const s = new T.Sprite(mat)
    s.position.set(x, y, z)
    s.scale.setScalar(o.from)
    s.renderOrder = additive ? 6 : 5
    if (o.tint) mat.color.copy(o.tint[0]).multiplyScalar(dim)
    group.add(s)
    items.push({s, age: -(o.delay || 0), life: o.life, from: o.from, to: o.to, alpha: o.alpha ?? 1, vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0, drag: o.drag ?? 1.2, lift: o.lift || 0, floor: o.floor ?? -1e9, spin: o.still ? rnd(-0.07, 0.07) : rnd(-0.4, 0.4), tint: o.tint || null, blow: o.blow || 0, dim})
  }

  const smoke = (x, y, z, o) => add(puffs[Math.random() * 3 | 0], false, x, y, z, {still: true, blow: 1, tint: [HOT, SOOT, ASH], drag: 0.45, lift: 3, ...o})

  function fireball(p, v, water, floor, o = {}) {
    reset()
    dim = o.dim ?? 1
    const speed = Math.hypot(v.x, v.y, v.z), k = Math.min(1, speed / 160), flat = Math.hypot(v.x, v.z) || 1
    const vx = v.x * 0.22, vz = v.z * 0.22, a = Math.random() * 6.283, gust = rnd(2, 4.5)
    wind.x = Math.cos(a) * gust
    wind.z = Math.sin(a) * gust
    if (water) {
      for (let i = 0; i < 26; i++) add(spray, false, p.x + rnd(-8, 8), floor + rnd(0, 3), p.z + rnd(-8, 8), {life: rnd(1.6, 3.4), from: rnd(5, 9), to: rnd(26, 60), alpha: 0.9, vx: vx + rnd(-9, 9), vy: rnd(14, 46), vz: vz + rnd(-9, 9), drag: 1.5, lift: -9.81, floor, tint: [WHITE, WHITE, WHITE]})
      for (let i = 0; i < 6; i++) add(fire, true, p.x + rnd(-4, 4), floor + rnd(1, 5), p.z + rnd(-4, 4), {life: rnd(0.5, 0.9), from: 6, to: rnd(20, 30), vx, vy: rnd(4, 12), vz, delay: rnd(0, 0.1)})
      for (let i = 0; i < 8; i++) smoke(p.x + rnd(-5, 5), floor + rnd(2, 6), p.z + rnd(-5, 5), {life: rnd(4, 7), from: rnd(6, 9), to: rnd(26, 40), alpha: 0.34, vx: vx * 0.4 + rnd(-3, 3), vy: rnd(5, 11), vz: vz * 0.4 + rnd(-3, 3), delay: rnd(0.1, 0.5), tint: [ASH, ASH, ASH]})
      return
    }
    const y = Math.max(floor + 2, p.y)
    add(flash, true, p.x, y + 4, p.z, {life: 0.34, from: 30, to: 150 + 70 * k, alpha: 0.95, still: true})
    for (let i = 0; i < 12; i++) add(fire, true, p.x + rnd(-6, 6), y + rnd(-1, 5), p.z + rnd(-6, 6), {life: rnd(0.9, 1.9), from: rnd(7, 12), to: rnd(30, 50) * (0.7 + 0.5 * k), vx: vx + rnd(-10, 10), vy: rnd(5, 20), vz: vz + rnd(-10, 10), delay: rnd(0, 0.14)})
    for (let i = 0; i < 15; i++) smoke(p.x + rnd(-8, 8), y + rnd(1, 9), p.z + rnd(-8, 8), {life: rnd(7, 12), from: rnd(9, 14), to: rnd(40, 72), alpha: 0.5, vx: vx * 0.5 + rnd(-6, 6), vy: rnd(9, 22), vz: vz * 0.5 + rnd(-6, 6), delay: rnd(0.12, 0.7)})
    for (let i = 0; i < 22; i++) add(fire, true, p.x, y, p.z, {life: rnd(1.6, 3.6), from: rnd(1.2, 2.6), to: 0.5, vx: v.x * rnd(0.15, 0.75) + rnd(-26, 26), vy: rnd(8, 42), vz: v.z * rnd(0.15, 0.75) + rnd(-26, 26), drag: 0.25, lift: -9.81, floor})
    for (let i = 0; i < 16; i++) add(chip, false, p.x, y, p.z, {life: rnd(2.4, 5), from: rnd(0.5, 1.5), to: rnd(0.4, 1.1), alpha: 1, vx: v.x * rnd(0.1, 0.6) + rnd(-22, 22), vy: rnd(10, 38), vz: v.z * rnd(0.1, 0.6) + rnd(-22, 22), drag: 0.2, lift: -9.81, floor: floor + 0.3, tint: [CHAR, CHAR, CHAR]})
    for (let i = 0; i < 12; i++) smoke(p.x + rnd(-12, 12), floor + 1, p.z + rnd(-12, 12), {life: rnd(3, 6), from: 8, to: rnd(44, 72), alpha: 0.4, vx: vx + rnd(-14, 14), vy: rnd(1, 4), vz: vz + rnd(-14, 14), drag: 1.1, lift: 0.3, blow: 0.4, tint: [SAND, SAND, SAND]})
    fires = [{x: p.x + vx * 0.4, y: floor + 1.5, z: p.z + vz * 0.4, t: 0, next: 0.4, size: 1, end: 70}]
    const reach = 14 + 60 * k
    for (let i = 0; i < 4; i++) {
      const d = reach * rnd(0.35, 1) * (i + 1) / 4, side = rnd(-0.3, 0.3) * d, x = p.x + (v.x * d - v.z * side) / flat, z = p.z + (v.z * d + v.x * side) / flat
      fires.push({x, y: (o.ground ? Math.max(0, o.ground(x, z)) : floor) + 0.8, z, t: 0, next: rnd(0.5, 1.2), size: rnd(0.25, 0.5), end: rnd(16, 34)})
    }
  }

  function update(dt) {
    for (const f of fires) {
      f.t += dt
      if (f.t < f.next || f.t > f.end) continue
      const fade = 1 - f.t / f.end, n = f.size
      f.next = f.t + (0.16 + f.t * 0.004) / Math.sqrt(n)
      if (items.length < 300) smoke(f.x + rnd(-3, 3) * n, f.y + 2, f.z + rnd(-3, 3) * n, {life: rnd(7, 11) * (0.5 + 0.5 * n), from: 5 * n + 1, to: rnd(28, 44) * (0.35 + 0.65 * n), alpha: 0.46 * (0.5 + 0.5 * fade), vx: rnd(-1.5, 1.5), vy: rnd(7, 11), vz: rnd(-1.5, 1.5)})
      if (Math.random() < 0.75) add(fire, true, f.x + rnd(-4, 4) * n, f.y + rnd(0, 2), f.z + rnd(-4, 4) * n, {life: rnd(0.45, 0.9), from: rnd(4, 7) * n, to: rnd(9, 14) * n * (0.5 + 0.5 * fade), alpha: 0.9, vy: rnd(3, 7)})
    }
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i]
      it.age += dt
      if (it.age < 0) continue
      const t = it.age / it.life
      if (t >= 1) {
        group.remove(it.s)
        it.s.material.dispose()
        items.splice(i, 1)
        continue
      }
      const d = Math.exp(-it.drag * dt), p = it.s.position, wx = wind.x * it.blow, wz = wind.z * it.blow
      it.vx = (it.vx - wx) * d + wx
      it.vy = it.vy * d + it.lift * dt
      it.vz = (it.vz - wz) * d + wz
      p.x += it.vx * dt
      p.y += it.vy * dt
      p.z += it.vz * dt
      if (p.y < it.floor) { p.y = it.floor; it.vy *= -0.3; it.vx *= 0.5; it.vz *= 0.5 }
      it.s.scale.setScalar(it.from + (it.to - it.from) * (1 - Math.pow(1 - t, 2.2)))
      it.s.material.opacity = it.alpha * Math.min(1, it.age * 12) * Math.pow(1 - t, 1.3)
      it.s.material.rotation += it.spin * dt
      if (it.tint) {
        const h = Math.min(1, t * 7)
        tone.copy(it.tint[0]).lerp(it.tint[1], h).lerp(it.tint[2], Math.max(0, t - 0.3) * 0.9)
        it.s.material.color.copy(tone).multiplyScalar(it.dim)
      }
    }
  }

  function puff(x, y, z, soft) {
    for (let i = 0; i < 3; i++) add(soft ? puffs[i] : spray, false, x + rnd(-0.4, 0.4), y + 0.4, z + rnd(-0.4, 0.4), {life: rnd(0.7, 1.3), from: 1, to: rnd(2.6, 4.4), alpha: soft ? 0.5 : 0.3, vx: rnd(-1, 1), vy: rnd(0.6, 1.8), vz: rnd(-1, 1), drag: 1, tint: soft ? [SAND, SAND, SAND] : null})
  }

  function wash(x, y, z, r, kind, power) {
    if (items.length > 200) return
    const a = Math.random() * 6.283, d = r * rnd(0.55, 1.05), out = rnd(5, 11) * power, cx = Math.cos(a), cz = Math.sin(a)
    add(kind === 2 ? spray : puffs[Math.random() * 3 | 0], false, x + cx * d, y + 0.5, z + cz * d, {life: rnd(1.1, 2), from: rnd(2.2, 3.4), to: rnd(7, 11), alpha: (kind === 2 ? 0.5 : kind ? 0.7 : 0.2) * power, vx: cx * out, vy: rnd(0.4, 1.6), vz: cz * out, drag: 1.1, lift: 0.5, still: true, tint: kind === 2 ? null : kind ? [SAND, SAND, SAND] : [ASH, ASH, ASH]})
  }

  function sparks(x, y, z) {
    if (items.length > 240 || Math.random() > 0.35) return
    add(fire, true, x, y + 0.2, z, {life: rnd(0.25, 0.6), from: rnd(0.5, 1.1), to: 0.2, vx: rnd(-5, 5), vy: rnd(1, 6), vz: rnd(-5, 5), drag: 0.5, lift: -9.81, floor: y})
  }

  function reset() {
    for (const it of items) { group.remove(it.s); it.s.material.dispose() }
    items.length = 0
    fires = []
  }

  return {fireball, update, puff, wash, sparks, reset}
}
