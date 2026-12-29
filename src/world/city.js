import * as T from 'three'
import code from '../../build/city.worker.txt'
import {BEND, HAZE} from './surface.js'
import {CIRCLE, mercX, mercY, mercLat} from './geo.js'
import {source} from './aero.js'
import {build} from './blocks.js'

const vertex = `
attribute float ground;
attribute vec4 tint;
attribute float run;
uniform float reach;
uniform float rise;
varying vec3 vColor;
varying vec3 vNormal;
varying vec3 vView;
varying vec2 vWall;
varying float vTop;
varying float vSeed;
varying vec2 vWorld;
${BEND}
void main() {
  vec3 p = vec3(position.x, ground, position.z);
  vec3 w = (modelMatrix * vec4(p, 1.)).xyz;
  float grow = (1. - smoothstep(reach * .78, reach, distance(w.xz, cameraPosition.xz))) * rise;
  p.y += position.y * grow;
  vColor = pow(tint.rgb, vec3(2.2));
  vSeed = tint.a * 255.;
  vNormal = normal;
  vWall = vec2(run, position.y);
  vTop = p.y;
  vWorld = w.xz;
  vec4 mv = bend(p);
  vView = mv.xyz;
  gl_Position = grow > .003 ? projectionMatrix * mv : vec4(2., 2., 2., 1.);
}
`

