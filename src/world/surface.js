import * as T from 'three'

let grainTexture = null
export function grain() {
  if (grainTexture) return grainTexture
  const n = 256, a = new Float32Array(n * n), b = new Float32Array(n * n)
  let seed = 7411
  for (let i = 0; i < n * n; i++) { seed = Math.imul(seed, 1103515245) + 12345 >>> 0; a[i] = (seed >>> 8) / 16777216 }
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      let s = 0
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) s += a[((y + j + n) % n) * n + (x + i + n) % n]
      b[y * n + x] = s / 9
    }
    a.set(b)
  }
  let lo = 1, hi = 0
  for (const v of a) { if (v < lo) lo = v; if (v > hi) hi = v }
  const data = new Uint8Array(n * n)
  for (let i = 0; i < n * n; i++) data[i] = 255 * (a[i] - lo) / (hi - lo)
  grainTexture = new T.DataTexture(data, n, n, T.RedFormat)
  grainTexture.wrapS = grainTexture.wrapT = T.RepeatWrapping
  grainTexture.magFilter = T.LinearFilter
  grainTexture.minFilter = T.LinearMipmapLinearFilter
  grainTexture.generateMipmaps = true
  grainTexture.needsUpdate = true
  return grainTexture
}

export const BEND = `
uniform float curve;
vec4 bend(vec3 p) {
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  float dy = (modelMatrix * vec4(p, 1.)).y - cameraPosition.y;
  mv.xyz -= viewMatrix[1].xyz * (max(dot(mv.xyz, mv.xyz) - dy * dy, 0.) * curve);
  return mv;
}
`

export const HAZE = `
uniform vec3 haze;
uniform vec3 glow;
uniform vec3 sun;
uniform float density;
vec3 veil(vec3 col, vec3 view, float top) {
  float dist = length(view), a = exp(-max(cameraPosition.y, 0.) / 2600.), b = exp(-max(top, 0.) / 2600.), dh = (top - cameraPosition.y) / 2600.;
  float thick = abs(dh) > .002 ? (a - b) / dh : a;
  float f = 1. - exp(-dist * density * max(thick, .0)) * exp(-dist * 2.2e-6);
  float s = max(dot(view / dist, mat3(viewMatrix) * sun), 0.);
  return mix(col, haze + glow * (pow(s, 5.) * .55 + pow(s, 40.) * .5), f);
}
`

const vertex = `
varying vec2 vUv;
varying vec3 vView;
varying vec3 vNormal;
varying vec2 vLocal;
varying float vTop;
varying vec2 vWorld;
${BEND}
void main() {
  vUv = uv;
  vWorld = (modelMatrix * vec4(position, 1.)).xz;
  vNormal = normal;
  vLocal = position.xz;
  vTop = position.y;
  vec4 mv = bend(position);
  vView = mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`

