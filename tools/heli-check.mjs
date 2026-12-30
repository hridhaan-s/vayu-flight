import {Vector3} from 'three'
import {Rotorcraft, rotorBook, G, D} from '../src/sim/fdm.js'
import {rotors} from '../src/sim/specs.js'

const f = (x, n = 1) => Number.isFinite(x) ? x.toFixed(n) : String(x)
const ctl = o => ({pitch: 0, roll: 0, yaw: 0, throttle: 0.5, ab: false, brake: 0, airbrake: 0, gear: true, flaps: 0, parking: false, engine: true, assist: true, hold: null, level: false, fbw: true, ...o})
const fwd = new Vector3(), up = new Vector3(), rt = new Vector3()
const att = ac => {
  fwd.set(0, 0, -1).applyQuaternion(ac.quat); up.set(0, 1, 0).applyQuaternion(ac.quat); rt.set(1, 0, 0).applyQuaternion(ac.quat)
  return {pitch: Math.asin(fwd.y) / D, bank: -Math.atan2(rt.y, up.y) / D, hdg: (Math.atan2(fwd.x, -fwd.z) / D + 360) % 360}
}
const run = (ac, c, t, each) => { for (let i = 0; i < t * 240 && !ac.crashed; i++) { if (each) each(i / 240); ac.step(1 / 240, c) } }
const s = rotors[0]
const only = process.argv[2]

