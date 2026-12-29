// 世界：360° 梦幻银河星海 / 真实满月 / 高空丝绸极光 / 风雕冰晶雪原 / 暮色冰川雪山 / 覆雪松林 / 非对称双旋臂星云光环 + 3D 陶瓷光珠散开引擎 / 极细 Didone 2027 / 覆雪暮雪站
import * as THREE from 'three';
import { applyMaterials } from './assets.js';
import { CENTER } from './track.js';
import { buildPineTexture, buildGlowTexture } from './paint.js';
import { fbm2, rand, smoothstep, dampAngle } from './util.js';

export const FOG_COLOR = 0x11182c;
export const FOG_DENSITY = 0.0072;

const TAU = Math.PI * 2;

const NOISE_GLSL = `
float hash21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float hash31(vec3 p){ p = fract(p*0.1031); p += dot(p, p.yzx+33.33); return fract((p.x+p.y)*p.z); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x), mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ s+=a*vnoise(p); p=p*2.02+7.1; a*=0.5; } return s; }
`;

// 将 0..1 色相滑块转为柔和的冰蓝 / 樱粉调色组 (供星云、银河、光珠联动)
// V5：克制色板——蓝系收成冰白、粉系收成香槟玫金，色相滑块仍生效但不再出现高饱和粉紫
export function computePaletteColors(blueHue = 0.56, pinkHue = 0.89) {
  const gold = new THREE.Color(0xffdba0);
  const bDark = new THREE.Color().setHSL(blueHue, 0.44, 0.52);
  const bLight = new THREE.Color().setHSL(blueHue - 0.02, 0.50, 0.85);
  const pDark = new THREE.Color().setHSL(pinkHue, 0.32, 0.64).lerp(gold, 0.45);
  const pLight = new THREE.Color().setHSL(pinkHue - 0.02, 0.38, 0.84).lerp(gold, 0.35);
  return { bDark, bLight, pDark, pLight, gold };
}

// ---------------------------------------------------------------------------
// 1. 360° 深邃璀璨银河星海 (冷冰蓝 + 浅樱粉紫银河星云 + 暗尘带 + 三级星芒繁星)
// ---------------------------------------------------------------------------
export function buildSky() {
  const geo = new THREE.SphereGeometry(760, 48, 32);
  const pal = computePaletteColors();
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    fog: false,
    toneMapped: false,
    uniforms: {
      uTime: { value: 0 },
      uCosmicMix: { value: 0 },
      uBlueTint: { value: pal.bLight.clone() },
      uPinkTint: { value: pal.pLight.clone() }
    },
    vertexShader: `varying vec3 vDir;
      void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `precision highp float;
      uniform float uTime, uCosmicMix;
      uniform vec3 uBlueTint, uPinkTint;
      varying vec3 vDir;
      ${NOISE_GLSL}
      void main(){
        vec3 d = normalize(vDir);
        float h = d.y;
        float cm = uCosmicMix;

        // V3 深邃蓝宝石冬夜基底 (拉开星海与彩墨银河的通透明暗对比，告别发灰紫雾)
        vec3 zen = mix(vec3(0.012, 0.020, 0.050), vec3(0.008, 0.014, 0.038), cm);
        vec3 mid = mix(vec3(0.028, 0.040, 0.088), vec3(0.018, 0.029, 0.072), cm);
        vec3 hor = mix(vec3(0.058, 0.064, 0.112), vec3(0.030, 0.034, 0.078), cm);
        vec3 col = mix(hor, mid, smoothstep(-0.06, 0.24, h));
        col = mix(col, zen, smoothstep(0.18, 0.82, h));

        vec3 deepBelow = mix(vec3(0.026, 0.034, 0.068), vec3(0.011, 0.018, 0.044), cm);
        col = mix(col, deepBelow, smoothstep(0.06, -0.26, h));

        // 宽广梦幻彩墨银河主带 (斜贯画面中景，彻底消除中部黑带断层：冰蓝主脉 + 樱粉薰衣草云纱 + 暖香槟星核)
        vec3 ax = normalize(vec3(0.42, 0.36, -0.83));
        float mwd = dot(d, ax);
        float m1 = mwd * 1.72;
        float mw = exp(-m1 * m1);
        float mwn = fbm(d.xz * 2.5 + d.y * 2.1 + vec2(1.4, -0.8));
        float mwn2 = fbm(d.xz * 5.2 - d.y * 2.7 + 4.3);
        float mwn3 = fbm(d.xz * 8.8 + d.y * 3.8 + 11.7);
        float dustLane = smoothstep(0.38, 0.76, fbm(d.xz * 4.0 + d.y * 3.0 + 8.1));
        float skyMask = mix(smoothstep(-0.04, 0.20, h), 1.0, cm);

        vec3 mwBlue = mix(vec3(0.34, 0.68, 1.0), uBlueTint, 0.54);
        vec3 mwPink = mix(vec3(0.98, 0.56, 0.90), uPinkTint, 0.56);
        vec3 mwViolet = vec3(0.38, 0.44, 0.82);

        col += (0.28 + 0.72 * cm) * mw * (0.115 + 0.310 * mwn) * (1.0 - 0.42 * dustLane) * mwBlue * skyMask;

        float m2 = mwd * 2.55;
        col += (0.24 + 0.76 * cm) * exp(-m2 * m2) * (0.082 + 0.255 * mwn2) * mwPink * skyMask * 0.55;

        // 银河核心暖香槟金与柔粉星尘云团
        float m3 = mwd * 3.8;
        col += cm * exp(-m3 * m3) * smoothstep(0.38, 0.82, mwn3) * vec3(1.0, 0.89, 0.70) * 0.175 * skyMask;

        // 副星云云脉 (交织成梦幻浪漫的 360° 粉蓝星河底色)
        vec3 ax2 = normalize(vec3(-0.72, 0.28, 0.63));
        float mwd2 = dot(d, ax2) * 2.15;
        float mwSub = exp(-mwd2 * mwd2);
        float subN = fbm(d.xz * 3.1 - d.y * 2.3 + vec2(-3.2, 5.1));
        col += cm * mwSub * (0.042 + 0.145 * subN) * mix(mwViolet, mwPink, subN) * skyMask;

        // 360° 深空柔和星云水彩晕染
        float nb = fbm(d.xz * 1.35 + vec2(d.y * 1.5, 2.8) + uTime * 0.0025);
        float nb2 = fbm(d.xz * 2.6 - vec2(d.y * 1.1, 6.9));
        float neb = smoothstep(0.36, 0.86, nb) * (0.50 + 0.50 * nb2);
        vec3 nebc = mix(mwBlue * 0.78, mwPink * 0.84, smoothstep(0.30, 0.74, nb2));
        col += cm * neb * nebc * 0.155 * skyMask;

        // 三级星等繁星 (无 Bloom 管线下保证清澈晶亮、带星芒呼吸)
        float starMask1 = mix(smoothstep(-0.02, 0.15, h), 1.0, cm);
        float starMask2 = mix(smoothstep(0.0, 0.18, h), 1.0, cm);
        float starMask3 = mix(smoothstep(0.04, 0.28, h), 1.0, cm);

        vec3 p1 = d * 280.0; vec3 ip1 = floor(p1); vec3 fp1 = fract(p1) - 0.5;
        float r1 = hash31(ip1);
        float s1 = smoothstep(0.26, 0.0, length(fp1)) * step(0.968, r1);
        float tw1 = 0.62 + 0.38 * sin(uTime * (1.2 + fract(r1 * 23.0) * 1.8) + r1 * 80.0);
        col += (0.35 + 0.65 * cm) * s1 * tw1 * vec3(0.86, 0.93, 1.0) * 0.82 * starMask1;

        vec3 p2 = d * 140.0; vec3 ip2 = floor(p2); vec3 fp2 = fract(p2) - 0.5;
        float r2 = hash31(ip2 + 19.3);
        float s2 = smoothstep(0.24, 0.0, length(fp2)) * step(0.985, r2);
        float tw2 = 0.60 + 0.40 * sin(uTime * (0.9 + fract(r2 * 17.0) * 1.6) + r2 * 65.0);
        vec3 sc2 = mix(vec3(0.78, 0.91, 1.0), vec3(1.0, 0.89, 0.72), step(0.62, fract(r2 * 41.0)));
        sc2 = mix(sc2, vec3(0.98, 0.76, 0.94), step(0.84, fract(r2 * 73.0)));
        col += (0.42 + 0.58 * cm) * s2 * tw2 * sc2 * 1.15 * starMask2;

        // 亮星 + 锐利柔和十字星芒
        vec3 p3 = d * 68.0; vec3 ip3 = floor(p3); vec3 fp3 = fract(p3) - 0.5;
        float r3 = hash31(ip3 + 47.7);
        float isBright = step(0.9935, r3);
        float d3 = length(fp3);
        float core3 = exp(-d3 * d3 * 88.0);
        float halo3 = exp(-d3 * d3 * 16.0) * 0.32;
        float cross3 = exp(-abs(fp3.x) * 34.0) * exp(-abs(fp3.y) * 5.2) + exp(-abs(fp3.y) * 34.0) * exp(-abs(fp3.x) * 5.2);
        float tw3 = 0.70 + 0.30 * sin(uTime * 1.4 + r3 * 110.0);
        vec3 sc3 = mix(vec3(0.86, 0.95, 1.0), vec3(1.0, 0.92, 0.78), step(0.50, fract(r3 * 29.0)));
        sc3 = mix(sc3, vec3(1.0, 0.82, 0.96), step(0.82, fract(r3 * 59.0)));
        col += (0.35 + 0.65 * cm) * isBright * (core3 * 1.45 + halo3 + cross3 * 0.56) * tw3 * sc3 * starMask3;

        gl_FragColor = vec4(col, 1.0);
      }`
  });
  const m = new THREE.Mesh(geo, mat);
  m.renderOrder = -10;
  m.frustumCulled = false;
  return m;
}

// ---------------------------------------------------------------------------
// 2. 无贴纸感空灵冬夜弯月 (Additive 清辉峨眉新月 + 极淡冰蓝地球反照轮廓，暗部 100% 通透融入星空，绝无灰色圆球贴纸感)
// ---------------------------------------------------------------------------
export function buildMoon() {
  const group = new THREE.Group();
  group.name = 'Moon';

  const discMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
    toneMapped: false,
    uniforms: { uOpacity: { value: 1 }, uTime: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `precision highp float;
      uniform float uOpacity, uTime; varying vec2 vUv;
      ${NOISE_GLSL}
      void main(){
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        // 外围柔和月华光晕 + 月轮本体一体绘制，边缘完全无硬切
        float outerGlow = exp(-r * r * 3.2) * 0.22 + exp(-max(0.0, r - 0.56) * 6.5) * 0.14;
        float disc = smoothstep(0.58, 0.545, r);

        vec2 q = p / 0.565;
        float qr = length(q);
        float z = sqrt(max(1e-4, 1.0 - min(1.0, qr * qr)));
        vec3 n = vec3(q.x, q.y, z);
        // 优雅斜挂峨眉-上弦新月相位
        vec3 lightDir = normalize(vec3(-0.78, 0.36, -0.51));
        float ndl = dot(n, lightDir);
        float crescent = smoothstep(-0.04, 0.32, ndl);
        float terminator = smoothstep(-0.08, 0.14, ndl) * (1.0 - smoothstep(0.14, 0.55, ndl));

        float maria = fbm(q * 2.6 + vec2(3.1, 1.7));
        float albedo = 0.96 - 0.16 * smoothstep(0.38, 0.78, maria);
        float rimEarth = pow(max(1e-4, min(1.0, qr)), 7.0) * smoothstep(0.58, 0.54, r) * (1.0 - crescent) * 0.038;

        vec3 ivory = vec3(1.00, 0.96, 0.88);
        vec3 iceRim = vec3(0.54, 0.78, 1.00);
        vec3 moonBody = disc * (crescent * albedo * mix(ivory, vec3(1.0, 0.99, 0.96), crescent) * 1.15
          + terminator * crescent * vec3(0.76, 0.88, 1.0) * 0.16) + rimEarth * iceRim;
        vec3 glowCol = mix(vec3(0.58, 0.80, 1.0), ivory, 0.55) * outerGlow * (0.65 + 0.35 * smoothstep(-0.4, 0.6, -p.x + p.y * 0.4));
        // 梦幻冰晶 22° 月华细环（清冷冰蓝，呼应雪夜童话感）
        float iceRing = exp(-pow((r - 0.84) / 0.055, 2.0)) * 0.095 * (1.0 - smoothstep(0.92, 1.0, r));
        glowCol += vec3(0.64, 0.86, 1.0) * iceRing;

        vec3 col = (moonBody + glowCol) * uOpacity;
        if ( dot(col, vec3(1.0)) < 0.003 ) discard;
        gl_FragColor = vec4(col, 1.0);
      }`
  });
  const disc = new THREE.Mesh(new THREE.PlaneGeometry(42, 42), discMat);
  disc.renderOrder = -8;
  group.add(disc);

  const haloTex = new THREE.CanvasTexture(buildGlowTexture(256, 'rgba(255,244,220,0.30)', 'rgba(146,202,255,0.08)'));
  const haloMat = new THREE.SpriteMaterial({
    map: haloTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.44, fog: false, toneMapped: false
  });
  const halo = new THREE.Sprite(haloMat);
  halo.scale.set(68, 68, 1);
  halo.renderOrder = -9;
  group.add(halo);

  group.position.set(-188, 214, -355);

  return {
    group,
    update(camera, opacity, scale = 1, t = 0) {
      group.visible = opacity > 0.01;
      discMat.uniforms.uOpacity.value = opacity;
      discMat.uniforms.uTime.value = t;
      haloMat.opacity = 0.44 * opacity;
      group.scale.setScalar(scale);
      if (camera) disc.quaternion.copy(camera.quaternion);
    }
  };
}

// ---------------------------------------------------------------------------
// 3. 三重纵深丝绸极光帷幕 (舒展环抱星空上中景，与中央星穹圣殿形成梦幻画框构图)
// ---------------------------------------------------------------------------
export function buildAurora() {
  const group = new THREE.Group();
  group.name = 'Aurora';
  const mats = [];

  const configs = [
    { r: 440, y: 204, h: 138, arc: Math.PI * 0.90, a0: -Math.PI * 0.48, phase: 0.3, op: 0.44 },
    { r: 500, y: 232, h: 144, arc: Math.PI * 0.82, a0: -Math.PI * 0.58, phase: 2.7, op: 0.34 },
    { r: 388, y: 182, h: 112, arc: Math.PI * 0.68, a0: -Math.PI * 0.24, phase: 5.1, op: 0.24 }
  ];

  for (const cfg of configs) {
    const segU = 120, segV = 22;
    const pos = [], uv = [], idx = [];
    for (let j = 0; j <= segV; j++) {
      const v = j / segV;
      for (let i = 0; i <= segU; i++) {
        const u = i / segU;
        const ang = cfg.a0 + (u - 0.5) * cfg.arc;
        const waveR = Math.sin(u * Math.PI * 3.4 + cfg.phase) * 32 + Math.cos(u * Math.PI * 6.0 - cfg.phase) * 14;
        const rad = cfg.r + waveR + v * 12;
        const x = Math.cos(ang) * rad;
        const z = Math.sin(ang) * rad;
        const y = cfg.y + (v - 0.25) * cfg.h + Math.sin(u * Math.PI * 2.6 + cfg.phase) * 12;
        pos.push(x, y, z);
        uv.push(u, v);
      }
    }
    const row = segU + 1;
    for (let j = 0; j < segV; j++) {
      for (let i = 0; i < segU; i++) {
        const a = j * row + i, b = a + 1, d = a + row, e = d + 1;
        idx.push(a, d, b, b, d, e);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      fog: false,
      toneMapped: false,
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0 },
        uBaseOp: { value: cfg.op },
        uPhase: { value: cfg.phase },
        uBoost: { value: 0 }
      },
      vertexShader: `
        uniform float uTime, uPhase;
        varying vec2 vUv;
        void main(){
          vUv = uv;
          vec3 p = position;
          float sway = sin(uv.x * 9.0 + uTime * 0.26 + uPhase) * 5.6 + cos(uv.x * 16.0 - uTime * 0.19 + uPhase * 2.0) * 2.8;
          p.x += sway * (0.25 + uv.y * 0.75);
          p.z += cos(uv.x * 7.5 + uTime * 0.22 + uPhase) * 5.2;
          p.y += sin(uv.x * 5.2 - uTime * 0.17 + uPhase) * 4.0 + sin(uv.x * 11.0 + uPhase * 1.7) * 1.6 * uv.y;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `precision highp float;
        uniform float uTime, uOpacity, uBaseOp, uPhase, uBoost;
        varying vec2 vUv;
        ${NOISE_GLSL}
        void main(){
          float u = vUv.x, v = vUv.y;
          float endMask = pow(max(1e-4, smoothstep(0.0, 0.20, u) * smoothstep(1.0, 0.76, u)), 0.84);
          float t = uTime * (0.045 + uBoost * 0.03);

          float flow = fbm(vec2(u * 5.0 - t * 0.52 + uPhase, v * 0.62 + uPhase * 0.37));
          float veilPatch = mix(0.62, 1.0, smoothstep(0.25, 0.75, fbm(vec2(u * 3.3 - t * 0.34 + uPhase * 2.3, 4.7 + uPhase * 0.17))));
          float vv = clamp(v + (flow - 0.5) * 0.22 + 0.08 * sin(u * 9.0 + uPhase), 0.0, 1.0);
          // 柔和羽化下缘，绝不在画面中部切出生硬水平断层
          float botSharp = smoothstep(0.0, 0.24, vv);
          float topFade = pow(max(1e-4, 1.0 - vv), 1.25);
          float fFoot = (vv - 0.20) / 0.13;
          float foot = exp(-fFoot * fFoot);

          // 纵向丝绸光帘
          float rayU = u * 38.0 + flow * 7.5 + sin(u * 17.0 + uTime * 0.13 + uPhase) * 1.1;
          float r1 = fbm(vec2(rayU, vv * 0.55 - t * 0.30 + uPhase * 3.1));
          float r2 = fbm(vec2(rayU * 2.15 + 13.0, vv * 0.34 + t * 0.22));
          float rays = smoothstep(0.24, 0.75, r1 * 0.68 + r2 * 0.32);
          float fineN = fbm(vec2(rayU * 2.5, vv * 1.1 + 1.7));
          float fine = pow(max(1e-4, 1.0 - abs(fineN - 0.5) * 2.05), 2.4);
          float fFringe = (vv - 0.56 - (flow - 0.5) * 0.14) / 0.14;
          float fringe = exp(-fFringe * fFringe);
          float shimmer = 0.86 + 0.14 * sin(u * 11.0 + t * 2.0 + flow * 6.0);

          // 冰青蓝 → 月华蓝 → 梦幻樱粉 → 薰衣草紫 → 珍珠香槟，温柔浪漫无刺眼绿边
          vec3 cTeal = vec3(0.36, 0.88, 0.96);
          vec3 cBlue = vec3(0.48, 0.72, 1.00);
          vec3 cRose = vec3(0.99, 0.62, 0.89);
          vec3 cViolet = vec3(0.68, 0.50, 0.98);
          vec3 cPearl = vec3(1.0, 0.88, 0.76);
          vec3 col = mix(cTeal, cBlue, smoothstep(0.06, 0.34, vv));
          col = mix(col, cRose, smoothstep(0.28, 0.66, vv + (flow - 0.5) * 0.18));
          col = mix(col, cViolet, smoothstep(0.58, 0.92, vv));
          col = mix(col, cPearl, clamp(uBoost * 0.24 + smoothstep(0.78, 0.98, vv) * 0.14 + fringe * 0.12, 0.0, 0.6));
          col *= 0.82 + 0.34 * rays + 0.18 * flow;

          float body = topFade * (0.46 * (0.35 + 0.65 * rays) + 0.22 * fine * rays);
          float a = endMask * veilPatch * botSharp * (foot * (0.20 + 0.30 * rays) + body + fringe * topFade * 0.13)
            * shimmer * uBaseOp * (1.0 + uBoost * 0.70) * uOpacity;
          gl_FragColor = vec4(col, clamp(a, 0.0, 0.64));
        }`
    });
    mats.push(mat);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = -6;
    group.add(mesh);
  }

  return {
    group,
    update(t, opacity, boost = 0) {
      group.visible = opacity > 0.005;
      for (const m of mats) {
        m.uniforms.uTime.value = t;
        m.uniforms.uOpacity.value = opacity;
        m.uniforms.uBoost.value = boost;
      }
    }
  };
}

