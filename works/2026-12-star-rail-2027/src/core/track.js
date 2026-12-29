// 三维星轨：车站平直发车 → 宽半径缓坡舒展爬升(最大坡度<14°) → 宽阔交叉斜轨(与星云光环呈优雅交叉角，前景低弧掠过2027下方，远景宽阔绕行后上方)
import * as THREE from 'three';
import { smootherstep, clamp } from './util.js';

export const CENTER = new THREE.Vector3(0, 155, 0);
export const ORBIT_R = 72;
export const ORBIT_INC = (22 * Math.PI) / 180;
export const ORBIT_ROLL = (13 * Math.PI) / 180; // 与星云光环形成约 28° 电影感交叉倾角，告别"大椭圆套小椭圆"
export const GROUND_R = 104;
export const RAIL_Y = 0.6;
export const U_A = 0.56;   // 365m 纯平直圆弧地面段(确保整座 80m 暮雪总站与 5 节列车 100% 水平稳落雪地，驶上石拱栈桥后顺滑升空)
export const U_J = 1.25;   // 在外轨前景低点(th = 2.5π)平滑切入，舒展爬升进入高空深处
export const RIBBON_W = 4.0;

const TAU = Math.PI * 2;
const SIN_I = Math.sin(ORBIT_INC), COS_I = Math.cos(ORBIT_INC);
const SIN_R = Math.sin(ORBIT_ROLL), COS_R = Math.cos(ORBIT_ROLL);

export function groundPoint(th, out) {
  return out.set(Math.cos(th) * GROUND_R, RAIL_Y, Math.sin(th) * GROUND_R);
}

// 宽阔交叉斜轨：前景(z>0, sin>0)低弧从 2027 下方宽阔掠过；远景(z<0, sin<0)高出星环与北极星；左右侧优雅斜切星海
export function orbitPoint(th, out) {
  const x0 = Math.cos(th) * ORBIT_R;
  const y0 = -ORBIT_R * SIN_I * Math.sin(th);
  const z0 = ORBIT_R * COS_I * Math.sin(th);
  return out.set(
    x0 * COS_R - y0 * SIN_R,
    CENTER.y + x0 * SIN_R + y0 * COS_R,
    z0
  );
}

export class StarTrack {
  constructor() {
    const NA = 3600, NO = 1800;
    const a = new Float32Array((NA + 1) * 3);
    const ca = new Float32Array(NA + 1);
    const tmpG = new THREE.Vector3(), tmpO = new THREE.Vector3(), p = new THREE.Vector3();

    const thJ = TAU * U_J;
    const pJoin = orbitPoint(thJ, new THREE.Vector3());

    for (let i = 0; i <= NA; i++) {
      const u = (U_J * i) / NA;
      const th = TAU * u;
      groundPoint(th, tmpG);
      orbitPoint(th, tmpO);

      // 宽半径缓和过渡：在 U_A 前 100% 保持 R=104, Y=0.6 水平圆轨；过栈桥起点后舒展滑升切入高空外轨
      const sRad = smootherstep(U_A + 0.05, U_J, u);
      const sElev = smootherstep(U_A, U_J, u);
      const r = GROUND_R + (ORBIT_R - GROUND_R) * sRad;

      const gx = Math.cos(th) * r;
      const gz = Math.sin(th) * r;
      const mixXZ = smootherstep(U_A + 0.14, U_J, u);

      // 高度始终保持缓坡上升至切入低点 pJoin.y，绝不出现过冲或垂直爬升
      const targetY = RAIL_Y + (pJoin.y - RAIL_Y) * sElev;
      // 在最后 15% 极柔顺地融合外轨切向高程，保证 C2 连续无缝衔接
      const blendO = smootherstep(U_J - 0.18, U_J, u);
      const y = targetY + (tmpO.y - targetY) * blendO;

      p.set(
        gx + (tmpO.x - gx) * mixXZ,
        y,
        gz + (tmpO.z - gz) * mixXZ
      );

      a[i * 3] = p.x; a[i * 3 + 1] = p.y; a[i * 3 + 2] = p.z;
      if (i > 0) {
        ca[i] = ca[i - 1] + Math.hypot(
          p.x - a[(i - 1) * 3],
          p.y - a[(i - 1) * 3 + 1],
          p.z - a[(i - 1) * 3 + 2]
        );
      }
    }

    const o = new Float32Array((NO + 1) * 3);
    const co = new Float32Array(NO + 1);
    for (let i = 0; i <= NO; i++) {
      orbitPoint(thJ + (TAU * i) / NO, p);
      o[i * 3] = p.x; o[i * 3 + 1] = p.y; o[i * 3 + 2] = p.z;
      if (i > 0) {
        co[i] = co[i - 1] + Math.hypot(
          p.x - o[(i - 1) * 3],
          p.y - o[(i - 1) * 3 + 1],
          p.z - o[(i - 1) * 3 + 2]
        );
      }
    }

    this.A = a; this.CA = ca; this.NA = NA;
    this.O = o; this.CO = co; this.NO = NO;
    this.La = ca[NA];
    this.Lo = co[NO];
    this.thJ = thJ;
    // 记录离地弧长（供铁轨溶光与雪花上飘触发）
    const iLift = Math.round((U_A / U_J) * NA);
    this.sLift = ca[iLift];
  }