for (const field of [0, 3256, 5000]) {
  const world = {ground: () => field, surface: () => 0, wind: v => v.set(0, 0, 0)}
  const ac = new Rotorcraft(s, world)
  const b = rotorBook(s, field)
  console.log('\n===== ' + s.name + '  ' + s.refMass + ' kg  field ' + field + ' m   book: top ' + f(b.top * 3.6, 0) + ' km/h  climb ' + f(b.climb) + ' m/s @' + f(b.best * 3.6, 0) + '  vertical ' + f(b.up) + '  hover ceiling ' + b.hover + '  roof ' + b.roof + '  hover tq ' + f(b.torque * 100, 0) + '% coll ' + f(b.hoverColl * 100, 0) + '%')
  if (only === 'book') continue
  ac.reset({ground: true, heading: 0, engine: false})
  let c = ctl({throttle: 0, parking: true})
  let t60 = null, t100 = null
  run(ac, c, 40, t => { if (t60 == null && ac.rpm >= 0.6) t60 = t; if (t100 == null && ac.nr > 0.99) t100 = t })
  console.log('cold start: engines at idle ' + f(t60) + ' s, rotor at 100% ' + f(t100) + ' s   rest: ride ' + f(ac.pos.y - field, 2) + ' pitch ' + f(att(ac).pitch, 2) + ' loads ' + ac.wheels.map(w => f(w.force / 1000, 1)).join('/') + ' tq ' + f(ac.torque * 100, 0) + '%')
  c = ctl({throttle: 0})
  let off = null
  run(ac, c, 12, t => { c.throttle = Math.min(0.75, t * 0.41); if (off == null && !ac.wow && ac.agl > 0.2) off = t })
  console.log('lever 0 to 75%: off the ground at ' + f(off) + ' s, then vs ' + f(ac.vel.y) + ' (want ' + f(ac.want) + ')  tq ' + f(ac.torque * 100, 0) + '%  nr ' + f(ac.nr, 3) + '  law ' + ac.law + (ac.limited ? ' LIMITED' : ''))
  c.throttle = 0.5
  run(ac, c, 8)
  const hoverAt = ac.pos.y
  console.log('lever to detent: vs ' + f(ac.vel.y, 2) + '  holding ' + f(ac.pos.y - field, 1) + ' m  coll ' + f(ac.coll * 100, 0) + '%  tq ' + f(ac.torque * 100, 0) + '%  drift ' + f(Math.hypot(ac.vel.x, ac.vel.z), 2))
  c.pitch = -1
  let t100k = null, t200k = null, low = 1e9, minNr = 2
  run(ac, c, 60, t => { if (t100k == null && ac.tas > 27.8) t100k = t; if (t200k == null && ac.tas > 55.6) t200k = t; low = Math.min(low, ac.pos.y - hoverAt); minNr = Math.min(minNr, ac.nr) })
  console.log('full forward stick 60 s: 100 km/h at ' + f(t100k) + ' s, 200 at ' + f(t200k) + ' s, now ' + f(ac.tas * 3.6, 0) + ' km/h  pitch ' + f(att(ac).pitch) + '  tq ' + f(ac.torque * 100, 0) + '%  nr min ' + f(minNr, 3) + '  height lost ' + f(-low, 1) + ' m' + (ac.limited ? ' LIMITED' : '') + (ac.crashed ? ' CRASH' : ''))
  c.pitch = 0
  run(ac, c, 20)
  console.log('release: holds ' + f(ac.tas * 3.6, 0) + ' km/h (ref ' + f(ac.vRef * 3.6, 0) + ')  pitch ' + f(att(ac).pitch) + '  tq ' + f(ac.torque * 100, 0) + '%  alt err ' + f(ac.pos.y - hoverAt, 1))
  c.roll = 1
  const h0 = att(ac).hdg
  run(ac, c, 10)
  let a = att(ac)
  console.log('full right stick 10 s: bank ' + f(a.bank) + '  g ' + f(ac.nz, 2) + '  turned ' + f((a.hdg - h0 + 360) % 360, 0) + ' deg  speed ' + f(ac.tas * 3.6, 0) + '  slip ' + f(ac.beta / D) + '  alt err ' + f(ac.pos.y - hoverAt, 1) + '  tq ' + f(ac.torque * 100, 0) + '%')
  c.roll = 0
  run(ac, c, 5)
  c.pitch = 1
  let stopT = null, peak = -1e9
  const x0 = ac.pos.clone()
  run(ac, c, 60, t => { if (stopT == null && ac.tas < 15) { stopT = t; c.pitch = 0 } peak = Math.max(peak, ac.pos.y - hoverAt) })
  console.log('pull back until 54 km/h then release: ' + f(stopT) + ' s, then hover: speed ' + f(ac.tas, 2) + ' m/s, ballooned ' + f(peak, 1) + ' m, alt err ' + f(ac.pos.y - hoverAt, 1) + '  pitch ' + f(att(ac).pitch))
  c.roll = 1
  run(ac, c, 6)
  const vside = Math.hypot(ac.vel.x, ac.vel.z)
  c.roll = 0
  run(ac, c, 6)
  console.log('sideways: ' + f(vside) + ' m/s, bank ' + f(att(ac).bank) + ' after release ' + f(Math.hypot(ac.vel.x, ac.vel.z), 2) + ' m/s')
  c.yaw = 1
  run(ac, c, 3)
  console.log('pedal turn: ' + f(-ac.omega.y / D) + ' deg/s')
  c.yaw = 0
  run(ac, c, 3)
  c.throttle = 0.3
  let ring = 0
  run(ac, c, 14, () => { ring = Math.max(ring, ac.vrs) })
  console.log('lever 30% in the hover: vs ' + f(ac.vel.y) + ' (want ' + f(ac.want) + ')  vrs ' + f(ring, 2))
  c.throttle = 0.36
  let td = null
  run(ac, c, 200, () => { if (td == null && ac.wow) td = ac.touch ? ac.touch.sink : -ac.vel.y })
  run(ac, c, 3)
  console.log('landing at lever 36%: touchdown sink ' + f(td, 2) + ' m/s  then coll ' + f(ac.coll * 100, 0) + '%  wow ' + ac.wow + '  speed ' + f(ac.vel.length(), 2) + (ac.crashed ? ' CRASH ' + JSON.stringify(ac.crashed) : '') + (ac.damaged ? ' DAMAGED' : ''))

  ac.reset({x: 0, z: 0, y: field + 600, speed: 50, heading: 0})
  c = ctl({})
  run(ac, c, 6)
  console.log('air start 180 km/h: speed ' + f(ac.tas * 3.6, 0) + '  vs ' + f(ac.vel.y, 2) + '  pitch ' + f(att(ac).pitch) + '  tq ' + f(ac.torque * 100, 0) + '%')
  c.engine = false
  let lowNr = 9
  run(ac, c, 25, () => { lowNr = Math.min(lowNr, ac.nr) })
  console.log('both engines cut (FBW): nr ' + f(ac.nr, 2) + ' (min ' + f(lowNr, 2) + ')  sink ' + f(-ac.vel.y) + ' m/s  ' + f(ac.tas * 3.6, 0) + ' km/h  coll ' + f(ac.coll * 100, 0) + '%  agl ' + f(ac.agl, 0) + '  law ' + ac.law)
  run(ac, c, 120, () => { if (ac.wow) c.brake = 1 })
  console.log('autorotation landing: touchdown sink ' + f(ac.touch ? ac.touch.sink : NaN, 2) + ' m/s at ' + f((ac.touch ? ac.touch.speed : 0) * 3.6, 0) + ' km/h  nr ' + f(ac.nr, 2) + (ac.crashed ? '  CRASH ' + JSON.stringify(ac.crashed) : '') + (ac.damaged ? '  DAMAGED' : ''))
}
