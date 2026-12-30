import {Vector3, Quaternion} from 'three'
import {atmosphere} from '../sim/atmosphere.js'

const G = 9.80665, D = Math.PI / 180
const clamp = (x, a, b) => x < a ? a : x > b ? b : x
const atm = {}
const density = y => { atmosphere(Math.max(0, y), atm); return atm.rho }

export const GUNS = {
  'Su-30MKI': {name: 'GSh-30-1', rate: 25, rounds: 150, speed: 870, k: 0.00037, dmg: 30, spread: 0.0021},
  'Rafale': {name: '30M791', rate: 42, rounds: 125, speed: 1025, k: 0.00034, dmg: 27, spread: 0.0019},
  'Tejas Mk 1': {name: 'GSh-23', rate: 50, rounds: 220, speed: 715, k: 0.00046, dmg: 15, spread: 0.0026},
  'Mirage 2000': {name: 'DEFA 554', rate: 60, rounds: 250, speed: 815, k: 0.00038, dmg: 24, spread: 0.0022},
  'MiG-29UPG': {name: 'GSh-30-1', rate: 25, rounds: 150, speed: 870, k: 0.00037, dmg: 30, spread: 0.0021},
  'MiG-21 Bison': {name: 'GSh-23L', rate: 55, rounds: 200, speed: 715, k: 0.00046, dmg: 15, spread: 0.0026},
  'Jaguar': {name: 'ADEN 30', rate: 43, rounds: 300, speed: 790, k: 0.0004, dmg: 22, spread: 0.0024},
  'MiG-27': {name: 'GSh-6-30', rate: 85, rounds: 260, speed: 850, k: 0.00037, dmg: 30, spread: 0.003},
  'AMCA': {name: 'GSh-23', rate: 50, rounds: 220, speed: 715, k: 0.00046, dmg: 15, spread: 0.0026},
  'LCH Prachand': {name: 'M621', rate: 13, rounds: 420, speed: 1005, k: 0.00042, dmg: 14, spread: 0.003}
}

export const HEATERS = {
  'Su-30MKI': {name: 'R-73', count: 4, burn: 4.2, accel: 160, g: 40, cone: 45 * D, gimbal: 75 * D, irccm: 0.5, reach: 1},
  'Rafale': {name: 'MICA IR', count: 4, burn: 5.5, accel: 150, g: 50, cone: 60 * D, gimbal: 80 * D, irccm: 0.72, reach: 1.35},
  'Tejas Mk 1': {name: 'R-73', count: 2, burn: 4.2, accel: 160, g: 40, cone: 45 * D, gimbal: 75 * D, irccm: 0.5, reach: 1},
  'Mirage 2000': {name: 'MAGIC II', count: 2, burn: 2.2, accel: 270, g: 35, cone: 30 * D, gimbal: 65 * D, irccm: 0.3, reach: 0.8},
  'MiG-29UPG': {name: 'R-73', count: 4, burn: 4.2, accel: 160, g: 40, cone: 45 * D, gimbal: 75 * D, irccm: 0.5, reach: 1},
  'MiG-21 Bison': {name: 'R-73', count: 2, burn: 4.2, accel: 160, g: 40, cone: 45 * D, gimbal: 75 * D, irccm: 0.5, reach: 1},
  'Jaguar': {name: 'MAGIC II', count: 2, burn: 2.2, accel: 270, g: 35, cone: 30 * D, gimbal: 65 * D, irccm: 0.3, reach: 0.8},
  'MiG-27': {name: 'R-60', count: 2, burn: 3, accel: 150, g: 30, cone: 25 * D, gimbal: 45 * D, irccm: 0.2, reach: 0.6},
  'AMCA': {name: 'ASRAAM', count: 4, burn: 6, accel: 165, g: 50, cone: 60 * D, gimbal: 90 * D, irccm: 0.8, reach: 1.5},
  'LCH Prachand': {name: 'MISTRAL', count: 4, burn: 2.6, accel: 240, g: 30, cone: 40 * D, gimbal: 70 * D, irccm: 0.6, reach: 0.7}
}

const BANDIT = {name: 'IR', count: 2, burn: 3.6, accel: 170, g: 36, cone: 35 * D, gimbal: 70 * D, irccm: 0.38, reach: 0.9}

