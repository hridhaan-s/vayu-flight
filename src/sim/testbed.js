import {Aircraft} from './fdm.js'
import {finish} from './specs.js'
import {atmosphere} from './atmosphere.js'

const D = Math.PI / 180, G = 9.80665
const flat = {ground: () => 0, surface: () => 0, wind: v => v.set(0, 0, 0)}
const THRUST = [1, 1.25, 1.5, .75], WING = [1, .8, 1.22]

export const RIG = [
  ['eng', 'Engine', ['Stock', '+25%', '+50%', '−25%']],
  ['load', 'Weight', ['Stock', 'Light', 'Heavy']],
  ['wing', 'Wing', ['Stock', 'Clipped', 'Extended']],
  ['tvc', 'Nozzles', ['Stock', 'Vectoring']],
  ['fbw', 'Limiter', ['On', 'Off']]
]

export function rig(stock, pick = {}) {
  const s = {...stock}, t = THRUST[pick.eng] || 1, f = WING[pick.wing] || 1
  s.dry = stock.dry * t
  s.ab = stock.ab * t
  if (pick.load === 1) { s.fuelStart = Math.round(stock.fuelMax * .35); s.payload = 0 }
  else if (pick.load === 2) { s.fuelStart = stock.fuelMax; s.payload = stock.payload + Math.round(stock.empty * .2); s.cd0 = stock.cd0 + .0045 }
  if (f !== 1) {
    s.area = stock.area * f
    s.span = stock.span * f
    s.cd0 = s.cd0 * (.55 + .45 * f) / f
    s.k = stock.k / Math.pow(f, .8)
    s.empty = Math.round(stock.empty * (1 + (f - 1) * .1))
    s.rollMax = stock.rollMax / Math.pow(f, .9)
  }
  if (pick.tvc === 1) { s.tvc = 20 * D; if (!stock.tvc) s.empty += 150 * (stock.engines || 1) }
  if (pick.fbw === 1) { s.gMax = 14; s.gMin = -5; s.alphaFree = 62 * D }
  s.rated = stock.gMax
  s.custom = RIG.some(([key]) => pick[key] > 0)
  return finish(s)
}

export const tag = pick => {
  const out = []
  if (pick.eng) out.push(['', '+25% thrust', '+50% thrust', 'Derated engine'][pick.eng])
  if (pick.load) out.push(RIG[1][2][pick.load] + ' load')
  if (pick.wing) out.push(RIG[2][2][pick.wing] + ' wing')
  if (pick.tvc) out.push('Vectoring')
  if (pick.fbw) out.push('Limiter off')
  return out.join(', ') || 'Stock airframe'
}

export function book(spec, field = 0) {
  const ac = new Aircraft(spec, flat), S = spec.area, W = spec.refMass * G, a = {}
  const at = (alt, M, n, flap) => {
    atmosphere(alt, a)
    const V = M * a.a, q = .5 * a.rho * V * V, need = n * W / (q * S)
    const al = ac.solveAlpha(need, M, flap, 1), got = ac.lift(al, M, flap, 1)
    const drag = q * S * ac.drag(al, M, 1), thrust = ac.power(M, a, 1, 1) * Math.cos(al)
    return {V, ok: got >= need * .998, spare: thrust - drag}
  }
  const climbAt = (alt, lo = .25, hi = 1.3) => {
    let best = -99
    for (let M = lo; M <= hi; M += .025) { const p = at(alt, M, 1, 0); if (p.ok) best = Math.max(best, p.V * p.spare / W) }
    return best
  }
  const turnAt = alt => {
    let best = 0, speed = 0
    for (let M = .22; M <= 1.25; M += .02) {
      const one = at(alt, M, 1, 0)
      if (!one.ok || one.spare < 0) continue
      let lo = 1, hi = spec.rated || spec.gMax
      const top = at(alt, M, hi, 0)
      if (top.ok && top.spare >= 0) lo = hi
      else for (let i = 0; i < 11; i++) { const mid = (lo + hi) / 2, p = at(alt, M, mid, 0); if (p.ok && p.spare >= 0) lo = mid; else hi = mid }
      const rate = G * Math.sqrt(Math.max(0, lo * lo - 1)) / one.V / D
      if (rate > best) { best = rate; speed = one.V }
    }
    return {rate: best, speed}
  }
  let mach = 0, machAlt = 0
  for (const alt of [8000, 9500, 11000, 12500, 14000]) {
    let top = 0
    for (let M = .7; M <= 3; M += .01) { const p = at(alt, M, 1, 0); if (!p.ok || p.spare < 0) break; top = M }
    if (top > mach) { mach = top; machAlt = alt }
  }
  let ceiling = 0
  for (let alt = 6000; alt <= 26000; alt += 250) { if (climbAt(alt, .5, 2.4) < 2.5) break; ceiling = alt }
  let clMax = 0
  const flap = spec.flapCl ? 1 : 0
  for (let al = 8 * D; al <= spec.alphaMax + .001; al += .5 * D) clMax = Math.max(clMax, ac.lift(al, .2, flap, 1))
  const stall = Math.sqrt(2 * W / (1.225 * S * clMax))
  atmosphere(field, a)
  const rho = a.rho, flapT = spec.flapCl ? .5 : 0, clRot = ac.lift(spec.alphaRot, .2, flapT, 1.08)
  const lift = Math.sqrt(2 * W / (rho * S * clRot))
  let v = 0, x = 0, t = 0
  const m = spec.refMass
  while (v < lift * 1.1 && t < 90) {
    const M = v / a.a, q = .5 * rho * v * v, nose = v > lift * .88 ? spec.alphaRot * Math.min(1, (v - lift * .88) / (lift * .1)) : 0
    const cl = ac.lift(nose, M, flapT, 1.08), cd = ac.drag(nose, M, .6) + spec.cdGear + flapT * spec.flapCd
    const push = ac.power(M, a, 1, 1) * Math.min(1, .16 + t / 3.4)
    const acc = (push - q * S * cd - .03 * Math.max(0, W - q * S * cl)) / m
    if (acc <= 0 && t > 6) { x = 0; break }
    v += Math.max(acc, 0) * .02
    x += v * .02
    t += .02
  }
  return {
    tw: spec.ab * 1000 / W, load: spec.refMass / S, roll: spec.rollMax / D, mach, machAlt, ceiling,
    climb: climbAt(0), climbField: climbAt(field), turn: turnAt(0).rate, stall, run: x, lift, turnAt, climbAt
  }
}

