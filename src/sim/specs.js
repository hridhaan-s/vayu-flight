const D = Math.PI / 180

const base = {
  cl0: 0.03,
  stallWidth: 3.5 * D,
  kfp: 1.02,
  cdfp: 1.65,
  gMin: -3,
  cm0: 0,
  cmq: -4.2,
  deMax: 25 * D,
  daMax: 21 * D,
  drMax: 30 * D,
  cyb: -0.9,
  clb: -0.07,
  clp: -0.3,
  clr: 0.09,
  cnb: 0.13,
  cnr: -0.28,
  cnp: -0.03,
  cnda: -0.006,
  cldr: -0.008,
  cdGear: 0.024,
  inlet: 0.075,
  abHot: 3.0,
  tr: 1.06,
  alphaRot: 10.5 * D,
  travel: 0.38,
  flapCl: 0,
  flapCd: 0,
  tvc: 0,
  engines: 1,
  engArm: 0,
  finFade: 0.8
}

const list = [
  {
    name: 'Su-30MKI', length: 21.94, span: 14.7, area: 62, mac: 4.65, engines: 2, engArm: 1.3,
    empty: 18400, payload: 900, fuelMax: 9640, fuelStart: 5300, glide: 11.5,
    dry: 149, ab: 245.2, sfc: 21.3, sfcAb: 54.4, tr: 1.04, inlet: 0.05, abHot: 2.15,
    cla: 4.15, alphaStall: 36 * D, cd0: 0.0196, k: 0.118, wave: 1.3,
    gMax: 9, alphaMax: 30 * D, rollMax: 205 * D,
    sm: 0.035, cmde: 0.66, clda: 0.1, cndr: 0.075, cnb: 0.15, finFade: 0.55,
    flapCl: 0.26, flapCd: 0.032, cdBrake: 0.06, tvc: 15 * D,
    nose: [0, -2.461, -5.633], main: [1.633, -2.461, 1.245]
  },
  {
    name: 'Rafale', length: 15.3, span: 10.9, area: 45.7, mac: 5.0, engines: 2, engArm: 0.5,
    empty: 9850, payload: 650, fuelMax: 4700, fuelStart: 3300, glide: 10.2,
    dry: 100, ab: 150, sfc: 22.1, sfcAb: 47, tr: 1.05, abHot: 3.05,
    cla: 3.8, cl0: 0.05, alphaStall: 35 * D, cd0: 0.0188, k: 0.15, wave: 1.0,
    gMax: 9, alphaMax: 29 * D, rollMax: 270 * D,
    sm: 0.03, cmde: 0.7, clda: 0.1, cndr: 0.07,
    cdBrake: 0.035,
    nose: [0, -1.716, -3.928], main: [1.221, -1.716, 0.868]
  },
  {
    name: 'Tejas Mk 1', length: 13.2, span: 8.2, area: 38.4, mac: 5.6,
    empty: 6560, payload: 420, fuelMax: 2458, fuelStart: 2000, glide: 8.3,
    dry: 53.9, ab: 89.8, sfc: 22.9, sfcAb: 49.3, tr: 1.05, abHot: 3.2,
    cla: 2.95, alphaStall: 32 * D, cd0: 0.0205, k: 0.2, wave: 0.98,
    gMax: 8, alphaMax: 26 * D, rollMax: 255 * D,
    sm: 0.03, cmde: 0.6, clda: 0.1, cndr: 0.065,
    cdBrake: 0.035,
    nose: [0, -1.481, -3.389], main: [0.918, -1.481, 0.749]
  },
  {
    name: 'Mirage 2000', length: 14.36, span: 9.13, area: 41, mac: 5.5,
    empty: 7500, payload: 420, fuelMax: 3160, fuelStart: 2400, glide: 9.3,
    dry: 64.3, ab: 95.1, sfc: 25.2, sfcAb: 58.6, tr: 1.09, inlet: 0.05, abHot: 2.3,
    cla: 3.1, alphaStall: 34 * D, cd0: 0.0178, k: 0.19, wave: 0.9,
    gMax: 9, alphaMax: 28 * D, rollMax: 270 * D,
    sm: 0.03, cmde: 0.62, clda: 0.1, cndr: 0.065,
    cdBrake: 0.03,
    nose: [0, -1.604, -3.671], main: [1.082, -1.604, 0.812]
  }
]

export function finish(s) {
  s.refMass = s.empty + s.payload + s.fuelStart
  s.ixx = s.span * s.span * s.refMass * 0.24 * 0.24 / 4
  s.iyy = s.length * s.length * s.refMass * 0.37 * 0.37 / 4
  s.izz = Math.pow((s.span + s.length) / 2, 2) * s.refMass * 0.51 * 0.51 / 4
  s.sfcAbInc = (s.sfcAb * s.ab - s.sfc * s.dry) / (s.ab - s.dry)
  s.tvArm = s.length * 0.4
  return s
}

export const specs = list.map(item => finish({...base, ...item}))

export const specFor = name => specs.find(s => s.name === name)
