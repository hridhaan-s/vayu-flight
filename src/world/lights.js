import * as T from 'three'
import {BEND} from './surface.js'

const vertex = `
attribute vec4 hue;
attribute float slope;
uniform float glare;
uniform float tall;
varying vec4 vHue;
${BEND}
void main() {
  vec3 w = (modelMatrix * vec4(position, 1.)).xyz;
  vec3 to = cameraPosition - w;
  float level = length(to.xz), dist = length(to);
  vec3 col = hue.rgb;
  if (slope > 0.) col = mix(vec3(1., .08, .05), vec3(1., .97, .9), smoothstep(-.0012, .0012, atan(to.y, level) - slope));
  vec4 mv = bend(position);
  gl_Position = projectionMatrix * mv;
  float px = tall * hue.a * .42 / max(-mv.z, 1.);
  gl_PointSize = clamp(px, 1.6, 9.) * (slope > 0. ? 1.35 : 1.);
  vHue = vec4(col, glare * clamp(px / 1.6, .25, 1.) * exp(-dist * 3.2e-5));
}
`

const fragment = `
varying vec4 vHue;
void main() {
  vec2 p = gl_PointCoord - .5;
  float d = dot(p, p) * 4., core = smoothstep(1., 0., d);
  gl_FragColor = vec4(vHue.rgb * (core * core * 1.5 + core * .5) * vHue.a, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

export function beacons(scene, land) {
  const group = new T.Group(), sets = new Map(), glare = {value: 1}, tall = {value: 700}
  const material = new T.ShaderMaterial({uniforms: {curve: land.shared.curve, glare, tall}, vertexShader: vertex, fragmentShader: fragment, transparent: true, blending: T.AdditiveBlending, depthWrite: false})
  let frame = 0, disposed = false
  group.renderOrder = -4
  scene.add(group)

  function build(p) {
    const pos = [], hue = [], slope = []
    const put = (x, z, r, g, b, size, angle = 0, up = .4) => { pos.push(x, land.height(x, z) + up, z); hue.push(r, g, b, size); slope.push(angle) }
    for (const s of p.strips) {
      if (!s.paved) continue
      const nx = -s.uz, nz = s.ux, at = (a, c) => [s.ax + s.ux * a + nx * c, s.az + s.uz * a + nz * c], big = s.len >= 2300 && s.half >= 20
      for (let a = 0; a <= s.len + 1; a += 60) for (const side of [-1, 1]) {
        const q = at(Math.min(a, s.len), side * (s.half + 1.5)), amber = a < 600 || a > s.len - 600
        put(q[0], q[1], 1, amber ? .78 : .95, amber ? .35 : .82, 1)
      }
      for (let c = -s.half + 2; c <= s.half - 1.9; c += Math.max(3, (s.half * 2 - 4) / 10)) {
        let q = at(-1.5, c); put(q[0], q[1], .2, 1, .35, 1.15)
        q = at(-4, c); put(q[0], q[1], 1, .12, .08, 1.05)
        q = at(s.len + 1.5, c); put(q[0], q[1], .2, 1, .35, 1.15)
        q = at(s.len + 4, c); put(q[0], q[1], 1, .12, .08, 1.05)
      }
      if (big) for (let a = 15; a < s.len - 10; a += 30) { const q = at(a, 0); put(q[0], q[1], 1, .96, .86, .72, 0, .2) }
      if (s.lit) for (const end of [0, 1]) {
        const dir = end ? 1 : -1, base = end ? s.len : 0
        for (let d = 60; d <= (big ? 720 : 420); d += 60) {
          for (const c of d === 300 ? [-18, -13.5, -9, -4.5, 0, 4.5, 9, 13.5, 18] : big ? [-1.5, 0, 1.5] : [0]) { const q = at(base + dir * d, c); put(q[0], q[1], 1, .95, .84, 1.1, 0, .6) }
        }
        const spot = Math.min(s.len * .3, s.len >= 2400 ? 420 : 300) + s.inset[end], left = end ? 1 : -1
        for (let i = 0; i < 4; i++) { const q = at(end ? s.len - spot : spot, left * (s.half + 15 + i * 9)); put(q[0], q[1], 1, 1, 1, 2.2, [3.5, 3.17, 2.83, 2.5][i] * Math.PI / 180, .9) }
      }
    }
    if (!pos.length) return null
    const geo = new T.BufferGeometry()
    for (let i = 0; i < pos.length; i += 3) { pos[i] -= p.x; pos[i + 2] -= p.z }
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    geo.setAttribute('hue', new T.Float32BufferAttribute(hue, 4))
    geo.setAttribute('slope', new T.Float32BufferAttribute(slope, 1))
    const points = new T.Points(geo, material)
    points.position.set(p.x, 0, p.z)
    points.frustumCulled = false
    points.updateMatrixWorld()
    group.add(points)
    return points
  }

  function tick(cam, height, clear = 1) {
    if (disposed) return
    const sun = land.shared.sun.value.y, dark = Math.max(land.shared.night.value, 1 - Math.min(1, Math.max(0, (sun - .04) / .34)))
    glare.value = (.34 + .76 * dark) * clear * clear
    tall.value = height / (2 * Math.tan(cam.fov * Math.PI / 360)) * (.75 + .5 * dark)
    if (frame++ % 45) return
    const live = new Set(land.pads)
    for (const p of live) if (p.ready && !sets.has(p)) sets.set(p, build(p))
    for (const [p, o] of sets) if (!live.has(p)) { if (o) { group.remove(o); o.geometry.dispose() } sets.delete(p) }
  }

  function dispose() {
    disposed = true
    for (const o of sets.values()) if (o) o.geometry.dispose()
    sets.clear()
    scene.remove(group)
    material.dispose()
  }

  return {tick, dispose, material}
}