// ---------------------------------------------------------------------------
// 4. 风雕冰晶雪原 (融合 A_Winter_Wish 风纹微法线 + 细腻雪晶闪烁 + 暖琥珀站台光池)
// ---------------------------------------------------------------------------
export function buildGround() {
  const geo = new THREE.PlaneGeometry(2200, 2200, 1, 1);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    fog: true,
    transparent: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uTime: { value: 0 },
      uTrainPos: { value: new THREE.Vector3(0, 0, 0) },
      uTrainDir: { value: new THREE.Vector3(1, 0, 0) },
      uStationPos: { value: new THREE.Vector3(0, 0, 0) },
      uStationDir: { value: new THREE.Vector3(1, 0, 0) },
      uTrainGlow: { value: 0 },
      uPool: { value: 1 },
      uLand: { value: 1 },
      uAlpha: { value: 1 }
    }]),
    vertexShader: `varying vec3 vWorld;
      #include <fog_pars_vertex>
      void main(){
        vec4 wp = modelMatrix * vec4(position,1.0);
        vWorld = wp.xyz;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `precision highp float;
      uniform float uTime, uTrainGlow, uPool, uLand, uAlpha;
      uniform vec3 uTrainPos, uTrainDir, uStationPos, uStationDir;
      varying vec3 vWorld;
      #include <fog_pars_fragment>
      ${NOISE_GLSL}
      float ell(vec2 d, vec2 dir, float sa, float sc){
        float a = dot(d, dir), c = dot(d, vec2(-dir.y, dir.x));
        return exp(-(a*a/(2.0*sa*sa) + c*c/(2.0*sc*sc)));
      }
      void main(){
        if (uAlpha < 0.005) discard;
        vec2 p = vWorld.xz;

        // 风雕雪壳肌理 (宽雪垄 + 中频雪粒 + 风蚀细纹)
        float broad = fbm(p * 0.026);
        float gran = fbm(p * 0.14 + 11.3);
        float wind = sin(p.x * 0.11 + p.y * 0.34 + broad * 7.2 + gran * 0.9) * (0.58 + 0.42 * broad);
        float e = 0.52;
        float h0 = broad * 0.72 + gran * 0.28 + wind * 0.08;
        float hx = fbm((p + vec2(e, 0.0)) * 0.026) * 0.72 + fbm((p + vec2(e, 0.0)) * 0.14 + 11.3) * 0.28;
        float hz = fbm((p + vec2(0.0, e)) * 0.026) * 0.72 + fbm((p + vec2(0.0, e)) * 0.14 + 11.3) * 0.28;
        vec3 nrm = normalize(vec3((h0 - hx) * 6.2, 1.0, (h0 - hz) * 6.2));

        vec3 V = normalize(cameraPosition - vWorld);
        vec3 L = normalize(vec3(-0.42, 0.58, -0.70));
        float ndl = clamp(dot(nrm, L), 0.0, 1.0);
        float f1 = 1.0 - clamp(dot(nrm, V), 0.0, 1.0);
        float fres = f1 * f1 * f1;
        float spec = pow(max(dot(reflect(-L, nrm), V), 1e-4), 40.0);

        // 清透梦幻月光粉雪调 (深谷靛蓝 → 迎月银蓝粉雪 + 极光冰青轻拂，不偏厚重暖橙)
        vec3 troughCol = vec3(0.068, 0.110, 0.200);
        vec3 powderCol = vec3(0.205, 0.285, 0.430);
        vec3 base = mix(troughCol, powderCol, clamp(broad * 0.58 + gran * 0.34 + wind * 0.11, 0.0, 1.0));
        vec3 col = base * (0.68 + 0.72 * ndl);
        col += vec3(0.14, 0.22, 0.36) * fres * 0.62;
        col += vec3(0.36, 0.48, 0.68) * spec * 0.54;
        // 极淡的极光银蓝天光波纹漫过雪垄
        float aurSheen = (0.5 + 0.5 * sin(p.x * 0.028 + p.y * 0.018 + uTime * 0.32 + broad * 4.0)) * smoothstep(0.2, 0.85, ndl);
        col += vec3(0.05, 0.12, 0.22) * aurSheen * 0.42;

        // 车站月华与列车拱窗柔光倒影（保持克制冰白香槟调，不把雪地染橙）
        vec2 sd = normalize(uStationDir.xz + vec2(1e-4));
        vec2 ds2 = p - uStationPos.xz;
        float stPool = ell(ds2, sd, 38.0, 9.5);
        col += stPool * vec3(0.26, 0.26, 0.28) * 0.44;

        float low = smoothstep(22.0, 2.0, uTrainPos.y);
        vec2 td = normalize(uTrainDir.xz + vec2(1e-4));
        vec2 dpTr = p - uTrainPos.xz;
        float alongT = dot(dpTr, td);
        float crossT = dot(dpTr, vec2(-td.y, td.x));
        float trPool = ell(dpTr, td, 28.0, 5.2) * uTrainGlow * low;
        // 沿车厢拱窗节奏折射在雪面上的柔和微光格栅
        float winRipple = 0.68 + 0.32 * sin(alongT * 2.8) * exp(-crossT * crossT * 0.06);
        col += trPool * winRipple * vec3(0.34, 0.29, 0.22) * 0.46;

        // 梦幻钻石雪晶微闪（高密度冷月银蓝 + 珍珠白视角细闪）
        vec2 g = p * 3.1; vec2 gi = floor(g); vec2 gf = fract(g) - 0.5;
        float hh = hash21(gi);
        vec2 jit = (vec2(hash21(gi + 3.1), hash21(gi + 7.7)) - 0.5) * 0.52;
        float dotm = smoothstep(0.24, 0.0, length(gf + jit));
        float vShimmer = dot(V.xz, vec2(cos(hh * 31.4), sin(hh * 31.4)));
        float tw = pow(max(1e-4, sin(uTime * 1.85 + hh * 62.8 + vShimmer * 3.2)), 10.0);
        float glowBoost = 0.65 + 1.9 * stPool + 1.6 * trPool;
        col += step(0.958, hh) * dotm * tw * mix(vec3(0.72, 0.90, 1.0), vec3(1.0, 0.95, 0.86), trPool * 0.75) * glowBoost;

        vec2 g2 = p * 1.15; vec2 gi2 = floor(g2); vec2 gf2 = fract(g2) - 0.5;
        float hh2 = hash21(gi2 + 5.3);
        vec2 jit2 = (vec2(hash21(gi2 + 13.1), hash21(gi2 + 21.7)) - 0.5) * 0.5;
        float dot2 = smoothstep(0.22, 0.0, length(gf2 + jit2));
        float tw2 = pow(max(1e-4, sin(uTime * 1.05 + hh2 * 50.0)), 8.0);
        col += step(0.952, hh2) * dot2 * tw2 * vec3(0.64, 0.84, 1.00) * (0.48 + 1.5 * stPool);

        col *= mix(0.22, 1.0, uLand);
        float radialFade = smoothstep(920.0, 360.0, length(p));
        gl_FragColor = vec4(col, uAlpha * radialFade);
        #include <fog_fragment>
      }`
  });
  const m = new THREE.Mesh(geo, mat);
  m.frustumCulled = false;
  return m;
}

// ---------------------------------------------------------------------------
// 5. 三层暮色冰川雪山 (远淡紫蓝雾化 + 山脊积雪线)
// ---------------------------------------------------------------------------
export function buildMountains() {
  const segs = 440, rings = 52;
  const pos = [], col = [], idx = [];
  const cRock = new THREE.Color(0x0d162c);
  const cSnow = new THREE.Color(0x526fa4);
  const cCrest = new THREE.Color(0x84a4d8);
  const cFar = new THREE.Color(0x283254);
  const c = new THREE.Color();
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    const r = 154 + Math.pow(t, 1.25) * 560;
    for (let j = 0; j <= segs; j++) {
      const a = (j / segs) * TAU;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      const ridge1 = fbm2(Math.cos(a) * 3.4 + 5, Math.sin(a) * 3.4 + 9, 5);
      const ridge2 = fbm2(Math.cos(a) * 6.2 + 12, Math.sin(a) * 6.2 + 3, 4);
      const peaks = Math.pow(Math.abs(Math.sin(a * 6.5 + ridge1 * 3.0)), 1.55);
      const env = smoothstep(0.02, 0.45, t) * (1 - smoothstep(0.84, 1.0, t) * 0.48);
      const h = env * (Math.pow(ridge1, 1.3) * 52 + peaks * 22 + ridge2 * 16) * (0.50 + 0.58 * t);
      pos.push(x, Math.max(0, h) - 2.2, z);
      const snowLine = smoothstep(8, 36, h);
      const moonFace = 0.5 + 0.5 * Math.cos(a + 2.2);
      c.copy(cRock)
        .lerp(cSnow, snowLine * 0.82)
        .lerp(cCrest, smoothstep(26, 56, h) * moonFace * 0.52)
        .lerp(cFar, Math.pow(t, 1.45) * 0.62);
      col.push(c.r, c.g, c.b);
    }
  }
  const row = segs + 1;
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < segs; j++) {
      const a = i * row + j, b = a + 1, d = a + row, e = d + 1;
      idx.push(a, d, b, b, d, e);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: true, side: THREE.DoubleSide, transparent: true });
  const m = new THREE.Mesh(geo, mat);
  m.frustumCulled = false;
  return m;
}

// ---------------------------------------------------------------------------
// 6. 真 3D 覆雪阿尔卑斯云杉林 (Blender 5.2 五层荷叶积雪云杉 GEO_Pine 实例化，彻底告别 2D 纸片树!)
// ---------------------------------------------------------------------------
export function buildPines(assets, mats, track, sStation, avoidPts = []) {
  const group = new THREE.Group();
  group.name = 'Pines3D';

  const pineMats = [];
  const subParts = [];
  if (assets && assets.GEO_Pine) {
    assets.GEO_Pine.updateMatrixWorld(true);
    const rootInv = new THREE.Matrix4().copy(assets.GEO_Pine.matrixWorld).invert();
    assets.GEO_Pine.traverse((o) => {
      if (!o.isMesh) return;
      const g = o.geometry.clone();
      const rel = new THREE.Matrix4().multiplyMatrices(rootInv, o.matrixWorld);
      g.applyMatrix4(rel);
      const srcMat = mats[o.material && o.material.name] || mats.MAT_PineLeaf;
      const m = srcMat.clone();
      m.transparent = true;
      m.fog = true;
      pineMats.push(m);
      subParts.push({ geo: g, mat: m });
    });
  }

  // 采样整段低空与高架桥轨道，以及整座 86m 弧形暮雪总站包络带，确保零穿模
  const trackPts = [];
  const stationZone = [];
  const P = new THREE.Vector3(), T = new THREE.Vector3(), U = new THREE.Vector3(), R = new THREE.Vector3();
  for (let s = Math.max(0, sStation - 75); s < track.La; s += 4.5) {
    track.getPoint(s, P);
    if (P.y < 36) trackPts.push(P.x, P.z);
  }
  for (let ds = -48; ds <= 48; ds += 4.0) {
    track.getPoint(sStation + ds, P);
    track.getTangent(sStation + ds, T);
    track.getUp(sStation + ds, U);
    R.crossVectors(T, U).normalize();
    // 站房背侧 (-R 0..24m) 与站前摄影机走廊 (+R 0..38m) 全面净空
    for (const rOff of [-20, -12, -4, 4, 14, 24, 34]) {
      stationZone.push(P.x + R.x * rOff, P.z + R.z * rOff);
    }
  }

  const transforms = [];
  const tints = [];
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), qTilt = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0), tiltAxis = new THREE.Vector3();

  const pushTree = (x, z, h, wMul = 1.0) => {
    ps.set(x, -0.15, z);
    q.setFromAxisAngle(up, rand(TAU));
    // 轻微自然风倾 (±3.2°) + 独立树冠色温明暗层次，彻底打破复制粘贴感
    const tiltA = rand(TAU);
    tiltAxis.set(Math.cos(tiltA), 0, Math.sin(tiltA));
    qTilt.setFromAxisAngle(tiltAxis, rand(-0.055, 0.055));
    q.premultiply(qTilt);
    const w = h * (0.86 + Math.random() * 0.24) * wMul;
    sc.set(w, h, w);
    const mat4 = new THREE.Matrix4().compose(ps, q, sc);
    transforms.push(mat4);
    const k = 0.82 + Math.random() * 0.34;
    tints.push(new THREE.Color(k * (0.94 + Math.random() * 0.10), k * (0.97 + Math.random() * 0.08), k * (1.00 + Math.random() * 0.08)));
  };

  // A. 车站东西两翼与城堡后方远坡精选童话护林树簇 (柔和错落尺寸，不挡镜头、烘托城堡宏伟轮廓)
  for (const ds of [-56, -50, 52, 59]) {
    track.getPoint(sStation + ds, P);
    track.getTangent(sStation + ds, T);
    track.getUp(sStation + ds, U);
    R.crossVectors(T, U).normalize();
    for (let k = 0; k < 3; k++) {
      const back = -12 - k * 7.5 + rand(-2, 2);
      const jitterT = rand(-3.5, 3.5);
      pushTree(P.x + R.x * back + T.x * jitterT, P.z + R.z * back + T.z * jitterT, rand(8.5, 13.5), 0.72);
    }
  }
  for (let ds = -42; ds <= 42; ds += 8.5) {
    track.getPoint(sStation + ds, P);
    track.getTangent(sStation + ds, T);
    track.getUp(sStation + ds, U);
    R.crossVectors(T, U).normalize();
    const back = -26 - rand(2, 14);
    pushTree(P.x + R.x * back, P.z + R.z * back, rand(10.5, 16.0), 0.74);
  }

  // B. 360° 雪谷自然成簇云杉林 (精简视野外冗余树至 380 棵，减轻 37% 低空几何开销，视野内更精致错落)
  const max = 380;
  let guard = 0;
  while (transforms.length < max && guard++ < 40000) {
    const a = rand(TAU);
    const r = 60 + Math.pow(Math.random(), 0.74) * 310;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    let bad = false;
    for (let i = 0; i < stationZone.length; i += 2) {
      const dx = x - stationZone[i], dz = z - stationZone[i + 1];
      if (dx * dx + dz * dz < 13.0 * 13.0) { bad = true; break; }
    }
    if (bad) continue;
    for (let i = 0; i < trackPts.length; i += 2) {
      const dx = x - trackPts[i], dz = z - trackPts[i + 1];
      if (dx * dx + dz * dz < 21.0 * 21.0) { bad = true; break; }
    }
    if (bad) continue;
    for (const p of avoidPts) {
      const dx = x - p.x, dz = z - p.z;
      if (dx * dx + dz * dz < 22 * 22) { bad = true; break; }
    }
    if (bad) continue;
    const cl = fbm2(x * 0.022 + 3, z * 0.022 + 8, 3);
    if (cl < 0.42 && r > 115) continue;
    const h = (6.8 + Math.pow(Math.random(), 1.55) * 12.5) * (0.80 + cl * 0.45) + (r > 185 ? 4 : 0);
    pushTree(x, z, h, 0.72);
  }

  for (const sp of subParts) {
    const inst = new THREE.InstancedMesh(sp.geo, sp.mat, transforms.length);
    for (let i = 0; i < transforms.length; i++) {
      inst.setMatrixAt(i, transforms[i]);
      inst.setColorAt(i, tints[i]);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.frustumCulled = false;
    group.add(inst);
  }

  group.userData.setOpacity = (op) => {
    group.visible = op > 0.01;
    for (const m of pineMats) m.opacity = op;
  };
  return group;
}

// ---------------------------------------------------------------------------
// 6B. 雪谷远坡暖窗木屋聚落 (GEO_Chalet 实例化 + 柔和琥珀窗晕，营造万家灯火的冬夜童话小镇)
// ---------------------------------------------------------------------------
export function buildAlpineVillage(assets, mats, track, sStation) {
  const group = new THREE.Group();
  group.name = 'AlpineVillage';
  if (!assets || !assets.GEO_Chalet) return { group, setOpacity() {} };

  const chaletMats = [];
  const subParts = [];
  assets.GEO_Chalet.updateMatrixWorld(true);
  const rootInv = new THREE.Matrix4().copy(assets.GEO_Chalet.matrixWorld).invert();
  assets.GEO_Chalet.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry.clone();
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(rootInv, o.matrixWorld));
    const srcMat = mats[o.material && o.material.name] || mats.MAT_Timber;
    const m = srcMat.clone();
    m.transparent = true;
    chaletMats.push(m);
    subParts.push({ geo: g, mat: m });
  });

  const glowTex = new THREE.CanvasTexture(buildGlowTexture(64, 'rgba(255,214,142,0.75)', 'rgba(255,176,96,0.14)'));
  const glowSprites = [];
  const transforms = [];
  const P = new THREE.Vector3(), T = new THREE.Vector3(), U = new THREE.Vector3(), R = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3();

  // 在车站远景山麓与高架桥两侧山坡布置 32 栋错落暖窗雪屋
  const clusters = [
    { ds: -78, back: -38, n: 6, yBase: 1.2 },
    { ds: -20, back: -56, n: 7, yBase: 2.5 },
    { ds: 38,  back: -52, n: 7, yBase: 2.2 },
    { ds: 95,  back: -44, n: 6, yBase: 1.8 },
    { ds: 112, back: 46,  n: 6, yBase: 1.6 }
  ];
  for (const cl of clusters) {
    track.getPoint(sStation + cl.ds, P);
    track.getTangent(sStation + cl.ds, T);
    track.getUp(sStation + cl.ds, U);
    R.crossVectors(T, U).normalize();
    for (let i = 0; i < cl.n; i++) {
      const offT = (i - (cl.n - 1) / 2) * 13.5 + rand(-3.5, 3.5);
      const offR = cl.back + rand(-14, 10);
      const x = P.x + T.x * offT + R.x * offR;
      const z = P.z + T.z * offT + R.z * offR;
      const distR = Math.hypot(x, z);
      const foothill = Math.max(0, (distR - 148) * 0.14);
      const y = cl.yBase * 0.3 + foothill;
      const sVal = rand(1.15, 1.58);
      ps.set(x, y, z);
      q.setFromAxisAngle(up, Math.atan2(-x, -z) + rand(-0.6, 0.6));
      sc.set(sVal, sVal, sVal);
      transforms.push(new THREE.Matrix4().compose(ps, q, sc));

      const sm = new THREE.SpriteMaterial({
        map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55, fog: false, toneMapped: false
      });
      const sp = new THREE.Sprite(sm);
      sp.position.set(x, y + 2.4 * sVal, z);
      sp.scale.set(9.5 * sVal, 6.5 * sVal, 1);
      group.add(sp);
      glowSprites.push(sm);
    }
  }

  for (const sp of subParts) {
    const inst = new THREE.InstancedMesh(sp.geo, sp.mat, transforms.length);
    for (let i = 0; i < transforms.length; i++) inst.setMatrixAt(i, transforms[i]);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    group.add(inst);
  }

  return {
    group,
    setOpacity(op) {
      group.visible = op > 0.01;
      for (const m of chaletMats) m.opacity = op;
      for (const sm of glowSprites) sm.opacity = 0.55 * op;
    }
  };
}

// ---------------------------------------------------------------------------
// 7. 冬夜柔雪 (支持离地瞬间 uLift 失重反向上飘 + 前景微散景)
// ---------------------------------------------------------------------------
export function buildSnow(count = 2000) {
  const seed = new Float32Array(count * 3);
  const layer = new Float32Array(count); // 0=远景细雪(50%), 1=中景冰晶闪粒(42%), 2=前景大片虚焦雪(8%)
  for (let i = 0; i < count; i++) {
    seed[i * 3] = Math.random();
    seed[i * 3 + 1] = Math.random();
    seed[i * 3 + 2] = Math.random();
    const u = Math.random();
    layer[i] = u < 0.08 ? 2 : (u < 0.50 ? 1 : 0);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3));
  geo.setAttribute('aLayer', new THREE.BufferAttribute(layer, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false,
    uniforms: {
      uTime: { value: 0 }, uCam: { value: new THREE.Vector3() },
      uBox: { value: new THREE.Vector3(165, 84, 165) }, uScale: { value: 600 },
      uOpacity: { value: 1 }, uLift: { value: 0 }
    },
    vertexShader: `attribute vec3 aSeed; attribute float aLayer;
      uniform float uTime, uScale, uLift; uniform vec3 uCam, uBox;
      varying float vA, vLayer, vGlint, vWarm;
      void main(){
        vec3 box = mix(uBox, vec3(72.0, 44.0, 72.0), step(1.5, aLayer));
        vec3 p = aSeed * box;
        float dirY = mix(-1.0, 1.35, uLift);
        float spd = mix(1.4 + aSeed.x * 1.6, 2.6 + aSeed.x * 2.0, step(0.5, aLayer));
        p.y += uTime * dirY * spd;
        p.x += sin(uTime * (0.28 + aLayer * 0.08) + aSeed.z * 30.0) * (1.8 + aLayer * 0.9) + uTime * (0.55 + aLayer * 0.2);
        p.z += cos(uTime * 0.25 + aSeed.x * 30.0) * (1.6 + aLayer * 0.6);
        p = mod(p - uCam + box * 0.5, box) - box * 0.5 + uCam;
        vec4 mv = viewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float d = max(1.0, -mv.z);
        float isFg = step(1.5, aLayer);
        float isMid = step(0.5, aLayer) * (1.0 - isFg);
        // 前景片状虚焦雪仅靠近镜头外围出现，绝不糊成脏点
        vec2 ndc = gl_Position.xy / max(1.0, gl_Position.w);
        float edgeKeep = mix(1.0, smoothstep(0.22, 0.78, length(ndc)), isFg);
        float worldSz = isFg > 0.5 ? (0.48 + aSeed.y * 0.45) : (isMid > 0.5 ? (0.16 + aSeed.y * 0.22) : (0.10 + aSeed.y * 0.14));
        float maxPx = isFg > 0.5 ? 24.0 : (isMid > 0.5 ? 10.0 : 5.5);
        gl_PointSize = clamp(worldSz * uScale / d, 1.2, maxPx);
        float tw = 0.55 + 0.45 * sin(uTime * (2.4 + aSeed.z * 3.0) + aSeed.x * 42.0);
        vGlint = isMid * pow(max(0.0, tw), 4.0);
        vWarm = step(0.68, aSeed.z);
        vLayer = aLayer;
        float distFade = isFg > 0.5
          ? smoothstep(42.0, 14.0, d) * smoothstep(3.5, 9.0, d) * edgeKeep * 0.24
          : smoothstep(155.0, 48.0, d) * smoothstep(2.5, 9.0, d) * mix(0.22, 0.42, isMid);
        vA = (0.45 + 0.55 * aSeed.y) * distFade;
      }`,
    fragmentShader: `precision highp float;
      varying float vA, vLayer, vGlint, vWarm; uniform float uOpacity;
      void main(){
        vec2 q = gl_PointCoord * 2.0 - 1.0;
        float r2 = dot(q, q);
        if (r2 >= 1.0 || vA <= 0.002) discard;
        float r = sqrt(r2);
        // 远景/中景冰晶点 + 轻微十字闪芒；前景柔焦奶油光斑
        float sharp = pow(max(0.0, 1.0 - r), 2.0);
        float crossS = (exp(-abs(q.x) * 16.0) * (1.0 - abs(q.y)) + exp(-abs(q.y) * 16.0) * (1.0 - abs(q.x))) * 0.55;
        float fgDisc = (1.0 - smoothstep(0.55, 1.0, r)) * 0.55 + exp(-r2 * 2.6) * 0.45;
        float sh = vLayer > 1.5 ? fgDisc : (sharp + crossS * vGlint);
        vec3 cIce = vec3(0.90, 0.96, 1.00);
        vec3 cGold = vec3(1.00, 0.92, 0.76);
        vec3 col = mix(cIce, cGold, vWarm * (vLayer > 1.5 ? 0.55 : 0.35));
        gl_FragColor = vec4(col, clamp(sh * vA * uOpacity, 0.0, 0.85));
      }`
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.renderOrder = 8;
  return pts;
}

// ---------------------------------------------------------------------------
// 8. 核心主角重构 (V5)：高对比 Didone 雕塑鎏金 2027 + 2026→2027 & 10→1 零点蜕变引擎 + 白金冲击波星环
// ---------------------------------------------------------------------------
const HERO_TEXT_W = 39.2; // 放大 ~1.29×，让 2027 占屏宽 18–20%

function drawFineDidoneText(c, W, H, str = '2027') {
  c.clearRect(0, 0, W, H);
  c.strokeStyle = '#ffffff';
  c.fillStyle = '#ffffff';
  c.lineCap = 'round';
  c.lineJoin = 'round';

  const cy = H * 0.52;
  const h = H * (str.length <= 2 ? 0.72 : 0.66);
  const top = cy - h * 0.5;
  const bot = cy + h * 0.5;
  // 高对比 Didone 粗细比（Bodoni 雕塑感）
  const thin = 4.2;
  const thick = 18.8;

  const drawDigit = (ch, cx, w) => {
    const hw = w * 0.5;
    if (ch === '0') {
      const rx = hw * 1.02, ry = h * 0.51;
      c.lineWidth = thin;
      c.beginPath(); c.ellipse(cx, cy, rx, ry, 0, 0, TAU); c.stroke();
      c.lineWidth = thick;
      c.beginPath(); c.ellipse(cx, cy, rx - 4.0, ry - 1.5, 0, -0.72, 0.72); c.stroke();
      c.beginPath(); c.ellipse(cx, cy, rx - 4.0, ry - 1.5, 0, Math.PI - 0.72, Math.PI + 0.72); c.stroke();
    } else if (ch === '1') {
      c.lineWidth = thick;
      c.beginPath(); c.moveTo(cx + hw * 0.04, top + h * 0.04); c.lineTo(cx + hw * 0.04, bot); c.stroke();
      c.lineWidth = thin + 1.2;
      c.beginPath(); c.moveTo(cx - hw * 0.52, top + h * 0.22); c.quadraticCurveTo(cx - hw * 0.14, top + h * 0.14, cx + hw * 0.04, top + h * 0.02); c.stroke();
      c.lineWidth = thin + 1.0;
      c.beginPath(); c.moveTo(cx - hw * 0.58, bot); c.lineTo(cx + hw * 0.64, bot); c.stroke();
    } else if (ch === '2') {
      c.lineWidth = thin;
      c.beginPath();
      c.moveTo(cx - hw * 0.80, top + h * 0.24);
      c.bezierCurveTo(cx - hw * 0.84, top - h * 0.05, cx + hw * 0.90, top - h * 0.05, cx + hw * 0.86, top + h * 0.26);
      c.stroke();
      c.lineWidth = thick;
      c.beginPath();
      c.moveTo(cx + hw * 0.66, top + h * 0.07);
      c.bezierCurveTo(cx + hw * 0.96, top + h * 0.22, cx + hw * 0.82, top + h * 0.44, cx + hw * 0.30, top + h * 0.64);
      c.stroke();
      c.lineWidth = thin + 2.2;
      c.beginPath();
      c.moveTo(cx + hw * 0.40, top + h * 0.60);
      c.bezierCurveTo(cx - hw * 0.16, top + h * 0.80, cx - hw * 0.72, bot - h * 0.10, cx - hw * 0.92, bot);
      c.stroke();
      c.lineWidth = thin + 2.4;
      c.beginPath();
      c.moveTo(cx - hw * 0.94, bot);
      c.lineTo(cx + hw * 0.92, bot);
      c.quadraticCurveTo(cx + hw * 1.04, bot, cx + hw * 1.05, bot - h * 0.13);
      c.stroke();
      c.beginPath(); c.arc(cx - hw * 0.76, top + h * 0.26, 10.5, 0, TAU); c.fill();
    } else if (ch === '3') {
      c.lineWidth = thin;
      c.beginPath();
      c.moveTo(cx - hw * 0.74, top + h * 0.18);
      c.bezierCurveTo(cx - hw * 0.68, top - h * 0.05, cx + hw * 0.86, top - h * 0.04, cx + hw * 0.78, top + h * 0.24);
      c.bezierCurveTo(cx + hw * 0.72, top + h * 0.44, cx + hw * 0.16, cy - h * 0.02, cx - hw * 0.18, cy - h * 0.01);
      c.stroke();
      c.lineWidth = thick - 1.5;
      c.beginPath();
      c.moveTo(cx + hw * 0.56, top + h * 0.06);
      c.bezierCurveTo(cx + hw * 0.86, top + h * 0.16, cx + hw * 0.84, top + h * 0.38, cx + hw * 0.44, cy - h * 0.04);
      c.stroke();
      c.lineWidth = thin;
      c.beginPath();
      c.moveTo(cx - hw * 0.18, cy - h * 0.01);
      c.bezierCurveTo(cx + hw * 0.42, cy - h * 0.01, cx + hw * 0.92, cy + h * 0.12, cx + hw * 0.86, bot - h * 0.22);
      c.bezierCurveTo(cx + hw * 0.80, bot + h * 0.05, cx - hw * 0.78, bot + h * 0.05, cx - hw * 0.84, bot - h * 0.20);
      c.stroke();
      c.lineWidth = thick;
      c.beginPath();
      c.moveTo(cx + hw * 0.54, cy + h * 0.06);
      c.bezierCurveTo(cx + hw * 0.94, cy + h * 0.18, cx + hw * 0.92, bot - h * 0.08, cx + hw * 0.36, bot - h * 0.02);
      c.stroke();
      c.beginPath(); c.arc(cx - hw * 0.70, top + h * 0.20, 9.5, 0, TAU); c.fill();
      c.beginPath(); c.arc(cx - hw * 0.78, bot - h * 0.22, 10.5, 0, TAU); c.fill();
    } else if (ch === '4') {
      c.lineWidth = thin + 1.5;
      c.beginPath();
      c.moveTo(cx + hw * 0.42, top + h * 0.02);
      c.lineTo(cx - hw * 0.90, bot - h * 0.28);
      c.lineTo(cx + hw * 0.94, bot - h * 0.28);
      c.stroke();
      c.lineWidth = thick;
      c.beginPath();
      c.moveTo(cx + hw * 0.44, top + h * 0.02);
      c.lineTo(cx + hw * 0.44, bot);
      c.stroke();
      c.lineWidth = thin + 1.0;
      c.beginPath(); c.moveTo(cx + hw * 0.04, bot); c.lineTo(cx + hw * 0.82, bot); c.stroke();
    } else if (ch === '5') {
      c.lineWidth = thin + 2.2;
      c.beginPath(); c.moveTo(cx + hw * 0.78, top + h * 0.02); c.lineTo(cx - hw * 0.66, top + h * 0.02); c.lineTo(cx - hw * 0.76, cy - h * 0.04); c.stroke();
      c.lineWidth = thin;
      c.beginPath();
      c.moveTo(cx - hw * 0.74, cy - h * 0.04);
      c.bezierCurveTo(cx - hw * 0.30, cy - h * 0.18, cx + hw * 0.92, cy - h * 0.08, cx + hw * 0.86, bot - h * 0.24);
      c.bezierCurveTo(cx + hw * 0.80, bot + h * 0.06, cx - hw * 0.76, bot + h * 0.06, cx - hw * 0.84, bot - h * 0.20);
      c.stroke();
      c.lineWidth = thick;
      c.beginPath();
      c.moveTo(cx + hw * 0.48, cy - h * 0.02);
      c.bezierCurveTo(cx + hw * 0.94, cy + h * 0.10, cx + hw * 0.94, bot - h * 0.06, cx + hw * 0.36, bot - h * 0.02);
      c.stroke();
      c.beginPath(); c.arc(cx - hw * 0.76, bot - h * 0.22, 10.5, 0, TAU); c.fill();
    } else if (ch === '6') {
      const rx = hw * 0.94, ry = h * 0.28, by = bot - ry;
      c.lineWidth = thin;
      c.beginPath();
      c.moveTo(cx + hw * 0.74, top + h * 0.12);
      c.bezierCurveTo(cx + hw * 0.42, top - h * 0.06, cx - hw * 0.94, top + h * 0.06, cx - hw * 0.90, by);
      c.stroke();
      c.lineWidth = thick;
      c.beginPath();
      c.moveTo(cx - hw * 0.56, top + h * 0.14);
      c.bezierCurveTo(cx - hw * 0.96, top + h * 0.34, cx - hw * 0.96, bot - h * 0.08, cx - hw * 0.36, bot - h * 0.01);
      c.stroke();
      c.lineWidth = thin;
      c.beginPath(); c.ellipse(cx + hw * 0.02, by, rx * 0.94, ry, 0, 0, TAU); c.stroke();
      c.lineWidth = thick - 1.5;
      c.beginPath(); c.ellipse(cx + hw * 0.02, by, rx * 0.90, ry - 1.5, 0, -0.78, 0.78); c.stroke();
      c.beginPath(); c.arc(cx + hw * 0.68, top + h * 0.14, 10.0, 0, TAU); c.fill();
    } else if (ch === '7') {
      c.lineWidth = thin + 1.8;
      c.beginPath();
      c.moveTo(cx - hw * 0.95, top + h * 0.14);
      c.quadraticCurveTo(cx - hw * 0.90, top, cx - hw * 0.74, top);
      c.lineTo(cx + hw * 0.96, top);
      c.stroke();
      c.lineWidth = thick - 1.0;
      c.beginPath();
      c.moveTo(cx + hw * 0.90, top + 2);
      c.bezierCurveTo(cx + hw * 0.42, top + h * 0.34, cx + hw * 0.04, top + h * 0.64, cx - hw * 0.14, bot);
      c.stroke();
      c.lineWidth = thin;
      c.beginPath(); c.moveTo(cx - hw * 0.34, bot); c.lineTo(cx + hw * 0.08, bot); c.stroke();
    } else if (ch === '8') {
      const topR = h * 0.23, botR = h * 0.27;
      const ty = top + topR, by = bot - botR;
      c.lineWidth = thin;
      c.beginPath(); c.ellipse(cx, ty, hw * 0.80, topR, 0, 0, TAU); c.stroke();
      c.beginPath(); c.ellipse(cx, by, hw * 0.92, botR, 0, 0, TAU); c.stroke();
      c.lineWidth = thick - 2.0;
      c.beginPath();
      c.moveTo(cx - hw * 0.64, ty - topR * 0.2);
      c.bezierCurveTo(cx - hw * 0.72, ty + topR * 0.8, cx + hw * 0.86, by - botR * 0.75, cx + hw * 0.76, by + botR * 0.45);
      c.stroke();
      c.lineWidth = thick - 4.0;
      c.beginPath(); c.ellipse(cx, ty, hw * 0.76, topR - 1, 0, -0.55, 0.55); c.stroke();
      c.beginPath(); c.ellipse(cx, by, hw * 0.88, botR - 1, 0, Math.PI - 0.55, Math.PI + 0.55); c.stroke();
    } else if (ch === '9') {
      const rx = hw * 0.92, ry = h * 0.27, ty = top + ry;
      c.lineWidth = thin;
      c.beginPath(); c.ellipse(cx - hw * 0.02, ty, rx * 0.94, ry, 0, 0, TAU); c.stroke();
      c.lineWidth = thick - 1.5;
      c.beginPath(); c.ellipse(cx - hw * 0.02, ty, rx * 0.90, ry - 1.5, 0, Math.PI - 0.78, Math.PI + 0.78); c.stroke();
      c.lineWidth = thick;
      c.beginPath();
      c.moveTo(cx + hw * 0.66, top + h * 0.14);
      c.bezierCurveTo(cx + hw * 0.98, top + h * 0.36, cx + hw * 0.92, bot - h * 0.18, cx + hw * 0.32, bot - h * 0.03);
      c.stroke();
      c.lineWidth = thin;
      c.beginPath();
      c.moveTo(cx + hw * 0.86, ty);
      c.bezierCurveTo(cx + hw * 0.90, bot + h * 0.06, cx - hw * 0.48, bot + h * 0.06, cx - hw * 0.74, bot - h * 0.14);
      c.stroke();
      c.beginPath(); c.arc(cx - hw * 0.68, bot - h * 0.16, 10.0, 0, TAU); c.fill();
    }
  };

  if (str.length === 1) {
    drawDigit(str[0], W * 0.50, W * 0.185);
  } else if (str.length === 2) {
    drawDigit(str[0], W * 0.39, W * 0.165);
    drawDigit(str[1], W * 0.61, W * 0.165);
  } else {
    const centers = [W * 0.17, W * 0.39, W * 0.61, W * 0.83];
    const glyphW = W * 0.150;
    for (let i = 0; i < Math.min(4, str.length); i++) {
      const mult = str[i] === '0' ? 1.04 : (str[i] === '7' ? 0.96 : 1.0);
      drawDigit(str[i], centers[i], glyphW * mult);
    }
  }
}

function sampleDidoneString(str, worldW, step, W = 1600, H = 520) {
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const c = cv.getContext('2d', { willReadFrequently: true });
  drawFineDidoneText(c, W, H, str);
  const d = c.getImageData(0, 0, W, H).data;
  const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? 0 : d[(y * W + x) * 4 + 3];
  const k = worldW / W;
  const out = [];
  for (let y = 0; y < H; y += step) {
    for (let x = 0; x < W; x += step) {
      if (at(x, y) < 100) continue;
      const edge = (at(x - step, y) < 60 || at(x + step, y) < 60 || at(x, y - step) < 60 || at(x, y + step) < 60) ? 1 : 0;
      const order = Math.max(0, Math.min(1, (x - W * 0.08) / (W * 0.84)));
      out.push((x - W / 2) * k, -(y - H / 2) * k, edge, order);
    }
  }
  return out;
}

function buildTextPoints(isMobile) {
  const pts = sampleDidoneString('2027', HERO_TEXT_W, isMobile ? 4 : 3);
  const coreN = pts.length / 4;
  const haloN = Math.floor(coreN * 0.55);
  const n = coreN + haloN;

  const pos = new Float32Array(n * 3), alt = new Float32Array(n * 3), seed = new Float32Array(n * 4);
  const edge = new Float32Array(n), order = new Float32Array(n), layer = new Float32Array(n);

  for (let i = 0; i < coreN; i++) {
    const isEdge = pts[i * 4 + 2];
    pos[i * 3] = pts[i * 4];
    pos[i * 3 + 1] = pts[i * 4 + 1];
    pos[i * 3 + 2] = (Math.random() - 0.5) * (isEdge ? 0.35 : 0.95);
    edge[i] = isEdge;
    order[i] = pts[i * 4 + 3];
    layer[i] = 0;
    for (let k = 0; k < 4; k++) seed[i * 4 + k] = Math.random();
  }
  for (let j = 0; j < haloN; j++) {
    const src = Math.floor(Math.random() * coreN);
    const i = coreN + j;
    const ang = rand(TAU), rad = rand(0.18, 1.05);
    pos[i * 3] = pts[src * 4] + Math.cos(ang) * rad;
    pos[i * 3 + 1] = pts[src * 4 + 1] + Math.sin(ang) * rad;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 1.45;
    edge[i] = 0.5;
    order[i] = pts[src * 4 + 3];
    layer[i] = 1;
    for (let k = 0; k < 4; k++) seed[i * 4 + k] = Math.random();
  }
  alt.set(pos);

  // 预采样 2026 与 倒数 10..1 形态，用于零点仪式丝滑粒子蜕变（零 GC）
  const shapes = {};
  const makeShape = (str) => {
    const sp = sampleDidoneString(str, str.length <= 2 ? HERO_TEXT_W * 1.12 : HERO_TEXT_W, 4, 800, 260);
    const sn = Math.max(1, sp.length / 4);
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const sIdx = Math.floor((i / n) * sn) % sn;
      const isHalo = i >= coreN;
      const jitter = isHalo ? 0.72 : 0.14;
      const ang = seed[i * 4] * TAU;
      arr[i * 3] = sp[sIdx * 4] + Math.cos(ang) * jitter * seed[i * 4 + 1];
      arr[i * 3 + 1] = sp[sIdx * 4 + 1] + Math.sin(ang) * jitter * seed[i * 4 + 1];
      arr[i * 3 + 2] = (seed[i * 4 + 2] - 0.5) * (isHalo ? 1.5 : 0.8);
    }
    return arr;
  };
  shapes['2026'] = makeShape('2026');
  for (let d = 1; d <= 10; d++) shapes[String(d)] = makeShape(String(d));
  alt.set(shapes['2026']);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const altAttr = new THREE.BufferAttribute(alt, 3);
  geo.setAttribute('aAlt', altAttr);
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
  geo.setAttribute('aEdge', new THREE.BufferAttribute(edge, 1));
  geo.setAttribute('aOrder', new THREE.BufferAttribute(order, 1));
  geo.setAttribute('aLayer', new THREE.BufferAttribute(layer, 1));

  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false,
    uniforms: {
      uTime: { value: 0 }, uScale: { value: 600 }, uOpacity: { value: 1 },
      uBreath: { value: 0 }, uWrite: { value: 1 }, uOpen: { value: 0 },
      uAltMix: { value: 0 }, uShatter: { value: 0 }, uBeatPop: { value: 0 }
    },
    vertexShader: `attribute vec3 aAlt; attribute vec4 aSeed; attribute float aEdge, aOrder, aLayer;
      uniform float uTime, uScale, uBreath, uWrite, uOpen, uAltMix, uShatter, uBeatPop;
      varying float vA, vLayer; varying vec3 vC;
      void main(){
        float reveal = smoothstep(aOrder - 0.14, aOrder + 0.04, uWrite * 1.18 - 0.06);
        float fl = (uWrite * 1.12 - aOrder) * 10.0;
        float flash = exp(-fl * fl) * step(0.02, uWrite) * step(uWrite, 0.99);

        // 在 2027 与 2026 / 倒数数字之间平滑蜕变
        vec3 baseP = mix(position, aAlt, uAltMix);
        baseP *= (1.0 + uBeatPop * 0.09);

        // 零点 2026 碎裂成鎏金星尘再旋聚重组为 2027
        float sw = uShatter;
        if (sw > 0.001) {
          float angS = aSeed.x * 6.28318 + sw * (2.6 + aSeed.y * 2.4);
          float radS = sw * (7.0 + aSeed.w * 19.0);
          baseP += vec3(cos(angS) * radS, (aSeed.z - 0.45) * radS * 0.85, sin(angS) * radS * 0.72);
        }

        // 点击散开时 2027 粒子轻盈向星海四周旋散淡出
        float disp = smoothstep(0.0, 0.72, uOpen);
        vec3 p = baseP;
        float drift = mix(0.028, 0.12, aLayer);
        p.x += sin(uTime * 0.55 + aSeed.x * 30.0) * drift;
        p.y += cos(uTime * 0.48 + aSeed.y * 30.0) * drift + (1.0 - reveal) * 0.75;
        p.z += sin(uTime * 0.40 + aSeed.z * 25.0) * drift * 0.8;

        float angOut = aSeed.x * 6.28318 + disp * (1.2 + aSeed.y * 1.8);
        p += vec3(cos(angOut), (aSeed.z - 0.45) * 1.1, sin(angOut)) * disp * (14.0 + aSeed.w * 26.0);

        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float d = max(1.0, -mv.z);

        // 沿 2027 笔画路径流动的液态鎏金光珠 (如灌金霓虹星脉)
        float flowPhase = fract(aOrder * 1.35 - uTime * 0.28 + aSeed.w * 0.06);
        float flowBead = exp(-pow((flowPhase - 0.5) / 0.055, 2.0)) * (1.0 - uAltMix) * (1.0 - aLayer);

        float glint = pow(max(1e-4, sin(uTime * (1.8 + aSeed.w * 2.8) + aSeed.x * 50.0)), 10.0);
        float baseSz = mix(mix(0.24, 0.38, aEdge), 0.52 + aSeed.z * 0.68, aLayer);
        float sz = baseSz * (0.84 + aSeed.z * 0.40) * (1.0 + flash * 0.68 + glint * 0.48 + flowBead * 0.85 + sw * 0.95 + uBeatPop * 0.35 + disp * 0.45);
        gl_PointSize = clamp(sz * uScale / d, 1.5, 24.0);
        float tw = 0.74 + 0.26 * sin(uTime * (1.2 + aSeed.w * 2.2) + aSeed.x * 40.0);
        float coreA = mix(0.20, 0.42, aEdge) * tw * (1.0 + uBreath * 0.22 + flash * 0.72 + glint * 0.45 + flowBead * 0.75 + uBeatPop * 0.55 + sw * 0.65);
        float haloA = (0.09 + 0.11 * aSeed.y) * tw * (1.0 + uBreath * 0.28 + sw * 0.5);
        vA = mix(coreA, haloA, aLayer) * reveal * (1.0 - smoothstep(0.18, 0.78, uOpen));
        vLayer = aLayer;

        // V5 鎏金香槟主色 + 冰白高光边 + 零点碎金灿烂升温
        vec3 cGold = vec3(1.00, 0.85, 0.54);
        vec3 cIvory = vec3(1.00, 0.97, 0.88);
        vec3 cIce = vec3(0.86, 0.94, 1.00);
        vec3 cCore = mix(cGold, cIvory, aEdge * 0.75 + flowBead * 0.65 + uBeatPop * 0.35);
        cCore = mix(cCore, cIce, step(0.76, aSeed.y) * 0.45 * (1.0 - sw));
        vec3 cHalo = mix(cGold, cIce, step(0.58, aSeed.y) * (1.0 - sw * 0.8));
        vC = mix(cCore, cHalo, aLayer);
        vC = mix(vC, vec3(1.00, 0.88, 0.58), clamp(sw * 0.85 + flowBead * 0.5, 0.0, 1.0));
      }`,
    fragmentShader: `varying float vA, vLayer; varying vec3 vC; uniform float uOpacity;
      void main(){
        float d = length(gl_PointCoord - 0.5);
        if (d >= 0.5) discard;
        float soft = pow(max(1e-4, 1.0 - d * 2.0), mix(1.65, 2.25, vLayer));
        float a = soft * clamp(vA, 0.0, 0.78) * uOpacity;
        gl_FragColor = vec4(vC, a);
      }`
  });
  const pts2 = new THREE.Points(geo, mat);
  pts2.frustumCulled = false;
  pts2.renderOrder = 7;

  let curAltKey = '2026';
  const setAltShape = (key) => {
    const k = String(key);
    if (k === curAltKey || !shapes[k]) return;
    curAltKey = k;
    alt.set(shapes[k]);
    altAttr.needsUpdate = true;
  };
  return { points: pts2, mat, count: n, setAltShape };
}

// 非对称双旋臂星云薄纱 (内缘清晰温柔环抱 2027，外缘舒展为两道有机对数旋臂融进星海，绝非硬圆环唱片)
function buildGalaxyNebula(pal) {
  const geo = new THREE.RingGeometry(15.5, 58.0, 160, 18);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    fog: false,
    toneMapped: false,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uBreath: { value: 0 },
      uIgnite: { value: 1 },
      uPulse: { value: 0 },
      uOpen: { value: 0 },
      uHeartbeat: { value: 0 },
      uShockwave: { value: 0 },
      uBlue: { value: pal.bLight.clone() },
      uPink: { value: pal.pLight.clone() },
      uGlow: { value: 1.0 }
    },
    vertexShader: `varying vec3 vPos;
      void main(){ vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `precision highp float;
      uniform float uTime, uOpacity, uBreath, uIgnite, uPulse, uOpen, uGlow, uHeartbeat, uShockwave;
      uniform vec3 uBlue, uPink;
      varying vec3 vPos;
      ${NOISE_GLSL}
      void main(){
        float vis = (1.0 - smoothstep(0.04, 0.56, uOpen)) * uOpacity;
        if (vis < 0.004) discard;

        // 倒数心跳时星环轻柔内收，给更大的 2027 留出呼吸感
        float r = length(vPos.xz) * (1.0 + uHeartbeat * 0.075);
        float t = clamp((r - 17.8) / 40.5, 0.0, 1.0);
        float ang = atan(vPos.z, vPos.x);

        // 内缘清晰光环 (r≈19.0..26.0) 温柔托起放大后的 2027
        float innerEdge = smoothstep(17.6, 20.4, r);
        float rdIn = (r - 22.8) / 4.8;
        float innerRim = exp(-rdIn * rdIn) * 0.80;

        // 非对称双旋臂对数螺旋云带 (2 条主旋臂 + 轻柔开普勒流转，自然羽化进深空)
        float spin = ang - uTime * (0.048 * pow(22.0 / max(r, 12.0), 1.12));
        float logR = log(max(r, 14.0) / 18.0);
        float armPhase = spin * 2.0 - logR * 4.35;
        float armMain = 0.5 + 0.5 * cos(armPhase);
        float armSharp = pow(max(1e-4, armMain), 2.35);
        // 轻微不对称（主臂略厚，副臂轻灵）
        float asym = 0.80 + 0.28 * cos(spin - logR * 2.18 + 0.6);

        vec2 suv = vec2(cos(spin) * (1.4 + t * 2.2), sin(spin) * (1.4 + t * 2.2));
        float cloud1 = fbm(suv + vec2(t * 3.4, uTime * 0.015));
        float cloud2 = fbm(suv * 2.4 - vec2(t * 5.6, -uTime * 0.02));
        float nebula = smoothstep(0.16, 0.86, cloud1 * 0.60 + cloud2 * 0.40);

        // 纤细旋流微光丝带
        float wisp = pow(max(1e-4, 0.5 + 0.5 * cos(armPhase + cloud1 * 2.4)), 7.5) * smoothstep(0.05, 0.35, t) * smoothstep(1.0, 0.52, t);

        float outerFade = smoothstep(1.0, 0.54, t);
        float body = innerEdge * (innerRim * (0.65 + 0.45 * cloud1) + armSharp * asym * outerFade * (0.42 + 0.68 * nebula) * 0.92);

        // 霜白(内缘) → 冰蓝(旋臂中段) → 浅樱粉紫(外旋云絮)，通透清澈绝不发褐浑浊
        // V5 暖心冷边：内缘香槟象牙 → 旋臂冰白 → 外缘极淡玫金
        vec3 cFrost = vec3(1.00, 0.92, 0.78);
        vec3 cSilk = mix(uBlue, vec3(1.0, 0.94, 0.86), 0.45);
        vec3 col = mix(cFrost, uBlue, smoothstep(0.08, 0.40, t));
        col = mix(col, uPink, 0.6 * smoothstep(0.30, 0.82, t + (cloud2 - 0.5) * 0.32));
        col = mix(col, cSilk, clamp(wisp * 0.65, 0.0, 0.65));

        // 点燃光波 (uPulse) + 零点白金冲击波 (uShockwave 0→1) 扫过星云将其依次染成暖金
        float wd = (t - uPulse * 1.15) / 0.12;
        float wave = exp(-wd * wd) * step(0.01, uPulse) * step(uPulse, 0.99);
        float swFront = uShockwave * 1.35;
        float swBand = exp(-pow((t - swFront) / 0.11, 2.0)) * step(0.005, uShockwave) * step(uShockwave, 0.995);
        float swWake = smoothstep(swFront + 0.06, swFront - 0.35, t) * (1.0 - uShockwave) * step(0.005, uShockwave);
        col = mix(col, vec3(1.0, 0.95, 0.80), clamp(wave * 0.65 + swBand * 0.92 + swWake * 0.55 + uHeartbeat * innerRim * 0.45, 0.0, 1.0));

        float glowK = 0.86 + 0.38 * uGlow;
        float baseA = (body * 0.28 + wisp * 0.30) * (1.0 + uBreath * 0.18 + uHeartbeat * 0.32) * glowK;
        float a = (baseA * mix(0.18, 1.0, uIgnite) + (wave * 0.46 + swBand * 0.62) * body) * vis;
        gl_FragColor = vec4(col, clamp(a, 0.0, 0.56));
      }`
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  return { mesh, mat };
}

