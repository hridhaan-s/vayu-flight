import * as T from 'three'
import {liner} from './craft.js'
import {chute, figure} from '../fx/eject.js'
import {kit, box, tube, mat, dish} from '../world/base.js'

const PI = Math.PI, D = PI / 180, G = 9.80665
const clamp = (x, a, b) => x < a ? a : x > b ? b : x
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a))
const rnd = (a, b) => a + Math.random() * (b - a)
const brg = b => String(Math.round(((b / D) % 360 + 360) % 360 / 5) * 5 % 360).padStart(3, '0')
const km = d => d < 1500 ? Math.max(1, Math.round(d / 100)) * 100 + ' m' : Math.round(d / 1000) + ' km'
const KM = d => d < 1000 ? Math.round(d / 10) * 10 + ' M' : (d / 1000).toFixed(1) + ' KM'
const clock = s => { s = Math.round(s); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') }
const FWD = new T.Vector3(0, 0, -1), UP = new T.Vector3(0, 1, 0)

export const MISSIONS = [
  {key: 'intercept', name: 'Unknown track', start: 'ground', brief: 'Radar has a track with no flight plan and no transponder, heading for the city. Get airborne, find it, tell us what it is.'},
  {key: 'strike', name: 'Radar site', start: 'ground', brief: 'A hostile radar is watching the valley. Go in low, flatten it with four bombs and the gun, and come home in one piece.'},
  {key: 'tanker', name: 'Tanker', start: 'far', fuel: 480, far: {dist: 15000, side: 0, over: 5000, speed: 185, throttle: .6, off: 0}, brief: 'You are light on fuel and a long way from a runway. The tanker is ahead with its hose out. Plug in, fill up, go home.'},
  {key: 'recovery', name: 'Night recovery', start: 'far', fuel: 560, night: true, cover: 3, far: {dist: 36000, side: 8000, over: 2200, speed: 195, throttle: .58, off: 0}, brief: 'Night. Broken cloud. Thirty-six kilometres out and the fuel gauge says go home now. One approach, make it count.'},
  {key: 'rescue', name: 'Rescue', heli: true, start: 'ground', brief: 'A pilot is down in open country with a smoke flare and a radio. Take the helicopter, find the orange smoke, land beside them and bring them home.'}
]

const AAA = {speed: 930, k: 0.0004, dmg: 5, rate: 10}

function shapes() {
  const make = fn => { const k = kit(null); k.at(0); fn(k); return k.build(false) }
  const olive = 0x55603c, drab = 0x6a6f4a, tyre = 0x1c1d1f
  return {
    radar: make(k => { k.put(box(7, 3, 3.2), olive, mat(0, 1.7, 0)); k.put(box(7.4, .5, 3.6), tyre, mat(0, .25, 0)); k.put(tube(.24, .3, 7, 8), 0x7d8274, mat(0, 6.6, 0)); k.put(box(1.6, 1, 1.6), 0x7d8274, mat(0, 10.2, 0)) }),
    tank: make(k => { k.put(tube(4.2, 4.2, 5.4, 18), (i, n) => n.y > .5 ? 0xa9a698 : 0xc4c1b2, mat(0, 2.7, 0)); k.put(tube(4.3, 4.3, .5, 18), 0x8d5a3a, mat(0, 4.4, 0)); k.put(box(.5, 5.6, .5), 0x7d8274, mat(4.4, 2.8, 0)) }),
    truck: make(k => { k.put(box(2.6, .8, 7), tyre, mat(0, .45, 0)); k.put(box(2.4, 2.1, 2.2), olive, mat(0, 1.9, -2.3)); k.put(box(2.5, 2.5, 4.6), drab, mat(0, 2.1, 1.2)) }),
    tent: make(k => { k.put(box(8, 2.4, 6), drab, mat(0, 1.2, 0)); k.put(tube(0, 5.2, 1.9, 4), 0x5d6341, mat(0, 3.35, 0, PI / 4, 0, 0, 1, 1, .78)) }),
    gun: make(k => { k.put(tube(1.7, 2, .8, 10), 0x4b5236, mat(0, .4, 0)); k.put(box(1.3, 1.1, 1.7), olive, mat(0, 1.35, 0)); for (const x of [-.32, .32]) k.put(tube(.09, .09, 3.6, 6), 0x2c2f2a, mat(x, 2.7, -1.2, 0, -PI / 4)) }),
    wreck: make(k => { k.put(box(5, .5, 4), 0x1d1b19, mat(0, .25, 0, .4)); k.put(box(2.4, 1.6, 1.4), 0x26221f, mat(.6, .7, -.4, .9, .3, .2)); k.put(box(1.2, 2.4, .8), 0x1a1817, mat(-1.4, .9, .9, .2, -.5, .4)) }),
    dish: dish()
  }
}

export function missions(o) {
  const events = [], tracks = [], bombs = [], craft = new Map()
  const zero = new T.Vector3(), v0 = new T.Vector3(), v1 = new T.Vector3(), v2 = new T.Vector3(), e0 = new T.Euler(0, 0, 0, 'YXZ'), q0 = new T.Quaternion()
  const bombGeo = new T.CapsuleGeometry(.2, 1.7, 3, 8), bombMat = new T.MeshBasicMaterial({color: 0x2a3024})
  let m = null, hud = null, mark = null, ccip = null, t = 0, geo = null, puff = 0

  const say = (who, text, extra) => o.say(who, text, 'tower', extra)
  const me = (text, extra) => o.say('VAYU 1', text, 'pilot', extra)
  const note = (text, secs = 6) => events.push({type: 'note', text, secs})
  const gap = (key, s) => { if (t - (m.said[key] ?? -999) < s) return false; m.said[key] = t; return true }
  const once = key => { if (m.said[key] != null) return false; m.said[key] = t; return true }
  const fail = why => { if (!m.failed) { m.failed = why; note('MISSION FAILED  ·  ' + why.toUpperCase(), 9) } }
  const pass = i => { if (m.tasks[i] && !m.tasks[i].state) m.tasks[i].state = 1 }

  function flyer(kind) {
    let f = craft.get(kind)
    if (!f) {
      const model = liner(kind)
      f = {kind, model, pos: new T.Vector3(), vel: new T.Vector3(), quat: new T.Quaternion(), hdg: 0, bank: 0, speed: 0, vs: 0, pitch: 0, ground: false, lit: true, live: false}
      f.body = {id: kind === 'tanker' ? 41 : 40, pos: f.pos, vel: f.vel, quat: f.quat, fwd: new T.Vector3(0, 0, -1), right: new T.Vector3(1, 0, 0), up: new T.Vector3(0, 1, 0), was: new T.Vector3(), alive: true, heat: 1.3, hull: model.hull, speed: 0}
      f.place = (x, y, z, hdg, speed) => { f.pos.set(x, y, z); f.hdg = hdg; f.speed = speed; f.bank = f.vs = f.pitch = 0; f.ground = false; f.body.was.copy(f.pos); f.fly(0, {hdg, alt: y, speed}) }
      f.fly = (dt, w) => {
        const rate = w.rate || 2.2 * D, turn = clamp(wrap(w.hdg - f.hdg) * .7, -rate, rate)
        const lean = f.ground ? 0 : clamp(Math.atan(f.speed * turn / G), -.56, .56)
        f.bank += clamp(lean - f.bank, -dt * .35, dt * .35)
        f.hdg += (f.ground ? turn : G * Math.tan(f.bank) / Math.max(40, f.speed)) * dt
        f.speed += clamp(w.speed - f.speed, -dt * (w.brake || 1.6), dt * 1.2)
        const climb = f.ground ? 0 : clamp((w.alt - f.pos.y) * (w.gain || .12) + (w.lead || 0), -(w.sink || 9), w.climb || 8)
        f.vs += clamp(climb - f.vs, -dt * 2.5, dt * 2.5)
        f.vel.set(Math.sin(f.hdg) * f.speed, f.vs, -Math.cos(f.hdg) * f.speed)
        f.pos.addScaledVector(f.vel, dt)
        f.pitch += (clamp(Math.atan2(f.vs, Math.max(30, f.speed)) + (f.ground ? 0 : .045), -.2, .25) - f.pitch) * Math.min(1, dt * 2)
        f.quat.setFromEuler(e0.set(f.pitch, -f.hdg, -f.bank, 'YXZ'))
        f.body.speed = f.speed
        f.body.fwd.set(0, 0, -1).applyQuaternion(f.quat)
        f.body.right.set(1, 0, 0).applyQuaternion(f.quat)
        f.body.up.set(0, 1, 0).applyQuaternion(f.quat)
      }
      craft.set(kind, f)
    }
    f.live = true
    f.lit = true
    f.model.gear.visible = false
    f.model.group.visible = true
    f.model.aim(null)
    o.scene.add(f.model.group)
    return f
  }

  function reset() {
    for (const f of craft.values()) { f.live = false; o.scene.remove(f.model.group) }
    for (const b of bombs) o.scene.remove(b.mesh)
    bombs.length = 0
    if (m && m.things) for (const g of m.things) o.scene.remove(g)
    if (m && m.site) {
      const yard = o.yard()
      for (const it of m.site.items) for (const x of [it.mesh, it.dish, it.wreck]) if (x && yard) yard.remove(x)
    }
    tracks.length = 0
    events.length = 0
    m = hud = mark = ccip = null
  }

  function begin(key, c) {
    reset()
    const def = MISSIONS.find(x => x.key === key)
    if (!def || !SCRIPT[key]) return
    t = 0
    m = {key, def, c, stage: 0, tasks: [], failed: '', said: {}, hurt: 0}
    SCRIPT[key].begin(m)
  }

  function airliner(dt, s, d) {
    const f = m.liner, E = m.c.earth, a = E.angle
    if (m.phase === 'cruise') {
      const gx = m.pass[0] - f.pos.x, gz = m.pass[1] - f.pos.z
      if (gx * gx + gz * gz < 2.2e6) m.passed = true
      f.fly(dt, {hdg: m.passed ? f.hdg : Math.atan2(gx, -gz), alt: m.alt, speed: 138})
      if (m.passed && Math.hypot(f.pos.x - E.x, f.pos.z - E.z) > 60000 && m.stage < 2) fail('The track got away')
      return
    }
    if (m.phase === 'follow') {
      const fx = E.x - Math.sin(a) * 14000, fz = E.z + Math.cos(a) * 14000
      if (d < 2600) f.fly(dt, {hdg: Math.atan2(fx - f.pos.x, -(fz - f.pos.z)), alt: E.base + 850, speed: 150, sink: 11})
      else {
        m.stray += dt
        f.fly(dt, {hdg: f.hdg + .5, alt: f.pos.y, speed: 135})
        if (gap('stray', 14)) note('THE AIRLINER HAS LOST SIGHT OF YOU  ·  GET BACK TO IT', 6)
      }
      if (Math.hypot(fx - f.pos.x, fz - f.pos.z) < 1500) {
        m.phase = 'final'
        m.stage = 3
        pass(2)
        say(m.twr, 'Vayu 1, ' + m.c.name + ' Tower. The airliner has the runway lights, it is landing. Break off and hold. You are number two.')
        me('Number two, Vayu 1.')
      }
      return
    }
    const al = E.along(f.pos.x, f.pos.z), ac = E.across(f.pos.x, f.pos.z), floor = o.ground(f.pos.x, f.pos.z) + f.model.clear
    if (m.phase === 'final') {
      const h = f.pos.y - floor
      f.model.gear.visible = true
      f.fly(dt, {hdg: a - clamp(ac / 500, -.6, .6), alt: E.base + f.model.clear + (al < 0 ? -al * .0524 : -4), speed: al > -9000 ? 76 : 118, sink: h < 12 ? 1.3 : 12, rate: 3 * D, gain: .3, lead: al < 0 && h > 12 ? -f.speed * .0524 : 0})
      if (f.pos.y - (o.ground(f.pos.x, f.pos.z) + f.model.clear) <= .2 && al > -400) {
        m.phase = 'roll'
        m.down = al
        f.ground = true
        f.vs = f.bank = 0
        o.puff(f.pos.x, floor - f.model.clear, f.pos.z)
        say(m.twr, 'The airliner is down. Nice work, Vayu 1.')
      }
    } else if (m.phase === 'roll') {
      f.fly(dt, {hdg: a - clamp(ac / 60, -.25, .25), alt: 0, speed: 13, brake: 2.3, rate: 6 * D})
      f.pos.y = floor
      if (f.speed < 15 && al > Math.min(E.length * .62, m.down + 1150)) { m.phase = 'off'; m.side = -(m.c.side || 1) }
    } else if (m.phase === 'off') {
      const out = Math.abs(ac) > 105
      f.fly(dt, {hdg: a + m.side * PI / 2, alt: 0, speed: out ? 0 : 9, brake: 4, rate: 14 * D})
      f.pos.y = floor
      if (out && f.speed < .3) {
        m.phase = 'parked'
        f.lit = false
        say(m.twr, 'Vayu 1, the runway is clear. RWY ' + E.ident + ', cleared to land.')
      }
    } else f.pos.y = floor
  }

  function build() {
    const yard = o.yard(), st = m.site
    if (!yard) return
    if (!geo) geo = shapes()
    const c = Math.cos(st.yaw), sn = Math.sin(st.yaw)
    const add = (kind, lx, lz, r, hp, turn = 0) => {
      const x = st.x + lx * c + lz * sn, z = st.z - lx * sn + lz * c
      const it = {kind, x, z, r, hp, alive: true, burn: 0, mesh: yard.spawn(geo[kind], x, z, st.yaw + turn), dish: null, wreck: null}
      if (kind === 'radar') it.dish = yard.spawn(geo.dish, x, z)
      if (kind === 'gun') it.body = {id: 60 + st.items.length, pos: new T.Vector3(x, 0, z), vel: new T.Vector3(), quat: new T.Quaternion(), cool: rnd(1, 3), burst: 0, next: 0}
      st.items.push(it)
      return it
    }
    add('radar', 0, 0, 7, 120)
    add('tank', -36, -30, 6, 70); add('tank', -22, -30, 6, 70); add('tank', -8, -30, 6, 70)
    add('truck', 28, 16, 4.5, 40, .4); add('truck', 37, 4, 4.5, 40, -.3)
    add('tent', -30, 24, 7, 50)
    add('gun', 125, -70, 4, 60); add('gun', -135, 80, 4, 60)
    st.built = true
    seat()
  }

  function seat() {
    const yard = o.yard(), st = m.site
    if (!yard) return
    for (const it of st.items) {
      const y = yard.high(it.x, it.z)
      it.y = y
      it.mesh.position.y = y
      if (it.dish) it.dish.position.y = y + 11.4
      if (it.wreck) it.wreck.position.y = y
      if (it.body) it.body.pos.y = y + 2.4
    }
  }

  function smash(it, s) {
    const yard = o.yard()
    it.alive = false
    it.mesh.visible = false
    if (it.dish) it.dish.visible = false
    if (yard) { it.wreck = yard.spawn(geo.wreck, it.x, it.z, rnd(0, 6)); it.wreck.scale.setScalar(it.r / 4.5) }
    it.burn = it.kind === 'tank' ? 95 : 45
    v0.set(it.x, it.y + 2, it.z)
    o.fx.blast(v0, zero, it.kind === 'tank' ? 4.4 : 2.6, true)
    o.boom(v0.distanceTo(s.pos), it.kind === 'tank' ? 2.6 : 1.8)
    if (it.kind === 'tank') setTimeout(() => { if (m && m.site && !it.alive) { v1.set(it.x + rnd(-4, 4), it.y + 3, it.z + rnd(-4, 4)); o.fx.blast(v1, zero, 3.2, true) } }, 900)
  }

  function strike(x, z, power, reach, s) {
    const st = m.site
    let any = false
    if (!st.built) return false
    for (const it of st.items) {
      if (!it.alive) continue
      const d = Math.hypot(it.x - x, it.z - z)
      if (d > reach + it.r) continue
      it.hp -= reach > 10 ? power * Math.pow(clamp(1 - (d - it.r * .5) / reach, 0, 1), 1.5) : power
      any = true
      if (it.hp <= 0) smash(it, s)
    }
    return any
  }

  function fall(p, v, out) {
    let x = p.x, y = p.y, z = p.z, vx = v.x, vy = v.y, vz = v.z
    for (let i = 0; i < 420; i++) {
      const k = 1 - .000025 * Math.hypot(vx, vy, vz) * .1
      vx *= k; vz *= k; vy = vy * k - G * .1
      x += vx * .1; y += vy * .1; z += vz * .1
      if (y <= o.ground(x, z)) { out.set(x, o.ground(x, z), z); return true }
    }
    return false
  }

  const slope = (x, z, r) => { const h = o.ground(x, z); let worst = 0; for (const [ax, az] of [[r, 0], [-r, 0], [0, r], [0, -r], [r * .7, r * .7], [-r * .7, -r * .7], [r * .7, -r * .7], [-r * .7, r * .7]]) worst = Math.max(worst, Math.abs(o.ground(x + ax, z + az) - h)); return worst }
  const open = (x, z) => ![[0, 0], [14, 0], [-14, 0], [0, 14], [0, -14]].some(([ax, az]) => o.kind(x + ax, z + az) !== 1 || o.hit(x + ax, o.ground(x + ax, z + az) + 4, z + az))

  const SCRIPT = {
    rescue: {
      begin() {
        const panel = chute(4.3, 0, 16, [0xe2581c, 0xeeeade, 0xe2581c, 0xeeeade], .2), man = figure()
        panel.shape(1)
        panel.dome.scale.y = .1
        panel.lines.visible = false
        man.pose('stand')
        Object.assign(m, {site: null, spot: null, tries: 0, panel, man, set: 0, seatAt: 0, smoke: false, puff: 0, pickAt: 0, miss: 0, board: 0, mx: 0, mz: 0, at: new T.Vector3(), near: 1e9, twr: m.c.name.toUpperCase() + ' TWR'})
        m.things = [panel.rig, man.g]
        for (const g of m.things) { g.visible = false; o.scene.add(g) }
        m.tasks = [{text: 'Find the survivor', state: 0}, {text: 'Pick them up', state: 0}, {text: 'Bring them home', state: 0}]
      },
      pick() {
        const E = m.c.earth
        let best = null
        for (let i = 0; i < 90; i++) {
          const b = Math.random() * PI * 2, far = rnd(6200, 9200), x = E.x + Math.sin(b) * far, z = E.z - Math.cos(b) * far, h = o.ground(x, z)
          if (o.kind(x, z) !== 1 || Math.abs(h - E.base) > 420) continue
          const cost = slope(x, z, 70) + Math.abs(h - E.base) * .04
          if (!best || cost < best.cost) best = {x, z, cost}
        }
        if (!best && ++m.tries > 10) { const b = Math.random() * PI * 2; best = {x: E.x + Math.sin(b) * 7000, z: E.z - Math.cos(b) * 7000} }
        if (best) m.spot = {x: best.x, z: best.z, y: o.ground(best.x, best.z)}
      },
      settle(reach) {
        const sp = m.spot
        let best = null
        for (let dx = -reach; dx <= reach; dx += 25) for (let dz = -reach; dz <= reach; dz += 25) {
          const x = sp.x + dx, z = sp.z + dz
          if (!open(x, z)) continue
          const cost = slope(x, z, 18) * 8 + Math.hypot(dx, dz) * .01
          if (!best || cost < best.cost) best = {x, z, cost}
        }
        if (best) { sp.x = best.x; sp.z = best.z }
        sp.y = o.ground(sp.x, sp.z)
        m.mx = sp.x + 5
        m.mz = sp.z + 3
        for (const g of m.things) g.visible = true
      },
      step(dt, s) {
        m.at.copy(s.pos)
        if (!m.spot && gap('pick', 1)) SCRIPT.rescue.pick()
        if (!m.spot) { hud = {text: 'STAND BY FOR TASKING', sub: ''}; mark = null; return }
        const E = m.c.earth, sp = m.spot, dx = sp.x - s.pos.x, dz = sp.z - s.pos.z, d = Math.hypot(dx, dz), home = Math.hypot(E.x - s.pos.x, E.z - s.pos.z)
        if (m.set < 1 && d < 2600) { m.set = 1; SCRIPT.rescue.settle(200) }
        if (m.set < 2 && d < 900) { m.set = 2; if (!open(sp.x, sp.z)) SCRIPT.rescue.settle(300) }
        if (m.set && m.stage < 3 && t > m.seatAt) {
          m.seatAt = t + (d < 500 ? .5 : 2)
          sp.y = o.ground(sp.x, sp.z)
          m.panel.rig.position.set(sp.x, sp.y + .12, sp.z)
          if (m.stage < 2) m.man.g.position.set(m.mx, o.ground(m.mx, m.mz) + .98, m.mz)
        }
        if (once('go')) {
          say(m.twr, 'Vayu 1, ' + m.c.name + ' Tower. Scramble for rescue. One pilot down, bearing ' + brg(Math.atan2(dx, -dz)) + ', ' + km(d) + '. They are out of the seat and on the radio. Bring them home.', {pitch: 1.08, rate: 1.12})
          me('Vayu 1 is lifting for the pick-up.')
        }
        if (m.stage === 0) {
          if (d < 3600 && once('smoke')) { m.smoke = true; say('SURVIVOR', 'Rescue, this is the survivor. I can hear your rotors. Popping orange smoke now.', {pitch: 1.16, rate: 1.12}) }
          if (m.smoke && d < 1700 && once('tally')) { me('Tally smoke. Vayu 1 is coming in.'); pass(0); m.stage = 1 }
          hud = {text: m.smoke ? 'LOOK FOR ORANGE SMOKE' : 'FLY TO THE SURVIVOR', sub: 'SURVIVOR ' + KM(d) + '  ·  BEARING ' + brg(Math.atan2(dx, -dz))}
        } else if (m.stage === 1) {
          if (d < 350 && once('sight')) say('SURVIVOR', 'I see you. Ground is flat here. Land anywhere close and I will run to you.', {pitch: 1.16, rate: 1.12})
          const still = s.grounded && Math.hypot(s.vel.x, s.vel.z) < 1
          if (still && d < 75) {
            m.stage = 2
            m.miss = d
            m.pickAt = t
            m.board = 0
            say('SURVIVOR', 'Coming to you!', {pitch: 1.2, rate: 1.2})
          } else if (still && gap('far', 9)) note('TOO FAR FROM THE SURVIVOR  ·  ' + Math.round(d) + ' M  ·  LAND CLOSER', 5)
          hud = {text: 'LAND BY THE SMOKE', sub: 'SURVIVOR ' + KM(d) + (s.grounded ? '' : '  ·  HEIGHT ' + Math.round(s.agl) + ' M')}
        } else if (m.stage === 2) {
          if (!s.grounded) {
            m.stage = 1
            note('YOU LEFT WITHOUT THEM  ·  LAND AGAIN', 5)
          } else {
            const tx = s.pos.x + s.right.x * 2.4, tz = s.pos.z + s.right.z * 2.4, rx = tx - m.mx, rz = tz - m.mz, left = Math.hypot(rx, rz)
            if (!m.board) m.board = left
            const go = Math.min(left, 4.6 * dt)
            if (left > .01) { m.mx += rx / left * go; m.mz += rz / left * go }
            m.man.g.position.set(m.mx, o.ground(m.mx, m.mz) + .98, m.mz)
            m.man.g.rotation.y = -Math.atan2(rx, -rz)
            m.man.run(t)
            hud = {text: 'HOLD STILL  ·  SURVIVOR IS RUNNING IN', sub: Math.round(left) + ' M TO GO', prog: 1 - left / Math.max(1, m.board)}
            if (left < 2.2) {
              m.stage = 3
              m.smoke = false
              m.man.g.visible = false
              m.aboard = t
              pass(1)
              me('Survivor is aboard. Vayu 1 is coming home.')
              say(m.twr, 'Vayu 1, Tower. Good work. Medics are waiting on the apron.')
            }
          }
        } else {
          mark = {x: E.x, y: E.base + 40, z: E.z, label: 'BASE  ' + KM(home)}
          hud = {text: 'BRING THEM HOME  ·  LAND AT BASE', sub: 'FIELD ' + KM(home)}
        }
        if (m.stage < 3) {
          mark = {x: sp.x, y: sp.y + 25, z: sp.z, label: 'SURVIVOR  ' + KM(d)}
          if (m.stage < 2 && m.set) { if (d < 600) m.man.wave(t); m.man.g.rotation.y = -Math.atan2(-dx, dz) }
        }
        m.puff -= dt
        if (m.smoke && m.set && m.stage < 2 && d < 7000 && m.puff <= 0) {
          m.puff = d < 160 ? .2 : .12
          o.fx.smoke(sp.x - 6 + rnd(-.3, .3), sp.y + .6, sp.z + 4 + rnd(-.3, .3), rnd(-.5, .5), rnd(2.4, 4.2), rnd(-.5, .5), {r: 1.1, grow: 2.3, life: rnd(11, 16), a: .78, tint: [.98, .44, .1], drag: .55, rise: 1.6})
        }
      },
      home() {
        const E = m.c.earth, al = E.along(m.at.x, m.at.z), ac = E.across(m.at.x, m.at.z)
        return al > -900 && al < E.length + 900 && Math.abs(ac) < 1100
      },
      mid(land) {
        if (!m.spot || SCRIPT.rescue.home()) return null
        const d = Math.hypot(m.spot.x - m.at.x, m.spot.z - m.at.z), sink = land.rows.find(r => /Sink/.test(r[0]))
        if (m.stage < 3 && d > 400) return {title: 'RESCUE', score: null, grade: 'Wrong place', rows: [['Survivor', KM(d) + ' from here', 2]], keep: 5, mid: true}
        if (m.stage >= 3) return {title: 'RESCUE', score: null, grade: 'Not home yet', rows: [['Survivor', 'Aboard', 0], ['Base', KM(Math.hypot(m.c.earth.x - m.at.x, m.c.earth.z - m.at.z)), 1]], keep: 6, mid: true}
        return {title: 'RESCUE  ·  PICK-UP', score: null, grade: d < 75 ? 'Hold still' : 'Too far away', rows: [['Distance to the survivor', Math.round(d) + ' m', d < 40 ? 0 : d < 75 ? 1 : 2], ...(sink ? [sink] : [])], keep: 6, mid: true}
      },
      rows(rows) {
        const got = m.stage >= 3, home = got && SCRIPT.rescue.home()
        rows.push(['Survivor', got ? 'Aboard' : 'Left behind', got ? 0 : 2])
        if (got) {
          rows.push(['Time to the pick-up', clock(m.pickAt), m.pickAt < 240 ? 0 : m.pickAt < 360 ? 1 : 2])
          rows.push(['Landed', Math.round(m.miss) + ' m from the survivor', m.miss < 40 ? 0 : 1])
          rows.push(['Door to door', clock(t), t < 520 ? 0 : 1])
        }
        return {ok: home, points: 100 - clamp((m.pickAt - 200) / 4, 0, 30) - clamp((m.miss - 30) / 2, 0, 20) - clamp((t - 480) / 8, 0, 25)}
      }
    },
    intercept: {
      begin() {
        const E = m.c.earth, b = Math.random() * PI * 2, f = flyer('liner'), far = 46000
        const x = E.x + Math.sin(b) * far, z = E.z - Math.cos(b) * far, px = E.x + Math.cos(b) * 7000, pz = E.z + Math.sin(b) * 7000
        m.alt = Math.max(E.base + 5200, o.ground(x, z) + 1800)
        f.place(x, m.alt, z, Math.atan2(px - x, -(pz - z)), 138)
        f.lit = false
        Object.assign(m, {liner: f, phase: 'cruise', pass: [px, pz], passed: false, idT: 0, near: 1e9, stray: 0, joinAt: 0, idTime: 0, metAt: 0, twr: m.c.name.toUpperCase() + ' TWR'})
        o.fight.adopt({body: f.body, name: 'UNKNOWN'})
        tracks.push({f, label: 'UNKNOWN'})
        m.tasks = [{text: 'Intercept the track', state: 0}, {text: 'Identify it', state: 0}, {text: 'Shepherd it home', state: 0}, {text: 'Land', state: 0}]
      },
      step(dt, s) {
        const f = m.liner, r = v0.copy(f.pos).sub(s.pos), d = r.length(), b = Math.atan2(r.x, -r.z), E = m.c.earth
        m.near = Math.min(m.near, d)
        airliner(dt, s, d)
        if (d < 27 && !s.grounded) { events.push({type: 'wreck', why: 'Mid-air collision'}); return }
        if (d < 30 && s.grounded && f.ground) { events.push({type: 'wreck', why: 'Hit the airliner'}); return }
        if (m.failed) { hud = {text: 'RETURN TO BASE AND LAND', sub: m.failed.toUpperCase()}; return }
        if (m.stage === 0) {
          if (t > 2.5 && once('go')) {
            say('SENTINEL', 'Vayu 1, Sentinel. Scramble. Unknown track bearing ' + brg(b) + ', ' + km(d) + ', heading for the city at five thousand metres. No squawk, not talking to anyone. Get up there and identify.', {pitch: 1.1, rate: 1.14})
            me('Scrambling, Vayu 1.', {rate: 1.15})
          }
          if (t > 24 && !s.grounded && d > 6000 && gap('braa', 24)) say('SENTINEL', 'Track bearing ' + brg(b) + ', ' + km(d) + (r.y > d * .2 ? ', high.' : r.y < -d * .2 ? ', low.' : ', level.'))
          hud = {text: 'INTERCEPT THE TRACK', sub: 'BEARING ' + brg(b) + '  ·  ' + KM(d)}
          if (d < 3000) {
            m.stage = 1
            m.metAt = m.joinAt = t
            pass(0)
            say('SENTINEL', 'Vayu 1, merged plot. Close up and have a look. No closer than fifty metres.')
          }
        } else if (m.stage === 1) {
          const slow = v1.copy(f.vel).sub(s.vel).length() < 45
          if (d < 260 && slow) m.idT += dt
          else m.idT = Math.max(0, m.idT - dt * .5)
          if (d < 60 && gap('close', 4)) note('TOO CLOSE  ·  EASE OUT', 3)
          if (m.idT > 2.5 && once('tally')) me('Tally. One airliner, twin engine, all white. No lights on.')
          hud = {text: d < 260 && !slow ? 'MATCH ITS SPEED' : 'CLOSE TO 250 M AND HOLD', sub: KM(d) + '  ·  ' + Math.round(f.speed * 3.6) + ' KM/H', prog: m.idT > 0 ? m.idT / 8 : null}
          if (m.idT >= 8) {
            m.stage = 2
            m.idTime = t - m.joinAt
            m.phase = 'follow'
            pass(1)
            me('Sentinel, Vayu 1. Civil airliner, no lights, nobody on the radio. The crew is flashing a torch at me. Looks like a total electrical failure.')
            say('SENTINEL', 'Vayu 1, copied. Shepherd it to ' + m.c.name + '. Stay where the crew can see you and lead it down. RWY ' + E.ident + '.')
          }
        } else if (m.stage === 2) {
          hud = {text: d < 2600 ? 'LEAD IT HOME  ·  STAY INSIDE 2.5 KM' : 'GET BACK TO THE AIRLINER', sub: 'AIRLINER ' + KM(d) + '  ·  FIELD ' + KM(Math.hypot(f.pos.x - E.x, f.pos.z - E.z))}
        } else hud = {text: m.phase === 'parked' ? 'RUNWAY IS CLEAR  ·  LAND' : 'HOLD  ·  LAND AFTER THE AIRLINER', sub: m.phase === 'parked' ? '' : 'AIRLINER ' + (f.ground ? 'ON THE RUNWAY' : 'ON FINAL')}
      },
      event(e) {
        if (e.type === 'guest' && e.mine && once('fired')) {
          fail('Fired on a civil aircraft')
          say('SENTINEL', 'Vayu 1, cease fire! Cease fire! That is a civil aircraft!', {panic: true, now: true, pitch: 1.3, rate: 1.25})
        }
      },
      rows(rows) {
        const got = m.stage >= 1, known = m.stage >= 2, home = m.stage >= 3
        rows.push(['Intercept', got ? clock(m.metAt) + ' after the scramble' : 'Never reached it', got ? (m.metAt < 200 ? 0 : 1) : 2])
        rows.push(['Identification', known ? Math.round(m.idTime) + ' s alongside' : 'Not made', known ? (m.idTime < 40 ? 0 : 1) : 2])
        rows.push(['Closest pass', m.near < 1e8 ? Math.round(m.near) + ' m' : 'None', m.near < 50 ? 2 : m.near < 80 ? 1 : 0])
        rows.push(['Airliner', m.phase === 'parked' || m.phase === 'roll' || m.phase === 'off' ? 'Down safe' : home ? 'On final' : 'Still up there', home ? 0 : 2])
        if (known) rows.push(['Lost sight of you', m.stray < 1 ? 'Never' : Math.round(m.stray) + ' s', m.stray < 1 ? 0 : m.stray < 25 ? 1 : 2])
        const points = (got ? 30 - clamp((m.metAt - 150) / 6, 0, 15) : 0) + (known ? 30 - clamp((m.idTime - 20) / 3, 0, 15) : 0) + (home ? 40 - clamp(m.stray / 2, 0, 20) : 0) - (m.near < 50 ? 15 : 0)
        return {ok: home, points}
      }
    },

    strike: {
      begin() {
        const E = m.c.earth, b = Math.random() * PI * 2, far = 36000
        m.site = {x: E.x + Math.sin(b) * far, z: E.z - Math.cos(b) * far, yaw: Math.random() * PI, built: false, items: [], seatAt: 0}
        m.ip = {x: E.x + Math.sin(b) * (far - 11000), z: E.z - Math.cos(b) * (far - 11000)}
        Object.assign(m, {bearing: b, far, exposed: 0, alert: false, dropped: 0, good: 0, spent: false})
        o.fight.arm(true)
        o.fight.load(4)
        o.fight.watch(true)
        m.tasks = [{text: 'Run in low', state: 0}, {text: 'Destroy the radar', state: 0}, {text: 'Land', state: 0}]
      },
      step(dt, s) {
        const st = m.site, E = m.c.earth, dx = st.x - s.pos.x, dz = st.z - s.pos.z, d = Math.hypot(dx, dz)
        if (!st.built && d < 14000) build()
        if (st.built && d > 2500 && t > st.seatAt) { st.seatAt = t + 2; seat() }
        const radar = st.items.find(i => i.kind === 'radar'), tanks = st.items.filter(i => i.kind === 'tank'), deadTanks = tanks.filter(i => !i.alive).length
        if (st.built) for (const it of st.items) {
          if (it.kind !== 'gun' || !it.alive) continue
          const g = it.body, range = v0.copy(s.pos).sub(g.pos).length()
          if (range > (m.alert ? 4200 : 3500) || s.agl < 20) { g.burst = 0; continue }
          g.cool -= dt
          if (g.cool <= 0 && g.burst <= 0) { g.burst = 8 + (Math.random() * 7 | 0); g.cool = rnd(3, 5.5); g.next = 0; o.gunfire(range); if (once('aaa')) { me('Triple-A, triple-A. Vayu 1 is defending.', {pitch: 1.12, rate: 1.18}); note('GROUND FIRE  ·  KEEP MOVING', 5) } }
          if (g.burst > 0) {
            g.next -= dt
            while (g.next <= 0 && g.burst > 0) {
              const tt = range / 860
              v1.copy(s.pos).addScaledVector(s.vel, tt * (1 + (Math.random() - .5) * (m.alert ? .3 : .46)))
              v1.y += 4.9 * tt * tt
              v1.sub(g.pos).normalize()
              if (v1.y > .03) { g.quat.setFromUnitVectors(FWD, v1); o.fight.fire(g, AAA, m.alert ? .008 : .013) }
              g.burst--
              g.next += 1 / AAA.rate
            }
          }
        }
        ccip = o.fight.weapon === 'BOMB' && !s.grounded && fall(v0.copy(s.pos).addScaledVector(s.up, -1.3), v1.copy(s.vel).addScaledVector(s.up, -2.5), v2) ? v2 : null
        if (m.failed) { hud = {text: 'RETURN TO BASE AND LAND', sub: m.failed.toUpperCase()}; mark = null; return }
        if (t > 2.5 && once('go')) {
          say('SENTINEL', 'Vayu 1, Sentinel. Your target is a radar site, bearing ' + brg(m.bearing) + ', ' + km(m.far) + '. Run in below three hundred metres or they will see you coming. Four bombs and the gun. Cleared hot.', {rate: 1.1})
          me('Cleared hot, Vayu 1.')
        }
        if (m.stage < 2 && d < 30000 && s.agl > 300 && !m.alert) {
          m.exposed += dt
          if (m.exposed > 15) { m.alert = true; say('SENTINEL', 'Vayu 1, they have you on their radar. Expect ground fire.') }
        }
        if (m.stage === 0) {
          const ix = m.ip.x - s.pos.x, iz = m.ip.z - s.pos.z, di = Math.hypot(ix, iz)
          mark = {x: m.ip.x, y: o.ground(m.ip.x, m.ip.z) + 150, z: m.ip.z, label: 'IP  ' + KM(di)}
          hud = {text: m.alert ? 'INGRESS  ·  THEY HAVE SEEN YOU' : 'INGRESS  ·  STAY BELOW 300 M', sub: s.grounded ? 'TARGET BEARING ' + brg(m.bearing) : m.exposed > .5 && !m.alert ? 'ON THEIR RADAR  ' + Math.round(m.exposed) + ' / 15 S' : (s.tap ? 'TAP THE WEAPON BUTTON FOR BOMBS' : 'TAB SELECTS BOMBS')}
          if (di < 2000 || d < 9500) {
            m.stage = 1
            m.tasks[0].state = m.alert ? 2 : 1
            me('Vayu 1, IP inbound.')
            say('SENTINEL', 'Copied. The radar is the big dish. Kill that first.')
          }
        } else if (m.stage === 1) {
          mark = radar ? {x: radar.x, y: radar.y + 8, z: radar.z, label: 'RADAR  ' + KM(d)} : {x: st.x, y: o.ground(st.x, st.z) + 8, z: st.z, label: 'TARGET  ' + KM(d)}
          hud = {text: 'DESTROY THE RADAR', sub: (o.fight.weapon === 'BOMB' ? 'BOMBS ' + o.fight.bombs : o.fight.bombs ? (s.tap ? 'TAP THE WEAPON BUTTON FOR BOMBS' : 'TAB SELECTS BOMBS') : 'GUN ONLY') + '  ·  FUEL TANKS ' + deadTanks + ' / ' + tanks.length}
          if (radar && !radar.alive) {
            m.stage = 2
            pass(1)
            say('SENTINEL', 'Vayu 1, the radar is off the air. Good bombs. Come home.')
            me('Target destroyed. Vayu 1 is off, coming home.')
          } else if (!o.fight.bombs && !bombs.length && o.fight.rounds < 1 && !o.unlimited()) {
            fail('Out of weapons, radar still standing')
            m.stage = 2
            me('Vayu 1 is winchester. Target is still up.')
          }
        } else { mark = null; hud = {text: 'RETURN TO BASE AND LAND', sub: 'FIELD ' + KM(Math.hypot(E.x - s.pos.x, E.z - s.pos.z))} }
      },
      event(e, s) {
        if (e.type === 'pickle') {
          const mesh = new T.Mesh(bombGeo, bombMat)
          o.scene.add(mesh)
          bombs.push({pos: s.pos.clone().addScaledVector(s.up, -1.3), vel: s.vel.clone().addScaledVector(s.up, -2.5), mesh})
          m.dropped++
        } else if (e.type === 'dust') strike(e.x, e.z, 14, 2.5, s)
        else if (e.type === 'boom') { if (strike(e.x, e.z, 300, 52, s)) m.good++ }
      },
      rows(rows) {
        const st = m.site, radar = st.items.find(i => i.kind === 'radar'), down = k => st.items.filter(i => i.kind === k && !i.alive).length, dead = !!radar && !radar.alive
        rows.push(['Radar', dead ? 'Destroyed' : 'Still standing', dead ? 0 : 2])
        rows.push(['Fuel tanks', down('tank') + ' of 3', down('tank') ? 0 : 1])
        rows.push(['Guns and vehicles', (down('gun') + down('truck') + down('tent')) + ' of 5', 0])
        rows.push(['Bombs', m.dropped ? m.dropped + ' dropped  ·  ' + m.good + ' on target' : 'None dropped', m.dropped && !m.good ? 1 : 0])
        rows.push(['Seen on the way in', m.alert ? 'Yes' : m.exposed < 1 ? 'Never' : Math.round(m.exposed) + ' s on their radar', m.alert ? 1 : 0])
        rows.push(['Damage taken', m.hurt < 1 ? 'None' : Math.round(m.hurt) + '%', m.hurt > 50 ? 2 : m.hurt > 1 ? 1 : 0])
        return {ok: dead, points: (dead ? 55 : 0) + down('tank') * 7 + (down('gun') + down('truck') + down('tent')) * 3 + (m.alert ? 0 : 9) - clamp(m.hurt / 5, 0, 12)}
      }
    },

    tanker: {
      begin() {
        const f = flyer('tanker'), p = m.c.sim.pos, h = m.c.hdg
        f.place(p.x + Math.sin(h) * 5200, p.y + 120, p.z - Math.cos(h) * 5200, h, 150)
        m.want = Math.round(Math.min(2400, m.c.capacity - m.c.sim.fuel) / 100) * 100
        Object.assign(m, {liner: f, th: h, ta: p.y + 120, conn: false, taken: 0, plugs: 0, drops: 0, plugAt: 0, was: 1e9, rate: 0, drogue: new T.Vector3(), probe: new T.Vector3()})
        o.fight.adopt({body: f.body, name: 'TANKER'})
        tracks.push({f, label: 'TANKER'})
        m.tasks = [{text: 'Join the tanker', state: 0}, {text: 'Plug in', state: 0}, {text: 'Take the fuel', state: 0}, {text: 'Land', state: 0}]
      },
      step(dt, s) {
        const f = m.liner, E = m.c.earth, body = v0.copy(s.pos).sub(f.pos), range = body.length(), behind = body.dot(f.body.fwd) < 0
        const busy = range < 900 && m.stage < 3
        if (!busy && Math.hypot(f.pos.x - E.x, f.pos.z - E.z) > 65000 && Math.abs(wrap(Math.atan2(E.x - f.pos.x, -(E.z - f.pos.z)) - m.th)) > PI / 2) m.th += PI
        f.fly(dt, {hdg: m.th, alt: m.ta, speed: 150, rate: 1.5 * D})
        m.drogue.copy(f.model.drogue).applyQuaternion(f.quat).add(f.pos)
        m.probe.copy(s.pos).addScaledVector(s.fwd, m.c.spec.length * .47).addScaledVector(s.right, .9).addScaledVector(s.up, .5)
        const d = m.probe.distanceTo(m.drogue)
        m.rate += (clamp((m.was - d) / Math.max(dt, .001), -60, 60) - m.rate) * Math.min(1, dt * 4)
        m.was = d
        q0.copy(f.quat).invert()
        const lx = Math.abs(v1.copy(body).applyQuaternion(q0).x), hull = f.model
        if (Math.abs(v1.z) < hull.length * .5 + 6 && Math.abs(v1.y) < hull.radius + 2.5 && lx < hull.radius + 3 || Math.abs(v1.z + 1) < 8 && Math.abs(v1.y - 1.5) < 3 && lx < hull.span * .5) { events.push({type: 'wreck', why: 'Hit the tanker'}); return }
        if (m.conn) {
          f.model.aim(v1.copy(m.probe).sub(f.pos).applyQuaternion(q0))
          if (d > 7.5) {
            m.conn = false
            m.drops++
            m.stage = 1
            say('TANKER', 'Disconnect. Come back in when you are ready.')
            note('FELL OFF THE HOSE', 4)
          }
        } else f.model.aim(v1.copy(f.model.drogue).add(v2.set(Math.sin(t * .9) * .35, Math.sin(t * 1.3) * .25, 0)))
        if (t > 2.5 && once('go')) {
          say('TANKER', 'Vayu 1, Tanker. Heading ' + brg(m.th) + ', five thousand metres, five forty kilometres an hour. The hose is out. Cleared astern.')
          me('Vayu 1, visual, joining.')
        }
        if (m.stage === 0) {
          hud = {text: 'JOIN ASTERN THE TANKER', sub: KM(range) + '  ·  TANKER ' + Math.round(f.speed * 3.6) + ' KM/H'}
          if (range < 420 && behind) { m.stage = 1; pass(0); say('TANKER', 'Vayu 1, I have you astern. Cleared contact. Nice and slow.') }
        } else if (m.stage === 1) {
          hud = {text: d < 60 ? 'PLUG IN  ·  WALKING PACE' : 'CLOSE ON THE BASKET', sub: (d < 100 ? d.toFixed(1) + ' M' : KM(d)) + '  ·  CLOSING ' + (m.rate >= 0 ? '+' : '−') + Math.abs(m.rate).toFixed(1) + ' M/S'}
          if (d < 3.4) {
            if (m.rate < 8) {
              m.conn = true
              m.plugs++
              m.stage = 2
              if (!m.plugAt) m.plugAt = t
              pass(1)
              say('TANKER', 'Contact. Fuel is flowing.')
            } else if (gap('fast', 5)) note('TOO FAST  ·  BACK OUT AND TRY AGAIN', 4)
          }
        } else if (m.stage === 2) {
          const add = 62 * dt
          m.taken += add
          events.push({type: 'fuel', add})
          hud = {text: 'HOLD IT THERE  ·  TAKING FUEL', sub: Math.round(m.taken) + ' / ' + m.want + ' KG', prog: m.taken / m.want}
          if (m.taken >= m.want) {
            m.conn = false
            m.stage = 3
            pass(2)
            say('TANKER', 'Vayu 1, you are full. Disconnect and clear to the right. Safe flight home.')
            me('Thanks for the gas. Vayu 1 is off.')
          }
        } else hud = {text: 'RETURN TO BASE AND LAND', sub: 'FIELD ' + KM(Math.hypot(E.x - s.pos.x, E.z - s.pos.z))}
      },
      rows(rows) {
        const full = m.stage >= 3
        rows.push(['First contact', m.plugAt ? clock(m.plugAt) : 'Never', m.plugAt ? (m.plugAt < 150 ? 0 : 1) : 2])
        rows.push(['Fuel taken', Math.round(m.taken) + ' of ' + m.want + ' kg', full ? 0 : m.taken > 0 ? 1 : 2])
        rows.push(['Fell off the hose', m.drops ? m.drops + (m.drops > 1 ? ' times' : ' time') : 'Never', m.drops > 2 ? 2 : m.drops ? 1 : 0])
        return {ok: full, points: (m.plugAt ? 40 - clamp((m.plugAt - 90) / 6, 0, 20) : 0) + (full ? 60 - Math.min(30, m.drops * 10) : 30 * m.taken / m.want)}
      }
    },

    recovery: {
      begin() {
        m.fuel0 = m.c.sim.fuel
        m.tasks = [{text: 'Find the field', state: 0}, {text: 'Land', state: 0}]
      },
      step(dt, s) {
        const E = m.c.earth, a = E.angle, fx = E.x - Math.sin(a) * 11000, fz = E.z + Math.cos(a) * 11000, df = Math.hypot(fx - s.pos.x, fz - s.pos.z), d = Math.hypot(E.x - s.pos.x, E.z - s.pos.z)
        const al = E.along(s.pos.x, s.pos.z), ac = E.across(s.pos.x, s.pos.z)
        if (t > 2 && once('go')) {
          say(m.c.name.toUpperCase() + ' APPROACH', 'Vayu 1, ' + m.c.name + ' Approach. Radar contact, ' + km(d) + ' out. Cloud is broken, base five hundred metres. Vectors for a talkdown, RWY ' + E.ident + '. Steer ' + brg(Math.atan2(fx - s.pos.x, -(fz - s.pos.z))) + ', descend to ' + Math.round((E.base + 620) / 50) * 50 + ' metres.')
          me('Steering for the talkdown, Vayu 1. Fuel is tight.')
        }
        if (m.stage === 0 && (df < 2200 || al > -12500 && al < 0 && Math.abs(ac) < 1400)) { m.stage = 1; pass(0) }
        mark = m.stage === 0 ? {x: fx, y: E.base + 620, z: fz, label: 'FINAL  ' + KM(df)} : null
        if (s.fuel < 220 && !s.grounded && gap('low', 40)) note('FUEL LOW  ·  ' + Math.round(s.fuel) + ' KG', 5)
        hud = {text: m.stage === 0 ? 'STEER FOR FINAL' : 'ON FINAL  ·  LAND', sub: 'FUEL ' + Math.round(s.fuel) + ' KG  ·  FIELD ' + KM(d)}
        m.left = s.fuel
      },
      rows(rows) {
        rows.push(['Fuel at shutdown', Math.round(m.left || 0) + ' kg', m.left < 60 ? 2 : m.left < 180 ? 1 : 0])
        rows.push(['Fuel used', Math.round(m.fuel0 - (m.left || 0)) + ' kg', 0])
        return {ok: true, points: 55 + clamp((m.left || 0) / 6, 0, 45)}
      }
    }
  }

  function step(dt, s) {
    events.length = 0
    if (!m) return events
    t += dt
    hud = null
    ccip = null
    SCRIPT[m.key].step(dt, s)
    for (let i = bombs.length - 1; i >= 0; i--) {
      const b = bombs[i], k = 1 - .000025 * b.vel.length() * dt
      b.vel.multiplyScalar(k)
      b.vel.y -= G * dt
      b.pos.addScaledVector(b.vel, dt)
      const g = o.ground(b.pos.x, b.pos.z)
      if (b.pos.y <= g) {
        b.pos.y = g
        o.scene.remove(b.mesh)
        bombs.splice(i, 1)
        o.fx.blast(b.pos, zero, 3.6, true)
        o.boom(b.pos.distanceTo(s.pos), 2.4)
        if (SCRIPT[m.key].event) SCRIPT[m.key].event({type: 'boom', x: b.pos.x, z: b.pos.z}, s)
      }
    }
    return events
  }

  function frame(dt, dim) {
    if (!m) return
    for (const f of craft.values()) {
      if (!f.live) continue
      f.model.group.position.copy(f.pos)
      f.model.group.quaternion.copy(f.quat)
      f.model.lights(t, f.lit)
    }
    for (const b of bombs) { b.mesh.position.copy(b.pos); b.mesh.quaternion.setFromUnitVectors(UP, v0.copy(b.vel).normalize()) }
    if (m.site && m.site.built) {
      puff += dt
      const go = puff > .08
      if (go) puff = 0
      for (const it of m.site.items) {
        if (it.dish && it.alive) it.dish.rotation.y += dt * 1.5
        if (it.burn > 0 && go) {
          it.burn -= .08
          o.fx.smoke(it.x + rnd(-2, 2), it.y + 2, it.z + rnd(-2, 2), rnd(-1, 1), rnd(5, 9), rnd(-1, 1), {r: 4, grow: 6, life: rnd(6, 10), a: .5, shade: rnd(.07, .16), drag: .25, rise: .8})
          if (it.burn > 12) o.fx.fire(it.x + rnd(-2, 2), it.y + 1.5, it.z + rnd(-2, 2), rnd(-1, 1), rnd(3, 6), rnd(-1, 1), {r: 2.6, grow: 3.4, life: rnd(.3, .6), drag: 2})
        }
      }
    }
  }

  function idle(dt, s) {
    if (!m) return
    t += dt
    if (m.key === 'intercept') airliner(dt, s, 1e9)
    else if (m.key === 'tanker') m.liner.fly(dt, {hdg: m.th, alt: m.ta, speed: 150})
    events.length = 0
    hud = mark = ccip = null
  }

  function report(land) {
    if (!m) return land
    const part = SCRIPT[m.key].mid && SCRIPT[m.key].mid(land)
    if (part) return part
    const rows = [], res = SCRIPT[m.key].rows(rows), ok = res.ok && !m.failed
    if (ok) pass(m.tasks.length - 1)
    const keep = land.rows.filter(r => /Sink|Centreline|Touchdown point/.test(r[0])).slice(0, 8 - rows.length)
    const score = ok ? Math.round(clamp(res.points, 0, 100) * .7 + (land.score == null ? 50 : land.score) * .3) : null
    const grade = m.failed ? 'Mission failed' : !ok ? 'Task not finished' : land.belly || land.bent ? 'Done, but the aircraft is bent' : score >= 85 ? 'Outstanding' : score >= 68 ? 'Good sortie' : 'Job done'
    return {title: 'MISSION  ·  ' + m.def.name.toUpperCase(), score, grade, rows: [...rows, ...keep], keep: 60, done: true, belly: land.belly, stayed: land.stayed}
  }

  return {
    begin, reset, step, frame, idle, report, events,
    event(e, s) { if (m && SCRIPT[m.key].event) SCRIPT[m.key].event(e, s) },
    hurt(dmg) { if (m) m.hurt += dmg },
    get live() { return !!m }, get hud() { return m ? hud : null }, get mark() { return m ? mark : null }, get ccip() { return m ? ccip : null }, get tracks() { return tracks }, get state() { return m }, get tasks() { return m ? m.tasks : [] }
  }
}
