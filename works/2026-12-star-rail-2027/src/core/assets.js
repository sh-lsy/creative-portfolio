// GLB 资产加载 + 材质映射
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

function b64ToBuffer(b64) {
  const bin = atob(b64);
  const len = bin.length;
  const u8 = new Uint8Array(len);
  for (let i = 0; i < len; i++) u8[i] = bin.charCodeAt(i);
  return u8.buffer;
}

export async function loadAssets() {
  const node = document.getElementById('gift-assets');
  const buf = b64ToBuffer(node.textContent.trim());
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.parseAsync(buf, '');
  const map = {};
  const WANT = [
    'GEO_Loco', 'GEO_Carriage', 'GEO_TailCar', 'GEO_Station',
    'GEO_ViaductSpan', 'GEO_Pine', 'GEO_Chalet',
    'GEO_2027', 'GEO_NorthStar', 'GEO_RingA', 'GEO_RingB', 'GEO_RingC'
  ];
  gltf.scene.updateMatrixWorld(true);
  for (const name of WANT) {
    const o = gltf.scene.getObjectByName(name);
    if (o) map[name] = o;   // 注意: 量化压缩把缩放/平移放在节点上, 不可重置
  }
  return map;
}

// ---------------------------------------------------------------------------
const MATS = {};
function std(name, color, metalness, roughness, extra) {
  const m = new THREE.MeshStandardMaterial(Object.assign({
    name, color, metalness, roughness
  }, extra || {}));
  MATS[name] = m;
  return m;
}

export function buildMaterials() {
  std('MAT_LocoBody', 0x0d152b, 0.55, 0.40);
  std('MAT_Iron', 0x080b14, 0.70, 0.50);
  std('MAT_Brass', 0xd8a45c, 1.0, 0.26, { envMapIntensity: 1.5 });
  std('MAT_Copper', 0xc0663a, 1.0, 0.30, { envMapIntensity: 1.4 });
  std('MAT_Silver', 0x9fb2cc, 1.0, 0.28, { envMapIntensity: 1.3 });
  std('MAT_Roof', 0x0c111f, 0.40, 0.55);
  std('MAT_CarBody', 0x111b36, 0.45, 0.42);
  std('MAT_CarTrim', 0xdcb26c, 1.0, 0.28, { envMapIntensity: 1.5 });
  std('MAT_StationStone', 0x1d2942, 0.08, 0.80, { emissive: 0x0c1324, emissiveIntensity: 0.35 });
  std('MAT_WarmStone', 0x3a4a6e, 0.06, 0.74, { emissive: 0x1a2238, emissiveIntensity: 0.42 });
  std('MAT_StationRoof', 0x141d32, 0.25, 0.68, { emissive: 0x090e1c, emissiveIntensity: 0.25 });
  std('MAT_PineLeaf', 0x193546, 0.04, 0.88, { emissive: 0x0a1a28, emissiveIntensity: 0.30 });
  std('MAT_Timber', 0x422a1e, 0.06, 0.80, { emissive: 0x1c100a, emissiveIntensity: 0.28 });
  std('MAT_SnowCap', 0x9bb5de, 0.0, 0.92, { emissive: 0x22365c, emissiveIntensity: 0.18 });
  std('MAT_Gold', 0xefca84, 1.0, 0.18, { emissive: 0x483214, emissiveIntensity: 0.42, envMapIntensity: 1.85 });
  std('MAT_IceCrystal', 0xb8e6ff, 0.18, 0.14, { emissive: 0x4b88dc, emissiveIntensity: 0.68, envMapIntensity: 1.4 });
  std('MAT_2027', 0xffe6b8, 0.92, 0.16, { emissive: 0x9c7238, emissiveIntensity: 0.78, envMapIntensity: 2.2 });
  std('MAT_NorthStar', 0xfff5e0, 0.55, 0.22, { emissive: 0xffe4b0, emissiveIntensity: 0.92, envMapIntensity: 1.3 });

  const warm = new THREE.MeshBasicMaterial({ name: 'MAT_WindowWarm', toneMapped: false });
  warm.color.setRGB(1.06, 0.86, 0.56);
  MATS.MAT_WindowWarm = warm;
  const lamp = new THREE.MeshBasicMaterial({ name: 'MAT_LampGlow', toneMapped: false });
  lamp.color.setRGB(1.12, 0.94, 0.68);
  MATS.MAT_LampGlow = lamp;
  const ruby = new THREE.MeshBasicMaterial({ name: 'MAT_TailRuby', toneMapped: false });
  ruby.color.setRGB(1.22, 0.40, 0.56);
  MATS.MAT_TailRuby = ruby;
  const glass = new THREE.MeshBasicMaterial({
    name: 'MAT_StationGlass', color: 0x5c7db0, transparent: true, opacity: 0.24,
    depthWrite: false, side: THREE.DoubleSide
  });
  MATS.MAT_StationGlass = glass;
  return MATS;
}

export function applyMaterials(root, mats) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    const m = mats[o.material && o.material.name];
    if (m) o.material = m;
    o.frustumCulled = true;
  });
}

// 环境贴图 (给金属反射用)
export function buildEnvironment(renderer) {
  const scene = new THREE.Scene();
  const geo = new THREE.SphereGeometry(50, 32, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `varying vec3 vP;
      void main(){
        float h = normalize(vP).y;
        vec3 c = mix(vec3(0.030,0.042,0.075), vec3(0.085,0.115,0.185), smoothstep(-0.3,0.5,h));
        c = mix(c, vec3(0.16,0.19,0.30), smoothstep(0.55,1.0,h));
        gl_FragColor = vec4(c,1.0);
      }`
  });
  scene.add(new THREE.Mesh(geo, mat));
  const mk = (color, intensity, pos, size) => {
    const m = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    m.color.setRGB(color[0] * intensity, color[1] * intensity, color[2] * intensity);
    const q = new THREE.Mesh(new THREE.PlaneGeometry(size[0], size[1]), m);
    q.position.set(pos[0], pos[1], pos[2]);
    q.lookAt(0, 0, 0);
    scene.add(q);
  };
  mk([0.85, 0.93, 1.0], 3.2, [-18, 20, 22], [26, 16]);   // 冷白主光
  mk([1.0, 0.84, 0.62], 2.6, [24, 6, 14], [18, 14]);     // 香槟暖光
  mk([0.95, 0.70, 0.90], 1.6, [0, 10, -28], [30, 12]);   // 粉紫轮廓
  mk([0.70, 0.88, 1.0], 1.4, [0, -26, 6], [40, 20]);     // 雪地反光
  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromScene(scene, 0.035);
  pmrem.dispose();
  geo.dispose();
  mat.dispose();
  return rt.texture;
}
