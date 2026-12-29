// V3 性能优化版后期：保持 ACES 逐材质直出观感，支持三级画质自适应、懒标记泛光层、8 采样轻量化横向光条、登车牌跳过冗余泛光
import * as THREE from 'three';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

export const BLOOM_LAYER = 1;
const MAX_FLASH = 4;

export class DreamPost {
  constructor(renderer, scene, camera, isMobile = false) {
    this.r = renderer; this.scene = scene; this.camera = camera; this.isMobile = isMobile;
    this.enabled = true;
    this.skipBloom = false;
    this.qualityTier = isMobile ? 1 : 2; // 2=高画质, 1=流畅平衡, 0=极速保帧
    this.roots = [];
    this.flashes = [];
    this.w = 1; this.h = 1;
    this.cssW = 1; this.cssH = 1; this.curDpr = 1;
    this.baseTex = null;
    this.bloomRT = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: true });
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.55, 0.38, 0.55);
    this.bloom.threshold = 0.55;
    this.bloom.highPassUniforms.smoothWidth.value = 0.35;
    const hp = this.bloom.materialHighPassFilter;
    hp.fragmentShader = hp.fragmentShader.replace(
      'vec4 texel = texture2D( tDiffuse, vUv );',
      'vec4 texel = texture2D( tDiffuse, vUv ); texel.rgb = texel.rgb / (1.0 + max(max(texel.r, texel.g), texel.b) * 0.55);'
    );
    hp.needsUpdate = true;

    const fl = [];
    for (let i = 0; i < MAX_FLASH; i++) fl.push(new THREE.Vector4(0, 0, 0, 0));
    const fc = [];
    for (let i = 0; i < MAX_FLASH; i++) fc.push(new THREE.Vector3(0, 0, 0));
    this.uniforms = {
      tBase: { value: null },
      tBloom: { value: null },
      uRes: { value: new THREE.Vector2(1, 1) },
      uTime: { value: 0 },
      uBloom: { value: 0.6 },
      uStreak: { value: isMobile ? 0.0 : 0.34 },
      uGrade: { value: 1.0 },
      uVignette: { value: 0.42 },
      uGrain: { value: isMobile ? 0.0 : 0.014 },
      uCA: { value: isMobile ? 0.0 : 1.0 },
      uDim: { value: 1.0 },
      uMidFlash: { value: 0.0 },
      uFlashP: { value: fl },
      uFlashC: { value: fc }
    };
    this.mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      depthTest: false, depthWrite: false,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: `precision highp float;
        uniform sampler2D tBase, tBloom;
        uniform vec2 uRes;
        uniform float uTime, uBloom, uStreak, uGrade, uVignette, uGrain, uCA, uDim, uMidFlash;
        uniform vec4 uFlashP[${MAX_FLASH}];
        uniform vec3 uFlashC[${MAX_FLASH}];
        varying vec2 vUv;

        float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
        vec3 rgb2hsv(vec3 c){
          vec4 K = vec4(0.0, -1.0/3.0, 2.0/3.0, -1.0);
          vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
          vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
          float d = q.x - min(q.w, q.y);
          return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + 1e-10)), d / (q.x + 1e-10), q.x);
        }
        vec3 hsv2rgb(vec3 c){
          vec3 p = abs(fract(c.xxx + vec3(1.0, 2.0/3.0, 1.0/3.0)) * 6.0 - 3.0);
          return c.z * mix(vec3(1.0), clamp(p - 1.0, 0.0, 1.0), c.y);
        }
        vec3 bloomDisp(vec3 b){ b = max(b, vec3(0.0)); return pow(b / (1.0 + b), vec3(0.62)) * 0.85; }

        void main(){
          vec2 d = vUv - 0.5;
          float r2 = dot(d * vec2(uRes.x / uRes.y, 1.0), d * vec2(uRes.x / uRes.y, 1.0));

          // 1. 边缘极轻色散（低档关闭省去 2 次全屏纹理采样）
          vec3 col;
          if (uCA > 0.01) {
            vec2 caOff = d * r2 * 0.0065 * uCA;
            col.r = texture2D(tBase, vUv - caOff).r;
            col.g = texture2D(tBase, vUv).g;
            col.b = texture2D(tBase, vUv + caOff).b;
          } else {
            col = texture2D(tBase, vUv).rgb;
          }
          vec3 src = col;

          // 2. 克制色板：墨蓝黑底 + 香槟金唯一暖主光
          vec3 hsv = rgb2hsv(col);
          float violet = smoothstep(0.66, 0.74, hsv.x) * (1.0 - smoothstep(0.90, 0.97, hsv.x));
          hsv.x = mix(hsv.x, mix(hsv.x, 0.62, 0.6), violet);
          hsv.y *= 1.0 - violet * 0.30;
          float warm = smoothstep(0.03, 0.08, hsv.x) * (1.0 - smoothstep(0.13, 0.18, hsv.x)) * smoothstep(0.35, 0.8, hsv.z);
          hsv.y = min(1.0, hsv.y * (1.0 + warm * 0.18));
          col = hsv2rgb(hsv);

          float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
          col = max(col - 0.024, 0.0) / 0.976;
          vec3 shadowTint = vec3(0.88, 0.96, 1.10);
          vec3 highTint = vec3(1.07, 1.01, 0.90);
          col *= mix(shadowTint, highTint, smoothstep(0.10, 0.72, lum));
          vec3 sc = clamp(col, 0.0, 1.0);
          col = mix(col, sc * sc * (3.0 - 2.0 * sc), 0.22);
          col = mix(src, col, uGrade);

          // 3. 零点屏息压暗 + 零点白金提亮
          float centerFocus = exp(-r2 * 2.2);
          col *= mix(uDim, mix(uDim, 1.0, 0.52), centerFocus);
          if (uMidFlash > 0.001){
            float mf = exp(-r2 * 1.45) * uMidFlash;
            col += vec3(1.00, 0.93, 0.78) * mf * 0.42;
          }

          // 4. 焰火照亮世界
          vec3 flashAdd = vec3(0.0), flashMul = vec3(0.0);
          for (int i = 0; i < ${MAX_FLASH}; i++){
            vec4 f = uFlashP[i];
            if (f.w <= 0.0001) continue;
            vec2 fd = (vUv - f.xy) * vec2(uRes.x / uRes.y, 1.0);
            float fr = exp(-dot(fd, fd) / max(1e-4, f.z * f.z));
            flashMul += uFlashC[i] * f.w * (0.05 + 0.38 * fr);
            flashAdd += uFlashC[i] * f.w * (0.005 + 0.035 * fr);
          }
          col += col * flashMul * (1.0 - clamp(col, 0.0, 1.0) * 0.7) + flashAdd;

          // 5. 选择性泛光 + 轻量化 8 采样横向变形光条（省去 43% 纹理采样，视觉观感一致）
          if (uBloom > 0.001) {
            vec3 b = texture2D(tBloom, vUv).rgb;
            vec3 bloom = bloomDisp(b) * uBloom;
            if (uStreak > 0.0){
              vec3 st = vec3(0.0);
              float px = 1.0 / uRes.x;
              for (int k = 1; k <= 4; k++){
                float o = float(k * k) * 7.5 * px;
                float wgt = exp(-float(k) * 0.55) * 1.35;
                st += (texture2D(tBloom, vUv + vec2(o, 0.0)).rgb + texture2D(tBloom, vUv - vec2(o, 0.0)).rgb) * wgt;
              }
              st = max(st - 0.52, 0.0);
              bloom += bloomDisp(st) * vec3(0.78, 0.86, 1.0) * uStreak;
            }
            col = 1.0 - (1.0 - clamp(col, 0.0, 1.0)) * (1.0 - clamp(bloom, 0.0, 1.0));
          }

          // 6. 柔和暗角 + 可选细微颗粒
          float vig = 1.0 - smoothstep(0.30, 1.05, sqrt(r2) * 1.15) * uVignette;
          col *= vig;
          if (uGrain > 0.0001){
            float g = (hash12(vUv * uRes + fract(uTime * 1.73) * 97.0) - 0.5) * uGrain;
            col += g * (0.5 + 0.5 * (1.0 - lum));
          }
          gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
        }`
    });
    this.quadScene = new THREE.Scene();
    this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    q.frustumCulled = false;
    this.quadScene.add(q);
    this._v = new THREE.Vector3();
  }

  addRoot(obj, deep = true, filter = null) {
    if (!obj) return;
    const entry = { obj, deep, filter, lastCount: -1 };
    this.roots.push(entry);
    this._markOne(entry);
  }

  _markOne(entry) {
    const { obj, deep, filter } = entry;
    if (deep) {
      obj.traverse((o) => { if (!filter || filter(o)) o.layers.enable(BLOOM_LAYER); });
      entry.lastCount = obj.children ? obj.children.length : 0;
    } else {
      obj.layers.enable(BLOOM_LAYER);
      entry.lastCount = 0;
    }
  }

  _markLayersLazy() {
    for (let i = 0; i < this.roots.length; i++) {
      const entry = this.roots[i];
      if (!entry.deep) continue;
      const len = entry.obj.children ? entry.obj.children.length : 0;
      if (len !== entry.lastCount) this._markOne(entry);
    }
  }

  setQuality(tier) {
    const t = Math.max(0, Math.min(2, tier | 0));
    if (t === this.qualityTier) return;
    this.qualityTier = t;
    this.uniforms.uStreak.value = this.isMobile ? 0.0 : (t >= 2 ? 0.34 : (t === 1 ? 0.22 : 0.0));
    this.uniforms.uCA.value = this.isMobile ? 0.0 : (t >= 1 ? 1.0 : 0.0);
    this.uniforms.uGrain.value = this.isMobile ? 0.0 : (t >= 2 ? 0.014 : 0.0);
    this._resizeBloomRT();
  }

  _resizeBloomRT() {
    const k = this.isMobile
      ? (this.qualityTier >= 1 ? 0.30 : 0.22)
      : (this.qualityTier >= 2 ? 0.38 : (this.qualityTier === 1 ? 0.28 : 0.20));
    const bw = Math.max(1, Math.floor(this.w * k));
    const bh = Math.max(1, Math.floor(this.h * k));
    this.bloomRT.setSize(bw, bh);
    this.bloom.setSize(bw * 2, bh * 2);
  }

  setSize(w, h, dpr) {
    this.cssW = w; this.cssH = h; this.curDpr = dpr;
    const W = Math.max(1, Math.floor(w * dpr)), H = Math.max(1, Math.floor(h * dpr));
    if (this.baseTex && this.w === W && this.h === H) return;
    this.w = W; this.h = H;
    if (this.baseTex) this.baseTex.dispose();
    this.baseTex = new THREE.FramebufferTexture(W, H);
    this.baseTex.minFilter = THREE.LinearFilter; this.baseTex.magFilter = THREE.LinearFilter;
    this._resizeBloomRT();
    this.uniforms.uRes.value.set(W, H);
  }

  flash(pos, color, strength = 1) {
    if (this.flashes.length >= MAX_FLASH) this.flashes.shift();
    this.flashes.push({ pos: pos.clone(), c: new THREE.Color(color[0], color[1], color[2]), s: strength, age: 0 });
  }

  update(dt, t) {
    this.uniforms.uTime.value = t;
    const P = this.uniforms.uFlashP.value, C = this.uniforms.uFlashC.value;
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i];
      f.age += dt;
      if (f.age > 2.6) this.flashes.splice(i, 1);
    }
    for (let i = 0; i < MAX_FLASH; i++) {
      const f = this.flashes[i];
      if (!f) { P[i].set(0, 0, 0, 0); continue; }
      const v = this._v.copy(f.pos).project(this.camera);
      const onScreen = v.z < 1 ? 1 : 0;
      const a = Math.min(1, f.age / 0.06) * Math.exp(-Math.max(0, f.age - 0.06) * 2.3);
      P[i].set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5, 0.26, a * f.s * (onScreen ? 1 : 0.45));
      C[i].set(f.c.r, f.c.g, f.c.b);
    }
  }

  render() {
    const r = this.r, scene = this.scene, camera = this.camera;
    if (!this.enabled || !this.baseTex) { r.render(scene, camera); return; }

    // A. 底图直出
    r.setRenderTarget(null);
    r.render(scene, camera);
    r.copyFramebufferToTexture(this.baseTex);

    // B. 选择性泛光（登车牌或 uBloom=0 时跳过全部 15 个模糊 pass）
    const doBloom = !this.skipBloom && this.uniforms.uBloom.value > 0.001;
    if (doBloom) {
      this._markLayersLazy();
      const mask = camera.layers.mask, bg = scene.background;
      const oldClear = r.getClearAlpha(); const cc = r.getClearColor(new THREE.Color());
      camera.layers.set(BLOOM_LAYER);
      scene.background = null;
      r.setRenderTarget(this.bloomRT);
      r.setClearColor(0x000000, 1);
      r.clear(true, true, false);
      r.render(scene, camera);
      camera.layers.mask = mask;
      scene.background = bg;
      this.bloom.render(r, null, this.bloomRT, 0, false);
      r.setClearColor(cc, oldClear);
      this.uniforms.tBloom.value = this.bloom.renderTargetsHorizontal[0].texture;
    }

    // C. 合成
    this.uniforms.tBase.value = this.baseTex;
    r.setRenderTarget(null);
    const ac = r.autoClear; r.autoClear = false;
    r.render(this.quadScene, this.quadCam);
    r.autoClear = ac;
  }
}
