// 列车：双转向架弧长锁定 + 曲率自然侧倾 (Banking) + 车头暖星芒与车厢暖窗柔光
import * as THREE from 'three';
import { applyMaterials } from './assets.js';
import { buildGlowTexture } from './paint.js';

export const TRAIN_SCALE = 1.2;
export const GAP = 0.34;

const SPECS = [
  { name: 'GEO_Loco', len: 10.4, bogie: 3.3 },
  { name: 'GEO_Carriage', len: 10.6, bogie: 3.35 },
  { name: 'GEO_Carriage', len: 10.6, bogie: 3.35 },
  { name: 'GEO_Carriage', len: 10.6, bogie: 3.35 },
  { name: 'GEO_TailCar', len: 10.6, bogie: 3.35 }
];

const _p1 = new THREE.Vector3(), _p2 = new THREE.Vector3(), _f = new THREE.Vector3();
const _u = new THREE.Vector3(), _r = new THREE.Vector3(), _m = new THREE.Matrix4();
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3();
const _tA = new THREE.Vector3(), _tB = new THREE.Vector3(), _curv = new THREE.Vector3();

export class Train {
  constructor(assets, track, mats) {
    this.track = track;
    this.group = new THREE.Group();
    this.group.name = 'Train';
    this.vehicles = [];
    this.scale = TRAIN_SCALE;
    this.glowSprites = [];

    const winGlowTex = new THREE.CanvasTexture(buildGlowTexture(128, 'rgba(255,212,138,0.88)', 'rgba(255,168,84,0.24)'));
    const flareTex = new THREE.CanvasTexture(buildGlowTexture(128, 'rgba(255,244,218,0.96)', 'rgba(255,204,136,0.32)'));
    const rubyTex = new THREE.CanvasTexture(buildGlowTexture(128, 'rgba(255,136,168,0.95)', 'rgba(255,86,128,0.28)'));
    // 强化车窗自发光暖金质感，让雪国专列更有主角温度
    if (mats.MAT_WindowWarm) {
      mats.MAT_WindowWarm.emissiveIntensity = Math.max(mats.MAT_WindowWarm.emissiveIntensity || 1.4, 2.5);
    }

    let offset = 0;
    SPECS.forEach((spec, i) => {
      const src = assets[spec.name] || assets.GEO_Carriage;
      const obj = src.clone(true);
      applyMaterials(obj, mats);
      const holder = new THREE.Group();
      holder.add(obj);
      holder.scale.setScalar(TRAIN_SCALE);

      // 每节车厢添加柔和暖窗溢散光晕（含车侧暖琥珀体积洒光）；尾节豪华观景车叠加红宝尾灯晕与鎏金尾徽柔光
      if (i > 0) {
        const sm = new THREE.SpriteMaterial({
          map: winGlowTex, blending: THREE.AdditiveBlending, depthWrite: false,
          transparent: true, opacity: 0.68, fog: false, toneMapped: false
        });
        const sp = new THREE.Sprite(sm);
        sp.position.set(0, 2.05, 0);
        sp.scale.set(13.2, 5.6, 1);
        sp.renderOrder = 6;
        holder.add(sp);
        this.glowSprites.push({ m: sm, base: 0.68 });
      }
      if (spec.name === 'GEO_TailCar') {
        for (const sz of [-1.12, 1.12]) {
          const rm = new THREE.SpriteMaterial({
            map: rubyTex, blending: THREE.AdditiveBlending, depthWrite: false,
            transparent: true, opacity: 0.88, fog: false, toneMapped: false
          });
          const rsp = new THREE.Sprite(rm);
          rsp.position.set(-5.18, 2.86, sz);
          rsp.scale.set(2.3, 2.3, 1);
          rsp.renderOrder = 7;
          holder.add(rsp);
          this.glowSprites.push({ m: rm, base: 0.88 });
        }
        const dm = new THREE.SpriteMaterial({
          map: flareTex, blending: THREE.AdditiveBlending, depthWrite: false,
          transparent: true, opacity: 0.72, fog: false, toneMapped: false
        });
        const dsp = new THREE.Sprite(dm);
        dsp.position.set(-5.24, 1.72, 0);
        dsp.scale.set(3.2, 3.2, 1);
        dsp.renderOrder = 7;
        holder.add(dsp);
        this.glowSprites.push({ m: dm, base: 0.72 });
      }

      this.group.add(holder);
      const len = spec.len * TRAIN_SCALE;
      this.vehicles.push({
        holder,
        spec,
        len,
        bogie: spec.bogie * TRAIN_SCALE,
        front: offset,
        center: new THREE.Vector3(),
        fwd: new THREE.Vector3(1, 0, 0),
        up: new THREE.Vector3(0, 1, 0)
      });
      offset += len + GAP * TRAIN_SCALE;
    });
    this.length = offset - GAP * TRAIN_SCALE;
    this.headPos = new THREE.Vector3();
    this.tailPos = new THREE.Vector3();
    this.tailDir = new THREE.Vector3();
    this.headDir = new THREE.Vector3();

    // 弹性车钩 / 贯通防风挡 (抬升至车体中腰高度，与车厢端面严丝合缝)
    const cg = new THREE.BoxGeometry(1, 1.38 * TRAIN_SCALE, 1.46 * TRAIN_SCALE);
    const cm = mats.MAT_CarBody.clone();
    cm.name = 'MAT_Coupler';
    this.couplers = [];
    for (let i = 0; i < this.vehicles.length - 1; i++) {
      const m = new THREE.Mesh(cg, cm);
      this.group.add(m);
      this.couplers.push(m);
    }

    // 前照灯柔和体积光锥
    const coneGeo = new THREE.ConeGeometry(1.75, 16, 28, 1, true);
    coneGeo.rotateZ(Math.PI / 2);
    coneGeo.translate(8.0, 0, 0);
    this.beamMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false,
      uniforms: { uOpacity: { value: 1 }, uColor: { value: new THREE.Color(1.0, 0.86, 0.62) } },
      vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV;
        void main(){ vUv = uv; vec4 mv = modelViewMatrix*vec4(position,1.0);
          vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `uniform float uOpacity; uniform vec3 uColor; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
        void main(){
          float along = pow(max(vUv.y, 1e-4), 2.2);
          float f = abs(dot(normalize(vN), normalize(vV)));
          float a = along * pow(max(f, 1e-4), 1.7) * 0.11 * uOpacity;
          gl_FragColor = vec4(uColor, a);
        }`
    });
    this.beam = new THREE.Mesh(coneGeo, this.beamMat);
    this.beam.frustumCulled = false;
    this.beam.renderOrder = 6;
    const loco = this.vehicles[0];
    loco.holder.add(this.beam);
    this.beam.position.set(4.32, 3.26, 0);

