export function rotorSound(ac, out, noise) {
  const mix = ac.createDynamicsCompressor(), level = ac.createGain()
  mix.threshold.value = -14
  mix.ratio.value = 4
  level.gain.value = 0
  mix.connect(level).connect(out)
  const pulse = n => {
    const real = new Float32Array(n + 1), imag = new Float32Array(n + 1)
    for (let i = 1; i <= n; i++) real[i] = Math.pow(1 - (i - 1) / n, 1.4)
    return ac.createPeriodicWave(real, imag)
  }
  const beat = ac.createOscillator(), thud = ac.createBiquadFilter(), thudGain = ac.createGain()
  beat.setPeriodicWave(pulse(14))
  beat.frequency.value = 21
  thud.type = 'lowpass'
  thud.frequency.value = 210
  thudGain.gain.value = 0
  beat.connect(thud).connect(thudGain).connect(mix)
  const slap = ac.createBiquadFilter(), chop = ac.createGain(), depth = ac.createGain(), slapGain = ac.createGain()
  slap.type = 'bandpass'
  slap.frequency.value = 320
  slap.Q.value = .6
  chop.gain.value = .22
  depth.gain.value = .5
  slapGain.gain.value = 0
  beat.connect(depth).connect(chop.gain)
  noise.connect(slap).connect(chop).connect(slapGain).connect(mix)
  const wash = ac.createBiquadFilter(), washGain = ac.createGain()
  wash.type = 'lowpass'
  wash.frequency.value = 520
  washGain.gain.value = 0
  noise.connect(wash).connect(washGain).connect(mix)
  const whine = [1, 1.51, 2.02].map((ratio, i) => {
    const o = ac.createOscillator(), g = ac.createGain()
    o.type = 'sine'
    g.gain.value = 0
    o.connect(g).connect(mix)
    o.start()
    return {f: o.frequency, g: g.gain, ratio, k: [.03, .014, .008][i]}
  })
  const buzz = ac.createOscillator(), buzzFilter = ac.createBiquadFilter(), buzzGain = ac.createGain()
  buzz.type = 'sawtooth'
  buzz.frequency.value = 96
  buzzFilter.type = 'lowpass'
  buzzFilter.frequency.value = 420
  buzzGain.gain.value = 0
  buzz.connect(buzzFilter).connect(buzzGain).connect(mix)
  beat.start()
  buzz.start()
  return function ({on, nr, load, rpm, view, shake, t}) {
    const now = ac.currentTime, set = (p, v, lag = .12) => p.setTargetAtTime(v, now, lag)
    set(level.gain, on ? 1 : 0, .2)
    if (!on) return
    const n = Math.max(0, Math.min(1.15, nr)), inside = view === 1, work = Math.max(0, Math.min(1.3, load)), amp = n * n
    set(beat.frequency, Math.max(.5, 20.9 * n), .05)
    set(thud.frequency, (inside ? 150 : 230) + 90 * work)
    set(thudGain.gain, amp * (.5 + .75 * work) * (inside ? .8 : 1.15))
    set(slap.frequency, 260 + 240 * work + 300 * (shake || 0))
    set(slapGain.gain, amp * (.9 + 1.5 * work + 2 * (shake || 0)) * (inside ? .55 : 1))
    set(washGain.gain, amp * (.16 + .2 * work) * (inside ? .5 : 1))
    for (const w of whine) { set(w.f, (inside ? 1700 : 2600) * w.ratio * (.35 + .65 * rpm), .2); set(w.g, w.k * Math.min(1, rpm * 1.3) * (inside ? 1.5 : 1)) }
    set(buzz.frequency, 96 * n, .05)
    set(buzzGain.gain, amp * (inside ? .02 : .05))
  }
}