// 3D 陶瓷光珠散开引擎 (移植自 A_Winter_Wish ParticleMat 预乘混合着色器)
// uOpen=0：晶莹流转的双旋臂星云星尘；uOpen=1：炸散为 3,800+ 颗饱满 3D 立体光泽樱粉/冰蓝/香槟光珠环绕整片 360° 星海
function buildGalaxyParticles(isMobile, pal) {
  const count = isMobile ? 16000 : 34000;
  const pos = new Float32Array(count * 3);
  const aData = new Float32Array(count * 4);  // [J(rand), delay, angle0, type(0=dust,1=pearlAccent,2=goldSpark)]
  const aOrb = new Float32Array(count * 4);   // [targetR, targetY, targetAngOff, key]

  for (let i = 0; i < count; i++) {
    const u = Math.random();
    let rad, ang, y, type;

    if (u < 0.28) {
      // 清晰的温柔内光环 (V5 适度外扩以优雅环抱放大后的 2027)
      rad = 19.2 + Math.pow(Math.random(), 1.35) * 6.8;
      ang = rand(TAU);
      y = (Math.random() + Math.random() - 1.0) * 1.15;
      type = Math.random() < 0.18 ? 2 : (Math.random() < 0.30 ? 1 : 0);
    } else if (u < 0.84) {
      // 两道非对称舒展对数旋臂 (主臂 + 副臂，尾端自然飘散进星海)
      const arm = (i % 2) * Math.PI;
      const t = Math.pow(Math.random(), 0.90);
      rad = 20.4 + t * 38.0;
      const logR = Math.log(rad / 18.0);
      const spread = (Math.random() + Math.random() + Math.random() - 1.5) * (0.28 + t * 0.72);
      ang = arm + logR * 2.18 + spread;
      y = (Math.random() + Math.random() + Math.random() - 1.5) * (0.75 + t * 2.65);
      type = Math.random() < 0.14 ? 2 : (Math.random() < 0.28 ? 1 : 0);
    } else {
      // 外逸梦幻星尘云团 (让光环无缝融入 360° 银河)
      rad = 22.0 + Math.pow(Math.random(), 0.75) * 42.0;
      ang = rand(TAU);
      y = (Math.random() - 0.5) * 8.5;
      type = Math.random() < 0.22 ? 1 : 0;
    }

    pos[i * 3] = Math.cos(ang) * rad;
    pos[i * 3 + 1] = y;
    pos[i * 3 + 2] = Math.sin(ang) * rad;

    const J = Math.random();
    // 内圈先爆开，外旋臂紧随其后形成丝滑涌动波
    const delay = clamp01((rad - 17.5) / 42.0) * 0.52 + Math.random() * 0.30;
    aData[i * 4] = J;
    aData[i * 4 + 1] = delay;
    aData[i * 4 + 2] = ang;
    aData[i * 4 + 3] = type;

    // 散开态 3D 球壳轨道参数：铺满 360° 景深星海 (r=26..96, y=-36..+36)，为前景拍立得与顶栏留出通透呼吸空间
    const shellR = 26 + Math.pow(Math.random(), 0.72) * 72;
    const shellY = (Math.random() * 2 - 1) * (16 + shellR * 0.36);
    const shellAngOff = 1.4 + J * 2.8 + (Math.random() - 0.5) * 2.4;
    const sampleKey = Math.random();
    aOrb[i * 4] = shellR;
    aOrb[i * 4 + 1] = shellY;
    aOrb[i * 4 + 2] = shellAngOff;
    aOrb[i * 4 + 3] = sampleKey;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aData', new THREE.BufferAttribute(aData, 4));
  geo.setAttribute('aOrb', new THREE.BufferAttribute(aOrb, 4));

  // V3 黄金平衡奶霜珍珠星海：~1,150 颗温柔樱粉/冰蓝/暖香槟瓷光小珍珠 + 5% 梦幻外围镜片散景 + 22% 细密星尘
  const keepThreshold = isMobile ? 0.946 : 0.966;
  const mistKeep = isMobile ? 0.18 : 0.22;

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    toneMapped: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.OneFactor,
    blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    uniforms: {
      uTime: { value: 0 },
      uScale: { value: 600 },
      uOpacity: { value: 1 },
      uBreath: { value: 0 },
      uIgnite: { value: 1 },
      uPulse: { value: 0 },
      uOpen: { value: 0 },
      uOrbitPhase: { value: 0 },
      uHeartbeat: { value: 0 },
      uShockwave: { value: 0 },
      uDensity: { value: 1.0 },
      uBlueDark: { value: pal.bDark.clone() },
      uBlueLight: { value: pal.bLight.clone() },
      uPinkDark: { value: pal.pDark.clone() },
      uPinkLight: { value: pal.pLight.clone() },
      uGold: { value: pal.gold.clone() },
      uGlow: { value: 1.0 }
    },
    vertexShader: `
      attribute vec4 aData, aOrb;
      uniform float uTime, uScale, uOpacity, uBreath, uIgnite, uPulse, uOpen, uOrbitPhase, uGlow, uHeartbeat, uShockwave, uDensity;
      uniform vec3 uBlueDark, uBlueLight, uPinkDark, uPinkLight, uGold;
      varying vec3 vC;
      varying vec4 vP; // [opacity, beadMix, twinkle, spritePx]
      varying float vR, vSoft;
      void main(){
        float J = aData.x, delay = aData.y, a0 = aData.z, typ = aData.w;
        float sampleKey = aOrb.w;
        // 自适应帧率密度护栏：低档时无缝隐藏部分重叠内部星尘，保留全部高光光珠与外围轮廓
        if (uOpen < 0.25 && sampleKey > uDensity && typ < 1.5) {
          vC = vec3(0.0); vP = vec4(0.0); vR = 0.88; vSoft = 0.0;
          gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
          gl_PointSize = 0.0;
          return;
        }
        float rr = length(position.xz);
        float tRad = clamp((rr - 17.5) / 40.0, 0.0, 1.0);

        float detach = smoothstep(delay * 0.55, delay * 0.55 + 0.45, uOpen);
        float bead = smoothstep(0.06, 0.52, detach);

        // 散开态确定性分层：~1,200 颗小珍珠 + 4% 柔焦散景，另留 ~23% 细星尘保持整片星海的空气感
        float scattered = smoothstep(0.25, 0.92, uOpen);
        float keepOrb = step(${keepThreshold.toFixed(3)}, sampleKey);
        float keepMist = step(sampleKey, ${mistKeep.toFixed(3)});
        float quiet = mix(1.0, max(keepOrb, keepMist), scattered);
        // 仅被选中的光珠完成「珠化」，其余在散开时保持微尘形态，避免满屏灯泡
        float beadOn = bead * mix(1.0, keepOrb, scattered);
        if (quiet * uOpacity <= 0.002) {
          vC = vec3(0.0); vP = vec4(0.0); vR = 0.88; vSoft = 0.0;
          gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
          gl_PointSize = 1.0;
          return;
        }

        // 旋臂星尘开普勒流转 + 汇聚动画 (uIgnite 0→1)
        float w = 0.044 * pow(21.0 / max(rr, 10.0), 1.25) * (0.76 + J * 0.48);
        float scatterIn = 1.0 - uIgnite;
        float aArm = a0 + uTime * w - scatterIn * (1.3 + delay * 1.8);
        float rArm = (rr + scatterIn * (J - 0.35) * 20.0) * (1.0 - uHeartbeat * 0.068 * (1.0 - tRad * 0.45));
        float yArm = position.y + scatterIn * (sampleKey - 0.5) * 14.0 + sin(aArm * 2.5 + uTime * 0.42 + J * 6.2831) * 0.28;
        vec3 pArm = vec3(cos(aArm) * rArm, yArm, sin(aArm) * rArm);

        // 3D 光珠星海轨道 (散开后绕中心优雅公转，带轻微呼吸浮沉)
        float orbA = a0 + aOrb.z * detach + uOrbitPhase * (0.55 + 0.55 * J);
        float orbR = mix(rArm, aOrb.x, detach);
        float orbY = mix(yArm, aOrb.y + sin(uTime * 0.72 + J * 22.0) * 1.4, detach);
        vec3 pOrb = vec3(cos(orbA) * orbR, orbY, sin(orbA) * orbR);
        vec3 p = mix(pArm, pOrb, detach);

        // 点燃光波 (uPulse) + 零点白金冲击波色波 (uShockwave)
        float wd = (tRad - uPulse * 1.15) / 0.10;
        float wave = exp(-wd * wd) * step(0.01, uPulse) * step(uPulse, 0.99) * (1.0 - beadOn);
        float swFront = uShockwave * 1.32;
        float swHit = exp(-pow((tRad - swFront) / 0.11, 2.0)) * step(0.005, uShockwave) * step(uShockwave, 0.995) * (1.0 - beadOn);
        float swAfter = smoothstep(swFront + 0.05, swFront - 0.38, tRad) * (1.0 - uShockwave) * step(0.005, uShockwave) * (1.0 - beadOn);
        float glint = pow(max(1e-4, sin(uTime * (1.6 + J * 2.6) + sampleKey * 60.0)), 14.0);

        // 冰蓝 / 樱粉紫 / 香槟金 → 散开态收束为奶霜珍珠色，降低饱和、提亮通透感
        float pearlShade = smoothstep(0.18, 0.92, J);
        vec3 cIce = mix(uBlueDark, uBlueLight, pearlShade);
        vec3 cRose = mix(uPinkDark, uPinkLight, pearlShade);
        float pinkProb = mix(0.55 * smoothstep(0.30, 0.82, tRad + (sampleKey - 0.5) * 0.45), step(0.56, fract(sampleKey * 13.7)), beadOn);
        vec3 baseCol = mix(cIce, cRose, pinkProb);
        float isGold = step(1.5, typ);
        baseCol = mix(baseCol, uGold, isGold * 0.85);
        // V5：内环托住 2027 的一圈转为香槟金，越靠近中心越暖越亮
        baseCol = mix(baseCol, uGold, smoothstep(0.24, 0.0, tRad) * (1.0 - beadOn) * 0.62);
        baseCol = mix(baseCol, vec3(1.0, 0.95, 0.84), smoothstep(0.10, 0.0, tRad) * (1.0 - beadOn) * 0.45);
        vec3 pearlTint = mix(baseCol, vec3(0.97, 0.975, 1.0), 0.16 + 0.10 * J);
        baseCol = mix(baseCol, pearlTint, scattered);
        baseCol = mix(baseCol, vec3(1.0, 0.88, 0.56), swAfter * 0.72);
        vC = mix(baseCol, vec3(1.0, 0.98, 0.90), clamp(wave * 0.60 + swHit * 0.92 + glint * 0.28 * (1.0 - beadOn), 0.0, 1.0));

        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float dist = max(1.0, -mv.z);

        float isAccent = step(0.5, typ);
        float dustSz = (0.17 + J * 0.28 + isAccent * 0.24 + isGold * 0.14) * (1.0 + wave * 0.85 + swHit * 1.15 + glint * 0.45);
        float orbClass = fract(sampleKey * 31.731 + 0.213);
        float dreamBokeh = keepOrb * step(0.962, orbClass);
        // V3 珍珠黄金尺寸：既保有 A_Winter_Wish 般的温柔瓷光珠感，又绝不变成抢镜大灯泡
        float orbSz = mix(0.62 + J * 0.92 + isGold * 0.20, 1.58 + J * 0.90, dreamBokeh);
        float worldSz = mix(dustSz, orbSz, beadOn);
        float diameter = clamp(worldSz * uScale / dist, mix(1.4, 3.2, beadOn), mix(15.0, mix(17.5, 26.0, dreamBokeh), beadOn));
        float sprite = min(${isMobile ? '32.0' : '40.0'}, diameter * mix(1.0, mix(1.36, 1.88, dreamBokeh), beadOn));

        // 镜头近景柔隐 + 画面中心拍立得聚焦走廊适度避让大散景
        vec2 ndcXY = gl_Position.xy / max(1.0, gl_Position.w);
        float centerClear = mix(1.0, smoothstep(0.18, 0.58, length(ndcXY)), dreamBokeh);
        float nearDust = smoothstep(7.0, 24.0, dist);
        float nearFade = mix(1.0, smoothstep(16.0, 36.0, dist), beadOn);
        float topSafe = mix(1.0, 1.0 - smoothstep(0.76, 0.96, ndcXY.y) * 0.72, beadOn);

        float tw = 0.76 + 0.24 * sin(uTime * (1.1 + J * 1.9) + sampleKey * 48.0);
        float dustOp = ((0.20 + 0.28 * J + isAccent * 0.16) * tw * mix(0.32, 1.0, uIgnite) * (1.0 + uBreath * 0.22 + uHeartbeat * 0.35) + wave * 0.30 + swHit * 0.48) * mix(1.0, 0.48 * nearDust, scattered);
        float orbOp = mix(0.84 + 0.14 * J, 0.32 + 0.16 * J, dreamBokeh) * quiet * nearFade * topSafe * centerClear;
        float op = mix(dustOp, orbOp, beadOn) * uOpacity;

        vR = 0.88 * diameter / max(sprite, 1.0);
        vSoft = dreamBokeh * beadOn;
        vP = vec4(op, beadOn, tw, sprite);
        gl_PointSize = sprite;
      }`,
    fragmentShader: `precision highp float;
      varying vec3 vC;
      varying vec4 vP;
      varying float vR, vSoft;
      uniform float uGlow;
      void main(){
        vec2 q = gl_PointCoord * 2.0 - 1.0;
        float d = dot(q, q);
        if (d >= 1.0) discard;

        float op = vP.x, bead = vP.y, tw = vP.z, spritePx = vP.w;

        // 1. 细腻晶莹星尘态 (巡航星云光环)
        float dust = 0.0;
        if (bead < 1.0) {
          float dustScale = 0.88 / max(vR, 0.2);
          float dustD = d * dustScale * dustScale;
          dust = op * tw * exp(-dustD * 4.8) * (1.0 - smoothstep(0.62, 1.0, dustD));
        }
        if (bead <= 0.001) {
          gl_FragColor = vec4(vC * dust * (0.88 + 0.24 * uGlow), dust * 0.42);
          return;
        }

        // 2. V2 双层光珠：少量小颗珍珠 + 镜头上柔焦虹彩散景，拒绝「彩色灯泡海」
        float r = sqrt(max(1e-6, d));
        float aa = min(0.26, 0.95 / max(spritePx, 1.0));
        float glowGain = uGlow / (0.76 + 0.24 * uGlow);

        if (vSoft > 0.5) {
          // V4 光学梦光镜片：更小、更通透，以薄亮环与极轻的暖色色散取代 V3 的实心灰盘
          float br = vR * 0.80;
          float disc = 1.0 - smoothstep(br - aa * 2.2, br + aa * 0.75, r);
          float fRing = (r - br * 0.79) / max(0.032, br * 0.082);
          float ring = exp(-fRing * fRing) * disc;
          float fWarm = (r - br * 0.94) / max(0.04, br * 0.062);
          float warm = exp(-fWarm * fWarm) * disc;
          float fCool = (r - br * 0.66) / max(0.045, br * 0.085);
          float cool = exp(-fCool * fCool) * disc;
          float inner = 0.40 + 0.60 * (1.0 - smoothstep(0.0, br, r));
          vec3 bc = mix(vC, vec3(1.0, 0.975, 0.94), 0.30);
          float halo = exp(-d * 2.15) * (1.0 - smoothstep(0.76, 1.0, r)) * op * 0.20;
          float bodyA = op * disc * (0.075 + 0.065 * inner) + op * ring * 0.30;
          vec3 col = bc * (bodyA * 1.34 + halo * 0.56);
          col += vec3(1.0, 0.88, 0.76) * warm * op * 0.13;
          col += vec3(0.62, 0.86, 1.0) * cool * op * 0.10;
          col += vec3(1.0, 0.96, 0.92) * ring * op * 0.14;
          float alpha = clamp(bodyA * 0.34 + halo * 0.16, 0.0, 0.58);
          gl_FragColor = vec4(col * glowGain, alpha);
          return;
        }

        float bodyRadius = vR * 0.56;
        float edge = 1.0 - smoothstep(bodyRadius - aa, bodyRadius + aa, r);

        vec2 uv = q / max(bodyRadius, 0.05);
        float disk = dot(uv, uv);
        vec3 n = vec3(uv, sqrt(max(0.0, 1.0 - disk)));
        float light = clamp(dot(n, vec3(-0.43, -0.46, 0.776)), 0.0, 1.0);
        vec3 enamel = mix(vC, vec3(1.0, 0.975, 0.94), 0.16) * (0.56 + 0.44 * light);
        float pin = exp(-disk * 4.0);
        float shine = max(0.92 * pow(max(1e-4, light), 14.0), 0.84 * pin);
        enamel = mix(enamel, vec3(1.0), min(1.0, shine * (0.36 + 0.58 * uGlow)));

        float body = min(1.0, op * edge * (0.80 + 0.16 * tw));
        float falloff = exp(-d * 2.55) * (1.0 - smoothstep(0.68, 1.0, r));
        vec3 halo = mix(vC * vC, vC, 0.68) * (0.72 * falloff);
        vec3 emission = (halo + mix(vC, vec3(1.0, 0.975, 0.93), 0.72) * (0.21 * pin)) * (op * bead * glowGain);

        gl_FragColor = vec4(mix(vC * dust * (0.88 + 0.22 * uGlow), enamel * body, bead) + emission, mix(dust * 0.42, body, bead));
      }`
  });

  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 5;
  return { points, mat, count };
}

