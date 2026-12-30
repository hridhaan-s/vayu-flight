import {Vector3, Quaternion} from 'three'
import {atmosphere, calibrated} from './atmosphere.js'

const G = 9.80665
const D = Math.PI / 180
const STEP = 1 / 240
const clamp = (x, a, b) => x < a ? a : x > b ? b : x
const lerp = (a, b, t) => a + (b - a) * t
const smooth = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
const approach = (x, target, rate) => x + clamp(target - x, -rate, rate)

function tbl(xs, ys, x) {
  if (x <= xs[0]) return ys[0]
  for (let i = 1; i < xs.length; i++) if (x < xs[i]) return ys[i - 1] + (ys[i] - ys[i - 1]) * (x - xs[i - 1]) / (xs[i] - xs[i - 1])
  return ys[ys.length - 1]
}

function hash(i, j) {
  let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0
  n = Math.imul(n ^ n >>> 13, 1274126177)
  return ((n ^ n >>> 16) >>> 0) / 4294967296
}

function noise(x, z) {
  const i = Math.floor(x), j = Math.floor(z), a = x - i, b = z - j
  const u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b)
  return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v)
}

const MACH = [0, 0.6, 0.85, 0.92, 1, 1.08, 1.2, 1.5, 2, 2.5]
const F_CLA = [1, 1.02, 1.07, 1.1, 1.12, 1.1, 1, 0.86, 0.7, 0.58]
const F_CD0 = [0, 0, 0.03, 0.12, 0.75, 1.25, 1.3, 1.05, 0.8, 0.65]
const F_K = [1, 1, 1.04, 1.1, 1.3, 1.5, 1.8, 2.3, 3, 3.6]
const F_SM = [0, 0, 0.01, 0.02, 0.06, 0.09, 0.11, 0.12, 0.12, 0.12]
const F_CTL = [1, 1, 1, 0.96, 0.85, 0.76, 0.66, 0.56, 0.46, 0.4]

const atm = {}
const wind = new Vector3(), vAir = new Vector3(), vb = new Vector3(), gb = new Vector3(), vhat = new Vector3()
const qInv = new Quaternion(), qa = new Quaternion(), qb = new Quaternion()
const lhat = new Vector3(), fb = new Vector3(), tb = new Vector3(), fw = new Vector3(), tw = new Vector3()
const rw = new Vector3(), vc = new Vector3(), ow = new Vector3(), nrm = new Vector3()
const hd = new Vector3(), sd = new Vector3(), fc = new Vector3(), tmp = new Vector3()
const AX = new Vector3(1, 0, 0), AY = new Vector3(0, 1, 0)
const up = new Vector3(), right = new Vector3()

export class Aircraft {
  constructor(spec, world) {
    this.spec = spec
    this.world = world
    this.pos = new Vector3()
    this.vel = new Vector3()
    this.quat = new Quaternion()
    this.omega = new Vector3()
    this.events = []
    this.build()
    this.reset({y: 2000, speed: 200})
  }

  build() {
    const s = this.spec
    const [, ny, nz] = s.nose, [mx, my, mz] = s.main
    const a = -nz, b = mz, W = s.refMass * G
    const main = W * a / (a + b) / 2, nose = W * b / (a + b)
    const make = (x, y, z, load, sink, steer) => {
      const k = load / sink
      return {r: new Vector3(x, y - sink, z), k, c: 0.6 * Math.sqrt(k * load / G), load, steer, on: false, force: 0, failed: false}
    }
    this.wheels = [make(0, ny, nz, nose, 0.12, true), make(-mx, my, mz, main, 0.15, false), make(mx, my, mz, main, 0.15, false)]
    const L = s.length, h = s.span / 2
    const pt = (name, x, y, z, hard) => ({name, r: new Vector3(x, y, z), on: false, hard})
    this.points = [
      pt('nose', 0, -0.012 * L, -0.5 * L, true), pt('tail', 0, -0.012 * L, 0.45 * L, false),
      pt('belly', 0, -0.045 * L, -0.1 * L, false), pt('belly', 0, -0.045 * L, 0.2 * L, false),
      pt('wing', -h, 0.01 * L, 0.16 * L, false), pt('wing', h, 0.01 * L, 0.16 * L, false),
      pt('fin', 0, 0.17 * L, 0.3 * L, true), pt('canopy', 0, 0.065 * L, -0.2 * L, true)
    ]
    this.ride = -my
    s.tailClear = Math.atan2(this.ride - 0.012 * L - 0.25, 0.45 * L - mz) - 1.6 * D
    this.bodyK = s.refMass * G / 0.1
    this.bodyC = Math.sqrt(this.bodyK * s.refMass)
  }

  reset(o) {
    const s = this.spec
    this.crashed = null
    this.tug = null
    this.chock = false
    this.drift = null
    this.fx = this.fz = 0
    this.damaged = false
    this.time = 0
    this.carry = 0
    this.fuel = o.fuel ?? s.fuelStart
    this.gearDown = !!o.gear
    this.gearPos = o.gear ? 1 : 0
    this.flap = o.flaps || 0
    this.brakePos = 0
    this.de = this.da = this.dr = this.tv = 0
    this.rpm = o.engine === false ? 0 : 0.62 + 0.38 * (o.throttle ?? 0.7)
    this.ab = 0
    this.thrust = 0
    this.leak = 0
    this.fail = {flaps: false, airbrake: false, gear: 1, jam: null, brakes: 1, steer: 1}
    this.eng = Array.from({length: s.engines || 1}, () => ({rpm: this.rpm, ab: 0, dry: 0, wet: 0, thrust: 0, run: o.engine !== false, out: false, fire: false, limit: 1}))
    this.omega.set(0, 0, 0)
    this.wow = false
    this.wowT = o.ground ? 1 : 0
    this.touch = null
    this.airTime = o.ground ? 0 : 10
    for (const w of this.wheels) { w.on = false; w.failed = false; w.force = 0 }
    for (const p of this.points) p.on = false
    this.events.length = 0
    const heading = o.heading || 0, x = o.x || 0, z = o.z || 0
    let pitch = 0
    if (o.ground) {
      this.pos.set(x, this.world.ground(x, z) + this.ride + 0.01, z)
      this.vel.set(0, 0, 0)
    } else {
      const V = o.speed, gamma = o.gamma || 0
      this.pos.set(x, o.y, z)
      atmosphere(o.y, atm)
      const mass = s.empty + s.payload + this.fuel
      const need = mass * G * Math.cos(gamma) / (0.5 * atm.rho * V * V * s.area)
      pitch = gamma + this.solveAlpha(need, V / atm.a, this.flap, 1)
      this.vel.set(Math.sin(heading) * Math.cos(gamma), Math.sin(gamma), -Math.cos(heading) * Math.cos(gamma)).multiplyScalar(V)
    }
    this.quat.setFromAxisAngle(AY, -heading).multiply(qa.setFromAxisAngle(AX, pitch))
    this.sample(0)
  }

  get mass() {
    return this.spec.empty + this.spec.payload + this.fuel
  }

