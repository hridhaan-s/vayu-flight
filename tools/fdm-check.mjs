import {Vector3} from 'three'
import {Aircraft, G, D} from '../src/sim/fdm.js'
import {specs} from '../src/sim/specs.js'
import {atmosphere} from '../src/sim/atmosphere.js'

const world = {ground: () => 0, surface: () => 0, wind: v => v.set(0, 0, 0)}
const ctl = o => ({pitch: 0, roll: 0, yaw: 0, throttle: 0.7, ab: false, brake: 0, airbrake: 0, gear: false, flaps: 0, parking: false, engine: true, assist: false, hold: null, level: false, ...o})
const fwd = new Vector3(), upv = new Vector3(), rt = new Vector3()
const att = ac => {
  fwd.set(0, 0, -1).applyQuaternion(ac.quat); upv.set(0, 1, 0).applyQuaternion(ac.quat); rt.set(1, 0, 0).applyQuaternion(ac.quat)
  return {pitch: Math.asin(fwd.y) / D, bank: Math.atan2(rt.y, upv.y) / D, hdg: (Math.atan2(fwd.x, -fwd.z) / D + 360) % 360}
}
const run = (ac, c, t, each) => { for (let i = 0; i < t * 240 && !ac.crashed; i++) { if (each) each(i / 240); ac.step(1 / 240, c) } }
const f = (x, n = 1) => Number.isFinite(x) ? x.toFixed(n) : String(x)
const only = process.argv[2]

