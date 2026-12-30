const W = 1366, RAD = Math.PI / 180
const IVORY = '#e8e2d0', FAINT = 'rgba(232,226,208,.66)', GHOST = 'rgba(232,226,208,.26)', GREEN = '#63e08f', AMBER = '#ffb84d', RED = '#ff5d3f', SKY = '#3f7cad', SOIL = '#77542f'
const KMH = [0, 100, 200, 300, 400, 600, 800, 1000, 1200, 1400, 1600], KNOT = [0, 50, 100, 150, 200, 300, 400, 500, 600, 700, 800]
const CLIMB = [0, 5, 10, 20, 50, 100, 300], FPM = [0, 1, 2, 4, 10, 20, 60]
const R = 52, SR = 25, TAU = Math.PI * 2

const P = (a, r) => [Math.sin(a * RAD) * r, -Math.cos(a * RAD) * r]
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const along = (v, knots) => { let i = 0; while (i < knots.length - 2 && v > knots[i + 1]) i++; return clamp(i + (v - knots[i]) / (knots[i + 1] - knots[i]), 0, knots.length - 1) }

function tick(g, x, y, a, r0, r1, wide = 1, col = IVORY) {
  const p = P(a, r0), q = P(a, r1)
  g.strokeStyle = col
  g.lineWidth = wide
  g.beginPath()
  g.moveTo(x + p[0], y + p[1])
  g.lineTo(x + q[0], y + q[1])
  g.stroke()
}

function word(g, text, x, y, px = 10, col = IVORY, align = 'center') {
  g.font = px + 'px C, sans-serif'
  g.fillStyle = col
  g.textAlign = align
  g.textBaseline = 'middle'
  g.fillText(text, x, y)
}

function bezel(g, x, y, r, ring = 5) {
  g.fillStyle = '#05070a'
  g.beginPath(); g.arc(x, y, r + ring + .5, 0, 7); g.fill()
  g.fillStyle = '#2a3138'
  g.beginPath(); g.arc(x, y, r + ring - 1, 0, 7); g.fill()
  g.fillStyle = '#090c0e'
  g.beginPath(); g.arc(x, y, r + .5, 0, 7); g.fill()
}



function hand(g, x, y, a, len, tail = 9, wide = 2.6, col = '#f6f3ea') {
  g.save()
  g.translate(x, y)
  g.rotate(a * RAD)
  g.fillStyle = 'rgba(0,0,0,.45)'
  g.fillRect(-wide / 2 + 1, -len + 6, wide, len + tail - 6)
  g.fillStyle = col
  g.beginPath()
  g.moveTo(-wide / 2, tail)
  g.lineTo(-wide / 2, -len + 6)
  g.lineTo(0, -len)
  g.lineTo(wide / 2, -len + 6)
  g.lineTo(wide / 2, tail)
  g.closePath()
  g.fill()
  g.restore()
}

function hub(g, x, y, r = 4.5) {
  g.fillStyle = '#23292f'
  g.beginPath(); g.arc(x, y, r, 0, 7); g.fill()
  g.fillStyle = '#5b6670'
  g.beginPath(); g.arc(x - .7, y - .7, r * .42, 0, 7); g.fill()
}

function slot(g, x, y, w, h, r = 0) {
  g.fillStyle = '#050607'
  g.beginPath(); g.roundRect(x, y, w, h, r); g.fill()
  g.strokeStyle = '#3a424a'
  g.lineWidth = 1
  g.beginPath(); g.roundRect(x + .5, y + .5, w - 1, h - 1, r); g.stroke()
}

function plaque(g, x, y, w, h, r = 4) {
  g.fillStyle = '#0c0f12'
  g.beginPath(); g.roundRect(x, y, w, h, r); g.fill()
  g.strokeStyle = '#353d45'
  g.lineWidth = 1
  g.beginPath(); g.roundRect(x + .5, y + .5, w - 1, h - 1, r); g.stroke()
  g.strokeStyle = 'rgba(0,0,0,.6)'
  g.beginPath(); g.moveTo(x + r, y + 1.5); g.lineTo(x + w - r, y + 1.5); g.stroke()
}

function chip(g, text, x, y, lit) {
  g.font = '8.5px C, sans-serif'
  const w = Math.max(11, g.measureText(text).width + 6)
  g.fillStyle = lit ? AMBER : '#0b0e11'
  g.beginPath(); g.roundRect(x - w / 2, y - 5, w, 10, 2); g.fill()
  g.strokeStyle = lit ? AMBER : 'rgba(232,226,208,.3)'
  g.lineWidth = .8
  g.beginPath(); g.roundRect(x - w / 2, y - 5, w, 10, 2); g.stroke()
  word(g, text, x, y + .5, 8.5, lit ? '#12161a' : 'rgba(232,226,208,.82)')
}

function screw(g, x, y, r = 1.9) {
  g.fillStyle = '#07090b'
  g.beginPath(); g.arc(x, y + .4, r + .7, 0, 7); g.fill()
  g.fillStyle = '#5d6871'
  g.beginPath(); g.arc(x, y, r, 0, 7); g.fill()
  g.strokeStyle = '#1a1f24'
  g.lineWidth = .8
  g.beginPath(); g.moveTo(x - r * .75, y - r * .5); g.lineTo(x + r * .75, y + r * .5); g.stroke()
}

function nut(g, x, y) {
  g.fillStyle = 'rgba(0,0,0,.55)'
  g.beginPath(); g.arc(x + .8, y + 1.8, 11, 0, 7); g.fill()
  const washer = g.createLinearGradient(x - 9, y - 9, x + 9, y + 9)
  washer.addColorStop(0, '#7d878f')
  washer.addColorStop(1, '#2b3238')
  g.fillStyle = washer
  g.beginPath(); g.arc(x, y, 10.4, 0, 7); g.fill()
  g.strokeStyle = 'rgba(0,0,0,.5)'
  g.lineWidth = .7
  g.stroke()
  const facet = ['#59636b', '#3b434a', '#535d65', '#89939b', '#b4bdc3', '#939da5']
  for (let i = 0; i < 6; i++) {
    const a = i * 60 * RAD, b = (i + 1) * 60 * RAD
    g.fillStyle = facet[i]
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9); g.lineTo(x + Math.cos(b) * 9, y + Math.sin(b) * 9); g.closePath(); g.fill()
  }
  const collar = g.createLinearGradient(x - 5, y - 6, x + 5, y + 6)
  collar.addColorStop(0, '#dfe4e7')
  collar.addColorStop(.5, '#7c868e')
  collar.addColorStop(1, '#353c43')
  g.fillStyle = collar
  g.beginPath(); g.arc(x, y, 6.1, 0, 7); g.fill()
  g.fillStyle = '#08090b'
  g.beginPath(); g.arc(x, y, 4.5, 0, 7); g.fill()
}

function bat(g, x, y, t) {
  const ty = y - t * 13, r = 4 + (1 - Math.abs(t)) * .8
  g.strokeStyle = 'rgba(0,0,0,.4)'
  g.lineCap = 'round'
  g.lineWidth = 6.4
  g.beginPath(); g.moveTo(x + 1.6, y + 2); g.lineTo(x + 3, ty + 3.4); g.stroke()
  g.lineCap = 'butt'
  const metal = g.createLinearGradient(x - r, 0, x + r, 0)
  metal.addColorStop(0, '#6d767e')
  metal.addColorStop(.2, '#e9edef')
  metal.addColorStop(.38, '#ffffff')
  metal.addColorStop(.62, '#98a2aa')
  metal.addColorStop(.88, '#474f57')
  metal.addColorStop(1, '#707a82')
  g.fillStyle = metal
  g.beginPath(); g.moveTo(x - 2.1, y); g.lineTo(x - r, ty); g.arc(x, ty, r, Math.PI, 0, t < 0); g.lineTo(x + 2.1, y); g.closePath(); g.fill()
  g.strokeStyle = 'rgba(0,0,0,.45)'
  g.lineWidth = .6
  g.stroke()
  const tip = g.createRadialGradient(x - 1.3, ty - 1.5, .2, x, ty, r)
  tip.addColorStop(0, 'rgba(255,255,255,.95)')
  tip.addColorStop(.5, 'rgba(255,255,255,.15)')
  tip.addColorStop(1, 'rgba(0,0,0,.28)')
  g.fillStyle = tip
  g.beginPath(); g.arc(x, ty, r, 0, 7); g.fill()
}

