import * as T from 'three'
import type { Lens } from './camera'
import { clamp } from '../game/land'

const vertexShader = `
  varying vec2 coord;
  void main() {
    coord=uv;
    gl_Position=vec4(position.xy,0.0,1.0);
  }
`

const optics = `
  varying vec2 coord;
  uniform sampler2D tImage, tRange;
  uniform vec4 lens;
  uniform vec3 aperture;
  float distanceAt(float d) {
    return lens.x*lens.y/(lens.y-d*(lens.y-lens.x));
  }
  float defocus(float z) {
    return smoothstep(lens.z,lens.w,z);
  }
`

// Fixed disk in screen space. Keeping it static makes a frozen shot and the
// same frame reached by seeking identical, including near a silhouette.
const taps = Array.from({ length: 19 }, (_, i) => {
  const r = Math.sqrt((i + 0.54) / 19)
  const a = i * Math.PI * (3 - Math.sqrt(5))
  return `gatherPoint(vec2(${(r * Math.cos(a)).toFixed(6)},${(r * Math.sin(a)).toFixed(6)}), radius, total);`
}).join('\n')

const soften =
  optics +
  `
  void gatherPoint(vec2 delta,vec2 radius,inout vec4 total){
    vec2 at=coord+radius*delta;
    float z=distanceAt(texture2D(tRange,at).r);
    float weight=smoothstep(lens.z-.08,lens.z+.35,z);
    total+=vec4(texture2D(tImage,at).rgb,1.)*weight;
  }
  void main(){
    float z=distanceAt(texture2D(tRange,coord).r);
    float coc=defocus(z);
    vec4 total=vec4(texture2D(tImage,coord).rgb,1.);
    if(coc>.007){
      vec2 radius=aperture.xy*coc;
      ${taps}
    }
    gl_FragColor=vec4(total.rgb/total.a,coc);
  }
`
const finish =
  optics +
  `
  uniform sampler2D tSoft;
  uniform vec4 haze;
  void main(){
    float depth=texture2D(tRange,coord).r;
    float z=distanceAt(depth);
    vec3 sharp=texture2D(tImage,coord).rgb;
    vec4 soft=texture2D(tSoft,coord);
    float blur=smoothstep(0.,.55,min(defocus(z),soft.a))*aperture.z;
    vec3 color=mix(sharp,soft.rgb,blur);
    // Three normally mixes aerial haze after output conversion. The
    // intermediate target is linear. Undo just its foreground fog and
    // recombine in display space so dark coats do not brighten on toggle.
    float fade=1.-exp(-haze.a*haze.a*z*z);
    vec3 clear=max((color-haze.rgb*fade)/max(.001,1.-fade),vec3(0.));
    vec4 match=mix(linearToOutputTexel(vec4(clear,1.)),linearToOutputTexel(vec4(haze.rgb,1.)),fade);
    gl_FragColor=mix(match,linearToOutputTexel(vec4(color,1.)),max(blur,smoothstep(.125,.4,fade)));
    // Recreate the original occlusion for the transparent combat layer.
    gl_FragDepth=depth;
  }
`

export function focusRange(size: number, center: number) {
  const inFocus = Math.max(1.23, size * 0.465)
  return {
    start: center + inFocus,
    end: center + inFocus + Math.max(2.75, size * 1.18),
    amount: clamp((10 - size) / 3, 0, 1),
  }
}
export class Aperture {
  enabled = true
  private size = new T.Vector2()
  private pass?: Studio
  private idle = 0
  private skip() {
    // Keep the buffers for short zooms, then return them to the driver
    // once the player is back at strategic distance.
    if (this.pass && ++this.idle >= 72) {
      this.pass.dispose()
      this.pass = undefined
    }
    return false
  }
  draw(r: T.WebGLRenderer, scene: T.Scene, l: Lens, fx: T.Mesh, quality: number, following: boolean) {
    if (!this.enabled || !quality || (!l.gallery && !following) || l.third || l.size >= 10 || r.getRenderTarget())
      return this.skip()
    const { x: w, y: h } = r.getDrawingBufferSize(this.size)
    if (!w || !h || w * h > 4_300_000 || w > r.capabilities.maxTextureSize || h > r.capabilities.maxTextureSize)
      return this.skip()
    this.idle = 0
    this.pass ??= new Studio(fx, r.capabilities.maxSamples)
    this.pass.draw(r, scene, l, fx, w, h)
    return true
  }
}
class Studio {
  private original = new T.WebGLRenderTarget(1, 1, {
    samples: 4,
    colorSpace: T.SRGBColorSpace,
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
  })
  private blurred = new T.WebGLRenderTarget(1, 1, { depthBuffer: false, colorSpace: T.SRGBColorSpace })
  private lens = new T.Vector4()
  private radius = new T.Vector3()
  private haze = new T.Vector4()
  private half = new T.Scene()
  private output = new T.Scene()
  private effects: T.Mesh
  private geometry = new T.PlaneGeometry(2, 2)
  private shaders: T.ShaderMaterial[] = []
  dispose() {
    this.original.dispose()
    this.blurred.dispose()
    this.geometry.dispose()
    for (const shader of this.shaders) shader.dispose()
  }
  constructor(fx: T.Mesh, maxSamples: number) {
    this.original.samples = Math.min(maxSamples, 4)
    const uniforms = {
      tImage: { value: this.original.texture },
      tRange: { value: this.original.depthTexture },
      tSoft: { value: this.blurred.texture },
      lens: { value: this.lens },
      aperture: { value: this.radius },
      haze: { value: this.haze },
    }
    for (const [view, fragmentShader, composite] of [
      [this.half, soften, false],
      [this.output, finish, true],
    ] as const) {
      const quad = new T.Mesh(
        this.geometry,
        new T.ShaderMaterial({
          vertexShader,
          fragmentShader,
          uniforms,
          depthTest: composite,
          depthWrite: composite,
          depthFunc: T.AlwaysDepth,
          toneMapped: false,
        }),
      )
      this.shaders.push(quad.material)
      quad.frustumCulled = false
      view.add(quad)
    }
    // Same buffer, material and view. Only the final pass draws this batch.
    this.effects = new T.Mesh(fx.geometry, fx.material)
    this.effects.frustumCulled = false
    this.output.add(this.effects)
  }
  draw(r: T.WebGLRenderer, scene: T.Scene, l: Lens, fx: T.Mesh, w: number, h: number) {
    const cam = l.cam,
      d = focusRange(l.size, cam.position.distanceTo(l.target))
    this.lens.set(cam.near, cam.far, d.start, d.end)
    const strength = 0.008
    this.radius.set((strength * h) / w, strength, d.amount)
    this.original.setSize(w, h)
    this.blurred.setSize(Math.ceil(w / 2), Math.ceil(h / 2))
    const fog = scene.fog
    if (fog instanceof T.FogExp2) this.haze.set(fog.color.r, fog.color.g, fog.color.b, fog.density)
    else this.haze.setScalar(0)
    this.output.fog = fog
    this.effects.visible = fx.visible
    const wasVisible = fx.visible,
      reset = r.info.autoReset
    try {
      fx.visible = false
      r.setRenderTarget(this.original)
      r.render(scene, cam)
      // Include both post-process passes in a frame's profiler counters.
      r.info.autoReset = false
      r.setRenderTarget(this.blurred)
      r.render(this.half, cam)
      r.setRenderTarget(null)
      r.render(this.output, cam)
    } finally {
      r.setRenderTarget(null)
      fx.visible = wasVisible
      r.info.autoReset = reset
    }
  }
}