  lift(alpha, mach, flap, ge) {
    const s = this.spec
    const stall = alpha >= 0 ? s.alphaStall : s.alphaStall * 0.6
    const e = Math.exp(Math.min(40, (Math.abs(alpha) - stall) / s.stallWidth))
    const sig = e / (1 + e)
    const sc = Math.sin(alpha) * Math.cos(alpha)
    this.sig = sig
    this.clAtt = (s.cl0 + s.cla * tbl(MACH, F_CLA, mach) * sc + flap * s.flapCl) * ge
    return (1 - sig) * this.clAtt + sig * s.kfp * 2 * sc
  }

  drag(alpha, mach, ground) {
    const s = this.spec, sa = Math.sin(alpha)
    const cd0 = s.cd0 * (1 + tbl(MACH, F_CD0, mach) * s.wave)
    return cd0 + (1 - this.sig) * s.k * tbl(MACH, F_K, mach) * this.clAtt * this.clAtt * ground + this.sig * s.cdfp * sa * sa
  }

  solveAlpha(cl, mach, flap, ge, lo = -12 * D, hi = this.spec.alphaMax) {
    if (this.lift(hi, mach, flap, ge) <= cl) return hi
    if (this.lift(lo, mach, flap, ge) >= cl) return lo
    for (let i = 0; i < 15; i++) {
      const mid = (lo + hi) / 2
      if (this.lift(mid, mach, flap, ge) < cl) lo = mid
      else hi = mid
    }
    return (lo + hi) / 2
  }

  power(mach, a, rpm, ab) {
    const s = this.spec
    const th = a.T / 288.15, de = a.P / 101325, ram = 1 + 0.2 * mach * mach, th0 = th * ram
    let de0 = de * Math.pow(ram, 3.5)
    if (mach > 1) de0 *= Math.max(0.3, 1 - s.inlet * Math.pow(mach - 1, 1.35))
    const hot = th0 > s.tr ? (th0 - s.tr) / th0 : 0
    const mil = Math.max(0, s.dry * 1000 * de0 * (1 - 3.8 * hot))
    const max = Math.max(mil, s.ab * 1000 * de0 * (1 - s.abHot * hot))
    const idle = s.dry * 50 * de * (1 - 1.3 * mach)
    const n = clamp((rpm - 0.62) / 0.38, 0, 1)
    this.dryThrust = rpm >= 0.55 ? idle + (mil - idle) * Math.pow(n, 1.4) : 0
    this.wetThrust = (max - mil) * ab
    return this.dryThrust + this.wetThrust
  }

  update(dt, c) {
    if (this.crashed) return
    this.carry = Math.min(this.carry + dt, 0.1)
    while (this.carry >= STEP && !this.crashed) {
      this.step(STEP, c)
      this.carry -= STEP
    }
  }

  sample(dt) {
    atmosphere(this.pos.y, atm)
    this.world.wind(wind, this.pos, this.time)
    vAir.copy(this.vel).sub(wind)
    qInv.copy(this.quat).invert()
    vb.copy(vAir).applyQuaternion(qInv)
    const V = Math.max(vb.length(), 0.01), valid = V > 14
    this.tas = V
    this.valid = valid
    this.alpha = valid ? Math.atan2(-vb.y, -vb.z) : 0
    this.beta = valid ? Math.asin(clamp(vb.x / V, -1, 1)) : 0
    this.mach = V / atm.a
    this.qbar = 0.5 * atm.rho * V * V
    this.cas = calibrated(this.mach, atm.P)
    this.ground = this.world.ground(this.pos.x, this.pos.z)
    this.agl = this.pos.y - this.ground - this.ride
    if (dt === 0) { this.nz = 1; this.stall = false }
  }

