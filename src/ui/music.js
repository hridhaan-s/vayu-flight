const HOST = 'https://stream.radioparadise.com/'
export const STATIONS = [
  {name: 'OFF', dial: 'OFF'},
  {name: 'MAIN MIX', dial: 'MIX', url: HOST + 'mp3-128', chan: 0},
  {name: 'ROCK', dial: 'ROCK', url: HOST + 'rock-128', chan: 2},
  {name: 'MELLOW', dial: 'MELO', url: HOST + 'mellow-128', chan: 1},
  {name: 'WORLD', dial: 'WRLD', url: HOST + 'global-128', chan: 3},
  {name: 'SOUL', dial: 'SOUL', url: HOST + 'parasoul-128', chan: 13},
  {name: 'MY MUSIC', dial: 'MY'}
]
export const OWN = STATIONS.length - 1

export function jukebox(o) {
  let ctx = null, vol = null, meter = null, wave = null, station = 1, level = 0.6, live = false, ducked = false, plain = false
  let radio = null, player = null, tracks = [], at = 0, title = '', song = '', tries = 0, tuneTimer = 0, retryTimer = 0, songTimer = 0, checkTimer = 0, lastTime = -1, stuck = 0, silent = 0, turn = 0

  function graph() {
    const c = o.audio()
    if (!c || ctx === c) return !!ctx
    ctx = c
    vol = ctx.createGain()
    meter = ctx.createAnalyser()
    meter.fftSize = 512
    wave = new Uint8Array(meter.fftSize)
    vol.gain.value = 0
    vol.connect(ctx.destination)
    return true
  }

  function deck() {
    const el = new Audio()
    el.preload = 'none'
    return el
  }

  function drop() {
    clearTimeout(tuneTimer); clearTimeout(retryTimer); clearTimeout(songTimer); clearInterval(checkTimer)
    turn++
    if (!radio) return
    const old = radio
    radio = null
    old.el.onerror = null
    old.el.pause()
    old.el.removeAttribute('src')
    old.el.load()
    if (old.node) old.node.disconnect()
  }

  function halt() {
    drop()
    song = ''
    if (player) player.el.pause()
  }

  function retry() {
    drop()
    tries++
    if (tries === 2 && o.say) o.say('RADIO  ·  NO SIGNAL')
    retryTimer = setTimeout(tune, Math.min(30000, 1500 * 2 ** tries))
  }

  function tune() {
    const s = STATIONS[station]
    if (!live || !s.url) return
    drop()
    const el = deck(), r = radio = {el, node: null}
    if (!plain) {
      el.crossOrigin = 'anonymous'
      try { r.node = ctx.createMediaElementSource(el); r.node.connect(vol); r.node.connect(meter) } catch { r.node = null }
    }
    el.onerror = () => { if (radio === r) retry() }
    el.src = s.url
    loud()
    el.play().catch(e => { if (radio === r && e.name !== 'AbortError') retry() })
    lastTime = -1; stuck = 0; silent = 0
    checkTimer = setInterval(check, 1000)
    ask()
  }

  function check() {
    if (!radio) return
    const t = radio.el.currentTime
    if (t === lastTime || !t) { if (++stuck > 14) retry(); return }
    lastTime = t; stuck = 0; tries = 0
    if (!radio.node || ctx.state !== 'running') return
    meter.getByteTimeDomainData(wave)
    silent = wave.every(v => v === 128) ? silent + 1 : 0
    if (silent > 7) { plain = true; tune() }
  }

  async function ask() {
    const s = STATIONS[station], mine = turn
    if (!/^http/.test(location.protocol)) return
    let wait = 45
    try {
      const reply = await fetch('radio/now?chan=' + s.chan, {signal: AbortSignal.timeout(8000)})
      if (!reply.ok) return
      const d = await reply.json()
      if (mine !== turn) return
      const now = [d.artist, d.title].filter(Boolean).join('  ·  ')
      if (now && now !== song) { song = now; if (o.say) o.say('♪  ' + clip(now, 60)); if (o.changed) o.changed() }
      wait = Math.max(20, Math.min(300, (Number(d.time) || 45) + 6))
    } catch { if (mine !== turn) return }
    songTimer = setTimeout(ask, wait * 1000)
  }

  function file(i, announce) {
    if (!tracks.length) return
    at = (i % tracks.length + tracks.length) % tracks.length
    if (!player) {
      const el = deck()
      player = {el, node: null}
      el.onended = () => file(at + 1, true)
      el.onerror = () => { if (tracks.length > 1) setTimeout(() => file(at + 1, true), 400) }
      try { player.node = ctx.createMediaElementSource(el); player.node.connect(vol) } catch { player.node = null }
    }
    title = tracks[at].name
    player.el.src = tracks[at].url
    player.el.play().catch(() => {})
    if (announce && o.say) o.say('♪  ' + clip(title))
  }

  function begin(wait = 0) {
    if (!graph()) return
    halt()
    tries = 0
    if (station === OWN) file(at, false)
    else if (STATIONS[station].url) tuneTimer = setTimeout(tune, wait)
  }

  function set(i, quiet) {
    station = (i % STATIONS.length + STATIONS.length) % STATIONS.length
    if (live) begin(450)
    if (!quiet && o.say) o.say(station === OWN && !tracks.length ? 'MY MUSIC  ·  LOAD FILES IN SETUP' : station ? 'MUSIC  ·  ' + label() : 'MUSIC OFF')
  }

  const clip = (s, n = 26) => { s = s.replace(/\.(mp3|m4a|aac|ogg|oga|opus|wav|flac|webm)$/i, ''); return s.length > n ? s.slice(0, n - 1) + '…' : s }
  const label = () => station === OWN && tracks.length ? clip(title || tracks[at].name) : STATIONS[station].name

  function loud() {
    const v = Math.max(0, Math.min(1, vol && vol.target > 0 ? vol.target : 0))
    for (const p of [radio, player]) if (p && !p.node) { try { p.el.volume = v } catch {} }
  }

  function sync(on, speaking, hot, held) {
    const want = !!on && station > 0 && o.enabled() && graph()
    if (want !== live) {
      live = want
      if (live) begin()
      else if (ctx) halt()
    }
    if (!ctx) return
    const target = live ? level * level * (speaking ? 0.3 : 1) * (held ? 0.45 : 1) : 0
    if (Math.abs(target - (vol.target ?? -1)) > 0.001) { vol.target = target; vol.gain.setTargetAtTime(target, ctx.currentTime, speaking && !ducked ? 0.08 : 0.35); loud() }
    ducked = !!speaking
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
    next() { set(station + 1) },
    skip(n = 1) { if (station === OWN && tracks.length) file(at + n, true); else if (o.say) o.say(station ? 'LIVE RADIO  ·  ; CHANGES STATION' : 'MUSIC IS OFF') },
    get state() { return {live, plain, tries, song, time: radio ? radio.el.currentTime : 0, routed: !!(radio && radio.node), quiet: silent, volume: vol ? vol.gain.value : 0} },
    get song() { return song },
    get station() { return station },
    get dial() { return STATIONS[station].dial },
    get label() { return label() },
    get count() { return tracks.length },
    get volume() { return level },
    set volume(v) { level = Math.max(0, Math.min(1, v)) }
  }
}
