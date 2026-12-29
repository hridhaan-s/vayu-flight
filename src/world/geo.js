const RAD = Math.PI / 180
const E2 = 0.00669437999014

export const CIRCLE = 40075016.686
export const mercX = lon => (lon + 180) / 360
export const mercY = lat => 0.5 - Math.asinh(Math.tan(lat * RAD)) / (2 * Math.PI)
export const mercLat = y => Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) / RAD
export const mercLon = x => x * 360 - 180

export function frame(lat0, lon0) {
  const p0 = lat0 * RAD, l0 = lon0 * RAD, s0 = Math.sin(p0), c0 = Math.cos(p0)
  const R = 6378137 * Math.sqrt(1 - E2) / (1 - E2 * s0 * s0)
  const spot = {lat: 0, lon: 0}, a = {x: 0, z: 0}
  function local(lat, lon, out) {
    const p = lat * RAD, d = lon * RAD - l0, sp = Math.sin(p), cp = Math.cos(p), cd = Math.cos(d)
    const k = 2 * R / (1 + s0 * sp + c0 * cp * cd)
    out.x = k * cp * Math.sin(d)
    out.z = -k * (c0 * sp - s0 * cp * cd)
    return out
  }
  function geo(x, z, out) {
    const y = -z, rho = Math.hypot(x, y)
    if (rho < 1e-7) { out.lat = lat0; out.lon = lon0; return out }
    const c = 2 * Math.atan(rho / (2 * R)), sc = Math.sin(c), cc = Math.cos(c)
    out.lat = Math.asin(cc * s0 + y * sc * c0 / rho) / RAD
    out.lon = (l0 + Math.atan2(x * sc, rho * c0 * cc - y * s0 * sc)) / RAD
    return out
  }
  function north(x, z) {
    geo(x, z, spot)
    local(Math.min(89.9, spot.lat + 0.01), spot.lon, a)
    return Math.atan2(a.x - x, -(a.z - z))
  }
  return {lat: lat0, lon: lon0, R, s0, c0, l0, local, geo, north}
}

export function distance(lat1, lon1, lat2, lon2) {
  const a = Math.sin((lat2 - lat1) * RAD / 2), b = Math.sin((lon2 - lon1) * RAD / 2)
  return 2 * 6371008.8 * Math.asin(Math.min(1, Math.sqrt(a * a + Math.cos(lat1 * RAD) * Math.cos(lat2 * RAD) * b * b)))
}

export function bearing(lat1, lon1, lat2, lon2) {
  const p1 = lat1 * RAD, p2 = lat2 * RAD, d = (lon2 - lon1) * RAD
  return Math.atan2(Math.sin(d) * Math.cos(p2), Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(d))
}