  _sample(arr, cum, n, s, out) {
    let lo = 0, hi = n;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (cum[mid] <= s) lo = mid; else hi = mid;
    }
    const seg = cum[hi] - cum[lo];
    const t = seg > 1e-6 ? (s - cum[lo]) / seg : 0;
    const i0 = lo * 3, i1 = hi * 3;
    out.set(
      arr[i0] + (arr[i1] - arr[i0]) * t,
      arr[i0 + 1] + (arr[i1 + 1] - arr[i0 + 1]) * t,
      arr[i0 + 2] + (arr[i1 + 2] - arr[i0 + 2]) * t
    );
    return out;
  }

  getPoint(s, out) {
    if (s < 0) {
      // 负弧长沿起点地面圆平滑向后延伸，绝不 clamp(0) 导致车厢挤压折叠
      return groundPoint(s / GROUND_R, out);
    }
    if (s < this.La) {
      return this._sample(this.A, this.CA, this.NA, s, out);
    }
    let s2 = (s - this.La) % this.Lo;
    if (s2 < 0) s2 += this.Lo;
    return this._sample(this.O, this.CO, this.NO, s2, out);
  }

  getTangent(s, out) {
    const a = _t1, b = _t2;
    this.getPoint(s - 0.9, a);
    this.getPoint(s + 0.9, b);
    return out.subVectors(b, a).normalize();
  }

  getUp(s, out) {
    this.getTangent(s, out);
    const d = out.y;
    out.set(-out.x * d, 1 - out.y * d, -out.z * d).normalize();
    return out;
  }
}
const _t1 = new THREE.Vector3(), _t2 = new THREE.Vector3();

