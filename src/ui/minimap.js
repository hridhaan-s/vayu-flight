import {CIRCLE, mercX, mercY} from '../world/geo.js'

const IMAGERY = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/'

export function minimap() {
  const Z = 11, N = 2 ** Z, sheet = document.createElement('canvas'), pen = sheet.getContext('2d'), cache = new Map()
  sheet.width = sheet.height = 768
  let ox = NaN, oy = NaN, stamp = 0, shown = -1

  function tile(x, y) {
    const key = x + '/' + y
    let t = cache.get(key)
    if (!t) {
      t = {bmp: null}
      cache.set(key, t)
      fetch(IMAGERY + Z + '/' + y + '/' + ((x % N) + N) % N).then(r => r.ok ? r.blob() : null).then(b => b && createImageBitmap(b)).then(bmp => { if (bmp) { t.bmp = bmp; stamp++ } }).catch(() => { cache.delete(key) })
      if (cache.size > 40) { const k = cache.keys().next().value; cache.get(k).bmp?.close(); cache.delete(k) }
    }
    return t.bmp
  }

  function compose(tx, ty) {
    pen.fillStyle = '#101c28'
    pen.fillRect(0, 0, 768, 768)
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const bmp = ty + j >= 0 && ty + j < N ? tile(tx + i, ty + j) : null
      if (bmp) pen.drawImage(bmp, (i + 1) * 256, (j + 1) * 256)
    }
    ox = tx; oy = ty; shown = stamp
  }

  return function draw(c, d) {
    const mx = mercX(d.lon) * N, my = mercY(d.lat) * N, tx = Math.floor(mx), ty = Math.floor(my), r = d.r
    if (tx !== ox || ty !== oy || stamp !== shown) compose(tx, ty)
    const k = d.range / r, scale = CIRCLE * Math.cos(d.lat * Math.PI / 180) / N / 256 / k, sin = Math.sin(d.yaw), cos = Math.cos(d.yaw)
    c.save()
    c.translate(d.x, d.y)
    c.beginPath(); c.arc(0, 0, r, 0, 7); c.clip()
    c.save()
    c.rotate(-d.yaw)
    c.scale(scale, scale)
    c.imageSmoothingQuality = 'high'
    c.drawImage(sheet, -(mx - tx + 1) * 256, -(my - ty + 1) * 256)
    c.restore()
    c.fillStyle = 'rgba(4,14,24,.24)'
    c.fillRect(-r, -r, r * 2, r * 2)
    c.lineCap = 'round'
    c.font = '12px C, sans-serif'
    c.textAlign = 'center'
    for (const f of d.fields) {
      for (const s of f.strips) {
        const ax = (s[0] * cos + s[1] * sin) / k, ay = (-s[0] * sin + s[1] * cos) / k, bx = (s[2] * cos + s[3] * sin) / k, by = (-s[2] * sin + s[3] * cos) / k
        c.strokeStyle = 'rgba(3,12,20,.8)'; c.lineWidth = 4.5
        c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke()
        c.strokeStyle = f.home ? '#ffbb55' : '#ffffff'; c.lineWidth = 2
        c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke()
      }
      const lx = (f.x * cos + f.z * sin) / k, ly = (-f.x * sin + f.z * cos) / k
      if (Math.hypot(lx, ly) < r - 16) {
        c.fillStyle = 'rgba(3,12,20,.85)'
        c.fillText(f.code, lx + 1, ly - 9)
        c.fillStyle = f.home ? '#ffbb55' : '#ffffff'
        c.fillText(f.code, lx, ly - 10)
      }
    }
    if (d.zones) for (const f of d.zones) {
      const zx = (f.x * cos + f.z * sin) / k, zy = (-f.x * sin + f.z * cos) / k
      c.strokeStyle = '#ff5d3f'; c.fillStyle = 'rgba(255,93,63,.14)'; c.lineWidth = 1.5
      c.setLineDash([5, 4])
      c.beginPath(); c.arc(zx, zy, f.r / k, 0, 7); c.fill(); c.stroke()
      c.setLineDash([])
    }
    if (d.foes) for (const f of d.foes) {
      let fx = (f.x * cos + f.z * sin) / k, fy = (-f.x * sin + f.z * cos) / k
      const far = Math.hypot(fx, fy), edge = r - 9
      if (far > edge) { fx *= edge / far; fy *= edge / far }
      c.save()
      c.translate(fx, fy)
      if (f.shot) { c.fillStyle = '#ffffff'; c.beginPath(); c.arc(0, 0, 2.2, 0, 7); c.fill() }
      else if (f.mark) { c.strokeStyle = '#ffbb55'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(0, -6); c.lineTo(6, 0); c.lineTo(0, 6); c.lineTo(-6, 0); c.closePath(); c.stroke() }
      else if (f.friend) { c.rotate(f.hdg - d.yaw); c.fillStyle = '#e9edf2'; c.strokeStyle = 'rgba(3,12,20,.9)'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -7.5); c.lineTo(-5.5, 6); c.lineTo(5.5, 6); c.closePath(); c.stroke(); c.fill() }
      else {
        c.rotate(f.hdg - d.yaw)
        c.fillStyle = '#ff5d3f'; c.strokeStyle = 'rgba(3,12,20,.9)'; c.lineWidth = 2
        c.beginPath(); c.moveTo(0, -7.5); c.lineTo(-5.5, 6); c.lineTo(5.5, 6); c.closePath(); c.stroke(); c.fill()
        if (f.focus) { c.strokeStyle = '#ff5d3f'; c.lineWidth = 1.2; c.beginPath(); c.arc(0, 0, 11, 0, 7); c.stroke() }
      }
      c.restore()
    }
    c.restore()
    c.save()
    c.translate(d.x, d.y)
    c.strokeStyle = 'rgba(141,255,184,.75)'; c.lineWidth = 1.5
    c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke()
    c.strokeStyle = 'rgba(141,255,184,.28)'; c.lineWidth = 1
    c.beginPath(); c.arc(0, 0, r / 2, 0, 7); c.stroke()
    c.fillStyle = '#ffffff'; c.strokeStyle = 'rgba(3,12,20,.9)'; c.lineWidth = 2
    c.beginPath(); c.moveTo(0, -9); c.lineTo(-6.5, 7); c.lineTo(0, 3.5); c.lineTo(6.5, 7); c.closePath(); c.stroke(); c.fill()
    c.font = '13px C, sans-serif'; c.textAlign = 'center'; c.fillStyle = '#8dffb8'
    c.save(); c.fillStyle = '#0a0f12'; c.beginPath(); c.arc(-r * sin, -r * cos, 8, 0, 7); c.fill(); c.restore()
    c.fillText('N', -r * sin, 4.5 - r * cos)
    c.fillStyle = 'rgba(141,255,184,.7)'; c.font = '11px C, sans-serif'
    c.fillText(Math.round(d.range / 1000) + ' KM', 0, r - 7)
    c.restore()
  }
}
