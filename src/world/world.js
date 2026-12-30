import {terrain} from './terrain.js'
import {city} from './city.js'
import {shadows} from './shade.js'
import {beacons} from './lights.js'
import {clouds} from './clouds.js'
import {airbase} from './base.js'
import {carrier} from './ship.js'

export function world(scene, spot, options) {
  const row = spot.airport || null, pick = row ? row[10][spot.strip || 0] || row[10][0] : null
  let lat = spot.lat, lon = spot.lon
  if (pick) { lat = spot.end ? pick[4] : pick[1]; lon = spot.end ? pick[5] : pick[2] }
  const land = terrain(scene, {lat, lon, airport: row}, options)
  const town = city(scene, land, options), lamps = beacons(scene, land), sky = clouds(scene, land), yard = airbase(scene, land, lamps.material, {...options, den: spot.hangar && row ? {strip: spot.strip || 0, end: spot.end ? 1 : 0} : null})
  const shade = shadows(scene, land, {get stats() { const s = town.stats; s.version += yard.version * 4096; return s }}, town.reach)
  const boat = spot.ship ? carrier(scene, land, {...options, glow: lamps.material}) : null
  let sin = 0, cos = 1
  const self = {
    land, spot, angle: 0, length: 0, width: 0, ident: '', x: 0, z: 0, port: null,
    shared: land.shared,
    along: (x, z) => (x - self.x) * sin - (z - self.z) * cos,
    across: (x, z) => (x - self.x) * cos + (z - self.z) * sin,
    height: boat ? (x, z) => { const d = boat.deck(x, z); return d === null ? land.height(x, z) : d } : land.height,
    kind: boat ? (x, z) => boat.deck(x, z) === null ? land.surface(x, z) : 0 : (x, z) => yard.paved(x, z) ? 0 : land.surface(x, z),
    ship: boat,
    tick(cam, focus, speed, clear, dt) { land.tick(cam, focus, speed); town.tick(cam, focus, dt); yard.tick(cam, dt); sky.tick(cam, clear, dt); lamps.tick(cam, options.renderer ? options.renderer.domElement.height : 768, 1 - sky.inside); if (boat) boat.tick(dt) },
    sky,
    dispose() { if (boat) boat.dispose(); yard.dispose(); sky.dispose(); lamps.dispose(); shade.dispose(); town.dispose(); land.dispose() },
    strike: yard.hit,
    crew: yard.crew,
    yard,
    shadow: shade.update,
    hit: town.hit,
    aim(p, index = 0, end = 0) {
      const s = p.strips[index] || p.strips[0], k = end ? -1 : 1
      self.angle = Math.atan2(k * s.ux, -k * s.uz)
      self.length = s.len
      self.width = s.half * 2
      self.ident = s.ids[end ? 1 : 0]
      self.x = end ? s.bx : s.ax
      self.z = end ? s.bz : s.az
      sin = Math.sin(self.angle)
      cos = Math.cos(self.angle)
      self.port = p.row
    },
    home() {
      if (land.home && land.home.ready) self.aim(land.home, spot.strip || 0, spot.end ? 1 : 0)
      else if (!land.home) { self.angle = 0; self.length = 0; self.width = 0; self.ident = ''; self.x = 0; self.z = 0; sin = 0; cos = 1; self.port = null }
    },
    async prepare(distance, ground, side = 0) {
      if (land.home) {
        await land.home.promise
        self.aim(land.home, spot.strip || 0, spot.end ? 1 : 0)
      }
      let x = self.x - sin * distance + cos * side, z = self.z + cos * distance + sin * side, heading = 0
      if (spot.hangar && land.home) {
        await land.prepare({x, z})
        await Promise.race([yard.warm(land.home), new Promise(r => setTimeout(r, 12000))])
        if (yard.den) { x = yard.den.x; z = yard.den.z; heading = yard.den.heading }
      }
      await land.prepare({x, z, ground, heading})
      sky.place(land.height(self.x, self.z), options.cover ? options.cover() : 1)
      await town.warm(x, z)
      if (land.home) await Promise.race([yard.warm(land.home), new Promise(r => setTimeout(r, 2500))])
    },
    get base() { return land.height(self.x, self.z) },
    runway(x, z, vx, vz) {
      for (const p of land.pads) {
        if (!p.ready) continue
        for (const s of p.strips) {
          const dx = x - s.ax, dz = z - s.az, along = dx * s.ux + dz * s.uz, across = dx * s.uz - dz * s.ux
          if (along < -80 || along > s.len + 80 || Math.abs(across) > s.half + 10) continue
          const fwd = vx * s.ux + vz * s.uz >= 0, end = fwd ? 0 : 1
          return {code: p.row[1] || p.row[0], ident: s.ids[end], past: (fwd ? along : s.len - along) - (s.inset[end] || 0), across, length: s.len, half: s.half, on: along >= 0 && along <= s.len && Math.abs(across) <= s.half}
        }
      }
      return null
    },
    weather(amount) { sky.place(land.height(self.x, self.z), amount) },
    get stats() { return {...land.stats, city: town.stats, clouds: sky.count} },
    show(night) { land.shared.night.value = +night; land.show() }
  }
  return self
}
