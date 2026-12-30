const GREEN = '#58ff86', AMBER = '#ffb545', RED = '#ff5d3f', MINT = '#8dffb8', SOFT = 'rgba(141,255,184,.72)', RAD = Math.PI / 180
const SHAPES = {
  0: '01 10 30 41 45 36 16 05 01', 1: '11 20 26|16 36', 2: '01 10 30 41 42 06 46', 3: '01 10 30 41 42 33 13|33 44 45 36 16 05', 4: '36 30 04 44',
  5: '40 00 03 12 32 43 45 36 16 05', 6: '41 30 10 01 05 16 36 45 44 33 13 04', 7: '00 40 41 16', 8: '13 02 01 10 30 41 42 33 13 04 05 16 36 45 44 33', 9: '05 16 36 45 41 30 10 01 02 13 33 42',
  A: '06 02 20 42 46|04 44', B: '03 33 44 45 36 06 00 30 41 42 33', C: '41 30 10 01 05 16 36 45', D: '00 06 26 44 42 20 00', E: '40 00 06 46|03 33', F: '40 00 06|03 33', G: '41 30 10 01 05 16 36 45 43 23',
  H: '00 06|40 46|03 43', I: '10 30|20 26|16 36', J: '40 45 36 16 05', K: '00 06|40 03 46', L: '00 06 46', M: '06 00 23 40 46', N: '06 00 46 40', O: '01 10 30 41 45 36 16 05 01',
  P: '06 00 30 41 42 33 03', Q: '01 10 30 41 45 36 16 05 01|24 46', R: '06 00 30 41 42 33 03|23 46', S: '41 30 10 01 02 13 33 44 45 36 16 05', T: '00 40|20 26', U: '00 05 16 36 45 40', V: '00 26 40',
  W: '00 16 23 36 40', X: '00 46|40 06', Y: '00 23 40|23 26', Z: '00 40 06 46', '-': '13 33', '−': '13 33', '–': '13 33', '+': '03 43|21 25', '.': '26 26', ',': '25 17', ':': '22 22|25 25', '/': '06 40',
  "'": '20 22', '’': '20 22', '°': '10 30 32 12 10', '·': '23 23', '•': '23 23', '×': '12 34|32 14', '%': '06 40|01 01|45 45', '(': '30 21 25 36', ')': '10 21 25 16', '›': '11 33 15', '‹': '31 13 35',
  '>': '11 33 15', '<': '31 13 35', '∞': '23 12 03 14 23 32 43 34 23', 'Α': '42 24 15 04 03 12 23 45', '=': '02 42|04 44', '!': '20 24|26 26', '?': '01 10 30 41 42 23 24|26 26', '…': '06 06|26 26|46 46'
}
const GLYPHS = {}
for (const k in SHAPES) GLYPHS[k] = SHAPES[k].split('|').map(run => run.split(' ').map(p => [+p[0], +p[1]]))
const PITCH = 5.9, SLIM = .8