function guard(g, x, y, open) {
  const top = y - 15, h = 31 - open * 22, w = 19
  g.fillStyle = 'rgba(0,0,0,.45)'
  g.beginPath(); g.roundRect(x - w / 2 + 1.5, top + 2.5, w, h, 3); g.fill()
  const red = g.createLinearGradient(0, top, 0, top + h)
  red.addColorStop(0, open > .5 ? '#8e1d13' : '#e2503d')
  red.addColorStop(.3, open > .5 ? '#b32a1c' : '#c93222')
  red.addColorStop(1, '#7c170e')
  g.fillStyle = red
  g.beginPath(); g.roundRect(x - w / 2, top, w, h, 3); g.fill()
  g.fillStyle = 'rgba(255,255,255,.28)'
  g.fillRect(x - w / 2 + 2.5, top + 2, 1.6, Math.max(1, h - 5))
  g.fillStyle = 'rgba(0,0,0,.26)'
  if (open < .5) for (const dy of [0, 3, 6]) g.fillRect(x - 5, top + h - 11 + dy, 10, 1.1)
  g.fillStyle = '#4f5961'
  g.beginPath(); g.roundRect(x - w / 2 - 1.5, top - 1.5, w + 3, 3.6, 1.5); g.fill()
  g.fillStyle = '#aab3ba'
  g.fillRect(x - w / 2, top - 1, w, .9)
}

function turner(g, x, y, r, a) {
  g.fillStyle = 'rgba(0,0,0,.5)'
  g.beginPath(); g.arc(x + 1, y + 1.8, r + 1.8, 0, 7); g.fill()
  const skirt = g.createLinearGradient(x - r, y - r, x + r, y + r)
  skirt.addColorStop(0, '#56606a')
  skirt.addColorStop(1, '#14181c')
  g.fillStyle = skirt
  g.beginPath(); g.arc(x, y, r + 1.5, 0, 7); g.fill()
  const body = g.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r)
  body.addColorStop(0, '#59636c')
  body.addColorStop(.62, '#2b3137')
  body.addColorStop(1, '#131619')
  g.fillStyle = body
  g.beginPath(); g.arc(x, y, r, 0, 7); g.fill()
  g.save()
  g.translate(x, y)
  g.rotate(a)
  g.strokeStyle = 'rgba(0,0,0,.55)'
  g.lineWidth = .9
  for (let i = 0; i < 18; i++) {
    const c = Math.cos(i * 20 * RAD), s = Math.sin(i * 20 * RAD)
    g.beginPath(); g.moveTo(c * (r - 2.8), s * (r - 2.8)); g.lineTo(c * r, s * r); g.stroke()
  }
  const cap = g.createLinearGradient(-r, -r, r, r)
  cap.addColorStop(0, '#414a53')
  cap.addColorStop(1, '#1a1f24')
  g.fillStyle = cap
  g.beginPath(); g.arc(0, 0, r - 3.1, 0, 7); g.fill()
  g.strokeStyle = '#f2efe6'
  g.lineWidth = 1.7
  g.lineCap = 'round'
  g.beginPath(); g.moveTo(0, -1.5); g.lineTo(0, -r + 1.3); g.stroke()
  g.lineCap = 'butt'
  g.restore()
  g.strokeStyle = 'rgba(255,255,255,.16)'
  g.lineWidth = 1
  g.beginPath(); g.arc(x, y, r - .6, -2.7, -1.25); g.stroke()
}

function korry(g, x, y, w, h, text, lit, col, down, px = 9.5) {
  g.fillStyle = '#030405'
  g.beginPath(); g.roundRect(x, y, w, h, 3.5); g.fill()
  g.strokeStyle = 'rgba(255,255,255,.13)'
  g.lineWidth = 1
  g.beginPath(); g.moveTo(x + 3, y + h + .5); g.lineTo(x + w - 3, y + h + .5); g.stroke()
  const i = down ? 2.4 : 1.6, rim = g.createLinearGradient(0, y, 0, y + h)
  rim.addColorStop(0, down ? '#20262b' : '#6a757e')
  rim.addColorStop(.18, down ? '#1c2126' : '#3b444c')
  rim.addColorStop(1, down ? '#2a3138' : '#1b2025')
  g.fillStyle = rim
  g.beginPath(); g.roundRect(x + i, y + i, w - 2 * i, h - 2 * i, 2.6); g.fill()
  const e = i + 2.4, face = g.createLinearGradient(0, y + e, 0, y + h - e)
  face.addColorStop(0, '#1b2024')
  face.addColorStop(1, '#0c0f11')
  g.fillStyle = face
  g.beginPath(); g.roundRect(x + e, y + e, w - 2 * e, h - 2 * e, 1.4); g.fill()
  if (lit) {
    g.fillStyle = col
    g.globalAlpha = .24
    g.beginPath(); g.roundRect(x + e, y + e, w - 2 * e, h - 2 * e, 1.4); g.fill()
    g.globalAlpha = 1
  }
  word(g, text, x + w / 2, y + h / 2 + (down ? 1 : .5), px, lit ? col : IVORY)
}

function grip(g, x, y, w, h, hot) {
  g.fillStyle = 'rgba(0,0,0,.5)'
  g.beginPath(); g.roundRect(x - w / 2 + 1, y - h / 2 + 2, w, h, 2.5); g.fill()
  const m = g.createLinearGradient(0, y - h / 2, 0, y + h / 2)
  m.addColorStop(0, hot ? '#ffd9a0' : '#f4f1e8')
  m.addColorStop(.5, hot ? AMBER : '#aeb7be')
  m.addColorStop(1, hot ? '#a9691a' : '#535c65')
  g.fillStyle = m
  g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, 2.5); g.fill()
  g.fillStyle = 'rgba(0,0,0,.28)'
  for (const dy of [-2.5, 0, 2.5]) g.fillRect(x - w / 2 + 3, y + dy - .4, w - 6, .8)
}