  step(dt, c) {
    const s = this.spec, q = this.quat, om = this.omega
    this.time += dt
    this.sample(dt)
    const V = this.tas, valid = this.valid, alpha = this.alpha, beta = this.beta, mach = this.mach, qbar = this.qbar
    const p = -om.z, qq = om.x, r = -om.y
    const mass = this.mass, scale = mass / s.refMass
    const Ix = s.iyy * scale, Iy = s.izz * scale, Iz = s.ixx * scale
    const S = s.area, b = s.span, cbar = s.mac
    const sinA = Math.sin(alpha), cosA = Math.cos(alpha)

    const count = this.eng.length, sf = Math.sqrt(atm.T / 288.15) * (1 + 0.25 * mach)
    let thrust = 0, dry = 0, wet = 0, top = 0, glow = 0, flow = 0
    for (let i = 0; i < count; i++) {
      const e = this.eng[i]
      const run = !!(Array.isArray(c.engine) ? c.engine[i] : c.engine) && this.fuel > 0 && !e.out
      if (run) {
        if (e.rpm < 0.6) e.rpm = Math.min(0.62, e.rpm + dt * 0.085)
        else {
          const target = 0.62 + 0.38 * clamp(Math.min(Array.isArray(c.throttle) ? c.throttle[i] : c.throttle, e.limit), 0, 1)
          e.rpm += clamp((target - e.rpm) / (target > e.rpm ? 1.15 : 0.85), -0.3, 0.26) * dt
        }
      } else e.rpm += (Math.min(0.14, mach * 0.3) - e.rpm) * Math.min(1, dt * 0.45)
      const lit = run && (Array.isArray(c.ab) ? c.ab[i] : c.ab) && e.rpm > 0.983 && e.limit >= 1
      e.ab = approach(e.ab, lit ? 1 : 0, dt * (lit ? 0.85 : 2.4))
      e.run = run
      this.power(mach, atm, e.rpm, e.ab)
      e.dry = this.dryThrust / count
      e.wet = this.wetThrust / count
      e.thrust = e.dry + e.wet
      thrust += e.thrust
      dry += e.dry
      wet += e.wet
      top = Math.max(top, e.rpm)
      glow += e.ab / count
      if (run) flow += Math.max(s.dry * s.sfc * 0.00008 / count, (s.sfc * Math.max(0, e.dry) + s.sfcAbInc * e.wet) * sf * 1e-6)
    }
    this.rpm = top
    this.ab = glow
    this.thrust = thrust
    this.dryThrust = dry
    this.wetThrust = wet
    this.flow = flow
    this.fuel = Math.max(0, this.fuel - (flow + this.leak) * dt)
    const split = count === 2 ? s.engArm * (this.eng[1].thrust - this.eng[0].thrust) : 0

    const fail = this.fail
    if (!(this.wow && this.gearDown)) this.gearDown = !!c.gear
    this.gearPos = approach(this.gearPos, this.gearDown ? fail.jam && fail.jam.limit != null ? fail.jam.limit : 1 : 0, dt / 3.2 * fail.gear)
    this.flap = s.flapCl ? fail.flaps ? this.flap : approach(this.flap, clamp(c.flaps, 0, 1), dt / 2.5) : 0
    this.brakePos = approach(this.brakePos, fail.airbrake ? 0 : clamp(c.airbrake, 0, 1), dt * 2.5)

    const hb = Math.max(0.5, this.agl + this.ride * 0.6) / b
    const phi = 256 * hb * hb / (1 + 256 * hb * hb)
    const geL = 1 + 0.1 * (1 - phi)
    const CL = this.lift(alpha, mach, this.flap, geL)
    const sig = this.sig, clAtt = this.clAtt
    let CD = this.drag(alpha, mach, phi) + this.gearPos * s.cdGear + this.flap * s.flapCd + this.brakePos * s.cdBrake
    const sinB = Math.sin(beta), cosB = Math.cos(beta)
    const ctl = tbl(MACH, F_CTL, mach)
    const CY = s.cyb * sinB * cosB - 0.55 * sinB * Math.abs(sinB) - 0.1 * this.dr
    const Lf = qbar * S * CL, Df = qbar * S * CD, Yf = qbar * S * CY

    gb.set(0, -G, 0).applyQuaternion(qInv)
    vhat.copy(vb).multiplyScalar(1 / V)
    lhat.set(0, -vhat.z, vhat.y)
    if (valid && lhat.lengthSq() > 1e-6) lhat.normalize()
    else lhat.set(0, 1, 0)

    up.set(0, 1, 0).applyQuaternion(q)
    right.set(1, 0, 0).applyQuaternion(q)
    const bank = Math.atan2(right.y, up.y)
    const wowT = this.wowT
    const qsc = Math.max(qbar, 140) * S * cbar, qsb = Math.max(qbar, 140) * S * b
    const qhat = qq * cbar / (2 * Math.max(V, 20)), phat = p * b / (2 * Math.max(V, 20)), rhat = r * b / (2 * Math.max(V, 20))

    const CN = CL * cosA + CD * sinA
    const margin = s.sm + tbl(MACH, F_SM, mach) + 0.1 * sig
    const cmNat = s.cm0 - margin * CN + s.cmq * qhat
    const clbEff = s.clb - 0.2 * clamp(clAtt, 0, 1.4) * (1 - sig)
    const cnbEff = s.cnb * (1 - s.finFade * smooth(Math.abs(alpha), 26 * D, 46 * D))
    const cldaEff = s.clda * ctl * (1 - 0.55 * sig)
    const cndrEff = s.cndr * ctl * (1 - 0.5 * sig)
    const cmdeEff = s.cmde * ctl

    const nNeutral = -gb.dot(lhat) / G
    const speed = this.vel.length()
    const sinG = speed > 5 ? this.vel.y / speed : 0, cosG = Math.sqrt(Math.max(0, 1 - sinG * sinG))
    let n0 = Math.max(nNeutral, 0)
    if ((c.assist || c.turn != null) && cosG > 0.3) {
      const cosMu = nNeutral / cosG
      n0 = lerp(n0, cosG / Math.max(cosMu, 0.45), smooth(cosMu, 0.15, 0.45))
    }
    const stick = c.pitch * (0.45 + 0.55 * Math.abs(c.pitch))
    let aLim = s.alphaMax
    if (this.gearPos > 0.5 && this.agl < 22) aLim = lerp(aLim, Math.min(aLim, s.tailClear - Math.asin(sinG)), smooth(22 - this.agl, 0, 15))
    const dyn = Math.max(qbar, 60) * S / (mass * G), lift0 = thrust * sinA / (mass * G)
    const nTop = Math.min(s.gMax, Math.max(n0 + 0.15, this.lift(aLim, mach, this.flap, geL) * dyn + lift0))
    const nBot = Math.max(s.gMin, Math.min(n0 - 0.15, this.lift(-12 * D, mach, this.flap, geL) * dyn + lift0))
    let nCmd
    if (c.hold != null || c.level || c.turn != null) {
      const want = c.hold != null ? Math.asin(clamp(clamp((c.hold - this.pos.y) * 0.28, -70, 70) / Math.max(speed, 40), -0.5, 0.5)) : 0
      const upright = Math.max(0, up.y)
      nCmd = clamp(n0 + clamp((want - Math.asin(sinG)) * 1.3 * speed / G, -1.6, 3.2) * upright * upright, nBot, nTop)
    } else if (c.g != null) nCmd = clamp(c.g, nBot, nTop)
    else nCmd = stick >= 0 ? n0 + stick * (nTop - n0) : n0 + stick * (n0 - nBot)
    let aAir = this.solveAlpha((nCmd - lift0) / dyn, mach, this.flap, geL, -12 * D, aLim)
    if (s.alphaFree && c.pitch > 0.86 && this.gearPos < 0.5 && c.hold == null && !c.level && c.turn == null) aAir = lerp(aAir, s.alphaFree, (c.pitch - 0.86) / 0.14)
    const aGround = c.pitch > 0 ? c.pitch * s.alphaRot : c.pitch * 2 * D
    const aCmd = lerp(aAir, aGround, wowT)
    const qw = valid ? ((Lf + thrust * sinA) / mass + gb.dot(lhat)) / V * (1 - wowT) : 0
    const accMax = (qsc * cmdeEff * s.deMax + (s.tvc ? thrust * s.tvArm * Math.sin(s.tvc) : 0)) / Ix
    const wn = clamp(Math.sqrt(accMax / 0.14), 1.2, 6.3)
    let qDes = clamp(qw + wn / 1.8 * (aCmd - alpha), -1.1, 1.3)
    if (wowT > 0) qDes = lerp(qDes, clamp(qDes, -0.07, 0.16), wowT)
    const tauX = Ix * 1.8 * wn * (qDes - qq) + (Iz - Iy) * om.y * om.z
    let deCmd = clamp((tauX - qsc * cmNat) / (qsc * cmdeEff), -s.deMax, s.deMax)
    let tvCmd = 0
    if (s.tvc && thrust > 2000) tvCmd = clamp((tauX - qsc * (cmNat + cmdeEff * deCmd)) / (thrust * s.tvArm), -s.tvc, s.tvc) * (1 - wowT)

    let pMax = s.rollMax * (1 - 0.55 * smooth(alpha, 17 * D, 31 * D)) * (1 - 0.3 * this.gearPos)
    const rollIn = c.roll * (0.4 + 0.6 * Math.abs(c.roll))
    let pCmd = rollIn * pMax
    if (!c.roll && (c.level || c.hold != null || c.turn != null || c.autoLevel && Math.abs(bank) < 1.75)) pCmd = clamp((bank - (c.turn || 0)) * 2, -1.7, 1.7)
    pCmd *= 1 - 0.85 * wowT * (fail.jam && fail.jam.leg != null ? 0.1 : 1)
    const tauZ = -Iz * (pCmd * cosA - p) / 0.2 + (Iy - Ix) * om.x * om.y
    const lNat = qsb * (clbEff * beta + s.clp * phat + s.clr * rhat + s.cldr * this.dr)
    const daCmd = clamp((-tauZ - lNat) / (qsb * cldaEff), -s.daMax, s.daMax)

    let drCmd = c.yaw * s.drMax
    if (valid) {
      const betaMax = 9 * D * clamp(1.25 - this.cas / 320, 0.22, 1)
      const rs = (Yf / mass + gb.x) / V - 2.1 * (-c.yaw * betaMax - beta)
      const rDes = (rs + p * sinA) / Math.max(cosA, 0.35)
      const tauY = -Iy * 6.5 * (rDes - r) + (Ix - Iz) * om.z * om.x
      const nNat = qsb * (cnbEff * beta + s.cnr * rhat + s.cnp * phat + s.cnda * this.da)
      drCmd = lerp(clamp((-tauY - nNat) / (qsb * cndrEff), -s.drMax, s.drMax), drCmd, wowT)
    }
    this.de = approach(this.de, deCmd, 1.5 * dt)
    this.da = approach(this.da, daCmd, 1.7 * dt)
    this.dr = approach(this.dr, drCmd, 1.6 * dt)
    this.tv = approach(this.tv, tvCmd, 1 * dt)

    const live = qbar * S
    const Cm = cmNat + cmdeEff * this.de
    const Cl = clbEff * beta + s.clp * phat + s.clr * rhat + cldaEff * this.da + s.cldr * this.dr
    const Cn = cnbEff * beta + s.cnr * rhat + s.cnp * phat + cndrEff * this.dr + s.cnda * this.da
    const sinT = Math.sin(this.tv), cosT = Math.cos(this.tv)
    fb.copy(vhat).multiplyScalar(-Df).addScaledVector(lhat, Lf)
    fb.x += Yf
    fb.y -= thrust * sinT
    fb.z -= thrust * cosT
    tb.set(live * cbar * Cm + s.tvArm * thrust * sinT, split - live * b * Cn, -live * b * Cl)

    fw.copy(fb).applyQuaternion(q)
    tw.set(0, 0, 0)
    this.contact(dt, c, mass, speed)
    if (this.crashed) return
    tb.add(tw.applyQuaternion(qInv))

    tmp.copy(fw).multiplyScalar(1 / mass)
    this.nz = tmp.dot(up) / G
    if (this.touch && this.time - this.touch.time < 1.2) this.touch.g = Math.max(this.touch.g, this.nz)
    this.vel.addScaledVector(tmp, dt)
    this.vel.y -= G * dt
    this.pos.addScaledVector(this.vel, dt)

    const ax = (tb.x - (Iz - Iy) * om.y * om.z) / Ix
    const ay = (tb.y - (Ix - Iz) * om.z * om.x) / Iy
    const az = (tb.z - (Iy - Ix) * om.x * om.y) / Iz
    om.x += ax * dt
    om.y += ay * dt
    om.z += az * dt
    const hx = om.x * dt * 0.5, hy = om.y * dt * 0.5, hz = om.z * dt * 0.5
    const x = q.x, y = q.y, z = q.z, w = q.w
    q.x += w * hx + y * hz - z * hy
    q.y += w * hy + z * hx - x * hz
    q.z += w * hz + x * hy - y * hx
    q.w -= x * hx + y * hy + z * hz
    q.normalize()

    if (this.wow && (c.brake > 0.5 || c.parking) && speed < 0.45 && thrust < mass * 3.2) {
      const keep = Math.max(0, 1 - dt * 14)
      this.vel.x *= keep
      this.vel.z *= keep
      om.y *= keep
    }
    this.wowT = approach(this.wowT, this.wow ? 1 : 0, dt * (this.wow ? 6 : 1.4))
    this.airTime = this.wow ? 0 : this.airTime + dt
    this.stall = !this.wow && this.lift(s.alphaMax, mach, this.flap, 1) * qbar * S < mass * G * 1.03
    this.pMax = pMax
    if (this.pos.y < this.ground - 4) this.crash('impact', speed, 'body')
  }

