import * as T from 'three'
import {BEND, HAZE} from './surface.js'

const CELL = 4200, REACH = 27000, MAX = 1200, SPAN = 64000, MAP = 512

function hash(x, z, k) {
  let h = Math.imul(x, 374761393) ^ Math.imul(z, 668265263) ^ Math.imul(k, 1274126177)
  h = Math.imul(h ^ h >>> 13, 1103515245)
  return ((h ^ h >>> 16) >>> 0) / 4294967296
}

function smooth(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz)
  const a = hash(ix, iz, 9), b = hash(ix + 1, iz, 9), c = hash(ix, iz + 1, 9), d = hash(ix + 1, iz + 1, 9)
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz
}

function sheet() {
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const g = c.getContext('2d')
  let s = 20261229
  const r = () => (s = s * 16807 % 2147483647) / 2147483647
  for (let k = 0; k < 4; k++) {
    const ox = (k % 2) * 256 + 128, oy = (k >> 1) * 256 + 128
    for (let i = 0; i < 52; i++) {
      const a = r() * 3.1416, d = Math.pow(r(), 0.7) * 62, x = ox + Math.cos(a) * d * 1.04, y = oy + 30 - Math.sin(a) * d * 1.05, size = 24 + r() * 32, v = 196 + r() * 59 | 0
      const q = g.createRadialGradient(x, y, 0, x, y, size)
      q.addColorStop(0, `rgba(${v},${v},${v},.5)`)
      q.addColorStop(0.55, `rgba(${v},${v},${v},.26)`)
      q.addColorStop(1, `rgba(${v},${v},${v},0)`)
      g.fillStyle = q
      g.fillRect(x - size, y - size, size * 2, size * 2)
    }
    g.save()
    g.beginPath()
    g.rect(ox - 128, oy - 128, 256, 256)
    g.clip()
    g.globalCompositeOperation = 'destination-in'
    const cut = g.createLinearGradient(0, oy + 34, 0, oy + 74)
    cut.addColorStop(0, 'rgba(0,0,0,1)')
    cut.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = cut
    g.fillRect(ox - 128, oy - 128, 256, 256)
    g.restore()
  }
  const t = new T.CanvasTexture(c)
  t.anisotropy = 2
  return t
}

function billow() {
  const n = 128, data = new Uint8Array(n * n)
  const lattice = (x, y, period, k) => {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), w = v => (v % period + period) % period
    const a = hash(w(ix), w(iy), k), b = hash(w(ix + 1), w(iy), k), c = hash(w(ix), w(iy + 1), k), d = hash(w(ix + 1), w(iy + 1), k)
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let v = 0, weight = 0.5
    for (let o = 0, period = 4; o < 4; o++, period *= 2, weight *= 0.5) v += lattice(x / n * period, y / n * period, period, 50 + o) * weight
    data[y * n + x] = Math.max(0, Math.min(255, v / 0.9375 * 255))
  }
  const t = new T.DataTexture(data, n, n, T.RedFormat)
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.magFilter = T.LinearFilter
  t.minFilter = T.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.needsUpdate = true
  return t
}

function blob() {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  q.addColorStop(0, 'rgba(255,255,255,.62)')
  q.addColorStop(0.6, 'rgba(255,255,255,.3)')
  q.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = q
  g.fillRect(0, 0, 64, 64)
  return c
}

const vertex = `
attribute vec3 centre;
attribute vec4 form;
attribute vec3 lean;
uniform vec3 sun;
uniform float reach;
varying vec2 vUv;
varying vec3 vTone;
varying vec3 vView;
varying float vTop;
${BEND}
void main() {
  vec4 mv = bend(centre);
  float dist = length(mv.xyz), size = form.x;
  float alpha = smoothstep(size * .5, size * 1.45, dist) * (1. - smoothstep(reach * .8, reach, dist)) * form.w;
  vec3 up = viewMatrix[1].xyz, to = -mv.xyz / dist, side = cross(up, to);
  float l = length(side);
  side = l > .08 ? side / l : vec3(1., 0., 0.);
  vec3 top = cross(to, side);
  float kind = floor(form.y), flip = form.y - kind > .5 ? -1. : 1.;
  mv.xyz += side * (position.x * size * 1.22 * flip) + top * (position.y * size * .9);
  vUv = position.xy + .5;
  vTone = vec3(clamp(.24 + form.z * .42 + dot(lean, sun) * .34, 0., 1.), alpha, kind);
  vView = mv.xyz;
  vTop = centre.y + position.y * size * .9;
  gl_Position = alpha > .01 ? projectionMatrix * mv : vec4(2., 2., 2., 1.);
}
`