export function panel(root, o) {
  const el = document.createElement('div'), canvas = document.createElement('canvas'), c = canvas.getContext('2d'), still = document.createElement('canvas'), s = still.getContext('2d'), rose = document.createElement('canvas')
  const spans = [9000, 20000, 45000], grabs = new Map(), ease = {}
  let k = 1, ratio = 1, shown = true, able = true, touch = false, pick = '', feet = false, tank = 10, twin = true, flapped = true, rotary = false, peak = 1, range = 0, ready = false, H = 178, top = 46, parts = [], rules = [], last = null, gs = 1, width = W
  el.id = 'panel'
  el.append(canvas)
  root.append(el)

  const glide = (key, target, rate, dt) => { const v = ease[key] ?? target; return ease[key] = v + clamp(target - v, -rate * dt, rate * dt) }
  const part = p => { parts.push({s: 1, ox: 0, oy: 0, pad: 0, ...p}); return p }

  function flick(x, y, sc, label, legend, get, act, id, cover) {
    part({x, y, s: sc, w: 38, h: touch ? 44 : 57, cursor: 'pointer',
      still(g) { word(g, label, 19, 6, 8.5, FAINT); nut(g, 19, 28); if (legend) chip(g, legend, 19, 51) },
      live(g, d) {
        const t = glide(id, get(d) ? 1 : -1, 10, d.dt)
        if (!cover) { bat(g, 19, 28, t); return }
        const open = clamp((t + 1) / 1.2, 0, 1)
        if (open > .4) { guard(g, 19, 29.5, open); bat(g, 19, 31, t * .75) } else guard(g, 19, 29.5, open)
      },
      down: act
    })
    return 38 * sc
  }

  function three(x, y, sc, label, legend, names, get, act, id) {
    part({x, y, s: sc, w: 54, h: touch ? 44 : 57, cursor: 'pointer',
      still(g) { word(g, label, 15, 6, 8.5, FAINT); nut(g, 15, 28); if (legend) chip(g, legend, 15, 51) },
      live(g, d) {
        const at = get(d)
        bat(g, 15, 28, glide(id, 1 - at, 10, d.dt))
        names.forEach((t, i) => word(g, t, 30, 17 + i * 11, 8, at === i ? IVORY : 'rgba(232,226,208,.42)', 'left'))
      },
      down: act
    })
    return 54 * sc
  }

  function dial(x, y, sc, w, label, legends, read, angle, turn, tap) {
    let acc = 0, px = 0, py = 0, moved = false
    part({x, y, s: sc, w, h: touch ? 44 : 57, cursor: 'ew-resize',
      still(g) {
        word(g, label, 5, 6, 8.5, FAINT, 'left')
        for (let i = 0; i <= 10; i++) tick(g, 16, 28, -135 + i * 27, 13.2, i % 5 ? 14.6 : 15.6, .9, FAINT)
        if (read) slot(g, 33, 20, w - 36, 16, 2)
        if (legends) legends.forEach((t, i) => chip(g, t, 33 + (w - 36) / 2 + (i - (legends.length - 1) / 2) * 15, 51))
      },
      live(g, d) {
        turner(g, 16, 28, 10.2, angle(d))
        if (read) word(g, read(d), 33 + (w - 36) / 2, 28.5, 11.5, AMBER)
      },
      down(lx, ly) { px = lx; py = ly; acc = 0; moved = false },
      up() { if (tap && !moved) tap() },
      move(lx, ly) {
        const step = lx - px - (ly - py)
        acc += step
        if (Math.abs(acc) > 3) moved = true
        px = lx; py = ly
        const n = Math.trunc(acc / 4)
        if (n) { acc -= n * 4; turn(Math.abs(step) > 7 ? n * 4 : n) }
      },
      wheel: turn
    })
    return w * sc
  }

  function push(x, y, sc, w, text, legend, lit, col, act, hold) {
    let down = false
    part({x, y, s: sc, w, h: touch ? 44 : 57, cursor: 'pointer',
      still(g) { if (legend) chip(g, legend, w / 2, 51) },
      live(g, d) { korry(g, 1.5, touch ? 10 : 13, w - 3, 30, typeof text === 'function' ? text(d) : text, lit(d), col, down || !!(legend && d.keys[legend === 'SPC' ? 'Space' : 'Key' + legend])) },
      down() { down = true; if (hold) hold(1); else act() },
      up() { down = false; if (hold) hold(0) }
    })
    return w * sc
  }

  function simkey(x, y, sc, name, legend, code, lit) {
    let down = false
    part({x, y, s: sc, w: 36, h: touch ? 44 : 57, cursor: 'pointer',
      still(g) { if (!touch) chip(g, legend, 18, 51) },
      live(g, d) { korry(g, .5, touch ? 2 : 13, 35, touch ? 38 : 30, name, lit && lit(d), GREEN, down) },
      down() { down = true; o.command(code) },
      up() { down = false }
    })
    return 36 * sc
  }

  function mfd(x, y, w, h) {
    const cx = w / 2, cy = h / 2 + 1, r = Math.min(w / 2 - 15, h / 2 - 22)
    part({x, y, w, h, cursor: 'pointer',
      still(g) {
        g.fillStyle = '#07090b'
        g.beginPath(); g.roundRect(0, 0, w, h, 6); g.fill()
        g.strokeStyle = '#39424a'
        g.lineWidth = 1
        g.beginPath(); g.roundRect(.5, .5, w - 1, h - 1, 6); g.stroke()
      },
      live(g, d) {
        g.save()
        g.beginPath(); g.roundRect(1, 1, w - 2, h - 2, 5); g.clip()
        if (d.map) d.map(g, cx, cy, r, spans[range])
        else word(g, 'NO MAP', cx, cy, 11, FAINT)
        g.restore()
      },
      down() { range = (range + 1) % spans.length }
    })
  }

  function gauge(x, y, sc, stillFn, liveFn) {
    part({x: x - 58 * sc, y: y - 58 * sc, s: sc, w: 116, h: 116, ox: 58, oy: 58,
      still(g) {
        bezel(g, 0, 0, R)
        stillFn(g)
      },
      live: liveFn
    })
  }

  function mini(x, y, sc, stillFn, liveFn) {
    part({x: x - 29 * sc, y: y - 29 * sc, s: sc, w: 58, h: 58, ox: 29, oy: 29, still(g) { bezel(g, 0, 0, SR, 3.5); stillFn(g) }, live: liveFn})
  }

  function instruments(gx, gy, sc, small) {
    gs = sc
    gauge(gx[0], gy, sc, g => {
      const sp = feet ? KNOT : KMH
      for (let i = 0; i < sp.length; i++) {
        const a = i * 33
        tick(g, 0, 0, a, R - 9, R - 1, 1.6)
        if (i) { const p = P(a, R - 17); word(g, String(sp[i] / (feet ? 10 : 100)), p[0], p[1], 10.5) }
        if (i < sp.length - 1) {
          tick(g, 0, 0, a + 16.5, R - 6, R - 1, 1)
          if (i < 4) { tick(g, 0, 0, a + 8.25, R - 4, R - 1, .8, FAINT); tick(g, 0, 0, a + 24.75, R - 4, R - 1, .8, FAINT) }
        }
      }
      word(g, feet ? 'KNOTS' : 'KM/H', 0, -17, 8.5, FAINT)
      word(g, feet ? '×10' : '×100', 0, -8, 7.5, FAINT)
      slot(g, -19, 13, 38, 14)
    }, (g, d) => {
      hand(g, 0, 0, along(d.cas * (feet ? 1.94384 : 3.6), feet ? KNOT : KMH) * 33, R - 5)
      hub(g, 0, 0)
      if (d.heli) word(g, 'GS ' + Math.round(d.heli.gs * (feet ? 1.94384 : 3.6)), 0, 20.5, 10.5, IVORY)
      else word(g, 'M ' + d.mach.toFixed(2), 0, 20.5, 10.5, d.mach >= 1 ? AMBER : IVORY)
    })

    gauge(gx[1], gy, sc, g => {
      for (const a of [-60, -45, -30, -20, -10, 10, 20, 30, 45, 60]) tick(g, 0, 0, a, R - 6, R - (Math.abs(a) % 30 ? 2.5 : 0), Math.abs(a) % 30 ? 1 : 1.6)
      g.fillStyle = IVORY
      g.beginPath(); g.moveTo(0, -R + 6); g.lineTo(-3.5, -R); g.lineTo(3.5, -R); g.closePath(); g.fill()
    }, (g, d) => {
      g.save()
      g.beginPath(); g.arc(0, 0, R - 7, 0, 7); g.clip()
      g.rotate(d.bank)
      const pp = (R - 7) / 26, off = clamp(d.pitch / RAD, -80, 80) * pp
      g.fillStyle = SKY
      g.fillRect(-R * 2, off - R * 4, R * 4, R * 4)
      g.fillStyle = SOIL
      g.fillRect(-R * 2, off, R * 4, R * 4)
      g.strokeStyle = '#f4f1e8'
      g.lineWidth = 1.4
      g.beginPath(); g.moveTo(-R * 2, off); g.lineTo(R * 2, off); g.stroke()
      g.lineWidth = 1
      for (let a = -80; a <= 80; a += 5) {
        if (!a) continue
        const ly = off - a * pp, half = a % 10 ? 6 : 13
        if (Math.abs(ly) > R) continue
        g.beginPath(); g.moveTo(-half, ly); g.lineTo(half, ly); g.stroke()
        if (a % 10 === 0) { word(g, String(Math.abs(a)), -half - 7, ly, 8, '#f4f1e8'); word(g, String(Math.abs(a)), half + 7, ly, 8, '#f4f1e8') }
      }
      g.fillStyle = '#f4f1e8'
      g.beginPath(); g.moveTo(0, -R + 8); g.lineTo(-4, -R + 15); g.lineTo(4, -R + 15); g.closePath(); g.fill()
      g.restore()
      g.lineCap = 'round'
      for (const [col, wide] of [['#111', 4.6], [AMBER, 2.6]]) {
        g.strokeStyle = col
        g.lineWidth = wide
        g.beginPath(); g.moveTo(-27, 0); g.lineTo(-10, 0); g.lineTo(-10, 5); g.moveTo(27, 0); g.lineTo(10, 0); g.lineTo(10, 5); g.stroke()
      }
      g.lineCap = 'butt'
      g.fillStyle = AMBER
      g.beginPath(); g.arc(0, 0, 2.2, 0, 7); g.fill()
      g.fillStyle = '#050607'
      g.beginPath(); g.roundRect(-17, R - 19, 34, 9, 4.5); g.fill()
      g.fillStyle = FAINT
      g.fillRect(-5.5, R - 19, 1, 9)
      g.fillRect(4.5, R - 19, 1, 9)
      g.fillStyle = '#f4f1e8'
      g.beginPath(); g.arc(clamp(d.slip * 95, -12, 12), R - 14.5, 3.4, 0, 7); g.fill()
      if (d.nav && d.nav.on) {
        const px = R - 12
        g.fillStyle = 'rgba(5,6,7,.72)'
        g.fillRect(px - 4, -26, 8, 52)
        g.fillStyle = '#f4f1e8'
        for (const dy of [-20, -10, 10, 20]) { g.beginPath(); g.arc(px, dy, 1.2, 0, 7); g.fill() }
        g.fillRect(px - 4, -.5, 8, 1)
        const py = clamp(d.nav.glide / .7, -1, 1) * 20
        g.fillStyle = Math.abs(d.nav.glide) < .35 ? GREEN : AMBER
        g.beginPath(); g.moveTo(px, py - 4.5); g.lineTo(px + 3.6, py); g.lineTo(px, py + 4.5); g.lineTo(px - 3.6, py); g.closePath(); g.fill()
      }
    })

    gauge(gx[2], gy, sc, g => {
      for (let i = 0; i < 50; i++) tick(g, 0, 0, i * 7.2, R - (i % 5 ? 5 : 9), R - 1, i % 5 ? .9 : 1.6)
      for (let i = 0; i < 10; i++) { const p = P(i * 36, R - 17); word(g, String(i), p[0], p[1], 12) }
      word(g, feet ? 'ALT · FT' : 'ALT · M', 0, 17, 8.5, FAINT)
      word(g, 'QNH 1013', 0, 27, 7.5, FAINT)
      slot(g, -23, -29, 46, 15)
    }, (g, d) => {
      const alt = d.alt * (feet ? 3.28084 : 1)
      if (d.hold || d.altPin) {
        const sel = d.apAlt * (feet ? 3.28084 : 1), p = P((sel % 1000) * .36, R - 3)
        g.fillStyle = d.hold ? GREEN : AMBER
        g.beginPath(); g.arc(p[0], p[1], 2.6, 0, 7); g.fill()
      }
      hand(g, 0, 0, (alt % 1000) * .36, R - 5)
      hub(g, 0, 0)
      word(g, String(Math.max(0, Math.round(alt))).padStart(5, '0'), 0, -21, 11.5)
    })

    gauge(gx[3], gy, sc, () => {}, (g, d) => {
      g.save()
      g.rotate(-d.hdg * RAD)
      g.drawImage(rose, -R, -R, 2 * R, 2 * R)
      g.restore()
      if (d.hdgHold || d.hdgPin) {
        g.save()
        g.rotate((d.apHdg - d.hdg) * RAD)
        g.fillStyle = d.hdgHold ? GREEN : AMBER
        g.beginPath(); g.moveTo(-5, -R + 1); g.lineTo(-5, -R + 6); g.lineTo(-2, -R + 6); g.lineTo(0, -R + 3); g.lineTo(2, -R + 6); g.lineTo(5, -R + 6); g.lineTo(5, -R + 1); g.closePath(); g.fill()
        g.restore()
      }
      if (d.nav) {
        g.save()
        g.rotate((d.nav.bearing - d.hdg) * RAD)
        g.fillStyle = AMBER
        g.beginPath(); g.moveTo(0, -R + 9); g.lineTo(-4, -R + 17); g.lineTo(4, -R + 17); g.closePath(); g.fill()
        g.restore()
        g.save()
        g.rotate((d.nav.course - d.hdg) * RAD)
        g.strokeStyle = '#f4f1e8'
        g.fillStyle = '#f4f1e8'
        g.lineWidth = 1.8
        g.beginPath(); g.moveTo(0, -R + 20); g.lineTo(0, -17); g.moveTo(0, 17); g.lineTo(0, R - 20); g.stroke()
        g.beginPath(); g.moveTo(0, -R + 14); g.lineTo(-4.5, -R + 22); g.lineTo(4.5, -R + 22); g.closePath(); g.fill()
        for (const dx of [-18, -9, 9, 18]) { g.beginPath(); g.arc(dx, 0, 1.3, 0, 7); g.fill() }
        if (d.nav.on) {
          const bx = clamp(-d.nav.dev / 2.5, -1, 1) * 18
          g.strokeStyle = Math.abs(d.nav.dev) < .5 ? GREEN : AMBER
          g.lineWidth = 2.4
          g.beginPath(); g.moveTo(bx, -15); g.lineTo(bx, 15); g.stroke()
        }
        g.restore()
        word(g, d.nav.label, -56, -57, 8.5, AMBER, 'left')
        word(g, d.nav.range, 56, -57, 8.5, AMBER, 'right')
      }
      g.strokeStyle = IVORY
      g.lineWidth = 1.5
      g.beginPath(); g.moveTo(0, -7); g.lineTo(0, 8); g.moveTo(-7, -1); g.lineTo(7, -1); g.moveTo(-3.5, 6); g.lineTo(3.5, 6); g.stroke()
      g.fillStyle = AMBER
      g.beginPath(); g.moveTo(0, -R + 7); g.lineTo(-4, -R - 1); g.lineTo(4, -R - 1); g.closePath(); g.fill()
    })

    gauge(gx[4], gy, sc, g => {
      const vs = feet ? FPM : CLIMB
      for (const sign of [1, -1]) for (let i = 0; i < vs.length; i++) {
        const a = -90 + sign * i * 27.5
        if (sign < 0 && !i) continue
        tick(g, 0, 0, a, R - 8, R - 1, 1.6)
        if (i < vs.length - 1) tick(g, 0, 0, a + sign * 13.75, R - 5, R - 1, .9)
        const p = P(a, R - 16)
        word(g, String(vs[i]), p[0], p[1], i > 4 ? 9 : 10.5)
      }
      word(g, 'UP', -16, -13, 8, FAINT)
      word(g, 'DN', -16, 13, 8, FAINT)
      word(g, feet ? 'FPM ×1000' : 'M/S', 20, 0, 8, FAINT)
    }, (g, d) => {
      const rate = feet ? d.vs * .19685 : d.vs
      hand(g, 0, 0, -90 + Math.sign(rate) * along(Math.abs(rate), feet ? FPM : CLIMB) * 27.5, R - 5)
      hub(g, 0, 0)
    })

    gauge(gx[5], gy, sc, g => {
      for (let v = 0; v <= 110; v += 5) tick(g, 0, 0, -150 + v * 300 / 110, R - (v % 10 ? 5 : 9), R - 1, v % 10 ? .9 : 1.6, v > 102 ? RED : IVORY)
      for (let v = 0; v <= 100; v += 20) { const p = P(-150 + v * 300 / 110, R - 17); word(g, String(v), p[0], p[1], 10.5) }
      g.strokeStyle = RED
      g.lineWidth = 2
      g.beginPath(); g.arc(0, 0, R - 2, (-150 + 103 * 300 / 110 - 90) * RAD, (150 - 90) * RAD); g.stroke()
      word(g, rotary ? 'ROTOR %' : 'RPM %', 0, -17, 8.5, FAINT)
      if (twin || rotary) { slot(g, -22, 11, 21, 13); slot(g, 1, 11, 21, 13); word(g, rotary ? 'NR' : 'L', -11.5, 30, 7.5, FAINT); word(g, rotary ? 'TQ' : 'R', 11.5, 30, 7.5, FAINT) } else slot(g, -13, 11, 26, 13)
    }, (g, d) => {
      const a = v => -150 + clamp(v * 100, 0, 110) * 300 / 110
      if (d.heli) {
        hand(g, 0, 0, a(d.heli.tq), R - 11, 7, 2.2, '#aab4bc')
        hand(g, 0, 0, a(d.heli.nr), R - 5)
        word(g, Math.round(d.heli.nr * 100) + '', -11.5, 18, 10, d.heli.nr < .9 ? AMBER : IVORY)
        word(g, Math.round(d.heli.tq * 100) + '', 11.5, 18, 10, d.heli.tq > .97 ? AMBER : IVORY)
      } else if (twin) {
        hand(g, 0, 0, a(d.eng[1].rpm), R - 11, 7, 2.2, '#aab4bc')
        hand(g, 0, 0, a(d.eng[0].rpm), R - 5)
        word(g, Math.round(d.eng[0].rpm * 100) + '', -11.5, 18, 10, d.eng[0].burn ? AMBER : IVORY)
        word(g, Math.round(d.eng[1].rpm * 100) + '', 11.5, 18, 10, d.eng[1].burn ? AMBER : IVORY)
      } else {
        hand(g, 0, 0, a(d.eng[0].rpm), R - 5)
        word(g, Math.round(d.eng[0].rpm * 100) + '', 0, 18, 10.5, d.eng[0].burn ? AMBER : IVORY)
      }
      hub(g, 0, 0)
    })

    mini(small[0][0], small[0][1], sc, g => {
      for (let i = 0; i <= 8; i++) tick(g, 0, 0, -120 + i * 30, SR - (i % 2 ? 4 : 7), SR - 1, i % 2 ? .8 : 1.4, i < 1 ? RED : IVORY)
      for (let i = 0; i <= 4; i += tank % 2 ? 2 : 1) { const p = P(-120 + i * 60, SR - 12); word(g, String(+(tank * i / 4).toFixed(1)), p[0], p[1], 7.5) }
      word(g, 'FUEL', 0, 8, 7, FAINT)
      word(g, 'T', 0, 16, 7, FAINT)
    }, (g, d) => { hand(g, 0, 0, -120 + clamp(d.fuel / 1000 / tank, 0, 1) * 240, SR - 4, 5, 2); hub(g, 0, 0, 3) })

    mini(small[1][0], small[1][1], sc, g => {
      for (let v = -4; v <= 10; v++) tick(g, 0, 0, -90 + (v - 1) * 20, SR - (v % 2 ? 4 : 7), SR - 1, v % 2 ? .8 : 1.4, v > 8 || v < -2 ? RED : IVORY)
      for (const v of [-2, 0, 2, 4, 6, 8]) { const p = P(-90 + (v - 1) * 20, SR - 12); word(g, String(v), p[0], p[1], 7.5) }
      word(g, 'G', 0, 10, 8, FAINT)
    }, (g, d) => {
      peak = Math.max(peak, d.g)
      hand(g, 0, 0, -90 + (clamp(peak, -4, 10) - 1) * 20, SR - 4, 0, 1.2, AMBER)
      hand(g, 0, 0, -90 + (clamp(d.g, -4, 10) - 1) * 20, SR - 4, 5, 2)
      hub(g, 0, 0, 3)
    })

    mini(small[2][0], small[2][1], sc, g => {
      g.lineWidth = 2.5
      for (const [a, b, col] of [[8, 13, GREEN], [24, 32, AMBER], [32, 40, RED]]) { g.strokeStyle = col; g.beginPath(); g.arc(0, 0, SR - 2.5, (-120 + a * 6 - 90) * RAD, (-120 + b * 6 - 90) * RAD); g.stroke() }
      for (let v = 0; v <= 40; v += 5) tick(g, 0, 0, -120 + v * 6, SR - (v % 10 ? 4 : 7), SR - 1, v % 10 ? .8 : 1.4)
      for (let v = 0; v <= 40; v += 10) { const p = P(-120 + v * 6, SR - 12); word(g, String(v), p[0], p[1], 7.5) }
      word(g, 'AOA', 0, 10, 7, FAINT)
    }, (g, d) => { hand(g, 0, 0, -120 + clamp(d.aoa, 0, 40) * 6, SR - 4, 5, 2); hub(g, 0, 0, 3) })

    mini(small[3][0], small[3][1], sc, g => {
      for (let i = 0; i < 12; i++) tick(g, 0, 0, i * 30, SR - (i % 3 ? 4 : 7), SR - 1, i % 3 ? .8 : 1.5)
      for (const [n, a] of [['12', 0], ['3', 90], ['6', 180], ['9', 270]]) { const p = P(a, SR - 12); word(g, n, p[0], p[1], 7.5) }
    }, g => {
      const now = new Date(), sec = now.getSeconds(), min = now.getMinutes() + sec / 60, hr = now.getHours() % 12 + min / 60
      hand(g, 0, 0, hr * 30, SR - 12, 3, 2.4)
      hand(g, 0, 0, min * 6, SR - 5, 4, 1.8)
      hand(g, 0, 0, sec * 6, SR - 4, 6, .9, AMBER)
      hub(g, 0, 0, 2.6)
    })
  }

  function quadrant(x, y, sc) {
    const xs = twin ? [22, 46] : [34], wide = twin ? 20 : 30, Y0 = 106, Y1 = 38, YB = 25
    let held = -1, grabY = 0, grabV = 0
    const at = ly => !rotary && ly < 31 ? [1, true] : [clamp((Y0 - ly) / (Y0 - Y1), 0, 1), false]
    part({x, y, s: sc, w: 68, h: 124, cursor: 'ns-resize',
      still(g) {
        plaque(g, 0, 0, 68, 124)
        word(g, rotary ? 'COL' : 'THR', 5, 8.5, 8, FAINT, 'left')
        if (!touch) { chip(g, 'W', 60, 9); chip(g, 'S', 60, 115) }
        for (const lx of xs) {
          slot(g, lx - 4, 19, 8, 92, 3)
          if (rotary) { g.fillStyle = 'rgba(255,184,77,.3)'; g.fillRect(lx - 3, Y0 - .56 * (Y0 - Y1), 6, .12 * (Y0 - Y1)); continue }
          g.save()
          g.beginPath(); g.roundRect(lx - 3, 20, 6, 12, 2); g.clip()
          g.fillStyle = 'rgba(255,184,77,.2)'
          g.fillRect(lx - 3, 20, 6, 12)
          g.strokeStyle = 'rgba(255,184,77,.75)'
          g.lineWidth = 1
          for (let i = -1; i < 4; i++) { g.beginPath(); g.moveTo(lx - 4, 23 + i * 4); g.lineTo(lx + 4, 19 + i * 4); g.stroke() }
          g.restore()
        }
        for (let i = 0; i <= 4; i++) { g.fillStyle = FAINT; g.fillRect(2, Y0 - i * (Y0 - Y1) / 4 - .5, i % 2 ? 3 : 5, 1) }
        if (rotary) word(g, 'HOLD', 34, Y0 - .5 * (Y0 - Y1) + .5, 6.5, AMBER)
        else word(g, 'A/B', twin ? 34 : 9, twin ? 14 : 25, 7, AMBER)
        if (twin) { word(g, 'L', 22, 117, 7, FAINT); word(g, 'R', 46, 117, 7, FAINT) }
      },
      live(g, d) {
        xs.forEach((lx, i) => {
          const hot = d.burn[i], ly = glide('thr' + i, hot ? YB : Y0 - clamp(d.thr[i], 0, 1) * (Y0 - Y1), 260, d.dt)
          g.fillStyle = '#1a1f24'
          g.fillRect(lx - 1.5, ly, 3, 109 - ly)
          grip(g, lx, ly, wide, 13, hot)
          if (!twin) word(g, Math.round(d.thr[0] * 100) + '', 34, 117, 8.5, hot ? AMBER : IVORY)
        })
      },
      down(lx, ly) {
        held = !twin ? 2 : lx < 28 ? 0 : lx > 40 ? 1 : 2
        const cur = last ? (held === 2 ? Math.max(last.thr[0], last.thr[twin ? 1 : 0]) : last.thr[held]) : 0
        const now = last && (held === 2 ? last.burn[0] : last.burn[held]) ? YB : Y0 - cur * (Y0 - Y1)
        grabY = Math.abs(ly - now) < 12 ? ly - now : 0
        const [v, b] = at(ly - grabY)
        o.throttle(held, v, b)
      },
      move(lx, ly) {
        const [v, b] = at(ly - grabY)
        o.throttle(held, v, b)
      },
      up() { held = -1 }
    })
  }

  function stick(x, y, sc) {
    let held = false, hx = 0, hy = 0, vx = 0, vy = 0
    const reach = touch ? 31 : 24, soft = v => touch ? v * (.42 + .58 * Math.abs(v)) : v
    part({x: x - 44 * sc, y: y - 44 * sc, s: sc, w: 88, h: 88, ox: 44, oy: 44, cursor: 'grab',
      still(g) {
        plaque(g, -44, -44, 88, 88, 7)
        const well = g.createRadialGradient(0, 0, 4, 0, 0, 33)
        well.addColorStop(0, '#060708')
        well.addColorStop(1, '#1c2126')
        g.fillStyle = well
        g.beginPath(); g.arc(0, 0, 33, 0, 7); g.fill()
        g.strokeStyle = '#000'
        g.lineWidth = 1.5
        g.beginPath(); g.arc(0, 0, 33, 0, 7); g.stroke()
        g.strokeStyle = 'rgba(255,255,255,.09)'
        g.lineWidth = 1
        g.beginPath(); g.arc(0, 0, 34.3, 0, 7); g.stroke()
        for (const a of [0, 90, 180, 270]) tick(g, 0, 0, a, 29, 33, 1, FAINT)
      },
      live(g, d) {
        const tx = held ? vx : clamp(d.stick.x, -1, 1), ty = held ? vy : clamp(d.stick.y, -1, 1), dx = tx * 20, dy = ty * 20
        for (let i = 0; i < 4; i++) {
          const f = i / 3, r = 27 - f * 15, cx = dx * f * .86, cy = dy * f * .86
          const fold = g.createRadialGradient(cx - r * .3, cy - r * .35, r * .2, cx, cy, r)
          fold.addColorStop(0, '#2e343a')
          fold.addColorStop(.7, '#171a1e')
          fold.addColorStop(1, '#0a0c0e')
          g.fillStyle = fold
          g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill()
          g.strokeStyle = 'rgba(255,255,255,.07)'
          g.lineWidth = 1
          g.beginPath(); g.arc(cx, cy, r - .5, 3.5, 5.4); g.stroke()
        }
        g.save()
        g.translate(dx, dy)
        g.fillStyle = 'rgba(0,0,0,.5)'
        g.beginPath(); g.ellipse(2.5, 3.5, 10.5, 13, -.2, 0, TAU); g.fill()
        g.rotate(-.2)
        const body = g.createLinearGradient(-10, -12, 10, 12)
        body.addColorStop(0, '#4b545d')
        body.addColorStop(.5, '#262b31')
        body.addColorStop(1, '#101316')
        g.fillStyle = body
        g.beginPath(); g.ellipse(0, 0, 10, 12.5, 0, 0, TAU); g.fill()
        g.strokeStyle = 'rgba(255,255,255,.18)'
        g.lineWidth = 1
        g.beginPath(); g.ellipse(0, 0, 9.3, 11.8, 0, 3.4, 5); g.stroke()
        g.fillStyle = '#0d0f11'
        g.beginPath(); g.arc(1.5, -5, 3.6, 0, 7); g.fill()
        g.fillStyle = '#aab3ba'
        g.beginPath(); g.arc(1.5, -5, 2.5, 0, 7); g.fill()
        g.strokeStyle = '#2a3036'
        g.lineWidth = .8
        g.beginPath(); g.moveTo(1.5, -7); g.lineTo(1.5, -3); g.moveTo(-.5, -5); g.lineTo(3.5, -5); g.stroke()
        g.fillStyle = '#0d0f11'
        g.beginPath(); g.arc(-4.8, .6, 2.9, 0, 7); g.fill()
        g.fillStyle = '#cf3b2f'
        g.beginPath(); g.arc(-4.8, .6, 2, 0, 7); g.fill()
        g.fillStyle = 'rgba(255,255,255,.35)'
        g.beginPath(); g.arc(-5.4, 0, .7, 0, 7); g.fill()
        g.fillStyle = '#0d0f11'
        g.beginPath(); g.arc(4.6, 2.6, 2.2, 0, 7); g.fill()
        g.fillStyle = '#3b434b'
        g.beginPath(); g.arc(4.6, 2.6, 1.4, 0, 7); g.fill()
        g.restore()
        if (!touch) {
          chip(g, '↑', 0, -38.5, d.keys.ArrowUp)
          chip(g, '↓', 0, 38.5, d.keys.ArrowDown)
          chip(g, 'A', -37.5, 0, d.keys.KeyA || d.keys.ArrowLeft)
          chip(g, 'D', 37.5, 0, d.keys.KeyD || d.keys.ArrowRight)
        }
      },
      down(lx, ly) { held = true; hx = lx; hy = ly; vx = vy = 0; o.stick(0, 0) },
      move(lx, ly) { vx = clamp((lx - hx) / reach, -1, 1); vy = clamp((ly - hy) / reach, -1, 1); o.stick(soft(vx), soft(vy)) },
      up() { held = false; vx = vy = 0; o.stick(0, 0) }
    })
  }

  function rudder(x, y, sc) {
    let held = false, hx = 0, v = 0
    part({x: x - 44 * sc, y: y - 8 * sc, s: sc, w: 88, h: 16, ox: 44, oy: 8, pad: touch ? 12 : 3, cursor: 'ew-resize',
      still(g) {
        slot(g, -44, -8, 88, 16, 4)
        g.fillStyle = FAINT
        g.fillRect(-.5, -8, 1, 16)
        if (!touch) { chip(g, 'Q', -36, 0); chip(g, 'E', 36, 0) } else { word(g, 'RUD', -34, .5, 7.5, GHOST); word(g, 'RUD', 34, .5, 7.5, GHOST) }
      },
      live(g, d) {
        const t = held ? v : clamp(d.rudder, -1, 1)
        if (!touch) { if (d.keys.KeyQ) chip(g, 'Q', -36, 0, 1); if (d.keys.KeyE) chip(g, 'E', 36, 0, 1) }
        grip(g, t * 22, 0, 13, 12, Math.abs(t) > .02)
      },
      down(lx) { held = true; hx = lx; v = 0; o.rudder(0) },
      move(lx) { v = clamp((lx - hx) / 24, -1, 1); o.rudder(v) },
      up() { held = false; v = 0; o.rudder(0) }
    })
  }

  function gearLever(x, y, sc) {
    let moved = false, sy = 0
    part({x, y, s: sc, w: 34, h: 124, cursor: 'pointer',
      still(g) {
        plaque(g, 0, 0, 34, 124)
        word(g, 'GEAR', 4, 8.5, 8, FAINT, 'left')
        if (!touch) chip(g, 'G', 26.5, 9)
        slot(g, 9, 20, 7, 62, 3)
        word(g, 'UP', 25, 30, 7.5, FAINT)
        word(g, 'DN', 25, 72, 7.5, FAINT)
        for (const [lx, ly] of [[17, 92], [9, 108], [25, 108]]) { g.fillStyle = '#050607'; g.beginPath(); g.arc(lx, ly, 6, 0, 7); g.fill() }
      },
      live(g, d) {
        const ly = glide('gear', d.gearDown ? 72 : 30, 190, d.dt), moving = d.gear > .02 && d.gear < .98
        g.fillStyle = '#1a1f24'
        g.fillRect(11, ly, 3, 81 - ly)
        g.fillStyle = 'rgba(0,0,0,.5)'
        g.beginPath(); g.arc(13.5, ly + 2, 8.6, 0, 7); g.fill()
        g.fillStyle = '#121518'
        g.beginPath(); g.arc(12.5, ly, 8.6, 0, 7); g.fill()
        g.strokeStyle = '#2c3238'
        g.lineWidth = 1
        for (let i = 0; i < 12; i++) tick(g, 12.5, ly, i * 30, 6.3, 8.6, 1, '#2c3238')
        const rim = g.createRadialGradient(11, ly - 1.5, .5, 12.5, ly, 5)
        rim.addColorStop(0, moving ? '#ffb1a0' : '#dfe4e7')
        rim.addColorStop(1, moving ? '#b02a1c' : '#5f6870')
        g.fillStyle = rim
        g.beginPath(); g.arc(12.5, ly, 4.8, 0, 7); g.fill()
        g.fillStyle = '#15181b'
        g.beginPath(); g.arc(12.5, ly, 1.5, 0, 7); g.fill()
        for (const [lx, lamp, leg] of [[17, 92, 0], [9, 108, 1], [25, 108, 2]]) {
          g.fillStyle = moving || d.jam === leg && d.gear > .02 ? RED : d.gear >= .98 ? GREEN : '#161b1f'
          g.beginPath(); g.arc(lx, lamp, 4.4, 0, 7); g.fill()
          g.fillStyle = 'rgba(255,255,255,.22)'
          g.beginPath(); g.arc(lx - 1.3, lamp - 1.4, 1.3, 0, 7); g.fill()
        }
      },
      down(lx, ly) { moved = false; sy = ly },
      move(lx, ly) {
        if (moved || Math.abs(ly - sy) < 12 || !last) return
        moved = true
        if (ly > sy !== !!last.gearDown) o.command('KeyG')
      },
      up() { if (!moved) o.command('KeyG') }
    })
  }

  function flapLever(x, y, sc) {
    const stops = [30, 51, 72]
    let moved = false
    part({x, y, s: sc, w: 34, h: 124, cursor: 'pointer',
      still(g) {
        plaque(g, 0, 0, 34, 124)
        word(g, 'FLAP', 4, 8.5, 8, FAINT, 'left')
        if (!touch && flapped) chip(g, 'F', 27, 9)
        slot(g, 7, 20, 7, 62, 3)
        ;['UP', '½', 'DN'].forEach((t, i) => { g.fillStyle = FAINT; g.fillRect(15, stops[i] - .5, 3, 1); word(g, t, 25.5, stops[i] + .5, 7.5, flapped ? FAINT : GHOST) })
        if (rotary) word(g, 'NONE', 17, 101, 8, FAINT)
        else if (!flapped) { word(g, 'AUTO', 17, 96, 8, AMBER); word(g, 'SLATS', 17, 107, 7.5, FAINT) }
      },
      live(g, d) {
        const ly = glide('flap', stops[flapped ? d.flaps : 0], 150, d.dt)
        g.fillStyle = '#1a1f24'
        g.fillRect(9, ly, 3, 81 - ly)
        grip(g, 10.5, ly, 17, 10, false)
        if (flapped) {
          const a = glide('flapAngle', d.flaps * 20, 16, d.dt) * RAD
          g.strokeStyle = IVORY
          g.lineWidth = 2.2
          g.lineCap = 'round'
          g.beginPath(); g.moveTo(6, 98); g.lineTo(18, 98); g.stroke()
          g.strokeStyle = d.flaps ? GREEN : IVORY
          g.beginPath(); g.moveTo(19.5, 98); g.lineTo(19.5 + Math.cos(a) * 8, 98 + Math.sin(a) * 8); g.stroke()
          g.lineCap = 'butt'
          word(g, ['0°', '20°', '40°'][d.flaps], 17, 113, 7.5, FAINT)
        }
      },
      down() { moved = false },
      move(lx, ly) {
        if (!flapped) return
        let best = 0
        stops.forEach((v, i) => { if (Math.abs(ly - v) < Math.abs(ly - stops[best])) best = i })
        if (last && best !== last.flaps) { moved = true; o.flaps(best) }
      },
      up() { if (!moved) o.command('KeyF') }
    })
  }

  function lamps(x, y, cols, cw, ch, px = 8.5) {
    const list = [[rotary ? 'PWR LIM' : 'A/B', AMBER], [rotary ? 'WHL BRK' : 'SPD BRK', AMBER], ['PARK BRK', AMBER], ['A/P', GREEN], [rotary ? 'LOW NR' : 'STALL', RED], [rotary ? 'SINK' : 'PULL UP', RED], [rotary ? 'VORTEX' : 'OVER G', RED], ['FUEL LOW', AMBER], [twin ? 'L ENG' : 'ENGINE', RED], [twin ? 'R ENG' : 'GEN', twin ? RED : AMBER], ['FIRE', RED], [rotary ? 'TAIL RTR' : 'HYD', rotary ? RED : AMBER], ['GEAR', RED], ['CAUTION', RED]]
    const rows = Math.ceil(list.length / cols)
    part({x, y, w: cols * cw, h: rows * ch,
      still(g) {
        list.forEach((l, i) => {
          const lx = (i % cols) * cw, ly = Math.floor(i / cols) * ch
          g.fillStyle = '#07090a'
          g.beginPath(); g.roundRect(lx, ly, cw - 3, ch - 2.4, 2); g.fill()
          g.strokeStyle = '#2e353c'
          g.lineWidth = 1
          g.beginPath(); g.roundRect(lx + .5, ly + .5, cw - 4, ch - 3.4, 2); g.stroke()
          word(g, l[0], lx + (cw - 3) / 2, ly + (ch - 2.4) / 2 + .5, px, 'rgba(232,226,208,.26)')
        })
      },
      live(g, d) {
        const blink = Math.floor(d.t * 3.5) % 2 === 0, low = d.fuel / d.fuelMax
        const out = i => !d.eng[i].on || d.eng[i].rpm < .55
        const lit = [d.heli ? d.heli.limited : d.burn[0] || d.burn[1], d.heli ? d.brake && d.grounded : d.spd, d.parking, d.hold || d.level || d.hdgHold, d.warn === (d.heli ? 'LOW ROTOR RPM' : 'STALL'), d.warn === (d.heli ? 'SINK RATE' : 'PULL UP') && blink, d.heli ? d.warn === 'VORTEX RING' && blink : d.g > 8.6, low < .12, out(0), twin ? out(1) : out(0), d.fire && blink, d.heli ? d.tail && blink : d.hyd, d.gearWarn && blink, (d.warn || !d.online || low < .05 || d.fire || d.tail) && blink]
        list.forEach((l, i) => {
          if (!lit[i]) return
          const lx = (i % cols) * cw, ly = Math.floor(i / cols) * ch
          g.fillStyle = l[1]
          g.globalAlpha = .17
          g.beginPath(); g.roundRect(lx + 1, ly + 1, cw - 5, ch - 4.4, 2); g.fill()
          g.globalAlpha = 1
          word(g, l[0], lx + (cw - 3) / 2, ly + (ch - 2.4) / 2 + .5, px, l[1])
        })
      }
    })
  }

  function eject(x, y, w, h) {
    const tall = h > w
    part({x, y, w, h, cursor: 'pointer',
      still(g) {
        plaque(g, 0, 0, w, h, 5)
        if (rotary) { g.save(); g.translate(w / 2, h / 2); if (tall) g.rotate(-Math.PI / 2); word(g, 'NO SEAT', 0, .5, 8, GHOST); g.restore(); return }
        g.save()
        g.beginPath(); g.roundRect(3, 3, w - 6, h - 6, 7); g.roundRect(9, 9, w - 18, h - 18, 3); g.clip('evenodd')
        g.fillStyle = '#e9c21c'
        g.fillRect(0, 0, w, h)
        g.strokeStyle = '#111315'
        g.lineWidth = 4.2
        for (let i = -h; i < w + h; i += 9.5) { g.beginPath(); g.moveTo(i, h); g.lineTo(i + h, 0); g.stroke() }
        g.restore()
        g.strokeStyle = 'rgba(0,0,0,.6)'
        g.lineWidth = 1
        g.beginPath(); g.roundRect(3, 3, w - 6, h - 6, 7); g.stroke()
        g.fillStyle = '#08090a'
        g.beginPath(); g.roundRect(9, 9, w - 18, h - 18, 3); g.fill()
      },
      live(g, d) {
        if (rotary) return
        const armed = d.eject > 0, flash = armed && Math.floor(d.t * 6) % 2 === 0
        g.save()
        g.translate(w / 2, h / 2)
        if (tall) g.rotate(-Math.PI / 2)
        word(g, armed ? 'PULL AGAIN' : 'EJECT', 0, .5, armed ? 8 : 9, flash ? RED : armed ? IVORY : '#e9c21c')
        g.restore()
        if (flash) {
          g.strokeStyle = RED
          g.lineWidth = 2
          g.beginPath(); g.roundRect(1.5, 1.5, w - 3, h - 3, 6); g.stroke()
        }
      },
      down() { o.eject() }
    })
  }

  function arrange() {
    parts = []
    const chips = !touch
    H = touch ? 244 : 192
    top = touch ? 62 : 60
    const sc = touch ? 1.24 : 1, gap = touch ? 8 : 4
    let x = touch ? 280 : 158
    const split = () => { rules.push(x + gap / 2); x += gap }
    rules = []
    const y = touch ? 1 : 2
    if (twin) {
      x += flick(x, y, sc, 'ENG L', chips && ',', d => d.eng[0].on, () => o.command('Comma'), 'e0')
      x += flick(x, y, sc, 'ENG R', chips && '.', d => d.eng[1].on, () => o.command('Period'), 'e1')
    } else x += flick(x, y, sc, 'ENGINE', chips && 'I', d => d.eng[0].on, () => o.command('KeyI'), 'e0')
    split()
    x += flick(x, y, sc, 'PARK', chips && 'P', d => d.parking, () => o.command('KeyP'), 'park')
    x += flick(x, y, sc, 'SPD BRK', null, d => d.airbrake, () => o.command('SpeedBrake'), 'brk')
    split()
    x += flick(x, y, sc, 'ALT', chips && 'H', d => d.hold, () => o.command('KeyH'), 'alt')
    x += dial(x, y, sc, 70, 'ALT SEL', chips && ['[', ']'], d => String(Math.round(d.apAlt * (feet ? 3.28084 : 1) / (feet ? 100 : 10)) * (feet ? 100 : 10)).padStart(5, '0'), d => d.apAlt * .012, n => o.knob('alt', n))
    x += flick(x, y, sc, 'HDG', chips && 'K', d => d.hdgHold, () => o.command('KeyK'), 'hdg')
    x += dial(x, y, sc, 60, 'HDG SEL', chips && ['−', '='], d => String(Math.round(d.apHdg) % 360).padStart(3, '0'), d => d.apHdg * RAD, n => o.knob('hdg', n))
    x += push(x, y, sc, 42, d => d.heli ? 'HOVER' : 'LEVEL', chips && 'L', d => d.level, GREEN, () => o.command('KeyL'))
    split()
    x += three(x, y, sc, 'HUD', chips && 'U', ['FULL', 'DCLT', 'OFF'], d => d.hud, () => o.command('KeyU'), 'hud')
    x += dial(x, y, sc, 40, 'BRT', null, null, d => -2.3 + (d.dim - .25) / .75 * 4.6, n => o.knob('brt', n))
    split()
    x += dial(x, y, sc, 62, 'COMM', chips && ['J'], d => d.comm, d => (d.commAt - 1.5) * .8, n => o.knob('comm', Math.sign(n)), () => o.knob('comm', 1))
    x += dial(x, y, sc, 64, 'MUSIC', chips && [';'], d => d.tune, d => (d.tuneAt - 2.5) * .6, n => o.knob('music', Math.sign(n)), () => o.knob('music', 1))
    x += dial(x, y, sc, 54, 'MAP RNG', null, () => String(spans[range] / 1000), () => (range - 1) * .7, n => { range = clamp(range + Math.sign(n), 0, spans.length - 1) })
    if (!touch) {
      split()
      x += push(x, y, sc, 44, d => 'FLR ' + d.flares, 'X', d => d.flares < 1, AMBER, () => o.command('KeyX'))
      x += push(x, y, sc, 44, 'BRAKE', 'B', d => d.brake, AMBER, null, on => o.hold('KeyB', on))
      x += flick(x, y, sc, 'ARM', 'Y', d => d.armed, () => o.command('KeyY'), 'arm', true)
      x += push(x, y, sc, 34, d => d.weapon || 'GUN', 'TAB', d => d.armed, GREEN, () => o.command('Tab'))
      x += push(x, y, sc, 36, 'FIRE', '↵', d => d.firing, RED, null, on => o.hold('Enter', on))
      let kx = 1052
      for (const [name, legend, code, lit] of [['VIEW', 'C', 'KeyC', d => d.view === 1], ['TOP', 'V', 'KeyV', d => d.view === 3], ['MAP', 'M', 'KeyM'], ['TIME', 'T', 'KeyT'], ['SKY', 'O', 'KeyO'], ['RESET', 'R', 'KeyR'], ['PAUSE', 'ESC', 'Escape'], ['HIDE', 'N', 'KeyN']]) kx += simkey(kx, 2, 1, name, legend, code, lit) + 3
      mfd(5, 6, 144, 181)
      instruments([216, 332, 448, 564, 680, 796], 130, 1, [[884, 102], [942, 102], [884, 160], [942, 160]])
      quadrant(974, 64, 1)
      stick(1092, 114, 1)
      rudder(1092, 176, 1)
      gearLever(1142, 64, 1)
      flapLever(1178, 64, 1)
      lamps(1216, 66, 2, 58.5, 17.4)
      eject(1336, 64, 26, 124)
    } else {
      flick(x + gap, y, sc, 'ARM', null, d => d.armed, () => o.command('KeyY'), 'arm', true)
      simkey(8, 4, 1.35, 'HIDE', 'N', 'KeyN')
      simkey(60, 4, 1.35, 'VIEW', 'C', 'KeyC', d => d.view === 1)
      simkey(112, 4, 1.35, 'MAP', 'M', 'KeyM')
      simkey(164, 4, 1.35, 'RESET', 'R', 'KeyR')
      simkey(216, 4, 1.35, 'PAUSE', 'ESC', 'Escape')
      quadrant(8, 62, 1.45)
      gearLever(114, 62, 1.18)
      flapLever(157, 62, 1.18)
      push(199, 62, 1.5, 50, 'BRAKE', null, d => d.brake, AMBER, null, on => o.hold('KeyB', on))
      push(199, 124, 1.5, 50, d => 'FLARE ' + d.flares, null, d => d.flares < 1, AMBER, () => o.command('KeyX'))
      rudder(195, 226, 1.78)
      mfd(280, 66, 144, 172)
      instruments([484, 592, 700, 808, 916, 1024], 124, .93, [[1107, 97], [1163, 97], [1107, 152], [1163, 152]])
      lamps(432, 190, 7, 109, 24, 11)
      eject(1242, 8, 118, 40)
      stick(1284, 150, 1.72)
    }
  }

  function faces() {
    const g = s
    g.setTransform(k * ratio, 0, 0, k * ratio, 0, 0)
    g.clearRect(0, 0, W, H)
    const body = g.createLinearGradient(0, 0, 0, H)
    body.addColorStop(0, '#1f252b')
    body.addColorStop(1, '#13181c')
    g.fillStyle = body
    g.fillRect(0, 0, W, H)
    g.fillStyle = '#3b444d'
    g.fillRect(0, 0, W, 1)
    const from = touch ? 0 : 152
    g.fillStyle = '#06080a'
    g.fillRect(from, top - 1, W - from, 1)
    g.fillStyle = 'rgba(255,255,255,.05)'
    g.fillRect(from, top, W - from, 1)
    const edges = [touch ? 276 : 155, ...rules, touch ? 1236 : 1048, ...(touch ? [] : [W - 2])]
    for (let i = 0; i < edges.length - 1; i++) {
      const px = edges[i] + 1.5, pw = edges[i + 1] - edges[i] - 3, ph = top - 5
      const sheet = g.createLinearGradient(0, 2, 0, ph)
      sheet.addColorStop(0, '#2d353c')
      sheet.addColorStop(1, '#20262c')
      g.fillStyle = '#07090b'
      g.beginPath(); g.roundRect(px - 1, 1, pw + 2, ph + 2.5, 3.5); g.fill()
      g.fillStyle = sheet
      g.beginPath(); g.roundRect(px, 2, pw, ph, 3); g.fill()
      g.fillStyle = 'rgba(255,255,255,.13)'
      g.fillRect(px + 3, 2, pw - 6, .9)
      if (!touch) for (const sx of [px + 5, px + pw - 5]) screw(g, sx, ph - 4)
    }
    for (const p of parts) if (p.still) {
      g.save()
      g.translate(p.x + p.ox * p.s, p.y + p.oy * p.s)
      g.scale(p.s, p.s)
      p.still(g)
      g.restore()
    }
    const n = Math.max(8, Math.round(2 * R * k * ratio * gs))
    rose.width = rose.height = n
    const q = rose.getContext('2d')
    q.setTransform(n / (2 * R), 0, 0, n / (2 * R), 0, 0)
    for (let a = 0; a < 360; a += 5) tick(q, R, R, a, R - (a % 30 ? a % 10 ? 4 : 6 : 9), R - 1, a % 10 ? .8 : 1.4)
    for (let a = 0; a < 360; a += 30) {
      q.save()
      q.translate(R, R)
      q.rotate(a * RAD)
      word(q, a % 90 ? String(a / 10) : 'NESW'[a / 90], 0, -R + 16, a % 90 ? 10 : 12, a ? IVORY : AMBER)
      q.restore()
    }
    ready = true
  }

  function layout(w) {
    width = w
    touch = pick ? pick === 'touch' : matchMedia('(pointer:coarse)').matches
    able = w >= (touch ? 900 : 980)
    k = w / W
    ratio = Math.min(2, window.devicePixelRatio || 1)
    arrange()
    el.style.height = H + 'px'
    el.style.transform = 'scale(' + k + ')'
    canvas.width = still.width = Math.round(W * k * ratio)
    canvas.height = still.height = Math.round(H * k * ratio)
    el.hidden = !(shown && able)
    faces()
  }

  function update(d) {
    if (!shown || !able) return
    const fuelTop = Math.max(.5, Math.ceil(d.fuelMax / 500) / 2)
    if (d.feet !== feet || fuelTop !== tank || d.twin !== twin || d.hasFlaps !== flapped || !!d.heli !== rotary || !ready) { feet = d.feet; tank = fuelTop; twin = d.twin; flapped = d.hasFlaps; rotary = !!d.heli; arrange(); faces() }
    last = d
    const g = c
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.clearRect(0, 0, canvas.width, canvas.height)
    g.drawImage(still, 0, 0)
    g.setTransform(k * ratio, 0, 0, k * ratio, 0, 0)
    for (const p of parts) if (p.live) {
      g.save()
      g.translate(p.x + p.ox * p.s, p.y + p.oy * p.s)
      g.scale(p.s, p.s)
      p.live(g, d)
      g.restore()
    }
  }

  function spot(e) {
    const box = canvas.getBoundingClientRect()
    return [(e.clientX - box.left) / box.width * W, (e.clientY - box.top) / box.height * H]
  }

  function under(x, y) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]
      if ((p.down || p.wheel) && x >= p.x - p.pad && x <= p.x + p.w * p.s + p.pad && y >= p.y - p.pad && y <= p.y + p.h * p.s + p.pad) return p
    }
    return null
  }

  const inside = (p, x, y) => [(x - p.x) / p.s - p.ox, (y - p.y) / p.s - p.oy]

  canvas.onpointerdown = e => {
    const [x, y] = spot(e), p = under(x, y)
    e.preventDefault()
    if (!p || !p.down || e.button > 0) return
    try { canvas.setPointerCapture(e.pointerId) } catch {}
    grabs.set(e.pointerId, p)
    p.down(...inside(p, x, y))
  }
  canvas.onpointermove = e => {
    const [x, y] = spot(e), p = grabs.get(e.pointerId)
    if (p) { if (p.move) p.move(...inside(p, x, y)); return }
    if (e.pointerType === 'mouse') { const q = under(x, y); canvas.style.cursor = q ? q.cursor || 'pointer' : 'default' }
  }
  const release = e => {
    const p = grabs.get(e.pointerId)
    if (!p) return
    grabs.delete(e.pointerId)
    if (p.up) p.up()
  }
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = release
  canvas.onwheel = e => {
    const p = under(...spot(e))
    if (!p || !p.wheel) return
    e.preventDefault()
    e.stopPropagation()
    p.wheel(e.deltaY < 0 ? 1 : -1)
  }
  canvas.oncontextmenu = e => e.preventDefault()

  function drop() {
    for (const p of grabs.values()) if (p.up) p.up()
    grabs.clear()
  }

  function show(on) {
    shown = on
    el.hidden = !(shown && able)
    if (!on) drop()
  }

  document.fonts && document.fonts.load('12px C').then(() => { if (ready) faces() })

  return {
    el, update, layout, show, drop,
    reset() { peak = 1; drop() },
    mode(next) { pick = next || ''; layout(width) },
    get pick() { return pick },
    get touch() { return touch },
    get shown() { return shown && able },
    get height() { return shown && able ? Math.round(H * k) : 0 }
  }
}
