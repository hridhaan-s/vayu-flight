const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'niner']
const SIDES = {L: ' left', R: ' right', C: ' centre'}

export const digits = n => String(n).split('').map(d => WORDS[+d] ?? d).join(' ')

export function spoken(text) {
  return text
    .replace(/\bRWY\b/g, 'runway')
    .replace(/\bQNH\b/g, 'Q N H')
    .replace(/\bTWR\b/g, 'tower')
    .replace(/\bSAR\b/g, 'search and rescue')
    .replace(/(\d+)\s?km\/h\b/g, (m, n) => digits(n) + ' kilometres per hour')
    .replace(/(\d+)\s?km\b/g, (m, n) => digits(n) + ' kilometres')
    .replace(/(\d+)\s?ft\b/g, (m, n) => (n % 100 || n >= 10000 ? digits(n) : (n >= 1000 ? WORDS[Math.floor(n / 1000)] + ' thousand ' : '') + (n % 1000 ? WORDS[Math.floor(n % 1000 / 100)] + ' hundred' : '')) + ' feet')
    .replace(/(\d+)\s?kt\b/g, (m, n) => digits(n) + ' knots')
    .replace(/(\d+)\s?m\b/g, (m, n) => (n % 100 || n >= 10000 ? digits(n) : (n >= 1000 ? WORDS[Math.floor(n / 1000)] + ' thousand ' : '') + (n % 1000 ? WORDS[Math.floor(n % 1000 / 100)] + ' hundred' : '')) + ' metres')
    .replace(/(\d+)([LRC])\b/g, (m, n, s) => digits(n) + SIDES[s])
    .replace(/\d+/g, n => digits(n))
    .replace(/°/g, ' degrees')
    .replace(/·/g, ',')
}

