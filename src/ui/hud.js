const GREEN = '#8dffb8', DIM = 'rgba(141,255,184,.86)', AMBER = '#ffbb55', RED = '#ff5d3f', RAD = Math.PI / 180

export function createHud(c) {
  let size = 1, lum = 1
  const alpha = v => { c.globalAlpha = v * lum }
  const seg = (x, y, a, b) => { c.beginPath(); c.moveTo(x, y); c.lineTo(a, b); c.stroke() }
  const txt = (s, x, y, px = 15, align = 'center', col = GREEN) => { c.fillStyle = col; c.font = Math.round(px * size) + 'px C, sans-serif'; c.textAlign = align; c.fillText(s, x, y) }
  const plate = (x, y, w, h) => {
    c.save()
    c.shadowColor = 'transparent'
    c.fillStyle = 'rgba(3,16,12,.62)'
    c.fillRect(x, y, w, h)
    c.restore()
    c.strokeRect(x + .5, y + .5, w - 1, h - 1)
  }

  function heading(d, X) {
    const k = 6.4 * size, y = d.pit ? 30 : 24, hdg = d.hdg
    for (let a = Math.ceil((hdg - 30) / 5) * 5; a <= hdg + 30; a += 5) {
      const x = X + (a - hdg) * k, major = a % 10 === 0, v = (a % 360 + 360) % 360
      alpha(Math.min(1, (30 - Math.abs(a - hdg)) / 6))
      seg(x, y + 8, x, y + (major ? 17 : 13))
      if (major) txt(v % 90 === 0 ? 'NESW'[v / 90] : String(v / 10).padStart(2, '0'), x, y + 3, v % 90 === 0 ? 15 : 13)
    }
    alpha(1)
    if (d.hdgBug) {
      const off = ((d.hdgBug[0] - hdg) % 360 + 540) % 360 - 180, x = X + Math.max(-30, Math.min(30, off)) * k
      c.strokeStyle = d.hdgBug[1] ? GREEN : AMBER
      c.lineWidth = 2
      c.beginPath(); c.moveTo(x - 7, y + 19); c.lineTo(x - 7, y + 13); c.lineTo(x - 3, y + 13); c.lineTo(x, y + 17); c.lineTo(x + 3, y + 13); c.lineTo(x + 7, y + 13); c.lineTo(x + 7, y + 19); c.stroke()
      c.strokeStyle = GREEN
      c.lineWidth = 1.6
    }
    if (d.steer) {
      const off = ((d.steer[0] - hdg) % 360 + 540) % 360 - 180, lim = Math.max(-30, Math.min(30, off)), x = X + lim * k, name = String(Math.round(d.steer[0]) % 360 || 360).padStart(3, '0')
      c.fillStyle = AMBER
      c.beginPath(); c.moveTo(x, y + 19); c.lineTo(x - 6, y + 28); c.lineTo(x + 6, y + 28); c.closePath(); c.fill()
      if (off < -30) txt('‹  ' + d.steer[1] + ' ' + name, x - 12, y + 29, 13, 'right', AMBER)
      else if (off > 30) txt(d.steer[1] + ' ' + name + '  ›', x + 12, y + 29, 13, 'left', AMBER)
    }
    c.beginPath(); c.moveTo(X, y + 19); c.lineTo(X - 5, y + 26); c.lineTo(X + 5, y + 26); c.closePath(); c.stroke()
    plate(X - 26 * size, y + 28, 52 * size, 25 * size)
    txt(String(Math.round(hdg) % 360).padStart(3, '0'), X, y + 28 + 19 * size, 20)
  }

  function tape(d, x, Y, side, value, step, each, k, unit, wide, bugs) {
    const half = Math.min(138, d.view * (d.deck ? .24 : .2)) * size, lo = value - half / k, hi = value + half / k, bw = wide * size, bh = 30 * size, bx = side > 0 ? x + 24 * size - bw : x - 24 * size
    if (d.hud === 1) {
      plate(bx, Y - bh / 2, bw, bh)
      txt(String(Math.round(value)), bx + bw / 2, Y + 8.5 * size, 24)
      return half
    }
    c.save()
    c.beginPath(); c.rect(x - 70 * size, Y - half, 140 * size, half * 2); c.clip()
    seg(x + side * 30 * size, Y - half, x + side * 30 * size, Y + half)
    for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) {
      if (v < 0) continue
      const y = Y + (value - v) * k, major = Math.round(v / step) % each === 0
      seg(x + side * 30 * size, y, x + side * (major ? 18 : 23) * size, y)
      if (major && Math.abs(y - Y) > 21 * size) txt(String(Math.round(v)), x + side * 13 * size, y + 5 * size, 14, side > 0 ? 'right' : 'left', DIM)
    }
    if (bugs) {
      c.strokeStyle = AMBER
      for (const b of bugs) {
        const y = Y + (value - b[0]) * k
        seg(x + side * 30 * size, y, x + side * 41 * size, y)
        txt(b[1], x + side * 45 * size, y + 4.5 * size, 13, side > 0 ? 'left' : 'right', AMBER)
      }
      c.strokeStyle = GREEN
    }
    c.restore()
    plate(bx, Y - bh / 2, bw, bh)
    c.beginPath(); c.moveTo(x + side * 24 * size, Y - 5); c.lineTo(x + side * 30 * size, Y); c.lineTo(x + side * 24 * size, Y + 5); c.stroke()
    txt(String(Math.round(value)), bx + bw / 2, Y + 8.5 * size, 24)
    txt(unit, x + side * 2 * size, Y - half - 9, 12, 'center', DIM)
    return half
  }

  function ladder(d, X, Y) {
    const reach = d.view * .27
    c.save()
    c.beginPath(); c.arc(X, Y, reach, 0, 7); c.clip()
    c.translate(X, Y); c.rotate(d.roll)
    for (let i = -85; i <= 85; i += 5) {
      const y = Math.tan(d.camPitch - i * RAD) * d.focal
      if (Math.abs(y) > reach + 20) continue
      if (i === 0) { seg(-reach, y, -44, y); seg(44, y, reach, y); continue }
      const inner = 46 * size, outer = (i % 10 ? 84 : 112) * size, dip = Math.sign(i) * 7 * size
      alpha(.82)
      for (const s of [-1, 1]) {
        if (i > 0) seg(s * inner, y, s * outer, y)
        else { c.setLineDash([9 * size, 6 * size]); seg(s * inner, y, s * outer, y); c.setLineDash([]) }
        seg(s * inner, y, s * inner, y + dip)
        if (i % 10 === 0) txt(String(Math.abs(i)), s * (outer + 15 * size), y + 5 * size, 13)
      }
    }
    alpha(1)
    c.restore()
    if (d.hud === 1) return
    const R = d.view * .3
    c.save(); c.translate(X, Y)
    for (const a of [-60, -45, -30, -20, -10, 0, 10, 20, 30, 45, 60]) {
      const s = Math.sin(a * RAD), k = Math.cos(a * RAD), long = a % 30 === 0 ? 11 : 6
      seg(s * R, k * R, s * (R + long), k * (R + long))
    }
    c.rotate(d.roll)
    c.beginPath(); c.moveTo(0, R - 2); c.lineTo(-6, R - 13); c.lineTo(6, R - 13); c.closePath(); c.stroke()
    c.restore()
  }

  function ols(d, x, y) {
    const b = d.lens, s = size, by = y - Math.max(-2, Math.min(2, b.ball)) * 15 * s, lx = x - Math.max(-2, Math.min(2, b.line)) * 18 * s
    c.save()
    c.lineWidth = 3 * s
    c.strokeStyle = GREEN
    seg(x - 44 * s, y, x - 12 * s, y); seg(x + 12 * s, y, x + 44 * s, y)
    c.lineWidth = 1
    alpha(.4)
    c.strokeRect(x - 8 * s, y - 34 * s, 16 * s, 68 * s)
    alpha(1)
    c.fillStyle = b.ball < -.62 ? RED : AMBER
    c.beginPath(); c.arc(x, by, 6 * s, 0, 7); c.fill()
    if (b.off && Math.floor(d.t * 5) % 2 === 0) { c.fillStyle = RED; c.fillRect(x - 30 * s, y - 30 * s, 6 * s, 60 * s); c.fillRect(x + 24 * s, y - 30 * s, 6 * s, 60 * s) }
    c.lineWidth = 1.6
    seg(x - 40 * s, y + 48 * s, x + 40 * s, y + 48 * s); seg(x, y + 43 * s, x, y + 53 * s)
    c.strokeStyle = AMBER; c.lineWidth = 2.5
    seg(lx, y + 40 * s, lx, y + 56 * s)
    txt(b.range > 1000 ? (b.range / 1000).toFixed(1) + ' KM' : Math.round(b.range / 10) * 10 + ' M', x, y + 74 * s, 12, 'center', GREEN)
    c.restore()
  }
  function marks(d, X, Y) {
    if (d.nose) { const {x, y} = d.nose; c.beginPath(); c.moveTo(x - 20, y); c.lineTo(x - 8, y); c.lineTo(x - 4, y + 6); c.lineTo(x, y); c.lineTo(x + 4, y + 6); c.lineTo(x + 8, y); c.lineTo(x + 20, y); alpha(.7); c.stroke(); alpha(1) }
    if (d.path) {
      const {x, y} = d.path
      c.beginPath(); c.arc(x, y, 7.5, 0, 7); c.stroke()
      seg(x - 26, y, x - 7.5, y); seg(x + 7.5, y, x + 26, y); seg(x, y - 7.5, x, y - 16)
    }
    if (d.spots) for (const t of d.spots) {
      c.strokeStyle = GREEN
      c.lineWidth = 1.6
      c.beginPath()
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { c.moveTo(t.x + sx * 12, t.y + sy * 6); c.lineTo(t.x + sx * 12, t.y + sy * 12); c.lineTo(t.x + sx * 6, t.y + sy * 12) }
      c.stroke()
      txt(t.label, t.x, t.y + 29, 13, 'center', GREEN)
    }
    if (d.target) {
      const t = d.target
      c.strokeStyle = AMBER
      c.beginPath(); c.moveTo(t.x, t.y - 11); c.lineTo(t.x + 11, t.y); c.lineTo(t.x, t.y + 11); c.lineTo(t.x - 11, t.y); c.closePath(); c.stroke()
      txt(t.label, t.x, t.y + 28, 13, 'center', AMBER)
      c.strokeStyle = GREEN
    }
    if (d.gate) {
      const t = d.gate
      c.strokeStyle = AMBER; c.lineWidth = 2.5
      if (t.behind) txt('TURN BACK', X, Y - 84, 22, 'center', AMBER)
      else { c.beginPath(); c.moveTo(t.x, t.y - 12); c.lineTo(t.x + 12, t.y); c.lineTo(t.x, t.y + 12); c.lineTo(t.x - 12, t.y); c.closePath(); c.stroke() }
      c.strokeStyle = GREEN; c.lineWidth = 1.6
    }
  }

  function alert(d, X, Y, view) {
    const m = d.fight && d.fight.threats[0]
    if (!m || Math.floor(d.t * 5) % 2) return
    txt('MISSILE  ' + m.clock + " O'CLOCK" + (m.high > 0 ? '  HIGH' : m.high < 0 ? '  LOW' : ''), X, Y - view * .2 - (d.warn ? 34 * size : 0), 26, 'center', RED)
  }

  function combat(d, X, Y, view, rx, ry) {
    const f = d.fight, R = view * .3 + 34 * size, blink = Math.floor(d.t * 5) % 2 === 0
    for (const t of f.contacts) {
      if (!t.on) continue
      const s = (t.focus ? 15 : 9) * size
      alpha(t.dead ? .45 : 1)
      if (t.focus && !t.dead) { c.strokeStyle = AMBER; c.lineWidth = 2.2 }
      c.strokeRect(t.x - s, t.y - s, s * 2, s * 2)
      if (t.dead) { seg(t.x - s, t.y - s, t.x + s, t.y + s); seg(t.x + s, t.y - s, t.x - s, t.y + s) }
      else if (t.focus) {
        if (t.name) txt(t.name, t.x, t.y - 34 * size, 12, 'center', AMBER)
        txt(t.label, t.x, t.y + 45 * size, 13, 'center', AMBER)
        txt(t.rate, t.x, t.y + 60 * size, 12, 'center', DIM)
      }
      c.strokeStyle = GREEN; c.lineWidth = 1.6
    }
    alpha(1)
    const lost = f.contacts.find(t => t.focus && !t.on && !t.dead)
    if (lost) {
      const cx = Math.cos(lost.ang), cy = Math.sin(lost.ang), q = R - 60 * size
      c.strokeStyle = AMBER; c.fillStyle = AMBER; c.lineWidth = 2.4
      c.save(); c.translate(X + cx * R, Y + cy * R); c.rotate(lost.ang)
      c.beginPath(); c.moveTo(20 * size, 0); c.lineTo(-3 * size, -10 * size); c.lineTo(-3 * size, 10 * size); c.closePath(); c.fill()
      seg(-3 * size, 0, -30 * size, 0)
      c.restore()
      c.strokeStyle = GREEN; c.lineWidth = 1.6
      if (lost.name) txt(lost.name, X + cx * q, Y + cy * q - 15 * size, 12, 'center', AMBER)
      txt(lost.label, X + cx * q, Y + cy * q + 2, 15, 'center', AMBER)
      txt(Math.round(lost.off) + '°', X + cx * q, Y + cy * q + 17 * size, 12, 'center', DIM)
    }
    if (f.pip) {
      const p = f.pip, r = 18 * size
      c.beginPath(); c.arc(p.x, p.y, r, 0, 7); c.stroke()
      c.beginPath(); c.arc(p.x, p.y, 1.7, 0, 7); c.fill()
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; seg(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, p.x + Math.cos(a) * (r + 5), p.y + Math.sin(a) * (r + 5)) }
      if (p.frac != null) {
        c.lineWidth = 3.4
        if (p.hot) c.strokeStyle = AMBER
        c.beginPath(); c.arc(p.x, p.y, r - 4.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(.02, Math.min(1, p.frac))); c.stroke()
        c.lineWidth = 1.6; c.strokeStyle = GREEN
        if (p.hot && blink) txt('IN RANGE', p.x, p.y - r - 12 * size, 13, 'center', AMBER)
      }
    }
    if (f.ccip) {
      const p = f.ccip
      c.setLineDash([6, 5]); seg(p.px, p.py, p.x, p.y); c.setLineDash([])
      if (p.on) {
        c.beginPath(); c.arc(p.x, p.y, 11 * size, 0, 7); c.stroke()
        c.beginPath(); c.arc(p.x, p.y, 1.8, 0, 7); c.fill()
        seg(p.x - 22 * size, p.y, p.x - 11 * size, p.y); seg(p.x + 11 * size, p.y, p.x + 22 * size, p.y)
      } else txt('DIVE', p.x, p.y - 8 * size, 13, 'center', AMBER)
    }
    if (f.ring) {
      const q = f.ring
      if (!q.state) { c.setLineDash([5, 7]); c.beginPath(); c.arc(q.x, q.y, 44 * size, 0, 7); c.stroke(); c.setLineDash([]) }
      else {
        const r = 27 * size
        if (q.state === 1) c.setLineDash([7, 5])
        c.beginPath(); c.arc(q.x, q.y, r, 0, 7); c.stroke()
        c.setLineDash([])
        if (q.state === 2) {
          c.beginPath(); c.moveTo(q.x, q.y - r); c.lineTo(q.x + r, q.y); c.lineTo(q.x, q.y + r); c.lineTo(q.x - r, q.y); c.closePath(); c.stroke()
          if (q.shoot && blink) txt('SHOOT', q.x, q.y - 54 * size, 24, 'center', AMBER)
        }
        if (q.why && !q.shoot) txt(q.why, q.x, q.y - 54 * size, 13, 'center', q.state === 2 ? AMBER : GREEN)
      }
    }
    for (const m of f.threats.slice(0, 2)) {
      c.save(); c.translate(X + Math.cos(m.ang) * (R - 16 * size), Y + Math.sin(m.ang) * (R - 16 * size)); c.rotate(m.ang)
      c.strokeStyle = RED; c.lineWidth = 2.6
      c.beginPath(); c.moveTo(-7, -9); c.lineTo(5, 0); c.lineTo(-7, 9); c.stroke()
      c.restore()
    }
    c.strokeStyle = GREEN; c.lineWidth = 1.6
    if (!f.touch) txt(f.armed ? f.text : 'SAFE', rx, ry, 15, 'right', f.armed ? f.empty ? AMBER : GREEN : DIM)
  }

  function bar(x, y, w, f, col) {
    c.save(); c.shadowColor = 'transparent'
    c.fillStyle = 'rgba(141,255,184,.2)'; c.fillRect(x, y, w, 4)
    c.fillStyle = col; c.fillRect(x, y, w * Math.min(1, Math.max(0, f)), 4)
    c.restore()
  }

  function systems(d) {
    const x = d.mapRight + 22 + (d.pad ? 164 : 0), y = d.h - (d.earth ? 96 : 88), burn = d.ab
    txt(d.heli ? 'COL' : 'THR', x, y, 13, 'left', DIM); txt(burn ? 'AB' : Math.round(d.thr * 100) + '%', x + 96, y, 16, 'right', burn ? AMBER : GREEN)
    bar(x, y + 6, 96, burn ? 1 : d.thr, burn ? AMBER : GREEN)
    if (d.heli) { c.save(); c.shadowColor = 'transparent'; c.fillStyle = AMBER; c.fillRect(x + 42, y + 3, 1.5, 10); c.fillRect(x + 54, y + 3, 1.5, 10); c.restore() }
    txt('RPM', x, y + 30, 13, 'left', DIM); txt(d.engine ? Math.round(d.rpm * 100) + '%' : 'OFF', x + 96, y + 30, 16, 'right', d.engine ? GREEN : AMBER)
    if (d.fuel != null) {
      const low = d.fuelFrac < .12
      txt('FUEL', x, y + 54, 13, 'left', DIM); txt(Math.ceil(d.fuel) + ' KG', x + 96, y + 54, 16, 'right', low ? RED : GREEN)
      bar(x, y + 60, 96, d.fuelFrac, low ? RED : GREEN)
    }
    const rows = []
    if (d.heli) { if (d.heli.row[0]) rows.push([d.heli.row[0], [DIM, GREEN, AMBER][d.heli.row[1]]]) }
    else if (d.mode === 0) {
      rows.push([d.gear > .01 && d.gear < .99 ? 'GEAR  MOVING' : d.gearDown ? 'GEAR  DOWN' : 'GEAR  UP', d.gear > .01 && d.gear < .99 ? AMBER : d.gearDown ? GREEN : DIM])
      rows.push(['FLAPS  ' + ['UP', 'HALF', 'FULL'][d.flaps], d.flaps ? GREEN : DIM])
    }
    if (d.brake) rows.push([d.grounded ? 'WHEEL BRAKE' : 'AIRBRAKE', AMBER])
    if (d.parking) rows.push(['PARK BRAKE', AMBER])
    if (d.hold != null) rows.push(['ALT HOLD  ' + Math.round(d.hold), GREEN])
    else if (d.level) rows.push(['LEVEL', GREEN])
    rows.forEach((r, i) => txt(r[0], d.w - 26 - (d.pad ? 62 : 0), d.h - (d.earth ? 34 : 22) - (rows.length - 1 - i) * 21, 15, 'right', r[1]))
  }

  function frame(d) {
    const {w, h} = d
    c.save(); c.shadowColor = 'transparent'
    c.fillStyle = 'rgba(160,255,205,.035)'; c.strokeStyle = 'rgba(210,255,230,.13)'; c.lineWidth = 2
    c.beginPath(); c.roundRect(w / 2 - h * .47, h * .035, h * .94, h * .76, 26); c.fill(); c.stroke()
    const g = c.createLinearGradient(0, h * .8, 0, h)
    g.addColorStop(0, '#0c1116'); g.addColorStop(1, '#030507')
    c.fillStyle = g
    c.beginPath(); c.moveTo(0, h); c.lineTo(0, h * .9); c.quadraticCurveTo(w * .5, h * .78, w, h * .9); c.lineTo(w, h); c.closePath(); c.fill()
    c.strokeStyle = 'rgba(190,210,225,.22)'; c.lineWidth = 1.5
    c.beginPath(); c.moveTo(0, h * .9); c.quadraticCurveTo(w * .5, h * .78, w, h * .9); c.stroke()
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
    c.strokeStyle = 'rgba(141,255,184,.2)'; seg(left + 18 * size, top + 62 * size, right - 18 * size, top + 62 * size)
    txt(r.title, left + 18 * size, top + 25 * size, 13, 'left', DIM)
    txt(r.grade, left + 18 * size, top + 50 * size, 22, 'left', r.bad ? RED : GREEN)
    if (r.score !== null) txt(String(r.score), right - 18 * size, top + 50 * size, 38, 'right', r.score >= 75 ? GREEN : r.score >= 55 ? AMBER : RED)
    r.rows.forEach((row, i) => {
      const y = top + (86 + i * 25) * size
      txt(row[0], left + 18 * size, y, 14, 'left', DIM)
      txt(row[1], right - 18 * size, y, 15, 'right', row[2] === 2 ? RED : row[2] === 1 ? AMBER : GREEN)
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
      txt(l.who, 33, y, 12, 'left', l.hot ? RED : AMBER)
      rows.forEach((r, i) => txt(r, 33, y + (19 + i * 19) * size, 15, 'left', '#eaf6ee'))
      y += (rows.length * 19 + 30) * size
    }
    c.restore()
  }

  draw.talk = talk
  draw.card = (report, age, w, h) => { c.save(); c.textBaseline = 'middle'; card({report, reportAge: age, h}, w / 2); c.restore() }
  return draw

  function draw(d) {
    const {w, h} = d, X = w / 2, view = d.view = h - (d.deck || 0), Y = h / 2 - (d.lift || 0), full = !d.hud
    size = d.small ? .78 : 1
    lum = d.dim || 1
    c.clearRect(0, 0, w, h)
    vision(d, X, Y)
    if (d.pit) frame(d)
    if (d.hud === 2) {
      c.shadowColor = 'rgba(2,12,8,.9)'; c.shadowBlur = 3; c.shadowOffsetY = 1
      if (d.warn && Math.floor(d.t * 4) % 2 === 0) txt(d.warn, X, Y - view * .2, 28, 'center', RED)
      alert(d, X, Y, view)
      if (d.report) card(d, X)
      talk(d.comms, w)
      c.shadowBlur = c.shadowOffsetY = 0
      return
    }
    c.lineWidth = 1.6; c.lineCap = 'butt'; c.setLineDash([]); alpha(1)
    c.shadowColor = 'rgba(2,12,8,.9)'; c.shadowBlur = 3; c.shadowOffsetY = 1
    c.strokeStyle = GREEN; c.fillStyle = GREEN
    const side = d.small ? Math.min(w * .34, 250) : Math.min(w * .29, d.pit ? h * .37 : 400)
    if (w > 520 && full) heading(d, X)
    if (!d.top && !d.free && !d.small) ladder(d, X, Y)
    const half = tape(d, X - side, Y, 1, d.speed, 10, 5, d.speedUnit === 'KM/H' ? .92 : 1.6, d.speedUnit, 74, d.bugs)
    tape(d, X + side, Y, -1, d.alt, d.altUnit === 'M' ? 20 : 100, 5, d.altUnit === 'M' ? .44 : .135, 'ALT ' + d.altUnit, 88, d.altBug)
    const lx = d.thumbs ? X - side + 14 * size : X - side - 46 * size, rx = X + side + 46 * size, by = Y + half + 22 * size
    if (full) {
      if (d.heli) {
        txt('TQ ' + Math.round(d.heli.tq * 100), lx, by, 15, 'left', d.heli.tq > .97 ? AMBER : GREEN)
        txt('NR ' + Math.round(d.heli.nr * 100), lx, by + 20 * size, 15, 'left', d.heli.nr < .9 || d.heli.nr > 1.1 ? RED : GREEN)
        txt('G ' + d.g.toFixed(1), lx, by + 40 * size, 15, 'left')
      } else {
        txt('M ' + d.mach.toFixed(2), lx, by, 15, 'left')
        txt('G ' + d.g.toFixed(1), lx, by + 20 * size, 15, 'left', d.g > 8 ? AMBER : GREEN)
        txt('α ' + d.aoa.toFixed(1), lx, by + 40 * size, 15, 'left', d.aoa > 22 ? AMBER : GREEN)
      }
      if (d.showAgl) txt('R ' + Math.round(d.agl), rx, by, 15, 'right')
      txt((d.vs >= 0 ? '+' : '−') + Math.abs(d.vs).toFixed(d.vsUnit === 'M/S' ? 1 : 0) + ' ' + d.vsUnit, rx, by + (d.showAgl ? 20 * size : 0), 15, 'right')
    }
    if (!d.top) marks(d, X, Y)
    if (d.lens && !d.top) ols(d, X - side * .52, Y - 92 * size)
    if (d.fight && !d.top) combat(d, X, Y, view, rx, by + (full ? 40 * size : 0))
    alert(d, X, Y, view)
    if (d.warn && Math.floor(d.t * 4) % 2 === 0) txt(d.warn, X, Y - view * .2, 28, 'center', RED)
    else if (d.cue && !d.warn) {
      alpha(Math.max(0, Math.min(1, d.cue.left * 3)))
      txt(d.cue.text, X, Y - view * .2, 22, 'center', d.cue.level > 2 ? RED : AMBER)
      alpha(1)
    }
    if (d.task && !d.report) {
      const k = d.task, y = (w > 520 && full ? 97 : 60) * size
      txt(k.text, X, y, 15, 'center', AMBER)
      if (k.sub) txt(k.sub, X, y + 17 * size, 13, 'center', GREEN)
      if (k.prog != null) bar(X - 70 * size, y + (k.sub ? 25 : 8) * size, 140 * size, k.prog, AMBER)
    }
    if (!d.small && full && !d.deck) systems(d)
    c.globalAlpha = 1
    if (d.report) card(d, X)
    talk(d.comms, w)
    c.shadowBlur = c.shadowOffsetY = 0
    c.globalAlpha = 1
  }
}
