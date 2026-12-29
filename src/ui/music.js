const hz = m => 440 * 2 ** ((m - 69) / 12)
const pick = list => list[Math.random() * list.length | 0]

export const STATIONS = ['OFF', 'AUTO', 'AFTERBURN', 'THIN AIR', 'YAMAN', 'MY MUSIC']
const OWN = 5

export function jukebox(o) {
  let ctx = null, vol = null, dip = null, verb = null, echo = null, hiss = null, cur = null, timer = 0, station = 1, level = 0.6, heat = 0, ducked = false, live = false, mood = 0, calm = 99, track = 0
  let player = null, feed = null, tracks = [], at = 0, title = ''
  const strings = new Map()

  function graph() {
    const c = o.audio()
    if (!c || ctx === c) return !!ctx
    ctx = c
    vol = ctx.createGain()
    dip = ctx.createGain()
    const comp = ctx.createDynamicsCompressor()
    comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.25
    vol.gain.value = 0
    vol.connect(dip).connect(comp).connect(ctx.destination)
    const len = Math.floor(ctx.sampleRate * 2.6), imp = ctx.createBuffer(2, len, ctx.sampleRate)
    for (let ch = 0; ch < 2; ch++) {
      const d = imp.getChannelData(ch)
      let low = 0
      for (let i = 0; i < len; i++) {
        const t = i / len
        low += ((Math.random() * 2 - 1) - low) * (0.55 - 0.4 * t)
        d[i] = low * Math.pow(1 - t, 2.6) * (i < 400 ? i / 400 : 1)
      }
    }
    verb = ctx.createConvolver()
    verb.buffer = imp
    const back = ctx.createGain()
    back.gain.value = 0.5
    verb.connect(back).connect(vol)
    echo = ctx.createDelay(1.5)
    const fb = ctx.createGain(), tone = ctx.createBiquadFilter(), ret = ctx.createGain()
    tone.type = 'lowpass'; tone.frequency.value = 2600
    fb.gain.value = 0.36; ret.gain.value = 0.5
    echo.delayTime.value = 0.4
    echo.connect(tone).connect(fb).connect(echo)
    tone.connect(ret).connect(vol)
    ret.connect(verb)
    const n = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), nd = n.getChannelData(0)
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1
    hiss = n
    strings.clear()
    return true
  }

  function voice(dest, type, freq, t, dur, peak, attack = 0.006, release = 0.12, detune = 0) {
    const osc = ctx.createOscillator(), g = ctx.createGain()
    osc.type = type
    osc.frequency.value = freq
    osc.detune.value = detune
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(peak, t + attack)
    g.gain.setTargetAtTime(0, t + Math.max(attack, dur), release / 3)
    osc.connect(g).connect(dest)
    osc.start(t)
    osc.stop(t + dur + release * 2 + 0.05)
    return {osc, g}
  }

  function burst(dest, t, dur, peak, type, freq, q = 0.7) {
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
    src.buffer = hiss
    f.type = type; f.frequency.value = freq; f.Q.value = q
    g.gain.setValueAtTime(peak, t)
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur)
    src.connect(f).connect(g).connect(dest)
    src.start(t, Math.random() * 0.8)
    src.stop(t + dur + 0.02)
  }

  function string(freq, bright, damp, secs) {
    const key = Math.round(freq * 10) + ':' + bright + ':' + damp
    let b = strings.get(key)
    if (b) return b
    const sr = ctx.sampleRate, n = Math.floor(sr * secs), N = Math.max(2, Math.round(sr / freq)), line = new Float32Array(N)
    const buf = ctx.createBuffer(1, n, sr), d = buf.getChannelData(0)
    let prev = 0, mean = 0
    for (let i = 0; i < N; i++) { prev += bright * ((Math.random() * 2 - 1) - prev); line[i] = prev; mean += prev }
    mean /= N
    for (let i = 0; i < N; i++) line[i] -= mean
    let k = 0, last = 0, peak = 0
    for (let i = 0; i < n; i++) {
      const x = line[k]
      d[i] = x
      line[k] = damp * 0.5 * (x + last)
      last = x
      if (++k >= N) k = 0
      if (Math.abs(x) > peak) peak = Math.abs(x)
    }
    const fade = Math.floor(sr * 0.08)
    for (let i = 0; i < n; i++) d[i] = d[i] / (peak || 1) * (i > n - fade ? (n - i) / fade : 1)
    b = {buf, rate: freq / (sr / N)}
    strings.set(key, b)
    return b
  }

  function plucked(dest, freq, t, peak, o = {}) {
    const s = string(freq, o.bright ?? 0.6, o.damp ?? 0.996, o.secs ?? 2.6), src = ctx.createBufferSource(), g = ctx.createGain()
    src.buffer = s.buf
    if (o.from) { src.playbackRate.setValueAtTime(s.rate * o.from / freq, t); src.playbackRate.exponentialRampToValueAtTime(s.rate, t + (o.glide || 0.11)) } else src.playbackRate.value = s.rate
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(peak, t + 0.003)
    if (o.cut) g.gain.setTargetAtTime(0, t + o.cut, 0.05)
    src.connect(g).connect(dest)
    if (o.buzz) {
      const f = ctx.createBiquadFilter(), w = ctx.createGain()
      f.type = 'bandpass'; f.Q.value = 2.2
      f.frequency.setValueAtTime(o.buzz[0], t)
      f.frequency.exponentialRampToValueAtTime(o.buzz[1], t + o.buzz[2])
      w.gain.value = peak * (o.buzz[3] || 1.2)
      src.connect(f).connect(w).connect(dest)
    }
    src.start(t)
    if (o.cut) src.stop(t + o.cut + 0.4)
    return src
  }

  function bus(gain) {
    const b = ctx.createGain(), wet = ctx.createGain(), far = ctx.createGain()
    b.gain.value = gain
    wet.gain.value = 1; far.gain.value = 1
    b.connect(vol)
    wet.connect(verb)
    far.connect(echo)
    return {dry: b, wet, far}
  }

  function afterburn() {
    const beat = 60 / 112, six = beat / 4, out = bus(0.5), pump = ctx.createGain(), wide = ctx.createGain(), sky = ctx.createGain()
    pump.connect(out.dry)
    wide.gain.value = 0.22; wide.connect(out.wet)
    sky.gain.value = 0.3; sky.connect(out.far)
    const CH = [[33, [57, 60, 64, 67]], [29, [53, 57, 60, 64]], [36, [55, 60, 64, 67]], [31, [55, 59, 62, 67]]]
    const LEAD = [
      [[0, 76, 6], [6, 74, 2], [8, 72, 4], [12, 69, 4]], [[0, 72, 8], [12, 76, 2], [14, 79, 2]],
      [[0, 81, 6], [6, 79, 2], [8, 77, 4], [12, 72, 4]], [[0, 77, 8], [10, 76, 2], [12, 74, 4]],
      [[0, 76, 6], [6, 79, 2], [8, 84, 6], [14, 83, 2]], [[0, 79, 10], [12, 76, 4]],
      [[0, 74, 6], [6, 71, 2], [8, 74, 4], [12, 79, 4]], [[0, 83, 6], [6, 81, 2], [8, 79, 8]]
    ]
    const ARP = [0, 1, 2, 3, 2, 1, 2, 3, 0, 1, 2, 3, 3, 2, 1, 2]
    const PLAN = [1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 5, 5, 5, 5]
    const padTone = ctx.createBiquadFilter()
    padTone.type = 'lowpass'; padTone.frequency.value = 1300; padTone.Q.value = 0.6
    padTone.connect(pump)
    padTone.connect(wide)
    const arpTone = ctx.createBiquadFilter()
    arpTone.type = 'lowpass'; arpTone.frequency.value = 1800; arpTone.Q.value = 2
    arpTone.connect(out.dry)
    arpTone.connect(sky)
    return {
      out, len: six,
      step(t, i) {
        const s = i % 16, bar = Math.floor(i / 16), part = bar < 4 ? 0 : PLAN[(bar - 4) % PLAN.length], hot = heat > 0.45, song = bar + 4
        const ch = CH[Math.floor(song / 2) % 4], drums = hot || part !== 0 && part !== 4, snare = hot || part === 2 || part === 3 || part === 5
        if (s === 0 && bar % 2 === 0) {
          const dur = beat * 8
          for (const m of ch[1]) for (const dt of [-8, 8]) voice(padTone, 'sawtooth', hz(m), t, dur - 0.3, 0.075, 0.7, 1.4, dt)
          padTone.frequency.setTargetAtTime(part === 4 ? 3000 : hot ? 2400 : 1300 + 400 * (part % 3), t, 2.5)
          arpTone.frequency.setTargetAtTime(hot ? 3800 : part >= 2 ? 2800 : 1800, t, 2)
        }
        if (s % 4 === 0) {
          if (drums) {
            const k = voice(out.dry, 'sine', 150, t, 0.06, 0.5, 0.002, 0.3)
            burst(out.dry, t, 0.012, 0.13, 'bandpass', 2600, 0.8)
            k.osc.frequency.setValueAtTime(150, t)
            k.osc.frequency.exponentialRampToValueAtTime(46, t + 0.11)
            pump.gain.cancelScheduledValues(t)
            pump.gain.setValueAtTime(0.34, t)
            pump.gain.linearRampToValueAtTime(1, t + beat * 0.62)
          }
          if (snare && (s === 4 || s === 12)) { burst(out.dry, t, 0.17, 0.42, 'bandpass', 1900, 0.8); burst(out.wet, t, 0.12, 0.24, 'bandpass', 2400, 0.7); voice(out.dry, 'triangle', 196, t, 0.02, 0.2, 0.002, 0.16) }
        }
        if (s % 2 === 0) {
          if (part !== 0 || hot) {
            const root = ch[0] + (s === 6 || s === 14 ? 12 : 0), b = voice(ctx.createGain(), 'sawtooth', hz(root), t, six * 1.5, 1, 0.004, 0.09), f = ctx.createBiquadFilter(), g = ctx.createGain()
            f.type = 'lowpass'; f.Q.value = 5
            f.frequency.setValueAtTime(part === 4 ? 700 : 1500, t)
            f.frequency.exponentialRampToValueAtTime(260, t + 0.18)
            g.gain.value = 0.24
            b.g.disconnect()
            b.g.connect(f).connect(g).connect(pump)
            voice(pump, 'sine', hz(ch[0]), t, six * 1.5, 0.07, 0.004, 0.1)
          }
          burst(out.dry, t, 0.035, s % 4 === 2 ? 0.15 : 0.07, 'highpass', 8200)
        } else if (hot || part === 3 || part === 5) burst(out.dry, t, 0.028, 0.05, 'highpass', 9000)
        if (s === 14 && bar % 2 === 1 && drums) burst(out.dry, t, 0.24, 0.07, 'highpass', 7000)
        if (part === 0 && bar === 3 && s % 2 === 0) burst(out.dry, t, 0.1, 0.02 + s * 0.008, 'bandpass', 900 + s * 260, 1.2)
        {
          const n = ch[1][ARP[s]] + (s >= 8 && bar % 2 ? 12 : 0) + 12
          voice(arpTone, 'square', hz(n), t, six * 0.7, part < 2 ? 0.075 : 0.105, 0.004, 0.08)
        }
        if (part === 3 || part === 5) for (const [at, m, l] of LEAD[song % 8]) if (at === s) {
          const tt = t, d = l * six, a = voice(ctx.createGain(), 'sawtooth', hz(m), tt, d * 0.92, 1, 0.02, 0.2, -6), f = ctx.createBiquadFilter(), g = ctx.createGain()
          voice(a.g, 'square', hz(m), tt, d * 0.92, 0.35, 0.02, 0.2, 7)
          f.type = 'lowpass'; f.frequency.value = 2600; f.Q.value = 1.4
          g.gain.value = 0.16
          a.g.disconnect()
          a.g.connect(f).connect(g)
          g.connect(out.dry); g.connect(sky); g.connect(wide)
          a.osc.frequency.setValueAtTime(hz(m) * 0.985, tt)
          a.osc.frequency.exponentialRampToValueAtTime(hz(m), tt + 0.05)
        }
      }
    }
  }

  function thinAir() {
    const out = bus(0.85), wide = ctx.createGain(), far = ctx.createGain(), tone = ctx.createBiquadFilter()
    wide.gain.value = 0.7; wide.connect(out.wet)
    far.gain.value = 0.5; far.connect(out.far)
    tone.type = 'lowpass'; tone.frequency.value = 2200
    tone.connect(out.dry); tone.connect(wide)
    const CH = [[38, 50, 57, 61, 64, 66], [35, 47, 54, 57, 62, 64], [31, 43, 50, 59, 61, 66], [33, 45, 52, 59, 61, 66]]
    const BELL = [74, 76, 78, 81, 83, 86, 88, 90]
    let bellAt = 6
    return {
      out, len: 0.5,
      step(t, i) {
        if (i % 20 === 0) {
          const ch = CH[(i / 20) % 4]
          ch.forEach((m, k) => {
            const p = k < 2 ? 0.04 : 0.05
            voice(tone, 'sine', hz(m), t, 11.5, p, 3.2, 4.5, -4)
            voice(tone, k < 2 ? 'sine' : 'triangle', hz(m), t + 0.2, 11.5, p * 0.7, 3.6, 4.5, 5)
            if (k > 1) voice(wide, 'sine', hz(m + 12), t + 1, 9, p * 0.35, 4, 4)
          })
          tone.frequency.setTargetAtTime(1600 + Math.random() * 1800, t, 4)
        }
        if (i >= bellAt) {
          bellAt = i + 3 + Math.floor(Math.random() * 8)
          const m = pick(BELL), f = hz(m), g = ctx.createGain()
          g.gain.value = 1
          g.connect(out.dry); g.connect(far); g.connect(wide)
          voice(g, 'sine', f, t, 0.02, 0.085, 0.003, 2.6)
          voice(g, 'sine', f * 2.76, t, 0.02, 0.02, 0.003, 0.9)
          if (Math.random() < 0.35) { const g2 = ctx.createGain(); g2.gain.value = 1; g2.connect(far); g2.connect(wide); voice(g2, 'sine', hz(m + pick([-5, 2, 4, 7])), t + 0.75, 0.02, 0.06, 0.003, 2.2) }
        }
      }
    }
  }

  function yaman() {
    const eighth = 60 / 92 / 2, out = bus(0.62), room = ctx.createGain(), sym = ctx.createGain(), far = ctx.createGain()
    room.gain.value = 0.22; room.connect(out.wet)
    sym.gain.value = 0.5; sym.connect(out.wet)
    far.gain.value = 0.16; far.connect(out.far)
    const SA = 50, DRONE = [45, 50, 50, 38]
    const PH = [[-1, 2, 4, null, 2, 0, null, null], [4, 6, 9, 11, null, 9, 7, null], [6, 9, 11, 12, null, 11, 9, 7], [7, 6, 4, 2, null, 4, 2, 0], [-1, 2, 4, 6, 7, null, 6, 4], [12, 11, 9, 7, 6, 4, 2, 0], [4, null, 6, 9, null, 11, 14, 12], [11, 14, 16, 14, 12, 11, 9, 7], [0, null, null, 4, null, 2, 0, null], [7, null, 9, 7, 6, 4, null, null]]
    const KEHERWA = ['dha', 'ge', 'na', 'ti', 'na', 'ka', 'dhi', 'na']
    let phrase = null, rest = 1, lastNote = null, prevEnd = 0
    const tabla = (bol, t, soft) => {
      const k = soft ? 0.6 : 1
      if (bol === 'dha' || bol === 'ge' || bol === 'dhi') {
        const b = voice(out.dry, 'sine', 72, t, 0.1, 0.3 * k, 0.003, 0.5)
        b.osc.frequency.setValueAtTime(bol === 'ge' ? 64 : 70, t)
        b.osc.frequency.exponentialRampToValueAtTime(bol === 'ge' ? 92 : 98, t + 0.13)
        b.osc.frequency.exponentialRampToValueAtTime(78, t + 0.5)
        burst(out.dry, t, 0.02, 0.1 * k, 'lowpass', 600)
      }
      if (bol === 'dha' || bol === 'na' || bol === 'dhi') {
        const f = hz(SA + 24), long = bol === 'dhi'
        voice(out.dry, 'sine', f, t, 0.02, 0.24 * k, 0.002, long ? 0.6 : 0.26)
        voice(out.dry, 'sine', f * 2.02, t, 0.015, 0.1 * k, 0.002, 0.16)
        voice(room, 'sine', f, t, 0.02, 0.14 * k, 0.002, 0.3)
        burst(out.dry, t, 0.018, 0.16 * k, 'highpass', 3800)
      }
      if (bol === 'ti') burst(out.dry, t, 0.03, 0.13 * k, 'bandpass', 1500, 2)
      if (bol === 'ka') burst(out.dry, t, 0.045, 0.16 * k, 'lowpass', 1000)
    }
    return {
      out, len: eighth,
      step(t, i) {
        if (i % 2 === 0) {
          const m = DRONE[(i / 2) % 4]
          plucked(out.dry, hz(m), t, 0.04, {bright: 0.7, damp: 0.9988, secs: 3.6, buzz: [3000, 600, 2.2, 3.2]})
          plucked(room, hz(m), t + 0.004, 0.03, {bright: 0.7, damp: 0.9988, secs: 3.6})
        }
        if (i % 32 === 0) { voice(room, 'sine', hz(SA + 12), t, 9, 0.03, 2.5, 3); voice(room, 'sine', hz(SA + 19), t, 9, 0.02, 3, 3) }
        const s = i % 8, intro = i < 32
        if (!intro) {
          const fill = i % 64 >= 56, bol = fill && s >= 4 ? ['dha', 'ti', 'dha', 'dha'][s - 4] : KEHERWA[s]
          tabla(bol, t, false)
          if (fill && s >= 4) tabla('ti', t + eighth / 2, true)
          else if (heat > 0.5 && s % 2 === 1) tabla('ti', t + eighth / 2, true)
        }
        if (s === 0) {
          if (rest > 0) { rest--; phrase = null } else {
            const near = PH.filter(p => Math.abs(p[0] - prevEnd) <= 5)
            phrase = pick(near.length ? near : PH)
            rest = intro ? 1 : Math.random() < 0.45 ? 1 : 0
          }
        }
        if (phrase && phrase[s] != null) {
          const deg = phrase[s], f = hz(SA + 12 + deg)
          let hold = 1
          while (s + hold < 8 && phrase[s + hold] == null) hold++
          const slide = lastNote != null && Math.abs(deg - lastNote) <= 2 && deg !== lastNote && Math.random() < 0.45
          const g = ctx.createGain()
          g.gain.value = 1
          g.connect(out.dry); g.connect(sym); g.connect(far)
          plucked(g, f, t, 0.42, {bright: 0.85, damp: 0.9972, secs: 2.4, cut: hold * eighth + 0.25, from: slide ? hz(SA + 12 + lastNote) : 0, glide: 0.1, buzz: [4200, 1100, 0.55, 1.4]})
          if (hold > 1 && Math.random() < 0.5) plucked(g, f, t + eighth * 0.5, 0.14, {bright: 0.85, damp: 0.9972, secs: 2.4, cut: 0.3})
          lastNote = deg
          prevEnd = deg
        }
      }
    }
  }

  const MAKERS = [null, null, afterburn, thinAir, yaman]
  const wanted = () => station === 1 ? mood ? 2 : 3 : station

  function halt(fade = 0.5) {
    if (cur) {
      const c = cur, t = ctx.currentTime
      try { c.out.dry.gain.setTargetAtTime(0, t, fade / 3); c.out.wet.gain.setTargetAtTime(0, t, fade / 3); c.out.far.gain.setTargetAtTime(0, t, fade / 3) } catch {}
      setTimeout(() => { try { c.out.dry.disconnect(); c.out.wet.disconnect(); c.out.far.disconnect() } catch {} }, fade * 1000 + 6000)
      cur = null
    }
    if (player) player.pause()
  }

  function pump() {
    if (!cur || !ctx) return
    const now = ctx.currentTime
    if (cur.next < now - 0.25) cur.next = now + 0.06
    while (cur.next < now + 0.38) { cur.step(cur.next, cur.index++); cur.next += cur.len }
  }

  function song(i, announce) {
    if (!tracks.length) return
    at = (i % tracks.length + tracks.length) % tracks.length
    if (!player) {
      player = new Audio()
      player.preload = 'auto'
      player.onended = () => song(at + 1, true)
      player.onerror = () => { if (tracks.length > 1) setTimeout(() => song(at + 1, true), 400) }
      try { feed = ctx.createMediaElementSource(player); const g = ctx.createGain(); g.gain.value = 0.9; feed.connect(g).connect(vol) } catch { feed = null }
    }
    title = tracks[at].name
    player.src = tracks[at].url
    player.play().catch(() => {})
    if (announce && o.say) o.say('♪  ' + title)
  }

  function begin(out = 0.5, rise = 0.5) {
    if (!graph()) return
    halt(out)
    track = wanted()
    if (track === OWN) { if (tracks.length) song(at, false); return }
    const make = MAKERS[track]
    if (!make) return
    cur = make()
    cur.index = 0
    cur.next = ctx.currentTime + 0.12
    const g = cur.out.dry.gain, to = g.value
    g.setValueAtTime(0, ctx.currentTime)
    g.linearRampToValueAtTime(to, ctx.currentTime + rise)
    pump()
  }

  function set(i, quiet) {
    station = (i % STATIONS.length + STATIONS.length) % STATIONS.length
    if (live) begin()
    if (!quiet && o.say) o.say(station === OWN && !tracks.length ? 'MY MUSIC  ·  LOAD FILES IN SETUP' : 'MUSIC  ·  ' + label())
  }

  function label() {
    return station === OWN ? tracks.length ? clip(title || tracks[at].name) : 'MY MUSIC' : STATIONS[station]
  }
  const clip = s => { s = s.replace(/\.[a-z0-9]{2,5}$/i, ''); return s.length > 26 ? s.slice(0, 25) + '…' : s }

  function sync(on, speaking, hot, held, fight, dt = 0.016) {
    calm = fight ? 0 : calm + dt
    const now = fight ? 1 : calm > 14 ? 0 : mood
    const want = !!on && station > 0 && o.enabled() && graph()
    if (want !== live) {
      live = want
      mood = now
      if (live) { clearInterval(timer); timer = setInterval(pump, 90); begin() } else { clearInterval(timer); if (ctx) halt(0.3) }
    } else if (now !== mood) {
      mood = now
      if (live && station === 1 && track !== wanted()) begin(mood ? 0.9 : 4, mood ? 0.25 : 3)
    }
    if (!ctx) return
    heat += ((hot || 0) - heat) * 0.02
    const target = live ? level * level * (speaking ? 0.3 : 1) * (held ? 0.45 : 1) : 0
    if (Math.abs(target - (vol.target ?? -1)) > 0.001) { vol.target = target; vol.gain.setTargetAtTime(target, ctx.currentTime, speaking && !ducked ? 0.08 : 0.35) }
    ducked = !!speaking
    if (player && !feed) { try { player.volume = Math.min(1, target) } catch {} }
  }

  function load(files) {
    for (const t of tracks) URL.revokeObjectURL(t.url)
    tracks = [...files].filter(f => /^audio\//.test(f.type) || /\.(mp3|m4a|aac|ogg|oga|opus|wav|flac|webm)$/i.test(f.name)).map(f => ({name: f.name, url: URL.createObjectURL(f)}))
    at = 0
    title = tracks.length ? tracks[0].name : ''
    if (tracks.length) { station = OWN; if (live) begin() }
    return tracks.length
  }

  return {
    set, sync, load,
    ahead(secs) { if (cur) while (cur.next < ctx.currentTime + secs) { cur.step(cur.next, cur.index++); cur.next += cur.len } },
    next() { set(station + 1) },
    skip(n = 1) { if (station === OWN && tracks.length) { song(at + n, true) } else if (o.say) o.say(station ? 'NEXT TRACK WORKS ON MY MUSIC' : 'MUSIC IS OFF') },
    get playing() { return live ? STATIONS[track] : '' },
    get station() { return station },
    get label() { return label() },
    get count() { return tracks.length },
    get volume() { return level },
    set volume(v) { level = Math.max(0, Math.min(1, v)) }
  }
}
