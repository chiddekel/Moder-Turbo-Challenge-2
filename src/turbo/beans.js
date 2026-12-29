// CRT2: crt-beans (Andrew Duffey, MIT, src/turbo/crt-beans) run as it runs
// in RetroArch, with its PlayStation preset (system-presets/ps1.slangp:
// NTSC composite, adaptive comb filter, PS1 dot clock). The 16 passes, their
// sizes, formats, filters, wrap modes and parameters come from the preset;
// the shader code is the upstream code (see beans-glsl.js for the GLSL ES
// conversion). This module only plays the part of RetroArch's runtime.
import { convert, preset, passSize } from './beans-glsl.js'

const sources = import.meta.glob('./crt-beans/**/*.{slang,slangp,inc}', {
  query: '?raw',
  import: 'default',
  eager: true,
})
const files = Object.fromEntries(
  Object.entries(sources).map(([k, v]) => [k.replace('./crt-beans/', ''), v]),
)
const NOISE = new URL('./crt-beans/shaders/blue_noise.png', import.meta.url).href
export const PRESET = 'system-presets/ps1.slangp'

const FORMATS = {
  R16G16B16A16_SFLOAT: ['RGBA16F', 'RGBA', 'HALF_FLOAT'],
  R32G32B32A32_UINT: ['RGBA32UI', 'RGBA_INTEGER', 'UNSIGNED_INT'],
}