function clamp01(x) { return x < 0 ? 0 : (x > 1 ? 1 : x); }

// 选择性十字星芒辉光点 (移植自 A_Winter_Wish glowMat，无需 Bloom 即可点亮旋臂宝石星点与北极星)
function buildStarSparkles() {
  const N = 115;
  const pos = new Float32Array(N * 3);
  const data = new Float32Array(N * 4); // [size, intensity, spikeStrength, phase]
  const col = new Float32Array(N * 3);

  // 第 0 颗专门留给北极星 (世界局部坐标在 centerpiece 内部 (0, 17.8, 0))
  pos[0] = 0; pos[1] = 17.8; pos[2] = 0;
  data[0] = 7.4; data[1] = 1.0; data[2] = 0.95; data[3] = 0.0;
  col[0] = 1.0; col[1] = 0.94; col[2] = 0.78;

  for (let i = 1; i < N; i++) {
    const arm = (i % 2) * Math.PI;
    const t = Math.pow(Math.random(), 0.92);
    const rad = 18.0 + t * 34.0;
    const ang = arm + Math.log(rad / 18.0) * 2.18 + (Math.random() - 0.5) * 0.52;
    const y = (Math.random() - 0.5) * (1.2 + t * 2.2);
    pos[i * 3] = Math.cos(ang) * rad;
    pos[i * 3 + 1] = y;
    pos[i * 3 + 2] = Math.sin(ang) * rad;
    data[i * 4] = 1.4 + Math.random() * 2.4;
    data[i * 4 + 1] = 0.45 + Math.random() * 0.48;
    data[i * 4 + 2] = Math.random() < 0.35 ? 0.55 : 0.16;
    data[i * 4 + 3] = Math.random() * TAU;

    const r = Math.random();
    if (r < 0.42) { col[i * 3] = 0.78; col[i * 3 + 1] = 0.93; col[i * 3 + 2] = 1.0; }
    else if (r < 0.74) { col[i * 3] = 1.0; col[i * 3 + 1] = 0.80; col[i * 3 + 2] = 0.94; }
    else { col[i * 3] = 1.0; col[i * 3 + 1] = 0.91; col[i * 3 + 2] = 0.72; }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aData', new THREE.BufferAttribute(data, 4));
  geo.setAttribute('aCol', new THREE.BufferAttribute(col, 3));

  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false,
    uniforms: { uTime: { value: 0 }, uScale: { value: 600 }, uOpacity: { value: 1 }, uOpen: { value: 0 }, uStarBoost: { value: 0 } },
    vertexShader: `
      attribute vec4 aData; attribute vec3 aCol;
      uniform float uTime, uScale, uOpacity, uOpen, uStarBoost;
      varying vec3 vC; varying vec2 vD;
      void main(){
        float isNorth = step(6.0, aData.x);
        float keep = mix(1.0 - smoothstep(0.05, 0.55, uOpen), 1.0 - smoothstep(0.20, 0.82, uOpen), isNorth);
        float tw = 0.72 + 0.28 * sin(uTime * (1.8 + aData.z * 2.0) + aData.w);
        float alpha = aData.y * tw * keep * uOpacity * (1.0 + isNorth * uStarBoost * 0.9);
        if (alpha <= 0.004) {
          vD = vec2(0.0); vC = vec3(0.0);
          gl_Position = vec4(0.0, 0.0, 2.0, 1.0); gl_PointSize = 1.0; return;
        }
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float sz = aData.x * (1.0 + isNorth * uStarBoost * 0.55);
        gl_PointSize = clamp(sz * uScale / max(1.0, -mv.z), 2.0, 96.0);
        gl_Position = projectionMatrix * mv;
        vC = aCol;
        vD = vec2(alpha, aData.z);
      }`,
    fragmentShader: `precision highp float;
      varying vec3 vC; varying vec2 vD;
      void main(){
        vec2 p = gl_PointCoord * 2.0 - 1.0;
        float rr = dot(p, p);
        if (rr >= 1.0) discard;
        float r = sqrt(rr);
        float core = exp(-rr * 42.0);
        float halo = exp(-rr * 13.0) * 0.19 + exp(-rr * 6.5) * 0.07;
        float spike = (exp(-abs(p.x) * 86.0 - abs(p.y) * 5.8) + exp(-abs(p.y) * 86.0 - abs(p.x) * 5.8)) * (0.04 + 0.16 * vD.y);
        vec3 pin = vec3(1.0, 0.98, 0.94) * exp(-rr * 92.0) * (0.28 + 0.36 * vD.y);
        vec3 c = vC * (halo + 1.15 * core + spike) + pin;
        gl_FragColor = vec4(c, (1.0 - smoothstep(0.72, 1.0, r)) * vD.x);
      }`
  });

  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 8;
  return { points, mat };
}

