import * as T from 'three'

const G = 9.80665, BURN = 0.42, MAIN = 36, DROP = 6.9
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const smooth = t => t * t * (3 - 2 * t)
const UP = new T.Vector3(0, 1, 0)

function chute(radius, drop, gores, tones, risers) {
  const geo = new T.SphereGeometry(radius, gores * 3, 8, 0, Math.PI * 2, 0.1, Math.PI / 2 - 0.1).toNonIndexed()
  const p = geo.attributes.position, col = new Float32Array(p.count * 3), c = new T.Color(), v = new T.Vector3()
  for (let i = 0; i < p.count; i += 3) {
    let ax = 0, az = 0
    for (let j = 0; j < 3; j++) { ax += p.getX(i + j); az += p.getZ(i + j) }
    const gore = Math.floor(((Math.atan2(az, ax) / (Math.PI * 2) + 1) % 1) * gores) % gores
    c.setHex(tones[Math.floor(gore / gores * tones.length)])
    for (let j = 0; j < 3; j++) col.set([c.r, c.g, c.b], (i + j) * 3)
  }
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    const flat = Math.hypot(v.x, v.z), part = ((Math.atan2(v.z, v.x) / (Math.PI * 2) + 1) * gores) % 1
    const puff = 1 + 0.055 * Math.sin(Math.PI * part) * flat / radius
    p.setXYZ(i, v.x * puff, v.y * 0.66, v.z * puff)
  }
  geo.setAttribute('color', new T.BufferAttribute(col, 3))
  geo.computeVertexNormals()
  const rig = new T.Group(), dome = new T.Mesh(geo, new T.MeshStandardMaterial({vertexColors: true, side: T.DoubleSide, roughness: 0.92, metalness: 0}))
  dome.position.y = drop
  dome.frustumCulled = false
  const lines = new T.LineSegments(new T.BufferGeometry(), new T.LineBasicMaterial({color: 0xd9d4c4, transparent: true, opacity: 0.75}))
  lines.geometry.setAttribute('position', new T.BufferAttribute(new Float32Array(gores * 6), 3))
  lines.frustumCulled = false
  rig.add(dome, lines)
  function shape(open, breath = 0) {
    const s = (0.09 + 0.91 * smooth(clamp(open, 0, 1))) * (1 + breath), tall = 2 - smooth(clamp(open, 0, 1))
    dome.scale.set(s, tall, s)
    const a = lines.geometry.attributes.position
    for (let i = 0; i < gores; i++) {
      const phi = i / gores * Math.PI * 2, side = Math.cos(phi) < 0 ? -1 : 1
      a.setXYZ(i * 2, side * risers, 0, 0)
      a.setXYZ(i * 2 + 1, Math.cos(phi) * radius * s, drop, Math.sin(phi) * radius * s)
    }
    a.needsUpdate = true
  }
  shape(0)
  return {rig, dome, lines, shape}
}

