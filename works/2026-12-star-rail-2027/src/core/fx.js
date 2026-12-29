// 粒子系统 / 连续银河丝带尾流 / 清晰微光回忆照片 / 三重形态璀璨烟花
import * as THREE from 'three';
import { rand, pick, clamp } from './util.js';
import { buildGlowTexture } from './paint.js';

// V5 零点鎏光配色：香槟金主导 + 冰白辅色 + 极淡霜玫点缀
const PALETTE = [
  [1.00, 0.85, 0.56],
  [1.00, 0.92, 0.74],
  [0.86, 0.94, 1.00],
  [0.98, 0.78, 0.72]
];

export class Particles {
  constructor(max) {
    this.max = max;
    this.cursor = 0;
    this.activeCount = 0;
    this.spawnDirty = false;
    this.idleClean = true;
    this.pos = new Float32Array(max * 3);
    this.vel = new Float32Array(max * 3);
    this.col = new Float32Array(max * 3);
    this.size = new Float32Array(max);
    this.alpha = new Float32Array(max);
    this.kind = new Float32Array(max); // 0=柔光星尘, 1=程序化絮状柔云蒸汽, 2=四芒星芒闪片
    this.seed = new Float32Array(max);
    this.life = new Float32Array(max);
    this.maxLife = new Float32Array(max);
    this.size0 = new Float32Array(max);
    this.alpha0 = new Float32Array(max);
    this.drag = new Float32Array(max);
    this.grav = new Float32Array(max);
    this.turb = new Float32Array(max);
    this.att = new Float32Array(max);
    this.tgt = new Float32Array(max * 3);
    this.spin = new Float32Array(max);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(this.col, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1));
    geo.setAttribute('aKind', new THREE.BufferAttribute(this.kind, 1));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(this.seed, 1));
    this.geo = geo;

    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false,
      uniforms: { uScale: { value: 600 }, uOpacity: { value: 1 }, uTime: { value: 0 } },
      vertexShader: `attribute vec3 aColor; attribute float aSize, aAlpha, aKind, aSeed;
        uniform float uScale, uTime;
        varying vec3 vC; varying float vA, vKind, vSeed;
        void main(){
          vec4 mv = modelViewMatrix * vec4(position,1.0);
          gl_Position = projectionMatrix * mv;
          float d = max(1.0, -mv.z);
          float maxPx = aKind > 0.5 && aKind < 1.5 ? 72.0 : (aKind >= 1.5 ? 46.0 : 38.0);
          gl_PointSize = clamp(aSize * uScale / d, 0.0, maxPx);
          vC = aColor; vA = aAlpha; vKind = aKind; vSeed = aSeed;
        }`,
      fragmentShader: `precision highp float;
        varying vec3 vC; varying float vA, vKind, vSeed; uniform float uOpacity, uTime;
        float h21(vec2 p){ p = fract(p * vec2(127.1, 311.7)); p += dot(p, p + 34.5); return fract(p.x * p.y); }
        float vn(vec2 p){
          vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x),
                     mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        void main(){
          vec2 q = gl_PointCoord * 2.0 - 1.0;
          float r2 = dot(q, q);
          if (r2 >= 1.0 || vA <= 0.001) discard;

          if (vKind > 0.5 && vKind < 1.5) {
            // 1 = 絮状柔云蒸汽：旋转偏心三瓣云团 + 双层噪声羽化 + 顶亮底柔体积感
            float ang = vSeed * 6.2831 + uTime * 0.22 * (fract(vSeed * 3.7) - 0.5);
            float cs = cos(ang), sn = sin(ang);
            vec2 rq = mat2(cs, -sn, sn, cs) * q;
            float b1 = exp(-dot(rq - vec2(0.18, 0.10), rq - vec2(0.18, 0.10)) * 3.8);
            float b2 = exp(-dot(rq + vec2(0.22, -0.06), rq + vec2(0.22, -0.06)) * 4.4);
            float b3 = exp(-dot(rq - vec2(-0.04, -0.22), rq - vec2(-0.04, -0.22)) * 4.6);
            float puff = clamp((b1 + b2 * 0.85 + b3 * 0.72) * 0.56, 0.0, 1.0);
            float n = vn(rq * 3.4 + vec2(vSeed * 17.3, vSeed * 9.1)) * 0.65
                    + vn(rq * 7.2 - vec2(vSeed * 11.7, uTime * 0.18)) * 0.35;
            float edge = smoothstep(1.0, 0.24, sqrt(r2));
            float cloud = puff * (0.48 + 0.56 * n) * edge;
            vec3 litCol = mix(vC * 0.68, vec3(0.95, 0.92, 0.86), smoothstep(-0.6, 0.7, -q.y) * 0.28 + n * 0.14);
            gl_FragColor = vec4(litCol, clamp(cloud * vA * uOpacity, 0.0, 0.16));
            return;
          }

          if (vKind >= 1.5) {
            // 2 = 四芒星芒闪片：细长十字星芒 + 炽白针尖核 + 独立闪烁呼吸
            float tw = 0.55 + 0.45 * sin(uTime * (3.2 + fract(vSeed * 7.3) * 3.8) + vSeed * 42.0);
            float r = sqrt(r2);
            float sx = exp(-abs(q.x) * 20.0) * pow(max(0.0, 1.0 - abs(q.y)), 1.5);
            float sy = exp(-abs(q.y) * 20.0) * pow(max(0.0, 1.0 - abs(q.x)), 1.5);
            float core = exp(-r2 * 28.0);
            float halo = exp(-r2 * 5.2) * (1.0 - r) * 0.35;
            float sh = ((sx + sy) * 0.78 + core * 0.92 + halo) * tw;
            vec3 col = mix(vC, vec3(1.0, 0.98, 0.92), clamp(core * 0.72, 0.0, 0.85));
            gl_FragColor = vec4(col, clamp(sh * vA * uOpacity, 0.0, 1.0));
            return;
          }

          // 0 = 经典柔光星尘
          float d = length(gl_PointCoord - 0.5);
          if (d >= 0.5) discard;
          float core = exp(-d * d * 24.0);
          float soft = pow(max(1e-4, 1.0 - d*2.0), 2.1);
          vec3 col = mix(vC, vec3(1.0, 0.99, 0.96), core * 0.45);
          float a = (soft * 0.85 + core * 0.45) * vA * uOpacity;
          gl_FragColor = vec4(col, clamp(a, 0.0, 1.0));
        }`
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 7;
  }

  setScale(v) { this.mat.uniforms.uScale.value = v; }

  clearAll() {
    this.life.fill(0);
    this.alpha.fill(0);
    this.size.fill(0);
    this.activeCount = 0;
    this.idleClean = true;
    this.geo.attributes.aAlpha.needsUpdate = true;
    this.geo.attributes.aSize.needsUpdate = true;
  }

  spawn(o) {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.max;
    if (this.life[i] <= 0) this.activeCount++;
    this.spawnDirty = true;
    this.idleClean = false;
    const i3 = i * 3;
    this.pos[i3] = o.x; this.pos[i3 + 1] = o.y; this.pos[i3 + 2] = o.z;
    this.vel[i3] = o.vx || 0; this.vel[i3 + 1] = o.vy || 0; this.vel[i3 + 2] = o.vz || 0;
    const c = o.c || PALETTE[0];
    this.col[i3] = c[0]; this.col[i3 + 1] = c[1]; this.col[i3 + 2] = c[2];
    this.size0[i] = o.s || 0.4;
    this.alpha0[i] = o.a === undefined ? 0.25 : o.a;
    this.kind[i] = o.kind || 0;
    this.seed[i] = o.seed === undefined ? Math.random() : o.seed;
    this.life[i] = this.maxLife[i] = o.l || 2;
    this.drag[i] = o.d === undefined ? 1 : o.d;
    this.grav[i] = o.g || 0;
    this.turb[i] = o.t || 0;
    this.att[i] = o.att || 0;
    this.spin[i] = o.spin || 0;
    if (o.att) { this.tgt[i3] = o.tx; this.tgt[i3 + 1] = o.ty; this.tgt[i3 + 2] = o.tz; }
  }

  update(dt, t) {
    this.mat.uniforms.uTime.value = t;
    if (this.activeCount <= 0 && this.idleClean) return;
    const { pos, vel, life, maxLife, size, alpha, size0, alpha0, kind, drag, grav, turb, att, tgt, spin, max } = this;
    let alive = 0;
    for (let i = 0; i < max; i++) {
      if (life[i] <= 0) { if (alpha[i] !== 0) { alpha[i] = 0; size[i] = 0; } continue; }
      life[i] -= dt;
      const i3 = i * 3;
      if (life[i] <= 0) { alpha[i] = 0; size[i] = 0; continue; }
      alive++;
      const dk = Math.max(0, 1 - drag[i] * dt);
      vel[i3] *= dk; vel[i3 + 1] *= dk; vel[i3 + 2] *= dk;
      vel[i3 + 1] -= grav[i] * dt;
      if (turb[i] > 0) {
        const tb = turb[i] * dt;
        vel[i3] += Math.sin(t * 1.7 + i * 1.3) * tb;
        vel[i3 + 1] += Math.cos(t * 1.3 + i * 2.1) * tb * 0.6;
        vel[i3 + 2] += Math.sin(t * 1.1 + i * 0.7) * tb;
      }
      if (att[i] > 0) {
        const dx = tgt[i3] - pos[i3], dy = tgt[i3 + 1] - pos[i3 + 1], dz = tgt[i3 + 2] - pos[i3 + 2];
        const a = att[i] * dt;
        vel[i3] += dx * a - dz * spin[i] * dt;
        vel[i3 + 1] += dy * a;
        vel[i3 + 2] += dz * a + dx * spin[i] * dt;
      }
      pos[i3] += vel[i3] * dt;
      pos[i3 + 1] += vel[i3 + 1] * dt;
      pos[i3 + 2] += vel[i3 + 2] * dt;
      const k = life[i] / maxLife[i];
      const fade = Math.min(1, (1 - k) / 0.10) * Math.min(1, k / 0.45);
      alpha[i] = alpha0[i] * fade;
      size[i] = kind[i] === 1
        ? size0[i] * (0.72 + 0.85 * (1 - k))
        : size0[i] * (0.55 + 0.45 * k);
    }
    this.activeCount = alive;
    const g = this.geo.attributes;
    g.position.needsUpdate = true;
    g.aSize.needsUpdate = true;
    g.aAlpha.needsUpdate = true;
    if (this.spawnDirty) {
      g.aColor.needsUpdate = true;
      g.aKind.needsUpdate = true;
      g.aSeed.needsUpdate = true;
      this.spawnDirty = false;
    }
    if (alive === 0) this.idleClean = true;
  }
}