export function radio(options) {
  const synth = window.speechSynthesis || null, pack = options.pack || null
  let tower = null, pilot = null, betty = null, native = false, shared = false, queue = [], busy = false, air = null, lines = [], stamp = 0, last = {}, buffer = null, token = 0, cue = null, cabin = 0, gen = 0, wail = null, hush = -1e9

  function pick() {
    const all = synth ? synth.getVoices() : []
    const india = all.filter(v => /en[-_]IN/i.test(v.lang)), hindi = all.filter(v => /hi[-_]IN/i.test(v.lang)), brit = all.filter(v => /en[-_]GB/i.test(v.lang)), any = all.filter(v => /^en/i.test(v.lang))
    const net = list => list.find(v => !v.localService) || list[0]
    const male = list => list.find(v => /male|ravi|rishi|prabhat|hemant|daniel|george/i.test(v.name) && !/female/i.test(v.name))
    tower = male(india) || net(india) || net(hindi) || male(brit) || net(brit) || net(any) || null
    native = !!tower && /(en|hi)[-_]IN/i.test(tower.lang)
    pilot = india.find(v => v !== tower) || hindi.find(v => v !== tower) || (native ? tower : male(brit) || brit.find(v => v !== tower) || any.find(v => v !== tower) || tower)
    shared = pilot === tower
    betty = all.find(v => /^en/i.test(v.lang) && /female|zira|samantha|heera|veena|neerja/i.test(v.name)) || net(brit) || net(any) || net(india) || net(hindi) || null
  }
  if (synth) { pick(); synth.addEventListener?.('voiceschanged', pick) }

  function silence() {
    try { synth && synth.cancel() } catch {}
    if (pack) pack.stop()
    hush = performance.now()
    gen++
    cabin = 0
  }

  function say(u) {
    const wait = 80 - (performance.now() - hush)
    const go = () => { try { synth.speak(u) } catch { u.onerror && u.onerror() } }
    if (wait > 0) setTimeout(go, wait); else go()
  }

  function hiss(ctx, loud) {
    if (!buffer || buffer.sampleRate !== ctx.sampleRate) {
      buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
      const d = buffer.getChannelData(0)
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    }
    const src = ctx.createBufferSource(), band = ctx.createBiquadFilter(), gain = ctx.createGain(), t = ctx.currentTime, bed = loud ? 0.05 : 0.02
    src.buffer = buffer
    src.loop = true
    band.type = 'bandpass'
    band.frequency.value = loud ? 2300 : 1900
    band.Q.value = 0.7
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.linearRampToValueAtTime(loud ? 0.3 : 0.2, t + 0.012)
    gain.gain.exponentialRampToValueAtTime(bed, t + 0.11)
    src.connect(band).connect(gain).connect(ctx.destination)
    src.start()
    return () => {
      const now = ctx.currentTime
      gain.gain.cancelScheduledValues(now)
      gain.gain.setValueAtTime(bed, now)
      gain.gain.linearRampToValueAtTime(0.17, now + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0006, now + 0.2)
      src.stop(now + 0.24)
    }
  }

  function siren(seconds = 18) {
    const ctx = options.audio()
    if (!ctx || !options.enabled() || wail) return
    const osc = ctx.createOscillator(), sweep = ctx.createOscillator(), depth = ctx.createGain(), band = ctx.createBiquadFilter(), gain = ctx.createGain(), t = ctx.currentTime
    osc.type = 'sawtooth'
    osc.frequency.value = 640
    sweep.frequency.value = 0.34
    depth.gain.value = 230
    sweep.connect(depth).connect(osc.frequency)
    band.type = 'bandpass'
    band.frequency.value = 1050
    band.Q.value = 0.8
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(0.055, t + 0.9)
    gain.gain.setValueAtTime(0.055, t + seconds - 4)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds)
    osc.connect(band).connect(gain).connect(ctx.destination)
    osc.start(t)
    sweep.start(t)
    osc.stop(t + seconds + 0.1)
    sweep.stop(t + seconds + 0.1)
    const mine = wail = {
      stop() {
        const now = ctx.currentTime
        try { gain.gain.cancelScheduledValues(now); gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), now); gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25); osc.stop(now + 0.3); sweep.stop(now + 0.3) } catch {}
      }
    }
    osc.onended = () => { if (wail === mine) wail = null }
  }

  function done(mine, quick) {
    if (mine !== token) return
    if (air) { air(); air = null }
    busy = false
    setTimeout(() => { if (mine === token) pump() }, quick ? 140 : 420)
  }

  function pump() {
    if (busy || !queue.length) return
    const item = queue.shift(), mine = ++token, ctx = options.audio(), loud = options.enabled()
    busy = true
    for (const l of lines) l.live = false
    lines.push(item.line)
    if (lines.length > 3) lines.shift()
    item.line.live = true
    item.line.until = Infinity
    if (loud && ctx) air = hiss(ctx, item.panic)
    if (item.sfx === 'siren') siren()
    const finish = () => { item.line.until = stamp + (item.panic ? 5 : 3.2); done(mine, item.panic) }
    const voice = item.kind === 'pilot' ? pilot : tower
    const speak = () => {
      if (!loud || !synth || !voice) { setTimeout(finish, (loud ? 700 + item.say.length * 52 : 900 + item.say.length * 30) / item.rate); return }
      const u = new SpeechSynthesisUtterance(item.say)
      u.voice = voice
      u.lang = voice.lang
      u.rate = Math.min(1.9, (item.kind === 'pilot' ? 1.14 : native ? 1.06 : 1.1) * item.rate)
      u.pitch = Math.max(0.3, Math.min(1.9, (item.kind === 'pilot' ? (shared ? 0.76 : 1) : shared ? 1 : 0.92) * item.pitch))
      u.volume = 1
      let closed = false
      const close = () => { if (!closed) { closed = true; finish() } }
      u.onend = u.onerror = close
      setTimeout(close, 2500 + item.say.length * 110)
      say(u)
    }
    const who = item.line.who, cast = item.kind === 'pilot' ? who === 'VAYU 1' ? 'pilot' : 'traffic' : who === 'SENTINEL' ? 'gci' : who === 'SURVIVOR' ? 'survivor' : 'tower'
    const seq = loud && ctx && pack ? pack.plan(cast, item.say) : null
    if (seq) pack.play(ctx, cast, seq, {radio: true, rate: 1 + (item.rate - 1) * 0.35, onend: ok => { if (mine !== token) return; if (ok) finish(); else speak() }, onstop: () => { if (mine === token) finish() }})
    else speak()
  }

  function tx(who, text, kind = 'tower', extra = {}) {
    if (!options.active()) return
    const tuned = options.channel ? options.channel() : 'ALL'
    if (extra.ch && tuned !== 'ALL' && tuned !== extra.ch && !extra.panic && !extra.now) return
    if (extra.now) {
      token++
      queue = []
      busy = false
      if (air) { air(); air = null }
      silence()
    }
    const line = {who, text, until: stamp + 30, live: false, born: stamp, hot: !!extra.panic}
    queue.push({line, kind, say: extra.say || spoken(text), pitch: extra.pitch || 1, rate: extra.rate || 1, panic: !!extra.panic, sfx: extra.sfx})
    pump()
  }

  function call(key, text, o = {}) {
    const level = o.level ?? 2
    if (!options.active()) return false
    if (stamp - (last[key] ?? -99) < (o.gap ?? 5)) return false
    if (level === 0 && (busy || queue.length || cabin > 0)) return false
    last[key] = stamp
    const show = o.show ?? text
    if (show) cue = {text: show.replace(/\.$/, '').replace(/\. /g, ' · ').toUpperCase(), born: stamp, until: stamp + (o.hold || 1.8), level}
    if (!options.enabled()) return true
    const ctx = options.audio(), seq = pack && ctx ? pack.plan('betty', o.say || text) : null
    if (!seq && (!synth || !betty)) return true
    if (level === 3 || level === 2 && busy || cabin > 1) silence()
    const mine = gen
    cabin++
    let open = true
    const end = () => { if (open) { open = false; if (mine === gen) cabin = Math.max(0, cabin - 1) } }
    const speak = () => {
      if (!synth || !betty) { end(); return }
      const u = new SpeechSynthesisUtterance(o.say || text)
      u.voice = betty
      u.lang = betty.lang
      u.rate = o.rate || 1.08
      u.pitch = 1.12
      u.volume = 1
      u.onend = u.onerror = end
      say(u)
    }
    if (seq) pack.play(ctx, 'betty', seq, {rate: 1, onend: ok => { if (ok || mine !== gen) end(); else speak() }, onstop: end})
    else speak()
    setTimeout(end, 3500)
    return true
  }

  function reset() {
    token++
    queue = []
    lines = []
    busy = false
    last = {}
    cue = null
    if (air) { air(); air = null }
    if (wail) { wail.stop(); wail = null }
    silence()
    try { synth && synth.resume() } catch {}
  }

  function tick(dt) {
    stamp += dt
    lines = lines.filter(l => stamp < l.until)
    if (cue && stamp > cue.until) cue = null
    return lines
  }

  const api = {
    tx, call, reset, tick, siren,
    on(ch) { const f = Object.create(api); f.tx = (who, text, kind, extra = {}) => tx(who, text, kind, {ch, ...extra}); return f },
    warn: (key, text, gap = 5) => call(key, text, {gap, level: gap < 6 ? 3 : 2, show: ''}),
    get busy() { return busy || queue.length > 0 },
    get time() { return stamp },
    get cue() { return cue ? {text: cue.text, age: stamp - cue.born, left: cue.until - stamp, level: cue.level} : null },
    get voice() { return tower ? tower.name + ' ' + tower.lang : '' }
  }
  return api
}

const TRAFFIC = ['Baaz', 'Toofan', 'Bijli', 'Cheetah', 'Sher']
const POINTS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west']
const METRES = [[300, 'Three hundred'], [200, 'Two hundred'], [100, 'One hundred'], [60, 'Sixty. Minimums'], [30, 'Thirty'], [20, 'Twenty'], [10, 'Ten'], [5, 'Five']]
const FEET = [[2500, 'Twenty five hundred'], [1000, 'One thousand'], [500, 'Five hundred'], [400, 'Four hundred'], [300, 'Three hundred'], [200, 'Two hundred. Minimums'], [100, 'One hundred'], [50, 'Fifty'], [40, 'Forty'], [30, 'Thirty'], [20, 'Twenty'], [10, 'Ten']].map(m => [m[0] * 0.3048, m[1]])
const LEVELS = ['', 'One thousand', 'Two thousand', 'Three thousand', 'Four thousand', 'Five thousand', 'Six thousand', 'Seven thousand', 'Eight thousand', 'Nine thousand', 'Ten thousand', 'Eleven thousand', 'Twelve thousand', 'Thirteen thousand', 'Fourteen thousand', 'Fifteen thousand', 'Sixteen thousand', 'Seventeen thousand', 'Eighteen thousand']
const LEAN = {slight: 'slightly ', well: 'well '}

