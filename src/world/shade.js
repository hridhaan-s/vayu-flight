import * as T from 'three'

const cast = `
attribute float ground;
uniform vec2 lean;
uniform vec4 box;
uniform vec3 eye;
void main() {
  vec3 w = (modelMatrix * vec4(position.x, ground, position.z, 1.)).xyz;
  float grow = 1. - smoothstep(box.w * .78, box.w, distance(w.xz, eye.xz));
  vec2 xz = w.xz - lean * (max(position.y, 0.) * grow);
  gl_Position = vec4((xz - box.xy) / box.z * 2., 0., 1.);
}
`

const drop = `
uniform vec2 lean;
uniform vec4 box;
void main() {
  vec3 w = (modelMatrix * vec4(position, 1.)).xyz;
  vec2 xz = w.xz - lean * max(w.y - box.w, 0.);
  gl_Position = vec4((xz - box.xy) / box.z * 2., 0., 1.);
}
`

const ink = 'void main() { gl_FragColor = vec4(1.); }'

export function shadows(scene, land, town, reach) {
  const SPAN = 4096, SIZE = 2048, NEAR = 96, shared = land.shared
  const make = n => {
    const t = new T.WebGLRenderTarget(n, n, {format: T.RedFormat, type: T.UnsignedByteType, depthBuffer: false, stencilBuffer: false, generateMipmaps: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter})
    t.texture.wrapS = t.texture.wrapT = T.ClampToEdgeWrapping
    return t
  }
  const far = make(SIZE), near = make(256)
  const flat = (vertexShader, uniforms) => new T.ShaderMaterial({vertexShader, fragmentShader: ink, uniforms, depthTest: false, depthWrite: false, side: T.DoubleSide})
  const lean = {value: new T.Vector2()}
  const farMat = flat(cast, {lean, box: {value: new T.Vector4(0, 0, SPAN, reach)}, eye: {value: new T.Vector3()}})
  const nearMat = flat(drop, {lean, box: {value: new T.Vector4(0, 0, NEAR, 0)}})
  const eye = new T.OrthographicCamera(-9000, 9000, 9000, -9000, 1, 60000)
  eye.up.set(0, 0, -1)
  const was = new T.Color(), last = new T.Vector3(9, 9, 9)
  let cx = NaN, cz = NaN, version = -1, drawn = -1, cleared = false, stamp = 0
  shared.shade.value = far.texture
  shared.jetShade.value = near.texture

  function pass(renderer, target, material, layer, x, z) {
    const background = scene.background, alpha = renderer.getClearAlpha(), auto = renderer.autoClear
    renderer.getClearColor(was)
    eye.position.set(x, 30000, z)
    eye.lookAt(x, 0, z)
    eye.updateMatrixWorld()
    eye.layers.set(layer)
    scene.background = null
    scene.overrideMaterial = material
    renderer.autoClear = true
    renderer.setRenderTarget(target)
    renderer.setClearColor(0x000000, 0)
    renderer.render(scene, eye)
    renderer.setRenderTarget(null)
    renderer.setClearColor(was, alpha)
    renderer.autoClear = auto
    scene.overrideMaterial = null
    scene.background = background
  }

  function update(renderer, cam, craft) {
    const sun = shared.sun.value, power = Math.min(1, Math.max(0, (sun.y - .03) / .1)) * (1 - shared.night.value)
    const sx = Math.round(cam.position.x / 256) * 256, sz = Math.round(cam.position.z / 256) * 256, s = town.stats
    stamp++
    const flatness = Math.hypot(sun.x, sun.z), k = Math.min(flatness / Math.max(sun.y, .001), 2.4) / Math.max(flatness, .001)
    lean.value.set(sun.x * k, sun.z * k)
    if (power > 0 && (sx !== cx || sz !== cz || s.version !== version || Math.abs(s.drawn - drawn) > Math.max(12, drawn * .03) || last.distanceToSquared(sun) > 1e-5 || s.rising && stamp % 6 === 0)) {
      cx = sx; cz = sz; version = s.version; drawn = s.drawn
      last.copy(sun)
      farMat.uniforms.box.value.set(cx, cz, SPAN, reach)
      farMat.uniforms.eye.value.copy(cam.position)
      pass(renderer, far, farMat, 3, cx, cz)
    }
    shared.shadeBox.value.set(cx || 0, cz || 0, 1 / SPAN, power * .92)
    if (craft && power > 0 && craft.agl < 260) {
      const t = Math.max(0, craft.pos.y - craft.floor), x = craft.pos.x - lean.value.x * t, z = craft.pos.z - lean.value.y * t, seen = craft.jet.visible
      nearMat.uniforms.box.value.set(x, z, NEAR, craft.floor)
      craft.jet.visible = true
      pass(renderer, near, nearMat, 2, x, z)
      craft.jet.visible = seen
      shared.jetBox.value.set(x, z, 1 / NEAR, power * Math.min(1, 1.25 - craft.agl / 260))
      cleared = false
    } else {
      shared.jetBox.value.w = 0
      cleared = true
    }
  }

  function dispose() {
    far.dispose()
    near.dispose()
    farMat.dispose()
    nearMat.dispose()
  }

  return {update, dispose}
}
