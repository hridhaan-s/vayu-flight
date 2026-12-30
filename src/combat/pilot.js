import {Vector3} from 'three'
import {solution, seeker} from './weapons.js'
import {atmosphere} from '../sim/atmosphere.js'

const G = 9.80665, D = Math.PI / 180
const clamp = (x, a, b) => x < a ? a : x > b ? b : x
const lerp = (a, b, t) => a + (b - a) * t
const UP = new Vector3(0, 1, 0)

export const SKILLS = {
  drone: {name: 'Drone', drone: true, g: 3, react: 0.7, cone: 2.6 * D, gunRange: 0, spread: 0.0105, burst: 0, energy: false, vertical: false, lock: 99, flare: 0, jink: 9, notice: 99, allAspect: 0, close: 0},
  rookie: {name: 'Rookie', g: 6.6, react: 0.7, cone: 2.6 * D, gunRange: 460, spread: 0.0105, burst: 0.8, energy: false, vertical: false, lock: 3.4, flare: 0.3, jink: 3.1, notice: 2.6, allAspect: 50 * D, close: 2600},
  veteran: {name: 'Veteran', g: 7.6, react: 0.28, cone: 1.5 * D, gunRange: 720, spread: 0.005, burst: 0.6, energy: true, vertical: false, lock: 2.1, flare: 0.75, jink: 2, notice: 1.1, allAspect: 110 * D, close: 3600},
  ace: {name: 'Ace', g: 9, react: 0.14, cone: 1 * D, gunRange: 880, spread: 0.0032, burst: 0.45, energy: true, vertical: true, lock: 1.4, flare: 0.95, jink: 1.4, notice: 0.4, allAspect: 180 * D, close: 9000}
}