for (const s of specs) {
  if (only && !s.name.toLowerCase().includes(only.toLowerCase())) continue
  console.log('\n===== ' + s.name + '  ref mass ' + s.refMass + ' kg  T/W ab ' + f(s.ab * 1000 / (s.refMass * G), 2))
  const ac = new Aircraft(s, world)

  ac.reset({y: 3000, speed: 220, throttle: 0.55})
  let c = ctl({throttle: 0.55})
  let lo = 1e9, hi = -1e9
  run(ac, c, 20, () => { lo = Math.min(lo, ac.pos.y); hi = Math.max(hi, ac.pos.y) })
  console.log('trim hold 20s: alt ' + f(lo) + '..' + f(hi) + '  alpha ' + f(ac.alpha / D, 2) + '  nz ' + f(ac.nz, 3) + '  de ' + f(ac.de / D, 2) + '  tas ' + f(ac.tas))

  for (const [alt, v0] of [[150, 300], [11000, 420]]) {
    ac.reset({y: alt, speed: v0, throttle: 1})
    c = ctl({throttle: 1, ab: true, hold: alt})
    run(ac, c, 300, () => { ac.fuel = s.fuelStart })
    console.log('vmax @' + alt + ' m: M ' + f(ac.mach, 2) + '  ' + f(ac.tas * 3.6, 0) + ' km/h  alt ' + f(ac.pos.y, 0) + (ac.crashed ? ' CRASH' : ''))
  }
  ac.reset({y: 11000, speed: 250, throttle: 1})
  c = ctl({throttle: 1, hold: 11000})
  run(ac, c, 300, () => { ac.fuel = s.fuelStart })
  console.log('dry vmax @11000: M ' + f(ac.mach, 2))

  const a = atmosphere(0), M = 0.9, V = M * a.a, qb = 0.5 * a.rho * V * V
  const mass = s.refMass
  const cl1 = mass * G / (qb * s.area)
  const al = ac.solveAlpha(cl1, M, 0, 1); ac.lift(al, M, 0, 1)
  const d1 = qb * s.area * ac.drag(al, M, 1)
  const t = ac.power(M, a, 1, 1)
  console.log('SL M0.9: thrust ' + f(t / 1000) + ' kN  drag ' + f(d1 / 1000) + ' kN  climb ' + f(V * (t - d1) / (mass * G), 0) + ' m/s')
  let best = 0
  for (let n = 1; n <= s.gMax; n += 0.1) {
    const cl = n * mass * G / (qb * s.area), aa = ac.solveAlpha(cl, M, 0, 1); ac.lift(aa, M, 0, 1)
    if (qb * s.area * ac.drag(aa, M, 1) <= t && ac.lift(aa, M, 0, 1) >= cl * 0.999) best = n
  }
  console.log('sustained g @ SL M0.9: ' + f(best) + '  turn ' + f(G * Math.sqrt(best * best - 1) / V / D) + ' deg/s')

  ac.reset({y: 2000, speed: 250, throttle: 1})
  c = ctl({throttle: 1, roll: 1})
  run(ac, c, 2.5)
  console.log('roll rate @250 m/s: ' + f(-ac.omega.z / D, 0) + ' deg/s  beta ' + f(ac.beta / D, 2))

  ac.reset({y: 3000, speed: 230, throttle: 1})
  c = ctl({throttle: 1, ab: true, pitch: 1})
  let gmax = 0, amax = 0
  run(ac, c, 6, () => { gmax = Math.max(gmax, ac.nz); amax = Math.max(amax, ac.alpha) })
  console.log('full pull @230 m/s: peak g ' + f(gmax, 2) + '  peak alpha ' + f(amax / D) + '  now tas ' + f(ac.tas) + ' g ' + f(ac.nz, 2) + ' pitch ' + f(att(ac).pitch))

  ac.reset({ground: true, gear: true, flaps: s.flapCl ? 0.5 : 0, throttle: 0, heading: 0})
  c = ctl({throttle: 0, gear: true, flaps: s.flapCl ? 0.5 : 0, parking: true})
  run(ac, c, 3)
  console.log('rest on gear: y ' + f(ac.pos.y, 3) + ' (ride ' + f(ac.ride, 3) + ')  pitch ' + f(att(ac).pitch, 2) + '  wow ' + ac.wow + '  speed ' + f(ac.vel.length(), 3) + '  loads ' + ac.wheels.map(w => f(w.force / 1000, 0)).join('/'))
  c.parking = false; c.throttle = 1; c.ab = true
  let lift = null, rot = null
  const vr = Math.sqrt(2 * ac.mass * G / (1.225 * s.area * ac.lift(s.alphaRot, 0.2, c.flaps, 1.08))) * 0.9
  run(ac, c, 40, time => {
    if (ac.cas > vr) c.pitch = 0.8
    if (!rot && att(ac).pitch > 3) rot = {v: ac.cas, d: -ac.pos.z, t: time}
    if (!lift && !ac.wow && ac.agl > 0.3) lift = {v: ac.cas, d: -ac.pos.z, t: time, pitch: att(ac).pitch}
    if (lift) { c.pitch = att(ac).pitch > 12 ? 0 : 0.25; if (ac.agl > 15) c.gear = false }
  })
  console.log('takeoff: vr ' + f(vr * 3.6, 0) + ' km/h  rotate ' + (rot ? f(rot.v * 3.6, 0) + ' km/h @' + f(rot.d, 0) + ' m' : 'none') + '  liftoff ' + (lift ? f(lift.v * 3.6, 0) + ' km/h @' + f(lift.d, 0) + ' m  ' + f(lift.t, 1) + ' s  pitch ' + f(lift.pitch) : 'none') + '  end alt ' + f(ac.pos.y, 0) + ' cas ' + f(ac.cas * 3.6, 0) + (ac.crashed ? ' CRASH ' + ac.crashed.kind : '') + (ac.damaged ? ' DAMAGED' : ''))

  const fl = s.flapCl ? 1 : 0
  ac.reset({y: 200, speed: 80, throttle: 0.4, gear: true, flaps: fl, gamma: -3 * D, z: 3800, fuel: s.fuelMax * 0.25})
  const aApp = 11.5 * D
  const vApp = Math.sqrt(2 * ac.mass * G / (1.225 * s.area * ac.lift(aApp, 0.2, fl, 1)))
  ac.reset({y: 200, speed: vApp, throttle: 0.4, gear: true, flaps: fl, gamma: -3 * D, z: 3800, fuel: s.fuelMax * 0.25})
  c = ctl({throttle: 0.4, gear: true, flaps: fl})
  let down = null, stop = null, thr = 0.4
  run(ac, c, 140, time => {
    const sp = ac.vel.length(), gam = Math.asin(ac.vel.y / Math.max(sp, 1))
    if (!ac.wow && !down) {
      const want = ac.agl > 12 ? -3 * D : (-0.5 - 2.5 * ac.agl / 12) * D
      c.pitch += Math.max(-0.006, Math.min(0.006, Math.max(-0.5, Math.min(0.8, (want - gam) * 14)) - c.pitch))
      thr += ((ac.agl > 6 ? vApp : vApp * 0.93) - ac.cas) * 0.004 - (ac.agl < 4 ? 0.004 : 0)
      thr = Math.max(0, Math.min(1, thr)); c.throttle = thr
    }
    if (ac.wow && !down) down = {v: ac.cas, sink: ac.touch ? ac.touch.sink : NaN, z: ac.pos.z, pitch: att(ac).pitch, t: time}
    if (down) { c.throttle = 0; c.pitch = 0; c.brake = time - down.t > 1.5 ? 1 : 0 }
    if (down && !stop && ac.vel.length() < 0.5) stop = {z: ac.pos.z, t: time}
  })
  console.log('landing: vapp ' + f(vApp * 3.6, 0) + ' km/h (' + f(vApp * 1.944, 0) + ' kt)  touchdown ' + (down ? f(down.v * 3.6, 0) + ' km/h sink ' + f(down.sink, 2) + ' m/s pitch ' + f(down.pitch) + ' g ' + f(ac.touch?.g ?? 0, 2) : 'none') + '  roll ' + (stop ? f(down.z - stop.z, 0) + ' m in ' + f(stop.t - down.t, 1) + ' s' : 'no stop, speed ' + f(ac.vel.length())) + (ac.crashed ? ' CRASH ' + ac.crashed.kind + ' ' + ac.crashed.part + ' pitch ' + f(att(ac).pitch) + ' agl ' + f(ac.agl) : '') + (ac.damaged ? ' DAMAGED' : '') + '  tailClear ' + f(s.tailClear / D) + '  x drift ' + f(ac.pos.x, 2))
}
