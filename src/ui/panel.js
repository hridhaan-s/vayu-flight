const W = 1366, H = 164, TOP = 40, RAD = Math.PI / 180
const IVORY = '#e8e2d0', FAINT = 'rgba(232,226,208,.5)', GREEN = '#63e08f', AMBER = '#ffb84d', RED = '#ff5d3f', SKY = '#3f7cad', SOIL = '#77542f', DARK = '#0a0c0e'
const KEYS = [
  ['ENG', 'KeyI', 'I'], ['PARK', 'KeyP', 'P'], ['GEAR', 'KeyG', 'G'], ['FLAPS', 'KeyF', 'F'], ['BRAKE', 'KeyB', 'B', 1], ['A/B', 'Space', 'SPC', 1], ['LEVEL', 'KeyL', 'L'], ['ALT HOLD', 'KeyH', 'H'], ['FLARE', 'KeyX', 'X'],
  ['HUD', 'KeyU', 'U'], ['RADIO', 'KeyJ', 'J'], ['VIEW', 'KeyC', 'C'], ['TOP', 'KeyV', 'V'], ['MAP', 'KeyM', 'M'], ['TIME', 'KeyT', 'T'], ['SKY', 'KeyO', 'O'], ['RESET', 'KeyR', 'R'], ['PAUSE', 'Escape', 'ESC'], ['HIDE', 'KeyN', 'N']
]
const LAMPS = [['A/B', AMBER], ['AIR BRK', AMBER], ['PARK BRK', AMBER], ['ALT HOLD', GREEN], ['LEVEL', GREEN], ['STALL', RED], ['PULL UP', RED], ['OVER G', RED], ['FUEL LOW', AMBER], ['CAUTION', RED]]
const KMH = [0, 100, 200, 300, 400, 600, 800, 1000, 1200, 1400, 1600], KNOT = [0, 50, 100, 150, 200, 300, 400, 500, 600, 700, 800]
const CLIMB = [0, 5, 10, 20, 50, 100, 300], FPM = [0, 1, 2, 4, 10, 20, 60]
const GX = [216, 332, 448, 564, 680, 796], GY = TOP + 62, R = 52
const SMALL = [[884, 72], [942, 72], [884, 133], [942, 133]], SR = 25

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
  const rim = g.createLinearGradient(x - r, y - r, x + r, y + r)
  rim.addColorStop(0, '#59636d')
  rim.addColorStop(.45, '#2b3239')
  rim.addColorStop(1, '#14181c')
  g.fillStyle = '#07090b'
  g.beginPath(); g.arc(x, y + 1.5, r + ring + 1, 0, 7); g.fill()
  g.fillStyle = rim
  g.beginPath(); g.arc(x, y, r + ring, 0, 7); g.fill()
  const glass = g.createRadialGradient(x - r * .3, y - r * .4, r * .1, x, y, r)
  glass.addColorStop(0, '#191d21')
  glass.addColorStop(1, '#07090a')
  g.fillStyle = glass
  g.beginPath(); g.arc(x, y, r, 0, 7); g.fill()
  g.strokeStyle = '#000'
  g.lineWidth = 1
  g.beginPath(); g.arc(x, y, r + .5, 0, 7); g.stroke()
}