// V5 2027 鎏金细线 + 边缘 Fresnel 高光 + 内发光芯 + 液态流金扫掠 (替换雾化白字)
function buildInlay2027() {
  const W = 1600, H = 520;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  drawFineDidoneText(cv.getContext('2d'), W, H, '2027');
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.NoColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.NormalBlending, fog: false, toneMapped: false,
    uniforms: {
      map: { value: tex }, uTime: { value: 0 }, uOpacity: { value: 1 },
      uWrite: { value: 0 }, uOpen: { value: 0 }, uBreath: { value: 0 }, uInlayVis: { value: 1 }
    },
    vertexShader: `varying vec2 vUv;
      void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `precision highp float;
      uniform sampler2D map; uniform float uTime, uOpacity, uWrite, uOpen, uBreath, uInlayVis;
      varying vec2 vUv;
      void main(){
        float openVis = (1.0 - smoothstep(0.06, 0.50, uOpen)) * uInlayVis;
        float sweep = uWrite * 1.18 - 0.06;
        float reveal = 1.0 - smoothstep(sweep - 0.055, sweep + 0.035, vUv.x);
        float fPen = (vUv.x - sweep) / 0.045;
        float pen = exp(-fPen * fPen) * step(0.02, uWrite) * step(uWrite, 0.99);
        float glyph = texture2D(map, vUv).a;
        if (glyph < 0.01 || openVis < 0.004) discard;

        // 4 采样近似笔画轮廓 Fresnel 高光与内部发光芯
        vec2 px = vec2(2.6 / 1600.0, 2.6 / 520.0);
        float aL = texture2D(map, vUv - vec2(px.x, 0.0)).a;
        float aR = texture2D(map, vUv + vec2(px.x, 0.0)).a;
        float aU = texture2D(map, vUv + vec2(0.0, px.y)).a;
        float aD = texture2D(map, vUv - vec2(0.0, px.y)).a;
        float minNb = min(min(aL, aR), min(aU, aD));
        float rim = clamp((glyph - minNb) * 1.85, 0.0, 1.0); // 边缘鎏金锐边
        float core = smoothstep(0.55, 0.98, minNb);          // 内发光象牙芯

        // 珠宝级拉丝香槟鎏金基底：深琥珀金底 → 香槟金中调 → 象牙白金顶高光
        float brush = sin(vUv.y * 120.0 + vUv.x * 18.0) * 0.03;
        float grad = clamp(vUv.y * 0.88 + brush + 0.08 * sin(vUv.x * 6.0 + uTime * 0.22), 0.0, 1.0);
        vec3 goldDeep = vec3(0.84, 0.63, 0.32);
        vec3 goldMid  = vec3(0.98, 0.86, 0.60);
        vec3 ivoryTop = vec3(1.00, 0.97, 0.88);
        vec3 col = mix(goldDeep, goldMid, smoothstep(0.05, 0.54, grad));
        col = mix(col, ivoryTop, smoothstep(0.52, 0.95, grad) * 0.72);

        // 内发光芯 + 笔画边缘香槟金 Fresnel 锐光
        col = mix(col, vec3(1.00, 0.98, 0.92), core * (0.34 + 0.10 * uBreath));
        col += vec3(1.00, 0.90, 0.64) * rim * 0.58;

        // 沿笔画横向流动的液态鎏金脉冲 + 慢速对角金属扫光
        float flow = exp(-pow((fract(vUv.x * 1.15 - uTime * 0.26) - 0.5) / 0.08, 2.0)) * 0.36;
        float diag = fract(uTime * 0.16) * 1.9 - 0.45;
        float fs = ((vUv.x + (1.0 - vUv.y) * 0.26) - diag) / 0.075;
        float sheen = exp(-fs * fs) * 0.46;
        col = mix(col, vec3(1.0, 0.99, 0.95), clamp(sheen + flow + pen * 0.88, 0.0, 1.0));

        float a = glyph * reveal * openVis * uOpacity * (0.96 + 0.03 * uBreath);
        gl_FragColor = vec4(col, clamp(a, 0.0, 0.99));
      }`
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(HERO_TEXT_W, HERO_TEXT_W * H / W), mat);
  mesh.position.set(0, 0.0, 0.03);
  mesh.renderOrder = 6;
  return { mesh, mat };
}

// 五道轻柔半透明星纱流光丝带 (完全取代生硬金属铁圈，赋予星云土星环空灵童话流动感)
function buildRingRibbons() {
  const group = new THREE.Group();
  const mats = [];
  const specs = [
    { r: 17.2, w: 0.72, y: 0.12, spd: 0.26, arc: Math.PI * 1.45, c1: [0.92, 0.96, 1.0], c2: [0.64, 0.88, 1.0], tiltX: 0.03, tiltZ: -0.02 },
    { r: 23.4, w: 1.25, y: 0.22, spd: 0.20, arc: Math.PI * 1.25, c1: [1.0, 0.88, 0.68], c2: [0.64, 0.88, 1.0], tiltX: 0.05, tiltZ: -0.03 },
    { r: 30.8, w: 1.55, y: -0.26, spd: -0.15, arc: Math.PI * 1.05, c1: [0.58, 0.86, 1.0], c2: [0.99, 0.68, 0.92], tiltX: -0.06, tiltZ: 0.05 },
    { r: 38.4, w: 1.35, y: 0.30, spd: 0.12, arc: Math.PI * 0.95, c1: [1.0, 0.78, 0.94], c2: [0.74, 0.64, 1.0], tiltX: 0.07, tiltZ: 0.04 },
    { r: 45.2, w: 1.15, y: -0.20, spd: -0.10, arc: Math.PI * 0.82, c1: [0.66, 0.88, 1.0], c2: [1.0, 0.88, 0.72], tiltX: -0.05, tiltZ: -0.04 }
  ];
  for (const sp of specs) {
    const segs = 96;
    const pos = [], uv = [], idx = [];
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const a = u * sp.arc;
      const rad = sp.r + Math.sin(u * Math.PI * 2.0) * 0.9;
      const cx = Math.cos(a) * rad, cz = Math.sin(a) * rad;
      pos.push(cx, sp.y - sp.w * 0.35, cz, cx * (1 + sp.w / rad), sp.y + sp.w * 0.35, cz * (1 + sp.w / rad));
      uv.push(u, 0, u, 1);
      if (i < segs) {
        const b = i * 2;
        idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, toneMapped: false,
      uniforms: {
        uOpacity: { value: 1 }, uOpen: { value: 0 }, uIgnite: { value: 1 },
        uC1: { value: new THREE.Color(...sp.c1) }, uC2: { value: new THREE.Color(...sp.c2) }
      },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `precision highp float;
        uniform float uOpacity, uOpen, uIgnite; uniform vec3 uC1, uC2; varying vec2 vUv;
        void main(){
          float vis = (1.0 - smoothstep(0.04, 0.50, uOpen)) * smoothstep(0.15, 0.95, uIgnite) * uOpacity;
          if (vis < 0.004) discard;
          float across = 1.0 - abs(vUv.y - 0.5) * 2.0;
          across = across * across;
          float head = smoothstep(0.0, 0.18, vUv.x) * pow(max(1e-4, 1.0 - vUv.x), 1.55);
          vec3 col = mix(uC1, uC2, vUv.x);
          gl_FragColor = vec4(col, clamp(across * head * 0.32 * vis, 0.0, 0.38));
        }`
    });
    const m = new THREE.Mesh(geo, mat);
    m.rotation.set(sp.tiltX, rand(TAU), sp.tiltZ);
    m.userData.spd = sp.spd;
    m.frustumCulled = false;
    m.renderOrder = 5;
    group.add(m);
    mats.push(mat);
  }
  return {
    group,
    mats,
    update(dt, op, open, ignite) {
      group.visible = op * (1 - smoothstep(0.04, 0.52, open)) > 0.005;
      for (const c of group.children) c.rotation.y += dt * c.userData.spd;
      for (const m of mats) {
        m.uniforms.uOpacity.value = op;
        m.uniforms.uOpen.value = open;
        m.uniforms.uIgnite.value = ignite;
      }
    }
  };
}

export function buildCenterpiece(assets, mats, isMobile) {
  const group = new THREE.Group();
  group.position.copy(CENTER);
  group.name = 'Centerpiece';

  const pal = computePaletteColors();

  // 非对称双旋臂星云光环 + 3D 奶霜光珠散开引擎 + 5 道轻柔星纱流光丝带 (舒展倾角 28°，呈现饱满立体的梦幻星云漩涡)
  const ringHolder = new THREE.Group();
  ringHolder.rotation.set(0.49, 0.05, -0.15);
  const nebula = buildGalaxyNebula(pal);
  ringHolder.add(nebula.mesh);
  const ring = buildGalaxyParticles(isMobile, pal);
  ringHolder.add(ring.points);
  const ribbons = buildRingRibbons();
  ringHolder.add(ribbons.group);
  group.add(ringHolder);

  // 旋臂选择性十字星芒 + 北极星耀斑
  const sparkles = buildStarSparkles();
  {
    const arr = sparkles.points.geometry.attributes.position.array;
    const q = new THREE.Quaternion().setFromEuler(ringHolder.rotation);
    const v = new THREE.Vector3();
    for (let i = 1; i < arr.length / 3; i++) {
      v.set(arr[i * 3], arr[i * 3 + 1], arr[i * 3 + 2]).applyQuaternion(q);
      arr[i * 3] = v.x; arr[i * 3 + 1] = v.y; arr[i * 3 + 2] = v.z;
    }
    sparkles.points.geometry.attributes.position.needsUpdate = true;
  }
  group.add(sparkles.points);

  // V5 零点白金冲击波光环（羽化薄纱光波，无硬边圆盘感）
  const shockGeo = new THREE.RingGeometry(0.65, 1.0, 128);
  shockGeo.rotateX(-Math.PI / 2);
  const shockMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, toneMapped: false,
    uniforms: { uProgress: { value: 0 }, uOpacity: { value: 0 } },
    vertexShader: `varying vec2 vLP; void main(){ vLP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `precision highp float;
      uniform float uProgress, uOpacity; varying vec2 vLP;
      void main(){
        if (uOpacity <= 0.002) discard;
        float r = length(vLP);
        // 纤细锐亮前沿 + 柔和向内羽化尾纱，彻底消除实心圆盘感
        float crest = exp(-pow((r - 0.91) / 0.038, 2.0));
        float veil = exp(-pow((r - 0.84) / 0.11, 2.0)) * 0.34;
        float mask = smoothstep(0.66, 0.78, r) * smoothstep(1.0, 0.95, r);
        float a = (crest + veil) * mask * uOpacity;
        vec3 col = mix(vec3(1.0, 0.98, 0.92), vec3(1.0, 0.84, 0.52), clamp(uProgress * 0.85 + (1.0 - crest) * 0.35, 0.0, 1.0));
        gl_FragColor = vec4(col, clamp(a, 0.0, 0.85));
      }`
  });
  const shockRing = new THREE.Mesh(shockGeo, shockMat);
  shockRing.visible = false;
  shockRing.renderOrder = 7;
  ringHolder.add(shockRing);

  // 梦幻星盘微细刻度丝环（与登车牌星盘呼应，极淡冰白香槟细丝慢旋，不抢 2027 主体）
  const astroGeo = new THREE.RingGeometry(17.2, 22.8, 128);
  astroGeo.rotateX(-Math.PI / 2);
  const astroMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, toneMapped: false,
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 1 }, uOpen: { value: 0 } },
    vertexShader: `varying vec2 vLP; void main(){ vLP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `precision highp float;
      uniform float uTime, uOpacity, uOpen; varying vec2 vLP;
      void main(){
        float vis = uOpacity * (1.0 - smoothstep(0.06, 0.45, uOpen));
        if (vis <= 0.004) discard;
        float r = length(vLP);
        float a = atan(vLP.y, vLP.x);
        float aSlow = a - uTime * 0.045;
        float aOpp = a + uTime * 0.032;
        float lineIn  = exp(-pow((r - 17.85) / 0.075, 2.0));
        float lineOut = exp(-pow((r - 21.95) / 0.070, 2.0)) * 0.72;
        // 36 细刻度 + 12 亮星点刻度
        float tick36 = smoothstep(0.90, 0.99, cos(aSlow * 36.0)) * smoothstep(18.0, 18.2, r) * smoothstep(19.05, 18.75, r);
        float tick12 = smoothstep(0.96, 0.998, cos(aOpp * 12.0)) * smoothstep(20.6, 20.9, r) * smoothstep(22.1, 21.85, r);
        float dashArc = smoothstep(0.25, 0.75, sin(aOpp * 24.0)) * exp(-pow((r - 20.20) / 0.055, 2.0)) * 0.48;
        float shimmer = 0.72 + 0.28 * sin(a * 4.0 - uTime * 1.1);
        float alpha = (lineIn * 0.55 + lineOut * 0.42 + tick36 * 0.52 + tick12 * 0.85 + dashArc) * shimmer * 0.20 * vis;
        vec3 col = mix(vec3(0.76, 0.90, 1.0), vec3(0.98, 0.88, 0.68), smoothstep(17.8, 22.0, r) * 0.65 + tick12 * 0.35);
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.34));
      }`
  });
  const astroRing = new THREE.Mesh(astroGeo, astroMat);
  astroRing.renderOrder = 4.5;
  ringHolder.add(astroRing);

  // V5：去掉「黑洞椭圆」，换成极淡的暖香槟径向背光，营造「光从 2027 字后透出」的悬浮感
  const coreVoidMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, toneMapped: false,
    uniforms: { uOpacity: { value: 1 }, uOpen: { value: 0 }, uBreath: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `precision highp float;
      varying vec2 vUv; uniform float uOpacity, uOpen, uBreath;
      void main(){
        vec2 p = (vUv - 0.5) * 2.0;
        float r2 = dot(p * vec2(0.88, 1.18), p * vec2(0.88, 1.18));
        if (r2 >= 1.0) discard;
        float glow = exp(-r2 * 3.8) * (1.0 - smoothstep(0.55, 1.0, r2));
        float a = glow * (0.20 + 0.05 * uBreath) * uOpacity * (1.0 - smoothstep(0.05, 0.55, uOpen));
        vec3 col = mix(vec3(0.95, 0.76, 0.44), vec3(1.00, 0.94, 0.80), exp(-r2 * 5.2));
        gl_FragColor = vec4(col, a);
      }`
  });
  const coreVoid = new THREE.Mesh(new THREE.PlaneGeometry(46, 30), coreVoidMat);
  coreVoid.position.set(0, 0.1, -1.2);
  coreVoid.renderOrder = 5;

  // 晶莹鎏金雕塑 Didone 2027
  const textHolder = new THREE.Group();
  textHolder.position.y = 0.5;
  textHolder.add(coreVoid);
  const text = buildTextPoints(isMobile);
  textHolder.add(text.points);
  const inlay = buildInlay2027();
  inlay.mesh.position.y = 0;
  textHolder.add(inlay.mesh);
  group.add(textHolder);

  const textGlowTex = new THREE.CanvasTexture(buildGlowTexture(128, 'rgba(255,228,176,0.34)', 'rgba(244,196,120,0.08)'));
  const textGlowMat = new THREE.SpriteMaterial({
    map: textGlowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false, toneMapped: false
  });
  const textGlow = new THREE.Sprite(textGlowMat);
  textGlow.scale.set(54, 25, 1);
  textGlow.renderOrder = 6;
  textHolder.add(textGlow);

  const textAuraTex = new THREE.CanvasTexture(buildGlowTexture(128, 'rgba(255,216,154,0.16)', 'rgba(182,216,255,0.06)'));
  const textAuraMat = new THREE.SpriteMaterial({
    map: textAuraTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false, toneMapped: false
  });
  const textAura = new THREE.Sprite(textAuraMat);
  textAura.scale.set(88, 50, 1);
  textAura.position.set(0, 0, -0.8);
  textAura.renderOrder = 5.5;
  textHolder.add(textAura);

  // 八芒冰晶北极星 (悬浮于星云环顶冠 y=18.2)
  const own = {};
  for (const mk of ['MAT_NorthStar', 'MAT_IceCrystal', 'MAT_Gold']) {
    if (!mats[mk]) continue;
    const cm = mats[mk].clone();
    cm.transparent = true;
    cm.fog = false;
    own[mk] = cm;
  }
  own.MAT_NorthStar.emissiveIntensity = 1.22;
  const star = new THREE.Group();
  const so = assets.GEO_NorthStar.clone(true);
  applyMaterials(so, own);
  star.add(so);
  star.position.set(0, 18.2, 0);
  star.scale.setScalar(1.26);
  group.add(star);

  const starHaloTex = new THREE.CanvasTexture(buildGlowTexture(256, 'rgba(255,240,210,0.46)', 'rgba(164,216,255,0.15)'));
  const starHaloMat = new THREE.SpriteMaterial({ map: starHaloTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false, toneMapped: false });
  const starHalo = new THREE.Sprite(starHaloMat);
  starHalo.position.set(0, 18.2, 0.2);
  starHalo.scale.set(13.0, 13.0, 1);
  starHalo.renderOrder = 9;
  group.add(starHalo);
  const starStreakMat = new THREE.SpriteMaterial({ map: starHaloTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false, toneMapped: false, color: 0xffeef8 });
  const starStreak = new THREE.Sprite(starStreakMat);
  starStreak.position.set(0, 18.2, 0.3);
  starStreak.scale.set(26, 2.6, 1);
  starStreak.renderOrder = 10;
  group.add(starStreak);

  let curOpen = 0;
  let curIgnite = 1;
  let curOpacity = 1;
  let curWrite = 1;

  return {
    group, ringHolder, textHolder, star, ring, nebula, text, sparkles, inlay, shockRing, own, coreVoidMat, textGlowMat, textAuraMat, starHaloMat, starStreakMat,
    setRiteState({ altKey, altMix = 0, shatter = 0, beatPop = 0, inlayVis = 1, heartbeat = 0, shockwave = 0 } = {}) {
      if (altKey) text.setAltShape(altKey);
      text.mat.uniforms.uAltMix.value = altMix;
      text.mat.uniforms.uShatter.value = shatter;
      text.mat.uniforms.uBeatPop.value = beatPop;
      inlay.mat.uniforms.uInlayVis.value = inlayVis;
      ring.mat.uniforms.uHeartbeat.value = heartbeat;
      nebula.mat.uniforms.uHeartbeat.value = heartbeat;
      ring.mat.uniforms.uShockwave.value = shockwave;
      nebula.mat.uniforms.uShockwave.value = shockwave;
      if (shockwave > 0.004 && shockwave < 0.996) {
        shockRing.visible = true;
        const rad = 14 + shockwave * 76;
        shockRing.scale.setScalar(rad);
        shockMat.uniforms.uProgress.value = shockwave;
        shockMat.uniforms.uOpacity.value = Math.sin(shockwave * Math.PI) * (1 - shockwave * 0.45) * 0.46 * curOpacity;
      } else {
        shockRing.visible = false;
      }
    },
    setDensity(d) {
      ring.mat.uniforms.uDensity.value = d;
    },
    setFade(k) {
      curOpacity = k;
      group.visible = k > 0.004;
      ring.mat.uniforms.uOpacity.value = k;
      nebula.mat.uniforms.uOpacity.value = k;
      text.mat.uniforms.uOpacity.value = k;
      inlay.mat.uniforms.uOpacity.value = k;
      sparkles.mat.uniforms.uOpacity.value = k;
      astroMat.uniforms.uOpacity.value = k;
      coreVoidMat.uniforms.uOpacity.value = k;
      const starOp = k * (1 - smoothstep(0.18, 0.72, curOpen));
      for (const mk in own) own[mk].opacity = starOp;
      star.visible = starOp > 0.01;
      starHaloMat.opacity = k * 0.46 * (1 - smoothstep(0.18, 0.72, curOpen));
      starStreakMat.opacity = k * 0.36 * (1 - smoothstep(0.18, 0.72, curOpen));
      starHalo.visible = star.visible;
      starStreak.visible = star.visible;
    },
    setScale(v) {
      ring.mat.uniforms.uScale.value = v;
      text.mat.uniforms.uScale.value = v;
      sparkles.mat.uniforms.uScale.value = v;
    },
    setOpen(open, orbitPhase = 0) {
      curOpen = open;
      ring.mat.uniforms.uOpen.value = open;
      ring.mat.uniforms.uOrbitPhase.value = orbitPhase;
      nebula.mat.uniforms.uOpen.value = open;
      text.mat.uniforms.uOpen.value = open;
      inlay.mat.uniforms.uOpen.value = open;
      inlay.mesh.visible = curOpacity * (1 - smoothstep(0.12, 0.56, open)) > 0.02;
      sparkles.mat.uniforms.uOpen.value = open;
      astroMat.uniforms.uOpen.value = open;
      astroRing.visible = curOpacity * (1 - smoothstep(0.06, 0.45, open)) > 0.01;
      coreVoidMat.uniforms.uOpen.value = open;
      const starOp = curOpacity * (1 - smoothstep(0.18, 0.72, open));
      for (const mk in own) own[mk].opacity = starOp;
      star.visible = starOp > 0.01;
      starHaloMat.opacity = starOp * 0.46;
      starStreakMat.opacity = starOp * 0.36;
      starHalo.visible = star.visible;
      starStreak.visible = star.visible;
      textGlowMat.opacity = curWrite * 0.48 * curOpacity * (1 - smoothstep(0.08, 0.60, open));
      textAuraMat.opacity = smoothstep(0.14, 0.86, curWrite) * 0.54 * curOpacity * (1 - smoothstep(0.05, 0.5, open));
    },
    setStyle({ blueHue = 0.56, pinkHue = 0.89, glowBrightness = 1.0 } = {}) {
      const p = computePaletteColors(blueHue, pinkHue);
      ring.mat.uniforms.uBlueDark.value.copy(p.bDark);
      ring.mat.uniforms.uBlueLight.value.copy(p.bLight);
      ring.mat.uniforms.uPinkDark.value.copy(p.pDark);
      ring.mat.uniforms.uPinkLight.value.copy(p.pLight);
      ring.mat.uniforms.uGlow.value = glowBrightness;
      nebula.mat.uniforms.uBlue.value.copy(p.bLight);
      nebula.mat.uniforms.uPink.value.copy(p.pLight);
      nebula.mat.uniforms.uGlow.value = glowBrightness;
      textGlowMat.color.setRGB(0.95, 0.94 + 0.04 * glowBrightness, 1.0);
      return p;
    },
    setStarBoost(b) {
      sparkles.mat.uniforms.uStarBoost.value = b;
      own.MAT_NorthStar.emissiveIntensity = 1.20 + b * 1.1;
      starHaloMat.opacity = (curOpacity * (1 - smoothstep(0.18, 0.72, curOpen))) * (0.46 + b * 0.20);
      starStreakMat.opacity = (curOpacity * (1 - smoothstep(0.18, 0.72, curOpen))) * (0.36 + b * 0.24);
    },
    getNorthStarWorldPos(out) {
      return star.getWorldPosition(out);
    },
    setIgnition(ignite, pulse, write) {
      curIgnite = ignite;
      curWrite = write;
      ring.mat.uniforms.uIgnite.value = ignite;
      ring.mat.uniforms.uPulse.value = pulse;
      nebula.mat.uniforms.uIgnite.value = ignite;
      nebula.mat.uniforms.uPulse.value = pulse;
      text.mat.uniforms.uWrite.value = write;
      inlay.mat.uniforms.uWrite.value = write;
      textGlowMat.opacity = write * 0.48 * curOpacity * (1 - smoothstep(0.08, 0.60, curOpen));
      textAuraMat.opacity = smoothstep(0.14, 0.86, write) * 0.54 * curOpacity * (1 - smoothstep(0.05, 0.5, curOpen));
      star.scale.setScalar(1.26 * (0.2 + 0.8 * smoothstep(0.25, 1.0, ignite)));
    },
    update(dt, t, breath, camera) {
      ring.mat.uniforms.uTime.value = t;
      ring.mat.uniforms.uBreath.value = breath;
      astroMat.uniforms.uTime.value = t;
      nebula.mat.uniforms.uTime.value = t;
      nebula.mat.uniforms.uBreath.value = breath;
      text.mat.uniforms.uTime.value = t;
      text.mat.uniforms.uBreath.value = breath;
      inlay.mat.uniforms.uTime.value = t;
      inlay.mat.uniforms.uBreath.value = breath;
      coreVoidMat.uniforms.uBreath.value = breath;
      sparkles.mat.uniforms.uTime.value = t;
      ribbons.update(dt, curOpacity, curOpen, curIgnite);
      star.rotation.y = t * 0.42;
      const twk = 0.88 + 0.12 * Math.sin(t * 1.7);
      starHalo.scale.setScalar(13.0 * (0.94 + 0.08 * twk));
      starStreak.scale.set(26.0 * (0.96 + 0.08 * Math.sin(t * 1.25 + 0.6)), 2.6, 1);
      if (camera) {
        const want = Math.atan2(camera.position.x - CENTER.x, camera.position.z - CENTER.z);
        textHolder.rotation.y = dampAngle(textHolder.rotation.y, want, 4.5, dt);
      }
    }
  };
}

// ---------------------------------------------------------------------------
// 9. 全景弧形欧式童话《2026 · 暮雪总站》 & 破云溶光《星轨石拱栈桥》
// ---------------------------------------------------------------------------
function buildSignTexture() {
  const cv = document.createElement('canvas');
  cv.width = 640; cv.height = 148;
  const c = cv.getContext('2d');
  const bg = c.createLinearGradient(0, 0, 0, 148);
  bg.addColorStop(0, '#162340'); bg.addColorStop(1, '#0b1224');
  c.fillStyle = bg;
  c.fillRect(0, 0, 640, 148);
  c.strokeStyle = '#f3d292';
  c.lineWidth = 4;
  c.strokeRect(8, 8, 624, 132);
  c.strokeStyle = 'rgba(243,210,146,0.45)';
  c.lineWidth = 1.5;
  c.strokeRect(15, 15, 610, 118);
  c.fillStyle = '#fff5d8';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = '600 46px "Songti SC","STSong","Noto Serif SC","SimSun",serif';
  c.shadowColor = 'rgba(255,214,136,0.75)';
  c.shadowBlur = 14;
  c.fillText('2026 · 暮雪总站', 320, 58);
  c.shadowBlur = 0;
  c.fillStyle = 'rgba(243,210,146,0.88)';
  c.font = '400 18px "Georgia",serif';
  c.fillText('GRAND ALPINE TERMINAL  ·  PLATFORM 01', 320, 108);
  return cv;
}

export function placeStation(assets, mats, track, sStation) {
  const st = assets.GEO_Station.clone(true);
  applyMaterials(st, mats);

  const P = new THREE.Vector3(), T = new THREE.Vector3(), U = new THREE.Vector3(), R = new THREE.Vector3();
  track.getPoint(sStation, P);
  track.getTangent(sStation, T);
  track.getUp(sStation, U);
  R.crossVectors(T, U).normalize();

  const holder = new THREE.Group();
  holder.add(st);

  const extraMats = [];
  const reg = (m) => {
    m.userData.baseOp = m.opacity !== undefined ? m.opacity : 1;
    m.userData.alwaysT = !!m.transparent;
    extraMats.push(m);
    return m;
  };

  // 弯曲坐标映射辅助：将站内轨道局部坐标 (xAlong, yBack, zUp) 映射至 Three.js 局部坐标
  const R_TR = 104.0;
  const toLocal = (xAlong, yBack, zUp) => {
    const ang = xAlong / R_TR;
    const rad = R_TR - yBack;
    return new THREE.Vector3(Math.sin(ang) * rad, zUp, -(R_TR - Math.cos(ang) * rad));
  };

  // 正面山花门楣《2026 · 暮雪总站》发光鎏金匾额 (前推至 yBack=1.74，彻底消除背板遮挡)
  const signTex = new THREE.CanvasTexture(buildSignTexture());
  signTex.colorSpace = THREE.SRGBColorSpace;
  const signMat = reg(new THREE.MeshBasicMaterial({ map: signTex, transparent: true, opacity: 0.98, side: THREE.DoubleSide, toneMapped: false }));
  const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(7.9, 1.66), signMat);
  signMesh.position.copy(toLocal(2.0, 1.74, 5.58));
  signMesh.rotation.y = -2.0 / R_TR;
  holder.add(signMesh);

  // 雨棚吊灯暖琥珀光晕 + 23:59 天文大钟暖辉 + 东广场祈愿星树顶星光晕 + 站前柔雾
  const lampGlowTex = new THREE.CanvasTexture(buildGlowTexture(128, 'rgba(255,224,166,0.92)', 'rgba(255,186,118,0.26)'));
  const mistTex = new THREE.CanvasTexture(buildGlowTexture(128, 'rgba(205,224,252,0.18)', 'rgba(255,212,168,0.08)'));

  for (let i = 0; i < 10; i++) {
    const lx = -33.0 + (i + 0.5) * 6.6;
    const lm = reg(new THREE.SpriteMaterial({
      map: lampGlowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.72, toneMapped: false
    }));
    const sp = new THREE.Sprite(lm);
    sp.position.copy(toLocal(lx, 5.75, 5.38));
    sp.scale.set(5.6, 5.6, 1);
    holder.add(sp);
  }

  // V5：24.8m 跨年钟楼真实发光表盘 + 动态指针（开场 23:59 → 盖章后缓缓走至 00:00）
  const clockCv = document.createElement('canvas');
  clockCv.width = 256; clockCv.height = 256;
  const clockCtx = clockCv.getContext('2d');
  const clockTex = new THREE.CanvasTexture(clockCv);
  clockTex.colorSpace = THREE.SRGBColorSpace;
  let lastClockP = -1;
  const drawClockFace = (p) => {
    const prog = Math.max(0, Math.min(1, p));
    if (Math.abs(prog - lastClockP) < 0.004) return;
    lastClockP = prog;
    const c = clockCtx, R = 128;
    c.clearRect(0, 0, 256, 256);
    const bg = c.createRadialGradient(R, R, 12, R, R, 114);
    bg.addColorStop(0, '#fff9e6');
    bg.addColorStop(0.75, '#f4d99e');
    bg.addColorStop(1, '#c89b52');
    c.fillStyle = bg;
    c.beginPath(); c.arc(R, R, 112, 0, TAU); c.fill();
    c.strokeStyle = '#6f4818'; c.lineWidth = 7;
    c.beginPath(); c.arc(R, R, 108, 0, TAU); c.stroke();
    c.strokeStyle = 'rgba(111,72,24,0.55)'; c.lineWidth = 2;
    c.beginPath(); c.arc(R, R, 92, 0, TAU); c.stroke();
    // 12 小时金色刻线
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * TAU - Math.PI / 2;
      const major = k % 3 === 0;
      c.strokeStyle = '#4a2c0c'; c.lineWidth = major ? 5.5 : 2.8;
      c.beginPath();
      c.moveTo(R + Math.cos(a) * (major ? 74 : 82), R + Math.sin(a) * (major ? 74 : 82));
      c.lineTo(R + Math.cos(a) * 98, R + Math.sin(a) * 98);
      c.stroke();
    }
    // 23:59 → 00:00：分针从 -6° 走到 0° (正 12 点)，时针微调对齐 12 点
    const minAng = -Math.PI / 2 - (1 - prog) * (Math.PI / 30);
    const hrAng = -Math.PI / 2 - (1 - prog) * (Math.PI / 360);
    c.lineCap = 'round';
    c.strokeStyle = '#2c1806'; c.lineWidth = 7.5;
    c.beginPath(); c.moveTo(R, R); c.lineTo(R + Math.cos(hrAng) * 52, R + Math.sin(hrAng) * 52); c.stroke();
    c.strokeStyle = '#3a2008'; c.lineWidth = 4.5;
    c.beginPath(); c.moveTo(R, R); c.lineTo(R + Math.cos(minAng) * 80, R + Math.sin(minAng) * 80); c.stroke();
    c.fillStyle = '#5a3610';
    c.beginPath(); c.arc(R, R, 7, 0, TAU); c.fill();
    clockTex.needsUpdate = true;
  };
  drawClockFace(0);
  {
    const dialMat = reg(new THREE.MeshBasicMaterial({ map: clockTex, transparent: true, opacity: 0.96, side: THREE.DoubleSide, toneMapped: false }));
    const dial = new THREE.Mesh(new THREE.CircleGeometry(1.55, 36), dialMat);
    dial.position.copy(toLocal(-8.8, 8.65, 16.41));
    dial.rotation.y = 8.8 / R_TR;
    holder.add(dial);

    const cm = reg(new THREE.SpriteMaterial({
      map: lampGlowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.82, toneMapped: false
    }));
    const csp = new THREE.Sprite(cm);
    csp.position.copy(toLocal(-8.8, 8.95, 16.41));
    csp.scale.set(7.6, 7.6, 1);
    holder.add(csp);
  }

  // 东广场祈愿星树顶星 & 钟楼尖顶星：清冷冰白星月柔晕（增添冬夜梦幻通透感，不偏橙黄）
  const coolStarTex = new THREE.CanvasTexture(buildGlowTexture(128, 'rgba(232,246,255,0.68)', 'rgba(148,204,255,0.14)'));
  {
    const tm = reg(new THREE.SpriteMaterial({
      map: coolStarTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.86, toneMapped: false
    }));
    const tsp = new THREE.Sprite(tm);
    tsp.position.copy(toLocal(34.5, 5.8, 10.22));
    tsp.scale.set(6.2, 6.2, 1);
    holder.add(tsp);

    const bm = reg(new THREE.SpriteMaterial({
      map: lampGlowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.36, toneMapped: false
    }));
    const bsp = new THREE.Sprite(bm);
    bsp.position.copy(toLocal(34.5, 5.8, 5.2));
    bsp.scale.set(8.2, 9.2, 1);
    holder.add(bsp);

    // 钟楼八角尖顶星辰冰蓝月华
    const sm = reg(new THREE.SpriteMaterial({
      map: coolStarTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.80, toneMapped: false
    }));
    const ssp = new THREE.Sprite(sm);
    ssp.position.copy(toLocal(-8.8, 11.85, 28.08));
    ssp.scale.set(5.4, 5.4, 1);
    holder.add(ssp);
  }

  for (let i = 0; i < 7; i++) {
    const lx = -32 + i * 10.6;
    const mm = reg(new THREE.SpriteMaterial({
      map: mistTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.28
    }));
    const sp = new THREE.Sprite(mm);
    sp.position.copy(toLocal(lx, 1.5, 1.4 + (i % 2) * 0.7));
    sp.scale.set(16, 5.5, 1);
    holder.add(sp);
  }

  // GEO_Station 原点即为轨面中心且已烘焙 R=104m 曲率，直接精准对齐轨道中心 P!
  const m = new THREE.Matrix4().makeBasis(T, U, R);
  holder.quaternion.setFromRotationMatrix(m);
  holder.position.copy(P);
  holder.scale.setScalar(1.04);
  return { holder, pos: holder.position.clone(), extraMats, setClockProgress: drawClockFace };
}

// ---------------------------------------------------------------------------
// 9B. 破云溶光《星轨石拱栈桥》(8 跨欧式石拱高架桥承接列车昂首升空，末段渐化为冰晶星光!)
// ---------------------------------------------------------------------------
export function buildViaduct(assets, mats, track, sLift) {
  const group = new THREE.Group();
  group.name = 'Viaduct';
  if (!assets || !assets.GEO_ViaductSpan) return { group, setOpacity() {} };

  const spanEntries = [];
  const P = new THREE.Vector3(), T = new THREE.Vector3(), U = new THREE.Vector3(), R = new THREE.Vector3();
  const N_SPANS = 8;
  const SPAN_STEP = 14.2;

  for (let i = 0; i < N_SPANS; i++) {
    const s = sLift - 2.0 + i * SPAN_STEP;
    track.getPoint(s, P);
    track.getTangent(s, T);
    track.getUp(s, U);
    R.crossVectors(T, U).normalize();

    // 后 3 跨随高度渐变为半透明冰晶幻影拱桥，自然过渡至纯粹发光星轨!
    const crystalMix = smoothstep(3.8, 7.2, i);
    const baseOp = 1.0 - smoothstep(4.2, 7.6, i) * 0.78;
    const ownMats = {};
    const matList = [];
    for (const k in mats) {
      const cm = mats[k].clone();
      cm.transparent = true;
      if (crystalMix > 0.02 && cm.color) {
        cm.color.lerp(new THREE.Color(0x88ccff), crystalMix * 0.65);
        if (cm.emissive) {
          cm.emissive.lerp(new THREE.Color(0x4a90e2), crystalMix * 0.75);
          cm.emissiveIntensity = (cm.emissiveIntensity || 0.2) + crystalMix * 0.85;
        }
      }
      ownMats[k] = cm;
      matList.push(cm);
    }

    const rawSpan = assets.GEO_ViaductSpan.clone(true);
    applyMaterials(rawSpan, ownMats);
    // 必须用外层 Group 包裹 meshopt 量化节点，保留其内置反量化缩放矩阵!
    const span = new THREE.Group();
    span.add(rawSpan);
    const basis = new THREE.Matrix4().makeBasis(T, U, R);
    span.quaternion.setFromRotationMatrix(basis);
    span.position.copy(P);
    span.scale.set(1.03, 1.04, 1.08);
    group.add(span);
    spanEntries.push({ span, matList, baseOp });
  }

  return {
    group,
    setOpacity(op) {
      group.visible = op > 0.01;
      for (const e of spanEntries) {
        const finalOp = e.baseOp * op;
        e.span.visible = finalOp > 0.015;
        for (const m of e.matList) m.opacity = finalOp;
      }
    }
  };
}

// ---------------------------------------------------------------------------
// 10. 360° 真立体梦幻星河 (体积星云云团 + 3D 纵深星团 + 3 条宇宙星河丝带 + 前景浅景深散景)
// ---------------------------------------------------------------------------
export function buildDeepCosmos(isMobile) {
  const group = new THREE.Group();
  group.position.copy(CENTER);
  group.name = 'DeepCosmos';
  const pal = computePaletteColors();

  // A. 28 朵真 3D 体积星云云团 (分布在 360° 空间 r=135..285，拖动/移动鼠标呈现丰富立体视差)
  const cloudCount = isMobile ? 18 : 28;
  const cloudGeo = new THREE.PlaneGeometry(1, 1);
  const cloudItems = [];
  const cloudMats = [];
  const cloudSharedBlue = { value: pal.bLight.clone() };
  const cloudSharedPink = { value: pal.pLight.clone() };

  for (let i = 0; i < cloudCount; i++) {
    const phi = (i / cloudCount) * TAU + rand(-0.22, 0.22);
    // 沿倾斜银河面偏聚分布，同时覆盖上下左右 360°
    const bandY = Math.sin(phi + 0.5) * 0.34 + (Math.random() - 0.5) * 0.78;
    const elev = Math.max(-0.62, Math.min(0.68, bandY));
    const r = 135 + Math.pow(Math.random(), 0.8) * 155;
    const x = Math.cos(phi) * Math.cos(elev) * r;
    const y = Math.sin(elev) * r;
    const z = Math.sin(phi) * Math.cos(elev) * r;
    const sz = rand(105, 195);
    const kind = i % 3; // 0=冰蓝, 1=樱粉紫, 2=淡紫香槟

    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false,
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0 },
        uSeed: { value: rand(10, 90) },
        uKind: { value: kind },
        uBlue: cloudSharedBlue,
        uPink: cloudSharedPink
      },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `precision highp float;
        uniform float uTime, uOpacity, uSeed, uKind;
        uniform vec3 uBlue, uPink;
        varying vec2 vUv;
        ${NOISE_GLSL}
        void main(){
          if (uOpacity < 0.004) discard;
          vec2 p = (vUv - 0.5) * 2.0;
          float rr = dot(p, p);
          if (rr >= 1.0) discard;
          // 完全羽化的高斯边缘，绝不出现方形贴片痕迹
          float env = exp(-rr * 3.1) * (1.0 - smoothstep(0.58, 1.0, rr));
          float n1 = fbm(p * 1.9 + vec2(uSeed, uTime * 0.008));
          float n2 = fbm(p * 3.6 - vec2(uSeed * 0.7, -uTime * 0.011));
          float wisps = smoothstep(0.24, 0.86, n1 * 0.62 + n2 * 0.38);

          vec3 c1 = mix(vec3(0.30, 0.60, 1.0), uBlue, 0.52);
          vec3 c2 = mix(vec3(0.96, 0.52, 0.86), uPink, 0.55);
          vec3 c3 = vec3(0.56, 0.42, 0.94);
          vec3 col = uKind < 0.5 ? mix(c1, c3, n2 * 0.55)
            : (uKind < 1.5 ? mix(c2, c3, n1 * 0.45) : mix(c3, vec3(1.0, 0.84, 0.66), smoothstep(0.45, 0.85, n2) * 0.52));

          float a = env * wisps * 0.112 * uOpacity;
          gl_FragColor = vec4(col, a);
        }`
    });
    const mesh = new THREE.Mesh(cloudGeo, mat);
    mesh.position.set(x, y, z);
    mesh.scale.set(sz * rand(1.05, 1.45), sz * rand(0.72, 1.05), 1);
    mesh.renderOrder = -4;
    mesh.frustumCulled = false;
    group.add(mesh);
    cloudItems.push({ mesh, rot: rand(TAU) });
    cloudMats.push(mat);
  }

  // B. 3,200 颗真 3D 纵深星辰 + 10 簇立体星团 + 前景浅景深散景微尘 (强视差层次)
  const starN = isMobile ? 1800 : 3200;
  const sPos = new Float32Array(starN * 3);
  const sCol = new Float32Array(starN * 3);
  const sData = new Float32Array(starN * 4); // [size, alpha, phase, layer(0=deep,1=bokehFg)]

  // 10 个 3D 星团中心
  const clusters = [];
  for (let c = 0; c < 10; c++) {
    const a = (c / 10) * TAU + rand(-0.2, 0.2);
    const el = rand(-0.45, 0.52);
    const rr = rand(115, 215);
    clusters.push([Math.cos(a) * Math.cos(el) * rr, Math.sin(el) * rr, Math.sin(a) * Math.cos(el) * rr]);
  }

  for (let i = 0; i < starN; i++) {
    let x, y, z, sz, al, layer = 0;
    if (i < 12) {
      // V5 散景重做：最多 12 个暖金/冰白空心光学光圈，严格分布于画面外缘边角，带猫眼微畸变
      const cornerAng = (i / 12) * TAU + 0.25;
      const rRing = 82 + (i % 3) * 14;
      x = Math.cos(cornerAng) * rRing;
      y = Math.sin(cornerAng) * (36 + (i % 2) * 14);
      z = 48 + (i % 4) * 10;
      sz = rand(1.45, 2.35);
      al = rand(0.18, 0.30);
      layer = 1;
    } else if (i < starN * 0.34) {
      // 10 簇立体璀璨星团
      const cl = clusters[i % clusters.length];
      const sp = Math.pow(Math.random(), 1.6) * 26;
      const a = rand(TAU), u = rand(-1, 1), r2 = Math.sqrt(1 - u * u);
      x = cl[0] + Math.cos(a) * r2 * sp;
      y = cl[1] + u * sp * 0.78;
      z = cl[2] + Math.sin(a) * r2 * sp;
      sz = rand(0.45, 1.35);
      al = rand(0.45, 0.92);
    } else {
      // 360° 宽广倾斜 3D 银河星带
      const a = rand(TAU);
      const r = 82 + Math.pow(Math.random(), 0.78) * 225;
      const tilt = Math.sin(a + 0.55) * 0.38;
      const el = tilt + (Math.random() + Math.random() + Math.random() - 1.5) * 0.58;
      x = Math.cos(a) * Math.cos(el) * r;
      y = Math.sin(el) * r;
      z = Math.sin(a) * Math.cos(el) * r;
      sz = Math.random() < 0.12 ? rand(1.0, 1.85) : rand(0.32, 0.88);
      al = rand(0.36, 0.85);
    }
    sPos[i * 3] = x; sPos[i * 3 + 1] = y; sPos[i * 3 + 2] = z;
    sData[i * 4] = sz; sData[i * 4 + 1] = al; sData[i * 4 + 2] = rand(TAU); sData[i * 4 + 3] = layer;

    const k = Math.random();
    if (layer > 0.5) {
      // 空心光圈散景只用香槟金与冰白
      if (i % 2 === 0) { sCol[i * 3] = 1.00; sCol[i * 3 + 1] = 0.86; sCol[i * 3 + 2] = 0.58; }
      else { sCol[i * 3] = 0.88; sCol[i * 3 + 1] = 0.95; sCol[i * 3 + 2] = 1.00; }
    } else if (k < 0.52) { sCol[i * 3] = 0.82; sCol[i * 3 + 1] = 0.92; sCol[i * 3 + 2] = 1.0; }
    else if (k < 0.88) { sCol[i * 3] = 1.0; sCol[i * 3 + 1] = 0.88; sCol[i * 3 + 2] = 0.66; }
    else { sCol[i * 3] = 1.0; sCol[i * 3 + 1] = 0.78; sCol[i * 3 + 2] = 0.80; }
  }

  const sGeo = new THREE.BufferGeometry();
  sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  sGeo.setAttribute('aCol', new THREE.BufferAttribute(sCol, 3));
  sGeo.setAttribute('aData', new THREE.BufferAttribute(sData, 4));

  const starMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false,
    uniforms: { uTime: { value: 0 }, uScale: { value: 600 }, uOpacity: { value: 0 } },
    vertexShader: `
      attribute vec3 aCol; attribute vec4 aData;
      uniform float uTime, uScale, uOpacity;
      varying vec3 vC; varying float vA, vLayer; varying vec2 vNdc;
      void main(){
        if (uOpacity < 0.004) {
          vA = 0.0; vC = vec3(0.0); vLayer = 0.0; vNdc = vec2(0.0);
          gl_Position = vec4(0.0, 0.0, 2.0, 1.0); gl_PointSize = 1.0; return;
        }
        vec3 p = position;
        float drift = mix(0.25, 1.4, aData.w);
        p.x += sin(uTime * 0.24 + aData.z * 7.0) * drift;
        p.y += cos(uTime * 0.20 + aData.z * 5.0) * drift;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float d = max(1.0, -mv.z);
        vNdc = gl_Position.xy / max(1.0, gl_Position.w);
        // 散景仅保留画面边角，中心 2027 区域完全干净无灰圆
        float cornerOnly = mix(1.0, smoothstep(0.45, 0.82, length(vNdc)), aData.w);
        float tw = 0.62 + 0.38 * sin(uTime * (1.1 + aData.x * 0.9) + aData.z * 16.0);
        gl_PointSize = clamp(aData.x * uScale / d, 1.4, mix(14.0, 32.0, aData.w));
        vC = aCol;
        vA = aData.y * tw * uOpacity * cornerOnly * smoothstep(mix(10.0, 14.0, aData.w), mix(28.0, 32.0, aData.w), d);
        vLayer = aData.w;
      }`,
    fragmentShader: `precision highp float;
      varying vec3 vC; varying float vA, vLayer; varying vec2 vNdc;
      void main(){
        vec2 q = gl_PointCoord * 2.0 - 1.0;
        float rr = dot(q, q);
        if (rr >= 1.0 || vA <= 0.002) discard;
        // 远景星辰带锐利星核；前景升级为通透空心光学光圈 + 边角猫眼轻微压扁
        float sharp = exp(-rr * 16.0) + exp(-rr * 4.5) * 0.28;
        vec2 nDir = length(vNdc) > 0.01 ? normalize(vNdc) : vec2(1.0, 0.0);
        float catAmt = clamp(length(vNdc) * 0.34, 0.0, 0.36);
        vec2 qCat = q + nDir * dot(q, nDir) * catAmt;
        float rCat = length(qCat);
        if (vLayer > 0.5 && rCat >= 1.0) discard;
        float ring = exp(-pow((rCat - 0.82) / 0.075, 2.0)) * (1.0 - smoothstep(0.90, 1.0, rCat));
        float hollow = (1.0 - smoothstep(0.84, 1.0, rCat)) * 0.045;
        float bokeh = ring * 0.82 + hollow;
        vec3 bcol = mix(vC, vec3(1.0, 0.97, 0.90), 0.28);
        float shape = mix(sharp, bokeh, vLayer);
        vec3 col = mix(mix(vC, vec3(1.0, 0.98, 0.95), exp(-rr * 26.0) * 0.45), bcol * 1.15, vLayer);
        gl_FragColor = vec4(col, clamp(shape * vA, 0.0, 0.92));
      }`
  });
  const starField = new THREE.Points(sGeo, starMat);
  starField.frustumCulled = false;
  starField.renderOrder = -3;
  group.add(starField);

  // C. 3 条轻盈舒展的 3D 宇宙流光星河丝带 (把中央双旋臂与 360° 浩瀚星海无缝连成一体)
  const ribbonMats = [];
  const ribbonSpecs = [
    { r0: 92, r1: 185, y0: -28, y1: 58, a0: -2.4, arc: 3.9, w: 18, phase: 0.4, colA: [0.44, 0.80, 1.0], colB: [0.96, 0.58, 0.90] },
    { r0: 108, r1: 205, y0: 44, y1: -34, a0: 0.6, arc: 3.6, w: 22, phase: 2.1, colA: [0.96, 0.62, 0.92], colB: [0.58, 0.46, 0.98] },
    { r0: 122, r1: 218, y0: -18, y1: 36, a0: 2.8, arc: 3.4, w: 16, phase: 4.3, colA: [0.50, 0.88, 0.98], colB: [1.0, 0.86, 0.64] }
  ];
  for (const sp of ribbonSpecs) {
    const segU = 72;
    const pos = [], uv = [], idx = [];
    for (let i = 0; i <= segU; i++) {
      const u = i / segU;
      const a = sp.a0 + u * sp.arc;
      const rad = sp.r0 + (sp.r1 - sp.r0) * u + Math.sin(u * Math.PI * 2.0 + sp.phase) * 14;
      const cy = sp.y0 + (sp.y1 - sp.y0) * u + Math.sin(u * Math.PI * 3.0 + sp.phase) * 12;
      const cx = Math.cos(a) * rad, cz = Math.sin(a) * rad;
      const hw = sp.w * (0.45 + 0.55 * Math.sin(u * Math.PI));
      const tilt = Math.sin(u * Math.PI * 2.0 + sp.phase) * 0.55;
      const nx = -Math.sin(a) * Math.sin(tilt), ny = Math.cos(tilt), nz = Math.cos(a) * Math.sin(tilt);
      pos.push(cx - nx * hw, cy - ny * hw, cz - nz * hw);
      pos.push(cx + nx * hw, cy + ny * hw, cz + nz * hw);
      uv.push(u, 0, u, 1);
      if (i < segU) {
        const k = i * 2;
        idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      }
    }
    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    rGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    rGeo.setIndex(idx);
    const rMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, toneMapped: false,
      uniforms: {
        uTime: { value: 0 }, uOpacity: { value: 0 }, uPhase: { value: sp.phase },
        uColA: { value: new THREE.Color(...sp.colA) }, uColB: { value: new THREE.Color(...sp.colB) }
      },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `precision highp float;
        uniform float uTime, uOpacity, uPhase;
        uniform vec3 uColA, uColB;
        varying vec2 vUv;
        ${NOISE_GLSL}
        void main(){
          if (uOpacity < 0.004) discard;
          float u = vUv.x, v = vUv.y;
          float ends = smoothstep(0.0, 0.22, u) * smoothstep(1.0, 0.78, u);
          float across = pow(max(1e-4, 1.0 - abs(v - 0.5) * 2.0), 2.1);
          float flow = fbm(vec2(u * 8.0 - uTime * 0.06 + uPhase, v * 2.4));
          float strands = pow(max(1e-4, 0.5 + 0.5 * sin(v * 14.0 + flow * 6.0 - uTime * 0.45)), 2.8);
          vec3 col = mix(uColA, uColB, smoothstep(0.15, 0.85, u + (flow - 0.5) * 0.25));
          float a = ends * across * (0.28 + 0.72 * strands) * (0.55 + 0.45 * flow) * 0.145 * uOpacity;
          gl_FragColor = vec4(col, a);
        }`
    });
    const rMesh = new THREE.Mesh(rGeo, rMat);
    rMesh.frustumCulled = false;
    rMesh.renderOrder = -2;
    group.add(rMesh);
    ribbonMats.push(rMat);
  }

  return {
    group,
    setScale(v) { starMat.uniforms.uScale.value = v; },
    setStyle(p) {
      if (!p) return;
      cloudSharedBlue.value.copy(p.bLight);
      cloudSharedPink.value.copy(p.pLight);
    },
    update(t, camera, opacity, open = 0) {
      // 散开陶瓷光珠模式时稍微柔和降低远景云团亮度，让光珠与拍立得更聚焦清透
      const op = opacity * (1 - open * 0.30);
      group.visible = op > 0.005;
      if (!group.visible) return;
      group.rotation.y = t * 0.0045;
      starMat.uniforms.uTime.value = t;
      starMat.uniforms.uOpacity.value = op;
      for (let i = 0; i < cloudMats.length; i++) {
        cloudMats[i].uniforms.uTime.value = t;
        cloudMats[i].uniforms.uOpacity.value = op;
        if (camera) {
          cloudItems[i].mesh.quaternion.copy(camera.quaternion);
          cloudItems[i].mesh.rotateZ(cloudItems[i].rot + t * 0.008);
        }
      }
      for (const m of ribbonMats) {
        m.uniforms.uTime.value = t;
        m.uniforms.uOpacity.value = op * (1 - open * 0.38);
      }
    }
  };
}

// ---------------------------------------------------------------------------
// 11. 高空下方「星夜云海」(黄金三分法云海地平线：翻涌的靛紫月光银边云毯，柔化下方视野并衬托穿云而上的发光星轨)
// ---------------------------------------------------------------------------
export function buildCloudSea() {
  const group = new THREE.Group();
  group.name = 'CloudSea';
  const mats = [];

  // 双层低远空星夜云毯 (y=62 / y=46)，在星系全景与随车视角下绝不横切遮挡星空，仅在「星夜云海」下铺展成梦幻月华粉蓝云天际!
  const layers = [
    { y: 62, r: 620, op: 0.44, spd: 0.007, hole: 52 },
    { y: 46, r: 760, op: 0.34, spd: -0.005, hole: 36 }
  ];

  for (const cfg of layers) {
    const geo = new THREE.PlaneGeometry(cfg.r * 2, cfg.r * 2, 1, 1);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, toneMapped: false,
      uniforms: {
        uTime: { value: 0 }, uOpacity: { value: 0 },
        uMaxR: { value: cfg.r }, uBaseOp: { value: cfg.op }, uSpd: { value: cfg.spd }, uHole: { value: cfg.hole }
      },
      vertexShader: `varying vec3 vWorld;
        void main(){
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorld = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `precision highp float;
        uniform float uTime, uOpacity, uMaxR, uBaseOp, uSpd, uHole;
        varying vec3 vWorld;
        ${NOISE_GLSL}
        void main(){
          if (uOpacity < 0.005) discard;
          vec2 p = vWorld.xz;
          float r = length(p);
          float outer = smoothstep(uMaxR, uMaxR * 0.28, r);
          if (outer < 0.002) discard;

          vec2 uv = p * 0.0058 + vec2(uTime * uSpd, -uTime * uSpd * 0.6);
          float c1 = fbm(uv);
          float c2 = fbm(uv * 2.15 - vec2(uTime * uSpd * 1.3, 3.1));
          float c3 = fbm(uv * 4.2 + vec2(5.4, -uTime * uSpd * 1.8));
          float shapeN = c1 * 0.54 + c2 * 0.31 + c3 * 0.15;
          float puffs = smoothstep(0.38, 0.76, shapeN);
          float billow = smoothstep(0.52, 0.78, c2 * 0.64 + c3 * 0.36);

          float gap = mix(0.20, 1.0, smoothstep(uHole, uHole + 115.0, r));
          float a = outer * puffs * gap * uBaseOp * uOpacity;

          // 使用 Additive 通透发光云纱：冰蓝银峰 + 樱粉星雾，云隙自然透出浩瀚繁星，绝不糊成灰紫泥雾!
          vec3 cIce = vec3(0.24, 0.48, 0.92);
          vec3 cPearl = vec3(0.62, 0.82, 1.00);
          vec3 cSakura = vec3(0.84, 0.54, 0.92);
          vec3 col = mix(cIce, cPearl, billow * 0.75);
          col = mix(col, cSakura, smoothstep(0.46, 0.84, c1) * 0.45);
          gl_FragColor = vec4(col, clamp(a, 0.0, 0.46));
        }`
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = cfg.y;
    mesh.renderOrder = 2;
    mesh.frustumCulled = false;
    group.add(mesh);
    mats.push(mat);
  }

  return {
    group,
    update(t, opacity) {
      group.visible = opacity > 0.005;
      if (!group.visible) return;
      for (const m of mats) {
        m.uniforms.uTime.value = t;
        m.uniforms.uOpacity.value = opacity;
      }
    }
  };
}

