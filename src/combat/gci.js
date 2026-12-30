const COUNT = ['No', 'One', 'Two', 'Three', 'Four']
const pick = list => list[Math.random() * list.length | 0]

export function gci(set) {
  const CALL = 'Vayu 1', NAME = 'SENTINEL'
  let clock = 0, last = {}, total = 0, blind = 0, live = false
  const say = (text, extra) => set.tx(NAME, text, 'tower', extra)
  const me = (text, extra) => set.tx('VAYU 1', text, 'pilot', extra)
  const gap = (key, s) => { if (clock - (last[key] ?? -99) < s) return false; last[key] = clock; return true }
  const brg = b => String(Math.round(((b % 360) + 360) % 360 / 5) * 5 % 360).padStart(3, '0')
  const far = d => d < 1500 ? Math.max(1, Math.round(d / 100)) * 100 + ' m' : Math.round(d / 1000) + ' km'
  const lvl = h => h > 0 ? 'high' : h < 0 ? 'low' : 'level'
  const side = clockPos => clockPos >= 1 && clockPos <= 5 ? 'left' : clockPos >= 7 && clockPos <= 11 ? 'right' : pick(['left', 'right'])

  function begin(s) {
    clock = 0
    last = {}
    total = s.count
    blind = 0
    live = true
    const group = COUNT[s.count] + (s.drone ? s.count > 1 ? ' target drones' : ' target drone' : s.count > 1 ? ' bandits' : ' bandit')
    if (s.drone && s.setup !== 3) {
      say(CALL + ', Sentinel. ' + group + (s.setup === 2 ? ' behind you, ' + far(s.range) + '. Turn around and get on its tail.' : s.setup === 1 ? ' on your nose, ' + far(s.range) + '.' : ', bearing ' + brg(s.bearing) + ', ' + far(s.range) + '.') + ' It will not shoot back. Take your time. Cleared hot.')
      me('Cleared hot, ' + CALL + '.')
    } else if (s.setup === 3) {
      say(CALL + ', Sentinel. Scramble, scramble, scramble. ' + group + ' inbound, bearing ' + brg(s.bearing) + ', ' + far(s.range) + ', high. Vector ' + brg(s.bearing) + ' and climb. Buster.', {pitch: 1.12, rate: 1.16})
      me('Scrambling, ' + CALL + '.', {rate: 1.15})
    } else if (s.setup === 1) {
      say(CALL + ', Sentinel. ' + group + ' on your nose, ' + far(s.range) + ', cold. Bandit has not seen you. Cleared hot.')
      me('Tally. ' + CALL + ' is in.')
    } else if (s.setup === 2) {
      say(CALL + ', Sentinel! ' + group + ' on your six, ' + far(s.range) + '! Break! Break!', {panic: true, pitch: 1.25, rate: 1.25})
      me(CALL + ' defending!', {pitch: 1.15, rate: 1.2})
    } else {
      say(CALL + ', Sentinel. ' + group + ', bearing ' + brg(s.bearing) + ', ' + far(s.range) + ', hot. Hostile, hostile. Cleared to engage.')
      me('Cleared to engage, ' + CALL + '. Fight is on.')
    }
  }

  function event(e, s = {}) {
    if (!live) return
    if (e.type === 'fox') { if (gap('fox', 1.5)) me(e.locked ? 'Fox two.' : 'Fox two, maddog.', {rate: 1.15}) }
    else if (e.type === 'launch') {
      const t = s.threat
      set.call('missile', 'Missile. Missile.', {gap: 3, level: 3, show: 'MISSILE', hold: 2.5})
      if (gap('launch', 9)) say(CALL + ', missile launch' + (t ? ', ' + t.clock + " o'clock" : '') + '! Break ' + side(t ? t.clock : 6) + '! Flares, flares!', {panic: true, now: true, pitch: 1.3, rate: 1.32})
    } else if (e.type === 'commit') {
      say(CALL + ', bandits are committing on you. ' + far(e.range) + '. Cleared hot.', {rate: 1.12})
    } else if (e.type === 'strike') {
      if (gap('strike', 20)) say(CALL + ', bandits are over the field! The base is taking hits! Get them off us!', {panic: true, now: true, pitch: 1.28, rate: 1.26})
    } else if (e.type === 'evaded') { if (gap('evaded', 6)) say(pick(['Missile defeated. Good break.', 'It has gone ballistic. Get back in.', 'Missile trashed. Get back on the bandit.'])) }
    else if (e.type === 'trashed') { if (gap('trashed', 8)) say(pick(['Bandit flared it. Missile is trashed.', 'No joy on that shot. Reattack.'])) }
    else if (e.type === 'tag') { if (e.mine && gap('tag', 7)) me(pick(['Good hits.', 'Hits on the bandit.', 'Bandit is smoking.']), {rate: 1.12}) }
    else if (e.type === 'hurt') {
      if (gap('hurt', 10)) { me(CALL + ' is hit!', {pitch: 1.18, rate: 1.2}); say(CALL + ', check engine instruments. Say state.', {rate: 1.1}) }
    } else if (e.type === 'doom') say(CALL + ', you are on fire! Eject! Eject! Eject!', {panic: true, now: true, pitch: 1.4, rate: 1.35})
    else if (e.type === 'splash') {
      const n = total - e.left
      if (e.mine) me('Splash ' + (COUNT[n] || 'another').toLowerCase() + '!', {pitch: 1.12, rate: 1.15})
      if (e.kind === 'ground' && !e.mine) say('Bandit has flown into the ground.')
      else if (e.left > 0) say(pick(['Good kill, good kill. ', 'Confirmed, bandit is down. ']) + COUNT[e.left] + ' remaining.')
    } else if (e.type === 'clean') say(CALL + ', picture clean. Outstanding work. Recover to base at your discretion.')
    else if (e.type === 'empty') { if (gap('empty', 12)) me(e.what === 'GUN' ? CALL + ' is winchester, guns.' : 'No missiles left.') }
    else if (e.type === 'collide') say('Mid-air! Mid-air!', {panic: true, now: true, pitch: 1.3})
  }

  function update(s, dt) {
    if (!live) return
    clock += dt
    if (!s.focus) return
    if (s.focus.range > 12000) {
      if (clock > 16 && gap('braa', 24)) say(pick(['Bandits', 'Group']) + ' bearing ' + brg(s.focus.bearing) + ', ' + far(s.focus.range) + (s.grounded ? '. Expedite your departure.' : s.focus.high > 0 ? ', high.' : s.focus.high < 0 ? ', low.' : '.'))
      return
    }
    blind = s.focus.off > 1.05 ? blind + dt : 0
    if (blind > 7 && clock > 14 && gap('picture', 13) && !s.threat) {
      const c = s.focus
      say('Bandit, your ' + c.clock + " o'clock, " + far(c.range) + ', ' + lvl(c.high) + (c.clock >= 5 && c.clock <= 7 && c.range < 1800 && c.nose < 0.5 ? '. Bandit is on you, break!' : '.'), c.clock >= 5 && c.clock <= 7 && c.range < 1800 && c.nose < 0.5 ? {pitch: 1.2, rate: 1.2} : undefined)
    }
  }

  return {begin, event, update, stop() { live = false }}
}