// Same contract as crt.js screen(): draw(signal, width, height, knobs,
// sharp) draws to the default framebuffer and leaves GL state changed.
export function beans(gl) {
  gl.getExtension('EXT_color_buffer_float')
  const chain = preset(files, PRESET)
  const parameters = {}
  const passes = chain.passes.map((pass) => {
    const c = convert(files, pass.shader, { border: pass.wrap === 'clamp_to_border' })
    for (const [k, v] of Object.entries(c.parameters)) parameters[k] ??= v
    const program = gl.createProgram()
    for (const [type, text] of [
      [gl.VERTEX_SHADER, c.vertex],
      [gl.FRAGMENT_SHADER, c.fragment],
    ]) {
      const s = gl.createShader(type)
      gl.shaderSource(s, text)
      gl.compileShader(s)
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
        console.error('CRT2 ' + pass.shader + ': ' + gl.getShaderInfoLog(s))
      gl.attachShader(program, s)
    }
    gl.bindAttribLocation(program, 0, 'Position')
    gl.bindAttribLocation(program, 1, 'TexCoord')
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
      console.error('CRT2 ' + pass.shader + ': ' + gl.getProgramInfoLog(program))
    const uniforms = {}
    for (let i = 0, n = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i < n; i++) {
      const info = gl.getActiveUniform(program, i)
      uniforms[info.name] = { at: gl.getUniformLocation(program, info.name), type: info.type }
    }
    const sampler = gl.createSampler()
    const filter = pass.linear && c.format !== 'R32G32B32A32_UINT' ? gl.LINEAR : gl.NEAREST
    gl.samplerParameteri(sampler, gl.TEXTURE_MIN_FILTER, filter)
    gl.samplerParameteri(sampler, gl.TEXTURE_MAG_FILTER, filter)
    const wrap = pass.wrap === 'repeat' ? gl.REPEAT : pass.wrap === 'mirrored_repeat' ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE
    gl.samplerParameteri(sampler, gl.TEXTURE_WRAP_S, wrap)
    gl.samplerParameteri(sampler, gl.TEXTURE_WRAP_T, wrap)
    return { ...pass, program, uniforms, sampler, format: c.format, target: null, size: [0, 0] }
  })
  // The preset's values win over the shaders' defaults.
  Object.assign(parameters, chain.parameters)
  // Integer and texel-fetched inputs (Scanlines, noise) use plain samplers.
  const nearest = gl.createSampler()
  gl.samplerParameteri(nearest, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
  gl.samplerParameteri(nearest, gl.TEXTURE_MAG_FILTER, gl.NEAREST)

  // Blue noise for the final dither, 64x64 (grey until the image loads).
  const noise = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, noise)
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 64, 64, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(64 * 64 * 4).fill(128))
  const image = new Image()
  image.onload = () => {
    gl.bindTexture(gl.TEXTURE_2D, noise)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, image)
  }
  image.src = NOISE

  // Full-screen triangle: Position in clip space, TexCoord 0..1.
  const vao = gl.createVertexArray()
  gl.bindVertexArray(vao)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 0, 0, 3, -1, 2, 0, -1, 3, 0, 2]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 16, 0)
  gl.enableVertexAttribArray(1)
  gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 16, 8)
  gl.bindVertexArray(null)

  // Sharp picture (tube switched off): a plain copy.
  const copy = gl.createProgram()
  for (const [type, text] of [
    [gl.VERTEX_SHADER, '#version 300 es\nin vec4 Position;in vec2 TexCoord;out vec2 uv;void main(){gl_Position=Position;uv=TexCoord;}'],
    [gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float;uniform sampler2D Source;in vec2 uv;out vec4 c;void main(){c=vec4(texture(Source,uv).rgb,1.0);}'],
  ]) {
    const s = gl.createShader(type)
    gl.shaderSource(s, text)
    gl.compileShader(s)
    gl.attachShader(copy, s)
  }
  gl.bindAttribLocation(copy, 0, 'Position')
  gl.bindAttribLocation(copy, 1, 'TexCoord')
  gl.linkProgram(copy)

  function target(pass, w, h) {
    if (pass.target && pass.size[0] === w && pass.size[1] === h) return
    if (pass.target) {
      gl.deleteTexture(pass.target.t)
      gl.deleteFramebuffer(pass.target.f)
    }
    const [internal, format, type] = (FORMATS[pass.format] ?? ['RGBA8', 'RGBA', 'UNSIGNED_BYTE']).map((k) => gl[k])
    const t = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, type, null)
    const f = gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER, f)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0)
    pass.target = { t, f }
    pass.size = [w, h]
  }

  const vec4 = (w, h) => [w, h, 1 / w, 1 / h]
  let frame = 0
  return function draw(signal, width, height, knobs, sharp = false) {
    gl.bindVertexArray(vao)
    for (const cap of [gl.DEPTH_TEST, gl.BLEND, gl.SCISSOR_TEST, gl.CULL_FACE, gl.STENCIL_TEST]) gl.disable(cap)
    gl.colorMask(true, true, true, true)
    if (sharp) {
      gl.useProgram(copy)
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, signal)
      gl.bindSampler(0, null)
      gl.uniform1i(gl.getUniformLocation(copy, 'Source'), 0)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.viewport(0, 0, width, height)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      gl.bindVertexArray(null)
      return
    }
    const viewport = [width, height]
    // The game's signal is 512x384 (crt.js COLUMNS x ROWS).
    const originalSize = [knobs.columns ?? 512, knobs.rows ?? 384]
    let source = { t: signal, size: originalSize }
    const outputs = {}
    passes.forEach((pass, i) => {
      const last = i === passes.length - 1
      const [w, h] = passSize(pass, last, source.size, viewport)
      if (!last) target(pass, w, h)
      gl.useProgram(pass.program)
      gl.bindFramebuffer(gl.FRAMEBUFFER, last ? null : pass.target.f)
      gl.viewport(0, 0, w, h)
      let unit = 0
      const bind = (name, texture, sampler) => {
        const u = pass.uniforms[name]
        if (!u) return
        gl.activeTexture(gl.TEXTURE0 + unit)
        gl.bindTexture(gl.TEXTURE_2D, texture)
        gl.bindSampler(unit, sampler)
        gl.uniform1i(u.at, unit++)
      }
      bind('Source', source.t, pass.uniforms.Source?.type === gl.UNSIGNED_INT_SAMPLER_2D ? nearest : pass.sampler)
      bind('Original', signal, nearest)
      bind('BlueNoiseTex', noise, nearest)
      for (const [alias, out] of Object.entries(outputs)) bind(alias, out.t, nearest)
      const sizes = {
        SourceSize: vec4(...source.size),
        OriginalSize: vec4(...originalSize),
        OutputSize: vec4(w, h),
        FinalViewportSize: vec4(...viewport),
      }
      for (const [alias, out] of Object.entries(outputs)) sizes[alias + 'Size'] = vec4(...out.size)
      for (const [name, u] of Object.entries(pass.uniforms)) {
        if (sizes[name]) gl.uniform4fv(u.at, sizes[name])
        else if (name === 'FrameCount') gl.uniform1ui(u.at, frame >>> 0)
        else if (name === 'Rotation') gl.uniform1ui(u.at, 0)
        else if (name in parameters) gl.uniform1f(u.at, parameters[name])
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      for (let k = 0; k < unit; k++) gl.bindSampler(k, null)
      if (!last) {
        source = { t: pass.target.t, size: [w, h] }
        if (pass.alias) outputs[pass.alias] = source
      }
    })
    gl.activeTexture(gl.TEXTURE0)
    gl.bindVertexArray(null)
    frame++
  }
}
