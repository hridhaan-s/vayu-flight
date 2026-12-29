import {Vector3, Quaternion} from 'three'
import {Aircraft} from '../src/sim/fdm.js'
import {specs} from '../src/sim/specs.js'
import {ordnance, loadout} from '../src/combat/weapons.js'
import {brain} from '../src/combat/pilot.js'

const hill = process.env.HILL ? (x, z) => 600 + 500 * Math.sin(x / 2300) * Math.cos(z / 1900) : () => 0
const world = {ground: hill, surface: () => 1, wind: v => v.set(0, 0, 0)}
const A = process.env.A || 'ace', B = process.env.B || 'veteran', TA = +(process.env.TA || 0), TB = +(process.env.TB || 1), N = +(process.env.N || 6), LOG = process.env.LOG
function side(id, type, level, x, z, heading) {
  const sim = new Aircraft(specs[type], world), kit = loadout(specs[type].name, true)
  sim.reset({x, z, y: 5000, heading, speed: 250, throttle: 1})
  sim.fuel = sim.spec.fuelMax
  const body = {id, pos: sim.pos, vel: sim.vel, quat: sim.quat, fwd: new Vector3(0, 0, -1), was: sim.pos.clone(), alive: true, heat: 1, hull: [sim.spec.span * 0.36, 1.6, sim.spec.length * 0.48]}
  return {sim, body, kit, mind: brain(level.startsWith('drone') ? 'rookie' : level), hp: 100, rounds: kit.gun.rounds, heaters: process.env.GUNS ? 0 : kit.ir.count, flares: 8, gunT: 0, fired: 0, hits: 0, shots: 0, minAgl: 1e9, maxG: 0, level}
}
let wins = [0, 0, 0], times = []
for (let round = 0; round < N; round++) {
  const ord = ordnance(world), flares = []
  const s = [side(1, TA, A, 0, 4000, 0), side(2, TB, B, 0, -4000, Math.PI)]
  let t = 0, result = 'draw'
  const dt = 1 / 90
  while (t < 300) {
    t += dt
    for (let i = 0; i < 2; i++) {
      const me = s[i], foe = s[1 - i]
      if (!me.body.alive) continue
      me.body.fwd.set(0, 0, -1).applyQuaternion(me.sim.quat)
      me.body.heat = 0.3 + 0.7 * Math.min(1, Math.max(0, (me.sim.rpm - 0.62) / 0.38)) + 1.6 * me.sim.ab
      let c
      if (me.level.startsWith('drone')) {
        const g = +me.level.split(':')[1] || 1, flip = +me.level.split(':')[2] || 0, dir = flip && Math.floor(t / flip) % 2 ? -1 : 1
        const up = new Vector3(0, 1, 0).applyQuaternion(me.sim.quat), right = new Vector3(1, 0, 0).applyQuaternion(me.sim.quat), bank = Math.atan2(right.y, up.y)
        const fix = Math.max(-0.5, Math.min(0.8, (5000 - me.sim.pos.y) * 0.003 - me.sim.vel.y * 0.02)), want = -dir * Math.acos(Math.max(0, Math.min(1, (1 + fix) / Math.max(1, g))))
        c = {pitch: 0, roll: Math.max(-1, Math.min(1, (bank - want) * 2)), yaw: 0, g: Math.abs(bank - want) < 0.6 ? Math.max(g, 1 + fix) : 1, throttle: me.sim.tas < 235 ? 1 : 0.45, ab: g > 4 && me.sim.tas < 225, brake: 0, airbrake: 0, gear: false, flaps: 0, engine: true, hold: null, level: false, turn: null}
        me.mind.out.mode = 'drone'
      } else c = me.mind.think(dt, me.sim, me.body, foe.body, {ground: world.ground, threats: ord.missiles, time: t, gun: me.kit.gun, ir: me.kit.ir, rounds: me.rounds, heaters: me.heaters, flares: me.flares, hp: me.hp, cruise: 5000, fuel: me.sim.fuel / me.sim.spec.fuelMax, busy: ord.missiles.some(m => m.owner === me.body), buddy: null})
      me.sim.update(dt, c)
      me.sim.events.length = 0
      me.minAgl = Math.min(me.minAgl, me.sim.agl)
      me.maxG = Math.max(me.maxG, me.sim.nz)
      if (me.sim.crashed) { me.body.alive = false; result = 'crash' + (i + 1); if (LOG) console.log(t.toFixed(1), 'CRASH', i + 1, me.mind.out.mode) }
      const o = me.mind.out
      me.gunT -= dt
      if (o.fire && me.rounds > 0 && me.gunT <= 0) { ord.shoot(me.body, me.kit.gun, me.mind.constructor ? ({rookie: .0085, veteran: .005, ace: .0032})[me.level] : .005, 6); me.rounds--; me.gunT = 1 / me.kit.gun.rate; me.fired++ }
      if (o.launch && me.heaters > 0) { ord.launch(me.body, foe.body, me.kit.ir, 1); me.heaters--; me.shots++; if (LOG) console.log(t.toFixed(1), 'LAUNCH by', i + 1, 'range', Math.round(me.sim.pos.distanceTo(foe.sim.pos))) }
      if (o.flare && me.flares > 0) { me.flares--; for (let k = 0; k < 12; k++) flares.push({o: {position: me.sim.pos.clone().addScaledVector(me.body.fwd, -8)}, v: me.sim.vel.clone().multiplyScalar(0.9), age: -k * 0.08, born: t}); if (LOG) console.log(t.toFixed(1), 'FLARE by', i + 1) }
    }
    for (const f of flares) { f.age += dt; f.o.position.addScaledVector(f.v, dt); f.v.multiplyScalar(1 - dt * 0.4); f.v.y -= 9.8 * dt }
    while (flares.length && flares[0].age > 4.6) flares.shift()
    const ev = ord.step(dt, s.map(x => x.body), flares.filter(f => f.age > 0))
    for (const e of ev) {
      if (e.type === 'hit') {
        const v = s.find(x => x.body === e.body)
        v.hp -= e.dmg
        s.find(x => x.body.id === e.by).hits++
        if (LOG) console.log(t.toFixed(1), 'HIT', e.kind, 'on', v.body.id, 'dmg', Math.round(e.dmg), 'hp', Math.round(v.hp))
        if (v.hp <= 0 && v.body.alive) { v.body.alive = false; result = 'kill by ' + e.by + ' (' + e.kind + ')' }
      } else if (e.type === 'defeated' && LOG) console.log(t.toFixed(1), 'DEFEATED', e.why)
      else if (e.type === 'burst' && LOG) console.log(t.toFixed(1), 'missile gone', e.ground ? 'ground' : 'air', 'age', e.missile.age.toFixed(1))
    }
    ev.length = 0
    if (LOG && Math.floor(t / (+process.env.EVERY || 5)) !== Math.floor((t - dt) / (+process.env.EVERY || 5))) console.log(t.toFixed(0).padStart(3), s.map((x, i) => { const o = s[1 - i], l = o.sim.pos.clone().sub(x.sim.pos).normalize(); return x.mind.out.mode.padEnd(7) + ' ' + Math.round(x.sim.tas).toString().padStart(3) + 'm/s ' + Math.round(x.sim.pos.y).toString().padStart(5) + 'm g' + x.sim.nz.toFixed(1).padStart(4) + ' ata' + Math.round(Math.acos(Math.max(-1, Math.min(1, x.body.fwd.dot(l)))) * 57.3).toString().padStart(4) + ' aoa' + Math.round(x.sim.alpha * 57.3).toString().padStart(3) + ' err' + (x.mind.out.aimErr * 57.3).toFixed(1).padStart(6) + (process.env.DBG && x.mind.out.dbg ? ' dbg ' + x.mind.out.dbg.map(v => v.toFixed(1)).join(',') + ' cg ' + x.mind.ctl.g.toFixed(1) + ' roll ' + x.mind.ctl.roll.toFixed(2) + ' thr ' + x.mind.ctl.throttle + (x.mind.ctl.ab ? 'AB' : '') : '') }).join(' | '), ' R', Math.round(s[0].sim.pos.distanceTo(s[1].sim.pos)))
    if (!s[0].body.alive || !s[1].body.alive) break
  }
  const w = !s[0].body.alive && !s[1].body.alive ? 2 : !s[1].body.alive ? 0 : !s[0].body.alive ? 1 : 2
  wins[w]++
  times.push(Math.round(t))
  console.log('round', round + 1, result.padEnd(18), 't', Math.round(t), s.map(x => 'hp ' + Math.round(x.hp) + ' gun ' + x.hits + '/' + x.fired + ' ir ' + x.shots + ' minAGL ' + Math.round(x.minAgl) + ' maxG ' + x.maxG.toFixed(1)).join('  ||  '))
}
console.log(A, specs[TA].name, 'wins', wins[0], '·', B, specs[TB].name, 'wins', wins[1], '· draws', wins[2])