  crash(kind, speed, part = '') {
    this.crashed = {kind, speed, part, sink: -this.vel.y}
    this.events.push({type: 'crash', kind, speed, part})
  }

  contact(dt, c, mass, speed) {
    const s = this.spec, q = this.quat, world = this.world, pos = this.pos
    let loaded = false
    if (this.tug) fw.add(this.tug)
    if (pos.y - this.ground > s.length + 12) {
      for (const w of this.wheels) { w.on = false; w.force = 0 }
      for (const p of this.points) p.on = false
      this.wow = false
      return
    }
    const e = 1.5
    const gx = world.ground(pos.x + e, pos.z) - world.ground(pos.x - e, pos.z)
    const gz = world.ground(pos.x, pos.z + e) - world.ground(pos.x, pos.z - e)
    nrm.set(-gx / (2 * e), 1, -gz / (2 * e)).normalize()
    ow.copy(this.omega).applyQuaternion(q)
    const brake = c.parking ? 1 : clamp(c.brake, 0, 1) * this.fail.brakes
    const base = s.main[2] - s.nose[2], grip = 0.42 * G * s.main[0] / -s.main[1] * -s.nose[2] / base, tame = Math.atan(base * grip / Math.max(speed * speed, 1))
    const steer = -c.yaw * Math.min(clamp(0.62 * (1 - speed / 38), 0.045, 0.62), tame) * this.fail.steer
    const active = this.gearPos > 0.92, stuck = this.fail.jam && this.fail.jam.leg != null ? this.wheels[this.fail.jam.leg] : null

    for (const w of this.wheels) {
      const was = w.on
      w.on = false
      w.force = 0
      if (!active || w.failed || w === stuck) continue
      rw.copy(w.r).applyQuaternion(q)
      const px = pos.x + rw.x, pz = pos.z + rw.z
      const kind = world.surface(px, pz)
      let hg = world.ground(px, pz)
      if (kind === 1) hg += (noise(px * 0.3, pz * 0.3) - 0.5) * 0.09 + (noise(px * 1.4, pz * 1.4) - 0.5) * 0.03
      const pen = (hg - (pos.y + rw.y)) * nrm.y
      if (pen <= 0) continue
      vc.copy(ow).cross(rw).add(this.vel)
      const afloat = world.carry ? world.carry(px, pz, vc) : false
      const vn = vc.dot(nrm)
      if (kind === 2) { this.crash('water', speed, 'gear'); return }
      if (!was && afloat && pen > 1.1) { this.crash('impact', speed, 'ramp'); return }
      if (!was) {
        if (vn < -(s.sinkCrash || 13) || nrm.y < 0.72 && speed > 25) { this.crash('impact', speed, 'gear'); return }
        if (vn < -(s.sinkFail || 7.2)) {
          w.failed = true
          this.damaged = true
          this.events.push({type: 'gear', sink: -vn})
          continue
        }
        this.events.push({type: 'wheel', wheel: w, sink: -vn, speed, x: px, y: hg, z: pz, kind})
      }
      w.on = true
      let N = w.k * pen - w.c * vn * (vn > 0 ? 2.6 : 1)
      if (pen > s.travel) N += w.k * 7 * (pen - s.travel)
      if (N <= 0) continue
      w.force = N
      if (!w.steer) loaded = true
      hd.set(0, 0, -1)
      if (w.steer) hd.set(Math.sin(steer) * -1, 0, -Math.cos(steer))
      hd.applyQuaternion(q)
      hd.addScaledVector(nrm, -hd.dot(nrm)).normalize()
      sd.copy(hd).cross(nrm)
      const vl = vc.dot(hd), vs = vc.dot(sd)
      const soft = kind === 1
      const slip = Math.atan2(vs, Math.abs(vl) + 1.2)
      let side = -(soft ? 0.5 : 0.78) * N * Math.sin(1.4 * Math.atan(9 * slip))
      const hold = this.chock ? 7 : (soft ? 0.065 : 0.014) + (w.steer ? 0 : brake * (soft ? 0.33 : 0.56))
      let along = -N * hold * Math.tanh(vl / 0.22)
      const limit = (this.chock ? 7 : soft ? 0.55 : 0.85) * N, total = Math.hypot(side, along)
      if (total > limit) { side *= limit / total; along *= limit / total }
      fc.copy(nrm).multiplyScalar(N).addScaledVector(hd, along).addScaledVector(sd, side)
      fw.add(fc)
      tw.add(tmp.copy(rw).cross(fc))
      w.skid = Math.abs(side) / N
    }

    const sliding = this.points.some(p => p.on && p.name === 'belly')
    for (const p of this.points) {
      const was = p.on
      p.on = false
      rw.copy(p.r).applyQuaternion(q)
      const px = pos.x + rw.x, pz = pos.z + rw.z
      const hg = world.ground(px, pz)
      const pen = (hg - (pos.y + rw.y)) * nrm.y
      if (pen <= 0) continue
      vc.copy(ow).cross(rw).add(this.vel)
      const afloat = world.carry ? world.carry(px, pz, vc) : false
      const vn = vc.dot(nrm)
      if (world.surface(px, pz) === 2) { this.crash('water', speed, p.name); return }
      if (!was && afloat && pen > 1.6) { this.crash('impact', speed, 'ramp'); return }
      if (!was) {
        const limit = p.hard ? 3.2 : stuck && p.name === 'wing' ? 13 : s.crush || 5.5, soft = sliding && (p.name === 'wing' || p.name === 'nose' || p.name === 'tail') || stuck && p.name === 'wing'
        if (vn < -limit || !soft && (p.hard && speed > 38 || p.name === 'wing' && speed > 62) || nrm.y < 0.72 && speed > 25) { this.crash('impact', speed, p.name); return }
        this.damaged = true
        this.events.push({type: 'scrape', part: p.name, speed})
      }
      p.on = true
      const N = Math.max(0, this.bodyK * pen - this.bodyC * vn)
      fc.copy(vc).addScaledVector(nrm, -vn)
      const slide = fc.length()
      fc.multiplyScalar(-0.5 * N / (slide + 0.6)).addScaledVector(nrm, N)
      fw.add(fc)
      tw.add(tmp.copy(rw).cross(fc))
      if (slide > 8) this.events.push({type: 'sparks', x: px, y: hg, z: pz, slide})
    }

    const belly = !loaded && this.points.some(p => p.on && p.name === 'belly')
    if ((loaded || belly) && !this.wow) {
      if (this.airTime > 1.5) {
        this.touch = {sink: -this.vel.y, speed, time: this.time, g: 1}
        this.events.push({type: 'touchdown', sink: -this.vel.y, speed, belly})
      }
    }
    this.wow = loaded || belly
  }
}