// ---------------------------------------------------------------------------
// 连续 3D 银河丝带尾流 (V3 修长彗星丝带主体 + 细腻星尘微粒 + 站台/航行蒸汽)
// ---------------------------------------------------------------------------
const RIBBON_N = 112;
export class Trail {
  constructor(scene, particles, rate = 1) {
    this.p = particles;
    this.acc = 0;
    this.steamAcc = 0;
    this.intensity = 1;
    this.rate = rate;

    // 历史中心轨迹队列
    this.pts = [];
    this.sampleTimer = 0;

    const pos = new Float32Array(RIBBON_N * 2 * 3);
    const uv = new Float32Array(RIBBON_N * 2 * 2);
    const idx = [];
    for (let i = 0; i < RIBBON_N; i++) {
      const u = i / (RIBBON_N - 1);
      uv[i * 4] = u; uv[i * 4 + 1] = 0;
      uv[i * 4 + 2] = u; uv[i * 4 + 3] = 1;
      if (i < RIBBON_N - 1) {
        const a = i * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(idx);
    this.ribbonGeo = geo;

    this.ribbonMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, fog: false, toneMapped: false,
      uniforms: { uTime: { value: 0 }, uOpacity: { value: 1 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `precision highp float;
        uniform float uTime, uOpacity; varying vec2 vUv;
        void main(){
          float u = vUv.x;   // 0 车尾 → 1 尾端消散
          float v = abs(vUv.y - 0.5) * 2.0;
          float across = pow(max(1e-4, 1.0 - v), 1.9);
          float along = smoothstep(0.0, 0.06, u) * pow(max(1e-4, 1.0 - u), 1.65);
          float shimmer = 0.72 + 0.28 * sin(u * 26.0 - uTime * 3.8 + v * 3.0);
          // V5 鎏金星尘引导带：炽金(车尾) → 象牙香槟(中段) → 冰白微光(尾端)
          vec3 cGold = vec3(1.00, 0.84, 0.52);
          vec3 cIvory = vec3(1.00, 0.95, 0.84);
          vec3 cIce  = vec3(0.76, 0.90, 1.00);
          vec3 col = mix(cGold, cIvory, smoothstep(0.08, 0.50, u));
          col = mix(col, cIce, smoothstep(0.46, 0.94, u));
          float core = smoothstep(0.46, 0.0, v) * 0.56;
          float a = (across * 0.46 + core * 0.42) * along * shimmer * uOpacity;
          gl_FragColor = vec4(col, clamp(a, 0.0, 0.68));
        }`
    });
    this.ribbon = new THREE.Mesh(geo, this.ribbonMat);
    this.ribbon.frustumCulled = false;
    this.ribbon.renderOrder = 6;
    scene.add(this.ribbon);
  }

  reset() {
    this.pts.length = 0;
  }

  // V3 鸣笛吐汽彩蛋 & 发车瞬间：烟囱与气缸喷出蓬松絮状暖白云团 + 香槟四芒星屑
  burstWhistleSteam(train) {
    if (!train || !this.p) return;
    const k = train.scale / 1.2;
    const hp = train.headPos, hd = train.headDir;
    const rx = -hd.z, rz = hd.x;
    const nCloud = Math.round(22 * this.rate);
    for (let i = 0; i < nCloud; i++) {
      this.p.spawn({
        x: hp.x - hd.x * rand(1.4, 2.3) * k + rand(-0.45, 0.45),
        y: hp.y + rand(4.1, 5.2) * k,
        z: hp.z - hd.z * rand(1.4, 2.3) * k + rand(-0.45, 0.45),
        vx: -hd.x * rand(2.2, 5.8) + rand(-2.0, 2.0),
        vy: rand(4.2, 8.6),
        vz: -hd.z * rand(2.2, 5.8) + rand(-2.0, 2.0),
        c: [0.90, 0.88, 0.86],
        s: rand(2.0, 3.8) * k,
        a: rand(0.08, 0.15),
        l: rand(2.5, 4.4), d: 0.92, g: -0.55, t: 2.2, kind: 1
      });
    }
    const nSide = Math.round(14 * this.rate);
    for (let i = 0; i < nSide; i++) {
      const sgn = i % 2 === 0 ? 1 : -1;
      this.p.spawn({
        x: hp.x - hd.x * 2.4 * k + rx * sgn * 1.4 * k,
        y: hp.y + 0.8 * k,
        z: hp.z - hd.z * 2.4 * k + rz * sgn * 1.4 * k,
        vx: rx * sgn * rand(3.4, 6.2) - hd.x * rand(0.8, 2.4),
        vy: rand(0.6, 2.2),
        vz: rz * sgn * rand(3.4, 6.2) - hd.z * rand(0.8, 2.4),
        c: [0.92, 0.86, 0.78],
        s: rand(1.7, 3.0) * k,
        a: rand(0.07, 0.13),
        l: rand(1.8, 3.0), d: 1.35, g: -0.25, t: 1.5, kind: 1
      });
    }
    const nGlint = Math.round(18 * this.rate);
    for (let i = 0; i < nGlint; i++) {
      this.p.spawn({
        x: hp.x - hd.x * 1.7 * k + rand(-0.5, 0.5),
        y: hp.y + rand(4.0, 5.2) * k,
        z: hp.z - hd.z * 1.7 * k + rand(-0.5, 0.5),
        vx: -hd.x * rand(2.0, 6.5) + rand(-2.8, 2.8),
        vy: rand(3.5, 7.8),
        vz: -hd.z * rand(2.0, 6.5) + rand(-2.8, 2.8),
        c: pick(PALETTE),
        s: rand(0.85, 1.65) * k,
        a: rand(0.58, 0.92),
        l: rand(1.8, 3.2), d: 0.85, g: -0.30, t: 1.6, kind: 2
      });
    }
  }

  update(dt, t, train, camera) {
    const tail = train.tailPos, dir = train.tailDir;
    const skyWake = clamp((tail.y - 1.35) / 7.2, 0, 1);
    this.ribbon.visible = this.intensity > 0.015 && skyWake > 0.02 && this.pts.length > 2;
    this.ribbonMat.uniforms.uTime.value = t;
    this.ribbonMat.uniforms.uOpacity.value = this.intensity * skyWake;
    if (this.intensity <= 0.01) return;

    const k = train.scale / 1.2;

    // 采样车尾连续轨迹（若发生远距离跳变则自动重置，杜绝拉丝）
    if (this.pts.length > 0 && this.pts[0].distanceToSquared(new THREE.Vector3(tail.x, tail.y + 1.5 * k, tail.z)) > 144) {
      this.pts.length = 0;
    }
    this.sampleTimer += dt;
    if (this.pts.length === 0 || this.sampleTimer >= 0.045) {
      this.sampleTimer = 0;
      const p = new THREE.Vector3(tail.x, tail.y + 1.5 * k, tail.z);
      this.pts.unshift(p);
      if (this.pts.length > RIBBON_N) this.pts.pop();
    } else {
      this.pts[0].set(tail.x, tail.y + 1.5 * k, tail.z);
    }

    // 历史丝带微微向上柔和飘散
    for (let i = 1; i < this.pts.length; i++) {
      this.pts[i].y += dt * (0.45 + 0.35 * (i / RIBBON_N));
    }

    // 构建面向镜头的 3D 丝带顶点
    if (this.pts.length >= 2 && camera && skyWake > 0.02) {
      const arr = this.ribbonGeo.attributes.position.array;
      const tang = new THREE.Vector3(), toCam = new THREE.Vector3(), side = new THREE.Vector3();
      const lastIdx = this.pts.length - 1;
      for (let i = 0; i < RIBBON_N; i++) {
        const idxC = Math.min(i, lastIdx);
        const p = this.pts[idxC];
        const pNext = this.pts[Math.min(idxC + 1, lastIdx)];
        const pPrev = this.pts[Math.max(idxC - 1, 0)];
        tang.subVectors(pPrev, pNext);
        if (tang.lengthSq() < 1e-6) tang.copy(dir);
        else tang.normalize();
        toCam.subVectors(camera.position, p).normalize();
        side.crossVectors(tang, toCam);
        if (side.lengthSq() < 1e-6) side.set(0, 1, 0);
        else side.normalize();

        const u = i / (RIBBON_N - 1);
        const halfW = (1.25 + u * 3.2) * k;
        const i6 = i * 6;
        arr[i6]     = p.x - side.x * halfW;
        arr[i6 + 1] = p.y - side.y * halfW;
        arr[i6 + 2] = p.z - side.z * halfW;
        arr[i6 + 3] = p.x + side.x * halfW;
        arr[i6 + 4] = p.y + side.y * halfW;
        arr[i6 + 5] = p.z + side.z * halfW;
      }
      this.ribbonGeo.attributes.position.needsUpdate = true;
    }

    // 升空后渐入的璀璨星尘银河尾流（混合 30% 四芒星芒闪片 + 细腻星尘微粒）
    this.acc += dt * 300 * this.intensity * this.rate * skyWake;
    while (this.acc >= 1) {
      this.acc -= 1;
      const c = pick(PALETTE);
      const along = Math.random() * train.length * 0.65;
      const rKind = Math.random();
      const isStar = rKind < 0.28;
      const big = !isStar && rKind < 0.50;
      this.p.spawn({
        x: tail.x + dir.x * along + rand(-1.5, 1.5) * k,
        y: tail.y + rand(0.5, 3.2) * k,
        z: tail.z + dir.z * along + rand(-1.5, 1.5) * k,
        vx: -dir.x * rand(2.5, 7.5) + rand(-1.4, 1.4),
        vy: rand(0.6, 2.4),
        vz: -dir.z * rand(2.5, 7.5) + rand(-1.4, 1.4),
        c,
        s: (isStar ? rand(0.75, 1.45) : (big ? rand(0.72, 1.32) : rand(0.26, 0.64))) * k,
        a: isStar ? rand(0.46, 0.78) : (big ? rand(0.18, 0.30) : rand(0.32, 0.54)),
        l: rand(7.0, 12.0), d: 0.72, g: -0.32, t: 1.9,
        kind: isStar ? 2 : 0
      });
    }

    // V3 絮状柔云蒸汽团 (地面站台蓬松层次暖白云柱，不发白过曝；高空化作星芒云羽)
    const groundSteam = 1 - skyWake;
    this.steamAcc += dt * (34 + 34 * groundSteam) * this.intensity * this.rate;
    const hp = train.headPos, hd = train.headDir;
    const rx = -hd.z, rz = hd.x;
    while (this.steamAcc >= 1) {
      this.steamAcc -= 1;
      const spark = Math.random() < (0.16 + 0.42 * skyWake);
      this.p.spawn({
        x: hp.x - hd.x * 1.65 * k + rand(-0.34, 0.34),
        y: hp.y + 4.35 * k,
        z: hp.z - hd.z * 1.65 * k + rand(-0.34, 0.34),
        vx: -hd.x * rand(1.6, 4.6) + rand(-1.2, 1.2),
        vy: rand(2.2, 4.8),
        vz: -hd.z * rand(1.6, 4.6) + rand(-1.2, 1.2),
        c: spark ? pick(PALETTE) : (groundSteam > 0.35 ? [0.88, 0.86, 0.86] : [0.76, 0.86, 0.98]),
        s: (spark ? rand(0.55, 1.15) : rand(2.0, 3.6)) * k,
        a: spark ? rand(0.38, 0.68) : rand(0.065, 0.12),
        l: spark ? rand(2.4, 4.0) : rand(2.8, 4.6), d: 0.84, g: -0.36, t: 1.9,
        kind: spark ? 2 : 1
      });
      // 站台与高架桥初段：蒸汽机车两侧气缸喷出贴地絮状暖白蒸汽雾
      if (groundSteam > 0.20 && Math.random() < 0.45) {
        const sideSgn = Math.random() < 0.5 ? -1 : 1;
        this.p.spawn({
          x: hp.x - hd.x * 2.4 * k + rx * sideSgn * 1.35 * k,
          y: hp.y + 0.70 * k,
          z: hp.z - hd.z * 2.4 * k + rz * sideSgn * 1.35 * k,
          vx: rx * sideSgn * rand(2.2, 4.4) - hd.x * rand(0.6, 2.0),
          vy: rand(0.45, 1.4),
          vz: rz * sideSgn * rand(2.2, 4.4) - hd.z * rand(0.6, 2.0),
          c: [0.90, 0.84, 0.76],
          s: rand(1.6, 2.9) * k,
          a: rand(0.06, 0.11) * groundSteam,
          l: rand(1.8, 3.0), d: 1.25, g: -0.20, t: 1.4,
          kind: 1
        });
      }
    }
  }
}

// ---------------------------------------------------------------------------
// 巡航态"微光回忆照片"：放大至 H=4.6 (清晰可赏)，仅在前景弧段凝结，最多同时 1 张
// ---------------------------------------------------------------------------
const MEM_VERT = `varying vec2 vUv;
  void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
const MEM_FRAG = `precision highp float;
  uniform sampler2D map; uniform float uOpacity, uDissolve, uFlash;
  varying vec2 vUv;
  float hash21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
  float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
    return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x), mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x), f.y); }
  void main(){
    vec4 tex = texture2D(map, vUv);
    if (tex.a < 0.01) discard;
    float edge = max(abs(vUv.x-0.5), abs(vUv.y-0.5)) * 2.0;
    float n = vnoise(vUv*vec2(26.0,31.0))*0.72 + hash21(floor(vUv*vec2(118.0,141.0)))*0.28;
    float th = uDissolve * 1.32 - (1.0 - edge) * 0.44;
    if (n < th) discard;
    float rim = smoothstep(th + 0.12, th, n) * step(0.001, uDissolve);
    vec3 col = tex.rgb * 0.90 * (1.0 + uFlash*0.50) + vec3(1.00,0.92,0.78) * rim * 0.65;
    gl_FragColor = vec4(col, tex.a * uOpacity);
  }`;

export class TrailMemories {
  constructor(scene, particles, cardTextures) {
    this.scene = scene;
    this.p = particles;
    this.texs = cardTextures;
    this.items = [];
    this.timer = 1.4;
    this.index = 0;
    this.enabled = true;
    this.group = new THREE.Group();
    this.group.name = 'TrailMemories';
    scene.add(this.group);
    this.glowTex = new THREE.CanvasTexture(buildGlowTexture(128, 'rgba(255,226,178,0.68)', 'rgba(170,214,255,0.18)'));
    // 在宽阔高空视距下保持小巧轻盈、清晰可见
    this.H = 5.4;
    this.W = this.H * (720 / 860);
  }

  setTextures(list) {
    this.texs = list;
    this.index = 0;
  }

  clear() {
    for (const it of this.items) this._dispose(it);
    this.items.length = 0;
  }

  _dispose(it) {
    this.group.remove(it.mesh);
    it.mesh.material.dispose();
    this.group.remove(it.glow);
    it.glow.material.dispose();
  }

  _spawnAt(pos) {
    if (!this.texs.length) return;
    const tex = this.texs[this.index % this.texs.length];
    this.index++;
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        map: { value: tex }, uOpacity: { value: 0 }, uDissolve: { value: 0 }, uFlash: { value: 0 }
      },
      vertexShader: MEM_VERT, fragmentShader: MEM_FRAG,
      transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, toneMapped: false
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(this.W, this.H), mat);
    mesh.position.copy(pos);
    mesh.renderOrder = 9;
    const gm = new THREE.SpriteMaterial({
      map: this.glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false, toneMapped: false
    });
    const glow = new THREE.Sprite(gm);
    glow.scale.setScalar(this.H * 2.3);
    glow.position.copy(pos);
    glow.renderOrder = 8;
    this.group.add(mesh, glow);
    this.items.push({
      mesh, glow, t: 0, phase: 'in',
      hover: rand(2.6, 3.4), base: pos.clone(), rot: rand(-0.14, 0.14),
      seed: rand(100), burst: false, conv: 0
    });
  }

  update(dt, t, camera, tailPos, tailDir) {
    if (this.enabled && this.items.length < 1) {
      this.timer -= dt;
      if (this.timer <= 0) {
        // 优先在镜头一侧的前景/侧景弧段凝结，确保清晰不被远景星环遮挡
        if (tailPos.z > -10) {
          this.timer = rand(2.2, 3.6);
          const up = new THREE.Vector3(0, 1, 0);
          const side = new THREE.Vector3().crossVectors(tailDir, up).normalize();
          const pos = tailPos.clone()
            .addScaledVector(tailDir, -rand(10, 22))
            .addScaledVector(up, rand(3.5, 7.5))
            .addScaledVector(side, rand(-5.0, 5.0));
          this._spawnAt(pos);
        } else {
          this.timer = 0.35;
        }
      }
    }
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.t += dt;
      const m = it.mesh;
      const u = m.material.uniforms;
      if (it.phase === 'in') {
        it.conv += dt;
        const n = Math.floor(it.conv * 68);
        it.conv -= n / 68;
        for (let k = 0; k < n; k++) {
          const a = rand(Math.PI * 2), r = rand(3.5, 6.2), yy = rand(-2.2, 2.2);
          const c = pick(PALETTE);
          this.p.spawn({
            x: it.base.x + Math.cos(a) * r, y: it.base.y + yy, z: it.base.z + Math.sin(a) * r,
            vx: 0, vy: 0, vz: 0, c, s: rand(0.24, 0.50), a: rand(0.22, 0.38), l: rand(0.65, 0.95),
            d: 2.5, att: 15, spin: 5, tx: it.base.x, ty: it.base.y, tz: it.base.z
          });
        }
        const k = clamp(it.t / 0.8, 0, 1);
        u.uOpacity.value = k * k * 0.96;
        u.uFlash.value = Math.pow(Math.sin(clamp(it.t / 0.95, 0, 1) * Math.PI), 2.5);
        it.glow.material.opacity = k * (0.48 + 0.52 * u.uFlash.value);
        m.scale.setScalar(0.70 + 0.30 * k);
        if (it.t >= 0.8) { it.phase = 'hover'; it.t = 0; }
      } else if (it.phase === 'hover') {
        u.uOpacity.value = 0.96;
        u.uFlash.value = Math.max(0, 1 - it.t * 2.2) * 0.55;
        it.glow.material.opacity = 0.46 + 0.14 * Math.sin(t * 2.2 + it.seed);
        if (it.t >= it.hover) { it.phase = 'out'; it.t = 0; }
      } else {
        const k = clamp(it.t / 1.0, 0, 1);
        u.uDissolve.value = k;
        u.uOpacity.value = 0.96 * (1 - k * k);
        it.glow.material.opacity = 0.46 * (1 - k);
        m.scale.setScalar(1 + k * 0.12);
        if (!it.burst) {
          it.burst = true;
          for (let q = 0; q < 85; q++) {
            const ex = (Math.random() < 0.5 ? -1 : 1) * rand(0.32, 0.5) * this.W * (Math.random() < 0.6 ? 1 : 0);
            const ey = (Math.random() < 0.5 ? -1 : 1) * rand(0.32, 0.5) * this.H * (ex === 0 ? 1 : Math.random());
            const c = pick(PALETTE);
            this.p.spawn({
              x: it.base.x + ex, y: it.base.y + ey, z: it.base.z,
              vx: ex * rand(1.4, 3.2) + rand(-0.6, 0.6), vy: ey * rand(1.4, 3.2) + rand(0.5, 1.8), vz: rand(-1.2, 1.2),
              c, s: rand(0.22, 0.48), a: rand(0.20, 0.36), l: rand(1.0, 1.9), d: 1.5, t: 2.2, g: -0.2
            });
          }
        }
        if (k >= 1) { this._dispose(it); this.items.splice(i, 1); continue; }
      }
      m.position.set(
        it.base.x + Math.sin(t * 0.7 + it.seed) * 0.32,
        it.base.y + Math.sin(t * 0.9 + it.seed * 1.7) * 0.28,
        it.base.z + Math.cos(t * 0.6 + it.seed) * 0.22
      );
      it.glow.position.copy(m.position);
      m.quaternion.copy(camera.quaternion);
      m.rotateZ(it.rot + Math.sin(t * 0.8 + it.seed) * 0.04);
    }
  }
}

// ---------------------------------------------------------------------------
// 三重形态璀璨烟花 (牡丹球花 / 垂柳流金 / 迷你星环)
// ---------------------------------------------------------------------------
export class Fireworks {
  constructor(scene, particles) {
    this.p = particles;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.tex = new THREE.CanvasTexture(buildGlowTexture(128, 'rgba(255,252,240,0.95)', 'rgba(255,220,175,0.28)'));
    this.flashes = [];
    this.onPop = null;
    this.kindIdx = 0;
  }

  spawn(pos, scale = 1) {
    const kind = ['peony', 'willow', 'ring'][this.kindIdx++ % 3];
    const c1 = pick(PALETTE);
    const c2 = pick(PALETTE);

    if (kind === 'peony') {
      // 饱满双层星光牡丹
      for (let i = 0; i < 240; i++) {
        const u = Math.random() * 2 - 1, a = rand(Math.PI * 2), r = Math.sqrt(1 - u * u);
        const inner = i < 70;
        const sp = (inner ? rand(5, 11) : rand(12, 22)) * scale;
        this.p.spawn({
          x: pos.x, y: pos.y, z: pos.z,
          vx: Math.cos(a) * r * sp, vy: u * sp, vz: Math.sin(a) * r * sp,
          c: inner ? [1.0, 0.92, 0.74] : (i % 3 === 0 ? c2 : c1),
          s: (inner ? rand(0.45, 0.85) : rand(0.55, 1.15)) * scale,
          a: rand(0.38, 0.68), l: rand(1.6, 2.7), d: 1.45, g: 2.2, t: 0.7
        });
      }
    } else if (kind === 'willow') {
      // 垂柳流金（长寿命优雅下垂）
      for (let i = 0; i < 220; i++) {
        const u = Math.random() * 2 - 1, a = rand(Math.PI * 2), r = Math.sqrt(1 - u * u);
        const sp = rand(9, 19) * scale;
        this.p.spawn({
          x: pos.x, y: pos.y, z: pos.z,
          vx: Math.cos(a) * r * sp, vy: u * sp + 3.0, vz: Math.sin(a) * r * sp,
          c: i % 4 === 0 ? c1 : [1.0, 0.86, 0.58],
          s: rand(0.48, 0.98) * scale,
          a: rand(0.36, 0.64), l: rand(2.2, 3.4), d: 1.15, g: 4.2, t: 0.9
        });
      }
    } else {
      // 迷你倾斜星环烟花
      const tiltX = rand(-0.6, 0.6), tiltZ = rand(-0.6, 0.6);
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(tiltX, rand(Math.PI), tiltZ));
      const v = new THREE.Vector3();
      for (let i = 0; i < 200; i++) {
        const a = (i / 200) * Math.PI * 2 + rand(-0.04, 0.04);
        const sp = rand(14, 19) * scale;
        v.set(Math.cos(a) * sp, rand(-1.2, 1.2), Math.sin(a) * sp).applyQuaternion(q);
        this.p.spawn({
          x: pos.x, y: pos.y, z: pos.z,
          vx: v.x, vy: v.y, vz: v.z,
          c: i % 2 === 0 ? c1 : c2,
          s: rand(0.55, 1.05) * scale,
          a: rand(0.42, 0.72), l: rand(1.8, 2.8), d: 1.55, g: 1.4, t: 0.6
        });
      }
    }

    const sm = new THREE.SpriteMaterial({
      map: this.tex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.92, fog: false, toneMapped: false
    });
    sm.color.setRGB(c1[0], c1[1], c1[2]);
    const s = new THREE.Sprite(sm);
    s.position.copy(pos);
    s.scale.setScalar(20 * scale);
    s.renderOrder = 8;
    this.group.add(s);
    this.flashes.push({ s, t: 0, sc: 20 * scale });
    if (this.onPop) this.onPop();
  }

  update(dt) {
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i];
      f.t += dt;
      const k = f.t / 0.55;
      f.s.material.opacity = 0.85 * Math.max(0, 1 - k * k);
      f.s.scale.setScalar(f.sc * (1 + k * 0.9));
      if (k >= 1) { this.group.remove(f.s); f.s.material.dispose(); this.flashes.splice(i, 1); }
    }
  }
}

// ---------------------------------------------------------------------------
// 鼠标 / 指尖 3D 星尘拖尾 (移植自 A_Winter_Wish emitTrail)
// ---------------------------------------------------------------------------
export class CursorDust {
  constructor(particles) {
    this.p = particles;
    this.lastTime = 0;
  }

  emit(worldPos, nowSec) {
    if (nowSec - this.lastTime < 0.022) return;
    this.lastTime = nowSec;
    for (let i = 0; i < 2; i++) {
      const c = pick(PALETTE);
      this.p.spawn({
        x: worldPos.x + rand(-0.6, 0.6),
        y: worldPos.y + rand(-0.6, 0.6),
        z: worldPos.z + rand(-0.6, 0.6),
        vx: rand(-1.6, 1.6),
        vy: rand(0.4, 2.2),
        vz: rand(-1.6, 1.6),
        c,
        s: rand(0.32, 0.78),
        a: rand(0.42, 0.72),
        l: rand(0.65, 1.25),
        d: 1.8,
        g: -0.35,
        t: 1.1
      });
    }
  }
}

// ---------------------------------------------------------------------------
// 北极星彩蛋：6.5s 梦幻流星雨 + 星爆 (移植自 A_Winter_Wish triggerStarEgg)
// ---------------------------------------------------------------------------
export class MeteorShower {
  constructor(scene, particles) {
    this.scene = scene;
    this.p = particles;
    this.activeT = 0;
    this.duration = 6.5;
    this.spawnAcc = 0;
    this.ambientTimer = 3.2;
    this.meteors = [];
    this.boost = 0;
    this.group = new THREE.Group();
    this.group.name = 'MeteorShower';
    scene.add(this.group);

    this.headTex = new THREE.CanvasTexture(buildGlowTexture(128, 'rgba(255,252,240,1)', 'rgba(180,224,255,0.34)'));
  }

  trigger(originPos) {
    this.activeT = this.duration;
    this.spawnAcc = 0.45;
    // 北极星 56 粒奶油金与冰蓝星芒绽放
    if (originPos) {
      for (let i = 0; i < 56; i++) {
        const u = Math.random() * 2 - 1, a = rand(Math.PI * 2), r = Math.sqrt(1 - u * u);
        const sp = rand(8, 22);
        this.p.spawn({
          x: originPos.x, y: originPos.y, z: originPos.z,
          vx: Math.cos(a) * r * sp, vy: u * sp, vz: Math.sin(a) * r * sp,
          c: i % 3 === 0 ? [0.68, 0.88, 1.0] : (i % 4 === 0 ? [0.98, 0.72, 0.92] : [1.0, 0.93, 0.74]),
          s: rand(0.45, 1.1), a: rand(0.55, 0.90), l: rand(1.1, 2.1), d: 1.65, g: 0.4, t: 0.8
        });
      }
    }
  }

  _spawnMeteor(center) {
    const startX = center.x + rand(-115, 115);
    const startY = center.y + rand(44, 88);
    const startZ = center.z + rand(-90, -18);
    const dir = new THREE.Vector3(rand(-0.85, -0.35), rand(-0.62, -0.34), rand(-0.18, 0.18)).normalize();
    if (Math.random() < 0.35) dir.x = -dir.x;
    const speed = rand(72, 115);
    const tailLen = rand(22, 38);

    // 电影级渐细发光流星尾翼 (亮白金头端平滑渐细衰减至冰蓝尾端，告别 1px 细直线)
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(12); // 4 verts quad
    const uv = new Float32Array([0, 0, 0, 1, 1, 0, 1, 1]);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex([0, 1, 2, 1, 3, 2]);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, toneMapped: false,
      uniforms: { uOpacity: { value: 1 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `precision highp float; uniform float uOpacity; varying vec2 vUv;
        void main(){
          float u = vUv.x; // 0 = 流星头, 1 = 流星尾
          float v = abs(vUv.y - 0.5) * 2.0;
          float width = mix(1.0, 0.08, u);
          float core = smoothstep(width, 0.0, v);
          float along = pow(max(1e-4, 1.0 - u), 1.85);
          vec3 col = mix(vec3(1.0, 0.98, 0.92), vec3(0.54, 0.84, 1.0), smoothstep(0.08, 0.78, u));
          float a = core * along * 0.95 * uOpacity;
          gl_FragColor = vec4(col, a);
        }`
    });
    const ribbon = new THREE.Mesh(geo, mat);
    ribbon.frustumCulled = false;
    ribbon.renderOrder = 10;

    const headMat = new THREE.SpriteMaterial({
      map: this.headTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.95, fog: false, toneMapped: false
    });
    const head = new THREE.Sprite(headMat);
    head.scale.set(5.2, 5.2, 1);
    head.renderOrder = 11;

    this.group.add(ribbon, head);
    this.meteors.push({
      ribbon, head, pos: new THREE.Vector3(startX, startY, startZ), dir, speed, tailLen,
      t: 0, maxT: rand(1.15, 1.85), sparkAcc: 0
    });
  }

  update(dt, center, camera, allowAmbient = false) {
    if (this.activeT > 0) {
      this.activeT = Math.max(0, this.activeT - dt);
      const k = 1 - this.activeT / this.duration;
      this.boost = Math.sin(Math.min(1, k / 0.14) * Math.PI * 0.5) * Math.min(1, this.activeT / 1.4);
      this.spawnAcc += dt;
      const interval = 0.28;
      while (this.spawnAcc >= interval && this.activeT > 0.6) {
        this.spawnAcc -= interval;
        this._spawnMeteor(center);
      }
    } else {
      this.boost = Math.max(0, this.boost - dt * 1.4);
      // 巡航静谧星空偶发一颗轻柔远景微流星 (每隔 5.5–9s，让 360° 宇宙自然呼吸鲜活)
      if (allowAmbient) {
        this.ambientTimer -= dt;
        if (this.ambientTimer <= 0) {
          this.ambientTimer = rand(5.5, 9.2);
          this._spawnMeteor(center);
        }
      }
    }

    const toCam = new THREE.Vector3(), side = new THREE.Vector3(), tail = new THREE.Vector3();
    for (let i = this.meteors.length - 1; i >= 0; i--) {
      const m = this.meteors[i];
      m.t += dt;
      m.pos.addScaledVector(m.dir, m.speed * dt);
      const k = m.t / m.maxT;
      const fade = Math.min(1, k / 0.12) * Math.max(0, 1 - Math.max(0, k - 0.55) / 0.45);
      tail.copy(m.pos).addScaledVector(m.dir, -m.tailLen);
      if (camera) toCam.subVectors(camera.position, m.pos).normalize();
      else toCam.set(0, 0, 1);
      side.crossVectors(m.dir, toCam);
      if (side.lengthSq() < 1e-6) side.set(0, 1, 0);
      else side.normalize();

      const wHead = 0.68, wTail = 0.08;
      const arr = m.ribbon.geometry.attributes.position.array;
      arr[0] = m.pos.x - side.x * wHead; arr[1] = m.pos.y - side.y * wHead; arr[2] = m.pos.z - side.z * wHead;
      arr[3] = m.pos.x + side.x * wHead; arr[4] = m.pos.y + side.y * wHead; arr[5] = m.pos.z + side.z * wHead;
      arr[6] = tail.x - side.x * wTail;  arr[7] = tail.y - side.y * wTail;  arr[8] = tail.z - side.z * wTail;
      arr[9] = tail.x + side.x * wTail;  arr[10] = tail.y + side.y * wTail; arr[11] = tail.z + side.z * wTail;
      m.ribbon.geometry.attributes.position.needsUpdate = true;
      m.ribbon.material.uniforms.uOpacity.value = fade;
      m.head.position.copy(m.pos);
      m.head.material.opacity = fade;

      m.sparkAcc += dt * 42;
      while (m.sparkAcc >= 1) {
        m.sparkAcc -= 1;
        this.p.spawn({
          x: m.pos.x + rand(-0.4, 0.4), y: m.pos.y + rand(-0.4, 0.4), z: m.pos.z + rand(-0.4, 0.4),
          vx: -m.dir.x * rand(2, 6) + rand(-1, 1), vy: -m.dir.y * rand(2, 6) + rand(-1, 1), vz: rand(-1, 1),
          c: Math.random() < 0.5 ? [1.0, 0.92, 0.72] : [0.72, 0.90, 1.0],
          s: rand(0.24, 0.56), a: rand(0.32, 0.58) * fade, l: rand(0.45, 0.9), d: 2.0, t: 0.6
        });
      }

      if (k >= 1) {
        this.group.remove(m.ribbon, m.head);
        m.ribbon.geometry.dispose();
        m.ribbon.material.dispose();
        m.head.material.dispose();
        this.meteors.splice(i, 1);
      }
    }
  }
}
