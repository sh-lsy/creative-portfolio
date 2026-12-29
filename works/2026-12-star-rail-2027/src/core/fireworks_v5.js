// V5 · 零点高定焰火系统 —— 1.85× 尺度、三层纵深、六大高定品类 + 闪尾 Strobe + 残烟受光 + 星环同倾角光环
// 色彩克制：85%+ 香槟金 / 暖金 / 乳白 / 冰白，≤8% 极淡霜玫点缀，彻底去除廉价粉色蒲公英团。
import * as THREE from 'three';
import { rand, clamp } from './util.js';
import { buildGlowTexture } from './paint.js';

const TAU = Math.PI * 2;
const COL = {
  ivory:     [1.00, 0.96, 0.86],
  champagne: [1.00, 0.84, 0.56],
  gold:      [1.00, 0.68, 0.30],
  amber:     [0.98, 0.58, 0.24],
  iceWhite:  [0.88, 0.95, 1.00],
  frostBlue: [0.64, 0.86, 1.00],
  roseHint:  [1.00, 0.72, 0.70] // 克制霜玫金，仅 ≤8% 点缀
};
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

function unitVector() {
  const u = rand(-1, 1), a = rand(TAU), r = Math.sqrt(Math.max(0, 1 - u * u));
  return [Math.cos(a) * r, u, Math.sin(a) * r];
}

const _p = new THREE.Vector3();
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3();

