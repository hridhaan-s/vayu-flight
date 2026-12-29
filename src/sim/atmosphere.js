export function atmosphere(height, out = {}) {
  const h = height < -400 ? -400 : height > 32000 ? 32000 : height
  let T, P
  if (h < 11000) {
    T = 288.15 - 0.0065 * h
    P = 101325 * Math.pow(T / 288.15, 5.25588)
  } else if (h < 20000) {
    T = 216.65
    P = 22632.06 * Math.exp(-(h - 11000) / 6341.62)
  } else {
    T = 216.65 + 0.001 * (h - 20000)
    P = 5474.89 * Math.pow(216.65 / T, 34.1632)
  }
  out.T = T
  out.P = P
  out.rho = P / (287.053 * T)
  out.a = Math.sqrt(401.874 * T)
  return out
}

export function calibrated(mach, P) {
  const qc = P * (Math.pow(1 + 0.2 * mach * mach, 3.5) - 1)
  return 340.294 * Math.sqrt(5 * (Math.pow(qc / 101325 + 1, 2 / 7) - 1))
}
