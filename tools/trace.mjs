import {Vector3} from 'three'
import {Aircraft, G, D} from '../src/sim/fdm.js'
import {specs} from '../src/sim/specs.js'
const world = {ground: () => 0, surface: () => 0, wind: v => v.set(0, 0, 0)}
const s = specs[0], ac = new Aircraft(s, world)
const fwd = new Vector3()
const fl = 1
ac.reset({y: 200, speed: 80, throttle: 0.4, gear: true, flaps: fl, gamma: -3 * D, z: 3800, fuel: s.fuelMax * 0.25})
const vApp = Math.sqrt(2 * ac.mass * G / (1.225 * s.area * ac.lift(11.5 * D, 0.2, fl, 1)))
ac.reset({y: 200, speed: vApp, throttle: 0.4, gear: true, flaps: fl, gamma: -3 * D, z: 3800, fuel: s.fuelMax * 0.25})
const c = {pitch: 0, roll: 0, yaw: 0, throttle: 0.4, ab: false, brake: 0, airbrake: 0, gear: true, flaps: fl, parking: false, engine: true, assist: false, hold: null, level: false}
let thr = 0.4, down = null
for (let i = 0; i < 240 * 80 && !ac.crashed; i++) {
  const time = i / 240, sp = ac.vel.length(), gam = Math.asin(ac.vel.y / Math.max(sp, 1))
  if (!ac.wow && !down) {
    const want = ac.agl > 9 ? -3 * D : ac.agl > 2 ? -1.2 * D : -0.45 * D
    c.pitch = Math.max(-0.5, Math.min(0.6, (want - gam) * 9))
    thr += ((ac.agl > 6 ? vApp : vApp * 0.93) - ac.cas) * 0.004 - (ac.agl < 4 ? 0.004 : 0)
    thr = Math.max(0, Math.min(1, thr)); c.throttle = thr
  }
  if (ac.wow && !down) down = time
  if (down) { c.throttle = 0; c.pitch = 0 }
  fwd.set(0, 0, -1).applyQuaternion(ac.quat)
  if (i % 240 === 0 && ac.agl > 30 || i % 24 === 0 && ac.agl <= 30 && (!down || time - down < 1.5))
    console.log(time.toFixed(1), 'agl', ac.agl.toFixed(1), 'pitch', (Math.asin(fwd.y) / D).toFixed(1), 'a', (ac.alpha / D).toFixed(1), 'gam', (gam / D).toFixed(1), 'cas', (ac.cas * 3.6).toFixed(0), 'nz', ac.nz.toFixed(2), 'stk', c.pitch.toFixed(2), 'de', (ac.de / D).toFixed(1), 'thr', thr.toFixed(2), 'rpm', ac.rpm.toFixed(2), 'flap', ac.flap.toFixed(2), ac.wow ? 'WOW' : '', ac.points.filter(p => p.on).map(p => p.name).join(','))
  ac.step(1 / 240, c)
}
console.log(ac.crashed, ac.damaged, ac.touch)