export const loadout = (name, hostile) => ({gun: GUNS[name] || GUNS.Rafale, ir: hostile ? BANDIT : HEATERS[name] || BANDIT})

export function flightTime(range, speed, k, ratio = 1) {
  const kk = k * ratio
  return kk * range < 1e-4 ? range / speed : (Math.exp(Math.min(3, kk * range)) - 1) / (kk * speed)
}

const a0 = new Vector3(), a1 = new Vector3(), a2 = new Vector3(), a3 = new Vector3(), a4 = new Vector3()
const qi = new Quaternion()

export function signature(target, los) {
  const rear = (1 + target.fwd.dot(los)) / 2
  return target.heat * (0.45 + 0.75 * rear)
}

export function seeker(from, fwd, target, spec) {
  a0.copy(target.pos).sub(from)
  const range = a0.length()
  a0.multiplyScalar(1 / Math.max(range, 1))
  const cos = a0.dot(fwd), off = Math.acos(clamp(cos, -1, 1))
  const sig = signature(target, a0), km = range / 1000
  const strength = sig * spec.reach * spec.reach / (km * km)
  return {range, off, inCone: off < spec.cone, strength, lock: off < spec.cone && strength > 0.02 && range > 250}
}

export function solution(me, target, gun, out) {
  a0.copy(target.pos).sub(me.pos)
  const range = a0.length(), ratio = density(me.pos.y) / 1.225
  let t = flightTime(range, gun.speed + me.vel.length() * 0.6, gun.k, ratio)
  for (let i = 0; i < 2; i++) {
    a1.copy(target.vel).sub(me.vel).multiplyScalar(t).add(a0)
    a1.y += 0.5 * G * t * t
    t = flightTime(a1.length(), gun.speed, gun.k, ratio)
  }
  a1.copy(target.vel).sub(me.vel).multiplyScalar(t).add(a0)
  a1.y += 0.5 * G * t * t
  out.aim.copy(a1).normalize()
  out.time = t
  out.range = range
  return out
}

function nearest(p0, p1) {
  a2.copy(p1).sub(p0)
  const len = a2.lengthSq(), t = len > 1e-9 ? clamp(-p0.dot(a2) / len, 0, 1) : 0
  a3.copy(p0).addScaledVector(a2, t)
  return t
}