export function controller(set) {
  const CALL = 'Vayu 1'
  let field = null, phase = '', said = {}, clock = 0, far = 0, gap = 40, approach = 0, lastDist = 0, closing = 0, passes = 0
  let roll = null, was = null, dive = 0, flown = 0, aloft = 0, crisis = null, vec = null
  const swing = (from, to) => ((to - from) % 360 + 540) % 360 - 180
  const three = h => String(Math.round(((h % 360) + 360) % 360 / 5) * 5 % 360 || 360).padStart(3, '0')
  const high = (s, above) => { const v = s.alt - s.over + above; return s.feet ? Math.round(v * 3.28084 / 100) * 100 + ' ft' : Math.round(v / 50) * 50 + ' m' }
  const once = (key, fn) => { if (!said[key]) { said[key] = 1; fn() } }
  const wind = () => field.wind.kt < 2 ? 'wind calm' : 'wind ' + String(Math.round(field.wind.dir / 10) * 10).padStart(3, '0') + '° ' + Math.round(field.wind.kt) + ' kt'
  const cap = s => s[0].toUpperCase() + s.slice(1)
  const twr = () => (field.name + ' TWR').toUpperCase(), rad = () => (field.name + ' RADAR').toUpperCase(), par = () => (field.name + ' TALKDOWN').toUpperCase()
  const me = (text, pitch, extra) => set.tx('VAYU 1', text, 'pilot', {pitch, ...extra})
  const place = s => s.dist < 1500 ? 'on the airfield' : Math.max(1, Math.round(s.dist / 1000)) + ' km ' + POINTS[Math.round(s.bearing / 45) & 7] + ' of the field'

  function begin(next) {
    set.reset()
    field = next
    said = {}
    clock = 0
    far = 0
    approach = 0
    passes = 0
    gap = 35 + Math.random() * 30
    lastDist = 0
    closing = 0
    roll = null
    was = null
    dive = 0
    crisis = null
    vec = null
    flown = field.start === 'ground' ? 0 : 20
    if (field.quiet) { phase = 'area'; return }
    if (!field.hasField) {
      phase = 'area'
      set.tx('CONTROL', CALL + ', Control, radar contact. No traffic to affect, the area is yours.')
      return
    }
    if (field.start === 'ground' && field.taxi) {
      phase = 'taxi'
      set.tx((field.name + ' GROUND').toUpperCase(), CALL + ', ' + field.name + ' Ground. Taxi to the holding point, RWY ' + field.runway + '. Follow the yellow line. QNH 1013.')
      me('Taxi to the holding point RWY ' + field.runway + ', ' + CALL + '.')
    } else if (field.start === 'ground') {
      phase = 'lineup'
      set.tx(twr(), CALL + ', ' + field.name + ' Tower. ' + cap(wind()) + ', QNH 1013. RWY ' + field.runway + ', cleared for take-off.')
      me('Cleared for take-off RWY ' + field.runway + ', ' + CALL + '.')
    } else if (field.start === 'final') {
      phase = 'area'
      far = 99000
      set.tx(twr(), CALL + ', ' + field.name + ' Tower, continue approach RWY ' + field.runway + '. ' + cap(wind()) + '. Report three greens.')
    } else {
      phase = 'area'
      set.tx(rad(), CALL + ', ' + field.name + ' Radar, identified overhead the field. Height at your discretion.')
    }
  }

  function chatter() {
    const who = TRAFFIC[Math.random() * TRAFFIC.length | 0] + ' ' + (2 + Math.floor(Math.random() * 3)), pitch = 0.82 + Math.random() * 0.5, pick = Math.random() * 6 | 0
    const other = text => set.tx(who.toUpperCase(), text, 'pilot', {pitch})
    if (pick === 0) { other(field.name + ' Tower, ' + who + ', finals, three greens.'); set.tx(twr(), who + ', cleared to land RWY ' + field.runway + ', ' + wind() + '.') }
    else if (pick === 1) { set.tx(twr(), who + ', line up and wait RWY ' + field.runway + '.'); other('Line up and wait, ' + who + '.') }
    else if (pick === 2) { other(field.name + ' Radar, ' + who + ', airborne, passing 600 m.'); set.tx(rad(), who + ', identified. Climb 3000 m, turn right heading ' + String(30 + Math.floor(Math.random() * 33) * 10).padStart(3, '0') + '.') }
    else if (pick === 3) set.tx(twr(), 'All stations, ' + field.name + ' Tower. Bird activity reported near the runway, caution.')
    else if (pick === 4) { other(field.name + ' Radar, ' + who + ', level 6000 m, request fuel check.'); set.tx(rad(), who + ', copied. Report bingo.') }
    else { other(field.name + ' Radar, ' + who + ', request recovery.'); set.tx(rad(), who + ', roger, descend 1500 m, report field in sight.') }
  }

  function cockpit(s, dt) {
    if (s.warn === 'PULL UP') set.call('pull', 'Pull up. Pull up.', {gap: 2.4, level: 3, show: ''})
    else if (s.warn === 'STALL') set.call('stall', 'Stall. Stall.', {gap: 4, level: 3, show: ''})
    else if (s.warn === 'LOW ROTOR RPM') set.call('rotor', 'Rotor R P M. Rotor R P M.', {gap: 4, level: 3, show: ''})
    else if (s.warn === 'VORTEX RING') set.call('ring', 'Vortex ring. Fly forward.', {gap: 5, level: 3, show: ''})
    else if (s.warn === 'SINK RATE') set.call('sink', 'Sink rate. Sink rate.', {gap: 4, level: 3, show: ''})
    if (s.g > 8.6) set.call('g', 'Over G. Over G.', {gap: 8, show: 'OVER G'})
    if (s.fuel !== null && !s.grounded) {
      if (s.fuel < 0.05) set.call('dry', 'Fuel critical. Land now.', {gap: 45})
      else if (s.fuel < 0.12) set.call('bingo', 'Bingo fuel. Bingo fuel.', {gap: 90})
      else if (s.fuel < 0.25) set.call('joker', 'Joker fuel.', {gap: 600, level: 1})
    }
    if (!was) { was = {agl: s.agl, alt: s.alt, mach: s.mach, pos: s.gearPos, flaps: s.flaps, hold: s.hold}; return }
    if (s.grounded) {
      if (flown) aloft = flown
      flown = 0
      if (s.kmh < 20 && (!roll || roll.alive)) roll = {alive: false, v1: false, vr: false, rate: false, v2: false, clean: false, peak: 0, stop: false}
      else if ((!roll || roll.rate) && aloft > 8 && !s.afloat && s.throttle > 0.6 && s.accel > 0.5 && s.kmh > 60) { roll = {alive: true, v1: true, vr: false, rate: false, v2: true, clean: false, peak: s.cas, stop: false}; aloft = 0 }
      if (roll && !roll.rate) {
        const lead = s.cas + Math.max(0, s.accel) * 0.4
        roll.peak = Math.max(roll.peak, s.cas)
        if (s.throttle > 0.5 && !s.afloat) {
          if (!roll.alive && s.cas > 30) { roll.alive = true; set.call('alive', 'Airspeed alive.', {gap: 15}) }
          if (roll.alive && !roll.v1 && lead >= s.v.v1) { roll.v1 = true; set.call('v1', 'V one.', {gap: 15, show: 'V1'}) }
          if (roll.v1 && !roll.vr && lead >= s.v.vr) { roll.vr = true; set.call('vr', 'Rotate.', {gap: 15}) }
        }
        if (roll.alive && !roll.stop && !roll.vr && s.throttle < 0.2 && s.cas < roll.peak - 8 && s.cas > 14) {
          roll.stop = true
          set.call('stop', 'Stop. Stop.', {gap: 15, level: 3})
          if (field && field.hasField) { me('Tower, ' + CALL + ', aborting take-off.'); set.tx(twr(), CALL + ', roger. Vacate when able, report intentions.') }
        }
      }
    } else {
      flown += dt
      if (roll && !roll.rate) {
        if (s.vs > 2.5 && s.agl > 5) { roll.rate = roll.alive = roll.v1 = roll.vr = true; set.call('rate', s.gear && !s.fixed && !s.afloat ? 'Positive rate. Gear up.' : 'Positive rate.', {gap: 15}) }
      } else if (roll && roll.rate && !s.afloat) {
        if (!roll.v2 && s.cas >= s.v.v2) { roll.v2 = true; set.call('v2', 'V two.', {gap: 15, show: 'V2'}) }
        if (!roll.clean && s.flaps > 0 && s.cas > s.v.v2 * 1.28 && s.agl > 110) { roll.clean = true; set.call('clean', 'Flaps.', {gap: 30, show: 'FLAPS UP · F'}) }
      }
      if (s.gear && s.vs < -0.4 && flown > 8) {
        if (!s.afloat) for (const m of s.feet ? FEET : METRES) if (was.agl > m[0] && s.agl <= m[0]) { set.call('h' + m[0], m[1] + '.', {gap: 9, show: m[1].split('.')[0] + (s.feet ? '' : ' m')}); break }
        if (was.agl > 4 && s.agl <= 4 && s.throttle > 0.08 && !s.afloat) set.call('retard', 'Retard. Retard.', {gap: 12})
        if (s.agl < 300 && s.agl > 25 && s.vs < -11 && s.warn !== 'PULL UP') set.call('sink', 'Sink rate. Sink rate.', {gap: 5})
        if (s.agl < 150 && s.agl > 8 && Math.abs(s.bank) > 0.72) set.call('bank', 'Bank angle. Bank angle.', {gap: 5})
        if (s.cone && !s.afloat && s.along < -900 && s.along > -9000 && s.over < -s.along * 0.03 - 12) set.call('glide', 'Glide slope.', {gap: 7})
        if (s.agl > 6 && s.aoa > 0.3 && s.warn !== 'STALL') set.call('slow', 'Speed. Speed.', {gap: 5})
      }
      if (!s.gear && flown > 12 && s.agl < 110 && s.cas < 105 && s.vs < -1 && s.dist < 9000 && field && field.hasField) set.call('lowgear', 'Too low. Gear.', {gap: 5, level: 3})
      if (s.gear && s.gearPos > 0.9 && s.cas > 150 && flown > 5) set.call('gearspeed', 'Gear. Speed.', {gap: 12, show: 'GEAR LIMIT SPEED'})
      if (was.mach < 1 && s.mach >= 1) set.call('mach', 'Supersonic.', {gap: 20, level: 1})
      if (was.mach < 2 && s.mach >= 2) set.call('mach2', 'Mach two.', {gap: 20, level: 1})
      if (Math.abs(s.vs) > 6 && flown > 20 && !s.gear) {
        const step = s.feet ? 1524 : 1000, a = Math.floor(was.alt / step), b = Math.floor(s.alt / step)
        if (a !== b) {
          const n = Math.max(a, b) * (s.feet ? 5 : 1)
          if (n > 0 && n < LEVELS.length && (s.feet || n <= 5 || n % 5 === 0)) set.call('alt', LEVELS[n] + '.', {gap: 8, level: 0, show: LEVELS[n] + (s.feet ? ' ft' : ' m')})
        }
      }
    }
    if (was.pos < 1 && s.gearPos >= 1 && !s.grounded) set.call('down', 'Gear down. Three greens.', {gap: 3, level: 1})
    if (was.pos > 0 && s.gearPos <= 0) set.call('up', 'Gear up.', {gap: 3, level: 1})
    if (was.flaps !== s.flaps) set.call('flap' + s.flaps, ['Flaps up.', 'Flaps half.', 'Flaps full.'][s.flaps] || 'Flaps.', {gap: 1, level: 1, show: ''})
    if (was.hold !== s.hold) set.call('hold' + s.hold, s.hold ? 'Altitude hold.' : 'Hold off.', {gap: 1, level: 1})
    was.agl = s.agl
    was.alt = s.alt
    was.mach = s.mach
    was.pos = s.gearPos
    was.flaps = s.flaps
    was.hold = s.hold
  }

  function talkdown(s) {
    const km = -s.along / 1000, mark = km > 5.5 ? 6 : km > 3.5 ? 4 : km > 2.5 ? 3 : km > 1.5 ? 2 : 1, key = 'a' + approach + 'p' + mark
    if (said[key] || set.busy || km > 6.6 || km < 0.75 || km > mark + 0.6) return
    said[key] = 1
    const slope = Math.atan2(s.over, -s.along + 300) * 57.2958 - 3, off = s.across, wide = 14 + km * 7
    const glide = Math.abs(slope) < 0.4 ? 'on glidepath' : (Math.abs(slope) < 1.1 ? LEAN.slight : LEAN.well) + (slope > 0 ? 'above glidepath' : 'below glidepath')
    const line = Math.abs(off) < wide ? 'on centreline' : (Math.abs(off) < wide * 3 ? LEAN.slight : LEAN.well) + (off > 0 ? 'right of centreline, come left' : 'left of centreline, come right')
    const fix = slope < -1.1 ? ' Check height.' : slope > 1.4 ? ' Increase rate of descent.' : ''
    set.tx(par(), mark === 1 ? CALL + ', 1 km, ' + glide + ', ' + line + '. Look ahead and land.' : CALL + ', ' + mark + ' km from touchdown, ' + glide + ', ' + line + '.' + fix)
  }

  const steer = s => String(Math.round((s.bearing + 180) % 360 / 5) * 5 % 360 || 360).padStart(3, '0')
  const run = s => s.dist < 1500 ? 'overhead' : Math.max(1, Math.round(s.dist / 1000)) + ' km'

  function mayday(m, s) {
    if (!field) return
    const word = m.pan ? 'Pan-pan' : 'Mayday'
    crisis = {kind: m.reply, next: clock + 22, pan: !!m.pan, belly: false}
    vec = null
    me(word + ', ' + word + ', ' + word + '. ' + (field.hasField ? field.name + ' Tower, ' : '') + CALL + ', ' + m.say + '.', 1.06, {rate: 1.14, now: true})
    if (!field.hasField) { set.tx('CONTROL', CALL + ', Control, ' + word + ' copied. No runway near you that I know of. Squawk emergency.', 'tower', {pitch: 1.1, rate: 1.12}); return }
    phase = 'emergency'
    approach++
    const fix = 'The field is ' + run(s) + ', steer ' + steer(s) + '. ', rwy = (field.start === 'ground' ? 'The runway is yours, either direction, ' : 'RWY ' + field.runway + ' is yours, ') + wind() + '. '
    const reply = {
      fire: rwy + 'Shut down the engine that is burning, then land when ready.',
      bird: rwy + 'Land when ready.',
      deadstick: fix + 'Land in any direction, ' + wind() + '.',
      hydraulics: rwy + 'Full length is available.',
      gear: 'Recycle the gear and say what you see.',
      leak: fix + 'Straight in approved.',
      auto: fix + 'Put it down wherever you can. We will come to you.',
      tail: fix + rwy + 'Full length is available. Run it on.',
      damage: fix + rwy + 'Say when you have the field in sight.'
    }[m.reply] || rwy
    set.tx(twr(), CALL + ', ' + field.name + ' Tower, ' + word + ' copied. ' + reply, 'tower', {pitch: 1.1, rate: 1.14})
    set.tx(twr(), 'All stations, ' + field.name + ' Tower. Emergency in progress. Clear the circuit and hold. Crash crew, take position.', 'tower', {pitch: 1.08, rate: 1.12})
  }

  function guide(s) {
    const k = 'e' + approach
    if (s.cone && s.dist < 7000 && s.agl < 900 && s.vs > -30) {
      once(k + 'land', () => set.tx(twr(), CALL + ', cleared to land, ' + wind() + '. Crash crew is in position.', 'tower', {pitch: 1.06, rate: 1.08}))
      if ((s.gear || crisis.belly) && !s.dead && !field.heli) talkdown(s)
      return
    }
    if (clock < crisis.next || set.busy || s.dist < 2600 || s.agl < 120) return
    crisis.next = clock + 24 + Math.random() * 8
    const where = run(s) + ' to run, steer ' + steer(s) + '. '
    if (s.dead && field.heli) {
      const need = s.dist / Math.max(40, s.over - 40), ld = field.glide || 4
      if (need > ld * 0.95) set.tx(twr(), CALL + ', ' + where + 'You will not reach the field. Pick flat ground and put it down. We will come to you.', 'tower', {pitch: 1.14, rate: 1.14})
      else if (need > ld * 0.7) set.tx(twr(), CALL + ', ' + where + 'It is tight. Hold your speed and keep it coming.', 'tower', {pitch: 1.1, rate: 1.1})
      else set.tx(twr(), CALL + ', ' + where + 'You have the height.', 'tower', {pitch: 1.04})
    } else if (s.dead) {
      const need = s.dist / Math.max(60, s.over - 120), ld = field.glide || 9
      if (need > ld * 1.04) set.tx(twr(), CALL + ', ' + where + 'You are too low to reach the field. If that does not change, eject while you have the height.', 'tower', {pitch: 1.18, rate: 1.16})
      else if (need > ld * 0.78) set.tx(twr(), CALL + ', ' + where + 'It is tight. Hold best glide, keep the gear up until the runway is made.', 'tower', {pitch: 1.1, rate: 1.1})
      else if (need < ld * 0.36 && s.dist < 16000) set.tx(twr(), CALL + ', ' + where + 'You are high. Lose it with a turn or the airbrake.', 'tower', {pitch: 1.04})
      else set.tx(twr(), CALL + ', ' + where + 'You have the height.', 'tower', {pitch: 1.04})
    } else set.tx(twr(), CALL + ', ' + where + ['The runway is clear.', 'Crash crew is in position.', crisis.kind === 'leak' || crisis.kind === 'fire' ? 'Keep it coming.' : 'No other traffic. Take your time.'][Math.random() * 3 | 0], 'tower', {pitch: 1.04})
  }

  function lead(s) {
    if (vec.direct) return {hdg: (s.bearing + 180) % 360, above: vec.up, leg: 'direct'}
    if (vec.stage === 'out') {
      const da = -11500 - s.along, dc = vec.side * 4500 - s.across
      if (Math.hypot(da, dc) < 2200 || s.along + Math.abs(s.across) < -7500) vec.stage = 'cut'
      else return {hdg: s.course + Math.atan2(dc, da) * 57.2958, above: vec.up, leg: 'downwind'}
    }
    const bend = Math.min(4500, Math.max(1500, (s.kmh / 3.6) ** 2 / 6.87)), ahead = Math.max(Math.abs(s.across), -s.along - 9000, bend)
    return {hdg: s.course + Math.atan2(-s.across, ahead) * 57.2958, above: s.dist > 40000 ? null : vec.low, leg: Math.abs(s.across) < 350 ? 'final' : -s.along - 9000 > Math.abs(s.across) ? 'inbound' : 'base'}
  }

  function steerTo(s, dt) {
    const o = lead(s), hdg = +three(o.hdg) % 360
    vec.wait -= dt
    vec.nag -= dt
    if (vec.direct) {
      if (s.dist < (field.heli ? 1500 : 6500) && vec.wait <= 0) { set.tx(twr(), field.heli ? CALL + ', the field is below you. Land at your discretion, ' + wind() + '.' : CALL + ', the field is ' + Math.max(1, Math.round(s.dist / 1000)) + ' km ahead of you. RWY ' + field.runway + ', cleared to land, ' + wind() + '.'); vec = null; if (!field.heli) { phase = 'inbound'; approach++; said['a' + approach + 'land'] = 1 } return }
    } else if (o.leg === 'final' && s.cone && s.dist < 15000) {
      set.tx(rad(), CALL + ', ' + Math.max(1, Math.round(-s.along / 1000)) + ' km from touchdown, ' + (Math.abs(swing(s.hdg, hdg)) < 8 ? 'continue' : 'turn ' + (swing(s.hdg, hdg) > 0 ? 'right' : 'left')) + ' heading ' + three(s.course) + '. Cleared approach RWY ' + field.runway + '. Report three greens to Tower.')
      vec = null
      phase = 'inbound'
      approach++
      return
    }
    const fresh = vec.said === null, change = fresh || Math.abs(swing(vec.said, hdg)) >= 12 || vec.leg !== o.leg && o.leg !== 'final'
    if (change && vec.wait <= 0 && !set.busy) {
      const d = swing(s.hdg, hdg), level = o.above !== null && (fresh || o.above !== vec.above) ? (s.over > o.above + 120 ? ', descend ' : s.over < o.above - 120 ? ', climb ' : ', maintain ') + high(s, o.above) : ''
      const word = o.leg === 'base' && vec.leg !== 'base' ? ', base leg' : o.leg === 'downwind' && vec.leg !== 'downwind' ? ', downwind' : ''
      set.tx(rad(), CALL + ', ' + (Math.abs(d) < 8 ? 'continue' : 'turn ' + (d > 0 ? 'right' : 'left')) + ' heading ' + three(hdg) + word + level + '.')
      vec.said = hdg
      vec.leg = o.leg
      vec.above = o.above
      vec.wait = 10
      vec.nag = 32
    } else if (!fresh && vec.nag <= 0 && !set.busy && Math.abs(swing(s.hdg, vec.said)) > 40) {
      const d = swing(s.hdg, vec.said)
      set.tx(rad(), CALL + ', I say again, turn ' + (d > 0 ? 'right' : 'left') + ' heading ' + three(vec.said) + '.')
      vec.nag = 40
    }
    vec.show = vec.said === null ? null : {hdg: vec.said, alt: vec.above === null ? null : s.alt - s.over + vec.above, leg: vec.leg, km: s.dist / 1000}
  }

  function move(next, s) {
    const old = field
    if (!old) return
    set.tx(old.hasField ? rad() : 'CONTROL', CALL + ', ' + (old.hasField ? old.name + ' Radar' : 'Control') + '. Radar service ends. Contact ' + next.name + ' Radar. Good day.')
    field = {...old, ...next, hasField: true, quiet: false, start: 'over'}
    said = {}
    phase = 'area'
    vec = null
    crisis = null
    far = s.dist
    lastDist = s.dist
    closing = 0
    passes = 0
    approach++
    me(field.name + ' Radar, ' + CALL + ', with you, ' + place(s) + '.')
    set.tx(rad(), CALL + ', ' + field.name + ' Radar, identified. RWY ' + field.runway + ' in use, ' + wind() + ', QNH 1013. Call for vectors when ready.')
  }

  function point(text) {
    if (!field) return false
    me((field.hasField ? field.name + ' Radar, ' : 'Control, ') + CALL + ', ' + text.ask)
    set.tx(field.hasField ? rad() : 'CONTROL', CALL + ', ' + text.reply)
    return true
  }

  function ask(kind, s) {
    if (!field) return false
    const tower = field.hasField ? field.name + ' Tower' : 'Control', who = field.hasField ? twr() : 'CONTROL'
    if (kind === 'check') {
      me(tower + ', ' + CALL + ', radio check.')
      set.tx(who, CALL + ', ' + tower + ', ' + ['reading you five.', 'loud and clear.', 'five by five. Go ahead.'][Math.random() * 3 | 0])
      return true
    }
    if (!field.hasField || phase === 'emergency' || phase === 'lost') return false
    if (kind === 'depart' && s.grounded) {
      me(tower + ', ' + CALL + ', ready for departure.')
      set.tx(who, CALL + ', RWY ' + field.runway + ', ' + wind() + ', cleared for take-off.')
      phase = 'lineup'
      said = {}
      vec = null
      return true
    }
    if (s.grounded) return false
    if (kind === 'pass') {
      me(tower + ', ' + CALL + ', request low pass.')
      set.tx(who, CALL + ', low pass approved, RWY ' + field.runway + '. Not below 30 m.')
      passes = 0
      clock = 21
      said.pass = 1
      vec = null
      if (phase === 'inbound') phase = 'area'
      return true
    }
    if (kind === 'cancel' && vec) {
      me(field.name + ' Radar, ' + CALL + ', cancelling the approach.')
      set.tx(rad(), CALL + ', roger. The area is yours.')
      vec = null
      phase = 'area'
      return true
    }
    if (kind === 'land') {
      if (field.heli) {
        me(tower + ', ' + CALL + ', ' + place(s) + ', inbound for landing.')
        set.tx(who, CALL + ', ' + tower + '. Cleared direct to the field, steer ' + steer(s) + ', ' + run(s) + '. ' + cap(wind()) + '.')
        vec = {direct: true, up: null, low: null, stage: 'cut', side: 1, said: +steer(s) % 360, leg: 'direct', above: null, wait: 14, nag: 40, show: null}
        return true
      }
      if (s.cone && s.dist < 9000 && s.along < -2500 && s.kmh < 520 && s.over < -s.along * 0.12 + 150) {
        me(tower + ', ' + CALL + ', finals RWY ' + field.runway + ', request landing.')
        set.tx(who, CALL + ', continue approach RWY ' + field.runway + ', ' + wind() + '. Report three greens.')
        vec = null
        phase = 'inbound'
        approach++
        return true
      }
      const r = s.relief || {'-1': {out: 0, cut: 0}, 1: {out: 0, cut: 0}}, need = k => Math.max(700, Math.ceil((r[k].out + 300) / 50) * 50)
      let side = s.across < 0 ? -1 : 1
      if (need(side) > 1100 && need(-side) + 200 < need(side)) side = -side
      const low = Math.max(450, Math.ceil((r[side].cut + 250) / 50) * 50)
      if (low > 1000) {
        const up = Math.ceil((Math.max(r[side].out, r[side].cut) + 400) / 100) * 100
        me(field.name + ' Tower, ' + CALL + ', ' + place(s) + ', inbound for landing.')
        set.tx(twr(), CALL + ', ' + field.name + ' Tower. High ground all round, no radar pattern here. The field is ' + steer(s) + '°, ' + run(s) + '. Not below ' + high(s, up) + ' until you have the runway in sight. RWY ' + field.runway + ', ' + wind() + '.')
        vec = {direct: true, up, low, stage: 'cut', side, said: +steer(s) % 360, leg: 'direct', above: up, wait: 16, nag: 45, show: {hdg: +steer(s) % 360, alt: s.alt - s.over + up, leg: 'direct', km: s.dist / 1000}}
        phase = 'area'
        far = 0
        return true
      }
      vec = {direct: false, up: need(side), low, stage: s.along + Math.abs(s.across) < -6000 ? 'cut' : 'out', side, said: null, leg: '', above: null, wait: 0, nag: 0, show: null}
      const o = lead(s), hdg = +three(o.hdg) % 360, d = swing(s.hdg, hdg)
      me(field.name + ' Radar, ' + CALL + ', ' + place(s) + ', inbound for landing.')
      set.tx(rad(), CALL + ', ' + field.name + ' Radar, identified. Vectors for RWY ' + field.runway + '. ' + (Math.abs(d) < 8 ? 'Continue' : 'Turn ' + (d > 0 ? 'right' : 'left')) + ' heading ' + three(hdg) + (o.above === null ? '' : (s.over > o.above + 120 ? ', descend ' : s.over < o.above - 120 ? ', climb ' : ', maintain ') + high(s, o.above)) + '. ' + cap(wind()) + ', QNH 1013.')
      vec.said = hdg
      vec.leg = o.leg
      vec.above = o.above
      vec.wait = 16
      vec.nag = 45
      vec.show = {hdg, alt: o.above === null ? null : s.alt - s.over + o.above, leg: o.leg, km: s.dist / 1000}
      phase = 'area'
      far = 0
      return true
    }
    return false
  }

  function update(s, dt) {
    if (!field && !s.afloat) return
    clock += dt
    cockpit(s, dt)
    if (!field || !field.hasField) return
    if (vec && s.grounded) vec = null
    if (vec) steerTo(s, dt)
    closing += ((lastDist - s.dist) / Math.max(dt, 0.001) - closing) * Math.min(1, dt * 0.8)
    lastDist = s.dist
    far = Math.max(far, s.dist)
    dive = s.warn === 'PULL UP' && !s.grounded && s.vs < -22 ? dive + dt : 0
    if (dive > 0.7 && s.dist < 14000 && !said.dive) {
      said.dive = 1
      setTimeout(() => { said.dive = 0 }, 40000)
      set.tx(twr(), CALL + ', pull up! PULL UP!', 'tower', {panic: true, now: true, pitch: 1.36, rate: 1.34})
    }
    if (phase === 'taxi' && !s.grounded) phase = 'lineup'
    if (phase === 'taxi' && field.taxi()) {
      phase = 'lineup'
      set.tx(twr(), CALL + ', ' + field.name + ' Tower. ' + cap(wind()) + '. RWY ' + field.runway + ', line up, cleared for take-off.')
      me('Lining up, cleared for take-off RWY ' + field.runway + ', ' + CALL + '.')
    }
    if (phase === 'lineup' && !s.grounded && s.agl > 45) {
      phase = 'departure'
      clock = 0
      set.tx(twr(), CALL + ', airborne. Climb straight ahead, then the area is yours. Have a good sortie.')
    }
    if (phase === 'departure') {
      if (clock > 22 && s.gear && !s.fixed && s.agl > 120) once('gear', () => set.tx(twr(), CALL + ', Tower. Confirm gear up?'))
      if (s.dist > 11000) {
        phase = 'area'
        set.tx(rad(), CALL + ', ' + field.name + ' Radar, identified ' + Math.round(s.dist / 1000) + ' km ' + POINTS[Math.round(s.bearing / 45) & 7] + ' of the field, passing ' + Math.round(s.alt / 100) * 100 + ' m. The area is yours.')
      }
    }
    if (phase === 'area' && !s.grounded) {
      if (s.dist < 1700 && s.agl < 130 && s.kmh > 720 && !s.gear && passes < 2 && clock > 20) {
        passes++
        clock = 0
        set.tx(twr(), s.mach >= 1 ? CALL + ', Tower. That is every window on the base. Thank you.' : said.pass ? CALL + ', Tower. Now that was a pass. Come back any time.' : passes === 1 ? CALL + ', Tower. Nice pass. Mind the tower.' : CALL + ', Tower. Once was enough.')
        said.pass = 0
      }
      if (vec) {} else if (s.dist < 19000 && s.dist > 6000 && closing > 45 && far > 24000) {
        phase = 'inbound'
        approach++
        set.tx(rad(), CALL + ', ' + field.name + ' Radar. Field is ' + Math.round(s.dist / 1000) + ' km, RWY ' + field.runway + ' in use, ' + wind() + ', QNH 1013. Report finals with gear.')
      } else if (s.cone && s.dist < 8000 && s.agl < 900 && s.vs > -25 && s.kmh < 700) { phase = 'inbound'; approach++ }
    }
    if (phase === 'inbound' && !s.grounded) {
      const k = 'a' + approach
      if (s.cone && s.dist < 7000 && s.agl < 900 && s.vs > -25 && s.kmh < 700) {
        if (s.gear) once(k + 'land', () => { me(field.name + ' Tower, ' + CALL + (s.fixed ? ', finals.' : ', finals, three greens.')); set.tx(twr(), CALL + ', cleared to land RWY ' + field.runway + ', ' + wind() + '.') })
        else if (s.dist < 4200) once(k + 'check', () => set.tx(twr(), CALL + ', check gear.'))
        if (!s.gear && s.dist < 1500 && s.agl < 110) once(k + 'around', () => set.tx(twr(), CALL + ', go around! I say again, go around! Gear not down!', 'tower', {panic: true, pitch: 1.22, rate: 1.2}))
        if (s.gear && said[k + 'land']) talkdown(s)
      }
      if (s.dist > 14000 && closing < 0) { phase = 'area'; far = 30000 }
    }
    if (phase === 'emergency' && crisis && !s.grounded && !s.lost) guide(s)
    if (phase !== 'taxi' && phase !== 'lineup' && phase !== 'emergency' && !s.grounded && !set.busy && clock > gap && !s.tense && !vec) {
      clock = 0
      gap = 55 + Math.random() * 70
      chatter()
    }
  }

  function landed(report) {
    if (!field || !field.hasField) return
    const saved = phase === 'emergency'
    phase = 'down'
    if (saved) {
      crisis = null
      set.tx(twr(), report.belly || report.bent ? CALL + ', Tower. You are down. Get out of the aircraft, crash crew is with you now.' : report.off ? CALL + ', Tower. You are down and stopped. Stay where you are, crash crew is coming to you.' : CALL + ', Tower. You are down. Beautifully done. Shut down where you are, crash crew is alongside.', 'tower', {pitch: 1.08, rate: 1.08})
      return
    }
    const n = report.score
    set.tx(twr(), n === null ? CALL + ', Tower. Confirm you are down off the runway? Crash crew is rolling.' : n >= 90 ? CALL + ', lovely landing. Welcome back.' : n >= 75 ? CALL + ', good landing. Vacate when able.' : n >= 55 ? CALL + ', landing noted. Vacate when able.' : CALL + ', that was a firm one. Have the aircraft checked.')
  }

  function crashed(s = {}) {
    if (!field) return
    set.reset()
    phase = 'lost'
    vec = null
    const shout = (who, text, pitch, rate, sfx) => set.tx(who, text, 'tower', {panic: true, pitch, rate, sfx})
    if (!field.hasField) {
      shout('CONTROL', CALL + '! ' + CALL + ', Control!', 1.24, 1.26)
      shout('CONTROL', 'Radar contact lost! ' + CALL + ', do you read?!', 1.34, 1.3)
      shout('CONTROL', 'Any station, any station! ' + CALL + ' is down! Launch SAR, now! Now!', 1.44, 1.36)
      return
    }
    const who = twr(), mate = TRAFFIC[Math.random() * TRAFFIC.length | 0] + ' ' + (2 + Math.floor(Math.random() * 3))
    shout(who, CALL + '! ' + CALL + ', Tower!', 1.24, 1.26)
    shout(who, CALL + ', do you read?! ' + CALL + '!', 1.34, 1.32)
    shout(who, 'Crash, crash, crash! Aircraft down ' + (s.water ? 'in the water, ' : '') + (s.dist != null ? place(s) : 'near the field') + '! ' + (s.water ? 'Launch the rescue helicopter! ' : '') + 'Crash crew, scramble! Scramble! Scramble!', 1.46, 1.4, 'siren')
    set.tx(mate.toUpperCase(), 'Tower, ' + mate + '. I have smoke and fire on the ground. No chute. I say again, no chute.', 'pilot', {pitch: 0.9, rate: 0.94})
    shout(who, 'All stations, ' + field.name + ' Tower. Emergency in progress. Stay off this frequency!', 1.2, 1.16)
  }

  function ejected(stage, s = {}) {
    if (!field) return
    const who = field.hasField ? twr() : 'CONTROL', base = field.hasField ? field.name + ' Tower' : 'Control'
    const mate = said.mate || TRAFFIC[Math.random() * TRAFFIC.length | 0] + ' ' + (2 + Math.floor(Math.random() * 3)), spot = s.dist != null ? place(s) : ''
    const shout = (text, pitch, rate, sfx) => set.tx(who, text, 'tower', {panic: true, pitch, rate, sfx})
    const wing = (text, extra) => set.tx(mate.toUpperCase(), text, 'pilot', {pitch: 0.92, ...extra})
    if (stage === 'out') {
      set.reset()
      phase = 'lost'
      vec = null
      said = {}
      me('Mayday, Mayday, Mayday! ' + CALL + ' ejecting, ejecting!', 1.2, {panic: true, rate: 1.3})
      shout(CALL + ', ' + base + ', Mayday copied! Crash crew and rescue helicopter, scramble! Scramble!', 1.36, 1.32, 'siren')
    }
    said.mate = mate
    if (stage === 'chute') wing(base + ', ' + mate + '. Good chute, good chute. I have the pilot in sight, orbiting overhead.', {rate: 1.04})
    if (stage === 'jet') set.tx(who, 'All stations, the aircraft is down' + (spot ? ' ' + spot : '') + '. The pilot is out.', 'tower', {pitch: 1.1, rate: 1.1})
    if (stage === 'land') {
      wing(base + ', ' + mate + '. Pilot is down' + (spot ? ' ' + spot : '') + ', standing and waving.')
      set.tx(who, mate + ', copied. Rescue 1 is airborne. ' + CALL + ', stay with your chute.', 'tower', {pitch: 1.05})
    }
    if (stage === 'water') {
      wing(base + ', ' + mate + '. Pilot is in the water' + (spot ? ' ' + spot : '') + '. Dinghy is out.')
      shout('Rescue 1, expedite! Survivor in the water!', 1.2, 1.2)
    }
    if (stage === 'lost') {
      wing(base + ', ' + mate + '. No chute. I say again, no chute.', {pitch: 0.88, rate: 0.92})
      shout('All stations, ' + base + '. Emergency in progress. Stay off this frequency!', 1.2, 1.16)
    }
  }

  function rolling() {
    if (field && field.hasField && phase === 'down') { phase = 'lineup'; said = {} }
  }

  return {
    begin, update, landed, crashed, ejected, rolling, mayday, ask, move, point,
    quit(start) { field = null; phase = ''; roll = null; was = null; dive = 0; crisis = null; vec = null; clock = 0; aloft = 0; flown = start === 'ground' ? 0 : 20 },
    say(text, extra) { if (field) set.tx(field.hasField ? twr() : 'CONTROL', CALL + ', ' + text, 'tower', {pitch: 1.08, rate: 1.1, ...extra}) },
    radar(text, extra) { if (field) set.tx(field.hasField ? rad() : 'CONTROL', CALL + ', ' + text, 'tower', extra) },
    report(text, extra) { if (field) me((field.hasField ? field.name + ' Tower, ' : 'Control, ') + CALL + ', ' + text, 1.04, extra) },
    belly() { if (crisis) crisis.belly = true },
    get phase() { return phase },
    get vectors() { return vec ? vec.show : null },
    get busy() { return !!vec },
    get field() { return field }
  }
}