// ---------------------------------------------------------------------------
// 12. 穿云升空星雾团 (列车驶离冰晶石拱桥冲上星海时，穿行而过的梦幻粉蓝发光流云，柔化天地过渡!)
// ---------------------------------------------------------------------------
export function buildAscentClouds(track) {
  const group = new THREE.Group();
  group.name = 'AscentClouds';
  const tex = new THREE.CanvasTexture(buildGlowTexture(128, 'rgba(196,226,255,0.42)', 'rgba(244,182,232,0.10)'));
  const items = [];
  const P = new THREE.Vector3(), T = new THREE.Vector3(), U = new THREE.Vector3(), R = new THREE.Vector3();

  for (let i = 0; i < 18; i++) {
    const f = i / 17;
    const s = track.sLift + 45 + f * Math.max(80, (track.La - track.sLift - 75));
    track.getPoint(s, P);
    track.getTangent(s, T);
    track.getUp(s, U);
    R.crossVectors(T, U).normalize();

    const side = (i % 2 === 0 ? 1 : -1) * (10 + (i % 3) * 11);
    const upOff = ((i % 4) - 1.8) * 5.5;
    const m = new THREE.SpriteMaterial({
      map: tex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false, toneMapped: false,
      color: i % 3 === 0 ? 0xffd2f4 : (i % 3 === 1 ? 0xbce2ff : 0xe4d4ff)
    });
    const sp = new THREE.Sprite(m);
    sp.position.copy(P).addScaledVector(R, side).addScaledVector(U, upOff);
    const sz = 44 + (i % 4) * 14;
    sp.scale.set(sz * 1.45, sz * 0.72, 1);
    sp.renderOrder = 3;
    group.add(sp);
    items.push({ sp, m, baseY: sp.position.y, phase: i * 1.3 });
  }

  return {
    group,
    update(t, opacity) {
      group.visible = opacity > 0.005;
      if (!group.visible) return;
      for (const it of items) {
        it.m.opacity = 0.42 * opacity * (0.78 + 0.22 * Math.sin(t * 0.6 + it.phase));
        it.sp.position.y = it.baseY + Math.sin(t * 0.45 + it.phase) * 1.8;
      }
    }
  };
}