const one = list => list[Math.random() * list.length | 0]
const sign = () => Math.random() < 0.5 ? -1 : 1

export const FAILURES = [
  {key: 'any', name: 'Surprise', title: 'EMERGENCY'},
  {key: 'fire', name: 'Engine fire', title: 'ENGINE FIRE'},
  {key: 'deadstick', name: 'Dead stick', title: 'DEAD STICK'},
  {key: 'hydraulics', name: 'Hydraulics', title: 'HYDRAULIC FAILURE'},
  {key: 'gear', name: 'Gear jam', title: 'GEAR JAMMED'},
  {key: 'leak', name: 'Fuel leak', title: 'FUEL LEAK'},
  {key: 'damage', name: 'Shot up', title: 'BATTLE DAMAGE'}
]
export const ROTARY = [
  {key: 'any', name: 'Surprise', title: 'EMERGENCY'},
  {key: 'fire', name: 'Engine fire', title: 'ENGINE FIRE'},
  {key: 'auto', name: 'Both engines', title: 'DOUBLE ENGINE FAILURE'},
  {key: 'tail', name: 'Tail rotor', title: 'TAIL ROTOR FAILURE'},
  {key: 'leak', name: 'Fuel leak', title: 'FUEL LEAK'},
  {key: 'damage', name: 'Shot up', title: 'BATTLE DAMAGE'}
]
const TITLES = {bird: 'BIRD STRIKE'}
for (const f of FAILURES) TITLES[f.key] = f.title
for (const f of ROTARY) TITLES[f.key] = f.title

const AIR = {
  deadstick: {dist: 28000, side: 0.3, over: 5000, speed: 235, off: 0.5, throttle: 0.8},
  hydraulics: {dist: 17000, side: 0.25, over: 1500, speed: 200, off: 0.4, throttle: 0.62},
  gear: {dist: 13000, side: 0.2, over: 900, speed: 165, off: 0.3, throttle: 0.5},
  leak: {dist: 36000, side: 0.2, over: 1700, speed: 240, off: 0.35, throttle: 0.85},
  damage: {dist: 30000, side: 0.3, over: 3000, speed: 215, off: 0.6, throttle: 0.8}
}
const LOW = {
  fire: {dist: 6200, side: 0.25, over: 300, speed: 55, off: 0.4, throttle: 0.5, clear: 320},
  auto: {dist: 3000, side: 0.3, over: 640, speed: 55, off: 0.4, throttle: 0.5, clear: 420},
  tail: {dist: 7000, side: 0.25, over: 290, speed: 55, off: 0.35, throttle: 0.5, clear: 300},
  leak: {dist: 8600, side: 0.2, over: 330, speed: 55, off: 0.3, throttle: 0.5, clear: 350},
  damage: {dist: 8200, side: 0.3, over: 310, speed: 55, off: 0.5, throttle: 0.5, clear: 320}
}