const fragment = `
uniform sampler2D map;
uniform sampler2D grain;
uniform sampler2D shade;
uniform sampler2D jetShade;
uniform vec4 shadeBox;
uniform vec4 jetBox;
uniform sampler2D cloudShade;
uniform vec4 cloudBox;
uniform float clock;
varying vec2 vWorld;
uniform float night;
uniform float relief;
uniform vec2 shift;
varying vec2 vUv;
varying vec3 vView;
varying vec3 vNormal;
varying vec2 vLocal;
varying float vTop;
${HAZE}
#ifdef STRIPS
uniform vec4 stripA[4];
uniform vec4 stripB[4];
uniform vec4 stripC[4];
uniform vec4 stripD[4];
uniform sampler2D glyphs;
float band(float x, float lo, float hi, float w) {
  return clamp((min(x + .5 * w, hi) - max(x - .5 * w, lo)) / w, 0., 1.);
}
float glyph(float index, vec2 uv) {
  if (uv.x < 0. || uv.x > 1. || uv.y < 0. || uv.y > 1.) return 0.;
  return smoothstep(.34, .62, texture2D(glyphs, vec2((index + uv.x) / 13., uv.y)).r);
}
vec3 runway(vec3 col, vec2 p, vec2 q) {
  for (int i = 0; i < 4; i++) {
    vec4 A = stripA[i], B = stripB[i];
    float len = B.x, hw = B.y;
    if (len <= 0.) continue;
    vec2 r = p - A.xy;
    float s = dot(r, A.zw), t = r.y * A.z - r.x * A.w;
    if (s < -8. || s > len + 8. || abs(t) > hw + 8.) continue;
    float ws = max(fwidth(s), .0005), wt = max(fwidth(t), .0005);
    bool far = s > len * .5;
    float e = far ? len - s : s, w = far ? -t : t, aw = abs(w);
    float code = far ? stripC[i].z : stripC[i].x, letter = far ? stripC[i].w : stripC[i].y;
    float ee = e - (far ? stripD[i].y : stripD[i].x);
    float k = min(1., hw / 22.5);
    float mark = band(aw, hw - 1.5, hw - .6, wt) * step(0., e);
    float bars = floor((hw - .9) / 3.6), a = aw - 1.8, ka = floor(a / 3.6);
    if (a > -wt && ka < bars) mark = max(mark, band(a - max(ka, 0.) * 3.6, 0., 1.8, wt) * band(ee, 6., 36., ws));
    mark = max(mark, band(ee, -3., -1.2, ws) * band(aw, 0., hw - 1.5, wt) * step(.5, far ? stripD[i].y : stripD[i].x));
    if (ee < -6.) {
      float x = mod(e, 60.), lim = (60. - x) * .42;
      mark = max(mark, band(w, -.45, .45, wt) * band(x, 6., 46., ws) * step(20., e));
      if (x > 46.) mark = max(mark, band(aw, max(0., lim - 1.), lim, wt));
    }
    float first = 48., cw = 7.4 * k, ch = 18. * k, gap = 1.6 * k;
    if (letter > 0.) { mark = max(mark, glyph(9. + letter, vec2((w + cw * .5) / cw, (ee - first) / ch))); first += ch + 6.; }
    if (code >= 0.) {
      float tens = floor(code / 16.) - 1., units = mod(code, 16.), v = (ee - first) / ch;
      if (tens < 0.) mark = max(mark, glyph(units, vec2((w + cw * .5) / cw, v)));
      else mark = max(mark, max(glyph(tens, vec2((w + cw + gap * .5) / cw, v)), glyph(units, vec2((w - gap * .5) / cw, v))));
    }
    float lead = first + ch + 14.;
    mark = max(mark, band(w, -.45, .45, wt) * band(mod(s - len * .5 + 18., 60.), 0., 36., ws) * band(ee, lead, 1e6, ws));
    float aim = len >= 2400. ? 400. : len >= 1200. ? 300. : 220.;
    if (len >= 1100.) mark = max(mark, band(ee, aim, aim + (len >= 2400. ? 60. : 45.), ws) * band(aw, 9. * k, 17. * k, wt));
    float zone = floor(ee / 150.), reach = len >= 2400. ? 6. : len >= 1500. ? 4. : 0.;
    if (zone >= 1. && zone <= reach && abs(zone * 150. - aim) > 70.) {
      float count = zone <= 2. ? 3. : zone <= 4. ? 2. : 1., b = aw - 9. * k, kb = floor(b / 3.3);
      if (b > -wt && kb < count) mark = max(mark, band(b - max(kb, 0.) * 3.3, 0., 1.8, wt) * band(ee - zone * 150., 0., 22.5, ws));
    }
    float g1 = texture2D(grain, q / 5.3).r, g2 = texture2D(grain, q / 47.).r, g3 = texture2D(grain, vec2(t * .31, s * .0043)).r;
    float rubber = (1. - smoothstep(2.5, 11., aw)) * smoothstep(110., 260., ee) * (1. - smoothstep(650., 1250., ee)) * (.35 + .65 * g3);
    vec3 base = B.z > 1.5 ? vec3(.27, .265, .25) : vec3(.088, .09, .095);
    base *= .8 + .42 * g1 * g2 + .16 * g3;
    if (B.z > 1.5) base *= 1. - .3 * max(band(mod(s, 7.5), 0., .12, ws), band(mod(t + hw, 7.5), 0., .12, wt));
    base *= 1. - .62 * rubber;
    base = mix(base, vec3(.74, .74, .71) * (.74 + .3 * g1), mark * (1. - .7 * rubber) * (.82 + .18 * g2));
    float cover = (1. - smoothstep(hw - .6, hw + 2.4, aw)) * smoothstep(-4., .5, s) * (1. - smoothstep(len - .5, len + 4., s));
    col = mix(col, base, cover);
  }
  return col;
}
#endif
void main() {
  vec3 col = texture2D(map, vUv).rgb, raw = col;
  float dist = length(vView);
  vec2 q = vLocal + shift;
  float close = 1. - smoothstep(20., 420., dist);
  if (close > 0.) {
    float g = texture2D(grain, q / 9.6).r * .55 + texture2D(grain, q / 61.).r * .45;
    col *= 1. + (g - .5) * .3 * close;
  }
  #ifdef STRIPS
  col = runway(col, vLocal, q);
  #endif
  vec3 n = normalize(vNormal);
  float lit = dot(n, sun);
  col *= mix(1., .58 + .66 * clamp(lit * 1.25 + .1, 0., 1.), relief);
  col *= 1.12;
  float dark = 0.;
  vec2 su = (vWorld - shadeBox.xy) * shadeBox.z + .5, se = min(su, 1. - su);
  if (shadeBox.w > 0. && se.x > 0. && se.y > 0.) dark = texture2D(shade, su).r * smoothstep(0., .05, min(se.x, se.y)) * shadeBox.w;
  vec2 ju = (vWorld - jetBox.xy) * jetBox.z + .5, je = min(ju, 1. - ju);
  if (jetBox.w > 0. && je.x > 0. && je.y > 0.) dark = max(dark, texture2D(jetShade, ju).r * jetBox.w);
  col *= mix(vec3(1.), vec3(.5, .54, .66), dark);
  if (cloudBox.w > 0.) col *= mix(vec3(1.), vec3(.56, .6, .7), min(1., texture2D(cloudShade, (vWorld - cloudBox.xy) * cloudBox.z + .5).r) * cloudBox.w);
  float wet = smoothstep(1.25, 2., raw.b / max(raw.r, .004)) * smoothstep(.8, 1., raw.b / max(raw.g, .004)) * (1. - smoothstep(.2, .4, dot(raw, vec3(.33)))) * smoothstep(.99, .9995, n.y);
  if (wet > .01) {
    float near = 1. - smoothstep(3000., 30000., dist), fine = 1. - smoothstep(60., 1400., dist);
    vec2 wv = (vec2(texture2D(grain, q / 38.4 + clock * vec2(.011, .007)).r, texture2D(grain, q / 24. - clock * vec2(.009, -.012)).r) - .5) * (.03 + .3 * near);
    wv += (vec2(texture2D(grain, q / 240. + clock * vec2(.0042, .0016)).r, texture2D(grain, q / 160. - clock * vec2(.0021, -.0037)).r) - .5) * (.05 + .2 * near);
    float swell = texture2D(grain, q / 960. + clock * vec2(.0013, .0004)).r;
    wv += (vec2(swell, texture2D(grain, q / 960. + vec2(.37, .61) + clock * vec2(.0011, .0006)).r) - .5) * .16;
    if (fine > 0.) wv += (vec2(texture2D(grain, q / 4.8 + clock * vec2(.05, .031)).r, texture2D(grain, q / 6.4 - clock * vec2(.043, -.038)).r) - .5) * .3 * fine;
    vec3 nv = normalize(viewMatrix[1].xyz + viewMatrix[0].xyz * wv.x + viewMatrix[2].xyz * wv.y);
    vec3 e = normalize(vView), r = reflect(e, nv);
    float facing = max(dot(-e, nv), 0.), mirror = .02 + .98 * pow(1. - facing, 5.);
    float rise = max(dot(r, viewMatrix[1].xyz), 0.), light = clamp(sun.y * 2.2 + .22, .1, 1.) * (1. - night * .9);
    vec3 above = mix(haze, haze * vec3(.4, .58, .96) + vec3(0., .012, .04), pow(rise, .55));
    vec3 body = col * (1.25 + .5 * swell) + vec3(.004, .03, .042) * light;
    float gleam = max(dot(r, mat3(viewMatrix) * sun), 0.);
    vec3 warm = mix(vec3(1., .7, .42), vec3(1., .97, .9), smoothstep(.15, .5, sun.y)) * (1. - night * .85);
    vec3 sea = mix(body, above, mirror * .86);
    sea += warm * (pow(gleam, 180.) * 3. + pow(gleam, 22.) * .2) * (1. - dark);
    float cap = smoothstep(.69, .76, texture2D(grain, q / 48. + clock * vec2(.006, .003)).r) * smoothstep(.56, .7, swell) * (1. - smoothstep(500., 4200., dist)) * step(vTop, 2.);
    sea = mix(sea, vec3(.82, .86, .88) * light * (1. - .4 * dark), cap * .55);
    col = mix(col, sea, wet);
  }
  if (night > 0.) {
    float lum = dot(col, vec3(.33));
    float cell = fract(sin(dot(floor(q / 18.), vec2(12.9898, 78.233))) * 43758.5453);
    col = mix(col, col * vec3(.06, .1, .2) + vec3(1., .5, .13) * smoothstep(.14, .4, lum) * smoothstep(.78, .99, cell), night);
  }
  gl_FragColor = vec4(veil(col, vView, vTop), 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

let glyphTexture = null
function glyphs() {
  if (glyphTexture) return glyphTexture
  const w = 96, h = 192, c = document.createElement('canvas')
  c.width = w * 13
  c.height = h
  const g = c.getContext('2d')
  glyphTexture = new T.CanvasTexture(c)
  glyphTexture.minFilter = T.LinearMipmapLinearFilter
  glyphTexture.anisotropy = 8
  const draw = font => {
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.filter = 'none'
    g.fillStyle = '#000'
    g.fillRect(0, 0, c.width, c.height)
    g.fillStyle = '#fff'
    g.filter = 'blur(1.6px)'
    g.font = font
    g.textBaseline = 'alphabetic'
    '0123456789LCR'.split('').forEach((ch, i) => {
      const m = g.measureText(ch), bw = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, bh = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent
      const sx = w * .74 / bw, sy = h * .84 / bh
      g.setTransform(sx, 0, 0, sy, i * w + w * .13 + m.actualBoundingBoxLeft * sx, h * .08 + m.actualBoundingBoxAscent * sy)
      g.fillText(ch, 0, 0)
    })
    glyphTexture.needsUpdate = true
  }
  draw('700 150px "Arial Narrow", Arial, sans-serif')
  document.fonts.load('600 150px C').then(() => draw('600 150px C'), () => {})
  return glyphTexture
}

function designator(id) {
  const m = /^(\d{1,2})([LCR])?$/.exec(id.trim().toUpperCase())
  if (!m) return [-1, 0]
  const tens = m[1].length === 2 ? Number(m[1][0]) : -1, units = Number(m[1][m[1].length - 1])
  return [(tens + 1) * 16 + units, m[2] ? ' LCR'.indexOf(m[2]) : 0]
}

export function surfaceMaterial(shared, tex, sx, sz) {
  return new T.ShaderMaterial({
    uniforms: {...shared, map: {value: tex}, shift: {value: new T.Vector2(sx, sz)}},
    vertexShader: vertex,
    fragmentShader: fragment,
    side: T.DoubleSide
  })
}

export function fieldMaterial(shared, tex, sx, sz, strips, cx, cz) {
  const A = [], B = [], C = [], D = []
  for (let i = 0; i < 4; i++) {
    const s = strips[i]
    if (!s) { A.push(new T.Vector4()); B.push(new T.Vector4()); C.push(new T.Vector4()); D.push(new T.Vector4()); continue }
    A.push(new T.Vector4(s.ax - cx, s.az - cz, s.ux, s.uz))
    B.push(new T.Vector4(s.len, s.half, s.kind, 0))
    C.push(new T.Vector4(...designator(s.ids[0]), ...designator(s.ids[1])))
    D.push(new T.Vector4(s.inset[0], s.inset[1], 0, 0))
  }
  return new T.ShaderMaterial({
    uniforms: {...shared, map: {value: tex}, shift: {value: new T.Vector2(sx, sz)}, stripA: {value: A}, stripB: {value: B}, stripC: {value: C}, stripD: {value: D}, glyphs: {value: glyphs()}},
    defines: {STRIPS: 1},
    vertexShader: vertex,
    fragmentShader: fragment,
    side: T.DoubleSide
  })
}