const hdgv = new Vector3(), fwdv = new Vector3(), flip = {yaw: 0, brake: 0, parking: false}
const air1 = {}

export class Rotorcraft extends Aircraft {
  build() {
    const s = this.spec
    const [, ty, tz] = s.nose, [mx, my, mz] = s.main
    const W = s.refMass * G, a = -tz, b = mz
    const main = W * a / (a + b) / 2, tail = W * b / (a + b)
    const make = (x, y, z, load, sink, steer) => {
      const k = load / sink
      return {r: new Vector3(x, y - sink, z), k, c: 0.8 * Math.sqrt(k * load / G), load, steer, on: false, force: 0, failed: false}
    }
    this.wheels = [make(0, ty, tz, tail, 0.1, true), make(-mx, my, mz, main, 0.16, false), make(mx, my, mz, main, 0.16, false)]
    const L = s.length, R = s.rotor
    const pt = (name, x, y, z, hard) => ({name, r: new Vector3(x, y, z), on: false, hard})
    this.points = [
      pt('nose', 0, -0.55, -0.42 * L, false), pt('tail', 0, 0.35, 0.52 * L, false),
      pt('belly', 0, -1.05, -0.1 * L, false), pt('belly', 0, -0.8, 0.12 * L, false),
      pt('wing', -s.span / 2, -0.35, -0.3, false), pt('wing', s.span / 2, -0.35, -0.3, false),
      pt('rotor', R, s.hub, 0, true), pt('rotor', -R, s.hub, 0, true), pt('rotor', 0, s.hub, -R, true), pt('rotor', 0, s.hub, R * 0.92, true),
      pt('canopy', 0, 1.15, -0.2 * L, true)
    ]
    this.ride = -my
    s.tailClear = 0.2
    this.bodyK = s.refMass * G / 0.1
    this.bodyC = Math.sqrt(this.bodyK * s.refMass)
  }

  state(speed, vs, alt, mass = this.mass) {
    const s = this.spec
    atmosphere(alt, air1)
    const rho = air1.rho, tip = s.omega * s.rotor, disc = rho * Math.PI * s.rotor * s.rotor * tip * tip
    const drag = 0.5 * rho * speed * speed * s.drag[2], lift = mass * G + 0.5 * rho * vs * Math.abs(vs) * s.drag[1]
    const tilt = Math.atan2(drag, lift), mu = speed * Math.cos(tilt) / tip
    const lc = (vs * Math.cos(tilt) + speed * Math.sin(tilt)) / tip
    const CT = Math.hypot(lift, drag) / disc / (1 - 0.035 / (1 + mu * mu * 400))
    let li = Math.sqrt(CT / 2)
    for (let i = 0; i < 60; i++) li += (CT / (2 * Math.sqrt(Math.max(mu * mu + (lc + li) * (lc + li), CT * 0.22))) - li) * 0.5
    const theta = 3 * (CT / (s.sigma * s.a / 2) + (lc + li) / 2) / (1 + 1.5 * mu * mu)
    const stallP = Math.max(0, mu - 0.37), hot = Math.max(0, CT - s.ctMax) / s.ctMax
    const CP = s.kappa * li * CT + lc * CT + s.sigma * s.cd0 / 8 * (1 + 4.6 * mu * mu + 260 * stallP * stallP + 14 * hot)
    const have = Math.min(s.power * rho / 1.225, s.xmsn)
    return {coll: (theta - s.thetaMin) / (s.thetaMax - s.thetaMin), li, pitch: -tilt, need: CP * disc * tip / s.eta / 1000, have, ct: CT}
  }

