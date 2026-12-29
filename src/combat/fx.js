import * as T from 'three'

const rnd = (a, b) => a + Math.random() * (b - a)

export function combatFx(scene) {
  const group = new T.Group()
  scene.add(group)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const pen = canvas.getContext('2d'), grad = pen.createRadialGradient(32, 32, 0, 32, 32, 32)
  grad.addColorStop(0, 'rgba(255,255,255,1)')
  grad.addColorStop(0.45, 'rgba(255,255,255,.62)')
  grad.addColorStop(1, 'rgba(255,255,255,0)')
  pen.fillStyle = grad
  pen.fillRect(0, 0, 64, 64)
  const soft = new T.CanvasTexture(canvas)

  function cloud(count, additive) {
    const geo = new T.BufferGeometry()
    const pos = new T.BufferAttribute(new Float32Array(count * 3), 3), tint = new T.BufferAttribute(new Float32Array(count * 4), 4), rad = new T.BufferAttribute(new Float32Array(count), 1)
    geo.setAttribute('position', pos)
    geo.setAttribute('tint', tint)
    geo.setAttribute('radius', rad)
    geo.setDrawRange(0, 0)
    const mat = new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: additive ? T.AdditiveBlending : T.NormalBlending, uniforms: {tex: {value: soft}, scale: {value: 600}},
      vertexShader: 'attribute float radius;attribute vec4 tint;uniform float scale;varying vec4 c;void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=clamp(scale*radius/max(1.,-p.z),1.,256.);c=tint;}',
      fragmentShader: 'varying vec4 c;uniform sampler2D tex;void main(){vec4 t=texture2D(tex,gl_PointCoord);gl_FragColor=vec4(c.rgb,c.a*t.a);}'
    })
    const points = new T.Points(geo, mat)
    points.frustumCulled = false
    points.renderOrder = additive ? 7 : 6
    group.add(points)
    const p = new Float32Array(count * 6), q = new Float32Array(count * 10)
    let head = 0, used = 0
    function add(x, y, z, vx, vy, vz, r, grow, life, a, cr, cg, cb, drag, rise) {
      const i = head
      head = (head + 1) % count
      used = Math.min(count, used + 1)
      p.set([x, y, z, vx, vy, vz], i * 6)
      q.set([0, life, r, grow, a, cr, cg, cb, drag, rise], i * 10)
    }
    function update(dt, scale, dim) {
      let n = 0
      for (let i = 0; i < used; i++) {
        const j = i * 6, k = i * 10, life = q[k + 1]
        if (life <= 0) continue
        const age = q[k] += dt
        if (age >= life) { q[k + 1] = 0; continue }
        const slow = Math.exp(-q[k + 8] * dt)
        p[j + 3] *= slow; p[j + 5] *= slow
        p[j + 4] = p[j + 4] * slow + q[k + 9] * dt
        p[j] += p[j + 3] * dt; p[j + 1] += p[j + 4] * dt; p[j + 2] += p[j + 5] * dt
        const t = age / life
        pos.setXYZ(n, p[j], p[j + 1], p[j + 2])
        rad.setX(n, q[k + 2] + q[k + 3] * Math.sqrt(age))
        if (additive) {
          const h = 1 - t
          tint.setXYZW(n, q[k + 5] * (0.4 + 0.6 * h), q[k + 6] * h * h, q[k + 7] * h * h * h, q[k + 4] * h * h)
        } else tint.setXYZW(n, q[k + 5] * dim, q[k + 6] * dim, q[k + 7] * dim, q[k + 4] * Math.pow(1 - t, 1.3) * Math.min(1, age * 9))
        n++
      }
      mat.uniforms.scale.value = scale
      geo.setDrawRange(0, n)
      if (n) pos.needsUpdate = tint.needsUpdate = rad.needsUpdate = true
    }
    return {add, update, clear() { q.fill(0); head = used = 0; geo.setDrawRange(0, 0) }}
  }

  const haze = cloud(2600, false), glow = cloud(900, true)
  const smoke = (x, y, z, vx, vy, vz, o = {}) => { const s = o.shade ?? 0.8; haze.add(x, y, z, vx, vy, vz, o.r ?? 2, o.grow ?? 3, o.life ?? 4, o.a ?? 0.5, o.tint ? o.tint[0] : s, o.tint ? o.tint[1] : s, o.tint ? o.tint[2] : s, o.drag ?? 1, o.rise ?? 0.6) }
  const fire = (x, y, z, vx, vy, vz, o = {}) => glow.add(x, y, z, vx, vy, vz, o.r ?? 2, o.grow ?? 4, o.life ?? 0.6, o.a ?? 1, 1, o.g ?? 0.72, o.b ?? 0.32, o.drag ?? 1.5, o.rise ?? 0)

  function blast(p, v, size = 1, ground = false) {
    fire(p.x, p.y, p.z, v.x, v.y, v.z, {r: 10 * size, grow: 6 * size, life: 0.14, g: 0.95, b: 0.8})
    for (let i = 0; i < 9; i++) fire(p.x, p.y, p.z, v.x * 0.6 + rnd(-13, 13) * size, v.y * 0.6 + rnd(ground ? 2 : -13, 15) * size, v.z * 0.6 + rnd(-13, 13) * size, {r: 3 * size, grow: 9 * size, life: rnd(0.45, 0.95), drag: 2.2})
    for (let i = 0; i < 16; i++) smoke(p.x, p.y, p.z, v.x * 0.4 + rnd(-10, 10) * size, v.y * 0.4 + rnd(ground ? 3 : -8, 12) * size, v.z * 0.4 + rnd(-10, 10) * size, {r: 3.5 * size, grow: 5.5 * size, life: rnd(4.5, 9), a: 0.62, shade: rnd(0.1, 0.24), drag: 1.3, rise: ground ? 2.4 : 1.1})
    for (let i = 0; i < 18; i++) fire(p.x, p.y, p.z, v.x * 0.8 + rnd(-48, 48) * size, v.y * 0.8 + rnd(-30, 55) * size, v.z * 0.8 + rnd(-48, 48) * size, {r: 0.55, grow: 0.1, life: rnd(0.9, 2.2), drag: 0.35, rise: -9.8, g: 0.8, b: 0.4})
    if (ground) for (let i = 0; i < 10; i++) smoke(p.x + rnd(-6, 6), p.y, p.z + rnd(-6, 6), rnd(-14, 14), rnd(2, 12), rnd(-14, 14), {r: 5, grow: 7, life: rnd(3, 6), a: 0.45, tint: [0.62, 0.54, 0.42], drag: 1.6, rise: 0.4})
  }

  const dust = (x, y, z) => smoke(x, y + 0.4, z, rnd(-2, 2), rnd(3, 7), rnd(-2, 2), {r: 1.2, grow: 2.6, life: 1.6, a: 0.5, tint: [0.66, 0.58, 0.46], drag: 2, rise: -1})
  const spark = (x, y, z, v) => { fire(x, y, z, v.x, v.y, v.z, {r: 2.4, grow: 5, life: 0.13, g: 0.92, b: 0.7, drag: 0}); for (let i = 0; i < 5; i++) fire(x, y, z, v.x + rnd(-22, 22), v.y + rnd(-22, 22), v.z + rnd(-22, 22), {r: 0.45, grow: 0.3, life: rnd(0.25, 0.6), drag: 1, rise: -9.8, g: 0.85, b: 0.5}) }

  const MAXT = 420
  const tg = new T.BufferGeometry()
  const th = new T.BufferAttribute(new Float32Array(MAXT * 12), 3), tt = new T.BufferAttribute(new Float32Array(MAXT * 12), 3), tc = new Float32Array(MAXT * 8), ti = new Uint16Array(MAXT * 6)
  for (let i = 0; i < MAXT; i++) {
    tc.set([0, -1, 0, 1, 1, -1, 1, 1], i * 8)
    ti.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3], i * 6)
  }
  tg.setAttribute('position', th)
  tg.setAttribute('tail', tt)
  tg.setAttribute('corner', new T.BufferAttribute(tc, 2))
  tg.setIndex(new T.BufferAttribute(ti, 1))
  tg.setDrawRange(0, 0)
  const tm = new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, side: T.DoubleSide, uniforms: {res: {value: new T.Vector2(1, 1)}, width: {value: 2}},
    vertexShader: 'attribute vec3 tail;attribute vec2 corner;uniform vec2 res;uniform float width;varying vec2 k;void main(){vec4 a=projectionMatrix*modelViewMatrix*vec4(position,1.);vec4 b=projectionMatrix*modelViewMatrix*vec4(tail,1.);if(a.w<.2||b.w<.2){gl_Position=vec4(2.,2.,2.,1.);return;}vec2 d=(a.xy/a.w-b.xy/b.w)*res;float l=length(d);d=l>1e-4?d/l:vec2(1.,0.);vec4 p=mix(b,a,corner.x);float s=clamp(width*70./p.w,width,width*3.2);p.xy+=(vec2(-d.y,d.x)*corner.y+d*(corner.x*2.-1.))*s/res*p.w;gl_Position=p;k=corner;}',
    fragmentShader: 'varying vec2 k;void main(){float y=abs(k.y),core=smoothstep(.36,.1,y),halo=(1.-y)*(1.-y),t=smoothstep(0.,.9,k.x)*smoothstep(1.,.93,k.x)+.13,a=max(core,halo*.5)*t;gl_FragColor=vec4(mix(vec3(1.,.3,.04),vec3(1.,.97,.86),core)*a*1.4,a*.8);}'
  })
  const lines = new T.Mesh(tg, tm)
  lines.frustumCulled = false
  lines.renderOrder = 8
  group.add(lines)
  const ha = new T.Vector3(), ta = new T.Vector3()

  function tracers(ord, w, h, ratio) {
    const n = Math.min(MAXT, ord.rounds)
    for (let i = 0; i < n; i++) {
      ord.round(i, ha, ta, 46)
      for (let j = 0; j < 4; j++) { th.setXYZ(i * 4 + j, ha.x, ha.y, ha.z); tt.setXYZ(i * 4 + j, ta.x, ta.y, ta.z) }
    }
    tm.uniforms.res.value.set(w, h)
    tm.uniforms.width.value = 7.5 * ratio
    tg.setDrawRange(0, n * 6)
    if (n) th.needsUpdate = tt.needsUpdate = true
  }

  const shell = new T.MeshStandardMaterial({color: 0xd9dcdf, metalness: 0.3, roughness: 0.5}), finMat = new T.MeshStandardMaterial({color: 0x6f757c, metalness: 0.3, roughness: 0.6, side: T.DoubleSide})
  const bodyGeo = new T.CylinderGeometry(0.085, 0.085, 2.9, 10).rotateX(Math.PI / 2), noseGeo = new T.ConeGeometry(0.085, 0.34, 10).rotateX(-Math.PI / 2).translate(0, 0, -1.62), finGeo = new T.PlaneGeometry(0.3, 0.62).rotateX(Math.PI / 2).translate(0.235, 0, 1.15)
  const flare = new T.SpriteMaterial({map: soft, color: 0xffc27a, blending: T.AdditiveBlending, depthWrite: false, transparent: true})
  const rockets = new Map(), fwd = new T.Vector3(0, 0, -1)

  function rocket() {
    const g = new T.Group()
    g.add(new T.Mesh(bodyGeo, shell), new T.Mesh(noseGeo, shell))
    for (let i = 0; i < 4; i++) {
      const f = new T.Mesh(finGeo, finMat)
      f.rotation.z = i * Math.PI / 2 + Math.PI / 4
      g.add(f)
    }
    const s = new T.Sprite(flare)
    s.position.z = 1.9
    g.add(s)
    g.userData.glow = s
    group.add(g)
    return g
  }

  function missiles(list, dt) {
    for (const m of list) {
      let g = rockets.get(m)
      if (!g) { g = rocket(); rockets.set(m, g) }
      g.position.copy(m.pos)
      g.quaternion.setFromUnitVectors(fwd, m.dir)
      const s = g.userData.glow, on = m.burning && m.age > 0.25
      s.visible = on
      if (on) {
        s.scale.setScalar(7 + Math.random() * 2.5)
        m.trail += m.vel.length() * dt
        while (m.trail > 0) {
          const back = m.trail + 3
          smoke(m.pos.x - m.dir.x * back + rnd(-0.4, 0.4), m.pos.y - m.dir.y * back + rnd(-0.4, 0.4), m.pos.z - m.dir.z * back + rnd(-0.4, 0.4), m.dir.x * -8, m.dir.y * -8, m.dir.z * -8, {r: 1.1, grow: 2.3, life: 5.5, a: 0.5, shade: 0.9, drag: 1.5, rise: 0.25})
          m.trail -= 16
        }
      }
    }
    for (const [m, g] of rockets) if (m.dead) { group.remove(g); rockets.delete(m) }
  }

  function update(dt, scale, dim) {
    haze.update(dt, scale, dim)
    glow.update(dt, scale, 1)
  }

  function reset() {
    haze.clear()
    glow.clear()
    tg.setDrawRange(0, 0)
    for (const g of rockets.values()) group.remove(g)
    rockets.clear()
  }

  return {smoke, fire, blast, dust, spark, tracers, missiles, update, reset}
}