// ---------------------------------------------------------------------------
// 轨道网格：地面段实体铁轨质感 → 离地溶解为纤细渐隐的微光星轨
// ---------------------------------------------------------------------------
export function buildRailMesh(track) {
  const pos = [], uv = [], fade = [], idx = [];
  const P = new THREE.Vector3(), T = new THREE.Vector3(), U = new THREE.Vector3(), R = new THREE.Vector3();

  function strip(s0, s1, step, fadeFn) {
    const n = Math.max(2, Math.ceil((s1 - s0) / step));
    const base = pos.length / 3;
    for (let i = 0; i <= n; i++) {
      const s = s0 + ((s1 - s0) * i) / n;
      track.getPoint(s, P);
      track.getTangent(s, T);
      track.getUp(s, U);
      R.crossVectors(T, U).normalize();
      const f = fadeFn(s);
      for (let k = 0; k < 2; k++) {
        const sgn = k === 0 ? -1 : 1;
        pos.push(
          P.x + R.x * sgn * RIBBON_W * 0.5,
          P.y + R.y * sgn * RIBBON_W * 0.5,
          P.z + R.z * sgn * RIBBON_W * 0.5
        );
        uv.push(s * 0.1, k);
        fade.push(f);
      }
      if (i < n) {
        const a = base + i * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
  }
  strip(0, track.La, 0.85, (s) => smootherstep(0, 45, s) * (1 - smootherstep(track.La - 28, track.La, s) * 0.2));
  strip(track.La, track.La + track.Lo, 0.85, () => 1);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('aFade', new THREE.Float32BufferAttribute(fade, 1));
  geo.setIndex(idx);

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uFogDensity: { value: 0.008 },
      uReveal: { value: 0 },
      uAFade: { value: 1 },
      uLaU: { value: track.La * 0.1 },
      uLiftU: { value: track.sLift * 0.1 }
    },
    vertexShader: `
      attribute float aFade;
      varying vec2 vUv; varying float vFade; varying float vDist; varying float vY;
      void main(){
        vUv = uv; vFade = aFade;
        vec4 wp = modelMatrix * vec4(position,1.0);
        vY = wp.y;
        vec4 mv = viewMatrix * wp;
        vDist = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float uTime, uOpacity, uFogDensity, uReveal, uAFade, uLaU, uLiftU;
      varying vec2 vUv; varying float vFade; varying float vDist; varying float vY;
      float hash21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
      void main(){
        float v = vUv.y;
        float c = abs(v - 0.5) * 2.0;
        float edge = smoothstep(1.0, 0.72, c);
        float mist = pow(max(1e-4, 1.0 - c), 1.9);
        // 双轨光丝 + 地面段隐约枕木感，离地后溶解成纯粹流动星丝
        float isAir = smoothstep(uLiftU - 1.5, uLiftU + 4.5, vUv.x);
        float ties = (1.0 - isAir) * smoothstep(0.35, 0.0, abs(fract(vUv.x * 3.2) - 0.5)) * smoothstep(0.65, 0.2, c) * 0.08;
        float d1 = abs(v - 0.28), d2 = abs(v - 0.72);
        float silk = smoothstep(0.048, 0.0, d1) + smoothstep(0.048, 0.0, d2);
        float pulse = pow(max(1e-4, sin(vUv.x * 0.36 - uTime * 1.4)), 10.0);
        // 沿轨星尘颗粒
        vec2 gp = vec2(vUv.x * 22.0 - uTime * 0.6, v * 8.0);
        vec2 gi = floor(gp), gf = fract(gp) - 0.5;
        float h1 = hash21(gi);
        vec2 jit = (vec2(hash21(gi+1.7), hash21(gi+9.3)) - 0.5) * 0.62;
        float grain = smoothstep(0.20, 0.0, length(gf - jit)) * step(0.45, h1);
        float tw = 0.45 + 0.55 * sin(uTime * (1.1 + h1 * 2.6) + h1 * 40.0);
        float streak = pow(max(1e-4, sin(vUv.x * 2.2 - uTime * 2.1 + sin(v * 6.0) * 0.7)), 22.0) * smoothstep(0.10, 0.0, c);
        vec3 cold = vec3(0.58, 0.84, 1.0);
        vec3 warm = vec3(1.00, 0.86, 0.64);
        vec3 pink = vec3(0.95, 0.70, 0.92);
        vec3 col = mix(cold, warm, pulse * 0.62 + (1.0 - isAir) * 0.25);
        col = mix(col, pink, smoothstep(0.55, 1.0, h1) * 0.38 * isAir);
        // 离地瞬间增强一次微光过渡 (用乘法代替 pow(x,2.0) 杜绝真机 GPU NaN)
        float lg = (vUv.x - uLiftU) * 0.35;
        float liftGlow = exp(-lg * lg) * 0.14;
        float a = mist * 0.042 + ties + silk * 0.135 * (0.58 + 0.42 * sin(vUv.x * 1.2 - uTime * 1.8))
          + grain * tw * (0.24 + 0.14 * isAir) + streak * 0.22 + silk * pulse * 0.18 + liftGlow;
        float fd = vDist * uFogDensity;
        float fog = 1.0 - exp(-fd * fd);
        float sky = mix(1.0, 0.34, smoothstep(16.0, 165.0, vY));
        a *= edge * vFade * uOpacity * (1.0 - fog * 0.85) * sky;
        a *= 1.0 - smoothstep(uReveal - 20.0, uReveal + 5.0, vUv.x * 10.0);
        a *= mix(1.0, uAFade, step(vUv.x, uLaU));
        gl_FragColor = vec4(col, clamp(a, 0.0, 1.0));
      }`
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  return mesh;
}

// ---------------------------------------------------------------------------
// 星尘之路：沿轨道弥散的微光星尘粒子
// ---------------------------------------------------------------------------
export function buildRailDust(track, count = 2800) {
  const P = new THREE.Vector3(), T = new THREE.Vector3(), U = new THREE.Vector3(), R = new THREE.Vector3();
  const pos = new Float32Array(count * 3), seed = new Float32Array(count * 4), isA = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const u = Math.random();
    const s = u < 0.62 ? Math.pow(Math.random(), 0.85) * track.La : track.La + Math.random() * track.Lo;
    isA[i] = s < track.La ? 1 : 0;
    track.getPoint(s, P);
    track.getTangent(s, T);
    track.getUp(s, U);
    R.crossVectors(T, U).normalize();
    const off = (Math.random() + Math.random() + Math.random() - 1.5) * 4.2;
    const h = (Math.random() - 0.35) * 2.2;
    pos[i * 3] = P.x + R.x * off + U.x * h;
    pos[i * 3 + 1] = P.y + R.y * off + U.y * h;
    pos[i * 3 + 2] = P.z + R.z * off + U.z * h;
    seed[i * 4] = Math.random();
    seed[i * 4 + 1] = Math.random();
    seed[i * 4 + 2] = Math.random();
    seed[i * 4 + 3] = Math.random();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
  geo.setAttribute('aIsA', new THREE.BufferAttribute(isA, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false,
    uniforms: {
      uTime: { value: 0 }, uScale: { value: 600 }, uOpacity: { value: 1 },
      uFogDensity: { value: 0.008 }, uAFade: { value: 1 }
    },
    vertexShader: `attribute vec4 aSeed; attribute float aIsA; uniform float uTime, uScale, uFogDensity, uAFade;
      varying float vA; varying vec3 vC;
      void main(){
        vec3 p = position;
        p.x += sin(uTime*0.42 + aSeed.x*30.0)*0.55;
        p.y += sin(uTime*0.36 + aSeed.y*30.0)*0.45 + uTime*0.04*(aSeed.z - 0.3);
        p.z += cos(uTime*0.38 + aSeed.z*30.0)*0.55;
        vec4 mv = modelViewMatrix * vec4(p,1.0);
        gl_Position = projectionMatrix * mv;
        float d = max(1.0, -mv.z);
        gl_PointSize = clamp((0.08 + aSeed.w*0.20) * uScale / d, 1.0, 9.0);
        float tw = 0.42 + 0.58*sin(uTime*(0.7 + aSeed.w*1.9) + aSeed.x*50.0);
        float fd = d * uFogDensity;
        float fog = 1.0 - exp(-fd * fd);
        float sky = mix(1.0, 0.34, smoothstep(16.0, 165.0, p.y));
        vA = (0.055 + 0.12*aSeed.w) * tw * (1.0 - fog*0.85) * sky * mix(1.0, uAFade, aIsA);
        vC = mix(vec3(0.62,0.84,1.0), vec3(0.98,0.86,0.66), step(0.50, aSeed.y));
        vC = mix(vC, vec3(0.94,0.72,0.92), step(0.84, aSeed.z));
      }`,
    fragmentShader: `varying float vA; varying vec3 vC; uniform float uOpacity;
      void main(){
        float d = length(gl_PointCoord - 0.5);
        if (d >= 0.5) discard;
        float a = pow(max(1e-4, 1.0 - d*2.0), 2.3) * clamp(vA * 1.45, 0.0, 0.45) * uOpacity;
        gl_FragColor = vec4(vC, a);
      }`
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.renderOrder = 4;
  return pts;
}