  reset(o) {
    const s = this.spec, run = o.engine !== false
    this.crashed = null
    this.tug = null
    this.chock = false
    this.drift = null
    this.fx = this.fz = 0
    this.damaged = false
    this.time = 0
    this.carry = 0
    this.fuel = o.fuel ?? s.fuelStart
    this.gearDown = true
    this.gearPos = 1
    this.flap = 0
    this.brakePos = 0
    this.de = this.da = this.dr = this.tv = 0
    this.nr = run ? 1 : 0
    this.li = 0.05
    this.coll = 0
    this.cap = 1
    this.gov = 0
    this.shaft = 0
    this.torque = 0
    this.vrs = 0
    this.spin = 0
    this.pitchRef = this.bankRef = 0
    this.vRef = 0
    this.pushing = false
    this.holding = false
    this.altRef = 0
    this.autoOn = false
    this.flare = 0
    this.limited = false
    this.ease = 1
    this.lean = 1
    this.flat = 1
    this.law = 'ground'
    this.want = 0
    this.cue = ''
    this.rpm = run ? 0.8 : 0
    this.ab = 0
    this.thrust = 0
    this.leak = 0
    this.fail = {flaps: false, airbrake: false, gear: 1, jam: null, brakes: 1, steer: 1, tail: false}
    this.eng = Array.from({length: s.engines || 1}, () => ({rpm: this.rpm, ab: 0, dry: 0, wet: 0, thrust: 0, run, out: false, fire: false, limit: 1}))
    this.omega.set(0, 0, 0)
    this.wow = false
    this.wowT = o.ground ? 1 : 0
    this.touch = null
    this.airTime = o.ground ? 0 : 10
    for (const w of this.wheels) { w.on = false; w.failed = false; w.force = 0 }
    for (const p of this.points) p.on = false
    this.events.length = 0
    const heading = o.heading || 0, x = o.x || 0, z = o.z || 0
    this.hdgRef = heading
    this.quat.setFromAxisAngle(AY, -heading)
    if (o.ground) {
      this.pos.set(x, this.world.ground(x, z) + this.ride + 0.01, z)
      this.vel.set(0, 0, 0)
    } else {
      const V = o.speed || 0, gamma = o.gamma || 0
      this.pos.set(x, o.y, z)
      this.vel.set(Math.sin(heading) * Math.cos(gamma), Math.sin(gamma), -Math.cos(heading) * Math.cos(gamma)).multiplyScalar(V)
      const t = this.state(V * Math.cos(gamma), V * Math.sin(gamma), o.y)
      this.coll = clamp(t.coll, 0, 1)
      this.li = t.li
      this.pitchRef = t.pitch
      this.quat.multiply(qa.setFromAxisAngle(AX, t.pitch))
      this.vRef = V * Math.cos(gamma) < s.vHover ? 0 : V * Math.cos(gamma)
      this.holding = Math.abs(gamma) < 0.005
      this.altRef = o.y
    }
    this.sample(0)
  }

  lift() { return 1 }