export function ordnance(world) {
  const MAX = 420
  const rp = new Float32Array(MAX * 3), rv = new Float32Array(MAX * 3), age = new Float32Array(MAX), drag = new Float32Array(MAX), harm = new Float32Array(MAX), owner = new Int16Array(MAX)
  let rounds = 0, tick = 0, serial = 0
  const missiles = [], events = []
  const p0 = new Vector3(), p1 = new Vector3(), los = new Vector3(), rel = new Vector3(), om = new Vector3(), acc = new Vector3(), dir = new Vector3(), was = new Vector3()

  function reset() {
    rounds = 0
    missiles.length = 0
    events.length = 0
  }

  function shoot(body, gun, spread, reach) {
    if (rounds >= MAX) return
    const i = rounds++, j = i * 3
    const u = Math.random() * Math.PI * 2, r = spread * Math.sqrt(-2 * Math.log(1 - Math.random() * 0.999))
    a1.set(0.95, -0.55, -reach).applyQuaternion(body.quat)
    a0.set(Math.cos(u) * r, Math.sin(u) * r, -1).normalize().applyQuaternion(body.quat)
    rp[j] = body.pos.x + a1.x
    rp[j + 1] = body.pos.y + a1.y
    rp[j + 2] = body.pos.z + a1.z
    rv[j] = body.vel.x + a0.x * gun.speed
    rv[j + 1] = body.vel.y + a0.y * gun.speed
    rv[j + 2] = body.vel.z + a0.z * gun.speed
    age[i] = 0
    drag[i] = gun.k
    harm[i] = gun.dmg
    owner[i] = body.id
  }

  function drop(i) {
    const k = --rounds
    if (i !== k) {
      rp.copyWithin(i * 3, k * 3, k * 3 + 3)
      rv.copyWithin(i * 3, k * 3, k * 3 + 3)
      age[i] = age[k]; drag[i] = drag[k]; harm[i] = harm[k]; owner[i] = owner[k]
    }
  }

  function launch(body, target, spec, side) {
    const m = {
      id: ++serial, owner: body, target, spec, age: 0, seen: new WeakSet(), decoyed: false, fooled: null, tgo: 99, miss: 1e9, trail: 0,
      pos: body.pos.clone().addScaledVector(a0.set(side * 2.4, -0.9, 0).applyQuaternion(body.quat), 1),
      vel: body.vel.clone().addScaledVector(a1.set(0, -1, 0).applyQuaternion(body.quat), 4),
      dir: body.fwd.clone(), quat: body.quat.clone(), burning: true, maddog: !target, scan: 0
    }
    missiles.push(m)
    return m
  }

  function hitTest(b, from, to) {
    qi.copy(b.quat).invert()
    p0.copy(from).sub(b.was).applyQuaternion(qi)
    p1.copy(to).sub(b.pos).applyQuaternion(qi)
    const h = b.hull
    p0.set(p0.x / h[0], p0.y / h[1], p0.z / h[2])
    p1.set(p1.x / h[0], p1.y / h[1], p1.z / h[2])
    nearest(p0, p1)
    return a3.lengthSq() < 1
  }

  function stepRounds(dt, bodies) {
    tick++
    for (let i = rounds - 1; i >= 0; i--) {
      const j = i * 3
      const x = rp[j], y = rp[j + 1], z = rp[j + 2]
      let vx = rv[j], vy = rv[j + 1], vz = rv[j + 2]
      const speed = Math.hypot(vx, vy, vz), slow = 1 / (1 + drag[i] * density(y) / 1.225 * speed * dt)
      vx *= slow; vz *= slow; vy = vy * slow - G * dt
      const nx = x + vx * dt, ny = y + vy * dt, nz = z + vz * dt
      rv[j] = vx; rv[j + 1] = vy; rv[j + 2] = vz
      rp[j] = nx; rp[j + 1] = ny; rp[j + 2] = nz
      age[i] += dt
      let gone = age[i] > 2.6
      const reach = speed * dt + 45
      for (const b of bodies) {
        if (!b.alive || b.id === owner[i]) continue
        const dx = nx - b.pos.x, dy = ny - b.pos.y, dz = nz - b.pos.z
        if (dx * dx + dy * dy + dz * dz > reach * reach) continue
        if (hitTest(b, a0.set(x, y, z), a1.set(nx, ny, nz))) {
          events.push({type: 'hit', kind: 'gun', body: b, by: owner[i], dmg: harm[i] * clamp(speed / 800, 0.5, 1.15), x: nx, y: ny, z: nz})
          gone = true
          break
        }
      }
      if (!gone && (i + tick) % 3 === 0 && ny < world.ground(nx, nz)) {
        events.push({type: 'dust', x: nx, y: ny, z: nz, by: owner[i]})
        gone = true
      }
      if (gone) drop(i)
    }
  }

  function decoyChance(spec, t, line) {
    const sig = signature(t, line)
    return 0.5 * (1 - spec.irccm) * 1.4 / (1.4 + sig * 1.2)
  }

  function stepMissile(m, dt, bodies, flares) {
    const sp = m.spec
    m.age += dt
    m.burning = m.age < sp.burn
    was.copy(m.pos)
    let t = m.target
    if (t && (t.alive === false || t.flare && t.src.age > 4.3)) { t = m.target = null; m.blind = true }
    acc.set(0, 0, 0)
    const speed = Math.max(1, m.vel.length())
    dir.copy(m.vel).multiplyScalar(1 / speed)
    const rho = density(m.pos.y)
    if (!t && m.maddog && m.age > 0.5 && (m.scan += dt) > 0.1) {
      m.scan = 0
      let best = 0.05
      for (const b of bodies) {
        if (!b.alive || b === m.owner) continue
        const s = seeker(m.pos, dir, b, {cone: 22 * D, reach: sp.reach})
        if (s.lock && s.strength > best) { best = s.strength; t = m.target = b }
      }
      if (t) m.maddog = false
    }
    if (t) {
      los.copy(t.pos).sub(m.pos)
      const R = Math.max(1, los.length())
      los.multiplyScalar(1 / R)
      if (los.dot(dir) < Math.cos(sp.gimbal) && m.age > 0.4) {
        m.target = null
        m.blind = true
        if (!t.flare) events.push({type: 'defeated', missile: m, body: t, why: 'gimbal'})
      } else {
        if (!m.decoyed && m.age > 0.3 && flares) {
          for (const f of flares) {
            if (m.seen.has(f) || f.age > 3.2) continue
            a0.copy(f.o.position).sub(m.pos)
            const far = a0.length()
            if (far > R + 500 || far < 30) continue
            if (a0.multiplyScalar(1 / far).dot(los) < 0.985) continue
            m.seen.add(f)
            if (Math.random() < decoyChance(sp, t, los)) {
              m.decoyed = true
              m.fooled = t
              m.target = {pos: f.o.position, vel: f.v, alive: true, flare: true, src: f, heat: 1, fwd: dir}
              events.push({type: 'defeated', missile: m, body: t, why: 'flare'})
              t = m.target
              los.copy(t.pos).sub(m.pos).normalize()
              break
            }
          }
        }
        rel.copy(t.vel).sub(m.vel)
        const Vc = -los.dot(rel)
        om.copy(los).cross(rel).multiplyScalar(1 / R)
        acc.copy(om).cross(los).multiplyScalar(4 * Math.max(Vc, 60))
        m.tgo = Vc > 5 ? R / Vc : 99
        m.range = R
      }
    }
    acc.y += G
    acc.addScaledVector(dir, -acc.dot(dir))
    const q = 0.5 * rho * speed * speed
    const limit = G * Math.max(m.burning ? 22 : 0, Math.min(sp.g, sp.g * q / 150000))
    const want = acc.length()
    if (want > limit) acc.multiplyScalar(limit / want)
    const pull = Math.min(want, limit)
    const push = (m.burning && m.age > 0.25 ? sp.accel : 0) - 8.5e-5 * rho * speed * speed - 0.18 * pull
    m.vel.addScaledVector(dir, push * dt).addScaledVector(acc, dt)
    m.vel.y -= G * dt
    m.pos.addScaledVector(m.vel, dt)
    m.dir.copy(m.vel).normalize()
    m.g = pull / G
    if (m.age > 0.55) {
      for (const b of bodies) {
        if (!b.alive || b === m.owner) continue
        p0.copy(was).sub(b.was)
        p1.copy(m.pos).sub(b.pos)
        if (p1.lengthSq() > 250000) continue
        nearest(p0, p1)
        const d = a3.length()
        if (d < 9) {
          a4.copy(b.pos).add(a3)
          events.push({type: 'hit', kind: 'ir', body: b, by: m.owner.id, missile: m, dmg: d < 3.5 ? 120 : 110 * (1 - (d - 3.5) / 8), x: a4.x, y: a4.y, z: a4.z})
          return false
        }
      }
    }
    if (m.fooled && m.fooled.alive) m.miss = Math.min(m.miss, m.pos.distanceTo(m.fooled.pos))
    if (m.pos.y < world.ground(m.pos.x, m.pos.z)) {
      events.push({type: 'burst', missile: m, x: m.pos.x, y: m.pos.y, z: m.pos.z, ground: true})
      return false
    }
    if (m.age > 28 || !m.burning && speed < 150 || m.blind && m.age - (m.blindAt ??= m.age) > 3.5) {
      events.push({type: 'burst', missile: m, x: m.pos.x, y: m.pos.y, z: m.pos.z, ground: false})
      return false
    }
    return true
  }

  function step(dt, bodies, flares) {
    stepRounds(dt, bodies)
    for (let i = missiles.length - 1; i >= 0; i--) {
      if (!stepMissile(missiles[i], dt, bodies, flares)) {
        missiles[i].dead = true
        missiles.splice(i, 1)
      }
    }
    for (const b of bodies) b.was.copy(b.pos)
    return events
  }

  return {
    reset, shoot, launch, step, missiles, events,
    get rounds() { return rounds },
    round(i, head, tail, len) {
      const j = i * 3
      head.set(rp[j], rp[j + 1], rp[j + 2])
      const s = Math.hypot(rv[j], rv[j + 1], rv[j + 2]), l = Math.min(len, age[i] * s) / s
      tail.set(rp[j] - rv[j] * l, rp[j + 1] - rv[j + 1] * l, rp[j + 2] - rv[j + 2] * l)
    }
  }
}
