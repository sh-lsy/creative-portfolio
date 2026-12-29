// V5 · 零点 3D 鎏金箔雨 (GoldConfetti) —— 真 3D 翻转金箔薄片，带空气飘摆与镜面高光闪烁
import * as THREE from 'three';
import { rand, clamp } from './util.js';

const TAU = Math.PI * 2;
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();

export class GoldConfetti {
  constructor(scene, center, isMobile = false) {
    this.center = center.clone();
    this.count = isMobile ? 160 : 320;
    this.active = false;
    this.opacity = 0;

    // 细长高级金箔片（矩形片，双面，高光翻转闪烁）
    const geo = new THREE.PlaneGeometry(0.72, 1.18);
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, fog: false, toneMapped: false,
      uniforms: { uOpacity: { value: 0 }, uTime: { value: 0 } },
      vertexShader: `
        attribute vec3 aTint;
        varying vec3 vTint, vNormalV, vViewDir;
        varying vec2 vUv;
        void main(){
          vUv = uv;
          vTint = aTint;
          vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
          vNormalV = normalize(normalMatrix * mat3(instanceMatrix) * normal);
          vViewDir = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        precision highp float;
        uniform float uOpacity;
        varying vec3 vTint, vNormalV, vViewDir;
        varying vec2 vUv;
        void main(){
          if (uOpacity <= 0.004) discard;
          // 模拟真实金箔翻转迎光时的锐利镜面闪
          float ndv = abs(dot(normalize(vNormalV), normalize(vViewDir)));
          float spec = pow(ndv, 5.5);
          float edge = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x)
                     * smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.86, vUv.y);
          vec3 base = vTint * (0.48 + 0.52 * ndv);
          vec3 glint = vec3(1.0, 0.98, 0.90) * spec * 1.15;
          float a = edge * (0.36 + 0.64 * spec) * uOpacity;
          gl_FragColor = vec4(base + glint, clamp(a, 0.0, 0.96));
        }`
    });

    const tints = new Float32Array(this.count * 3);
    const pal = [
      [1.00, 0.86, 0.56], // 香槟金
      [0.98, 0.74, 0.36], // 暖金
      [1.00, 0.95, 0.84], // 象牙白金
      [0.94, 0.78, 0.68]  // 浅玫瑰金
    ];
    for (let i = 0; i < this.count; i++) {
      const c = pal[i % pal.length];
      tints[i * 3] = c[0]; tints[i * 3 + 1] = c[1]; tints[i * 3 + 2] = c[2];
    }
    geo.setAttribute('aTint', new THREE.InstancedBufferAttribute(tints, 3));

    this.mesh = new THREE.InstancedMesh(geo, this.mat, this.count);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 9;
    this.mesh.visible = false;
    this.mesh.name = 'V5_GoldConfetti';
    scene.add(this.mesh);

    this.items = [];
    for (let i = 0; i < this.count; i++) {
      this.items.push({
        x: 0, y: 0, z: 0, vy: 0, sway: 0, phase: 0,
        rx: 0, ry: 0, rz: 0, vxR: 0, vyR: 0, vzR: 0,
        sx: 1, sy: 1, delay: 0, age: 0
      });
    }
  }

  trigger() {
    this.active = true;
    this.mesh.visible = true;
    for (let i = 0; i < this.count; i++) {
      const it = this.items[i];
      // 在视域前方与星环周围大片缓缓撒落
      const spreadX = rand(-78, 78);
      const spreadZ = rand(-24, 72);
      it.x = this.center.x + spreadX;
      it.y = this.center.y + rand(28, 78);
      it.z = this.center.z + spreadZ;
      it.vy = rand(3.6, 7.2);
      it.sway = rand(1.4, 3.8);
      it.phase = rand(TAU);
      it.rx = rand(TAU); it.ry = rand(TAU); it.rz = rand(TAU);
      it.vxR = rand(1.2, 3.6) * (Math.random() < 0.5 ? 1 : -1);
      it.vyR = rand(1.4, 3.8) * (Math.random() < 0.5 ? 1 : -1);
      it.vzR = rand(0.6, 2.0) * (Math.random() < 0.5 ? 1 : -1);
      it.sx = rand(0.55, 1.35);
      it.sy = rand(0.55, 1.45);
      it.delay = rand(0, 2.2);
      it.age = 0;
    }
  }

  update(dt, t, targetOpacity) {
    this.opacity += (targetOpacity - this.opacity) * Math.min(1, dt * 3.5);
    this.mat.uniforms.uOpacity.value = this.opacity;
    this.mat.uniforms.uTime.value = t;
    if (this.opacity < 0.005) {
      this.mesh.visible = false;
      this.active = false;
      return;
    }
    this.mesh.visible = true;
    const minY = this.center.y - 46;
    for (let i = 0; i < this.count; i++) {
      const it = this.items[i];
      it.age += dt;
      if (it.age < it.delay) {
        _s.set(0, 0, 0);
        _m.compose(_p.set(it.x, it.y, it.z), _q, _s);
        this.mesh.setMatrixAt(i, _m);
        continue;
      }
      it.y -= it.vy * dt;
      if (it.y < minY) it.y = this.center.y + rand(42, 68);
      const px = it.x + Math.sin(t * 1.1 + it.phase) * it.sway;
      const pz = it.z + Math.cos(t * 0.9 + it.phase * 1.3) * it.sway * 0.7;
      it.rx += it.vxR * dt;
      it.ry += it.vyR * dt;
      it.rz += it.vzR * dt;
      _e.set(it.rx, it.ry, it.rz);
      _q.setFromEuler(_e);
      const fadeIn = clamp((it.age - it.delay) * 1.8, 0, 1);
      _s.set(it.sx * fadeIn, it.sy * fadeIn, 1);
      _m.compose(_p.set(px, it.y, pz), _q, _s);
      this.mesh.setMatrixAt(i, _m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
