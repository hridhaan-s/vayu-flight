const utf8 = new TextDecoder()

export function decode(buffer, want) {
  const b = new Uint8Array(buffer), out = {}
  let p = 0
  const varint = () => {
    let v = 0, s = 1, c
    do { c = b[p++]; v += (c & 127) * s; s *= 128 } while (c & 128)
    return v
  }
  const skip = w => { if (w === 0) varint(); else if (w === 1) p += 8; else if (w === 2) p += varint(); else if (w === 5) p += 4; else p = b.length }
  const view = new DataView(b.buffer, b.byteOffset, b.byteLength)

  function value(end) {
    let v = null
    while (p < end) {
      const tag = varint(), f = tag >> 3
      if (f === 1) { const n = varint(); v = utf8.decode(b.subarray(p, p + n)); p += n }
      else if (f === 2) { v = view.getFloat32(p, true); p += 4 }
      else if (f === 3) { v = view.getFloat64(p, true); p += 8 }
      else if (f === 4 || f === 5) { v = varint(); if (v > 9.2e18) v -= 18446744073709551616 }
      else if (f === 6) { const n = varint(); v = n % 2 ? -(n + 1) / 2 : n / 2 }
      else if (f === 7) v = !!varint()
      else skip(tag & 7)
    }
    return v
  }

  function feature(end, keys, values) {
    const f = {type: 0, props: {}, rings: []}
    let geom = 0, glen = 0
    while (p < end) {
      const tag = varint(), field = tag >> 3
      if (field === 2) { const stop = varint() + p; while (p < stop) { const k = varint(), v = varint(); f.props[keys[k]] = values[v] } }
      else if (field === 3) f.type = varint()
      else if (field === 4) { glen = varint(); geom = p; p += glen }
      else skip(tag & 7)
    }
    p = geom
    const stop = geom + glen
    let x = 0, y = 0, ring = null
    while (p < stop) {
      const head = varint(), cmd = head & 7
      let n = head >> 3
      if (cmd === 1) while (n--) {
        let d = varint(); x += d & 1 ? -(d + 1) / 2 : d / 2
        d = varint(); y += d & 1 ? -(d + 1) / 2 : d / 2
        ring = [x, y]
        f.rings.push(ring)
      } else if (cmd === 2) while (n--) {
        let d = varint(); x += d & 1 ? -(d + 1) / 2 : d / 2
        d = varint(); y += d & 1 ? -(d + 1) / 2 : d / 2
        ring.push(x, y)
      }
    }
    p = end
    return f
  }

  function layer(end) {
    let name = '', extent = 4096
    const keys = [], values = [], spans = []
    while (p < end) {
      const tag = varint(), f = tag >> 3
      if (f === 1) { const n = varint(); name = utf8.decode(b.subarray(p, p + n)); p += n }
      else if (f === 2) { const n = varint(); spans.push(p, p + n); p += n }
      else if (f === 3) { const n = varint(); keys.push(utf8.decode(b.subarray(p, p + n))); p += n }
      else if (f === 4) { const stop = varint() + p; values.push(value(stop)); p = stop }
      else if (f === 5) extent = varint()
      else skip(tag & 7)
    }
    if (want && !want.has(name)) return
    const features = []
    for (let i = 0; i < spans.length; i += 2) { p = spans[i]; features.push(feature(spans[i + 1], keys, values)) }
    out[name] = {extent, features}
    p = end
  }

  while (p < b.length) {
    const tag = varint()
    if (tag >> 3 === 3 && (tag & 7) === 2) { const end = varint() + p; layer(end); p = end } else skip(tag & 7)
  }
  return out
}

export function area(ring) {
  let a = 0
  for (let i = 0, n = ring.length; i < n; i += 2) {
    const j = (i + 2) % n
    a += ring[i] * ring[j + 1] - ring[j] * ring[i + 1]
  }
  return a / 2
}