    // 车头前灯暖金星芒光斑
    const fm = new THREE.SpriteMaterial({
      map: flareTex, blending: THREE.AdditiveBlending, depthWrite: false,
      transparent: true, opacity: 0.90, fog: false, toneMapped: false
    });
    const flare = new THREE.Sprite(fm);
    flare.position.set(4.65, 3.28, 0);
    flare.scale.set(4.8, 4.8, 1);
    flare.renderOrder = 7;
    loco.holder.add(flare);
    this.glowSprites.push({ m: fm, base: 0.90 });
  }

  setGlowOpacity(k) {
    this.beamMat.uniforms.uOpacity.value = k;
    for (const g of this.glowSprites) g.m.opacity = g.base * k;
  }

  setScale(k) {
    if (Math.abs(k - this.scale) < 1e-4) return;
    this.scale = k;
    let offset = 0;
    for (const v of this.vehicles) {
      v.holder.scale.setScalar(k);
      v.len = v.spec.len * k;
      v.bogie = v.spec.bogie * k;
      v.front = offset;
      offset += v.len + GAP * k;
    }
    this.length = offset - GAP * k;
    this.couplerK = k / TRAIN_SCALE;
  }

  update(sHead) {
    const tr = this.track;
    const ck = this.couplerK === undefined ? 1 : this.couplerK;
    for (const v of this.vehicles) {
      const sf = sHead - v.front;
      const sr = sf - v.bogie * 2;
      tr.getPoint(sf, _p1);
      tr.getPoint(sr, _p2);
      v.center.addVectors(_p1, _p2).multiplyScalar(0.5);
      v.fwd.subVectors(_p1, _p2).normalize();
      const d = v.fwd.y;
      _u.set(-v.fwd.x * d, 1 - v.fwd.y * d, -v.fwd.z * d).normalize();
      _r.crossVectors(v.fwd, _u).normalize();

      // 曲率自然侧倾 (Banking): 离地升空与星环巡航时向弯心轻柔倾斜 3°~7°
      if (v.center.y > 2.5) {
        tr.getTangent(sf + 3.0, _tA);
        tr.getTangent(sr - 3.0, _tB);
        _curv.subVectors(_tA, _tB);
        const bank = Math.max(-0.14, Math.min(0.14, _curv.dot(_r) * 0.55));
        _u.addScaledVector(_r, bank).normalize();
        _r.crossVectors(v.fwd, _u).normalize();
        _u.crossVectors(_r, v.fwd).normalize();
      }

      v.up.copy(_u);
      _m.makeBasis(v.fwd, _u, _r);
      v.holder.quaternion.setFromRotationMatrix(_m);
      v.holder.position.copy(v.center);
    }

    // 车钩风挡
    const lift = 1.62 * this.scale;
    for (let i = 0; i < this.couplers.length; i++) {
      const A = this.vehicles[i], B = this.vehicles[i + 1];
      _a.copy(A.center).addScaledVector(A.fwd, -A.len * 0.5 + 0.08 * ck).addScaledVector(A.up, lift);
      _b.copy(B.center).addScaledVector(B.fwd, B.len * 0.5 - 0.08 * ck).addScaledVector(B.up, lift);
      _d.subVectors(_a, _b);
      const dist = _d.length();
      const m = this.couplers[i];
      m.position.addVectors(_a, _b).multiplyScalar(0.5);
      if (dist > 1e-4) {
        _f.copy(_d).normalize();
        _u.addVectors(A.up, B.up).normalize();
        _r.crossVectors(_f, _u).normalize();
        _u.crossVectors(_r, _f).normalize();
        _m.makeBasis(_f, _u, _r);
        m.quaternion.setFromRotationMatrix(_m);
      }
      m.scale.set(dist + 0.36 * ck, ck, ck);
    }

    const head = this.vehicles[0], tail = this.vehicles[this.vehicles.length - 1];
    this.headPos.copy(head.center).addScaledVector(head.fwd, head.len * 0.5);
    this.headDir.copy(head.fwd);
    this.tailPos.copy(tail.center).addScaledVector(tail.fwd, -tail.len * 0.5);
    this.tailDir.copy(tail.fwd);
  }
}
