import {Aircraft, D} from '../src/sim/fdm.js'
import {specs} from '../src/sim/specs.js'

const world = {ground: () => 0, surface: () => 0, wind: v => v.set(0, 0, 0)}
let bad = 0
for (const s of specs) {
  const out = []
  for (const v of [3, 6, 9, 12, 16, 22]) {
    const ac = new Aircraft(s, world), q = ac.quat
    const c = {pitch: 0, roll: 0, yaw: 0, throttle: 0, ab: false, brake: 0, airbrake: 0, gear: true, flaps: 0, parking: false, engine: true, fbw: true, assist: true, autoLevel: true, hold: null, level: false, turn: null}
    ac.reset({x: 0, z: 0, y: 0, heading: 0, speed: 0, ground: true, gear: true, flaps: 0, throttle: 0, engine: true})
    ac.vel.set(0, 0, -v)
    for (let i = 0; i < 240; i++) ac.step(1 / 240, c)
    c.yaw = 1
    ac.events.length = 0
    let lean = 0, turn = 0
    for (let i = 0; i < 960; i++) { ac.step(1 / 240, c); lean = Math.max(lean, Math.acos(Math.min(1, 1 - 2 * (q.x ** 2 + q.z ** 2)))); if (i < 240) turn += Math.abs(ac.omega.y) / 240 }
    const tips = ac.crashed || ac.events.some(e => e.type === 'scrape')
    if (tips) bad++
    out.push(v + ' m/s ' + Math.round(turn / D) + '°/s lean ' + Math.round(lean / D) + (tips ? ' TIPS' : ''))
  }
  console.log(s.name.padEnd(14) + out.join('  '))
}
console.log(bad ? bad + ' tip-overs' : 'no jet tips over with full steering held')
process.exit(bad ? 1 : 0)