export class CoutureFireworks {
  constructor(scene, ringQuat, isMobile = false) {
    this.isMobile = isMobile;
    this.ringQuat = ringQuat ? ringQuat.clone() : new THREE.Quaternion();
    this.ringU = new THREE.Vector3(1, 0, 0).applyQuaternion(this.ringQuat).normalize();
    this.ringV = new THREE.Vector3(0, 0, 1).applyQuaternion(this.ringQuat).normalize();
    this.ringN = new THREE.Vector3(0, 1, 0).applyQuaternion(this.ringQuat).normalize();

    this.quality = isMobile ? 0.52 : 1.0;
    this.max = isMobile ? 2600 : 4600;
    this.cursor = 0;
    this.time = 0;
    this.kindIdx = 0;
    this.kinds = ['kamuro', 'peony', 'crossette', 'strobe', 'ring', 'senrin'];
    this.queue = [];
    this.rockets = [];
    this.flashes = [];
    this.smokes = [];
    this.subBursts = [];
    this.onBurst = null;
    this.group = new THREE.Group();
    this.group.name = 'V5_CoutureFireworks';
    scene.add(this.group);

    const n = this.max;
    this.x = new Float32Array(n); this.y = new Float32Array(n); this.z = new Float32Array(n);
    this.vx = new Float32Array(n); this.vy = new Float32Array(n); this.vz = new Float32Array(n);
    this.cr = new Float32Array(n); this.cg = new Float32Array(n); this.cb = new Float32Array(n);
    this.age = new Float32Array(n); this.life = new Float32Array(n);
    this.drag = new Float32Array(n); this.grav = new Float32Array(n); this.turb = new Float32Array(n);
    this.width = new Float32Array(n); this.alpha = new Float32Array(n); this.tail = new Float32Array(n);
    this.strobe = new Float32Array(n); this.phase = new Float32Array(n);
    this.splitAt = new Float32Array(n); this.splitDone = new Uint8Array(n); this.splitScale = new Float32Array(n);

    this.gPos = new Float32Array(n * 3);
    this.gSize = new Float32Array(n);
    this.gAlpha = new Float32Array(n);
    this.gCol = new Float32Array(n * 3);

    this.head = new Float32Array(n * 4 * 3);
    this.tward = new Float32Array(n * 4 * 3);
    this.col = new Float32Array(n * 4 * 3);
    this.data = new Float32Array(n * 4 * 4);
    const corners = new Float32Array(n * 4 * 2);
    const idx = new Uint32Array(n * 6);
    for (let i = 0; i < n; i++) {
      const c8 = i * 8;
      corners[c8] = 0; corners[c8 + 1] = -1;
      corners[c8 + 2] = 0; corners[c8 + 3] = 1;
      corners[c8 + 4] = 1; corners[c8 + 5] = 1;
      corners[c8 + 6] = 1; corners[c8 + 7] = -1;
      const b = i * 4, o = i * 6;
      idx[o] = b; idx[o + 1] = b + 1; idx[o + 2] = b + 2;
      idx[o + 3] = b; idx[o + 4] = b + 2; idx[o + 5] = b + 3;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.head, 3));
    geo.setAttribute('aTail', new THREE.BufferAttribute(this.tward, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(this.col, 3));
    geo.setAttribute('aData', new THREE.BufferAttribute(this.data, 4));
    geo.setAttribute('aCorner', new THREE.BufferAttribute(corners, 2));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    this.geo = geo;

    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, fog: false, toneMapped: false,
      uniforms: { uTime: { value: 0 }, uScale: { value: 800 } },
      vertexShader: `
        attribute vec3 aTail, aColor;
        attribute vec4 aData; // width, alpha, phase, tailLen
        attribute vec2 aCorner; // x: 0=head 1=tail, y: -1/1 side
        uniform float uScale;
        varying vec3 vC;
        varying vec2 vUv;
        varying float vAlpha;
        void main(){
          float alpha = aData.y;
          if (alpha <= 0.002) {
            gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
            vC = vec3(0.0); vUv = vec2(0.0); vAlpha = 0.0;
            return;
          }
          vec4 mvH = modelViewMatrix * vec4(position, 1.0);
          vec4 mvT = modelViewMatrix * vec4(aTail, 1.0);
          vec4 cH = projectionMatrix * mvH;
          vec4 cT = projectionMatrix * mvT;
          vec2 sH = cH.xy / max(0.001, cH.w);
          vec2 sT = cT.xy / max(0.001, cT.w);
          vec2 dir = sT - sH;
          float sl = length(dir);
          vec2 dn = sl > 1e-4 ? dir / sl : vec2(0.0, -1.0);
          vec2 perp = vec2(-dn.y, dn.x);

          float dist = max(6.0, -mix(mvH.z, mvT.z, aCorner.x));
          // 前景虚焦放大略宽、远景更锐细
          float depthK = smoothstep(55.0, 220.0, dist);
          float pxW = clamp(aData.x * uScale / dist, 1.0, mix(10.5, 4.5, depthK));
          float taper = mix(1.0, 0.06, aCorner.x);
          vec4 clip = mix(cH, cT, aCorner.x);
          // 屏幕宽度换算 NDC
          vec2 ndcOff = perp * aCorner.y * (pxW * taper / max(320.0, uScale)) * clip.w;
          clip.xy += ndcOff;
          gl_Position = clip;
          vC = aColor;
          vUv = vec2(aCorner.x, aCorner.y * 0.5 + 0.5);
          vAlpha = alpha;
        }`,
      fragmentShader: `
        precision highp float;
        varying vec3 vC;
        varying vec2 vUv;
        varying float vAlpha;
        void main(){
          if (vAlpha <= 0.002) discard;
          float across = abs(vUv.y - 0.5) * 2.0;
          float along = vUv.x;
          float core = exp(-across * across * 9.5);
          float silk = pow(max(0.0, 1.0 - across), 1.85);
          float fade = pow(max(0.0, 1.0 - along), 1.55) * (0.28 + 0.72 * exp(-along * 2.6));
          float headHot = exp(-along * along * 28.0) * exp(-across * across * 4.5);
          vec3 col = mix(vC, vec3(1.0, 0.97, 0.90), clamp(core * 0.52 + headHot * 0.68, 0.0, 0.88));
          float a = (silk * 0.58 + core * 0.62 + headHot * 0.55) * fade * vAlpha;
          gl_FragColor = vec4(col, clamp(a, 0.0, 1.0));
        }`
    });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 8;
    this.mesh.visible = false;
    this.group.add(this.mesh);
    this.live = 0;
    this.idleClean = true;

    // 头部炽亮点精灵（带前景柔焦散景感）
    const gGeo = new THREE.BufferGeometry();
    gGeo.setAttribute('position', new THREE.BufferAttribute(this.gPos, 3));
    gGeo.setAttribute('aSize', new THREE.BufferAttribute(this.gSize, 1));
    gGeo.setAttribute('aAlpha', new THREE.BufferAttribute(this.gAlpha, 1));
    gGeo.setAttribute('aColor', new THREE.BufferAttribute(this.gCol, 3));
    this.gGeo = gGeo;
    this.gMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: true,
      blending: THREE.AdditiveBlending, fog: false, toneMapped: false,
      uniforms: { uScale: { value: 800 } },
      vertexShader: `
        attribute float aSize, aAlpha; attribute vec3 aColor;
        uniform float uScale;
        varying vec3 vC; varying float vA, vBokeh;
        void main(){
          if (aAlpha <= 0.002) { gl_Position = vec4(0.0,0.0,2.0,1.0); gl_PointSize = 0.0; vA = 0.0; vC = vec3(0.0); vBokeh = 0.0; return; }
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          float d = max(8.0, -mv.z);
          float fg = smoothstep(95.0, 42.0, d);
          gl_PointSize = clamp(aSize * (1.0 + fg * 0.7) * uScale / d, 0.0, mix(24.0, 38.0, fg));
          vC = aColor; vA = aAlpha; vBokeh = fg;
        }`,
      fragmentShader: `
        precision highp float;
        varying vec3 vC; varying float vA, vBokeh;
        void main(){
          if (vA <= 0.002) discard;
          vec2 q = gl_PointCoord * 2.0 - 1.0;
          float r2 = dot(q, q);
          if (r2 >= 1.0) discard;
          float r = sqrt(r2);
          float sharp = exp(-r2 * 10.0) * 0.85 + exp(-r2 * 2.6) * 0.35;
          float soft = (1.0 - smoothstep(0.52, 1.0, r)) * 0.42 + exp(-r2 * 4.5) * 0.48;
          float sh = mix(sharp, soft, vBokeh * 0.72);
          vec3 col = mix(vC, vec3(1.0, 0.98, 0.92), exp(-r2 * 16.0) * 0.65);
          gl_FragColor = vec4(col, clamp(sh * vA, 0.0, 1.0));
        }`
    });
    this.glowPoints = new THREE.Points(gGeo, this.gMat);
    this.glowPoints.frustumCulled = false;
    this.glowPoints.renderOrder = 9;
    this.glowPoints.visible = false;
    this.group.add(this.glowPoints);

    this.tex = new THREE.CanvasTexture(buildGlowTexture(128, 'rgba(255,244,220,0.95)', 'rgba(246,204,132,0.18)'));
    this.smokeTex = new THREE.CanvasTexture(buildGlowTexture(128, 'rgba(218,224,240,0.22)', 'rgba(148,162,196,0.04)'));
  }

  setScale(v) {
    this.mat.uniforms.uScale.value = v;
    this.gMat.uniforms.uScale.value = v;
  }

  _add(o) {
    this.idleClean = false;
    this.mesh.visible = true;
    this.glowPoints.visible = true;
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.max;
    this.x[i] = o.x; this.y[i] = o.y; this.z[i] = o.z;
    this.vx[i] = o.vx; this.vy[i] = o.vy; this.vz[i] = o.vz;
    this.cr[i] = o.c[0]; this.cg[i] = o.c[1]; this.cb[i] = o.c[2];
    this.age[i] = 0; this.life[i] = o.life;
    this.drag[i] = o.drag; this.grav[i] = o.grav; this.turb[i] = o.turb || 0.35;
    this.width[i] = o.width; this.alpha[i] = o.alpha; this.tail[i] = o.tail;
    this.strobe[i] = o.strobe || 0;
    this.phase[i] = rand(TAU);
    this.splitAt[i] = o.splitAt || 0;
    this.splitDone[i] = 0;
    this.splitScale[i] = o.splitScale || 1;
  }

  launch(target, scale = 1, opts = {}) {
    const kind = opts.kind || this.kinds[this.kindIdx++ % this.kinds.length];
    const start = target.clone();
    start.y -= rand(24, 38) * Math.min(1.2, scale * 0.72);
    start.x += rand(-7, 7); start.z += rand(-5, 5);
    const dur = opts.instant ? 0.01 : clamp(0.42 + scale * 0.14, 0.44, 0.78);
    const hm = new THREE.SpriteMaterial({
      map: this.tex, blending: THREE.AdditiveBlending, depthWrite: false,
      transparent: true, opacity: opts.instant ? 0 : 0.92, fog: false, toneMapped: false,
      color: 0xffe8bc
    });
    const head = new THREE.Sprite(hm);
    head.position.copy(start);
    head.scale.setScalar(2.6 * Math.min(1.3, scale));
    head.renderOrder = 9;
    this.group.add(head);
    this.rockets.push({
      start, target: target.clone(), scale, kind, theme: opts.theme || null,
      age: 0, dur, bend: rand(-3.5, 3.5), bend2: rand(-2.5, 2.5),
      head, trailAcc: 0
    });
  }

  spawn(pos, scale = 1, opts = {}) {
    // 单击夜空：默认放大至 1.55×，更具纪念感
    this.launch(pos, scale * 1.42, opts);
  }

  // V4 兼容入口（重播 / 调试）
  celebrate(center, isMobile = this.isMobile) {
    this.celebrateMidnight(center, isMobile);
  }

  // V5 零点 12 发环形齐射：沿星环倾角三层纵深编排（前景虚焦 / 中景主秀 / 远景锐丝）
  celebrateMidnight(center, isMobile = this.isMobile) {
    const base = this.time;
    const xk = isMobile ? 0.50 : 1.0;
    const sk = isMobile ? 0.88 : 1.0;

    // 12 发分两波高潮：第 1 波 6 发零点瞬间环绕星环齐发；第 2 波 6 发锦冠金柳 / 交叉 / 千轮 / 闪尾接力收官
    const specs = [
      // Wave 1 (0.00–1.05s): 环绕星环的 6 发迎新齐射
      { dt: 0.00, ang: 0.35,  r: 72, zOff: -16, yOff: 12, s: 1.75, kind: 'ring',      instant: true },
      { dt: 0.08, ang: 2.75,  r: 74, zOff: -12, yOff: 14, s: 1.72, kind: 'kamuro',    instant: true },
      { dt: 0.24, ang: 1.25,  r: 68, zOff:  14, yOff: 22, s: 1.65, kind: 'peony',     instant: true },
      { dt: 0.36, ang: 2.05,  r: 70, zOff:  18, yOff: 20, s: 1.60, kind: 'strobe',    instant: true },
      { dt: 0.65, ang: -0.25, r: 80, zOff: -28, yOff:  4, s: 1.55, kind: 'crossette', instant: false },
      { dt: 0.82, ang: 3.38,  r: 80, zOff: -26, yOff:  6, s: 1.55, kind: 'senrin',    instant: false },

      // Wave 2 (1.85–4.10s): 纵深交错 + 终幕双金柳瀑布
      { dt: 1.85, ang: 0.85,  r: 64, zOff:  28, yOff: 16, s: 1.50, kind: 'crossette', instant: false }, // 前景层
      { dt: 2.25, ang: 2.35,  r: 66, zOff:  26, yOff: 18, s: 1.52, kind: 'senrin',    instant: false }, // 前景层
      { dt: 2.70, ang: 1.60,  r: 78, zOff: -34, yOff: 28, s: 1.70, kind: 'ring',      instant: false }, // 远景顶冠
      { dt: 3.10, ang: 0.10,  r: 76, zOff:  -8, yOff: 14, s: 1.78, kind: 'strobe',    instant: false },
      { dt: 3.55, ang: 2.95,  r: 78, zOff:  -6, yOff: 16, s: 1.85, kind: 'kamuro',    instant: false }, // 左侧终幕锦冠金柳
      { dt: 3.85, ang: 0.55,  r: 76, zOff:  -4, yOff: 20, s: 1.90, kind: 'kamuro',    instant: false }  // 右侧终幕锦冠金柳
    ];

    for (const e of specs) {
      // 沿星环倾斜基底展开，再微调屏宽缩放，确保绝不遮挡中心 2027
      const pos = new THREE.Vector3().copy(center)
        .addScaledVector(this.ringU, Math.cos(e.ang) * e.r * xk)
        .addScaledVector(this.ringV, Math.sin(e.ang) * e.r * 0.42)
        .addScaledVector(this.ringN, e.yOff);
      pos.z += e.zOff;
      this.queue.push({
        at: base + e.dt,
        pos,
        scale: e.s * sk,
        opts: { kind: e.kind, instant: e.instant, show: true }
      });
    }
    this.queue.sort((a, b) => a.at - b.at);
  }

  _runQueue() {
    while (this.queue.length && this.queue[0].at <= this.time + 1e-4) {
      const e = this.queue.shift();
      this.launch(e.pos, e.scale, e.opts);
    }
  }

  _flash(pos, scale, c) {
    const mk = (order) => {
      const m = new THREE.SpriteMaterial({
        map: this.tex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
        opacity: 0, fog: false, toneMapped: false
      });
      const sp = new THREE.Sprite(m);
      sp.position.copy(pos);
      sp.renderOrder = order;
      this.group.add(sp);
      return sp;
    };
    const aura = mk(7), core = mk(8);
    aura.material.color.setRGB(c[0] * 0.8 + 0.14, c[1] * 0.8 + 0.14, c[2] * 0.8 + 0.14);
    core.material.color.setRGB(1.0, 0.96, 0.88);
    this.flashes.push({ aura, core, age: 0, life: 0.48, scale });

    // 被爆点照亮的淡残烟（2 团柔和烟纱，缓慢升腾消散）
    for (let k = 0; k < 2; k++) {
      const sm = new THREE.SpriteMaterial({
        map: this.smokeTex, blending: THREE.NormalBlending, depthWrite: false, transparent: true,
        opacity: 0, fog: false, toneMapped: false,
        color: new THREE.Color(c[0] * 0.65 + 0.25, c[1] * 0.65 + 0.24, c[2] * 0.65 + 0.28)
      });
      const sp = new THREE.Sprite(sm);
      sp.position.copy(pos).add(new THREE.Vector3(rand(-4, 4), rand(-2, 3), rand(-3, 3)));
      sp.renderOrder = 6;
      this.group.add(sp);
      this.smokes.push({ sp, age: 0, life: rand(2.6, 3.8), scale: scale * rand(18, 28), vy: rand(0.9, 1.8) });
    }
  }

  _goldDust(pos, scale, count) {
    const q = Math.max(10, Math.round(count * this.quality));
    const palette = [COL.gold, COL.champagne, COL.ivory, COL.iceWhite];
    for (let i = 0; i < q; i++) {
      const d = unitVector();
      const sp = rand(3.0, 10.5) * scale;
      this._add({
        x: pos.x, y: pos.y, z: pos.z, vx: d[0] * sp, vy: d[1] * sp, vz: d[2] * sp,
        c: palette[i % palette.length], width: rand(0.14, 0.28) * scale, alpha: rand(0.48, 0.78),
        life: rand(3.2, 5.0), drag: 1.08, grav: 0.7, turb: 0.65,
        tail: rand(0.14, 0.26), strobe: 0.85
      });
    }
  }

  burst(pos, scale = 1, opts = {}) {
    const q = this.quality;
    const kind = opts.kind || 'kamuro';
    let auraC = COL.champagne;

    if (kind === 'kamuro') {
      // 1. 锦冠金柳：超长下垂香槟金瀑布 + 尾段密集星闪
      auraC = COL.champagne;
      this._goldDust(pos, scale, 64);
      const n = Math.round(230 * q);
      for (let i = 0; i < n; i++) {
        const d = unitVector();
        const sp = rand(14.0, 24.5) * scale;
        const k = i % 16;
        const c = k === 0 ? COL.roseHint : k < 6 ? COL.champagne : k < 12 ? COL.gold : COL.ivory;
        this._add({
          x: pos.x, y: pos.y, z: pos.z,
          vx: d[0] * sp, vy: d[1] * sp * 0.88 + 2.8 * scale, vz: d[2] * sp,
          c, width: rand(0.22, 0.42) * scale, alpha: rand(0.72, 0.98),
          life: rand(4.2, 6.0), drag: 1.05, grav: 4.3, turb: 0.52,
          tail: rand(0.32, 0.54), strobe: 0.72
        });
      }
      // 暖白花芯
      const m = Math.round(56 * q);
      for (let i = 0; i < m; i++) {
        const d = unitVector(), sp = rand(4.5, 9.8) * scale;
        this._add({
          x: pos.x, y: pos.y, z: pos.z, vx: d[0] * sp, vy: d[1] * sp, vz: d[2] * sp,
          c: i % 2 ? COL.ivory : COL.champagne, width: rand(0.28, 0.46) * scale, alpha: rand(0.76, 0.98),
          life: rand(1.9, 2.9), drag: 1.55, grav: 1.2, turb: 0.25, tail: rand(0.14, 0.24), strobe: 0.3
        });
      }
    } else if (kind === 'peony') {
      // 2. 鎏金牡丹：饱满球冠 + 双层异速花心
      auraC = mix(COL.champagne, COL.ivory, 0.35);
      this._goldDust(pos, scale, 48);
      const n = Math.round(210 * q);
      for (let i = 0; i < n; i++) {
        const d = unitVector();
        const sp = rand(21.5, 25.5) * scale;
        const k = i % 15;
        const c = k === 0 ? COL.roseHint : k < 4 ? COL.iceWhite : k < 10 ? COL.champagne : COL.ivory;
        this._add({
          x: pos.x, y: pos.y, z: pos.z, vx: d[0] * sp, vy: d[1] * sp, vz: d[2] * sp,
          c, width: rand(0.24, 0.40) * scale, alpha: rand(0.76, 0.98),
          life: rand(2.5, 3.6), drag: 1.32, grav: 1.65, turb: 0.30,
          tail: rand(0.18, 0.30), strobe: 0.35
        });
      }
      const m = Math.round(84 * q);
      for (let i = 0; i < m; i++) {
        const d = unitVector(), sp = rand(10.0, 13.5) * scale;
        const c = i % 4 === 0 ? COL.frostBlue : (i % 2 ? COL.gold : COL.ivory);
        this._add({
          x: pos.x, y: pos.y, z: pos.z, vx: d[0] * sp, vy: d[1] * sp, vz: d[2] * sp,
          c, width: rand(0.26, 0.44) * scale, alpha: rand(0.80, 0.98),
          life: rand(2.0, 2.9), drag: 1.55, grav: 1.3, turb: 0.24, tail: rand(0.14, 0.22), strobe: 0.25
        });
      }
    } else if (kind === 'crossette') {
      // 3. 交叉分裂：先射出 36–52 颗粗亮金星，0.52s 后每颗分裂成十字四射火花
      auraC = COL.gold;
      const n = Math.round(48 * q);
      for (let i = 0; i < n; i++) {
        const d = unitVector();
        const sp = rand(17.5, 24.0) * scale;
        const c = i % 12 === 0 ? COL.iceWhite : (i % 2 ? COL.champagne : COL.gold);
        this._add({
          x: pos.x, y: pos.y, z: pos.z, vx: d[0] * sp, vy: d[1] * sp, vz: d[2] * sp,
          c, width: rand(0.42, 0.60) * scale, alpha: 0.98,
          life: rand(0.62, 0.85), drag: 0.88, grav: 1.8, turb: 0.15,
          tail: rand(0.24, 0.34), strobe: 0.1, splitAt: rand(0.46, 0.60), splitScale: scale
        });
      }
      this._goldDust(pos, scale, 36);
    } else if (kind === 'strobe') {
      // 4. 星闪尾花 (Strobe Chrysanthemum)：冰白 + 香槟金长丝，尾段高频明灭闪钻
      auraC = mix(COL.iceWhite, COL.champagne, 0.45);
      const n = Math.round(210 * q);
      for (let i = 0; i < n; i++) {
        const d = unitVector();
        const sp = rand(19.0, 27.5) * scale;
        const k = i % 14;
        const c = k === 0 ? COL.roseHint : k < 6 ? COL.iceWhite : k < 11 ? COL.champagne : COL.frostBlue;
        this._add({
          x: pos.x, y: pos.y, z: pos.z, vx: d[0] * sp, vy: d[1] * sp, vz: d[2] * sp,
          c, width: rand(0.18, 0.34) * scale, alpha: rand(0.70, 0.96),
          life: rand(3.1, 4.5), drag: 1.12, grav: 1.85, turb: 0.38,
          tail: rand(0.24, 0.40), strobe: 1.0
        });
      }
    } else if (kind === 'ring') {
      // 5. 与星环同倾角的光环焰火：沿 ringU / ringV 平面精准舒展双圈香槟金 + 冰白光冠
      auraC = COL.champagne;
      const n = Math.round(160 * q);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + rand(-0.03, 0.03);
        const ca = Math.cos(a), sa = Math.sin(a);
        const sp = rand(22.0, 25.5) * scale;
        const vx = (this.ringU.x * ca + this.ringV.x * sa) * sp + this.ringN.x * rand(-1.8, 1.8) * scale;
        const vy = (this.ringU.y * ca + this.ringV.y * sa) * sp + this.ringN.y * rand(-1.8, 1.8) * scale;
        const vz = (this.ringU.z * ca + this.ringV.z * sa) * sp + this.ringN.z * rand(-1.8, 1.8) * scale;
        const c = i % 4 === 0 ? COL.iceWhite : (i % 15 === 0 ? COL.roseHint : COL.champagne);
        this._add({
          x: pos.x, y: pos.y, z: pos.z, vx, vy, vz,
          c, width: rand(0.26, 0.42) * scale, alpha: rand(0.80, 0.98),
          life: rand(2.8, 3.9), drag: 1.18, grav: 1.25, turb: 0.20,
          tail: rand(0.24, 0.38), strobe: 0.65
        });
      }
      // 内圈冰白星芯
      const m = Math.round(68 * q);
      for (let i = 0; i < m; i++) {
        const a = (i / m) * TAU;
        const sp = rand(11.5, 14.0) * scale;
        const vx = (this.ringU.x * Math.cos(a) + this.ringV.x * Math.sin(a)) * sp;
        const vy = (this.ringU.y * Math.cos(a) + this.ringV.y * Math.sin(a)) * sp;
        const vz = (this.ringU.z * Math.cos(a) + this.ringV.z * Math.sin(a)) * sp;
        this._add({
          x: pos.x, y: pos.y, z: pos.z, vx, vy, vz,
          c: i % 2 ? COL.ivory : COL.gold, width: rand(0.22, 0.36) * scale, alpha: 0.92,
          life: rand(2.2, 3.1), drag: 1.35, grav: 1.0, turb: 0.18, tail: rand(0.16, 0.26), strobe: 0.45
        });
      }
    } else {
      // 6. 千轮 (Senrin)：主爆点抛洒 6 簇子母小花，0.35–0.75s 后相继绽开满天微芒
      auraC = COL.ivory;
      this._goldDust(pos, scale, 40);
      const clusters = this.isMobile ? 5 : 7;
      for (let cIdx = 0; cIdx < clusters; cIdx++) {
        const d = unitVector();
        const dist = rand(10.0, 19.0) * scale;
        const target = new THREE.Vector3(pos.x + d[0] * dist, pos.y + d[1] * dist, pos.z + d[2] * dist);
        const col = cIdx % 3 === 0 ? COL.iceWhite : (cIdx === clusters - 1 ? COL.roseHint : COL.champagne);
        this.subBursts.push({ at: this.time + rand(0.28, 0.68), pos: target, scale: scale * rand(0.45, 0.62), c: col });
        // 抛射亮芯
        const sp = dist / 0.48;
        this._add({
          x: pos.x, y: pos.y, z: pos.z, vx: d[0] * sp, vy: d[1] * sp, vz: d[2] * sp,
          c: COL.ivory, width: 0.32 * scale, alpha: 0.9, life: 0.46, drag: 0.6, grav: 1.0, tail: 0.22, strobe: 0.2
        });
      }
    }

    this._flash(pos, scale, auraC);
    if (this.onBurst) this.onBurst(kind, pos, auraC, scale);
  }

  _spawnCrossetteSplit(px, py, pz, vx, vy, vz, scale) {
    _v1.set(vx, vy, vz);
    const spd = Math.max(8, _v1.length()) * 0.72;
    _v1.normalize();
    _v2.set(Math.abs(_v1.y) < 0.9 ? 0 : 1, Math.abs(_v1.y) < 0.9 ? 1 : 0, 0).cross(_v1).normalize();
    _v3.crossVectors(_v1, _v2).normalize();
    const dirs = [
      [_v2.x, _v2.y, _v2.z], [-_v2.x, -_v2.y, -_v2.z],
      [_v3.x, _v3.y, _v3.z], [-_v3.x, -_v3.y, -_v3.z]
    ];
    for (let k = 0; k < 4; k++) {
      const d = dirs[k];
      this._add({
        x: px, y: py, z: pz,
        vx: vx * 0.25 + d[0] * spd, vy: vy * 0.25 + d[1] * spd, vz: vz * 0.25 + d[2] * spd,
        c: k % 2 ? COL.ivory : COL.champagne,
        width: rand(0.18, 0.30) * scale, alpha: 0.92,
        life: rand(1.4, 2.2), drag: 1.38, grav: 2.2, turb: 0.3,
        tail: rand(0.18, 0.30), strobe: 0.85
      });
    }
  }

  _spawnSubCluster(sb) {
    const n = Math.round(44 * this.quality);
    for (let i = 0; i < n; i++) {
      const d = unitVector();
      const sp = rand(10.0, 17.5) * sb.scale;
      this._add({
        x: sb.pos.x, y: sb.pos.y, z: sb.pos.z, vx: d[0] * sp, vy: d[1] * sp, vz: d[2] * sp,
        c: i % 3 === 0 ? COL.ivory : sb.c,
        width: rand(0.18, 0.32) * sb.scale, alpha: rand(0.75, 0.96),
        life: rand(1.7, 2.6), drag: 1.4, grav: 1.9, turb: 0.35,
        tail: rand(0.16, 0.28), strobe: 0.9
      });
    }
    this._flash(sb.pos, sb.scale * 0.55, sb.c);
  }

  _updateRockets(dt) {
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      r.age += dt;
      const u = clamp(r.age / r.dur, 0, 1);
      const e = 1 - Math.pow(1 - u, 1.72);
      const p = _p.lerpVectors(r.start, r.target, e);
      const bow = Math.sin(Math.PI * u);
      p.x += bow * r.bend; p.z += bow * r.bend2;
      r.head.position.copy(p);
      if (r.dur > 0.05) {
        r.trailAcc += dt * 44 * this.quality;
        while (r.trailAcc >= 1) {
          r.trailAcc -= 1;
          this._add({
            x: p.x + rand(-0.4, 0.4), y: p.y + rand(-0.4, 0.4), z: p.z + rand(-0.4, 0.4),
            vx: rand(-1.5, 1.5), vy: rand(-4.5, -1.5), vz: rand(-1.5, 1.5),
            c: Math.random() < 0.35 ? COL.ivory : COL.champagne,
            width: rand(0.14, 0.24), alpha: rand(0.48, 0.78),
            life: rand(0.45, 0.85), drag: 1.5, grav: 1.8, turb: 0.4, tail: 0.12, strobe: 0.25
          });
        }
      }
      if (u >= 1) {
        this.group.remove(r.head);
        r.head.material.dispose();
        this.rockets.splice(i, 1);
        this.burst(r.target, r.scale, { kind: r.kind, theme: r.theme });
      }
    }
  }

  update(dt, t) {
    this.time += dt;
    this.mat.uniforms.uTime.value = t;
    this._runQueue();
    this._updateRockets(dt);

    for (let i = this.subBursts.length - 1; i >= 0; i--) {
      if (this.subBursts[i].at <= this.time) {
        this._spawnSubCluster(this.subBursts[i]);
        this.subBursts.splice(i, 1);
      }
    }

    // 零活跃休眠：平时无焰火直接跳过 4,600 槽 CPU 遍历与 18,400 顶点全量 GPU 上传
    if (this.idleClean && this.rockets.length === 0 && this.flashes.length === 0 && this.smokes.length === 0) {
      return;
    }

    const n = this.max;
    let live = 0;
    for (let i = 0; i < n; i++) {
      const life = this.life[i];
      if (life <= 0) {
        if (this.gAlpha[i] !== 0) {
          this.data[i * 16 + 1] = 0; this.data[i * 16 + 5] = 0; this.data[i * 16 + 9] = 0; this.data[i * 16 + 13] = 0;
          this.gAlpha[i] = 0;
        }
        continue;
      }
      this.age[i] += dt;
      const age = this.age[i];
      if (age >= life) {
        this.life[i] = 0;
        this.data[i * 16 + 1] = 0; this.data[i * 16 + 5] = 0; this.data[i * 16 + 9] = 0; this.data[i * 16 + 13] = 0;
        this.gAlpha[i] = 0;
        continue;
      }
      live++;

      // 交叉分裂触发
      if (this.splitAt[i] > 0 && !this.splitDone[i] && age >= this.splitAt[i]) {
        this.splitDone[i] = 1;
        this._spawnCrossetteSplit(this.x[i], this.y[i], this.z[i], this.vx[i], this.vy[i], this.vz[i], this.splitScale[i]);
        this.life[i] = age + 0.05;
      }

      const dFactor = Math.exp(-this.drag[i] * dt);
      const ph = this.phase[i];
      const tb = this.turb[i];
      this.vx[i] = this.vx[i] * dFactor + Math.sin(t * 2.1 + ph) * tb * dt;
      this.vy[i] = this.vy[i] * dFactor - this.grav[i] * dt;
      this.vz[i] = this.vz[i] * dFactor + Math.cos(t * 1.9 + ph * 1.3) * tb * dt;
      this.x[i] += this.vx[i] * dt;
      this.y[i] += this.vy[i] * dt;
      this.z[i] += this.vz[i] * dt;

      const u = age / life;
      let tw = 1.0;
      const sb = this.strobe[i];
      if (sb > 0.01) {
        const late = clamp((u - 0.30) / 0.55, 0, 1);
        const sWave = Math.sin(t * (16.0 + sb * 14.0) + ph * 9.0);
        const pulse = sb > 0.7 ? (sWave > 0.25 ? 1.38 : 0.16) : (0.55 + 0.45 * sWave);
        tw = 1.0 + (pulse - 1.0) * late * sb;
      }
      const env = Math.min(1, age / 0.06) * Math.pow(1 - u, 1.48);
      const alpha = clamp(this.alpha[i] * env * tw, 0, 1.2);
      const tailT = this.tail[i] * (0.45 + 0.55 * (1 - u * 0.65));
      const tx = this.x[i] - this.vx[i] * tailT;
      const ty = this.y[i] - this.vy[i] * tailT + 0.5 * this.grav[i] * tailT * tailT;
      const tz = this.z[i] - this.vz[i] * tailT;

      const cool = clamp(u * 1.15, 0, 1);
      const r = this.cr[i] * (1.0 - cool * 0.08);
      const g = this.cg[i] * (1.0 - cool * 0.22);
      const b = this.cb[i] * (1.0 - cool * 0.36);

      const b12 = i * 12, b16 = i * 16;
      for (let v = 0; v < 4; v++) {
        const v3 = b12 + v * 3, v4 = b16 + v * 4;
        this.head[v3] = this.x[i]; this.head[v3 + 1] = this.y[i]; this.head[v3 + 2] = this.z[i];
        this.tward[v3] = tx; this.tward[v3 + 1] = ty; this.tward[v3 + 2] = tz;
        this.col[v3] = r; this.col[v3 + 1] = g; this.col[v3 + 2] = b;
        this.data[v4] = this.width[i]; this.data[v4 + 1] = alpha; this.data[v4 + 2] = ph; this.data[v4 + 3] = tailT;
      }

      const i3 = i * 3;
      this.gPos[i3] = this.x[i]; this.gPos[i3 + 1] = this.y[i]; this.gPos[i3 + 2] = this.z[i];
      this.gSize[i] = this.width[i] * 3.1 * (0.75 + 0.4 * Math.min(1.4, tw));
      this.gAlpha[i] = alpha * 0.68;
      this.gCol[i3] = r; this.gCol[i3 + 1] = g; this.gCol[i3 + 2] = b;
    }

    if (live > 0 || !this.idleClean) {
      const ga = this.geo.attributes;
      ga.position.needsUpdate = true; ga.aTail.needsUpdate = true; ga.aColor.needsUpdate = true; ga.aData.needsUpdate = true;
      const gga = this.gGeo.attributes;
      gga.position.needsUpdate = true; gga.aSize.needsUpdate = true; gga.aAlpha.needsUpdate = true; gga.aColor.needsUpdate = true;
    }
    this.live = live;
    if (live === 0 && this.rockets.length === 0 && this.subBursts.length === 0) {
      this.idleClean = true;
      this.mesh.visible = false;
      this.glowPoints.visible = false;
    }

    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i];
      f.age += dt;
      const k = clamp(f.age / f.life, 0, 1);
      const out = Math.pow(1 - k, 2.5);
      f.core.material.opacity = 0.56 * Math.pow(1 - k, 3.2);
      f.core.scale.setScalar(f.scale * (3.6 + 6.5 * k));
      f.aura.material.opacity = 0.09 * out;
      f.aura.scale.setScalar(f.scale * (14.0 + 18.0 * k));
      if (k >= 1) {
        this.group.remove(f.core, f.aura);
        f.core.material.dispose(); f.aura.material.dispose();
        this.flashes.splice(i, 1);
      }
    }

    for (let i = this.smokes.length - 1; i >= 0; i--) {
      const s = this.smokes[i];
      s.age += dt;
      const k = clamp(s.age / s.life, 0, 1);
      s.sp.position.y += s.vy * dt;
      s.sp.scale.setScalar(s.scale * (0.65 + k * 1.15));
      s.sp.material.opacity = Math.sin(Math.min(1, k * 4.5) * Math.PI * 0.5) * Math.pow(1 - k, 1.8) * 0.14;
      if (k >= 1) {
        this.group.remove(s.sp);
        s.sp.material.dispose();
        this.smokes.splice(i, 1);
      }
    }
  }
}
