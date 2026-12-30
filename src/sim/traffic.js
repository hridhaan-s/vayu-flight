import * as T from 'three'
import {liner} from '../missions/craft.js'

const G = 9.80665, PI = Math.PI, D = PI / 180
const clamp = T.MathUtils.clamp
const wrap = a => { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a }
const LINES = ['Skyline', 'Monsoon', 'Kestrel', 'Coral', 'Saffron'], WINGS = ['Baaz', 'Toofan', 'Bijli', 'Cheetah', 'Sher']
const WORD = {liner: 'an airliner', cargo: 'a transport', tanker: 'the tanker', pair: 'a pair of fighters'}
const LABEL = {liner: 'AIRLINER', cargo: 'TRANSPORT', tanker: 'TANKER', pair: 'FIGHTERS'}

export function traffic(o) {
  const live = [], spare = {liner: [], tanker: [], jet: []}, events = []
  const e0 = new T.Euler(), v0 = new T.Vector3(), v1 = new T.Vector3(), v2 = new T.Vector3(), q0 = new T.Quaternion()
  const ph = new T.Vector3(), pr = new T.Vector3(), goal = new T.Vector3(), yUp = new T.Vector3(0, 1, 0)
  const probe = new T.Group()
  {
    const tube = new T.Mesh(new T.CylinderGeometry(.045, .06, 1, 8), new T.MeshStandardMaterial({color: 0x4a5057, metalness: .7, roughness: .4})), tip = new T.Mesh(new T.CylinderGeometry(.075, .05, .16, 8), new T.MeshStandardMaterial({color: 0xb9bfc4, metalness: .8, roughness: .3}))
    tip.position.y = .46
    probe.add(tube, tip)
    probe.visible = false
  }
  let home = null, t = 0, on = false, spawnAt = 0, calledAt = -99, job = null, hud = null, jets = true, types = 4

  const trailGeo = new T.BufferGeometry()
  {
    const pos = [], col = [], idx = []
    for (const [ax, ay, wide] of [[1, 0, 1], [0, 1, .55]]) {
      const n = pos.length / 3, rows = [[70, 0, 3], [240, .62, 7], [900, .7, 13], [3200, .5, 26], [8000, .26, 46], [15000, 0, 76]]
      for (const [z, a, w] of rows) for (const s of [-1, 0, 1]) { pos.push(ax * s * w * wide, ay * s * w * wide, z); col.push(1, 1, 1, s ? 0 : a) }
      for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < 2; j++) { const k = n + i * 3 + j; idx.push(k, k + 1, k + 3, k + 1, k + 4, k + 3) }
    }
    trailGeo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    trailGeo.setAttribute('color', new T.Float32BufferAttribute(col, 4))
    trailGeo.setIndex(idx)
  }
  const trailMat = new T.MeshBasicMaterial({color: 0xffffff, vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide, fog: false})

  const MAX = 30, lampPos = new Float32Array(MAX * 3), lampCol = new Float32Array(MAX * 3), lampGeo = new T.BufferGeometry()
  lampGeo.setAttribute('position', new T.BufferAttribute(lampPos, 3))
  lampGeo.setAttribute('color', new T.BufferAttribute(lampCol, 3))
  const lamps = new T.Points(lampGeo, new T.PointsMaterial({size: 3.4, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false}))
  lamps.frustumCulled = false
  lamps.renderOrder = -3

  const note = (text, secs = 5) => events.push({type: 'note', text, secs})

  function make(kind, type = 0) {
    let c = spare[kind].find(x => x.type === type)
    if (c) spare[kind].splice(spare[kind].indexOf(c), 1)
    else if (kind === 'jet') { const m = o.jet(type); c = {kind, type, group: m.jet, model: null} }
    else { const m = liner(kind === 'tanker' ? 'tanker' : 'airliner'); c = {kind, type, group: m.group, model: m, trail: null}; if (kind === 'liner') { c.trail = new T.Mesh(trailGeo, trailMat.clone()); c.trail.renderOrder = -3; c.trail.frustumCulled = false; m.group.add(c.trail) } }
    if (!c.pos) Object.assign(c, {pos: new T.Vector3(), vel: new T.Vector3(), quat: new T.Quaternion(), fwd: new T.Vector3()})
    Object.assign(c, {hdg: 0, bank: 0, speed: 0, vs: 0, pitch: 0, called: false, mark: 0, met: false, lead: null, plan: null, role: '', call: '', range: 1e9})
    if (c.model) { c.model.gear.visible = false; c.model.aim(null); if (c.model.hose) c.model.hose.visible = kind === 'tanker' }
    if (c.trail) c.trail.visible = false
    c.group.visible = true
    o.scene.add(c.group)
    live.push(c)
    return c
  }

  function drop(c) {
    const i = live.indexOf(c)
    if (i >= 0) live.splice(i, 1)
    o.scene.remove(c.group)
    spare[c.kind].push(c)
  }

  function fly(c, dt, w) {
    const rate = w.rate || 2.2 * D, lim = w.bank || .56, snap = w.snap || .35, turn = clamp(wrap(w.hdg - c.hdg) * .7, -rate, rate)
    const lean = clamp(Math.atan(c.speed * turn / G), -lim, lim)
    c.bank += clamp(lean - c.bank, -dt * snap, dt * snap)
    c.hdg += G * Math.tan(c.bank) / Math.max(40, c.speed) * dt
    c.speed += clamp(w.speed - c.speed, -dt * 1.6, dt * 1.4)
    const floor = Math.max(o.ground(c.pos.x, c.pos.z), o.ground(c.pos.x + c.vel.x * 7, c.pos.z + c.vel.z * 7), o.ground(c.pos.x + c.vel.x * 15, c.pos.z + c.vel.z * 15)) + (w.clear || 260)
    const climb = clamp((Math.max(w.alt, floor) - c.pos.y) * .12, -(w.sink || 9), w.climb || 8)
    c.vs += clamp(climb - c.vs, -dt * 3, dt * 3)
    c.vel.set(Math.sin(c.hdg) * c.speed, c.vs, -Math.cos(c.hdg) * c.speed)
    c.pos.addScaledVector(c.vel, dt)
    c.pitch += (clamp(Math.atan2(c.vs, Math.max(30, c.speed)) + .04, -.25, .32) - c.pitch) * Math.min(1, dt * 2)
    c.quat.setFromEuler(e0.set(c.pitch, -c.hdg, -c.bank, 'YXZ'))
  }

  function place(c, x, y, z, hdg, speed) {
    c.pos.set(x, y, z)
    c.hdg = hdg
    c.speed = speed
    c.bank = c.vs = c.pitch = 0
    c.vel.set(Math.sin(hdg) * speed, 0, -Math.cos(hdg) * speed)
    c.quat.setFromEuler(e0.set(0, -hdg, 0, 'YXZ'))
  }

  function line(role, s, near) {
    const c = make(role === 'cargo' ? 'tanker' : 'liner')
    if (role === 'cargo' && c.model.hose) c.model.hose.visible = false
    c.role = role
    const a = s.hdg + (Math.random() - .5) * 2.4, r = 6000 + Math.random() * 15000, px = s.pos.x + Math.sin(a) * r, pz = s.pos.z - Math.cos(a) * r
    const h = Math.random() * 2 * PI, back = near ? 9000 + Math.random() * 12000 : 44000
    const alt = role === 'cargo' ? Math.max(home.base + 2400, 3800) + Math.random() * 2200 : 9200 + Math.random() * 2400, speed = role === 'cargo' ? 150 : 232
    place(c, px - Math.sin(h) * back, alt, pz + Math.cos(h) * back, h, speed)
    c.plan = {kind: 'line', hdg: h, alt, speed}
    c.call = role === 'cargo' ? 'Megh ' + (20 + (Math.random() * 9 | 0)) : LINES[Math.random() * LINES.length | 0] + ' ' + (100 + (Math.random() * 800 | 0))
    if (c.trail) c.trail.visible = true
    return c
  }

  function circuit() {
    const f = home, sn = Math.sin(f.angle), cs = Math.cos(f.angle), a = Math.random() * 2 * PI, far = 22000 + Math.random() * 9000
    const at = (al, ac, up, v, r = 900) => ({x: f.x + sn * al + cs * ac, z: f.z - cs * al + sn * ac, y: f.base + up, v, r})
    return [at(-9500, 0, 480, 185), at(f.length * .5, 0, 440, 185, 450), at(f.length * .5 + 1800, -3300, 520, 165, 700), at(-2500, -3300, 520, 155), at(-12000, -9000, 2200, 225, 1500), {x: f.x + Math.sin(a) * far, z: f.z - Math.cos(a) * far, y: f.base + 3200, v: 240, r: 2200}, at(-21000, 1500, 1500, 230, 1500)]
  }

  function pair() {
    const type = Math.random() * types | 0, lead = make('jet', type), wing = make('jet', type), pts = circuit(), from = pts[6], to = pts[0]
    lead.role = 'pair'
    lead.call = WINGS[Math.random() * WINGS.length | 0]
    wing.role = 'wing'
    wing.lead = lead
    place(lead, from.x, from.y, from.z, Math.atan2(to.x - from.x, -(to.z - from.z)), 225)
    lead.plan = {kind: 'route', pts, i: 0}
  }

  function chase(c, dt, to, gvel, vmax, amax) {
    const off = v1.copy(to).sub(c.pos), d = off.length(), closing = Math.min(vmax, Math.sqrt(1.6 * amax * d), d * .5)
    const dv = off.multiplyScalar(d > .01 ? closing / d : 0).add(gvel).sub(c.vel), a = dv.length() * 1.6
    dv.multiplyScalar(a > amax ? amax * 1.6 / a : 1.6)
    c.vel.addScaledVector(dv, dt)
    c.pos.addScaledVector(c.vel, dt)
    pose(c, dt, dv)
    return d
  }

  function pose(c, dt, acc) {
    const sp = Math.hypot(c.vel.x, c.vel.z) || 1, lat = acc ? (acc.z * c.vel.x - acc.x * c.vel.z) / sp : 0
    c.hdg = Math.atan2(c.vel.x, -c.vel.z)
    c.speed = sp
    c.vs = c.vel.y
    c.bank += (clamp(Math.atan(lat / G) * 1.6, -.42, .42) - c.bank) * Math.min(1, dt * 1.2)
    c.pitch += (clamp(Math.atan2(c.vs, Math.max(30, sp)) + .04, -.25, .32) - c.pitch) * Math.min(1, dt * 2)
    c.quat.setFromEuler(e0.set(c.pitch, -c.hdg, -c.bank, 'YXZ'))
  }

  function leave(c) {
    c.model.aim(null)
    c.mark = 0
    c.hdg = Math.atan2(c.vel.x, -c.vel.z)
    c.speed = Math.hypot(c.vel.x, c.vel.z)
    c.vs = c.vel.y
    c.plan = {kind: 'line', hdg: c.hdg + 32 * D, alt: c.pos.y + 700, speed: 200}
  }

  function begin(c) {
    reset()
    home = c.field
    jets = !!c.jets
    types = c.types || 4
    on = true
    t = 0
    spawnAt = 4
    calledAt = 8
    o.scene.add(lamps)
    o.scene.add(probe)
    line('liner', c, true)
    if (home.length > 1500 && jets) pair()
  }

  function reset() {
    for (const c of [...live]) drop(c)
    o.scene.remove(lamps)
    o.scene.remove(probe)
    probe.visible = false
    on = false
    job = null
    hud = null
    events.length = 0
  }

  function clockOf(c, s) {
    const h = Math.round(wrap(Math.atan2(c.pos.x - s.pos.x, -(c.pos.z - s.pos.z)) - s.hdg) / (30 * D))
    return ((h % 12) + 12) % 12 || 12
  }

  function level(c, s) {
    const dy = c.pos.y - s.pos.y
    if (Math.abs(dy) < 200) return 'same level'
    return o.feet() ? Math.round(Math.abs(dy) * 3.28084 / 500) * 500 + ' ft ' + (dy > 0 ? 'above' : 'below') : Math.round(Math.abs(dy) / 100) * 100 + ' m ' + (dy > 0 ? 'above' : 'below')
  }

  const where = (c, s) => clockOf(c, s) + " o'clock, " + Math.max(1, Math.round(Math.hypot(c.pos.x - s.pos.x, c.pos.z - s.pos.z) / 1000)) + ' km'

  function info(s) {
    const near = live.filter(c => c.role !== 'wing').sort((a, b) => a.range - b.range).slice(0, 2)
    if (!near.length) return 'no traffic to affect.'
    for (const c of near) { c.mark = t + 22; c.called = true }
    calledAt = t
    return 'nearest traffic is ' + WORD[near[0].role] + ', ' + where(near[0], s) + ', ' + level(near[0], s) + (near[1] ? '. Then ' + WORD[near[1].role] + ', ' + where(near[1], s) + ', ' + level(near[1], s) : '') + '.'
  }

  const pace = (s, tas) => o.feet() ? Math.round(tas * s.k * 1.94384 / 5) * 5 + ' kt' : Math.round(tas * s.k * 3.6 / 10) * 10 + ' km/h'
  const height = y => o.feet() ? Math.round(y * 3.28084 / 500) * 500 + ' ft' : Math.round(y / 100) * 100 + ' m'

  function request(s) {
    if (!on || !jets || job || s.grounded) return null
    const want = Math.round((s.capacity - s.fuel) / 100) * 100
    if (want < 300) return 'negative, the tanker says your tanks are full.'
    const old = live.find(x => x.role === 'tanker')
    if (old) drop(old)
    const c = make('tanker'), sp = Math.hypot(s.vel.x, s.vel.z) || 1
    c.role = 'tanker'
    c.call = 'Amrit 1'
    ph.set(s.vel.x / sp, 0, s.vel.z / sp)
    pr.set(-ph.z, 0, ph.x)
    c.pos.copy(s.pos).addScaledVector(ph, -2500).addScaledVector(pr, -220)
    c.pos.y = Math.max(s.pos.y + 240, o.ground(c.pos.x, c.pos.z) + 450)
    c.vel.copy(ph).multiplyScalar(Math.min(235, sp + 70))
    c.bank = c.pitch = 0
    pose(c, 0, null)
    c.plan = {kind: 'meet'}
    c.mark = t + 1e6
    c.range = c.pos.distanceTo(s.pos)
    job = {c, phase: 'join', conn: false, taken: 0, want, gap: 24, calm: 0, rough: 0, t0: t, said: {}, drogue: new T.Vector3(), probe: new T.Vector3()}
    const floor = o.ground(s.pos.x, s.pos.z) + 1500
    return 'tanker ' + c.call + ' is on the way, with you in one minute. Fly level' + (s.pos.y < floor - 550 ? ', climb to ' + height(floor) : '') + ', speed ' + pace(s, 160) + '.'
  }

  function cancel() {
    if (!job) return
    leave(job.c)
    job = null
    hud = null
    probe.visible = false
  }

  function tend(c, dt, s) {
    const j = job, who = c.call.toUpperCase(), sp = Math.hypot(s.vel.x, s.vel.z) || 1, tas = s.vel.length()
    const tell = (key, secs, text) => { if (j.said[key] != null && t - j.said[key] < secs) return; j.said[key] = t; o.say(who, text, 'pilot', {pitch: .86}) }
    ph.set(s.vel.x / sp, 0, s.vel.z / sp)
    pr.set(-ph.z, 0, ph.x)
    const floor = o.ground(s.pos.x, s.pos.z) + 1500
    const low = s.pos.y < floor - 550, fast = tas > 200, slow = tas < 118, rolled = Math.abs(s.right.y) > .3 || Math.abs(s.vel.y) > 12 || sp < tas * .96
    const trouble = low ? 'CLIMB TO ' + height(floor).toUpperCase() : fast ? 'TOO FAST  ·  SLOW TO ' + pace(s, 160).toUpperCase() : slow ? 'TOO SLOW  ·  SPEED UP TO ' + pace(s, 160).toUpperCase() : rolled ? 'ROLL LEVEL AND HOLD IT' : ''
    j.calm = trouble ? 0 : j.calm + dt
    j.rough = trouble ? j.rough + dt : 0
    if (s.tip) j.probe.copy(s.pos).addScaledVector(s.right, s.tip[0]).addScaledVector(s.up, s.tip[1]).addScaledVector(s.fwd, -s.tip[2])
    else j.probe.copy(s.pos).addScaledVector(s.fwd, s.length * .47).addScaledVector(s.right, .9).addScaledVector(s.up, .5)
    const seat = gap => goal.copy(j.probe).addScaledVector(ph, gap).sub(v2.copy(c.model.drogue).applyQuaternion(c.quat))
    const nag = () => { if (j.rough > 5 && t - j.t0 > 9) tell('nag', 11, low ? 'Vayu 1, I need you higher. Climb to ' + height(floor) + '.' : fast ? 'Vayu 1, slow down for me. ' + pace(s, 160) + '.' : slow ? 'Vayu 1, a little faster please. ' + pace(s, 160) + '.' : 'Vayu 1, roll level and hold it for me.') }
    if (j.phase === 'join') {
      goal.copy(s.pos).addScaledVector(ph, 170).addScaledVector(pr, -130)
      goal.y += 70
      const d = chase(c, dt, goal, s.vel, clamp(215 - sp, 0, 110), 3.5), rel = v1.copy(c.vel).sub(s.vel).length()
      hud = {text: 'TANKER INBOUND  ·  ' + who, sub: trouble || (c.range < 1000 ? Math.round(c.range / 10) * 10 + ' M' : (c.range / 1000).toFixed(1) + ' KM') + '  ·  HOLD LEVEL AT ' + pace(s, 160).toUpperCase()}
      if (c.range < 900) tell('seen', 1e6, 'Vayu 1, ' + c.call + ' has you in sight. Coming past on your left.')
      nag()
      if (d < 70 && rel < 14 && j.calm > 2) { j.phase = 'slide'; tell('slide', 1e6, 'Vayu 1, moving in front of you. The hose is out.') }
    } else if (j.phase === 'slide') {
      chase(c, dt, seat(24), s.vel, 30, 3)
      j.drogue.copy(c.model.drogue).applyQuaternion(c.quat).add(c.pos)
      const miss = v1.copy(j.probe).addScaledVector(ph, 24).distanceTo(j.drogue), rel = v1.copy(c.vel).sub(s.vel).length()
      hud = {text: 'TANKER MOVING IN FRONT', sub: trouble || 'HOLD IT STEADY'}
      nag()
      if (miss < 3.5 && rel < 2 && j.calm > 2.5) { j.phase = 'back'; j.gap = 24; tell('back', 14, 'Hold it there. I am coming back to you.') }
    } else if (j.phase === 'back') {
      j.gap = Math.max(-1.4, j.gap - dt * 2)
      chase(c, dt, seat(j.gap), s.vel, 8, 2.5)
      j.drogue.copy(c.model.drogue).applyQuaternion(c.quat).add(c.pos)
      const d = j.probe.distanceTo(j.drogue)
      hud = {text: 'HOLD IT STEADY', sub: trouble || 'BASKET ' + d.toFixed(1) + ' M'}
      if (d < 2.2 || j.gap <= -1.4 && d < 3.6) {
        j.phase = 'conn'
        j.conn = true
        tell('conn', 6, 'Contact. Fuel is flowing.')
      } else if (j.rough > 1.5) { j.phase = 'slide'; tell('steady', 9, 'Vayu 1, hold it steady for me.') }
    } else {
      const ahead = Math.max(o.ground(c.pos.x, c.pos.z), o.ground(c.pos.x + c.vel.x * 9, c.pos.z + c.vel.z * 9), o.ground(c.pos.x + c.vel.x * 18, c.pos.z + c.vel.z * 18)) + 500
      c.vel.y += (clamp((ahead - c.pos.y) * .1, 0, 12) - c.vel.y) * Math.min(1, dt * 1.2)
      c.pos.addScaledVector(c.vel, dt)
      pose(c, dt, null)
      j.drogue.copy(c.model.drogue).applyQuaternion(c.quat).add(c.pos)
      const d = j.probe.distanceTo(j.drogue), add = Math.min(Math.max(62, j.want / 40) * dt, Math.max(0, s.capacity - s.fuel))
      events.push({type: 'tow', move: v1.copy(j.drogue).sub(j.probe).multiplyScalar(Math.min(1, dt * 1.1)).clone(), vel: c.vel, k: Math.min(1, dt * 2.2)})
      j.taken += add
      events.push({type: 'fuel', add})
      hud = {text: 'TAKING FUEL  ·  HANDS OFF', sub: Math.round(j.taken) + ' / ' + j.want + ' KG', prog: j.taken / Math.max(1, j.want)}
      if (d > 7.5) {
        j.conn = false
        j.phase = 'slide'
        tell('drop', 5, 'Disconnect. Hold it steady and I will come back to you.')
        note('FELL OFF THE HOSE', 4)
      } else if (s.fuel >= s.capacity - 1 || j.taken >= j.want) {
        o.say(who, 'Vayu 1, you are full. ' + c.call + ' is climbing away to your right. Safe flight.', 'pilot', {pitch: .86})
        o.say('VAYU 1', 'Thanks for the gas. Vayu 1.', 'pilot', {})
        events.push({type: 'tanked', kg: Math.round(j.taken)})
        leave(c)
        job = null
        hud = null
        probe.visible = false
        return
      }
    }
    j.drogue.copy(c.model.drogue).applyQuaternion(c.quat).add(c.pos)
    q0.copy(c.quat).invert()
    if (j.conn) c.model.aim(v1.copy(j.probe).sub(c.pos).applyQuaternion(q0))
    else c.model.aim(v1.copy(c.model.drogue).add(v2.set(Math.sin(t * .9) * .3, Math.sin(t * 1.3) * .2, 0)))
    const root = v1.copy(s.pos).addScaledVector(s.fwd, s.length * .25).addScaledVector(s.right, .42).addScaledVector(s.up, .3), len = root.distanceTo(j.probe)
    probe.position.copy(root).lerp(j.probe, .5)
    probe.quaternion.setFromUnitVectors(yUp, v2.copy(j.probe).sub(root).normalize())
    probe.children[0].scale.y = len
    probe.children[1].position.y = len * .5 - .04
    probe.visible = !s.tip
  }

  function meet(c, s) {
    c.met = true
    events.push({type: 'spot', role: c.role, call: c.call})
    const who = c.call.toUpperCase()
    if (c.role === 'liner') { o.say(who, 'Radar, ' + c.call + '. We have a fighter sitting off our wing. Friend of yours?', 'pilot', {pitch: .92}); o.say('RADAR', c.call + ', affirm. They are only saying hello.', 'tower', {}) }
    else if (c.role === 'cargo') o.say(who, 'Vayu 1, ' + c.call + '. Nice of you to drop by. Mind the wingtip.', 'pilot', {pitch: .84})
    else if (c.role === 'pair') o.say(who + ' LEAD', 'Vayu 1, ' + c.call + ' lead. Tuck in if you can keep up.', 'pilot', {pitch: 1.04})
  }

  function update(dt, s, idle) {
    if (!on) return events
    t += dt
    const dark = 1 - o.light()
    const sun = o.light(), haze = .14 + .5 * sun, tint = sun > .9 ? 0xffffff : sun > .5 ? 0xffe0cc : 0x8693ad
    let n = 0
    for (const c of [...live]) {
      const p = c.plan
      if (c.lead) {
        c.quat.copy(c.lead.quat)
        c.pos.copy(v1.set(13, -2.5, 15).applyQuaternion(c.lead.quat)).add(c.lead.pos)
        c.hdg = c.lead.hdg
      } else if (p.kind === 'line') fly(c, dt, p)
      else if (p.kind === 'meet') {
        if (idle || !job) { c.pos.addScaledVector(c.vel, dt); pose(c, dt, null) } else tend(c, dt, s)
        if (!live.includes(c)) continue
      } else {
        const w = p.pts[p.i], dx = w.x - c.pos.x, dz = w.z - c.pos.z
        if (Math.hypot(dx, dz) < w.r) { p.i = (p.i + 1) % p.pts.length; if (p.i === 0) p.pts = circuit() }
        fly(c, dt, {hdg: Math.atan2(dx, -dz), alt: w.y, speed: w.v, rate: 7 * D, bank: 1.15, snap: 1.1, climb: 45, sink: 30, clear: 180})
      }
      c.fwd.set(0, 0, -1).applyQuaternion(c.quat)
      c.group.position.copy(c.pos)
      c.group.quaternion.copy(c.quat)
      c.range = c.pos.distanceTo(s.pos)
      if (c.trail) {
        const back = clamp(-v1.copy(s.pos).sub(c.pos).dot(c.fwd), 0, 15000), off = v1.addScaledVector(c.fwd, back).length()
        c.trail.material.opacity = haze * clamp(off / 1600, .22, 1)
        c.trail.material.color.setHex(tint)
      }
      if (c.model) c.model.lights(t + c.type, dark > .1)
      if (dark > .1 && n < MAX - 3) {
        const blink = (t * 1.1 + c.pos.x * .001) % 1, k = dark * clamp((18000 + 60000 * dark - c.range) / 8000, 0, 1)
        lampPos.set([c.pos.x, c.pos.y, c.pos.z, c.pos.x, c.pos.y + .5, c.pos.z, c.pos.x, c.pos.y - .5, c.pos.z], n * 3)
        lampCol.set([.9 * k, .86 * k, .75 * k, blink < .09 ? k : 0, blink < .09 ? k : 0, blink < .09 ? k : 0, (blink > .5 && blink < .64 ? 1 : 0) * k, 0, 0], n * 3)
        n += 3
      }
      if (c.role === 'wing' || idle) continue
      if (!s.grounded) {
        if (c.model) {
          const h = c.model, lx = Math.abs(v1.copy(s.pos).sub(c.pos).applyQuaternion(q0.copy(c.quat).invert()).x)
          if (Math.abs(v1.z) < h.length * .5 + 6 && Math.abs(v1.y) < h.radius + 2.5 && lx < h.radius + 3 || Math.abs(v1.z + 1) < 8 && Math.abs(v1.y - 1.5) < 3 && lx < h.span * .5) { events.push({type: 'wreck', why: c.role === 'tanker' ? 'Hit the tanker' : 'Mid-air collision'}); continue }
        } else if (c.range < 9) { events.push({type: 'wreck', why: 'Mid-air collision'}); continue }
        if (!c.met && c.range < 240 && !(job && job.c === c)) meet(c, s)
      }
      if (c.role !== 'pair' && !(job && job.c === c) && c.range > (c.role === 'tanker' ? 26000 : 72000) && (c.pos.x - s.pos.x) * c.vel.x + (c.pos.z - s.pos.z) * c.vel.z > 0) drop(c)
    }
    lampGeo.setDrawRange(0, n)
    lampGeo.attributes.position.needsUpdate = true
    lampGeo.attributes.color.needsUpdate = true
    lamps.visible = n > 0
    if (idle) return events
    if (!job) { hud = null; probe.visible = false }
    if (t > spawnAt) {
      spawnAt = t + 6 + Math.random() * 8
      const count = r => live.filter(c => c.role === r).length
      if (count('liner') < 2) line('liner', s, false)
      else if (count('cargo') < 1 && Math.random() < .5) line('cargo', s, false)
    }
    if (!s.grounded && !s.busy && !job && t - calledAt > 30) {
      for (const c of live) {
        if (c.called || c.role === 'wing' || c.range > 11000 || Math.abs(c.pos.y - s.pos.y) > 2600) continue
        c.called = true
        c.mark = t + 18
        calledAt = t
        events.push({type: 'call', text: 'traffic, ' + where(c, s) + ', ' + WORD[c.role].replace(/^the /, 'a ') + ', ' + level(c, s) + '.'})
        break
      }
    }
    return events
  }

  return {
    begin, reset, update, info, request, cancel,
    drain() { const out = events.slice(); events.length = 0; return out },
    get live() { return on },
    get hud() { return hud },
    get job() { return job ? {stage: job.conn ? 2 : job.phase === 'back' ? 1 : 0, conn: job.conn, phase: job.phase} : null },
    get tanker() { return jets && on },
    get list() { return live.filter(c => c.role !== 'wing').map(c => ({pos: c.pos, hdg: c.hdg, role: c.role, call: c.call, range: c.range, mark: c.mark > t, label: LABEL[c.role]})) },
    get all() { return live }
  }
}