export function createHud(c) {
  let size = 1, lum = 1, span = 1366, clock = 0
  let m = [1, 0, 0, 1, 0, 0]
  let pen = {col: GREEN, a: 1, w: 1.5, dash: ''}
  const layers = new Map(), stack = [], shown = {}, letters = new Map()

  const ink = (col = GREEN, a = 1, w = 1.5, dash = '') => { pen = {col, a, w, dash} }
  const layer = () => {
    const a = Math.round(Math.max(0, Math.min(1, pen.a)) * 10) / 10, key = pen.col + a + '|' + pen.w + '|' + pen.dash
    let l = layers.get(key)
    if (!l) layers.set(key, l = {...pen, a, path: new Path2D()})
    return l.path
  }
  const at = (x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]
  const push = (x, y, turn = 0) => {
    stack.push(m)
    const p = at(x, y), k = Math.cos(turn), s = Math.sin(turn)
    m = [m[0] * k + m[2] * s, m[1] * k + m[3] * s, m[2] * k - m[0] * s, m[3] * k - m[1] * s, p[0], p[1]]
  }
  const pop = () => { m = stack.pop() }
  const line = (...v) => {
    const path = layer()
    for (let i = 0; i < v.length; i += 2) { const p = at(v[i], v[i + 1]); i ? path.lineTo(p[0], p[1]) : path.moveTo(p[0], p[1]) }
  }
  const loop = (...v) => line(...v, v[0], v[1])
  const ring = (x, y, r, from = 0, to = Math.PI * 2) => {
    const path = layer(), p = at(x, y), turn = Math.atan2(m[1], m[0])
    path.moveTo(p[0] + Math.cos(from + turn) * r, p[1] + Math.sin(from + turn) * r)
    path.arc(p[0], p[1], r, from + turn, to + turn)
  }
  const dot = (x, y) => line(x, y, x, y)

  function spell(text) {
    let row = letters.get(text)
    if (row) return row
    row = [...text.replace(/ *· */g, '  ').replace(/ {2,}/g, '  ').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase()].map(k => GLYPHS[k] || null)
    if (letters.size > 400) letters.clear()
    letters.set(text, row)
    return row
  }

  function txt(text, x, y, px = 15, align = 'center', col = pen.col) {
    const row = spell(String(text)), was = pen, path = (pen = {...pen, col, dash: ''}, layer())
    let u = px * size * .68 / 6
    const units = row.length * PITCH - 1.9
    if (units * u * SLIM > span * .94) u = span * .94 / units / SLIM
    const wide = units * u * SLIM
    let left = align === 'center' ? x - wide / 2 : align === 'right' ? x - wide : x
    for (const g of row) {
      if (g) for (const run of g) for (let i = 0; i < run.length; i++) {
        const p = at(left + run[i][0] * u * SLIM, y + (run[i][1] - 6) * u)
        i ? path.lineTo(p[0], p[1]) : path.moveTo(p[0], p[1])
      }
      left += PITCH * u * SLIM
    }
    pen = was
    return wide
  }

  function flush() {
    c.lineCap = c.lineJoin = 'round'
    const all = [...layers.values()]
    for (const l of all) {
      c.setLineDash(l.dash ? l.dash.split(' ').map(Number) : [])
      c.globalAlpha = .3 * l.a * lum
      c.strokeStyle = '#00140a'
      c.lineWidth = l.w + 2.4
      c.stroke(l.path)
    }
    for (const l of all) {
      c.setLineDash(l.dash ? l.dash.split(' ').map(Number) : [])
      c.strokeStyle = l.col
      c.globalAlpha = .17 * l.a * lum
      c.lineWidth = l.w + 3.4
      c.stroke(l.path)
      c.globalAlpha = l.a * lum
      c.lineWidth = l.w
      c.stroke(l.path)
    }
    c.setLineDash([])
    c.globalAlpha = 1
    c.lineCap = 'butt'
    c.lineJoin = 'miter'
    layers.clear()
  }

  function hold(key, value, every = .12) {
    const s = shown[key]
    if (s && clock >= s.t && clock - s.t < every) return s.v
    shown[key] = {t: clock, v: value}
    return value
  }

  const say = (s, x, y, px = 15, align = 'center', col = MINT) => { c.fillStyle = col; c.font = Math.round(px * size) + 'px C, sans-serif'; c.textAlign = align; c.fillText(s, x, y) }
  const rule = (x, y, a, b) => { c.beginPath(); c.moveTo(x, y); c.lineTo(a, b); c.stroke() }
  const commas = v => { const n = Math.max(0, Math.round(v)); return n < 1000 ? String(n) : Math.floor(n / 1000) + ',' + String(n % 1000).padStart(3, '0') }
  const three = v => String(Math.round(v) % 360 || 360).padStart(3, '0')

  function heading(d, X) {
    const k = 8.4 * size, y = (d.pit ? 40 : 30) * size, hdg = d.hdg, reach = 16
    for (let a = Math.ceil((hdg - reach) / 5) * 5; a <= hdg + reach; a += 5) {
      const x = X + (a - hdg) * k, major = a % 10 === 0, v = (a % 360 + 360) % 360
      ink(GREEN, Math.min(1, (reach + .5 - Math.abs(a - hdg)) / 3))
      line(x, y, x, y - (major ? 8 : 4) * size)
      if (major) txt(String(v / 10).padStart(2, '0'), x, y - 12 * size, 13)
    }
    ink()
    const by = y + 11 * size, bw = 21 * size, bh = 20 * size
    line(X - 5 * size, by, X, by - 7 * size, X + 5 * size, by)
    line(X - 5 * size, by, X - bw, by, X - bw, by + bh, X + bw, by + bh, X + bw, by, X + 5 * size, by)
    txt(three(hold('hdg', hdg)), X, by + 15.4 * size, 16)
    const slide = to => ((to - hdg) % 360 + 540) % 360 - 180
    if (d.hdgBug) {
      const x = X + Math.max(-reach, Math.min(reach, slide(d.hdgBug[0]))) * k
      ink(GREEN, d.hdgBug[1] ? 1 : .6)
      line(x - 6, y + 2, x - 6, y + 8, x, y + 3, x + 6, y + 8, x + 6, y + 2)
    }
    if (d.steer) {
      const off = slide(d.steer[0]), x = X + Math.max(-reach, Math.min(reach, off)) * k
      ink()
      line(x, y + 2, x, y + 13 * size)
      line(x - 3, y + 9 * size, x, y + 13 * size, x + 3, y + 9 * size)
      if (Math.abs(off) > reach) txt(off < 0 ? '‹ ' + d.steer[1] + ' ' + three(d.steer[0]) : d.steer[1] + ' ' + three(d.steer[0]) + ' ›', x + (off < 0 ? -10 : 10), y + 13 * size, 12, off < 0 ? 'right' : 'left')
    }
    ink()
  }

  function scale(d, x, Y, side, key, value, step, each, k, label, bugs) {
    const half = Math.min(118, d.view * (d.pit ? .19 : .23)) * size, tip = x + side * 15 * size, near = x + side * 22 * size
    const digits = label(hold(key, value)), wide = Math.max(4, digits.length) * 17 * .68 / 6 * PITCH * SLIM * size + 10 * size, far = near + side * wide, bh = 11.5 * size
    ink()
    line(tip, Y, near, Y - 5 * size, near, Y - bh, far, Y - bh, far, Y + bh, near, Y + bh, near, Y + 5 * size, tip, Y)
    txt(digits, side < 0 ? near - 5 * size : near + 5 * size, Y + 5.8 * size, 17, side < 0 ? 'right' : 'left')
    if (d.hud === 1) return half
    for (let v = Math.ceil((value - half / k) / step) * step; v <= value + half / k; v += step) {
      if (v < 0) continue
      const y = Y + (value - v) * k, major = Math.round(v / step) % each === 0
      ink(GREEN, Math.min(1, (half - Math.abs(y - Y)) / (half * .18) + .15))
      line(x, y, x + side * (major ? 11 : 6) * size, y)
      if (major && Math.abs(y - Y) > 19 * size) txt(label(v), x + side * 17 * size, y + 4.4 * size, 13, side < 0 ? 'right' : 'left')
    }
    ink()
    if (bugs) for (const b of bugs) {
      const y = Y + Math.max(-half, Math.min(half, (value - b[0]) * k)), s = -side
      line(x + s * 9 * size, y - 5 * size, x + s * 3 * size, y, x + s * 9 * size, y + 5 * size)
      txt(b[1], x + s * 14 * size, y + 4.4 * size, 12, s < 0 ? 'right' : 'left')
    }
    return half
  }

  function ladder(d, X, Y) {
    const reach = d.view * .3, ahead = d.path || d.nose, cos = Math.cos(d.roll), sin = Math.sin(d.roll)
    const drift = ahead ? (ahead.x - X) * cos + (ahead.y - Y) * sin : 0, u = Math.max(-reach * .45, Math.min(reach * .45, drift))
    push(X, Y, d.roll)
    for (let i = -90; i <= 90; i += 5) {
      const apart = d.camPitch - i * RAD
      if (Math.abs(apart) > 1.2) continue
      const y = Math.tan(apart) * d.focal, fade = Math.min(1, (reach - Math.abs(y)) / (reach * .22))
      if (fade <= 0) continue
      if (i === 0) {
        ink(GREEN, fade)
        const long = Math.sqrt(Math.max(0, reach * reach - y * y)) * 1.12
        line(u - long, y, u - 30 * size, y)
        line(u + 30 * size, y, u + long, y)
        continue
      }
      if (d.hud === 1 || d.warn === 'PULL UP') continue
      const inner = 34 * size, outer = 82 * size, lean = i < 0 ? Math.sin(-i * RAD * .5) * (outer - inner) : 0, tick = 7 * size
      for (const s of [-1, 1]) {
        ink(GREEN, fade * .92, 1.5, i < 0 ? '7 6' : '')
        line(u + s * inner, y, u + s * outer, y - lean)
        ink(GREEN, fade * .92)
        line(u + s * outer, y - lean, u + s * outer, y - lean + (i > 0 ? tick : -tick))
        txt(String(Math.abs(i)), u + s * (outer + 6 * size), y - lean + (i > 0 ? 9 : 1) * size, 12, s < 0 ? 'right' : 'left')
      }
    }
    if (d.gearDown && !d.grounded && !d.heli && !d.mode) {
      const y = Math.tan(d.camPitch + 3 * RAD) * d.focal
      if (Math.abs(y) < reach) {
        ink(GREEN, 1, 1.5, '12 7')
        line(u - 78 * size, y, u - 22 * size, y)
        line(u + 22 * size, y, u + 78 * size, y)
      }
    }
    pop()
    ink()
    if (d.hud === 1) return
    const R = d.view * (d.pit ? .3 : d.deck ? .315 : .36)
    push(X, Y)
    for (const a of [-45, -30, -20, -10, 0, 10, 20, 30, 45]) {
      const s = Math.sin(a * RAD), k = Math.cos(a * RAD), long = (a % 30 === 0 || Math.abs(a) === 45 ? 10 : 6) * size
      line(s * R, k * R, s * (R + long), k * (R + long))
    }
    pop()
    const lean = Math.abs(d.roll) < 48 * RAD ? d.roll : Math.sign(d.roll) * 48 * RAD
    push(X, Y, lean)
    loop(0, R - 2, -5 * size, R - 11 * size, 5 * size, R - 11 * size)
    pop()
  }

  function ols(d, x, y) {
    const b = d.lens, s = size, by = y - Math.max(-2, Math.min(2, b.ball)) * 15 * s, lx = x - Math.max(-2, Math.min(2, b.line)) * 18 * s
    ink(GREEN, 1, 2.6)
    line(x - 44 * s, y, x - 14 * s, y); line(x + 14 * s, y, x + 44 * s, y)
    ink(GREEN, .5)
    loop(x - 9 * s, y - 36 * s, x + 9 * s, y - 36 * s, x + 9 * s, y + 36 * s, x - 9 * s, y + 36 * s)
    ink(b.ball < -.62 ? RED : AMBER, 1, 11 * s)
    dot(x, by)
    if (b.off && Math.floor(d.t * 5) % 2 === 0) { ink(RED, 1, 5 * s); line(x - 28 * s, y - 28 * s, x - 28 * s, y + 28 * s); line(x + 28 * s, y - 28 * s, x + 28 * s, y + 28 * s) }
    ink()
    line(x - 40 * s, y + 50 * s, x + 40 * s, y + 50 * s); line(x, y + 45 * s, x, y + 55 * s)
    ink(AMBER, 1, 2.2)
    line(lx, y + 42 * s, lx, y + 58 * s)
    ink()
    txt(b.range > 1000 ? (b.range / 1000).toFixed(1) + ' KM' : Math.round(b.range / 10) * 10 + ' M', x, y + 74 * s, 12)
  }

  function marks(d) {
    const s = size
    ink()
    if (d.nose) { const {x, y} = d.nose; line(x - 9 * s, y, x - 3 * s, y); line(x + 3 * s, y, x + 9 * s, y); line(x, y - 9 * s, x, y - 3 * s); line(x, y + 3 * s, x, y + 9 * s) }
    if (d.path && (!d.grounded || d.speed > 40)) {
      const {x, y} = d.path, r = 6 * s
      ring(x, y, r)
      line(x - 19 * s, y, x - r, y); line(x + r, y, x + 19 * s, y); line(x, y - r, x, y - 13 * s)
      const ref = d.gearDown && !d.grounded && d.bugs && d.bugs.find(b => b[1] === 'REF')
      if (ref) {
        const off = Math.max(-34, Math.min(34, (d.speed - ref[0]) / ref[0] * 150)) * s, bx = x - 28 * s, tall = 17 * s
        line(bx + 6 * s, y + off - tall, bx, y + off - tall, bx, y + off + tall, bx + 6 * s, y + off + tall)
        line(bx, y + off, bx + 6 * s, y + off)
      }
    }
    if (d.spots) for (const t of d.spots) {
      const q = 7 * s
      loop(t.x - q, t.y - q, t.x + q, t.y - q, t.x + q, t.y + q, t.x - q, t.y + q)
      txt(t.label, t.x, t.y + 24 * s, 11)
    }
    if (d.target) {
      const t = d.target, q = 8 * s
      loop(t.x, t.y - q, t.x + q, t.y, t.x, t.y + q, t.x - q, t.y)
      dot(t.x, t.y)
      txt(t.label, t.x, t.y + 25 * s, 12)
    }
    if (d.gate) {
      const t = d.gate, q = 12
      ink(AMBER, 1, 2.2)
      if (t.behind) txt('TURN BACK', d.w / 2, d.mid - 84, 22)
      else loop(t.x, t.y - q, t.x + q, t.y, t.x, t.y + q, t.x - q, t.y)
      ink()
    }
  }

  function alert(d, X, Y, view) {
    const t = d.fight && d.fight.threats[0]
    if (!t || Math.floor(d.t * 5) % 2) return
    ink(RED, 1, 2)
    txt('MISSILE ' + t.clock + " O'CLOCK" + (t.high > 0 ? ' HIGH' : t.high < 0 ? ' LOW' : ''), X, Y - view * .2 - (d.warn ? 34 * size : 0), 24)
    ink()
  }

  function shout(d, X, Y, view) {
    if (d.warn) {
      if (Math.floor(d.t * 4) % 2) return
      ink(GREEN, 1, 2.2)
      if (d.warn === 'PULL UP') {
        const a = view * .2, b = view * .13
        line(X - a, Y - b, X - 34 * size, Y - b * 34 * size / a); line(X + 34 * size, Y + b * 34 * size / a, X + a, Y + b)
        line(X + a, Y - b, X + 34 * size, Y - b * 34 * size / a); line(X - 34 * size, Y + b * 34 * size / a, X - a, Y + b)
      }
      const wide = txt(d.warn, X, Y - view * .2, 25), bx = wide / 2 + 9 * size, by = Y - view * .2
      loop(X - bx, by - 25 * size, X + bx, by - 25 * size, X + bx, by + 8 * size, X - bx, by + 8 * size)
      ink()
    } else if (d.cue) {
      ink(d.cue.level > 2 ? RED : GREEN, Math.max(0, Math.min(1, d.cue.left * 3)), 1.8)
      txt(d.cue.text, X, Y - view * .2, 20)
      ink()
    }
  }

  function combat(d, X, Y, view) {
    const f = d.fight, R = view * .3 + 34 * size, blink = Math.floor(d.t * 5) % 2 === 0, z = size
    for (const t of f.contacts) {
      if (!t.on) continue
      const q = (t.focus ? 14 : 8) * z
      ink(t.focus && !t.dead ? AMBER : GREEN, t.dead ? .5 : 1, t.focus && !t.dead ? 1.9 : 1.5)
      loop(t.x - q, t.y - q, t.x + q, t.y - q, t.x + q, t.y + q, t.x - q, t.y + q)
      if (t.dead) { line(t.x - q, t.y - q, t.x + q, t.y + q); line(t.x + q, t.y - q, t.x - q, t.y + q) }
      else if (t.focus) {
        if (t.name) txt(t.name, t.x, t.y - 22 * z, 12)
        txt(t.label, t.x, t.y + 31 * z, 13)
        txt(t.rate, t.x, t.y + 46 * z, 12)
      }
    }
    const lost = f.contacts.find(t => t.focus && !t.on && !t.dead)
    if (lost) {
      const cx = Math.cos(lost.ang), cy = Math.sin(lost.ang), q = R - 60 * z
      ink(AMBER, 1, 2)
      push(X + cx * R, Y + cy * R, lost.ang)
      line(-32 * z, 0, 18 * z, 0)
      line(7 * z, -8 * z, 18 * z, 0, 7 * z, 8 * z)
      pop()
      if (lost.name) txt(lost.name, X + cx * q, Y + cy * q - 15 * z, 12)
      txt(lost.label, X + cx * q, Y + cy * q + 2, 15)
      txt(Math.round(lost.off) + '°', X + cx * q, Y + cy * q + 17 * z, 12)
    }
    ink()
    if (f.pip) {
      const p = f.pip, r = 25 * z
      ring(p.x, p.y, r)
      ink(GREEN, 1, 3.2); dot(p.x, p.y); ink()
      for (let i = 0; i < 12; i++) { const a = i * 30 * RAD, l = i % 3 ? 3 : 6; line(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, p.x + Math.cos(a) * (r + l * z), p.y + Math.sin(a) * (r + l * z)) }
      if (p.frac != null) {
        const end = -Math.PI / 2 + Math.PI * 2 * Math.max(.02, Math.min(1, p.frac)), k = r - 4.5 * z
        ink(GREEN, 1, 2.6)
        ring(p.x, p.y, k, -Math.PI / 2, end)
        ink()
        line(p.x + Math.cos(end) * k, p.y + Math.sin(end) * k, p.x + Math.cos(end) * (k - 7 * z), p.y + Math.sin(end) * (k - 7 * z))
        if (p.hot && blink) { ink(AMBER, 1, 1.8); txt('IN RANGE', p.x, p.y - r - 12 * z, 14); ink() }
      }
    }
    if (f.ccip) {
      const p = f.ccip
      line(p.px, p.py, p.x, p.y - (p.on ? 11 * z : 20 * z))
      if (p.on) { ring(p.x, p.y, 11 * z); ink(GREEN, 1, 3); dot(p.x, p.y); ink() }
      else txt('DIVE', p.x, p.y - 4 * z, 14)
    }
    if (f.ring) {
      const q = f.ring, r = 27 * z
      if (!q.state) { ink(GREEN, .8, 1.5, '4 7'); ring(q.x, q.y, 48 * z) }
      else {
        ink(GREEN, 1, 1.5, q.state === 1 ? '7 5' : '')
        ring(q.x, q.y, r)
        ink()
        if (q.state === 2) {
          loop(q.x, q.y - r, q.x + r, q.y, q.x, q.y + r, q.x - r, q.y)
          if (q.shoot && blink) { ink(AMBER, 1, 2.2); txt('SHOOT', q.x, q.y - 54 * z, 24) }
        }
        if (q.why && !q.shoot) txt(q.why, q.x, q.y - 54 * z, 13)
      }
    }
    for (const t of f.threats.slice(0, 2)) {
      ink(RED, 1, 2.4)
      push(X + Math.cos(t.ang) * (R - 16 * z), Y + Math.sin(t.ang) * (R - 16 * z), t.ang)
      line(-7, -9, 5, 0, -7, 9)
      pop()
    }
    ink()
  }

  function progress(x, y, w, f) {
    loop(x, y, x + w, y, x + w, y + 5, x, y + 5)
    const end = x + 2 + (w - 4) * Math.min(1, Math.max(0, f))
    ink(pen.col, 1, 2)
    line(x + 2, y + 2.5, end, y + 2.5)
    ink()
  }

  function systems(d) {
    const x = d.mapRight + 22 + (d.pad ? 164 : 0), y = d.h - (d.earth ? 80 : 72)
    const row = (name, value, i, hot) => { ink(GREEN, hot && Math.floor(d.t * 3) % 2 ? .3 : 1); txt(name, x, y + i * 20, 13, 'left'); txt(value, x + 104, y + i * 20, 13, 'right') }
    row(d.heli ? 'COL' : 'THR', d.ab ? 'AB' : hold('thr', Math.round(d.thr * 100)), 0)
    row('RPM', d.engine ? hold('rpm', Math.round(d.rpm * 100)) : 'OFF', 1, !d.engine)
    if (d.fuel != null) row('FUEL', hold('fuel', Math.ceil(d.fuel / 10) * 10, .5), 2, d.fuelFrac < .12)
    const rows = []
    if (d.heli) { if (d.heli.row[0]) rows.push(d.heli.row[0]) }
    else if (d.mode === 0) {
      if (d.gear > .01 && d.gear < .99) { if (Math.floor(d.t * 4) % 2) rows.push('GEAR') } else if (d.gearDown) rows.push('GEAR DN')
      if (d.flaps) rows.push('FLAP ' + (d.flaps > 1 ? 'FULL' : 'HALF'))
    }
    if (d.brake) rows.push(d.grounded ? 'WHEEL BRK' : 'SPD BRK')
    if (d.parking) rows.push('PARK BRK')
    if (d.hold != null) rows.push('ALT HOLD ' + Math.round(d.hold))
    else if (d.level) rows.push('LEVEL')
    ink()
    rows.forEach((r, i) => txt(r, d.w - 26 - (d.pad ? 62 : 0), d.h - (d.earth ? 34 : 22) - (rows.length - 1 - i) * 20, 13, 'right'))
  }

  function frame(d) {
    const {w, h} = d, X = w / 2, floor = h - (d.deck || 0), top = floor * .035, low = floor * .9, a = floor * .62, b = floor * .57
    c.save()
    const glass = c.createLinearGradient(X - a, top, X + a, low)
    glass.addColorStop(0, 'rgba(150,255,200,.055)'); glass.addColorStop(.5, 'rgba(120,220,180,.02)'); glass.addColorStop(1, 'rgba(150,255,200,.045)')
    c.beginPath()
    c.moveTo(X - b, low); c.lineTo(X - a, floor * .3); c.quadraticCurveTo(X - a, top, X - a * .72, top); c.lineTo(X + a * .72, top); c.quadraticCurveTo(X + a, top, X + a, floor * .3); c.lineTo(X + b, low); c.closePath()
    c.fillStyle = glass; c.fill()
    c.lineJoin = 'round'
    c.strokeStyle = 'rgba(6,9,11,.62)'; c.lineWidth = 4.5; c.stroke()
    c.strokeStyle = 'rgba(200,235,220,.22)'; c.lineWidth = 1; c.stroke()
    for (const s of [-1, 1]) {
      const post = c.createLinearGradient(X + s * b, 0, X + s * (b + 13), 0)
      post.addColorStop(0, '#10151a'); post.addColorStop(.5, '#39434b'); post.addColorStop(1, '#0b0f12')
      c.fillStyle = post
      c.beginPath(); c.moveTo(X + s * (b + 9), floor * .74); c.lineTo(X + s * (b + 15), floor * .74); c.lineTo(X + s * (b + 20), floor); c.lineTo(X + s * (b - 4), floor); c.lineTo(X + s * (b + 1), low); c.closePath(); c.fill()
    }
    const hood = c.createLinearGradient(0, floor * .9, 0, floor)
    hood.addColorStop(0, '#171d22'); hood.addColorStop(.25, '#0c1013'); hood.addColorStop(1, '#040607')
    c.fillStyle = hood
    c.beginPath(); c.moveTo(0, h); c.lineTo(0, floor * .97); c.quadraticCurveTo(X - b * 1.5, floor * .92, X - b, floor * .91); c.lineTo(X + b, floor * .91); c.quadraticCurveTo(X + b * 1.5, floor * .92, w, floor * .97); c.lineTo(w, h); c.closePath(); c.fill()
    c.strokeStyle = 'rgba(190,210,225,.14)'; c.lineWidth = 1
    c.beginPath(); c.moveTo(0, floor * .97); c.quadraticCurveTo(X - b * 1.5, floor * .92, X - b, floor * .91); c.lineTo(X + b, floor * .91); c.quadraticCurveTo(X + b * 1.5, floor * .92, w, floor * .97); c.stroke()
    c.restore()
  }

  function vision(d, X, Y) {
    const k = Math.max(d.tunnel || 0, d.red || 0)
    if (k < .01) return
    const tint = (d.red || 0) > (d.tunnel || 0) ? '110,0,0' : '0,0,0', far = Math.hypot(d.w, d.h) * .5, inner = far * (1.05 - .86 * k)
    const g = c.createRadialGradient(X, Y, Math.max(1, inner), X, Y, inner + far * .5)
    g.addColorStop(0, 'rgba(' + tint + ',0)')
    g.addColorStop(1, 'rgba(' + tint + ',' + Math.min(.97, k * 1.3) + ')')
    c.save(); c.shadowColor = 'transparent'; c.fillStyle = g; c.fillRect(0, 0, d.w, d.h); c.restore()
  }

  function card(d, X) {
    const r = d.report, W = 372 * size, H = (74 + r.rows.length * 25) * size, top = Math.max(92 * size, d.h * .15), left = X - W / 2, right = X + W / 2
    c.save(); c.shadowColor = 'transparent'; c.globalAlpha = Math.min(1, d.reportAge * 3)
    c.fillStyle = 'rgba(5,13,18,.95)'; c.strokeStyle = 'rgba(141,255,184,.42)'; c.lineWidth = 1
    c.beginPath(); c.roundRect(left, top, W, H, 5); c.fill(); c.stroke()
    c.strokeStyle = 'rgba(141,255,184,.2)'; rule(left + 18 * size, top + 62 * size, right - 18 * size, top + 62 * size)
    say(r.title, left + 18 * size, top + 25 * size, 13, 'left', SOFT)
    say(r.grade, left + 18 * size, top + 50 * size, 22, 'left', r.bad ? RED : MINT)
    if (r.score !== null) say(String(r.score), right - 18 * size, top + 50 * size, 38, 'right', r.score >= 75 ? MINT : r.score >= 55 ? AMBER : RED)
    r.rows.forEach((row, i) => {
      const y = top + (86 + i * 25) * size
      say(row[0], left + 18 * size, y, 14, 'left', SOFT)
      say(row[1], right - 18 * size, y, 15, 'right', row[2] === 2 ? RED : row[2] === 1 ? AMBER : MINT)
    })
    c.restore()
  }

  const wraps = new Map()
  function wrap(text, max) {
    const hit = wraps.get(text)
    if (hit) return hit
    c.font = Math.round(15 * size) + 'px C, sans-serif'
    const out = []
    let row = ''
    for (const word of text.split(' ')) {
      const next = row ? row + ' ' + word : word
      if (row && c.measureText(next).width > max) { out.push(row); row = word } else row = next
    }
    if (row) out.push(row)
    if (wraps.size > 80) wraps.clear()
    wraps.set(text, out)
    return out
  }

  function talk(lines, w) {
    if (!lines || !lines.length || w < 760) return
    let y = 38 * size
    c.save()
    c.shadowColor = 'rgba(2,10,8,.95)'; c.shadowBlur = 4; c.shadowOffsetY = 1
    for (const l of lines) {
      const rows = wrap(l.text, 350 * size)
      c.globalAlpha = l.live ? 1 : .55
      c.fillStyle = l.hot ? RED : AMBER
      c.fillRect(22, y - 11 * size, 2, (rows.length * 19 + 15) * size)
      say(l.who, 33, y, 12, 'left', l.hot ? RED : AMBER)
      rows.forEach((r, i) => say(r, 33, y + (19 + i * 19) * size, 15, 'left', '#eaf6ee'))
      y += (rows.length * 19 + 30) * size
    }
    c.restore()
  }

  draw.talk = talk
  draw.card = (report, age, w, h) => { c.save(); c.textBaseline = 'middle'; card({report, reportAge: age, h}, w / 2); c.restore() }
  return draw

  function draw(d) {
    const {w, h} = d, X = w / 2, view = d.view = h - (d.deck || 0), Y = d.mid = h / 2 - (d.lift || 0), full = !d.hud
    size = d.small ? .78 : 1
    lum = d.dim || 1
    span = w
    clock = d.t
    m = [1, 0, 0, 1, 0, 0]
    stack.length = 0
    layers.clear()
    ink()
    c.clearRect(0, 0, w, h)
    vision(d, X, Y)
    if (d.pit) frame(d)
    if (d.hud === 2) {
      shout({...d, cue: null}, X, Y, view)
      alert(d, X, Y, view)
    } else {
      const side = d.small ? Math.min(w * .34, 250) : Math.min(w * .24, view * (d.pit ? .33 : .56), 300)
      if (w > 520 && full) heading(d, X)
      if (!d.top && !d.free && !d.small) ladder(d, X, Y)
      const metric = d.altUnit === 'M', left = X - side, right = X + side
      const half = scale(d, left, Y, -1, 'spd', d.speed, d.speedUnit === 'KM/H' ? 10 : 10, 5, d.speedUnit === 'KM/H' ? .92 : 1.6, v => String(Math.max(0, Math.round(v))), d.bugs)
      scale(d, right, Y, 1, 'alt', d.alt, metric ? 20 : 100, 5, metric ? .44 : .115, commas, d.altBug)
      const lx = d.thumbs ? left + 14 * size : left - 74 * size, rx = right + 22 * size, by = Y + half + 24 * size, row = (d.pit ? 15 : 18) * size
      const note = (text, x, i, hot) => { ink(GREEN, hot && Math.floor(d.t * 4) % 2 ? .25 : 1); txt(text, x, by + i * row, 13, 'left'); ink() }
      if (full) {
        txt(d.speedUnit, left - 17 * size, Y - half - 10 * size, 10, 'right')
        txt(d.altUnit, right + 17 * size, Y - half - 10 * size, 10, 'left')
        if (d.heli) {
          note('TQ ' + hold('tq', Math.round(d.heli.tq * 100)), lx, 0, d.heli.tq > .97)
          note('NR ' + hold('nr', Math.round(d.heli.nr * 100)), lx, 1, d.heli.nr < .9 || d.heli.nr > 1.1)
          note('G ' + hold('g', d.g.toFixed(1)), lx, 2)
        } else {
          note('M ' + hold('mach', d.mach.toFixed(2)), lx, 0)
          note('G ' + hold('g', d.g.toFixed(1)), lx, 1, d.g > 8)
          note('α ' + hold('aoa', d.aoa.toFixed(1)), lx, 2, d.aoa > 22)
        }
        const rows = []
        if (d.showAgl) rows.push('R ' + hold('agl', commas(d.agl)))
        const rate = hold('vs', d.vs), flat = d.vsUnit === 'M/S' ? Math.abs(rate) < .05 : Math.abs(rate) < 10
        rows.push('VS ' + (flat ? '' : rate > 0 ? '+' : '−') + (d.vsUnit === 'M/S' ? Math.abs(rate).toFixed(1) : Math.round(Math.abs(rate) / 10) * 10))
        rows.forEach((r, i) => note(r, rx, i))
      }
      if (d.fight && !d.top && !d.fight.touch) note(d.fight.armed ? d.fight.text : 'SAFE', lx, full ? 3 : 0, d.fight.armed && d.fight.empty)
      if (!d.top) marks(d)
      if (d.lens && !d.top) ols(d, X - side * .52, Y - 92 * size)
      if (d.fight && !d.top) combat(d, X, Y, view)
      alert(d, X, Y, view)
      shout(d, X, Y, view)
      if (d.task && !d.report) {
        const k = d.task, y = (w > 520 && full ? 88 : 60) * size + (d.pit ? 10 : 0)
        txt(k.text, X, y, 14)
        if (k.sub) txt(k.sub, X, y + 17 * size, 12)
        if (k.prog != null) progress(X - 70 * size, y + (k.sub ? 25 : 8) * size, 140 * size, k.prog)
      }
      if (!d.small && full && !d.deck) systems(d)
    }
    flush()
    if (d.report) card(d, X)
    talk(d.comms, w)
    c.globalAlpha = 1
  }
}