function figure() {
  const g = new T.Group()
  const suit = new T.MeshStandardMaterial({color: 0x59633d, roughness: 0.92})
  const dark = new T.MeshStandardMaterial({color: 0x16191c, roughness: 0.8})
  const shell = new T.MeshStandardMaterial({color: 0xe7e3d8, roughness: 0.45})
  const web = new T.MeshStandardMaterial({color: 0x9a9480, roughness: 0.9})
  const box = (parent, w, h, d, m, x, y, z) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y, z); parent.add(o); return o }
  const limb = (parent, x, y, z, w, len, m) => { const j = new T.Group(); j.position.set(x, y, z); box(j, w, len, w, m, 0, -len / 2, 0); parent.add(j); return j }
  box(g, 0.4, 0.56, 0.24, suit, 0, 0.32, 0)
  box(g, 0.07, 0.58, 0.26, web, -0.11, 0.32, 0)
  box(g, 0.07, 0.58, 0.26, web, 0.11, 0.32, 0)
  box(g, 0.42, 0.07, 0.26, web, 0, 0.1, 0)
  const head = new T.Mesh(new T.SphereGeometry(0.14, 14, 10), shell)
  head.position.set(0, 0.77, -0.01)
  g.add(head)
  box(g, 0.22, 0.085, 0.07, dark, 0, 0.79, -0.118)
  box(g, 0.1, 0.09, 0.08, dark, 0, 0.705, -0.125)
  const legs = [-1, 1].map(s => {
    const thigh = limb(g, s * 0.11, 0.05, 0, 0.15, 0.44, suit), shin = limb(thigh, 0, -0.44, 0, 0.13, 0.44, suit)
    box(shin, 0.13, 0.1, 0.27, dark, 0, -0.47, -0.06)
    return [thigh, shin]
  })
  const arms = [-1, 1].map(s => {
    const arm = limb(g, s * 0.26, 0.57, 0, 0.11, 0.32, suit), fore = limb(arm, 0, -0.32, 0, 0.1, 0.3, suit)
    box(fore, 0.11, 0.1, 0.11, dark, 0, -0.33, 0)
    return [arm, fore, s]
  })
  function pose(kind) {
    const [hip, knee, shoulder, elbow, spread] = kind === 'sit' ? [1.38, -1.3, 0.62, 0.9, 0.16] : kind === 'hang' ? [0.32, -0.5, 2.82, 0.28, -0.07] : kind === 'raft' ? [1.45, -0.25, 0.5, 0.7, -0.2] : [0.03, 0, 0.12, 0.2, -0.12]
    for (const [thigh, shin] of legs) { thigh.rotation.x = hip; shin.rotation.x = knee }
    for (const [arm, fore, s] of arms) { arm.rotation.x = shoulder; arm.rotation.z = s * spread; fore.rotation.x = elbow }
  }
  function run(t) {
    legs.forEach(([thigh, shin], i) => { const a = t * 9.5 + i * Math.PI; thigh.rotation.x = 0.8 * Math.sin(a); shin.rotation.x = -0.55 - 0.5 * Math.cos(a) })
    arms.forEach(([arm, fore, s], i) => { arm.rotation.x = -0.75 * Math.sin(t * 9.5 + i * Math.PI); arm.rotation.z = s * -0.1; fore.rotation.x = 1.15 })
  }
  function wave(t) {
    const [arm, fore, s] = arms[1]
    arm.rotation.x = 2.95
    arm.rotation.z = s * (-0.32 + 0.3 * Math.sin(t * 7.5))
    fore.rotation.x = 0.18
  }
  pose('sit')
  return {g, pose, wave, run}
}

function chair() {
  const g = new T.Group()
  const frame = new T.MeshStandardMaterial({color: 0x24282c, roughness: 0.7, metalness: 0.3})
  const pack = new T.MeshStandardMaterial({color: 0x3d4439, roughness: 0.9})
  const pull = new T.MeshStandardMaterial({color: 0xe9c21c, roughness: 0.6})
  const box = (w, h, d, m, x, y, z) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y, z); g.add(o); return o }
  box(0.5, 1.02, 0.1, frame, 0, 0.42, 0.2)
  box(0.36, 0.3, 0.22, pack, 0, 1, 0.19)
  box(0.48, 0.12, 0.48, frame, 0, -0.1, -0.02)
  box(0.05, 0.46, 0.3, frame, -0.27, 0.1, 0.06)
  box(0.05, 0.46, 0.3, frame, 0.27, 0.1, 0.06)
  box(0.42, 0.18, 0.2, frame, 0, -0.24, 0.12)
  box(0.17, 0.05, 0.05, pull, 0, 0.03, -0.24)
  const flame = new T.Mesh(new T.ConeGeometry(0.2, 2.8, 12, 1, true), new T.MeshBasicMaterial({color: 0xffd9a0, transparent: true, opacity: 0.9, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide}))
  flame.rotation.x = Math.PI
  flame.position.set(0, -1.75, 0.12)
  const core = new T.Mesh(new T.ConeGeometry(0.09, 1.5, 10, 1, true), new T.MeshBasicMaterial({color: 0xffffff, transparent: true, opacity: 0.95, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide}))
  core.rotation.x = Math.PI
  core.position.set(0, -1.1, 0.12)
  g.add(flame, core)
  return {g, flame, core}
}