const fragment = `
uniform sampler2D map;
uniform sampler2D billow;
uniform vec3 lit;
uniform vec3 dusk;
varying vec2 vUv;
varying vec3 vTone;
varying vec3 vView;
varying float vTop;
${HAZE}
void main() {
  vec2 cell = vec2(mod(vTone.z, 2.), floor(vTone.z * .5));
  vec4 t = texture2D(map, (vUv + cell) * .5);
  vec2 q = vUv * 1.35 + vec2(vTone.z * .37, vTone.z * .61);
  float n = texture2D(billow, q).r * .68 + texture2D(billow, q * 3.1).r * .32;
  float a = smoothstep(.2, .6, t.a + (n - .5) * .62) * vTone.y;
  if (a < .006) discard;
  float light = clamp(vTone.x + (vUv.y - .4) * .74 + (t.r - .9) * 1.2 + (n - .5) * .56, 0., 1.);
  vec3 col = mix(dusk, lit, light);
  float s = max(dot(normalize(vView), mat3(viewMatrix) * sun), 0.);
  col += glow * (pow(s, 14.) * (1. - t.a) * 1.3);
  gl_FragColor = vec4(veil(col, vView, vTop), a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

const mist = `
uniform vec3 tone;
uniform float amount;
void main() {
  gl_FragColor = vec4(tone, amount);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

export function clouds(scene, land) {
  const shared = land.shared, quad = new T.PlaneGeometry(1, 1), geo = new T.InstancedBufferGeometry()
  geo.index = quad.index
  geo.setAttribute('position', quad.getAttribute('position'))
  const centre = new T.InstancedBufferAttribute(new Float32Array(MAX * 3), 3), form = new T.InstancedBufferAttribute(new Float32Array(MAX * 4), 4), lean = new T.InstancedBufferAttribute(new Float32Array(MAX * 3), 3)
  for (const a of [centre, form, lean]) a.setUsage(T.DynamicDrawUsage)
  geo.setAttribute('centre', centre)
  geo.setAttribute('form', form)
  geo.setAttribute('lean', lean)
  geo.instanceCount = 0
  const map = sheet(), noise = billow(), lit = {value: new T.Color()}, dusk = {value: new T.Color()}
  const material = new T.ShaderMaterial({uniforms: {...shared, map: {value: map}, billow: {value: noise}, lit, dusk, reach: {value: REACH}}, vertexShader: vertex, fragmentShader: fragment, transparent: true, depthWrite: false})
  const mesh = new T.Mesh(geo, material)
  mesh.frustumCulled = false
  mesh.renderOrder = -2
  scene.add(mesh)
  const tone = {value: new T.Color()}, amount = {value: 0}, depth = {value: 0}
  const fogMat = new T.ShaderMaterial({uniforms: {tone, amount, depth}, vertexShader: 'uniform float depth;\nvoid main() { gl_Position = vec4(position.xy * 2., depth, 1.); }', fragmentShader: mist, transparent: true, depthWrite: false})
  const fog = new T.Mesh(quad, fogMat)
  fog.frustumCulled = false
  fog.renderOrder = -1
  fog.visible = false
  scene.add(fog)
  const sheetCanvas = document.createElement('canvas')
  sheetCanvas.width = sheetCanvas.height = MAP
  const sg = sheetCanvas.getContext('2d'), dab = blob(), shadeTex = new T.CanvasTexture(sheetCanvas)
  shadeTex.flipY = false
  shadeTex.generateMipmaps = false
  shadeTex.minFilter = shadeTex.magFilter = T.LinearFilter
  shared.cloudShade.value = shadeTex
  let puffs = [], order = [], cellX = NaN, cellZ = NaN, base = 1800, frame = 0, inside = 0, cover = 1, disposed = false
  const last = new T.Vector3(9, 9, 9)

  function grow(cam) {
    const cx = Math.floor(cam.x / CELL), cz = Math.floor(cam.z / CELL), n = Math.ceil(REACH / CELL)
    cellX = cx
    cellZ = cz
    puffs = []
    for (let i = cx - n; i <= cx + n; i++) for (let j = cz - n; j <= cz + n; j++) {
      const field = smooth(i / 4.3 + 31.7, j / 4.3 - 12.4)
      if (hash(i, j, 0) > (0.08 + field * 0.8) * cover) continue
      const x = (i + 0.5 + (hash(i, j, 1) - 0.5) * 0.7) * CELL, z = (j + 0.5 + (hash(i, j, 2) - 0.5) * 0.7) * CELL
      if (Math.hypot(x - cam.x, z - cam.z) > REACH + 1800) continue
      const big = hash(i, j, 3), width = 1500 + big * 1900, tall = 420 + big * 900 + hash(i, j, 4) * 260, floor = base + (hash(i, j, 5) - 0.5) * 320, count = 6 + Math.floor(big * 5 + hash(i, j, 6) * 2)
      for (let k = 0; k < count && puffs.length < MAX; k++) {
        const a = hash(i, j, 20 + k) * 6.2832, r = Math.sqrt(hash(i, j, 40 + k)) * width * 0.42, up = Math.pow(hash(i, j, 60 + k), 1.7) * (1 - r / (width * 0.5) * 0.75), size = width * (0.44 + hash(i, j, 80 + k) * 0.22) * (1 - up * 0.42)
        const ox = Math.cos(a) * r, oz = Math.sin(a) * r * 0.8, oy = size * 0.2 + up * tall, len = Math.hypot(ox, oy - tall * 0.35, oz) || 1
        puffs.push({x: x + ox, y: floor + oy, z: z + oz, size, kind: Math.floor(hash(i, j, 100 + k) * 4) + (hash(i, j, 120 + k) > 0.5 ? 0.75 : 0.25), lift: Math.min(1, oy / (tall + 200)), lx: ox / len, ly: (oy - tall * 0.35) / len, lz: oz / len, d: 0})
      }
    }
    order = puffs.slice()
  }

  function paint(cam) {
    const sun = shared.sun.value, flatness = Math.hypot(sun.x, sun.z), k = Math.min(flatness / Math.max(sun.y, 0.001), 2.4) / Math.max(flatness, 0.001), ox = (cellX + 0.5) * CELL, oz = (cellZ + 0.5) * CELL, ground = land.height(cam.x, cam.z), scale = MAP / SPAN
    sg.globalCompositeOperation = 'source-over'
    sg.globalAlpha = 1
    sg.fillStyle = '#000'
    sg.fillRect(0, 0, MAP, MAP)
    sg.globalCompositeOperation = 'lighter'
    for (const p of puffs) {
      const h = Math.max(0, p.y - ground), x = (p.x - sun.x * k * h - ox) * scale + MAP / 2, y = (p.z - sun.z * k * h - oz) * scale + MAP / 2, r = p.size * 0.6 * scale
      sg.globalAlpha = Math.max(0, Math.min(1, (REACH + 900 - Math.hypot(p.x - ox, p.z - oz)) / 5000))
      if (sg.globalAlpha > 0) sg.drawImage(dab, x - r, y - r, r * 2, r * 2)
    }
    shadeTex.needsUpdate = true
    shared.cloudBox.value.set(ox, oz, 1 / SPAN, shared.cloudBox.value.w)
    last.copy(sun)
  }

  function tick(cam, clear, dt) {
    if (disposed) return
    const eye = cam.position, sun = shared.sun.value, night = shared.night.value, warm = 1 - Math.min(1, Math.max(0, (sun.y - 0.16) / 0.3))
    lit.value.setRGB(1, 0.985 - 0.2 * warm, 0.95 - 0.36 * warm).multiplyScalar(1 - 0.84 * night)
    dusk.value.setRGB(0.6 - 0.1 * warm, 0.655 - 0.2 * warm, 0.76 - 0.26 * warm).multiplyScalar(1 - 0.9 * night)
    if (night) { lit.value.b += 0.05; dusk.value.b += 0.02 }
    shared.cloudBox.value.w = 0.62 * (1 - night) * Math.min(1, Math.max(0, (sun.y - 0.02) / 0.1))
    const moved = Math.floor(eye.x / CELL) !== cellX || Math.floor(eye.z / CELL) !== cellZ
    if (moved) grow(eye)
    if (moved || last.distanceToSquared(sun) > 1e-5) paint(eye)
    if (moved || frame++ % 3 === 0) {
      let fogged = 1
      for (const p of puffs) {
        const dx = p.x - eye.x, dy = (p.y - eye.y) * 1.25, dz = p.z - eye.z
        p.d = dx * dx + dy * dy + dz * dz
        const r = p.size * 0.5
        if (p.d < r * r) {
          const q = Math.sqrt(p.d) / r, w = q < 0.42 ? 1 : (1 - q) / 0.58
          fogged *= 1 - w * w * (3 - 2 * w) * 0.9
        }
      }
      inside = 1 - fogged
      order.sort((a, b) => b.d - a.d)
      const c = centre.array, f = form.array, l = lean.array
      for (let i = 0; i < order.length; i++) {
        const p = order[i]
        c[i * 3] = p.x; c[i * 3 + 1] = p.y; c[i * 3 + 2] = p.z
        f[i * 4] = p.size; f[i * 4 + 1] = p.kind; f[i * 4 + 2] = p.lift; f[i * 4 + 3] = 1
        l[i * 3] = p.lx; l[i * 3 + 1] = p.ly; l[i * 3 + 2] = p.lz
      }
      centre.needsUpdate = form.needsUpdate = lean.needsUpdate = true
      geo.instanceCount = order.length
    }
    amount.value += (inside * 0.97 - amount.value) * Math.min(1, (dt || 0.016) * 5)
    fog.visible = amount.value > 0.004
    if (fog.visible) {
      const e = cam.projectionMatrix.elements, d = Math.max(cam.near * 1.5, clear || 1)
      depth.value = (e[14] - e[10] * d) / d
      tone.value.copy(dusk.value).lerp(lit.value, 0.55)
    }
  }

  function place(height, amount = 1) {
    base = Math.round(height + (height > 1800 ? 2300 : 1500))
    cover = amount
    cellX = NaN
  }

  function dispose() {
    disposed = true
    scene.remove(mesh, fog)
    geo.dispose()
    material.dispose()
    fogMat.dispose()
    map.dispose()
    noise.dispose()
    shadeTex.dispose()
    quad.dispose()
  }

  return {tick, place, dispose, get puffs() { return puffs }, get inside() { return amount.value }, get base() { return base }, get count() { return puffs.length }}
}