export function brain(level, quirk = Math.random()) {
  const k = SKILLS[level] || SKILLS.veteran
  const log = [], seen = {pos: new Vector3(), vel: new Vector3(), fwd: new Vector3(0, 0, -1), heat: 1}
  const r = new Vector3(), los = new Vector3(), vhat = new Vector3(), up = new Vector3(), want = new Vector3(), perp = new Vector3(), lift = new Vector3(), tmp = new Vector3(), e1 = new Vector3(), e2 = new Vector3(), aim = new Vector3(), flat = new Vector3()
  const sol = {aim: new Vector3(), time: 0, range: 0}, atm = {}, past = new Vector3(0, 0, -1), slew = new Vector3(), rate = new Vector3()
  let pastAt = -9, track = null
  const out = {fire: false, launch: false, flare: false, mode: 'merge', aimErr: 9}
  const c = {pitch: 0, roll: 0, yaw: 0, g: 1, throttle: 1, ab: true, brake: 0, airbrake: 0, gear: false, flaps: 0, parking: false, engine: true, assist: false, autoLevel: false, hold: null, level: false, turn: null}
  let clock = 0, sample = 0, wait = 0, strain = 0, tired = false, jinkAt = 0, jinkAngle = 0, burstUntil = 0, restUntil = 0, lockTime = 0, lastShot = -99, flareAt = -99, recovering = false, threatSeen = null, threatAt = 0, side = quirk < 0.5 ? -1 : 1, corner = 220, bias = 0, biasAt = 0

  function perceive(foe) {
    log.push({t: clock, x: foe.pos.x, y: foe.pos.y, z: foe.pos.z, vx: foe.vel.x, vy: foe.vel.y, vz: foe.vel.z, fx: foe.fwd.x, fy: foe.fwd.y, fz: foe.fwd.z, heat: foe.heat})
    while (log.length > 2 && log[1].t <= clock - k.react) log.shift()
    const m = log[0], age = clock - m.t
    seen.vel.set(m.vx, m.vy, m.vz)
    seen.pos.set(m.x, m.y, m.z).addScaledVector(seen.vel, age)
    seen.fwd.set(m.fx, m.fy, m.fz)
    seen.heat = m.heat
  }

  function steer(sim, me, dir, gMax, tight) {
    const V = Math.max(60, sim.vel.length()), f = me.fwd
    const cos = clamp(f.dot(dir), -1, 1), err = Math.acos(cos)
    perp.copy(dir).addScaledVector(f, -cos)
    if (perp.lengthSq() < 1e-8) perp.copy(up).addScaledVector(f, -up.dot(f))
    perp.normalize()
    slew.copy(dir).sub(past)
    past.copy(dir)
    const jump = slew.length()
    if (jump > 0.12 || clock - pastAt > 0.12) rate.set(0, 0, 0)
    else rate.lerp(slew.multiplyScalar(1 / 0.05), 0.35)
    pastAt = clock
    if (cos < 0.2) lift.copy(perp).multiplyScalar(gMax * G)
    else {
      lift.copy(perp).multiplyScalar((tight ? 1.9 : 1.4) * V * err).addScaledVector(rate, V)
      const mag = lift.length()
      if (mag > gMax * G) lift.multiplyScalar(gMax * G / mag)
    }
    lift.y += G
    lift.addScaledVector(vhat, -lift.dot(vhat))
    const n = Math.max(0.05, lift.length() / G)
    lift.normalize()
    const rollErr = Math.atan2(tmp.copy(up).cross(lift).dot(f), up.dot(lift)), align = Math.cos(rollErr)
    const x = clamp(rollErr * 3.4 / Math.max(0.6, sim.pMax || 3), -1, 1)
    c.roll = Math.sign(x) * (Math.sqrt(0.16 + 2.4 * Math.abs(x)) - 0.4) / 1.2
    c.g = align > 0 ? Math.max(0.35, n * Math.pow(align, 1.5)) : 0.35
    c.g = Math.min(c.g, gMax)
    return err
  }

  function think(dt, sim, me, foe, env) {
    clock += dt
    out.launch = out.flare = false
    wait -= dt
    sample -= dt
    if (foe && sample <= 0) { sample = 0.05; perceive(foe) }
    if (wait > 0) { out.fire = out.fire && clock < burstUntil; return c }
    wait = 0.05
    const step = 0.05, V = Math.max(40, sim.vel.length())
    vhat.copy(sim.vel).multiplyScalar(1 / V)
    up.set(0, 1, 0).applyQuaternion(me.quat)
    atmosphere(Math.max(0, me.pos.y), atm)
    const s = sim.spec, gCap = Math.min(k.g, s.gMax)
    corner = Math.sqrt(2 * sim.mass * G * gCap / (atm.rho * s.area * Math.max(0.6, sim.lift(s.alphaMax, 0.6, 0, 1))))
    strain = clamp(strain + (sim.nz > 7 ? (sim.nz - 7) * 0.13 : sim.nz < 5.5 ? -0.55 : -0.1) * step, 0, 1)
    if (strain > 0.78) tired = true
    else if (strain < 0.35) tired = false
    let gUse = tired ? Math.min(gCap, 5.6) : gCap
    let thr = 1, burner = true, brake = 0, tight = false
    out.fire = false

    const sink = Math.max(0, -sim.vel.y), cg = Math.sqrt(Math.max(0, 1 - sink * sink / (V * V)))
    flat.set(sim.vel.x, 0, sim.vel.z)
    const hs = flat.length()
    let high = env.ground(me.pos.x, me.pos.z)
    if (hs > 1) for (const t of [2, 4, 7]) high = Math.max(high, env.ground(me.pos.x + sim.vel.x * t, me.pos.z + sim.vel.z * t))
    const room = me.pos.y - high, need = V * V * (1 - cg) / (G * Math.max(2.5, gCap - 1.6)) + sink * 2 + 330
    if (room < need) recovering = true
    else if (room > need + 300) recovering = false
    if (recovering) {
      if (hs > 1) want.copy(flat).multiplyScalar(1 / hs); else want.set(me.fwd.x, 0, me.fwd.z).normalize()
      want.y = 1.1
      want.normalize()
      steer(sim, me, want, gCap, true)
      c.throttle = 1; c.ab = true; c.airbrake = 0
      out.mode = 'recover'
      return c
    }

    if (k.drone && !env.goal) {
      if (track == null) track = Math.atan2(me.fwd.x, -me.fwd.z)
      const a = track + side * 0.045 * Math.max(0, clock - 8)
      want.set(Math.sin(a), 0, -Math.cos(a))
      want.y = clamp((env.cruise - me.pos.y) / 1500, -0.25, 0.25)
      steer(sim, me, want.normalize(), 3, false)
      c.throttle = 0.72; c.ab = false; c.airbrake = 0
      out.mode = 'drone'
      return c
    }

    if ((!foe || !foe.alive || k.drone) && env.goal) {
      want.set(env.goal.x - me.pos.x, 0, env.goal.z - me.pos.z)
      const far = want.length()
      if (far > 900) {
        want.multiplyScalar(1 / far)
        want.y = clamp((env.cruise - me.pos.y) / 2500, -0.2, 0.2)
        steer(sim, me, want.normalize(), 4, false)
        c.throttle = 0.93; c.ab = false; c.airbrake = 0
        out.mode = 'ingress'
        return c
      }
    }

    if (!foe || !foe.alive || k.drone) {
      want.set(Math.cos(clock * 0.05), 0, Math.sin(clock * 0.05))
      want.y = clamp((env.cruise - me.pos.y) / 1500, -0.25, 0.25)
      steer(sim, me, want.normalize(), 3, false)
      c.throttle = 0.85; c.ab = false; c.airbrake = 0
      out.mode = 'orbit'
      return c
    }

    r.copy(seen.pos).sub(me.pos)
    const R = Math.max(1, r.length())
    los.copy(r).multiplyScalar(1 / R)
    const ata = Math.acos(clamp(me.fwd.dot(los), -1, 1))
    const foeOff = Math.acos(clamp(-seen.fwd.dot(los), -1, 1))
    const fv = Math.max(1, seen.vel.length())
    const aspect = Math.acos(clamp(seen.vel.dot(los) / fv, -1, 1))
    const Vc = -(tmp.copy(seen.vel).sub(sim.vel).dot(los))
    const low = room < need + 500

    let threat = null, near = 7000
    for (const m of env.threats) {
      if (m.target !== me || m.dead) continue
      const d = m.pos.distanceTo(me.pos)
      if (d < near) { near = d; threat = m }
    }
    if (threat !== threatSeen) { threatSeen = threat; threatAt = clock }
    if (threat && clock - threatAt < k.notice * (0.5 + quirk)) threat = null

    if (threat) {
      tmp.copy(threat.pos).sub(me.pos).multiplyScalar(1 / near)
      perp.copy(vhat).addScaledVector(tmp, -vhat.dot(tmp))
      if (perp.lengthSq() < 0.01) perp.copy(up).cross(tmp)
      perp.normalize()
      if (threat.tgo < 1.7) {
        if (clock > jinkAt) { jinkAt = clock + 5; side = -side }
        want.copy(tmp).cross(perp).multiplyScalar(side).addScaledVector(perp, 0.35)
      } else want.copy(perp)
      want.y += low ? 0.3 : -0.12
      steer(sim, me, want.normalize(), gCap, true)
      if (clock - flareAt > 1.25 && near < 5500 && env.flares > 0 && Math.random() < k.flare) { out.flare = true; flareAt = clock }
      else if (clock - flareAt > 1.25) flareAt = clock - 0.8
      c.throttle = 1
      c.ab = !k.energy || near > 4200 || V < corner * 0.7
      c.airbrake = 0
      out.mode = 'evade'
      return c
    }

    const gunsOn = ata > 105 * D && R < 1150 && foeOff < 20 * D
    if (gunsOn) {
      if (clock > jinkAt) { jinkAt = clock + k.jink * (0.6 + Math.random() * 0.8); jinkAngle = Math.random() * Math.PI * 2 }
      e1.copy(los).cross(UP)
      if (e1.lengthSq() < 0.01) e1.set(1, 0, 0)
      e1.normalize()
      e2.copy(los).cross(e1)
      want.copy(e1).multiplyScalar(Math.cos(jinkAngle)).addScaledVector(e2, Math.sin(jinkAngle)).addScaledVector(vhat, 0.25)
      if (low) want.y = Math.abs(want.y) + 0.2
      steer(sim, me, want.normalize(), gUse, true)
      c.throttle = 1; c.ab = V < corner * 1.2; c.airbrake = k.energy && Vc < -30 && R < 500 ? 1 : 0
      out.mode = 'jink'
      return c
    }

    const offensive = ata < 75 * D && aspect < 105 * D
    const hurt = env.hp < 35 || env.rounds <= 0 && env.heaters <= 0
    solution(me, seen, env.gun, sol)
    const aimErr = Math.acos(clamp(me.fwd.dot(sol.aim), -1, 1))
    out.aimErr = aimErr
    if (hurt && !(offensive && R < 1500)) {
      want.copy(los).multiplyScalar(-1)
      want.y = clamp((env.cruise - me.pos.y) / 2500, -0.2, 0.2)
      steer(sim, me, want.normalize(), gUse * 0.7, false)
      c.throttle = 1; c.ab = true; c.airbrake = 0
      out.mode = 'extend'
      return c
    }
    let press = false
    if (offensive) {
      const w = clamp((950 - R) / 350, 0, 1)
      aim.copy(seen.pos).addScaledVector(seen.vel, clamp(R / Math.max(V, 150), 0, 6) * (k.energy ? 0.8 : 0.3)).sub(me.pos).normalize()
      aim.lerp(sol.aim, w).normalize()
      tight = w > 0.5 && aimErr < 15 * D
      press = w > 0.3 && aimErr < 25 * D
      if (k.energy) {
        const wantVc = R > 2500 ? 260 : R > 1200 ? 120 : R > 600 ? 45 : 15
        if (Vc > wantVc + 40) { thr = 0.1; burner = false; brake = R < 900 ? 1 : 0 }
        else if (Vc > wantVc + 10) { thr = 0.6; burner = false }
      }
      if (k.vertical) {
        if (R < 1300 && Vc > 90) aim.y += 0.24
        else if (R > 1500 && Vc < 0) aim.y -= 0.14
        aim.normalize()
      }
      out.mode = w > 0 ? 'guns' : 'pursue'
    } else {
      aim.copy(los)
      const headOn = ata < 35 * D && foeOff < 40 * D && R > 1200
      if (headOn) {
        e1.copy(los).cross(UP).normalize()
        aim.copy(seen.pos).addScaledVector(e1, side * 260).sub(me.pos)
        aim.y += k.vertical ? -180 : 0
        aim.normalize()
        out.mode = 'merge'
      } else {
        if (clock > biasAt) { biasAt = clock + 5 + Math.random() * 5; bias = k.vertical ? clamp((V - corner) / corner * 1.3, -0.34, 0.34) : (Math.random() - 0.5) * 0.16 }
        aim.y += bias
        if (low) aim.y = Math.max(aim.y, 0.05)
        aim.normalize()
        press = ata > 90 * D && foeOff < 55 * D && R < 1600
        if (k.energy && V > corner * 1.25 && R < 3500) { thr = V > corner * 1.5 ? 0.2 : 0.7; burner = false; brake = V > corner * 1.5 ? 1 : 0 }
        out.mode = ata > 90 * D && foeOff < 70 * D ? 'defend' : 'turn'
      }
    }
    if (k.energy && !press && V < corner * 0.9) {
      const reach = gCap * V * V / (corner * corner), slow = clamp((0.9 - V / corner) / 0.3, 0, 1)
      gUse = Math.min(gUse, Math.max(2, reach * lerp(1, 0.55, slow)))
      if (aim.y > 0.12 * (1 - slow)) { aim.y = 0.12 * (1 - slow) - 0.1 * slow; aim.normalize() }
      thr = 1; burner = true; brake = 0
    }
    if (env.buddy) {
      tmp.copy(me.pos).sub(env.buddy.pos)
      const d = tmp.length()
      if (d < 420) aim.addScaledVector(tmp.multiplyScalar(1 / Math.max(d, 1)), (420 - d) / 300).normalize()
    }
    if (low && aim.y < 0) { aim.y *= clamp((room - need) / 500, 0, 1); aim.normalize() }
    steer(sim, me, aim, gUse, tight)
    if (env.fuel < 0.22) burner = false
    c.throttle = thr; c.ab = burner; c.airbrake = brake

    if (env.rounds > 0 && clock > restUntil && clock > burstUntil && R < k.gunRange && R > 120 && aimErr < k.cone && ata < 20 * D) {
      burstUntil = clock + k.burst * (0.7 + Math.random() * 0.6)
      restUntil = burstUntil + 0.5 + Math.random() * 0.9
    }
    out.fire = clock < burstUntil && aimErr < k.cone * 3.5 && R < k.gunRange * 1.25

    const lk = seeker(me.pos, me.fwd, foe, env.ir)
    lockTime = lk.lock && lk.off < 24 * D ? lockTime + step : 0
    if (env.heaters > 0 && env.time > 12 && lockTime > k.lock && R > 900 && R < 6200 && clock - lastShot > 15 && !env.busy && (aspect < k.allAspect || R < k.close && aspect < 150 * D)) {
      out.launch = true
      lastShot = clock
      lockTime = 0
    }
    return c
  }

  return {think, out, ctl: c, get corner() { return corner }, get strain() { return strain }}
}