export function trouble() {
  let kind = '', real = '', sim = null, twin = false, rotary = false, tailAt = 0, on = false, t = 0, at = -1, delay = 0, bad = 0, burn = 0, said = {}, voiceAt = 0, shut = -1, jam = null, flown = 0, over = false, wasOn = null, lowered = 0, cycles = 0, wasGear = false, hydAt = 0, forced = ''
  const events = []
  const push = e => events.push(e)

  function plan(key, heli) {
    const a = (heli ? LOW : AIR)[key]
    if (!a) return {ground: true}
    return {ground: false, dist: a.dist, side: sign() * a.side * a.dist * (0.4 + Math.random() * 0.6), over: a.over, speed: a.speed, off: sign() * a.off * (0.4 + Math.random() * 0.6), throttle: a.throttle, clear: a.clear || 500}
  }

  function reset() {
    on = false
    kind = real = ''
    at = -1
    over = false
    events.length = 0
  }

  function begin(cfg) {
    reset()
    kind = cfg.kind
    real = kind === 'any' ? '' : kind
    sim = cfg.sim
    twin = sim.eng.length > 1
    rotary = !!sim.spec.heli
    on = true
    t = burn = voiceAt = flown = lowered = cycles = hydAt = tailAt = 0
    shut = -1
    said = {}
    wasOn = null
    wasGear = false
    forced = ''
    bad = Math.random() * sim.eng.length | 0
    jam = Math.random() < 0.55 ? {limit: 0.14} : {leg: 1 + (Math.random() * 2 | 0)}
    delay = kind === 'any' ? 16 + Math.random() * 44 : kind === 'fire' ? rotary ? 4 + Math.random() * 4 : twin ? 2.5 + Math.random() * 4.5 : 9 + Math.random() * 5 : kind === 'damage' ? 0.8 : 4 + Math.random() * 4
    if (kind === 'gear') sim.fail.jam = jam
  }

  function hydraulics(soft) {
    const f = sim.fail
    f.flaps = true
    f.airbrake = true
    f.gear = 0.3
    f.brakes = soft ? 0.5 : 0.38
    f.steer = 0
  }

  function strike(s) {
    at = t
    if (!real) {
      const pool = rotary ? ['fire', 'bird', 'fire', 'bird'] : ['fire', 'hydraulics', 'leak', 'bird', 'fire', 'bird']
      if (rotary) {
        if (s.speed > 30) pool.push('tail', 'tail')
        if (s.agl > 200 && s.speed > 22) pool.push('auto')
      } else if (s.over > 1800 && s.dist < s.over * 5) pool.push('deadstick', 'deadstick', 'deadstick')
      real = forced || one(pool)
    }
    const e = sim.eng[bad], name = twin ? bad ? 'right' : 'left' : ''
    if (real === 'fire') {
      e.fire = true
      e.limit = twin ? 0.3 : 0.62
      push({type: 'bang', size: 1})
      push({type: 'fire', engine: bad, twin})
      push({type: 'mayday', say: twin ? name + ' engine fire, returning to land' : 'engine fire, landing immediately', reply: 'fire'})
    } else if (real === 'bird') {
      if (twin) e.out = true
      else e.limit = 0.5
      push({type: 'bang', size: 0.8})
      push({type: 'bird', engine: bad, twin})
      push({type: 'mayday', say: 'bird strike, ' + (twin ? name + ' engine is gone' : 'engine damaged, losing thrust') + ', returning to land', reply: 'bird'})
    } else if (real === 'deadstick') {
      for (const g of sim.eng) g.out = true
      push({type: 'bang', size: 0.7})
      push({type: 'flameout', twin})
      push({type: 'mayday', say: (twin ? 'double engine flameout' : 'engine flameout') + ', no relight, gliding to the field', reply: 'deadstick'})
    } else if (real === 'auto') {
      for (const g of sim.eng) g.out = true
      push({type: 'bang', size: 0.7})
      push({type: 'flameout', twin, rotary: true})
      push({type: 'mayday', say: 'double engine failure, autorotating', reply: 'auto'})
    } else if (real === 'tail') {
      sim.fail.tail = true
      push({type: 'bang', size: 0.9})
      push({type: 'tail'})
      push({type: 'mayday', say: 'tail rotor failure, no yaw control, I need a running landing', reply: 'tail'})
    } else if (real === 'hydraulics') {
      hydraulics()
      push({type: 'hyd'})
      push({type: 'mayday', pan: true, say: 'hydraulic failure, flapless approach, I will need the whole runway', reply: 'hydraulics'})
    } else if (real === 'leak') {
      const fuel = Math.max(180, Math.min(700, sim.spec.fuelMax * 0.065))
      sim.fuel = Math.min(sim.fuel, fuel)
      sim.leak = Math.max(0.6, sim.fuel / 105 - sim.flow * 1.15)
      push({type: 'leak', fuel: sim.fuel})
      push({type: 'mayday', say: 'fuel leak, ' + Math.round(sim.fuel / 10) * 10 + ' kilos and falling, direct to the field', reply: 'leak'})
    } else if (real === 'damage') {
      if (twin) e.out = true
      else e.limit = 0.58
      sim.fuel = Math.min(sim.fuel, sim.spec.fuelMax * 0.28)
      sim.leak = sim.fuel / 420
      if (rotary) tailAt = t + 18 + Math.random() * 8
      else hydAt = t + 16 + Math.random() * 8
      push({type: 'bang', size: 0.5})
      push({type: 'damage', engine: bad, twin, hull: 44})
      push({type: 'mayday', say: 'battle damage, ' + (twin ? name + ' engine out' : 'engine damaged') + ', leaking fuel, inbound', reply: 'damage'})
    } else if (real === 'gear') {
      const all = jam.limit != null
      push({type: 'jam', all, leg: jam.leg})
      push({type: 'mayday', pan: true, say: 'unsafe gear, ' + (all ? 'nothing is coming down' : (jam.leg === 1 ? 'left' : 'right') + ' main is stuck up'), reply: 'gear'})
    }
  }

  function step(dt, s) {
    events.length = 0
    if (!on || over) return events
    t += dt
    if (!s.grounded) flown += dt
    if (at < 0) {
      if (kind === 'gear') {
        lowered = s.gear && !s.grounded ? lowered + dt : 0
        if (lowered > 3.7) strike(s)
      } else if (kind === 'any' || kind === 'fire') {
        if (!s.grounded && s.airborne > delay && (twin || kind === 'any' || s.agl > 220)) strike(s)
      } else if (t > delay) strike(s)
      wasGear = s.gear
      wasOn = s.engOn.slice()
      return events
    }
    if (real === 'fire') {
      const lit = sim.eng.some((e, i) => e.fire && !e.out && s.engOn[i])
      for (let i = 0; i < sim.eng.length; i++) {
        const e = sim.eng[i]
        if (e.fire && !e.out && !s.engOn[i]) {
          e.out = true
          e.burnt = 8
          if (i === bad && shut < 0) shut = t - at
          push({type: 'shutdown', engine: i, twin, after: t - at, last: sim.eng.every(g => g.out)})
        }
      }
      if (lit) {
        burn += dt
        if (t > voiceAt) { voiceAt = t + 6.5; push({type: 'voice', key: 'efire', text: 'Engine fire. Engine fire.', level: 3}) }
        const a = twin ? 40 : 95, b = twin ? 70 : 1e9, c = twin ? 100 : 150
        if (burn > a && !said.hyd && !rotary) { said.hyd = 1; hydraulics(true); push({type: 'hyd', spread: true}) }
        if (burn > b && !said.second) { said.second = 1; const o = sim.eng[1 - bad]; if (!o.out) { o.fire = true; o.limit = 0.5; push({type: 'spread', engine: 1 - bad}) } }
        if (burn > c && !said.lost) { said.lost = 1; push({type: 'lost'}) }
      }
      if (twin && !said.wrong && wasOn && wasOn[1 - bad] && !s.engOn[1 - bad] && s.engOn[bad] && !sim.eng[1 - bad].fire) { said.wrong = 1; push({type: 'wrong', engine: bad}) }
    } else if (real === 'deadstick' || real === 'auto') {
      if (wasOn && s.engOn.some((v, i) => v && !wasOn[i])) push({type: 'norelight'})
    } else if (real === 'leak') {
      if (s.fuel <= 0 && !said.dry) { said.dry = 1; push({type: 'dry'}) }
      else if (s.fuel > 0 && t > voiceAt) { voiceAt = t + 22; push({type: 'voice', key: 'eleak', text: Math.round(s.fuel / 10) * 10 + ' kilos.', level: 1}) }
    } else if (real === 'damage') {
      if (hydAt && t > hydAt) { hydAt = 0; hydraulics(true); push({type: 'hyd', spread: true}) }
      if (tailAt && t > tailAt && !s.grounded) { tailAt = 0; sim.fail.tail = true; push({type: 'bang', size: 0.6}); push({type: 'tail', spread: true}) }
      if (s.fuel <= 0 && !said.dry) { said.dry = 1; push({type: 'dry'}) }
    } else if (real === 'gear') {
      if (s.gear && !wasGear) { cycles++; lowered = 0 }
      if (s.gear && cycles && !said.cycle) {
        lowered += dt
        if (lowered > 3.7) { said.cycle = 1; push({type: 'recycled', all: jam.limit != null, leg: jam.leg}) }
      }
    }
    wasGear = s.gear
    wasOn = s.engOn.slice()
    return events
  }

  function hint(s) {
    if (!on || at < 0 || over) return ''
    if (real === 'fire') {
      const i = sim.eng.findIndex((e, k) => e.fire && !e.out && s.engOn[k])
      if (i >= 0) return (twin ? (i ? 'RIGHT' : 'LEFT') + ' ENGINE FIRE  ·  ' + (s.tap ? 'FLICK ENG ' + (i ? 'R' : 'L') + ' DOWN' : s.thumb ? 'TAP •••, THEN ' + (i ? 'R' : 'L') + ' ENG OFF' : 'PRESS ' + (i ? '.' : ',') + ' TO SHUT IT DOWN') : 'ENGINE FIRE  ·  LAND NOW, OR ' + (s.tap ? 'FLICK ENGINE DOWN' : s.thumb ? 'TAP •••, THEN ENGINE OFF' : 'PRESS I') + ' TO SHUT DOWN AND GLIDE')
    }
    if (rotary) {
      if (s.grounded || s.doomed) return ''
      if (sim.fail.tail) return s.run < 15 ? 'NO TAIL ROTOR  ·  NOSE DOWN FOR SPEED  ·  OR LEVER DOWN AND LAND IT SPINNING' : s.agl < 45 ? 'RUN IT ON  ·  HOLD ' + s.keep + ' UNTIL THE WHEELS TOUCH  ·  THEN LEVER DOWN AND BRAKE' : 'NO TAIL ROTOR  ·  STAY ABOVE ' + s.keep + '  ·  LONG FLAT APPROACH TO THE RUNWAY'
      if (sim.eng.every(e => e.out || !e.run)) return ''
      if (sim.eng.some(e => e.out)) return s.agl < 120 && s.run < 12 ? 'ONE ENGINE  ·  HOVER COSTS POWER  ·  A RUNNING LANDING IS EASIER' : sim.leak ? 'ONE ENGINE AND LEAKING  ·  STRAIGHT TO THE FIELD' : 'ONE ENGINE  ·  NO RUSH NOW  ·  FLY IT HOME AND LAND'
      if (sim.leak) return 'LEAKING FUEL  ·  FULL SPEED TO THE FIELD  ·  IF IT RUNS DRY, AUTOROTATE'
      return ''
    }
    if (s.grounded) {
      if (sim.fail.brakes < 1 && s.speed > 8) return 'WEAK BRAKES  ·  ' + (s.tap ? 'HOLD BRAKE' : s.thumb ? 'BRK ON' : 'HOLD B') + '  ·  USE THE WHOLE RUNWAY'
      return ''
    }
    if (real === 'gear' && s.agl < 260 && s.gear) return jam.limit != null ? 'BELLY LANDING  ·  SLOW AND FLAT  ·  HOLD IT OFF' : (jam.leg === 1 ? 'LEFT' : 'RIGHT') + ' MAIN IS UP  ·  HOLD THAT WING OFF THE RUNWAY'
    if (sim.eng.every(e => e.out || !e.run) && !s.doomed) return (s.fuel <= 0 ? 'OUT OF FUEL' : twin ? 'BOTH ENGINES OUT' : 'ENGINE OUT') + '  ·  BEST GLIDE ' + s.glide + '  ·  GEAR LATE'
    if (real === 'hydraulics' && s.gear && sim.gearPos > 0.05 && sim.gearPos < 0.95) return 'EMERGENCY GEAR  ·  COMING DOWN SLOWLY  ·  ' + Math.round(sim.gearPos * 100) + '%'
    return ''
  }

  return {
    plan, begin, reset, step, hint,
    force(k) { forced = k; delay = 0 },
    rig(j) { jam = j; if (kind === 'gear') sim.fail.jam = jam },
    rush(s) { burn += s },
    finish() { over = true },
    get active() { return on },
    get live() { return on && at >= 0 },
    get over() { return over },
    get kind() { return real || kind },
    get title() { return TITLES[real] || 'EMERGENCY' },
    get since() { return at < 0 ? 0 : t - at },
    get shut() { return shut },
    get burnt() { return burn },
    get engine() { return bad },
    get leg() { return on && jam && real === 'gear' && jam.leg != null ? jam.leg : -1 },
    get belly() { return on && real === 'gear' && jam.limit != null },
    get struckAt() { return at }
  }
}