  step(dt, c) {
    const s = this.spec, q = this.quat, om = this.omega
    this.time += dt
    this.sample(dt)
    const mass = this.mass, scale = mass / s.refMass, rho = atm.rho
    const Ix = s.iyy * scale, Iy = s.izz * scale, Iz = s.ixx * scale
    const R = s.rotor, A = Math.PI * R * R
    const count = this.eng.length
    const lapse = rho / 1.225
    let avail = 0, top = 0, alive = 0
    for (let i = 0; i < count; i++) {
      const e = this.eng[i]
      const run = !!(Array.isArray(c.engine) ? c.engine[i] : c.engine) && this.fuel > 0 && !e.out
      e.run = run
      if (run) {
        if (e.rpm < 0.6) e.rpm = Math.min(0.62, e.rpm + dt * 0.075)
        else { alive++; avail += s.power * 1000 / count * lapse * e.limit }
      } else e.rpm += (0 - e.rpm) * Math.min(1, dt * 0.5)
    }
    avail = Math.min(avail, s.xmsn * 1000)

    up.set(0, 1, 0).applyQuaternion(q)
    right.set(1, 0, 0).applyQuaternion(q)
    fwdv.set(0, 0, -1).applyQuaternion(q)
    const bankR = -Math.atan2(right.y, up.y), pitch = Math.asin(clamp(fwdv.y, -1, 1))
    const hdg = Math.atan2(fwdv.x, -fwdv.z)
    hdgv.set(Math.sin(hdg), 0, -Math.cos(hdg))
    const fx = this.drift ? this.drift.vx : 0, fz = this.drift ? this.drift.vz : 0, ride = fx * hdgv.x + fz * hdgv.z
    if (fx !== this.fx || fz !== this.fz) { this.vRef += (this.fx - fx) * hdgv.x + (this.fz - fz) * hdgv.z; this.fx = fx; this.fz = fz }
    const vF = (this.vel.x - fx) * hdgv.x + (this.vel.z - fz) * hdgv.z, vR = (this.vel.x - fx) * -hdgv.z + (this.vel.z - fz) * hdgv.x
    const wowT = this.wowT, airH = Math.hypot(vb.x, vb.z)

    const nr = this.nr, Om = Math.max(nr, 0.02) * s.omega, tip = Om * R
    const mu = airH / tip, lc = vb.y / tip
    const sa = s.sigma * s.a / 2, span = s.thetaMax - s.thetaMin
    const disc = rho * A * tip * tip
    const lever = clamp(Array.isArray(c.throttle) ? (c.throttle[0] + c.throttle[1]) / 2 : c.throttle, 0, 1)
    const fbw = c.fbw !== false, dead = !alive
    const stickP = clamp(c.pitch, -1, 1), stickR = clamp(c.roll, -1, 1), pedal = clamp(c.yaw, -1, 1)
    const push = -stickP, pushing = Math.abs(push) > 0.05 && !c.level

    let collT = lever, rate = 2.2, law = 'direct', want = 0
    this.limited = false
    if (c.hold != null || fbw && !dead) {
      if (c.hold != null) { want = clamp((c.hold - this.pos.y) * 0.45, -7, 9); law = 'alt'; this.holding = false }
      else if (lever > 0.56) { want = (lever - 0.56) / 0.44 * s.climbCmd; law = 'climb'; this.holding = false }
      else if (lever < 0.44) { want = -(0.44 - lever) / 0.44 * lerp(s.sinkSlow, s.sinkCmd, smooth(airH, 9, 22)); law = 'sink'; this.holding = false }
      else {
        if (!this.holding) { this.holding = true; this.altRef = this.pos.y + this.vel.y * 0.7 }
        want = clamp((this.altRef - this.pos.y) * 0.7, -5, 5)
        law = 'hold'
      }
      rate = 0.9
      if (want < 0) want = Math.max(want, -Math.max(0.9, this.agl * 0.3 + 0.4))
      if (this.wow && want <= 0.3) { collT = 0; this.holding = false; law = 'ground' }
      else {
        const az = clamp((want - this.vel.y) * 1.1, -4, 5)
        const need = Math.min(s.ctMax, mass * (G + az) / Math.max(0.5, up.y) / disc / 0.965)
        collT = clamp((3 * (need / sa + (lc + this.li) / 2) / (1 + 1.5 * mu * mu) - s.thetaMin) / span, 0, 1)
      }
      if (alive) {
        if (nr < 0.975) this.cap = Math.max(0.06, Math.min(this.cap, this.coll) - (0.975 - nr) * 5 * dt)
        else this.cap = Math.min(1, this.cap + (nr - 0.975) * 6 * dt)
        if (collT > this.cap) { collT = this.cap; this.limited = true }
      }
      this.autoOn = false
    } else if (fbw && dead && !this.wow) {
      if (!this.autoOn) { this.autoOn = true; this.gov = Math.min(this.coll, 0.3); this.flare = 0; if (this.agl > 45) this.vRef = clamp(vF, 28 * clamp((this.agl - 45) / 135, 0, 1), 36) }
      const down = -this.vel.y
      if (this.flare < 1 && vF > 12 && this.agl < clamp(1.35 * down + 3.5, 12, 26)) this.flare = 1
      if (this.flare < 2 && this.agl < Math.max(this.flare ? 4.2 : 6, Math.min(down * down / 11, down * 0.95 - 3.5)) && (this.flare || vF <= 12 || this.agl < 6)) this.flare = 2
      if (this.flare === 1 && down < 2.2 && this.agl < 9) this.flare = 2
      if (this.flare === 2) {
        const az = clamp((-clamp(this.agl * 0.5 + 0.7, 0.7, 4) - this.vel.y) * 2.4, -3, 9)
        const need = Math.min(s.ctMax, mass * (G + az) / Math.max(0.5, up.y) / disc / 0.965)
        collT = clamp((3 * (need / sa + (lc + this.li) / 2) / (1 + 1.5 * mu * mu) - s.thetaMin) / span, 0, 1)
        rate = 3.2
      } else {
        this.gov = clamp(this.gov + (nr - 1) * 0.9 * dt, 0, 0.6)
        collT = clamp(this.gov + (nr - 1) * 2.6, 0, 1)
        if (this.flare) collT = Math.max(collT, this.coll)
        rate = 2.6
      }
      law = 'auto'
    } else {
      this.cap = 1
      this.holding = false
      if (this.wow) { this.autoOn = false; this.flare = 0 }
      if (fbw && dead) { collT = 0; law = 'ground' }
    }
    this.law = law
    this.want = want
    this.cue = !dead || this.wow || this.airTime < 1.5 ? '' : this.agl < Math.max(4.2, this.vel.y * this.vel.y / 11) ? 'pull' : this.agl < clamp(-1.35 * this.vel.y + 3.5, 12, 26) && vF > 12 ? 'flare' : 'glide'
    this.coll = approach(this.coll, collT, dt * rate)

    const theta = s.thetaMin + span * this.coll
    const lam = lc + this.li
    let CT = sa * (theta / 3 * (1 + 1.5 * mu * mu) - lam / 2)
    const sink = -lc / Math.max(this.li, 0.02)
    const ring = clamp(1 - Math.abs(sink - 1) / 0.62, 0, 1) * clamp(1 - mu / 0.07, 0, 1) * (this.wow ? 0 : 1)
    this.vrs = approach(this.vrs, ring, dt * 1.6)
    CT *= 1 - 0.42 * this.vrs
    const over = CT - s.ctMax
    if (over > 0) CT = s.ctMax + over * 0.12
    CT = Math.max(CT, -0.0015)
    const z = Math.max(0.42 * R, this.agl + this.ride + s.hub)
    const cushion = 1 - 0.9 * Math.pow(R / (4 * z), 2) / (1 + Math.pow(mu / 0.055, 2))
    const target = CT > 0 ? CT / (2 * Math.sqrt(Math.max(mu * mu + lam * lam, CT * 0.22))) * cushion : 0
    this.li += (target - this.li) * Math.min(1, dt / 0.14)
    const T = CT * disc * (1 - 0.035 / (1 + mu * mu * 400))
    const stallP = Math.max(0, mu - 0.37), hot = Math.max(0, over) / s.ctMax
    const CP = s.kappa * Math.max(this.li, 0) * Math.max(CT, 0) + lc * CT + s.sigma * s.cd0 / 8 * (1 + 4.6 * mu * mu + 260 * stallP * stallP + 14 * hot)
    const rotorP = CP * disc * tip
    const ask = clamp(rotorP / s.eta + (1 - nr) * 5.5 * s.power * 1000, 0, avail)
    this.shaft += (ask - this.shaft) * Math.min(1, dt / (ask > this.shaft ? 0.7 : 0.4))
    if (!alive) this.shaft *= Math.max(0, 1 - dt * 3)
    const energy = s.ir * s.omega * s.omega
    let dn = (this.shaft * s.eta - rotorP) / (energy * Math.max(nr, 0.08)) * dt
    if (dn > 0) dn = Math.min(dn, (0.09 + 0.6 * nr * nr) * dt)
    if (!alive && this.wow && nr < 0.45) dn -= 0.05 * dt
    this.nr = clamp(nr + dn, 0, 1.18)
    if (alive && this.nr < 0.999 && this.nr > 0.9) this.nr = Math.min(1, this.nr + dt * 0.012)
    this.spin += this.nr * s.omega * dt
    this.torque = this.shaft / (s.xmsn * 1000)
    const load = avail > 0 ? clamp(this.shaft / (s.power * 1000 * lapse), 0, 1) : 0
    for (let i = 0; i < count; i++) {
      const e = this.eng[i]
      if (e.run && e.rpm >= 0.6) e.rpm += (0.66 + 0.34 * load - e.rpm) * Math.min(1, dt * 1.6)
      e.thrust = T / count
      top = Math.max(top, e.rpm)
    }
    this.rpm = top
    this.thrust = T
    const flow = alive ? this.shaft * s.sfc / 3.6e9 + alive * 0.011 : 0
    this.flow = flow
    this.fuel = Math.max(0, this.fuel - (flow + this.leak) * dt)

    const live = 1 - 0.92 * wowT, power = nr * nr
    let pitchCmd, bankCmd
    if (fbw || c.level) {
      const trimP = v => -Math.atan(0.5 * rho * v * Math.abs(v) * s.drag[2] / (mass * G))
      if (c.level || this.wow) this.vRef = 0
      else if (pushing) this.vRef = vF
      else if (this.pushing) this.vRef = Math.abs(vF) < s.vHover ? 0 : vF
      if (this.limited && this.vRef > 46) this.vRef -= 1.2 * dt
      this.vRef = clamp(this.vRef, -s.vBack, s.vmax)
      if (law === 'auto' && this.flare) {
        pitchCmd = this.flare === 1 ? clamp(5 + 2.4 * (-this.vel.y - clamp(this.agl * 0.33, 1.2, 6) * clamp(1 - (vF - 26) / 20, 0.15, 1)), 2, 15) * D : clamp(vF * 0.006, 0, 5 * D)
        this.vRef = vF
      }
      else if (pushing) {
        this.ease = clamp(this.ease + (this.limited ? -0.6 : 0.2) * dt, 0.1, 1)
        this.flat = clamp(this.flat + (this.coll < 0.03 && law !== 'auto' ? clamp((want + 0.8 - this.vel.y) * 0.5, -0.9, 0.3) : 0.3) * dt, 0.2, 1)
        const eff = push > 0 ? push * clamp(((law === 'auto' ? 43 : s.vmax) - vF) / 10, 0, 1) * this.ease : push * (law === 'auto' ? clamp((vF - 24) / 6, 0, 1) : clamp((vF + s.vBack) / 6, 0, 1) * this.flat)
        pitchCmd = trimP(vF + ride) - eff * s.tiltMax * lerp(0.5, 1, smooth(Math.abs(vF), 3, 20))
      } else pitchCmd = trimP(this.vRef + ride) - clamp((this.vRef - vF) * 0.03, -0.28, 0.28)
      const slow = 1 - smooth(Math.abs(vF), 10, 22), rolling = Math.abs(stickR) > 0.05 && !c.level
      const side = clamp(((rolling ? stickR * s.vSide : 0) - vR) * 0.05, -0.3, 0.3)
      this.lean = clamp(this.lean + (this.limited && rolling ? -0.5 : 0.25) * dt, 0.3, 1)
      bankCmd = lerp(rolling ? stickR * s.bankMax * this.lean : 0, side, slow)
    } else {
      pitchCmd = stickP * s.tiltMax
      bankCmd = stickR * s.bankMax
    }
    this.pushing = pushing
    this.pitchRef = approach(this.pitchRef, pitchCmd, dt * 1.5)
    this.bankRef = approach(this.bankRef, bankCmd, dt * 2.4)
    const fast = smooth(Math.abs(vF), 12, 26)
    const turn = G * Math.tan(clamp(bankR, -1.1, 1.1)) / Math.max(Math.abs(vF), 14) * Math.sign(vF || 1) * fast
    const wp = 3.4, wr = 4.6
    let accP = clamp(wp * wp * (this.pitchRef - pitch) - 1.75 * wp * (om.x - turn * Math.sin(bankR)), -s.pitchAcc, s.pitchAcc) * power
    let accR = clamp(wr * wr * (this.bankRef - bankR) - 1.75 * wr * -om.z, -s.rollAcc, s.rollAcc) * power
    const slip = this.valid ? vb.x / Math.max(this.tas, 12) : 0
    if (Math.abs(pedal) > 0.03 || fast > 0.5 || this.wow) this.hdgRef = hdg
    const keep = clamp(Math.atan2(Math.sin(this.hdgRef - hdg), Math.cos(this.hdgRef - hdg)) * 2.2, -0.6, 0.6)
    const yawT = lerp(pedal * s.yawRate + (Math.abs(pedal) > 0.03 ? 0 : keep), turn * Math.cos(bankR) + slip * 2.4 + pedal * 0.35, fast)
    let accY = clamp((yawT - -om.y) * 3.2, -s.yawAcc, s.yawAcc) * (this.fail.tail ? 0.06 : power)
    if (this.fail.tail) accY -= 0.5 * clamp(this.torque, 0, 1.2) * (1 - fast * 0.75)
    const shake = this.vrs * 0.5 + Math.min(1, stallP * 9) * 0.4 + hot * 0.6
    this.shake = shake
    if (shake > 0.01) { accP += (noise(this.time * 9, 3) - 0.5) * shake * 1.6; accR += (noise(this.time * 11, 7) - 0.5) * shake * 2.4 }

    const a1 = -stickP * 0.07 * wowT, b1 = stickR * 0.05 * wowT
    fb.set(T * Math.sin(b1), T * Math.cos(a1), -T * Math.sin(a1))
    const k = 0.5 * rho * Math.max(this.tas, 0.01)
    fb.x -= k * s.drag[0] * vb.x
    fb.y -= k * s.drag[1] * vb.y
    fb.z -= k * s.drag[2] * vb.z
    tb.set(Ix * accP * live, -Iy * accY * (1 - 0.45 * wowT) - k * s.fin * vb.x * (1 - wowT), -Iz * accR * live)

    gb.set(0, -G, 0).applyQuaternion(qInv)
    fw.copy(fb).applyQuaternion(q)
    tw.set(0, 0, 0)
    const speed = this.vel.length()
    flip.yaw = -c.yaw * 0.5
    flip.brake = c.brake
    flip.parking = c.parking
    this.contact(dt, flip, mass, speed)
    if (this.crashed) return
    if (this.points.some(p => p.on && p.name === 'rotor') && nr > 0.25) { this.crash('impact', speed, 'rotor'); return }
    tb.add(tw.applyQuaternion(qInv))

    tmp.copy(fw).multiplyScalar(1 / mass)
    this.nz = tmp.dot(up) / G
    if (this.touch && this.time - this.touch.time < 1.2) this.touch.g = Math.max(this.touch.g, this.nz)
    this.vel.addScaledVector(tmp, dt)
    this.vel.y -= G * dt
    this.pos.addScaledVector(this.vel, dt)

    om.x += (tb.x - (Iz - Iy) * om.y * om.z) / Ix * dt
    om.y += (tb.y - (Ix - Iz) * om.z * om.x) / Iy * dt
    om.z += (tb.z - (Iy - Ix) * om.x * om.y) / Iz * dt
    const hx = om.x * dt * 0.5, hy = om.y * dt * 0.5, hz = om.z * dt * 0.5
    const x = q.x, y = q.y, zq = q.z, w = q.w
    q.x += w * hx + y * hz - zq * hy
    q.y += w * hy + zq * hx - x * hz
    q.z += w * hz + x * hy - y * hx
    q.w -= x * hx + y * hy + zq * hz
    q.normalize()

    if (this.wow && (c.brake > 0.5 || c.parking || this.coll < 0.12) && Math.hypot(this.vel.x - this.fx, this.vel.z - this.fz) < 0.45) {
      const hold = Math.max(0, 1 - dt * 14)
      this.vel.x = this.fx + (this.vel.x - this.fx) * hold
      this.vel.z = this.fz + (this.vel.z - this.fz) * hold
      om.y *= hold
    }
    this.wowT = approach(this.wowT, this.wow ? 1 : 0, dt * (this.wow ? 5 : 2.5))
    this.airTime = this.wow ? 0 : this.airTime + dt
    this.stall = !this.wow && this.nr < 0.86
    this.pMax = 1
    if (this.pos.y < this.ground - 4) this.crash('impact', speed, 'body')
  }
}

