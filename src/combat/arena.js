import {Vector3} from 'three'
import {Aircraft} from '../sim/fdm.js'
import {atmosphere} from '../sim/atmosphere.js'
import {ordnance, loadout, seeker, flightTime} from './weapons.js'
import {brain, SKILLS} from './pilot.js'

const D = Math.PI / 180, G = 9.80665
const clamp = (x, a, b) => x < a ? a : x > b ? b : x
const rnd = (a, b) => a + Math.random() * (b - a)
const LEVELS = ['drone', 'rookie', 'veteran', 'ace']
const atm = {}

export function arena(o) {
  const ord = ordnance(o.world), fx = o.fx
  const me = {id: 0, pos: new Vector3(), vel: new Vector3(), quat: null, fwd: new Vector3(0, 0, -1), right: new Vector3(1, 0, 0), up: new Vector3(0, 1, 0), was: new Vector3(), alive: false, heat: 1, hull: [5, 1.6, 8], speed: 0}
  const bandits = [], bodies = [me], out = [], cache = new Map(), pool = new Map(), guests = []
  const v0 = new Vector3(), v1 = new Vector3(), v2 = new Vector3(), los = new Vector3()
  const stats = {kills: 0, fired: 0, hits: 0, shots: 0, struck: 0, taken: 0, evaded: 0, time: 0}
  let bombs = 0, spot = false
  let sim = null, spec = null, kit = null, rounds = 0, heaters = 0, weapon = 'GUN', armed = false, pull = false, gunT = 0, time = 0, active = false, free = false
  let lock = null, lockTime = 0, tone = 0, pinned = null, pinUntil = 0, side = 1, cleanAt = 0, floor = 0, cruise = 4000, smokeT = 0, gunOn = false, goal = null, robot = null
  const env = {ground: (x, z) => Math.max(floor, o.world.ground(x, z)), threats: ord.missiles, time: 0, gun: null, ir: null, rounds: 0, heaters: 0, flares: 0, hp: 100, cruise: 4000, fuel: 1, busy: false, buddy: null}

  function clear() {
    for (const b of bandits) { o.scene.remove(b.model.jet); b.model.used = false }
    bandits.length = 0
    bodies.length = 1
    guests.length = 0
    bombs = 0
    spot = false
    ord.reset()
    fx.reset()
    out.length = 0
    lock = pinned = null
    lockTime = tone = 0
    pull = gunOn = false
    o.sound.gun(false)
    o.sound.tone(0)
  }

  function reset() {
    clear()
    active = free = false
    me.alive = false
  }

  function model(type, slot) {
    const key = type + ':' + slot
    let m = cache.get(key)
    if (!m) { m = o.hostile(type, slot); cache.set(key, m) }
    m.used = true
    m.jet.visible = true
    return m
  }

  function plane(type, slot) {
    const key = type + ':' + slot
    let a = pool.get(key)
    if (!a) { a = new Aircraft(o.specs[type], o.world); pool.set(key, a) }
    return a
  }

  function attach(player, playerSpec) {
    sim = player
    spec = playerSpec
    kit = loadout(sim.spec.name, false)
    me.quat = sim.quat
    me.hull = [sim.spec.span * 0.36, 1.6, sim.spec.length * 0.48]
    me.alive = true
    me.pos.copy(sim.pos)
    me.was.copy(sim.pos)
    rounds = kit.gun.rounds
    heaters = kit.ir.count
    weapon = 'GUN'
    time = cleanAt = 0
    Object.assign(stats, {kills: 0, fired: 0, hits: 0, shots: 0, struck: 0, taken: 0, evaded: 0, time: 0})
  }

  function begin(cfg) {
    clear()
    attach(cfg.sim, cfg.spec)
    active = true
    free = false
    armed = true
    if (heaters > 0) weapon = 'IR'
    floor = cfg.floor || 0
    cruise = cfg.alt || sim.pos.y
    goal = cfg.setup === 3 ? cfg.goal : null
    robot = null
    const h = cfg.heading, f = v0.set(Math.sin(h), 0, -Math.cos(h)).clone(), r = v1.set(Math.cos(h), 0, Math.sin(h)).clone()
    const n = cfg.count, level = LEVELS[cfg.skill] || 'veteran'
    for (let i = 0; i < n; i++) {
      let type = cfg.type
      if (type == null || type < 0) { type = (o.specs.indexOf(sim.spec) + 1 + i + (Math.random() * 3 | 0)) % o.specs.length }
      const a = plane(type, i), m = model(type, i), wing = (i - (n - 1) / 2) * 700
      let x, z, y = sim.pos.y, head = h, speed = 250, sleep = 0
      if (cfg.setup === 1) { x = sim.pos.x + f.x * (1500 + i * 500) + r.x * wing * 0.5; z = sim.pos.z + f.z * (1500 + i * 500) + r.z * wing * 0.5; speed = sim.vel.length(); sleep = 7 + i * 3 }
      else if (cfg.setup === 3) {
        const far = cfg.far + i * 1100, br = cfg.bearing
        x = goal.x + Math.sin(br) * far + Math.cos(br) * wing
        z = goal.z - Math.cos(br) * far + Math.sin(br) * wing
        y = cruise + (i % 2 ? 300 : 0)
        head = br + Math.PI
        speed = 265
      } else if (cfg.setup === 2) { x = sim.pos.x - f.x * (1400 + i * 600) + r.x * (wing * 0.5 + 150); z = sim.pos.z - f.z * (1400 + i * 600) + r.z * (wing * 0.5 + 150); speed = sim.vel.length() + 25; y += 120 }
      else {
        const far = cfg.far || 9000
        x = sim.pos.x + f.x * (far + i * 900) + r.x * wing
        z = sim.pos.z + f.z * (far + i * 900) + r.z * wing
        y += i % 2 ? 380 : -160
        head = h + Math.PI
      }
      y = Math.max(y, env.ground(x, z) + 900)
      a.reset({x, z, y, heading: head, speed, throttle: 1})
      a.fuel = a.spec.fuelMax * 0.72
      const gear = loadout(a.spec.name, true)
      const b = {
        id: i + 1, name: (level === 'drone' ? 'DRONE' : 'BANDIT') + (n > 1 ? ' ' + (i + 1) : ''), sim: a, model: m, kit: gear, mind: brain(level), level, hp: level === 'drone' ? 25 : 100, state: 'alive', rounds: gear.gun.rounds, heaters: level === 'rookie' ? 1 : 2, flares: level === 'rookie' ? 3 : 6,
        gunT: 0, sleep, smoke: 0, fall: null, down: 0, seenAt: -9, hunt: cfg.setup !== 3, bombed: false,
        body: {id: i + 1, pos: a.pos, vel: a.vel, quat: a.quat, fwd: new Vector3(0, 0, -1), right: new Vector3(1, 0, 0), up: new Vector3(0, 1, 0), was: a.pos.clone(), alive: true, heat: 1, hull: [a.spec.span * 0.47, 2.1, a.spec.length * 0.56], speed}
      }
      for (const e of a.eng) { e.limit = 1; e.out = false }
      o.scene.add(m.jet)
      bandits.push(b)
      bodies.push(b.body)
    }
  }

  function range(cfg) {
    clear()
    attach(cfg.sim, cfg.spec)
    active = true
    free = true
    armed = false
    floor = cfg.floor || 0
  }

  const frameOf = b => {
    b.fwd.set(0, 0, -1).applyQuaternion(b.quat)
    b.right.set(1, 0, 0).applyQuaternion(b.quat)
    b.up.set(0, 1, 0).applyQuaternion(b.quat)
  }
  const heatOf = a => 0.3 + 0.7 * clamp((a.rpm - 0.62) / 0.38, 0, 1) + 1.6 * a.ab
  const source = b => ({pos: b.body.pos, fwd: b.body.fwd, right: b.body.right, up: b.body.up, speed: b.sim.tas})

  function kill(b, kind, mine) {
    if (b.state !== 'alive') return
    b.state = 'falling'
    b.body.alive = false
    b.down = time
    b.fall = {pitch: 0, roll: (Math.random() < 0.5 ? -1 : 1) * rnd(0.45, 1), yaw: rnd(-0.6, 0.6), g: rnd(-0.6, 1.8), throttle: 0, ab: false, brake: 0, airbrake: 0, gear: false, flaps: 0, parking: false, engine: false, hold: null, level: false, turn: null}
    fx.blast(b.sim.pos, b.sim.vel, kind === 'ir' ? 1.7 : kind === 'ground' ? 0.1 : 1.1)
    o.sound.boom(b.sim.pos.distanceTo(me.pos), 1)
    if (mine) stats.kills++
    out.push({type: 'splash', bandit: b, kind, mine, left: bandits.filter(x => x.state === 'alive').length})
    if (lock && lock === b) { lock = null; lockTime = 0 }
  }

  function hurt(b, dmg, kind, mine) {
    if (b.state !== 'alive') return
    b.hp -= dmg
    b.sleep = 0
    if (b.hp <= 0) kill(b, kind, mine)
    else {
      if (b.hp < 55) for (const e of b.sim.eng) e.limit = 0.72
      if (b.hp < 30 && b.sim.eng.length > 1) b.sim.eng[0].out = true
      out.push({type: 'tag', bandit: b, kind, mine})
    }
  }

  function step(dt) {
    if (!active) return out
    time += dt
    stats.time = time
    me.pos.copy(sim.pos)
    me.vel.copy(sim.vel)
    me.speed = sim.tas
    frameOf(me)
    me.heat = heatOf(sim)
    env.time = time
    const alive = bandits.filter(b => b.state === 'alive')
    for (const b of bandits) {
      if (b.state === 'alive') {
        frameOf(b.body)
        b.body.heat = heatOf(b.sim)
        env.gun = b.kit.gun; env.ir = b.kit.ir; env.rounds = b.rounds; env.heaters = b.heaters; env.flares = b.flares; env.hp = b.hp
        env.cruise = cruise
        env.fuel = b.sim.fuel / b.sim.spec.fuelMax
        env.busy = ord.missiles.some(m => m.owner === b.body || b.level !== 'ace' && m.target === me)
        env.buddy = alive.length > 1 ? (alive[0] === b ? alive[1] : alive[0]).body : null
        let foe = me.alive ? me : null
        env.goal = null
        if (!b.hunt) {
          const d = b.body.pos.distanceTo(me.pos), gx = goal.x - b.body.pos.x, gz = goal.z - b.body.pos.z
          if (me.alive && (d < 8000 || d < 17000 && me.pos.y - floor > 600)) { for (const x of bandits) x.hunt = true; out.push({type: 'commit', range: d}) }
          else {
            foe = null
            env.goal = goal
            if (!b.bombed && gx * gx + gz * gz < 1500 * 1500) { b.bombed = true; b.hunt = true; out.push({type: 'strike', bandit: b}) }
          }
        }
        if (b.sleep > 0) {
          b.sleep -= dt
          if (foe && foe.pos.distanceTo(b.body.pos) < 700) b.sleep = 0
          foe = null
        }
        const c = b.mind.think(dt, b.sim, b.body, foe, env), w = b.mind.out
        if (b.sleep > 0) { c.g = 1; c.roll = clamp(Math.atan2(b.body.right.y, b.body.up.y) * 2, -1, 1); c.throttle = 0.8; c.ab = false }
        b.sim.update(dt, c)
        for (const e of b.sim.events) if (e.type === 'crash') { kill(b, 'ground', me.alive && time - b.seenAt < 25); b.state = 'dead'; b.model.jet.visible = false; fx.blast(b.sim.pos, v0.set(0, 0, 0), 2.6, true); b.smoke = 26 }
        b.sim.events.length = 0
        if (b.state !== 'alive') continue
        b.gunT -= dt
        if (w.fire && b.rounds > 0 && foe) {
          if (!b.firing) { b.firing = true; o.sound.far(b.body.pos.distanceTo(me.pos)) }
          while (b.gunT <= 0 && b.rounds > 0) { ord.shoot(b.body, b.kit.gun, SKILLS[b.level].spread, b.sim.spec.length * 0.32); b.rounds--; b.gunT += 1 / b.kit.gun.rate; if (b.rounds % 2) { const l = b.sim.spec.length * 0.36, p = b.body.pos, f = b.body.fwd, v = b.body.vel; fx.fire(p.x + f.x * l, p.y + f.y * l, p.z + f.z * l, v.x, v.y, v.z, {r: 0.7, grow: 2.2, life: 0.055, drag: 0}) } }
        } else { b.firing = false; b.gunT = Math.max(b.gunT, 0) }
        if (w.launch && b.heaters > 0 && foe) {
          const m = ord.launch(b.body, me, b.kit.ir, b.heaters % 2 ? 1 : -1)
          b.heaters--
          out.push({type: 'launch', bandit: b, missile: m})
        }
        if (w.flare && b.flares > 0) { b.flares--; o.flares.launch(source(b)) }
        if (foe) {
          const d = b.body.pos.distanceTo(me.pos)
          if (d < 4000) b.seenAt = time
          if (d < 11 && me.alive) { kill(b, 'ram', false); out.push({type: 'collide', bandit: b}) }
        }
      } else if (b.state === 'falling') {
        b.sim.update(dt, b.fall)
        let hit = false
        for (const e of b.sim.events) if (e.type === 'crash') hit = true
        b.sim.events.length = 0
        if (hit || time - b.down > 90) {
          b.state = 'dead'
          b.model.jet.visible = false
          if (hit) { fx.blast(b.sim.pos, v0.set(0, 0, 0), 2.6, true); o.sound.boom(b.sim.pos.distanceTo(me.pos), 1.4); b.smoke = 26 }
        }
      }
    }

    const can = armed && me.alive
    if (pull && can && weapon === 'GUN' && (rounds > 0 || o.unlimited())) {
      if (!gunOn) { gunOn = true; o.sound.gun(true, kit.gun.rate) }
      gunT -= dt
      while (gunT <= 0 && (rounds > 0 || o.unlimited())) {
        ord.shoot(me, kit.gun, kit.gun.spread, sim.spec.length * 0.34)
        if (stats.fired % 2 === 0) { const l = sim.spec.length * 0.35; fx.fire(me.pos.x + me.fwd.x * l + me.right.x * 0.95 - me.up.x * 0.55, me.pos.y + me.fwd.y * l + me.right.y * 0.95 - me.up.y * 0.55, me.pos.z + me.fwd.z * l + me.right.z * 0.95 - me.up.z * 0.55, me.vel.x, me.vel.y, me.vel.z, {r: 0.7, grow: 2.2, life: 0.055, drag: 0}) }
        if (!o.unlimited()) rounds--
        stats.fired++
        gunT += 1 / kit.gun.rate
      }
    } else {
      if (gunOn) { gunOn = false; o.sound.gun(false) }
      gunT = Math.max(0, gunT - dt)
    }

    let best = null, score = 9
    if (can && weapon === 'IR' && heaters > 0) {
      for (const b of alive) {
        const s = seeker(me.pos, me.fwd, b.body, kit.ir)
        if (!s.inCone) continue
        const pick = b === pinned && time < pinUntil ? -1 : s.off
        if (s.lock && pick < score) { score = pick; best = b }
      }
    }
    if (best !== lock) { lock = best; lockTime = 0 }
    else if (lock) lockTime += dt
    const was = tone
    tone = !can || weapon !== 'IR' || heaters <= 0 ? 0 : lock ? (lockTime > 0.75 ? 2 : 1) : 0
    if (tone !== was) o.sound.tone(tone)

    for (const e of ord.step(dt, bodies, o.flares.bursts)) {
      if (e.type === 'hit') {
        const mine = e.by === 0
        if (e.kind === 'ir') { fx.blast(v0.set(e.x, e.y, e.z), e.body.vel, 1.25); o.sound.boom(v0.distanceTo(me.pos), 0.9) }
        else fx.spark(e.x, e.y, e.z, e.body.vel)
        if (e.body === me) { stats.taken += e.dmg; stats.struck++; out.push({type: 'hurt', dmg: e.dmg, kind: e.kind}) }
        else {
          const b = bandits.find(x => x.body === e.body)
          if (b) { if (mine && e.kind === 'gun') stats.hits++; hurt(b, e.dmg, e.kind, mine) }
          else { const g = guests.find(x => x.body === e.body); if (g) out.push({type: 'guest', guest: g, dmg: e.dmg, kind: e.kind, mine}) }
        }
      } else if (e.type === 'dust') { fx.dust(e.x, e.y, e.z); if (spot && e.by === 0) out.push({type: 'dust', x: e.x, y: e.y, z: e.z}) }
      else if (e.type === 'burst') {
        fx.blast(v0.set(e.x, e.y, e.z), e.missile.vel, e.ground ? 0.8 : 0.45, e.ground)
        if (e.missile.target === me) { stats.evaded++; out.push({type: 'evaded', why: 'out'}) }
      } else if (e.type === 'defeated') {
        if (e.body === me) { stats.evaded++; out.push({type: 'evaded', why: e.why}) }
        else if (e.missile.owner === me) out.push({type: 'trashed', why: e.why})
      }
    }
    ord.events.length = 0

    if (!free && bandits.length && !alive.length && me.alive) {
      if (!cleanAt) cleanAt = time + 3.5
      else if (cleanAt > 0 && time > cleanAt) { cleanAt = -1; out.push({type: 'clean'}) }
    }
    return out
  }

  function auto(level, dt) {
    if (!robot || robot.level !== level) robot = {level, mind: brain(level), c: null, flare: false}
    const t = focus()
    env.goal = null
    env.gun = kit.gun; env.ir = kit.ir; env.rounds = rounds; env.heaters = heaters; env.flares = 12; env.hp = 100; env.cruise = cruise
    env.fuel = sim.fuel / sim.spec.fuelMax
    env.busy = ord.missiles.some(m => m.owner === me)
    env.buddy = null
    env.time = time
    robot.c = robot.mind.think(dt, sim, me, t && me.alive ? t.body : null, env)
    const w = robot.mind.out
    robot.flare = w.flare
    if (weapon !== 'GUN') weapon = 'GUN'
    trigger(w.fire && !!t)
    if (w.launch && heaters > 0 && t) {
      ord.launch(me, t.body, kit.ir, side)
      side = -side
      heaters--
      stats.shots++
      o.sound.launch()
      out.push({type: 'fox', locked: true, bandit: t})
    }
    return robot
  }

  function trigger(on) {
    if (on && !pull && active && armed && me.alive) {
      if (weapon === 'IR') {
        if (heaters > 0) {
          const m = ord.launch(me, tone === 2 && lock ? lock.body : null, kit.ir, side)
          side = -side
          heaters--
          stats.shots++
          lockTime = 0
          o.sound.launch()
          out.push({type: 'fox', locked: !!m.target, bandit: lock})
          if (heaters <= 0) weapon = 'GUN'
        } else out.push({type: 'empty', what: 'IR'})
      } else if (weapon === 'BOMB') {
        if (bombs > 0) { bombs--; out.push({type: 'pickle', left: bombs}); if (bombs <= 0) weapon = 'GUN' }
        else out.push({type: 'empty', what: 'BOMB'})
      } else if (rounds <= 0 && !o.unlimited()) out.push({type: 'empty', what: 'GUN'})
    }
    pull = !!on
  }

  function cycle() {
    if (!active) return weapon
    const order = ['GUN']
    if (heaters > 0) order.push('IR')
    if (bombs > 0) order.push('BOMB')
    weapon = order[(order.indexOf(weapon) + 1) % order.length]
    lock = null
    lockTime = 0
    return weapon
  }

  function next() {
    const list = bandits.filter(b => b.state === 'alive')
    if (!list.length) return
    const i = list.indexOf(pinned && time < pinUntil ? pinned : lock || focus())
    pinned = list[(i + 1) % list.length]
    pinUntil = time + 20
  }

  function focus() {
    if (pinned && pinned.state === 'alive' && time < pinUntil) return pinned
    if (lock) return lock
    let best = null, score = 1e9
    for (const b of bandits) {
      if (b.state !== 'alive') continue
      los.copy(b.body.pos).sub(me.pos)
      const d = los.length(), off = Math.acos(clamp(los.dot(me.fwd) / Math.max(d, 1), -1, 1))
      const s = d * (0.35 + off)
      if (s < score) { score = s; best = b }
    }
    return best
  }

  function sight(target, point) {
    atmosphere(Math.max(0, me.pos.y), atm)
    const ratio = atm.rho / 1.225
    let R = 600, t
    if (target) {
      R = target.body.pos.distanceTo(me.pos)
      t = flightTime(R, kit.gun.speed, kit.gun.k * (1 + me.speed / kit.gun.speed), ratio)
      point.copy(me.pos).addScaledVector(me.fwd, R).addScaledVector(v2.copy(me.vel).sub(target.body.vel), t)
    } else {
      t = flightTime(R, kit.gun.speed, kit.gun.k, ratio)
      point.copy(me.pos).addScaledVector(me.fwd, R)
    }
    point.y -= 0.5 * G * t * t
    return {range: R, time: t}
  }

  function reach(b) {
    atmosphere(Math.max(0, me.pos.y), atm)
    los.copy(b.body.pos).sub(me.pos)
    const d = Math.max(1, los.length()), vc = -v2.copy(b.body.vel).sub(me.vel).dot(los) / d
    return clamp((2600 + vc * 9) * kit.ir.reach * Math.sqrt(1.225 / atm.rho), 1400, 11000)
  }

  function contacts(list) {
    list.length = 0
    const f = focus()
    for (const b of bandits) {
      if (b.state === 'dead' || b.state === 'falling' && time - b.down > 4) continue
      los.copy(b.body.pos).sub(me.pos)
      const d = Math.max(1, los.length())
      const vc = -v2.copy(b.body.vel).sub(me.vel).dot(los) / d
      const aspect = Math.acos(clamp(v2.copy(b.body.vel).normalize().dot(los) / d, -1, 1))
      list.push({b, id: b.id, name: b.name, pos: b.body.pos, range: d, vc, aspect, alt: b.body.pos.y, focus: b === f, locked: b === lock && tone === 2, seek: b === lock && tone === 1, dead: b.state !== 'alive', mode: b.mind.out.mode, hp: b.hp, speed: b.sim.tas})
    }
    return list
  }

  function threats(list) {
    list.length = 0
    for (const m of ord.missiles) {
      if (m.target !== me && m.fooled !== me) continue
      los.copy(m.pos).sub(me.pos)
      const d = los.length()
      const x = los.dot(me.right), z = -los.dot(me.fwd), y = los.dot(me.up)
      list.push({range: d, tgo: m.tgo, clock: ((Math.round(Math.atan2(x, -z) / (Math.PI / 6)) + 11) % 12) + 1, high: y > d * 0.25 ? 1 : y < -d * 0.25 ? -1 : 0, live: m.target === me, pos: m.pos})
    }
    return list
  }

  function frame(dt, w, h, ratio, scale, dim) {
    if (!active) return
    smokeT += dt
    const puff = smokeT > 0.045
    if (puff) smokeT = 0
    for (const b of bandits) {
      if (b.state === 'dead') {
        if (b.smoke > 0 && puff) { b.smoke -= 0.045; const p = b.sim.pos; fx.smoke(p.x + rnd(-3, 3), p.y + 2, p.z + rnd(-3, 3), rnd(-1, 1), rnd(5, 9), rnd(-1, 1), {r: 4, grow: 6, life: rnd(6, 10), a: 0.5, shade: rnd(0.08, 0.18), drag: 0.25, rise: 0.8}); if (Math.random() < 0.5) fx.fire(p.x + rnd(-4, 4), p.y + 1.5, p.z + rnd(-4, 4), 0, rnd(3, 7), 0, {r: 3, grow: 3, life: rnd(0.5, 1), drag: 0.6}) }
        continue
      }
      const j = b.model.jet, p = b.sim.pos
      j.position.copy(p)
      j.quaternion.copy(b.sim.quat)
      b.model.gear.visible = false
      if (b.model.swing) b.model.swing(b.sim.mach, dt, false)
      if (b.state === 'alive') {
        b.model.plumes(b.sim.eng.map(e => Math.min(1, clamp((e.rpm - 0.62) / 0.38, 0, 1) + e.ab * 0.45)), b.sim.eng.map(e => e.rpm > 0.98 ? e.ab : 0), time)
        if (b.hp < 60 && puff) fx.smoke(p.x - b.body.fwd.x * 7, p.y - b.body.fwd.y * 7, p.z - b.body.fwd.z * 7, b.sim.vel.x * 0.2, b.sim.vel.y * 0.2, b.sim.vel.z * 0.2, {r: 1.6, grow: 3.4, life: 3.4, a: b.hp < 30 ? 0.6 : 0.34, shade: b.hp < 30 ? 0.16 : 0.55, drag: 1.6})
      } else {
        b.model.plumes(0, 0, time)
        if (puff) {
          fx.smoke(p.x, p.y, p.z, b.sim.vel.x * 0.25, b.sim.vel.y * 0.25, b.sim.vel.z * 0.25, {r: 2.6, grow: 5.5, life: rnd(5, 8), a: 0.62, shade: rnd(0.07, 0.16), drag: 1.4, rise: 0.9})
          fx.fire(p.x + rnd(-2, 2), p.y + rnd(-1, 1), p.z + rnd(-2, 2), b.sim.vel.x * 0.7, b.sim.vel.y * 0.7, b.sim.vel.z * 0.7, {r: 2.4, grow: 3.5, life: rnd(0.3, 0.6), drag: 2.5})
        }
      }
    }
    fx.tracers(ord, w, h, ratio)
    fx.missiles(ord.missiles, dt)
    fx.update(dt, scale, dim)
  }

  return {
    begin, range, reset, step, frame, trigger, cycle, next, contacts, threats, sight, reach, focus, auto, bandits, stats, me,
    lose() { me.alive = false; pull = false },
    adopt(g) { guests.push(g); bodies.push(g.body) },
    watch(on) { spot = !!on },
    load(n) { bombs = n },
    fire(body, gun, spread) { ord.shoot(body, gun, spread, 0) },
    get bombs() { return bombs },
    quiet() { pull = false; if (gunOn) { gunOn = false; o.sound.gun(false) } if (tone) { tone = 0; o.sound.tone(0) } },
    arm(on) { armed = on ?? !armed; if (!armed) { pull = false; lock = null } return armed },
    get active() { return active }, get free() { return free }, get armed() { return armed }, get weapon() { return weapon }, get rounds() { return rounds }, get heaters() { return heaters }, get kit() { return kit }, get tone() { return tone }, get lock() { return lock }, get time() { return time }, get firing() { return gunOn },
    get shots() { return ord.missiles },
    get left() { return bandits.filter(b => b.state === 'alive').length }
  }
}