export {chute, figure}

export function ejection(scene) {
  const root = new T.Group()
  root.visible = false
  scene.add(root)
  const seat = chair(), man = figure(), body = new T.Group(), raft = new T.Mesh(new T.TorusGeometry(0.78, 0.24, 10, 24), new T.MeshStandardMaterial({color: 0xe8641c, roughness: 0.7}))
  const main = chute(4.3, DROP, 16, [0xe2581c, 0xeeeade, 0x5d683c, 0xc9b98f], 0.22), drogue = chute(0.72, 4.4, 8, [0xe2581c, 0xeeeade], 0.04)
  raft.rotation.x = Math.PI / 2
  raft.visible = false
  main.rig.position.y = 0.92
  drogue.rig.position.set(0, 1.15, 0.2)
  drogue.rig.visible = false
  seat.g.add(drogue.rig)
  body.add(main.rig)
  root.add(seat.g, body, raft)
  const p = new T.Vector3(), v = new T.Vector3(), rel = new T.Vector3(), push = new T.Vector3(), axis = new T.Vector3(0, 1, 0), aim = new T.Vector3(), focus = new T.Vector3(), q = new T.Quaternion(), turn = new T.Quaternion(), wind = new T.Vector3(), tmp = new T.Vector3()
  let phase = '', t = 0, open = 0, rate = 1, since = 0, result = null, hidden = [], junk = [], heading = 0, floor = 0, agl = 0, opened = null, smoke = 0, fold = 0, tumble = 0, water = false, bob = 0

  function scrap(obj, vel, spin, drag) {
    junk.push({obj, vel: vel.clone(), spin, drag, age: 0})
  }

  function fire(o) {
    reset()
    root.visible = true
    phase = 'seat'
    heading = Math.atan2(-o.forward.x, -o.forward.z)
    p.copy(o.offset).applyQuaternion(o.quat).add(o.pos)
    v.copy(o.vel)
    push.set(0, Math.cos(0.3), Math.sin(0.3)).applyQuaternion(o.quat)
    seat.g.quaternion.copy(o.quat)
    seat.g.position.copy(p)
    seat.g.visible = true
    seat.g.add(man.g)
    man.g.position.set(0, 0, 0)
    man.g.quaternion.identity()
    man.pose('sit')
    body.visible = false
    axis.copy(push)
    if (o.glass && o.glass.length) {
      const shell = new T.Group(), box = new T.Box3()
      for (const m of o.glass) { m.updateWorldMatrix(true, false); box.expandByObject(m) }
      box.getCenter(shell.position)
      root.add(shell)
      for (const m of o.glass) {
        const copy = m.clone()
        root.add(copy)
        m.matrixWorld.decompose(copy.position, copy.quaternion, copy.scale)
        shell.attach(copy)
        m.visible = false
        hidden.push(m)
      }
      tmp.set(0, 13, 5).applyQuaternion(o.quat).add(o.vel)
      scrap(shell, tmp, new T.Vector3(-2.6, 0.5, 0.8), 0.03)
    }
  }

  function part(h, w) {
    const rho = w.rho(p.y), mass = phase === 'chute' ? 95 : 210
    const area = phase === 'seat' ? 0.55 : phase === 'drogue' ? 1.45 : 1.2 + (MAIN - 1.2) * smooth(open)
    if (t < BURN) v.addScaledVector(push, 15 * G * h)
    v.y -= G * h
    rel.copy(v).sub(wind)
    const s = rel.length()
    rel.multiplyScalar(1 / (1 + 0.5 * rho * area / mass * s * h))
    v.copy(rel).add(wind)
    p.addScaledVector(v, h)
    t += h
    if (phase === 'chute' && open < 1) open = Math.min(1, open + h / 1.25)
    return s * Math.sqrt(rho / 1.225)
  }

  function update(dt, w) {
    const out = []
    if (!phase) return out
    since += dt
    wind.copy(w.wind)
    for (let i = junk.length - 1; i >= 0; i--) {
      const j = junk[i]
      j.age += dt
      j.vel.y -= G * dt
      rel.copy(j.vel).sub(wind)
      rel.multiplyScalar(1 / (1 + j.drag * rel.length() * dt))
      j.vel.copy(rel).add(wind)
      j.obj.position.addScaledVector(j.vel, dt)
      j.obj.rotateX(j.spin.x * dt)
      j.obj.rotateY(j.spin.y * dt)
      j.obj.rotateZ(j.spin.z * dt)
      if (j.obj.position.y < w.ground(j.obj.position.x, j.obj.position.z) + 0.3 || j.age > 60) {
        if (j.age < 60 && w.dust) w.dust(j.obj.position.x, j.obj.position.y, j.obj.position.z)
        root.remove(j.obj)
        junk.splice(i, 1)
      }
    }
    if (phase === 'down') {
      fold = Math.min(1, fold + dt / 3.2)
      bob += dt
      if (result.alive) {
        const k = smooth(fold)
        if (fold > 0.5) man.wave(bob)
        main.rig.rotation.z = k * 1.74
        main.dome.scale.y = 1 - 0.82 * k
        main.dome.scale.x = main.dome.scale.z = 1 + 0.12 * k
        main.lines.material.opacity = 0.75 * (1 - k)
        if (water) {
          body.position.y = floor + 0.16 + Math.sin(bob * 1.7) * 0.05
          raft.position.set(p.x, floor + 0.12 + Math.sin(bob * 1.7) * 0.05, p.z)
          raft.scale.setScalar(Math.min(1, fold * 4))
        }
      }
      focus.set(p.x, floor + 1.4, p.z)
      return out
    }
    floor = w.ground(p.x, p.z)
    agl = p.y - floor
    const settled = phase === 'chute' && open >= 1 || phase === 'drogue' && t > 2.6
    const want = settled ? clamp(agl / Math.max(1, -v.y) / 8, 1, 40) : 1
    rate += (want - rate) * (1 - Math.exp(-dt * 1.6))
    let left = dt * rate
    while (left > 1e-6 && phase !== 'down') {
      const h = Math.min(left, 0.008)
      left -= h
      const eas = part(h, w)
      if (phase === 'seat' && t >= 0.5) {
        phase = 'drogue'
        drogue.rig.visible = true
        out.push('drogue')
      }
      if (phase === 'drogue' && t >= 1.35 && eas < 118 && p.y < Math.max(5000, floor + 1800)) {
        phase = 'chute'
        open = 0
        opened = {agl: p.y - w.ground(p.x, p.z), t}
        body.visible = true
        body.add(man.g)
        man.g.position.set(0, 0, 0)
        man.g.quaternion.identity()
        man.pose('hang')
        tmp.copy(v)
        scrap(seat.g, tmp, new T.Vector3(1.4, 0.3, 0.6), 0.004)
        root.attach(seat.g)
        axis.copy(rel.copy(v).sub(wind).multiplyScalar(-1).normalize())
        out.push('chute')
      }
      if (phase === 'chute' && open >= 1 && !opened.full) { opened.full = true; out.push('open') }
      floor = w.ground(p.x, p.z)
      if (p.y - (phase === 'chute' ? 1.05 : 0.5) <= floor) {
        water = w.water(p.x, p.z)
        const sink = -v.y, alive = phase === 'chute' && open > 0.75 && sink < 14
        result = {alive, water, sink, phase, open, opened, time: t}
        p.y = floor + (alive ? (water ? 0.16 : 0.93) : 0.4)
        phase = 'down'
        fold = 0
        if (alive) {
          man.pose(water ? 'raft' : 'stand')
          raft.visible = water
          axis.set(0, 1, 0)
        } else {
          man.g.visible = false
          body.visible = false
          if (seat.g.parent === root && !junk.some(j => j.obj === seat.g)) seat.g.visible = false
        }
        out.push(alive ? water ? 'splash' : 'land' : 'impact')
      }
    }
    agl = p.y - floor
    const burning = t < BURN
    seat.flame.visible = seat.core.visible = burning
    if (burning) {
      const f = 0.8 + Math.random() * 0.5
      seat.flame.scale.set(f, 0.8 + Math.random() * 0.6, f)
      smoke -= dt
      if (smoke <= 0 && w.dust) { smoke = 0.03; w.dust(p.x - push.x * 1.6, p.y - push.y * 1.6, p.z - push.z * 1.6) }
    }
    if (phase === 'seat' || phase === 'drogue') {
      seat.g.position.copy(p)
      rel.copy(v).sub(wind)
      if (phase === 'drogue' && rel.lengthSq() > 4) {
        aim.copy(rel).multiplyScalar(-1).normalize()
        tmp.set(0, 1, 0).applyQuaternion(seat.g.quaternion)
        turn.setFromUnitVectors(tmp, aim)
        q.copy(turn).multiply(seat.g.quaternion)
        seat.g.quaternion.slerp(q, 1 - Math.exp(-dt * 4))
        drogue.shape(Math.min(1, (t - 0.5) * 3), 0.04 * Math.sin(since * 23))
      } else {
        tumble = Math.min(1.6, tumble + dt * 3)
        seat.g.rotateX(tumble * dt)
      }
      focus.copy(p)
    }
    if ((phase === 'chute' || phase === 'down') && opened) {
      body.position.copy(p)
      rel.copy(v).sub(wind)
      aim.copy(rel).multiplyScalar(-1)
      if (aim.lengthSq() < 1) aim.set(0, 1, 0)
      aim.normalize()
      const swing = 0.11 * Math.exp(-(t - opened.t) / 9) * Math.sin((t - opened.t) * 1.35)
      aim.x += swing * Math.cos(heading)
      aim.z += swing * Math.sin(heading)
      axis.lerp(aim.normalize(), 1 - Math.exp(-dt * rate * 2.4)).normalize()
      q.setFromUnitVectors(UP, phase === 'down' ? UP : axis)
      turn.setFromAxisAngle(UP, heading)
      body.quaternion.copy(q).multiply(turn)
      if (phase === 'chute') main.shape(open, open >= 1 ? 0.018 * Math.sin(since * 2.1) : 0.05 * Math.sin(since * 19))
      focus.copy(p).addScaledVector(axis, 3.3 * smooth(open))
    }
    return out
  }

  function reset() {
    for (const m of hidden) m.visible = true
    hidden = []
    for (const j of junk) if (j.obj !== seat.g) root.remove(j.obj)
    junk = []
    root.add(seat.g)
    seat.g.visible = true
    seat.g.add(drogue.rig)
    drogue.rig.visible = false
    drogue.shape(0)
    main.shape(0)
    main.rig.rotation.set(0, 0, 0)
    main.lines.material.opacity = 0.75
    man.g.visible = true
    body.visible = false
    raft.visible = false
    root.visible = false
    phase = ''
    t = since = open = fold = tumble = bob = smoke = 0
    rate = 1
    result = opened = null
    water = false
  }

  return {
    fire, update, reset, pos: p, vel: v, focus,
    get active() { return !!phase },
    get phase() { return phase },
    get t() { return t },
    get open() { return open },
    get agl() { return Math.max(0, agl) },
    get rate() { return rate },
    get result() { return result },
    get side() { return -heading - Math.PI / 2 },
    get span() { return phase === 'down' ? 12 : phase === 'chute' ? 14 + 16 * smooth(open) : 11 }
  }
}
