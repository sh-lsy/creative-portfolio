// V4 · 星愿金箔梦光 —— 贴绕星环倾斜面的「金箔 / 珍珠星芒」慢旋粒子河
// 与 V3 已有的密集星尘区分：本层只有数百粒，使用四芒星形片元与很慢的开普勒旋流，
// 负责前景视差、呼吸和仪式时被点亮的高光；不会变成满屏彩色灯泡。
import * as THREE from 'three';
import { rand } from './util.js';

const TAU = Math.PI * 2;

export class DreamMotes {
  constructor(scene, center, ringQuat, isMobile = false) {
    const n = isMobile ? 360 : 760;
    this.n = n;
    this.time = 0;
    const orbit = new Float32Array(n * 4);  // [radius, angle0, y, glint 0/1]
    const style = new Float32Array(n * 3);  // [size, alpha, phase]
    const col = new Float32Array(n * 3);
    const warm = [
      [1.00, 0.83, 0.52], [1.00, 0.90, 0.70], [0.98, 0.76, 0.44], [1.00, 0.97, 0.88],
      [0.98, 0.76, 0.74], [0.92, 0.96, 1.00], [0.74, 0.88, 1.00], [1.00, 0.88, 0.62]
    ];
    for (let i = 0; i < n; i++) {
      const glint = Math.random() < (isMobile ? 0.19 : 0.24) ? 1 : 0;
      const outer = Math.random() < 0.30;
      const r = outer ? rand(66, 93) : 29 + Math.pow(Math.random(), 0.82) * 42;
      orbit[i * 4] = r;
      orbit[i * 4 + 1] = rand(TAU);
      orbit[i * 4 + 2] = (Math.random() + Math.random() + Math.random() - 1.5) * (outer ? 11.5 : 7.5) + (Math.random() - 0.5) * 1.8;
      orbit[i * 4 + 3] = glint;
      const phase = rand(TAU);
      style[i * 3] = glint ? rand(0.86, 1.42) * (outer ? 0.82 : 1.0) : rand(0.26, 0.62) * (outer ? 0.78 : 1.0);
      style[i * 3 + 1] = glint ? rand(0.46, 0.82) * (outer ? 0.62 : 1.0) : rand(0.26, 0.54) * (outer ? 0.56 : 1.0);
      style[i * 3 + 2] = phase;
      const k = Math.random();
      const c = k < 0.30 ? warm[0] : k < 0.49 ? warm[1] : k < 0.59 ? warm[2] : k < 0.72 ? warm[3]
        : k < 0.82 ? warm[4] : k < 0.89 ? warm[5] : k < 0.95 ? warm[6] : warm[7];
      col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2];
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    geo.setAttribute('aOrbit', new THREE.BufferAttribute(orbit, 4));
    geo.setAttribute('aStyle', new THREE.BufferAttribute(style, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    this.geo = geo;
    const U = new THREE.Vector3(1, 0, 0).applyQuaternion(ringQuat);
    const V = new THREE.Vector3(0, 0, 1).applyQuaternion(ringQuat);
    const N = new THREE.Vector3(0, 1, 0).applyQuaternion(ringQuat);
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: true, fog: false, toneMapped: false, blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 }, uOpacity: { value: 0 }, uBoost: { value: 0 }, uScale: { value: 800 },
        uU: { value: U }, uV: { value: V }, uN: { value: N }
      },
      vertexShader: `
        attribute vec4 aOrbit;
        attribute vec3 aStyle, aColor;
        uniform float uTime, uScale, uOpacity, uBoost;
        uniform vec3 uU, uV, uN;
        varying vec3 vC;
        varying vec2 vMeta; // x = glint, y = alpha
        varying float vPhase;
        void main(){
          float r = aOrbit.x, a0 = aOrbit.y, yy0 = aOrbit.z, glint = aOrbit.w;
          float speed = 0.009 + 0.010 * fract(aStyle.z * 1.73 + 0.17) + uBoost * 0.004;
          float ang = a0 + uTime * speed + 0.055 * sin(uTime * 0.21 + a0 * 2.0);
          float rNow = r + sin(a0 * 3.0 + uTime * 0.13) * 2.8 + uBoost * 0.035 * r;
          float yNow = yy0 + sin(a0 * 2.3 + uTime * 0.34) * 1.9 + cos(uTime * 0.17 + a0) * 0.9;
          vec3 p = cos(ang) * rNow * uU + sin(ang) * rNow * uV + yNow * uN;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          float d = max(1.0, -mv.z);
          // 四芒闪片有两次明显的「亮—熄」呼吸；微粒只是缓慢明灭
          float w = 0.5 + 0.5 * sin(uTime * (glint > 0.5 ? 1.9 : 1.05) + aStyle.z * 3.4 + uTime * 0.012);
          float tw = mix(0.42 + 0.58 * w, 0.10 + 0.90 * pow(w, 3.0), glint);
          float a = aStyle.y * (0.24 + 0.76 * tw) * uOpacity * (1.0 + uBoost * 0.62 * glint);
          gl_PointSize = clamp(aStyle.x * uScale / d * (0.78 + 0.34 * tw + uBoost * 0.22 * glint), 0.0, 26.0);
          vC = aColor; vMeta = vec2(glint, a); vPhase = aStyle.z;
        }`,
      fragmentShader: `
        precision highp float;
        varying vec3 vC;
        varying vec2 vMeta;
        varying float vPhase;
        void main(){
          vec2 q = gl_PointCoord * 2.0 - 1.0;
          float r2 = dot(q, q);
          if (r2 >= 1.0 || vMeta.y <= 0.002) discard;
          float r = sqrt(r2);
          // 柔和珍珠晕
          float halo = exp(-r2 * 4.8) * pow(max(0.0, 1.0 - r), 1.4);
          // 四芒星芒：细而长的十字，不是圆点或六角雪花
          float ax = exp(-abs(q.x) * 24.0) * pow(max(0.0, 1.0 - abs(q.y)), 1.6);
          float ay = exp(-abs(q.y) * 24.0) * pow(max(0.0, 1.0 - abs(q.x)), 1.6);
          float star = (ax + ay) * 0.72 + exp(-r2 * 32.0) * 0.52;
          float shape = mix(halo, star + halo * 0.16, vMeta.x);
          vec3 col = mix(vC, vec3(1.0, 0.955, 0.84), clamp(halo * 0.42 + (1.0 - vMeta.x) * 0.10, 0.0, 0.62));
          // 金色闪片在冷蓝背景上保留一点点粉金渐层
          col *= mix(vec3(1.0, 0.92, 0.84), vec3(1.0), smoothstep(0.4, 1.0, q.x * 0.5 + 0.5));
          gl_FragColor = vec4(col, clamp(shape * vMeta.y, 0.0, 1.0));
        }`
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.position.copy(center);
    this.points.frustumCulled = false;
    this.points.renderOrder = 6;
    this.points.name = 'V4_DreamMotes';
    scene.add(this.points);
  }

  setScale(v) { this.mat.uniforms.uScale.value = v; }

  update(t, opacity, boost = 0) {
    this.time = t;
    this.mat.uniforms.uTime.value = t;
    this.mat.uniforms.uOpacity.value = opacity;
    this.mat.uniforms.uBoost.value = boost;
    this.points.visible = opacity > 0.004;
    // 仪式期间轻微加快浮升和星芒呼吸，不改变几何体
    this.points.rotation.y = 0;
  }
}