export function rotorBook(spec, field = 0) {
  const ac = new Rotorcraft(spec, {ground: () => 0, surface: () => 0, wind: v => v.set(0, 0, 0)})
  ac.fuel = spec.fuelStart
  const m = spec.refMass, ok = (v, vs, alt) => { const t = ac.state(v, vs, alt, m); return t.need <= t.have && t.ct <= spec.ctMax }
  let top = 0
  for (let v = 20; v < 140; v += 0.5) if (ok(v, 0, field)) top = v
  let climb = 0, best = 0
  for (let v = 20; v <= 70; v += 2) {
    let lo = 0, hi = 40
    for (let i = 0; i < 18; i++) { const mid = (lo + hi) / 2; if (ok(v, mid, field)) lo = mid; else hi = mid }
    if (lo > climb) { climb = lo; best = v }
  }
  let up = 0
  { let lo = 0, hi = 40; for (let i = 0; i < 18; i++) { const mid = (lo + hi) / 2; if (ok(0, mid, field)) lo = mid; else hi = mid } up = lo }
  let hover = 0, roof = 0
  for (let alt = 0; alt < 12000; alt += 50) { if (ok(0, 0, alt)) hover = alt; if (ok(best || 40, 0.5, alt)) roof = alt }
  const h = ac.state(0, 0, field, m)
  return {top, climb, best, up, hover, roof, load: m / (Math.PI * spec.rotor * spec.rotor), pw: spec.power / m, torque: h.need / spec.xmsn, hoverColl: h.coll}
}

export {G, D}
