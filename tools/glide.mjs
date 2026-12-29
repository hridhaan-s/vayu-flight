import {Aircraft} from '../src/sim/fdm.js'
import {specs} from '../src/sim/specs.js'

const world = {ground: () => 0, surface: () => 1, wind: v => v.set(0, 0, 0)}
const base = +(process.env.BASE || 0), gear = !!process.env.GEAR
for (const spec of specs) {
  const out = []
  for (const kmh of [300, 350, 400, 450, 500, 550, 650]) {
    const sim = new Aircraft(spec, world), want = kmh / 3.6
    sim.reset({x: 0, z: 0, y: base + 5000, heading: 0, speed: want * 1.15, throttle: 0, engine: false, gear, flaps: 0})
    for (const e of sim.eng) e.out = true
    const dt = 1 / 90
    let t = 0, x0 = 0, y0 = 0, peak = 0
    while (t < 70) {
      t += dt
      const g = Math.max(0.2, Math.min(2.2, 1 + (sim.cas - want) * 0.05 - sim.vel.y * 0.0))
      sim.update(dt, {pitch: 0, roll: 0, yaw: 0, g, throttle: 0, ab: false, brake: 0, airbrake: 0, gear, flaps: 0, engine: false, parking: false, assist: true, autoLevel: true, hold: null, level: false, turn: null})
      sim.events.length = 0
      if (t > 30 && !x0) { x0 = -sim.pos.z; y0 = sim.pos.y }
      peak = Math.max(peak, Math.abs(sim.cas - want))
    }
    out.push(kmh + ':' + ((-sim.pos.z - x0) / Math.max(1, y0 - sim.pos.y)).toFixed(1) + '@' + Math.round(sim.cas * 3.6) + '/' + (-sim.vel.y).toFixed(0))
  }
  console.log(spec.name.padEnd(14), out.join('  '))
}
