import {Vector3} from 'three'

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'niner']
const digits = n => String(Math.max(0, Math.round(n))).split('').map(c => WORDS[+c]).join(' ')
const CALL = 'Vayu 1'

export function afloat(o) {
  let ship = null, sim = null, spec = null, heli = false, stage = '', t = 0, hold = 0, pass = null, bolters = 0, waved = -9, trapped = null, spoke = -9, steady = -9, wod = 0, away = 0, lens = null, range = 0, hookAt = 0, ax = 0, az = 0, greeted = false, final = false, trend = 0, prior = 0, seen = -9
  const v = {x: 0, z: 0}, tug = new Vector3()
  const say = (who, text, extra) => o.say(who, text, 'tower', extra)
  const knots = () => digits(wod * 1.944)

  function fix(pos) {
    ship.local(pos.x, pos.z, v)
    const l = ship.lane, rx = v.x - l.x, rz = v.z - l.z
    return {along: rx * l.dx + rz * l.dz, across: rx * Math.cos(ship.cant) - rz * Math.sin(ship.cant), lx: v.x, lz: v.z}
  }

  function bolter(out) {
    bolters++
    pass = null
    trapped = null
    sim.tug = null
    ship.cable(-1)
    stage = 'air'
    say('LSO', 'Bolter! Bolter! Bolter!', {panic: true, now: true})
    out.push({type: 'note', text: 'BOLTER  ·  FULL POWER  ·  GO AROUND', secs: 6})
  }

  function verdict() {
    const p = trapped, n = Math.max(1, p.n), glide = clamp(1 - (p.ball / n - .18) / .9, 0, 1), line = clamp(1 - (p.line / n - .15) / .9, 0, 1), soft = clamp(1 - (p.sink - 3.6) / 3.4, 0, 1)
    let score = Math.round(44 * glide + 26 * line + 10 * soft + [8, 20, 13][p.wire]) - bolters * 6
    if (p.waved) score -= 30
    if (sim.damaged) score = Math.min(score, 30)
    score = clamp(score, 0, 100)
    const word = sim.damaged ? 'Cut pass' : p.waved ? 'Landed on a wave off' : score >= 88 ? 'OK pass' : score >= 72 ? 'Fair pass' : score >= 50 ? 'No grade' : 'Cut pass'
    return {score, word, glide, line, soft}
  }

  return {
    get live() { return !!stage },
    get stage() { return stage },
    get lens() { return lens },
    get range() { return range },
    get bolters() { return bolters },
    get hud() {
      if (stage === 'spot') return {text: 'DECK LAUNCH  ·  WIND OVER DECK ' + Math.round(wod * 1.944) + ' KT', sub: hold > 0 ? 'CHOCKS DOWN IN ' + Math.max(0, 1.3 - hold).toFixed(1) : 'FULL AFTERBURNER TO GO', prog: hold > 0 ? hold / 1.3 : null}
      if (stage === 'hook' || stage === 'wire') return {text: 'WIRE ' + (trapped.wire + 1), sub: 'HOLD ON'}
      if (stage === 'stop') return {text: 'TRAPPED  ·  WIRE ' + (trapped.wire + 1), sub: 'THROTTLE TO IDLE'}
      if (stage === 'air' && waved > t) return {text: 'WAVE OFF', sub: 'FULL POWER  ·  GO AROUND'}
      return null
    },
    begin(cfg) {
      ship = cfg.ship; sim = cfg.sim; spec = cfg.spec; heli = !!cfg.heli; wod = cfg.wind + ship.speed
      t = 0; hold = 0; pass = null; bolters = 0; waved = spoke = steady = -9; trapped = null; away = 0; lens = null; greeted = false; final = cfg.start !== 'ground'
      const l = ship.lane, sin = Math.sin(ship.heading), cos = Math.cos(ship.heading)
      ax = l.dx * cos - l.dz * sin
      az = l.dx * sin + l.dz * cos
      stage = final ? 'air' : heli ? 'pad' : 'spot'
      ship.shield(stage === 'spot')
      ship.lens(0)
      ship.cable(-1)
      sim.tug = null
      if (stage === 'spot') say('FLYCO', CALL + ', Flyco. Wind over the deck ' + knots() + ' knots. Run them up when ready.')
      else if (stage === 'pad') say('FLYCO', CALL + ', Flyco. Wind over the deck ' + knots() + ' knots. Clear to lift.')
      else if (cfg.circuit) say('FLYCO', CALL + ', Flyco. Signal Charlie. Left hand circuit, ' + knots() + ' knots over the deck.')
      else say('FLYCO', CALL + ', Flyco. Mother is steady into wind, ' + knots() + ' knots over the deck. Continue.')
    },
    reset() { if (sim) sim.tug = null; stage = ''; lens = null; trapped = null; pass = null },
    step(dt, s) {
      const out = []
      if (!stage) return out
      t += dt
      const f = fix(s.pos), l = ship.lane, wheel = s.pos.y - s.ride - ship.height, dist = l.aim - f.along
      const rvx = s.vel.x - ship.vx, rvz = s.vel.z - ship.vz, rel = Math.hypot(rvx, rvz), closing = rvx * ax + rvz * az
      range = Math.hypot(s.pos.x - ship.x, s.pos.z - ship.z)
      lens = null
      if (stage === 'spot') {
        sim.chock = true
        hold = sim.rpm > .97 && sim.ab > .7 ? hold + dt : Math.max(0, hold - dt * 2)
        if (hold > 1.3) { sim.chock = false; stage = 'run'; out.push({type: 'note', text: 'CHOCKS DOWN  ·  GO', secs: 3}) }
      } else if (stage === 'run') {
        if (!s.grounded && f.lz < -112) { stage = 'air'; away = t }
      } else if (stage === 'pad') {
        if (!s.grounded && wheel > 3) { stage = 'air'; away = t }
      } else if (stage === 'air') {
        if (away && !greeted && t - away > 3 && wheel > 8) { greeted = true; ship.shield(false); if (!heli) say('FLYCO', CALL + ', airborne. Good launch.') }
        const groove = f.along < -25 && f.along > -4200 && Math.abs(f.across) < 70 - f.along * .5 && wheel < 520 && closing > (heli ? 2 : 8)
        if (groove && !heli) {
          const ball = clamp((Math.atan2(wheel, dist) - l.slope) * 57.3 / .85, -2.4, 2.4), line = clamp(Math.atan2(f.across, dist + 80) * 57.3 / 2.2, -2.4, 2.4)
          if (dist < 3000) { lens = {ball, line, range: dist, off: waved > t, lined: closing > rel * .82}; ship.lens(ball) }
          if (!pass && f.along < -650 && f.along > -1500 && s.gear && closing > rel * .82) { pass = {at: t, said: 0, n: 0, ball: 0, line: 0, waved: false}; say('LSO', CALL + ', three quarter mile. Call the ball.') }
          if (pass && pass.said === 0 && t - pass.at > 2.4) { pass.said = 1; o.say('VAYU 1', CALL + ', ball, ' + digits(s.fuel / 1000) + ' point ' + digits(s.fuel / 100 % 10 | 0) + '.', 'pilot') }
          if (pass && pass.said === 1 && t - pass.at > 4.8) { pass.said = 2; spoke = t; say('LSO', 'Roger ball, ' + knots() + ' knots down the angle.') }
          if (!s.gear && f.along > -1500 && f.along < -480 && t - spoke > 4) { spoke = t; say('LSO', CALL + ', check your gear.') }
          if (pass && f.along > -800) { pass.n++; pass.ball += Math.abs(ball); pass.line += Math.abs(line) }
          if (t - seen > .4) { trend = t - seen < 1 ? (ball - prior) / (t - seen) : 0; prior = ball; seen = t }
          if (pass && pass.said === 2 && !pass.settle && f.along > -380 && f.along < -60 && ball < -.1 && ball > -1.2 && trend < -.09 && waved < t) { pass.settle = true; spoke = t; say('LSO', 'A little power.', {now: true}) }
          if (pass && pass.said === 2 && f.along > -1100 && f.along < -50 && t - spoke > 2.3 && waved < t) {
            const text = ball < -1.2 ? 'Power. Power!' : ball < -.55 ? 'You are low.' : ball > 1.2 ? 'You are high. Ease it down.' : line > .9 ? 'Come left for line up.' : line < -.9 ? 'Come right for line up.' : ball > .55 ? 'A little high.' : t - steady > 6 ? 'On glidepath.' : ''
            if (text) { say('LSO', text, ball < -1.2 ? {panic: true} : {}); spoke = t; if (ball > -.55 && ball < .55 && Math.abs(line) < .9) steady = t }
          }
          if (f.along > -420 && f.along < -70 && waved < t - 10 && (ball < -2 || Math.abs(line) > 2.1 || !s.gear)) {
            waved = t + 9
            if (pass) pass.waved = true
            say('LSO', 'Wave off! Wave off!' + (s.gear ? '' : ' Gear!'), {panic: true, now: true})
            out.push({type: 'note', text: 'WAVE OFF  ·  FULL POWER  ·  GO AROUND', secs: 6})
          }
        }
        if (pass && !s.grounded && (f.along > l.length + 150 || f.along < -2800 || wheel > 450)) pass = null
      } else if (stage === 'hook') {
        if (ship.deck(s.pos.x, s.pos.z) === null || f.along > l.length) bolter(out)
        else if (f.along - spec.length * .32 >= hookAt) {
          if (wheel < 1.3) { stage = 'wire'; trapped.t0 = t; trapped.v0 = rel; trapped.a = clamp(rel * rel / 168, 9, 38); trapped.kmh = rel * 3.6; out.push({type: 'trap', wire: trapped.wire}) }
          else { const next = l.wires.findIndex(w => w > hookAt + .1); if (next < 0) bolter(out); else { hookAt = l.wires[next]; trapped.wire = next } }
        }
      } else if (stage === 'wire') {
        ship.cable(trapped.wire, f.lx - l.dx * spec.length * .32, f.lz - l.dz * spec.length * .32)
        if (rel > 1.1) {
          const want = Math.max(0, trapped.v0 - trapped.a * (t - trapped.t0)), pull = sim.mass * clamp(trapped.a + 6 * (rel - want), 0, 70) * Math.min(1, (t - trapped.t0) / .2)
          sim.tug = tug.set(-rvx / rel * pull, 0, -rvz / rel * pull)
        } else {
          sim.tug = null
          sim.chock = true
          stage = 'stop'
          const g = verdict()
          say('LSO', (g.word === 'OK pass' ? 'O K, ' : g.word === 'Fair pass' ? 'Fair, ' : g.word === 'No grade' ? 'No grade, ' : g.word === 'Cut pass' ? 'Cut pass, ' : 'That was a wave off. ') + ['one', 'two', 'three'][trapped.wire] + ' wire.')
          say('FLYCO', CALL + ', welcome aboard.' + (bolters ? ' Eventually.' : ''))
          out.push({type: 'card'})
        }
      } else if (stage === 'stop') sim.chock = true
      return out
    },
    touch(e, s) {
      if (stage !== 'air' || heli || ship.deck(s.pos.x, s.pos.z) === null) return null
      const f = fix(s.pos), l = ship.lane, hook = f.along - spec.length * .32, out = []
      if (Math.hypot(s.vel.x - ship.vx, s.vel.z - ship.vz) < 22) return null
      const wire = Math.abs(f.across) > l.half + .5 || !s.gear ? -1 : l.wires.findIndex(w => w > hook - .5)
      trapped = pass || {n: 0, ball: 0, line: 0, waved: false}
      trapped.sink = e.sink; trapped.at = f.along; trapped.across = f.across; trapped.wire = wire
      if (waved > t) trapped.waved = true
      if (wire < 0) bolter(out)
      else { stage = 'hook'; hookAt = l.wires[wire] }
      return out
    },
    landed(score) { if (stage && ship.deck(sim.pos.x, sim.pos.z) !== null) say('FLYCO', CALL + ', on deck. ' + (score >= 90 ? 'Nicely done.' : score >= 60 ? 'Chocks and lashings coming in.' : 'We felt that one up here.')) },
    down(kind, s) {
      if (!stage) return
      const on = ship.deck(s.pos.x, s.pos.z) !== null
      stage = ''
      sim.tug = null
      if (kind === 'eject') say('FLYCO', 'All stations, pilot is out, good chute. Plane guard is on the way.', {panic: true, now: true, pitch: 1.08})
      else if (kind === 'ramp') say('FLYCO', 'Ramp strike! Ramp strike! Crash crew to the round down!', {panic: true, now: true, pitch: 1.12, rate: 1.12})
      else if (on) say('FLYCO', 'Crash on deck! Crash on deck! Fire party to the flight deck!', {panic: true, now: true, pitch: 1.12, rate: 1.12})
      else say('FLYCO', 'Aircraft in the water! Plane guard, go, go!', {panic: true, now: true, pitch: 1.12, rate: 1.12})
    },
    report() {
      const p = trapped, g = verdict(), q = x => x > .75 ? 0 : x > .4 ? 1 : 2
      return {
        title: 'ARRESTED LANDING  ·  ' + spec.name.toUpperCase(), score: g.score, grade: g.word + '  ·  ' + ['one', 'two', 'three'][p.wire] + ' wire', bad: g.score < 50, stayed: true, keep: true,
        rows: [
          ['Wire', ['One. Short, the ramp was close', 'Two. The target wire', 'Three. Long, but aboard'][p.wire], [1, 0, 1][p.wire]],
          ['Glideslope', p.n ? g.glide > .75 ? 'On the ball' : g.glide > .4 ? 'Wandered' : 'All over the lens' : 'Not flown', p.n ? q(g.glide) : 1],
          ['Line-up', p.n ? g.line > .75 ? 'On centreline' : g.line > .4 ? 'Drifting' : 'Chased it' : 'Not flown', p.n ? q(g.line) : 1],
          ['Sink rate', p.sink.toFixed(1) + ' m/s', q(g.soft)],
          ['Speed over the deck', Math.round(p.kmh) + ' km/h', 0],
          ['Bolters', String(bolters), bolters ? 1 : 0]
        ]
      }
    }
  }
}