function screw(g, x, y) {
  g.fillStyle = '#454e57'
  g.beginPath(); g.arc(x, y, 2.2, 0, 7); g.fill()
  g.strokeStyle = '#12161a'
  g.lineWidth = .9
  g.beginPath(); g.moveTo(x - 1.5, y - 1); g.lineTo(x + 1.5, y + 1); g.stroke()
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

function slot(g, x, y, w, h) {
  g.fillStyle = '#050607'
  g.fillRect(x, y, w, h)
  g.strokeStyle = '#3a424a'
  g.lineWidth = 1
  g.strokeRect(x + .5, y + .5, w - 1, h - 1)
}

function cap(g, text, x, y, lit) {
  g.fillStyle = lit ? AMBER : '#b9b3a2'
  g.beginPath(); g.roundRect(x - 7, y - 6, 14, 12, 2); g.fill()
  g.fillStyle = 'rgba(0,0,0,.35)'
  g.fillRect(x - 7, y + 4.5, 14, 1.5)
  word(g, text, x, y + .5, 9.5, '#12161a')
}

export function panel(root, o) {
  const el = document.createElement('div'), canvas = document.createElement('canvas'), c = canvas.getContext('2d'), still = document.createElement('canvas'), s = still.getContext('2d'), rose = document.createElement('canvas'), keys = document.createElement('div')
  const buttons = {}, memo = {}
  let k = 1, ratio = 1, shown = true, able = true, feet = false, tank = 10, twin = true, peak = 1, range = 0, spans = [9000, 20000, 45000], ready = false
  el.id = 'panel'
  keys.className = 'keys'
  el.append(canvas, keys)
  root.append(el)
  for (const [name, code, legend, held] of KEYS) {
    const b = document.createElement('button')
    b.type = 'button'
    b.tabIndex = -1
    b.innerHTML = '<span class="name">' + name + '</span><span class="led"></span><span class="cap">' + legend + '</span>'
    if (code === 'KeyU') b.classList.add('gap')
    if (code === 'KeyN') b.classList.add('end')
    if (held) {
      b.onpointerdown = e => { e.preventDefault(); b.setPointerCapture(e.pointerId); o.hold(code, 1); b.classList.add('down') }
      b.onlostpointercapture = () => { o.hold(code, 0); b.classList.remove('down') }
    } else {
      b.onpointerdown = e => e.preventDefault()
      b.onclick = () => { b.blur(); o.command(code) }
    }
    buttons[code] = b
    keys.append(b)
  }
  canvas.onpointerdown = e => {
    const box = canvas.getBoundingClientRect(), x = (e.clientX - box.left) / k, y = (e.clientY - box.top) / k
    if (x < 152 && y > 8) { range = (range + 1) % spans.length; e.preventDefault() }
  }

  function faces() {
    const g = s
    g.setTransform(k * ratio, 0, 0, k * ratio, 0, 0)
    g.clearRect(0, 0, W, H)
    const body = g.createLinearGradient(0, 0, 0, H)
    body.addColorStop(0, '#2a3037')
    body.addColorStop(.24, '#20262c')
    body.addColorStop(.26, '#191e23')
    body.addColorStop(1, '#101418')
    g.fillStyle = body
    g.fillRect(0, 0, W, H)
    g.fillStyle = '#4a545e'
    g.fillRect(0, 0, W, 1)
    g.fillStyle = '#06080a'
    g.fillRect(152, TOP - 1, W - 152, 1)
    g.fillStyle = 'rgba(255,255,255,.05)'
    g.fillRect(152, TOP, W - 152, 1)

    g.fillStyle = '#07090b'
    g.beginPath(); g.roundRect(5, 6, 144, 153, 6); g.fill()
    const lip = g.createLinearGradient(0, 6, 0, 159)
    lip.addColorStop(0, '#3d464f')
    lip.addColorStop(1, '#1b2026')
    g.fillStyle = lip
    g.beginPath(); g.roundRect(6, 7, 142, 151, 6); g.fill()
    g.fillStyle = '#030405'
    g.beginPath(); g.roundRect(14, 17, 126, 131, 3); g.fill()
    for (let i = 0; i < 5; i++) {
      g.fillStyle = '#12161a'
      g.fillRect(27 + i * 22, 9, 12, 5)
      g.fillRect(27 + i * 22, 151, 12, 5)
      g.fillStyle = '#56616b'
      g.fillRect(27 + i * 22, 9, 12, 1)
      g.fillRect(27 + i * 22, 151, 12, 1)
    }

    for (let i = 0; i < 6; i++) {
      bezel(g, GX[i], GY, R)
      for (const dx of [-1, 1]) for (const dy of [-1, 1]) screw(g, GX[i] + dx * 53, GY + dy * 56)
    }
    for (const p of SMALL) bezel(g, p[0], p[1], SR, 3.5)

    let x = GX[0], y = GY
    const sp = feet ? KNOT : KMH
    for (let i = 0; i < sp.length; i++) {
      const a = i * 33
      tick(g, x, y, a, R - 9, R - 1, 1.6)
      if (i) { const p = P(a, R - 17); word(g, String(sp[i] / (feet ? 10 : 100)), x + p[0], y + p[1], 10.5) }
      if (i < sp.length - 1) {
        tick(g, x, y, a + 16.5, R - 6, R - 1, 1)
        if (i < 4) { tick(g, x, y, a + 8.25, R - 4, R - 1, .8, FAINT); tick(g, x, y, a + 24.75, R - 4, R - 1, .8, FAINT) }
      }
    }
    word(g, feet ? 'KNOTS' : 'KM/H', x, y - 17, 8.5, FAINT)
    word(g, feet ? '×10' : '×100', x, y - 8, 7.5, FAINT)
    slot(g, x - 19, y + 13, 38, 14)

    x = GX[1]
    for (const a of [-60, -45, -30, -20, -10, 10, 20, 30, 45, 60]) tick(g, x, y, a, R - 6, R - (Math.abs(a) % 30 ? 2.5 : 0), Math.abs(a) % 30 ? 1 : 1.6)
    g.fillStyle = IVORY
    g.beginPath(); g.moveTo(x, y - R + 6); g.lineTo(x - 3.5, y - R); g.lineTo(x + 3.5, y - R); g.closePath(); g.fill()

    x = GX[2]
    for (let i = 0; i < 50; i++) tick(g, x, y, i * 7.2, R - (i % 5 ? 5 : 9), R - 1, i % 5 ? .9 : 1.6)
    for (let i = 0; i < 10; i++) { const p = P(i * 36, R - 17); word(g, String(i), x + p[0], y + p[1], 12) }
    word(g, feet ? 'ALT · FT' : 'ALT · M', x, y + 17, 8.5, FAINT)
    word(g, 'QNH 1013', x, y + 27, 7.5, FAINT)
    slot(g, x - 23, y - 29, 46, 15)

    x = GX[4]
    const vs = feet ? FPM : CLIMB
    for (const sign of [1, -1]) for (let i = 0; i < vs.length; i++) {
      const a = -90 + sign * i * 27.5
      if (sign < 0 && !i) continue
      tick(g, x, y, a, R - 8, R - 1, 1.6)
      if (i < vs.length - 1) tick(g, x, y, a + sign * 13.75, R - 5, R - 1, .9)
      const p = P(a, R - 16)
      word(g, String(vs[i]), x + p[0], y + p[1], i > 4 ? 9 : 10.5)
    }
    word(g, 'UP', x - 16, y - 13, 8, FAINT)
    word(g, 'DN', x - 16, y + 13, 8, FAINT)
    word(g, feet ? 'FPM ×1000' : 'M/S', x + 20, y, 8, FAINT)

    x = GX[5]
    for (let v = 0; v <= 110; v += 5) tick(g, x, y, -150 + v * 300 / 110, R - (v % 10 ? 5 : 9), R - 1, v % 10 ? .9 : 1.6, v > 102 ? RED : IVORY)
    for (let v = 0; v <= 100; v += 20) { const p = P(-150 + v * 300 / 110, R - 17); word(g, String(v), x + p[0], y + p[1], 10.5) }
    g.strokeStyle = RED
    g.lineWidth = 2
    g.beginPath(); g.arc(x, y, R - 2, (-150 + 103 * 300 / 110 - 90) * RAD, (150 - 90) * RAD); g.stroke()
    word(g, 'RPM %', x, y + 20, 8.5, FAINT)

    x = SMALL[0][0]; y = SMALL[0][1]
    for (let i = 0; i <= 8; i++) tick(g, x, y, -120 + i * 30, SR - (i % 2 ? 4 : 7), SR - 1, i % 2 ? .8 : 1.4, i < 1 ? RED : IVORY)
    for (let i = 0; i <= 4; i++) { const p = P(-120 + i * 60, SR - 12); word(g, String(+(tank * i / 4).toFixed(1)), x + p[0], y + p[1], 7.5) }
    word(g, 'FUEL', x, y + 8, 7, FAINT)
    word(g, 'T', x, y + 16, 7, FAINT)

    x = SMALL[1][0]; y = SMALL[1][1]
    for (let v = -4; v <= 10; v++) tick(g, x, y, -90 + (v - 1) * 20, SR - (v % 2 ? 4 : 7), SR - 1, v % 2 ? .8 : 1.4, v > 8 || v < -2 ? RED : IVORY)
    for (const v of [-2, 0, 2, 4, 6, 8]) { const p = P(-90 + (v - 1) * 20, SR - 12); word(g, String(v), x + p[0], y + p[1], 7.5) }
    word(g, 'G', x, y + 10, 8, FAINT)

    x = SMALL[2][0]; y = SMALL[2][1]
    g.lineWidth = 2.5
    for (const [a, b, col] of [[8, 13, GREEN], [24, 32, AMBER], [32, 40, RED]]) { g.strokeStyle = col; g.beginPath(); g.arc(x, y, SR - 2.5, (-120 + a * 6 - 90) * RAD, (-120 + b * 6 - 90) * RAD); g.stroke() }
    for (let v = 0; v <= 40; v += 5) tick(g, x, y, -120 + v * 6, SR - (v % 10 ? 4 : 7), SR - 1, v % 10 ? .8 : 1.4)
    for (let v = 0; v <= 40; v += 10) { const p = P(-120 + v * 6, SR - 12); word(g, String(v), x + p[0], y + p[1], 7.5) }
    word(g, 'AOA', x, y + 10, 7, FAINT)

    x = SMALL[3][0]; y = SMALL[3][1]
    for (let i = 0; i < 12; i++) tick(g, x, y, i * 30, SR - (i % 3 ? 4 : 7), SR - 1, i % 3 ? .8 : 1.5)
    for (const [n, a] of [['12', 0], ['3', 90], ['6', 180], ['9', 270]]) { const p = P(a, SR - 12); word(g, n, x + p[0], y + p[1], 7.5) }

    slot(g, 990, 62, 14, 82)
    g.fillStyle = 'rgba(255,184,77,.3)'
    g.fillRect(991, 63, 12, 10)
    for (let i = 0; i <= 4; i++) { g.fillStyle = FAINT; g.fillRect(1006, 143 - i * 17.5, i % 2 ? 3 : 5, 1) }
    word(g, 'THR', 997, 50, 7.5, FAINT)
    slot(g, 1034, 58, 72, 72)
    g.strokeStyle = 'rgba(232,226,208,.22)'
    g.lineWidth = 1
    g.beginPath(); g.moveTo(1070.5, 60); g.lineTo(1070.5, 128); g.moveTo(1036, 94.5); g.lineTo(1104, 94.5); g.stroke()
    g.strokeRect(1052.5, 76.5, 35, 35)
    slot(g, 1034, 146, 72, 9)
    g.fillStyle = FAINT
    g.fillRect(1070, 147, 1, 7)
    word(g, 'STICK', 1118, 62, 7.5, FAINT, 'left')
    word(g, 'RUD', 1126, 136, 7.5, FAINT, 'right')

    g.fillStyle = '#0c0f12'
    g.beginPath(); g.roundRect(1142, 47, 60, 110, 4); g.fill()
    g.strokeStyle = '#353d45'
    g.lineWidth = 1
    g.beginPath(); g.roundRect(1142.5, 47.5, 59, 109, 4); g.stroke()
    word(g, 'GEAR', 1172, 57, 8, FAINT)
    word(g, 'FLAPS', 1172, 122, 8, FAINT)
    LAMPS.forEach((l, i) => {
      const lx = 1212 + (i % 2) * 74, ly = 47 + Math.floor(i / 2) * 22.4
      g.fillStyle = '#07090a'
      g.beginPath(); g.roundRect(lx, ly, 70, 19, 2); g.fill()
      g.strokeStyle = '#2e353c'
      g.beginPath(); g.roundRect(lx + .5, ly + .5, 69, 18, 2); g.stroke()
      word(g, l[0], lx + 35, ly + 10, 9, 'rgba(232,226,208,.13)')
    })

    const n = Math.round(2 * R * k * ratio)
    rose.width = rose.height = n
    const q = rose.getContext('2d')
    q.setTransform(k * ratio, 0, 0, k * ratio, 0, 0)
    q.clearRect(0, 0, 2 * R, 2 * R)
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
    able = w >= 980
    k = w / W
    ratio = Math.min(2, window.devicePixelRatio || 1)
    el.style.transform = 'scale(' + k + ')'
    canvas.width = still.width = Math.round(W * k * ratio)
    canvas.height = still.height = Math.round(H * k * ratio)
    el.hidden = !(shown && able)
    faces()
  }

  function light(code, mode, text) {
    const key = mode + (text || '')
    if (memo[code] === key) return
    memo[code] = key
    const b = buttons[code]
    b.classList.toggle('on', mode === 1)
    b.classList.toggle('warn', mode === 2)
    if (text != null) b.firstChild.textContent = text
  }

  function update(d) {
    if (!shown || !able) return
    const fuelTop = Math.max(.5, Math.ceil(d.fuelMax / 500) / 2)
    if (d.feet !== feet || fuelTop !== tank || !ready) { feet = d.feet; tank = fuelTop; faces() }
    const g = c
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.clearRect(0, 0, canvas.width, canvas.height)
    g.drawImage(still, 0, 0)
    g.setTransform(k * ratio, 0, 0, k * ratio, 0, 0)

    g.save()
    g.beginPath(); g.rect(14, 17, 126, 131); g.clip()
    if (d.map) d.map(g, 77, 84, 58, spans[range])
    else word(g, 'NO MAP', 77, 84, 11, FAINT)
    g.restore()

    let x = GX[0], y = GY
    const v = d.cas * (feet ? 1.94384 : 3.6)
    hand(g, x, y, along(v, feet ? KNOT : KMH) * 33, R - 5)
    hub(g, x, y)
    word(g, 'M ' + d.mach.toFixed(2), x, y + 20.5, 10.5, d.mach >= 1 ? AMBER : IVORY)

    x = GX[1]
    g.save()
    g.beginPath(); g.arc(x, y, R - 7, 0, 7); g.clip()
    g.translate(x, y)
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
    g.strokeStyle = '#111'
    g.lineWidth = 4.6
    g.lineCap = 'round'
    g.beginPath(); g.moveTo(x - 27, y); g.lineTo(x - 10, y); g.lineTo(x - 10, y + 5); g.moveTo(x + 27, y); g.lineTo(x + 10, y); g.lineTo(x + 10, y + 5); g.stroke()
    g.strokeStyle = AMBER
    g.lineWidth = 2.6
    g.beginPath(); g.moveTo(x - 27, y); g.lineTo(x - 10, y); g.lineTo(x - 10, y + 5); g.moveTo(x + 27, y); g.lineTo(x + 10, y); g.lineTo(x + 10, y + 5); g.stroke()
    g.lineCap = 'butt'
    g.fillStyle = AMBER
    g.beginPath(); g.arc(x, y, 2.2, 0, 7); g.fill()
    g.fillStyle = '#050607'
    g.beginPath(); g.roundRect(x - 17, y + R - 19, 34, 9, 4.5); g.fill()
    g.fillStyle = FAINT
    g.fillRect(x - 5.5, y + R - 19, 1, 9)
    g.fillRect(x + 4.5, y + R - 19, 1, 9)
    g.fillStyle = '#f4f1e8'
    g.beginPath(); g.arc(x + clamp(d.slip * 95, -12, 12), y + R - 14.5, 3.4, 0, 7); g.fill()
    if (d.nav && d.nav.on) {
      const gx = x + R - 12
      g.fillStyle = 'rgba(5,6,7,.72)'
      g.fillRect(gx - 4, y - 26, 8, 52)
      g.fillStyle = '#f4f1e8'
      for (const dy of [-20, -10, 10, 20]) { g.beginPath(); g.arc(gx, y + dy, 1.2, 0, 7); g.fill() }
      g.fillRect(gx - 4, y - .5, 8, 1)
      const gy = y + clamp(d.nav.glide / .7, -1, 1) * 20
      g.fillStyle = Math.abs(d.nav.glide) < .35 ? GREEN : AMBER
      g.beginPath(); g.moveTo(gx, gy - 4.5); g.lineTo(gx + 3.6, gy); g.lineTo(gx, gy + 4.5); g.lineTo(gx - 3.6, gy); g.closePath(); g.fill()
    }

    x = GX[2]
    const alt = d.alt * (feet ? 3.28084 : 1)
    hand(g, x, y, (alt % 1000) * .36, R - 5)
    hub(g, x, y)
    word(g, String(Math.max(0, Math.round(alt))).padStart(5, '0'), x, y - 21, 11.5)

    x = GX[3]
    g.save()
    g.translate(x, y)
    g.rotate(-d.hdg * RAD)
    g.drawImage(rose, -R, -R, 2 * R, 2 * R)
    g.restore()
    if (d.nav) {
      g.save()
      g.translate(x, y)
      g.rotate((d.nav.bearing - d.hdg) * RAD)
      g.fillStyle = AMBER
      g.beginPath(); g.moveTo(0, -R + 9); g.lineTo(-4, -R + 17); g.lineTo(4, -R + 17); g.closePath(); g.fill()
      g.restore()
      g.save()
      g.translate(x, y)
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
      word(g, d.nav.label, x - 56, GY - 57, 8.5, AMBER, 'left')
      word(g, d.nav.range, x + 56, GY - 57, 8.5, AMBER, 'right')
    }
    g.strokeStyle = IVORY
    g.lineWidth = 1.5
    g.beginPath(); g.moveTo(x, y - 7); g.lineTo(x, y + 8); g.moveTo(x - 7, y - 1); g.lineTo(x + 7, y - 1); g.moveTo(x - 3.5, y + 6); g.lineTo(x + 3.5, y + 6); g.stroke()
    g.fillStyle = AMBER
    g.beginPath(); g.moveTo(x, y - R + 7); g.lineTo(x - 4, y - R - 1); g.lineTo(x + 4, y - R - 1); g.closePath(); g.fill()

    x = GX[4]
    const rate = feet ? d.vs * .19685 : d.vs
    hand(g, x, y, -90 + Math.sign(rate) * along(Math.abs(rate), feet ? FPM : CLIMB) * 27.5, R - 5)
    hub(g, x, y)

    x = GX[5]
    const rpm = clamp(d.rpm * 100, 0, 110)
    if (d.twin) hand(g, x, y, -150 + clamp(rpm - 1.2 + Math.sin(d.t * .9) * .4, 0, 110) * 300 / 110, R - 12, 7, 2.2, '#b9c2c9')
    hand(g, x, y, -150 + rpm * 300 / 110, R - 5)
    hub(g, x, y)
    word(g, Math.round(rpm) + '', x, y - 18, 11)
    if (d.burn) word(g, 'A/B', x, y + 31, 9, AMBER)

    x = SMALL[0][0]; y = SMALL[0][1]
    hand(g, x, y, -120 + clamp(d.fuel / 1000 / tank, 0, 1) * 240, SR - 4, 5, 2)
    hub(g, x, y, 3)
    x = SMALL[1][0]; y = SMALL[1][1]
    peak = Math.max(peak, d.g)
    hand(g, x, y, -90 + (clamp(peak, -4, 10) - 1) * 20, SR - 4, 0, 1.2, AMBER)
    hand(g, x, y, -90 + (clamp(d.g, -4, 10) - 1) * 20, SR - 4, 5, 2)
    hub(g, x, y, 3)
    x = SMALL[2][0]; y = SMALL[2][1]
    hand(g, x, y, -120 + clamp(d.aoa, 0, 40) * 6, SR - 4, 5, 2)
    hub(g, x, y, 3)
    x = SMALL[3][0]; y = SMALL[3][1]
    const now = new Date(), sec = now.getSeconds(), min = now.getMinutes() + sec / 60, hr = now.getHours() % 12 + min / 60
    hand(g, x, y, hr * 30, SR - 12, 3, 2.4)
    hand(g, x, y, min * 6, SR - 5, 4, 1.8)
    hand(g, x, y, sec * 6, SR - 4, 6, .9, AMBER)
    hub(g, x, y, 2.6)

    const lever = 143 - clamp(d.throttle, 0, 1) * 70 - (d.burn ? 9 : 0)
    g.fillStyle = '#0d1114'
    g.fillRect(985, lever - 4, 24, 10)
    const grip = g.createLinearGradient(0, lever - 5, 0, lever + 5)
    grip.addColorStop(0, d.burn ? '#ffd08a' : '#f2efe6')
    grip.addColorStop(.5, d.burn ? AMBER : '#aab3ba')
    grip.addColorStop(1, d.burn ? '#b5731c' : '#59636c')
    g.fillStyle = grip
    g.beginPath(); g.roundRect(985, lever - 5, 24, 10, 2); g.fill()
    cap(g, 'W', 1020, 70, d.keys.KeyW)
    cap(g, 'S', 1020, 136, d.keys.KeyS)
    word(g, Math.round(d.throttle * 100) + '', 997, 153, 9, d.burn ? AMBER : IVORY)

    const sx = 1070 + clamp(d.stick.x, -1, 1) * 33, sy = 94 + clamp(d.stick.y, -1, 1) * 33
    g.strokeStyle = 'rgba(232,226,208,.4)'
    g.lineWidth = 1
    g.beginPath(); g.moveTo(1070, 94); g.lineTo(sx, sy); g.stroke()
    g.fillStyle = IVORY
    g.beginPath(); g.arc(sx, sy, 4.2, 0, 7); g.fill()
    g.fillStyle = '#12161a'
    g.beginPath(); g.arc(sx, sy, 1.6, 0, 7); g.fill()
    cap(g, '↑', 1070, 50, d.keys.ArrowUp)
    cap(g, '↓', 1070, 138, d.keys.ArrowDown)
    cap(g, 'A', 1024, 94, d.keys.KeyA || d.keys.ArrowLeft)
    cap(g, 'D', 1116, 94, d.keys.KeyD || d.keys.ArrowRight)
    g.fillStyle = Math.abs(d.rudder) > .02 ? AMBER : IVORY
    g.fillRect(1070 + clamp(d.rudder, -1, 1) * 33 - 3, 147, 6, 7)
    cap(g, 'Q', 1024, 150.5, d.keys.KeyQ)
    cap(g, 'E', 1116, 150.5, d.keys.KeyE)

    const moving = d.gear > .02 && d.gear < .98
    for (const [lx, ly] of [[1172, 73], [1158, 95], [1186, 95]]) {
      g.fillStyle = '#050607'
      g.beginPath(); g.arc(lx, ly, 7.5, 0, 7); g.fill()
      g.fillStyle = moving ? RED : d.gear >= .98 ? GREEN : '#161b1f'
      g.beginPath(); g.arc(lx, ly, 5.6, 0, 7); g.fill()
      g.fillStyle = 'rgba(255,255,255,.22)'
      g.beginPath(); g.arc(lx - 1.6, ly - 1.8, 1.7, 0, 7); g.fill()
    }
    for (let i = 0; i < 3; i++) {
      const lit = d.flaps === i
      g.fillStyle = lit ? (i ? GREEN : IVORY) : '#161b1f'
      g.fillRect(1148 + i * 17, 132, 15, 7)
      word(g, ['UP', '½', 'FULL'][i], 1155.5 + i * 17, 147, 7, lit ? IVORY : 'rgba(232,226,208,.3)')
    }
    const blink = Math.floor(d.t * 3.5) % 2 === 0
    const lit = [d.burn, d.brake && !d.grounded, d.parking, d.hold, d.level, d.warn === 'STALL', d.warn === 'PULL UP' && blink, d.g > 8.6, d.fuel / d.fuelMax < .12, (d.warn || !d.online || d.fuel / d.fuelMax < .05) && blink]
    LAMPS.forEach((l, i) => {
      if (!lit[i]) return
      const lx = 1212 + (i % 2) * 74, ly = 47 + Math.floor(i / 2) * 22.4
      g.fillStyle = l[1]
      g.globalAlpha = .16
      g.beginPath(); g.roundRect(lx + 1, ly + 1, 68, 17, 2); g.fill()
      g.globalAlpha = 1
      word(g, l[0], lx + 35, ly + 10, 9, l[1])
    })

    light('KeyI', d.online ? d.rpm > .6 ? 1 : 2 : 0)
    light('KeyP', d.parking ? 2 : 0)
    light('KeyG', moving ? 2 : d.gear >= .98 ? 1 : 0)
    light('KeyF', d.flaps ? 1 : 0)
    light('KeyB', d.brake ? 2 : 0)
    light('Space', d.burn ? 2 : 0)
    light('KeyL', d.level ? 1 : 0)
    light('KeyH', d.hold ? 1 : 0)
    light('KeyX', d.flares > 0 ? 0 : 2, 'FLARE ' + d.flares)
    light('KeyU', d.hud === 0 ? 1 : d.hud === 1 ? 2 : 0, ['HUD', 'HUD DCLT', 'HUD OFF'][d.hud])
    light('KeyJ', d.radio ? 1 : 0)
    light('KeyV', d.view === 3 ? 1 : 0)
    light('KeyC', d.view === 1 ? 1 : 0)
  }

  function show(on) {
    shown = on
    el.hidden = !(shown && able)
  }

  document.fonts && document.fonts.load('12px C').then(() => { if (ready) faces() })

  return {
    el, update, layout, show,
    reset() { peak = 1 },
    get shown() { return shown && able },
    get height() { return shown && able ? Math.round(H * k) : 0 }
  }
}