const fragment = `
uniform float night;
uniform float relief;
uniform sampler2D cloudShade;
uniform vec4 cloudBox;
varying vec2 vWorld;
varying vec3 vColor;
varying vec3 vNormal;
varying vec3 vView;
varying vec2 vWall;
varying float vTop;
varying float vSeed;
${HAZE}
float rnd(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec3 n = normalize(vNormal), col = vColor;
  float roof = step(.5, n.y), glowing = 0.;
  if (roof < .5) {
    vec2 cell = vec2(vWall.x / 3.6, vWall.y / 3.2), f = fract(cell), id = floor(cell);
    float soft = clamp(1.4 - max(fwidth(cell.x), fwidth(cell.y)) * 2.4, 0., 1.);
    float pane = step(.2, f.x) * step(f.x, .8) * step(.3, f.y) * step(f.y, .78) * step(0., vWall.y) * soft;
    float pick = rnd(id + vSeed);
    col = mix(col, col * .42 + vec3(.015, .025, .04), pane * (.55 + .4 * pick));
    col *= .7 + .3 * smoothstep(0., 3.5, vWall.y);
    col *= .62 + .6 * clamp(dot(n, sun) * 1.1 + .12, 0., 1.);
    glowing = pane * step(.58, pick);
  } else {
    col *= mix(1., .58 + .66 * clamp(sun.y * 1.25 + .1, 0., 1.), relief);
    col *= .96 + .08 * rnd(vec2(vSeed, 3.));
  }
  col *= 1.12;
  if (cloudBox.w > 0.) col *= mix(vec3(1.), vec3(.56, .6, .7), min(1., texture2D(cloudShade, (vWorld - cloudBox.xy) * cloudBox.z + .5).r) * cloudBox.w);
  if (night > 0.) col = mix(col, col * vec3(.06, .1, .2) + vec3(1., .66, .3) * glowing * .9, night);
  gl_FragColor = vec4(veil(col, vView, vTop), 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

export function city(scene, land, options = {}) {
  const Z = 14, SCALE = 2 ** Z, REACH = options.reach || 5200, N = 41, F = land.frame
  const group = new T.Group(), tiles = new Map(), waiting = new Map(), g = {lat: 0, lon: 0}, p = {x: 0, z: 0}
  let worker = null, seq = 0, busy = 0, disposed = false, frame = 0, built = 0, drawn = 0, version = 0, rising = false, quality = 1, slow = 0, seen = 0, calm = 0
  group.renderOrder = 2
  scene.add(group)

  try {
    worker = new Worker(URL.createObjectURL(new Blob([code], {type: 'text/javascript'})))
    worker.onmessage = e => {
      const w = waiting.get(e.data.id)
      if (!w) return
      waiting.delete(e.data.id)
      if (e.data.error) w.no(Error(e.data.error)); else w.yes(e.data.out)
    }
    worker.onerror = () => {
      worker = null
      for (const w of waiting.values()) w.no(Error('worker'))
      waiting.clear()
    }
  } catch (e) {
    worker = null
  }

  function run(job) {
    if (!worker) return build(job)
    return new Promise((yes, no) => {
      job.id = ++seq
      waiting.set(job.id, {yes, no})
      worker.postMessage(job, [job.grid.buffer])
    })
  }

  async function load(t) {
    t.state = 1
    busy++
    try {
      const url = (await source()).replace('{z}', Z).replace('{x}', t.x).replace('{y}', t.y)
      await land.need(t.cx, t.cz).catch(() => {})
      if (disposed || t.dead) return
      const grid = new Float32Array(N * N)
      for (let j = 0; j < N; j++) {
        const lat = mercLat((t.y + Math.min(0.998, Math.max(0.002, j / (N - 1)))) / SCALE)
        for (let i = 0; i < N; i++) {
          F.local(lat, (t.x + Math.min(0.998, Math.max(0.002, i / (N - 1)))) / SCALE * 360 - 180, p)
          grid[j * N + i] = land.height(p.x, p.z)
        }
      }
      const out = await run({z: Z, x: t.x, y: t.y, n: N, grid, url, lat: F.lat, lon: F.lon, budget: options.budget || 110000})
      if (disposed || t.dead) return
      t.state = 2
      if (!out.count) return
      const geo = new T.BufferGeometry()
      geo.setAttribute('position', new T.BufferAttribute(out.position, 3))
      geo.setAttribute('ground', new T.BufferAttribute(out.ground, 1))
      geo.setAttribute('normal', new T.BufferAttribute(out.normal, 3, true))
      geo.setAttribute('tint', new T.BufferAttribute(out.tint, 4, true))
      geo.setAttribute('run', new T.BufferAttribute(out.run, 1))
      geo.setIndex(new T.BufferAttribute(out.index, 1))
      geo.boundingSphere = new T.Sphere(new T.Vector3(0, (out.low + out.high) / 2, 0), Math.hypot(t.half * 1.45, (out.high - out.low) / 2 + 10))
      t.mat = new T.ShaderMaterial({uniforms: {...land.shared, reach: {value: REACH}, rise: {value: 0}}, vertexShader: vertex, fragmentShader: fragment})
      t.mesh = new T.Mesh(geo, t.mat)
      t.mesh.position.set(out.cx, 0, out.cz)
      t.mesh.updateMatrixWorld()
      t.mesh.matrixAutoUpdate = false
      t.ends = out.ends
      t.boxes = out.boxes
      t.rings = out.rings
      t.ox = out.cx
      t.oz = out.cz
      t.born = performance.now()
      built += out.count
      version++
      t.mesh.layers.enable(3)
      group.add(t.mesh)
    } catch (e) {
      t.state = 0
      t.retry = frame + 600
    } finally {
      busy--
    }
  }

  function drop(t) {
    t.dead = true
    tiles.delete(t.key)
    if (t.mesh) {
      group.remove(t.mesh)
      t.mesh.geometry.dispose()
      t.mat.dispose()
      built -= t.ends.length
      version++
    }
  }

  function plan(focus) {
    F.geo(focus.x, focus.z, g)
    const size = CIRCLE * Math.cos(g.lat * Math.PI / 180) / SCALE, span = Math.ceil(REACH / size) + 1
    const fx = Math.floor(mercX(g.lon) * SCALE), fy = Math.floor(mercY(g.lat) * SCALE), want = []
    for (let j = -span; j <= span; j++) for (let i = -span; i <= span; i++) {
      const x = fx + i, y = fy + j, key = x + '/' + y
      if (y < 0 || y >= SCALE) continue
      let t = tiles.get(key)
      if (!t) {
        F.local(mercLat((y + 0.5) / SCALE), (x + 0.5) / SCALE * 360 - 180, p)
        t = {key, x: (x % SCALE + SCALE) % SCALE, y, cx: p.x, cz: p.z, half: size / 2, state: 0, retry: 0, mesh: null, mat: null, dead: false, far: 0}
      }
      t.far = Math.hypot(t.cx - focus.x, t.cz - focus.z)
      if (t.far - size * 0.71 > REACH) continue
      if (!tiles.has(key)) tiles.set(key, t)
      if (t.state === 0 && frame >= t.retry) want.push(t)
    }
    want.sort((a, b) => a.far - b.far)
    for (const t of want) { if (busy >= 3) break; load(t) }
    for (const t of [...tiles.values()]) if (Math.hypot(t.cx - focus.x, t.cz - focus.z) - t.half * 1.42 > REACH + 2600 && t.state !== 1) drop(t)
  }

  function tick(cam, focus, dt) {
    if (disposed) return
    if (dt) {
      seen++
      if (dt > 0.0205) slow++
      if (seen >= 45) {
        if (slow > 27) { quality = Math.max(0.38, quality - 0.1); calm = -4 }
        else if (slow < 3 && ++calm > 2) { quality = Math.min(1, quality + 0.04); calm = 0 }
        seen = slow = 0
      }
    }
    if (frame++ % 24 === 0 && cam.position.y - land.height(focus.x, focus.z) < 14000) plan(focus)
    const now = performance.now()
    drawn = 0
    rising = false
    for (const t of tiles.values()) {
      if (!t.mesh) continue
      const d = Math.max(0, Math.hypot(cam.position.x - t.ox, cam.position.z - t.oz) - t.half * 0.9)
      t.mesh.visible = d < REACH
      if (!t.mesh.visible) continue
      const detail = Math.min(1, Math.max(0.16, 1.3 - d / 3600)) * (d < 400 ? 1 : quality), count = Math.max(1, Math.ceil(t.ends.length * detail * detail))
      t.mesh.geometry.setDrawRange(0, t.ends[count - 1])
      t.mat.uniforms.rise.value = Math.min(1, (now - t.born) / 1100)
      if (now - t.born < 1300) rising = true
      drawn += count
    }
  }

  function hit(x, y, z) {
    F.geo(x, z, g)
    const t = tiles.get(Math.floor(mercX(g.lon) * SCALE) + '/' + Math.floor(mercY(g.lat) * SCALE))
    if (!t || !t.boxes) return false
    const b = t.boxes, r = t.rings, lx = x - t.ox, lz = z - t.oz
    for (let i = 0; i < b.length; i += 8) {
      if (lx < b[i] || lx > b[i + 2] || lz < b[i + 1] || lz > b[i + 3] || y > b[i + 4] || y < b[i + 7]) continue
      let inside = false
      for (let k = b[i + 5], end = k + b[i + 6], j = end - 2; k < end; j = k, k += 2) {
        if (r[k + 1] > lz !== r[j + 1] > lz && lx < (r[j] - r[k]) * (lz - r[k + 1]) / (r[j + 1] - r[k + 1]) + r[k]) inside = !inside
      }
      if (inside) return true
    }
    return false
  }

  async function warm(x, z, wait = 2500) {
    const t0 = performance.now()
    plan({x, z})
    while (!disposed && performance.now() - t0 < wait) {
      await new Promise(r => setTimeout(r, 60))
      plan({x, z})
      let near = 0
      for (const t of tiles.values()) if (t.far < 2600 && t.state < 2) near++
      if (!near) break
    }
  }

  function dispose() {
    disposed = true
    for (const t of [...tiles.values()]) drop(t)
    scene.remove(group)
    if (worker) worker.terminate()
    for (const w of waiting.values()) w.no(Error('closed'))
    waiting.clear()
  }

  return {tick, hit, warm, dispose, reach: REACH, get stats() { return {tiles: tiles.size, built, drawn, busy, version, rising, quality} }}
}