export function bench() {
  let r = null, live = false, t = 0, tick = 0, name = '', label = '', field = 0, sheet = null
  const hist = [], events = []

  function begin(o) {
    live = true
    t = tick = 0
    hist.length = events.length = 0
    name = o.name
    label = o.tag
    field = o.field
    sheet = book(o.spec, o.field)
    r = {custom: o.custom, t0: -1, x0: 0, z0: 0, run: 0, lift: 0, to5: 0, climb: 0, climbBook: sheet.climbField, mach: 0, kmh: 0, g: 1, aoa: 0, turn: 0, turnBook: 0, slow: 0, top: 0, off: false, limit: o.spec.rated || o.spec.gMax, post: 0}
  }

  function step(dt, s) {
    if (!live) return
    t += dt
    if (!r.said && t > (s.grounded ? 7 : 3)) { r.said = true; events.push({type: 'brief'}) }
    if (r.t0 < 0 && s.grounded && s.tas > 1.5 && s.throttle > .4 && !r.off) { r.t0 = t; r.x0 = s.x; r.z0 = s.z }
    if (r.t0 >= 0 && !r.off && !s.grounded && s.tas > 35) { r.off = true; r.run = Math.hypot(s.x - r.x0, s.z - r.z0); r.lift = s.ias; events.push({type: 'roll', run: r.run, book: sheet.run}) }
    if (r.off && !r.to5 && s.y - field >= 5000) r.to5 = t - r.t0
    if (s.grounded) return
    if (s.mach > r.mach && Math.abs(s.vs) < 14) { r.mach = s.mach; r.kmh = s.tas * 3.6 }
    if (s.g > r.g) r.g = s.g
    if (s.g > r.limit + 1.2) r.hot = Math.max(r.hot || 0, s.g)
    else if (r.hot && s.g < r.limit - 2) { events.push({type: 'over', g: r.hot, limit: r.limit}); r.hot = 0 }
    if (s.aoa > r.aoa && s.tas > 30) r.aoa = s.aoa
    if (s.aoa > 52 * D && s.tas > 30) r.post = Math.max(r.post, s.aoa)
    else if (r.post && s.aoa < 24 * D) { events.push({type: 'cobra', peak: r.post}); r.cobra = Math.max(r.cobra || 0, r.post); r.post = 0 }
    if (s.y > r.top) r.top = s.y
    tick += dt
    if (tick < .25) return
    tick = 0
    hist.push([t, s.yaw, s.y, s.tas, s.ias, s.vs])
    if (hist.length > 40) hist.shift()
    const n = hist.length, now = hist[n - 1]
    if (n >= 17) {
      const a = hist[n - 17], rate = (now[2] - a[2]) / (now[0] - a[0])
      if (rate > r.climb && now[3] > a[3] * .96) { r.climb = rate; r.climbBook = sheet.climbAt(Math.max(0, (now[2] + a[2]) / 2)) }
    }
    if (n >= 25) {
      const a = hist[n - 25]
      let turned = 0
      for (let i = n - 24; i < n; i++) turned += Math.atan2(Math.sin(hist[i][1] - hist[i - 1][1]), Math.cos(hist[i][1] - hist[i - 1][1]))
      const rate = Math.abs(turned) / (now[0] - a[0]) / D
      if (Math.abs(now[2] - a[2]) < 150 && now[3] > a[3] * .95 && rate > r.turn && rate > 2) { r.turn = rate; r.turnBook = sheet.turnAt(Math.max(0, now[2])).rate }
    }
    if (n >= 9 && s.agl > 60) {
      let slow = 0, steady = true
      for (let i = n - 9; i < n; i++) { slow = Math.max(slow, hist[i][4]); if (Math.abs(hist[i][5]) > 2.6) steady = false }
      if (steady && (!r.slow || slow < r.slow)) r.slow = slow
    }
    if (!r.all && r.run && r.climb > 5 && r.mach > .3 && r.turn && r.slow && r.slow < sheet.stall * 1.7) { r.all = true; events.push({type: 'done'}) }
  }

  const clock = v => { v = Math.round(v); return Math.floor(v / 60) + ':' + String(v % 60).padStart(2, '0') }

  function lines() {
    if (!live) return null
    return [
      ['Take-off roll', 'T/O roll', r.run ? Math.round(r.run) + ' m' : '', sheet.run ? Math.round(sheet.run) + ' m' : '', r.run && sheet.run ? r.run <= sheet.run * 1.25 : null],
      ['Best climb', 'Climb', r.climb > 5 ? Math.round(r.climb) + ' m/s' : '', Math.round(Math.max(0, r.climbBook)) + ' m/s', r.climb > 5 ? r.climb >= r.climbBook * .8 : null],
      ['Top speed, level', 'Top speed', r.mach > .3 ? 'M ' + r.mach.toFixed(2) : '', 'M ' + sheet.mach.toFixed(2), r.mach > .3 ? r.mach >= sheet.mach * .9 : null],
      ['Peak g', 'Peak g', r.g > 1.5 ? r.g.toFixed(1) : '', r.limit.toFixed(1), r.g > 1.5 ? r.g <= r.limit + .6 : null],
      ['Sustained turn', 'Turn', r.turn ? r.turn.toFixed(1) + '°/s' : '', (r.turnBook || sheet.turn).toFixed(1) + '°/s', r.turn ? r.turn >= r.turnBook * .85 : null],
      ['Slowest level', 'Slowest', r.slow && r.slow < sheet.stall * 1.7 ? Math.round(r.slow * 3.6) + ' km/h' : '', Math.round(sheet.stall * 3.6) + ' km/h', r.slow && r.slow < sheet.stall * 1.7 ? r.slow <= sheet.stall * 1.15 : null]
    ]
  }

  function report(land) {
    const rows = []
    for (const [title, , value, target, good] of lines()) if (value && !(title === 'Top speed, level' && r.mach < .6)) rows.push([title, value + '  ·  book ' + target, good === false ? 1 : 0])
    if (r.g > r.limit + .6) { const row = rows.find(x => x[0] === 'Peak g'); if (row) row[2] = 2 }
    if (r.to5) rows.splice(Math.min(2, rows.length), 0, ['Brakes off to 5,000 m', clock(r.to5), 0])
    if (r.top - field > 9000) rows.push(['Highest', Math.round(r.top / 10) * 10 + ' m  ·  book ' + sheet.ceiling + ' m', 0])
    if (r.aoa > 40 * D) rows.push(['Peak angle of attack', Math.round(r.aoa / D) + '°' + (r.cobra ? '  ·  cobra flown' : ''), 0])
    if (land && land.hull < 100) rows.push(['Airframe', 'Overstressed  ·  ' + Math.max(0, Math.round(land.hull)) + '% left', 2])
    if (land && land.rows) { const roll = land.rows.find(x => /roll/i.test(x[0])); if (roll) rows.push(['Landing roll', roll[1], roll[2]]) }
    if (!rows.length) rows.push(['Test points flown', 'None', 1])
    return {title: 'TEST FLIGHT  ·  ' + name.toUpperCase(), score: null, grade: label, rows: rows.slice(0, 9), keep: 60, done: true, belly: land && land.belly, stayed: land && land.stayed}
  }

  return {begin, step, lines, report, events, stop() { live = false }, get live() { return live }, get data() { return r }, get sheet() { return sheet }}
}
