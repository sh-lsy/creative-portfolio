// 星轨雪国列车 · 开往 2027 —— 主程序 (零 Bloom ACES 直出 + 四光舞台 + 3D 陶瓷光珠散开 + 北极星流星雨 + 杂志极简 HUD)
import * as THREE from 'three';
import { loadAssets, buildMaterials, buildEnvironment } from './assets.js';
import {
  buildSky, buildMoon, buildAurora, buildGround, buildMountains, buildPines, buildAlpineVillage, buildSnow,
  buildCenterpiece, placeStation, buildViaduct, buildDeepCosmos, buildCloudSea, buildAscentClouds, FOG_COLOR, FOG_DENSITY
} from './world.js';
import { StarTrack, buildRailMesh, buildRailDust, CENTER } from './track.js';
import { Train } from './train.js';
import { Particles, Trail, CursorDust, MeteorShower } from './fx.js';
import { CoutureFireworks } from './fireworks_v5.js';
import { DreamMotes } from './dream_motes.js';
import { GoldConfetti } from './confetti_v5.js';
import { DreamPost } from './post_v5.js';
import { Gallery } from './gallery.js';
import { Sound } from './audio.js';
import { loadConfig } from './config.js';
import { initTicket } from './ticket.js';
import { paintMemory, buildCardCanvas, extractPhotoGlowColor } from './paint.js';
import { el, clamp, lerp, smoothstep, damp, rand, easeInOutCubic } from './util.js';

const FOV = 44;
let frameK = 1;
const T_INTRO_END = 14.8;   // 14.8s 史诗三幕节奏：全景暮雪总站发车 → 石拱栈桥破云升空 → 星穹浑天圣殿点燃 & 3D 2027 显现 → 巡航
const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
  (navigator.maxTouchPoints > 1 && Math.min(screen.width, screen.height) < 820);

let cfg = loadConfig();
const canvas = el('gl');
const sound = new Sound();

// ---------------------------------------------------------------- 零 Bloom 直出渲染器 (高锐度、零 NaN 黑块、照片绝不过曝)
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(FOG_COLOR, FOG_DENSITY);
scene.background = new THREE.Color(0x050916);

const camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 3400);
camera.position.set(0, 7, 62);

// V5 零点鎏光后期：直出底图 + 显示域调色 + 选择性泛光 + 焰火照明
const post = new DreamPost(renderer, scene, camera, isMobile);

// A_Winter_Wish 同源四光舞台 (清冷月光主灯 + 淡蓝紫补光 + 天地半球光 + 车站/列车暖琥珀点光)
const keyLight = new THREE.DirectionalLight(0xe1edff, 2.2);
keyLight.position.set(-48, 86, -65);
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight(0xc8dcff, 0.95);
fillLight.position.set(54, 42, 72);
scene.add(fillLight);

const hemiLight = new THREE.HemisphereLight(0xcfe4ff, 0x182038, 0.85);
scene.add(hemiLight);

const stationWarmLight = new THREE.PointLight(0xffdec2, 36, 90, 1.5);
scene.add(stationWarmLight);

// ---------------------------------------------------------------- 状态
const S = {
  state: 'ticket',       // ticket | intro | cruise | gallery
  camMode: 'galaxy',     // galaxy(星系全景) | follow(随车遨游) | valley(回望云海)
  t: 0,
  started: false,
  worldFade: 1, worldFadeT: 1,
  open: 0, openT: 0,     // 0 = 双旋臂银河光环巡航, 1 = 陶瓷光珠散开 + 3D 浮空拍立得星海
  stationK: 1,
  galleryK: 0,
  lastInteract: 0,
  clock: 0,
  ignitedSfx: false,
  liftSfx: false,
  ascentWhistleSfx: false,
  lastTrainClick: -9,
  modalOpen: false,
  modalIdx: 0,
  modalPlay: false,
  mouseX: 0, mouseY: 0,  // 归一化指针位置 (-1..1)，驱动柔和 3D 视差呼吸
  parX: 0, parY: 0
};

const W = {};   // 世界句柄

// ---------------------------------------------------------------- 速度曲线 (精确归一化确保站台 100% 平地发车且 t=11.6s 准点切入星环外轨)
const CRUISE_V = 21.0;
let SPEED_K = 1.0;
function rawSpeedAt(t) {
  const depart = 26 * smoothstep(1.3, 3.8, t);
  const climb  = 46 * smoothstep(3.4, 6.8, t);
  const easeIn = (26 + 46 - CRUISE_V) * smoothstep(8.6, 13.2, t);
  return Math.max(0, depart + climb - easeIn);
}
const DT = 1 / 120;
const SMAX = 54;
const STAB = new Float32Array(Math.ceil(SMAX / DT) + 2);
for (let i = 1; i < STAB.length; i++) STAB[i] = STAB[i - 1] + rawSpeedAt((i - 0.5) * DT) * DT;
function rawSAt(t) {
  if (t >= SMAX) return STAB[STAB.length - 1] + CRUISE_V * (t - SMAX);
  const f = clamp(t, 0, SMAX - 0.001) / DT;
  const i = Math.floor(f);
  return STAB[i] + (STAB[i + 1] - STAB[i]) * (f - i);
}
function sAt(t) {
  if (t <= 11.8) return rawSAt(t) * SPEED_K;
  return rawSAt(11.8) * SPEED_K + (rawSAt(t) - rawSAt(11.8));
}

// ---------------------------------------------------------------- 启动
async function boot() {
  const env = buildEnvironment(renderer);
  scene.environment = env;

  const assets = await loadAssets();
  const mats = buildMaterials();

  const track = (W.track = new StarTrack());
  // 将车头起点锁定在离地栈桥起点前 8m (sStart ≈ 358m)：整座 80m 暮雪总站与 65m 五节列车 100% 稳落水平雪原 (y=0.6m)，零悬空、零车厢折叠!
  W.sStart = Math.max(110, track.sLift - 8.0);
  W.sStation = W.sStart - 30.2; // 严格对齐 5 节列车几何中点 ([-62.7, +2.3])
  SPEED_K = (track.La - W.sStart) / Math.max(1, rawSAt(11.8));

  W.sky = buildSky();
  scene.add(W.sky);
  W.cosmos = buildDeepCosmos(isMobile);
  scene.add(W.cosmos.group);
  W.cloudSea = buildCloudSea();
  scene.add(W.cloudSea.group);
  W.ascentClouds = buildAscentClouds(track);
  scene.add(W.ascentClouds.group);
  W.moon = buildMoon();
  scene.add(W.moon.group);
  W.aurora = buildAurora();
  scene.add(W.aurora.group);

  W.ground = buildGround();
  scene.add(W.ground);
  W.mountains = buildMountains();
  scene.add(W.mountains);

  const stationMats = {};
  for (const k in mats) {
    const m = mats[k].clone();
    m.userData.baseOp = m.opacity;
    m.userData.alwaysT = m.transparent;
    stationMats[k] = m;
  }
  W.stationMats = stationMats;
  W.station = placeStation(assets, stationMats, track, W.sStation);
  scene.add(W.station.holder);
  W.viaduct = buildViaduct(assets, mats, track, track.sLift);
  scene.add(W.viaduct.group);
  stationWarmLight.position.copy(W.station.pos).add(new THREE.Vector3(0, 11.5, 0));

  W.ground.material.uniforms.uStationPos.value.copy(W.station.pos);
  {
    const T = new THREE.Vector3();
    track.getTangent(W.sStation, T);
    W.ground.material.uniforms.uStationDir.value.copy(T);
  }

  // 列车 (独立材质 + 柔和星空冷蓝/暖金边缘光)
  const trainMats = {};
  for (const k in mats) {
    const m = mats[k].clone();
    trainMats[k] = m;
    if (m.isMeshStandardMaterial) {
      m.onBeforeCompile = (sh) => {
        sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `
          float rimF = pow(max(1e-4, 1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0)), 2.1);
          vec3 rimC = mix(vec3(0.48,0.74,1.0), vec3(1.0,0.88,0.64), smoothstep(-0.15, 0.65, normal.y));
          outgoingLight += rimC * rimF * 0.72;
          #include <opaque_fragment>`);
      };
    }
  }
  W.trainMats = trainMats;
  W.train = new Train(assets, track, trainMats);
  scene.add(W.train.group);

  // 真 3D 覆雪阿尔卑斯云杉林 + 远山暖窗木屋小镇
  const avoid = [];
  {
    const P = new THREE.Vector3(), T = new THREE.Vector3(), U = new THREE.Vector3(), R = new THREE.Vector3();
    for (let t = 0; t <= 6; t += 0.5) {
      track.getPoint(W.sStation + 36 + 7 * t, P);
      track.getTangent(W.sStation + 36 + 7 * t, T);
      track.getUp(W.sStation + 36 + 7 * t, U);
      R.crossVectors(T, U).normalize();
      avoid.push(P.clone().addScaledVector(R, 36));
    }
  }
  W.pines = buildPines(assets, mats, track, W.sStation, avoid);
  scene.add(W.pines);
  W.village = buildAlpineVillage(assets, mats, track, W.sStation);
  scene.add(W.village.group);

  W.rail = buildRailMesh(track);
  scene.add(W.rail);
  W.railDust = buildRailDust(track, isMobile ? 1600 : 2800);
  scene.add(W.railDust);

  W.center = buildCenterpiece(assets, mats, isMobile);
  scene.add(W.center.group);
  applyStyle(cfg.style);

  W.snow = buildSnow(isMobile ? 1300 : 2000);
  scene.add(W.snow);

  W.particles = new Particles(isMobile ? 3400 : 5800);
  scene.add(W.particles.points);
  W.trail = new Trail(scene, W.particles, isMobile ? 0.68 : 1.0);
  W.fireworks = new CoutureFireworks(scene, W.center.ringHolder.quaternion, isMobile);
  W.fireworks.onBurst = (kind, pos, color, scale) => {
    const d = pos ? camera.position.distanceTo(pos) : 130;
    const delay = clamp((d - 60) / 360, 0.08, 0.40);
    sound.pop(delay, scale || 1);
    if (pos && color) post.flash(pos, color, 0.44 + 0.24 * Math.min(1.5, scale || 1));
  };
  W.motes = new DreamMotes(scene, CENTER, W.center.ringHolder.quaternion, isMobile);
  W.confetti = new GoldConfetti(scene, CENTER, isMobile);

  // 泛光层只收发光体：星芒、北极星、焰火丝带、金箔、冲击波、3D 金箔雨
  // 2027 字粒子不进泛光层：密集字粒模糊后会把环心染成灰白毛玻璃
  post.addRoot(W.center.sparkles.points, false);
  post.addRoot(W.center.star, true);
  post.addRoot(W.center.shockRing, false);
  post.addRoot(W.fireworks.group, true, (o) => !o.isSprite); // 闪光 sprite 本身已是光晕，再泛光会糊成大白块
  post.addRoot(W.motes.points, false);
  post.addRoot(W.confetti.mesh, false);
  W.rite = { active: false, t: 0, dur: 22.0, lastBeat: 11, midnightDone: false, wishShown: false, savedDist: 131 };
  W.autoRiteAt = -1;
  W.cursorDust = new CursorDust(W.particles);
  W.meteors = new MeteorShower(scene, W.particles);
  post.addRoot(W.meteors.group, true);

  W.gallery = new Gallery(scene, camera);
  W.gallery.onChange = onGalleryChange;
  W.gallery.onFocus = () => sound.cardTurn();

  // 点击判定球 (覆盖中央 2027 与双旋臂核心星环 + 顶部八芒北极星彩蛋 + 列车鸣笛彩蛋)
  W.pickSphere = new THREE.Sphere(CENTER.clone(), 34);
  W.starSphere = new THREE.Sphere(new THREE.Vector3(CENTER.x, CENTER.y + 18.2, CENTER.z), 5.8);
  W.trainSphere = new THREE.Sphere(new THREE.Vector3(), 5.8);
  sound.setMusicConfig(cfg.music, { autoApply: false });

  resize();
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 220));

  const ticket = initTicket(cfg, startJourney, () => {
    // 同步留在点击手势调用栈内解锁 AudioContext（兼容 iOS Safari）并触发落章轻响
    sound.start();
    sound.stamp();
  });
  W.ticket = ticket;

  bindInput();
  bindUI();

  W.train.update(W.sStart);
  placeIntroCamera(0);
  post.skipBloom = true;
  renderFrame(0.016);
  el('boot').classList.add('gone');
  requestAnimationFrame(loop);

  // V3 首屏提速：先秒出登车牌，后台按帧空闲异步绘制 6 张拍立得，首屏耗时直降 60%+
  cardsReadyPromise = rebuildCards({ asyncSlice: true });
}

function applyStyle(style) {
  if (!style || !W.center) return;
  const pal = W.center.setStyle(style);
  if (W.sky && pal) {
    W.sky.material.uniforms.uBlueTint.value.copy(pal.bLight);
    W.sky.material.uniforms.uPinkTint.value.copy(pal.pLight);
  }
  if (W.cosmos && pal) W.cosmos.setStyle(pal);
}

// ---------------------------------------------------------------- 卡片贴图 & 画廊弹窗缓存 (支持后台空闲分帧生成，首屏零阻塞)
const cardTexCache = new Map();
let modalDataUrls = [];
let cardsReadyPromise = Promise.resolve();
let cardsBuildGen = 0;

function nextSlice() {
  return new Promise((r) => setTimeout(r, 0));
}

async function loadDrawable(photo) {
  if (photo.src) {
    const img = new Image();
    img.src = photo.src;
    try { await img.decode(); } catch (e) { /* ignore */ }
    if (img.width > 2) return img;
  }
  return paintMemory(photo.gen || 'lamp', 640, 560);
}

async function rebuildCards({ asyncSlice = false } = {}) {
  const gen = ++cardsBuildGen;
  const n = cfg.photos.length;
  const texs = [];
  const glowColors = [];
  const urls = [];
  for (let i = 0; i < n; i++) {
    if (gen !== cardsBuildGen) return;
    if (asyncSlice) await nextSlice();
    const p = cfg.photos[i];
    const draw = await loadDrawable(p);
    glowColors.push(extractPhotoGlowColor(draw));
    const cv = buildCardCanvas(draw, p, i, n);
    urls.push(cv.toDataURL('image/jpeg', 0.88));
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    texs.push(tex);
  }
  if (gen !== cardsBuildGen) {
    texs.forEach((t) => t.dispose());
    return;
  }
  for (const t of cardTexCache.values()) t.dispose();
  cardTexCache.clear();
  texs.forEach((t, i) => cardTexCache.set(i, t));
  modalDataUrls = urls;
  W.gallery.setCards(texs, glowColors);
  if (W.gallery.mode === 'focus') W.gallery.unfocus();
  if (S.modalOpen) renderModal();
}

// ---------------------------------------------------------------- 智能帧率自适应稳帧 + 尺寸
const perf = {
  tier: isMobile ? 1 : 2, // 2=满血高画质, 1=流畅平衡, 0=极速保帧
  fps: 60,
  accFrames: 0,
  accTime: 0,
  lowStreak: 0,
  highStreak: 0,
  dprCap: isMobile ? 1.5 : 2.0
};

function applyPerfTier(nextTier) {
  const t = clamp(nextTier | 0, 0, 2);
  if (t === perf.tier) return;
  perf.tier = t;
  perf.dprCap = isMobile
    ? (t >= 2 ? 1.75 : (t === 1 ? 1.35 : 1.0))
    : (t >= 2 ? 2.0 : (t === 1 ? 1.25 : 0.90));
  post.setQuality(t);
  if (W.center && W.center.setDensity) {
    W.center.setDensity(t >= 2 ? 1.0 : (t === 1 ? 0.84 : 0.66));
  }
  resize();
}

function updatePerfGuard(rawDt) {
  if (S.frozen || S.state === 'ticket' || rawDt <= 0 || rawDt > 0.25) return;
  perf.accFrames++;
  perf.accTime += rawDt;
  if (perf.accTime < 1.1) return;
  const curFps = perf.accFrames / perf.accTime;
  perf.fps = lerp(perf.fps, curFps, 0.55);
  perf.accFrames = 0;
  perf.accTime = 0;

  if (curFps < 38) {
    perf.lowStreak++;
    perf.highStreak = 0;
    if (perf.lowStreak >= 1 && perf.tier > 0) {
      perf.lowStreak = 0;
      applyPerfTier(perf.tier - 1);
    }
  } else if (curFps > 55) {
    perf.highStreak++;
    perf.lowStreak = 0;
    if (perf.highStreak >= 4 && perf.tier < 2) {
      perf.highStreak = 0;
      applyPerfTier(perf.tier + 1);
    }
  } else {
    perf.lowStreak = 0;
    perf.highStreak = Math.max(0, perf.highStreak - 1);
  }
}

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, perf.dprCap);
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h, false);
  post.setSize(w, h, dpr);
  camera.aspect = w / h;
  const portrait = w / h < 0.9;
  camera.fov = portrait ? FOV + 22 : FOV;
  camera.userData.baseFov = camera.fov;
  frameK = portrait ? clamp(0.75 / (w / h), 1, 1.72) : 1;
  camera.updateProjectionMatrix();
  const scale = (h * dpr) / (2 * Math.tan((camera.fov * Math.PI) / 360));
  W.particles && W.particles.setScale(scale);
  W.fireworks && W.fireworks.setScale(scale);
  W.motes && W.motes.setScale(scale);
  W.snow && (W.snow.material.uniforms.uScale.value = scale);
  W.center && W.center.setScale(scale);
  W.cosmos && W.cosmos.setScale(scale);
  W.railDust && (W.railDust.material.uniforms.uScale.value = scale);
  const tip = el('rotate-tip');
  if (isMobile && h > w && !S.rotDismissed) tip.classList.remove('hidden');
  else tip.classList.add('hidden');
}

// ---------------------------------------------------------------- 开场
function startJourney() {
  sound.start();
  sound.setMusicConfig(cfg.music, { autoApply: false });
  sound.resetRailPhase();
  sound.whistle({ variant: 'depart' });
  sound.departSteam(0.38);
  sound.startMusic(1.5);
  W.trail && W.trail.reset();
  W.trail && W.train && W.trail.burstWhistleSteam(W.train);
  S.started = true;
  S.state = 'intro';
  S.t = 0;
  S.act2 = false;
  S.ignitedSfx = false;
  S.liftSfx = false;
  S.ascentWhistleSfx = false;
  el('ticket-stage').classList.add('gone');
  el('topbar').classList.add('on');
  showAct('2026 · 暮雪总站', 'DEPARTURE · GRAND ALPINE TERMINAL', 3.4);
}

let actTimer = null;
function showAct(title, sub, dur) {
  const n = el('act-title');
  n.innerHTML = title + (sub ? `<small>${sub}</small>` : '');
  n.classList.add('on');
  clearTimeout(actTimer);
  actTimer = setTimeout(() => n.classList.remove('on'), dur * 1000);
}

let toastTimer = null;
function showToast(msg, dur = 3.6) {
  const t = el('toast');
  if (!t) return;
  t.textContent = msg;
  t.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('on'), dur * 1000);
}

// ---------------------------------------------------------------- 运镜 (13.5s 凝练电影感，最终高空平视银河主体)
const _P = new THREE.Vector3(), _T = new THREE.Vector3(), _U = new THREE.Vector3(), _R = new THREE.Vector3();
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
const _ta = new THREE.Vector3(), _tb = new THREE.Vector3(), _tc = new THREE.Vector3();
const _fH = new THREE.Vector3(), _UP = new THREE.Vector3(0, 1, 0);

const _mPos = new THREE.Vector3(), _mTgt = new THREE.Vector3();
const CAM_FINAL = new THREE.Vector3(6.0, 163.5, 130.0);
const TARGET_FINAL = new THREE.Vector3(0, 154.6, 0);
let introPos = new THREE.Vector3(), introTarget = new THREE.Vector3();

function placeIntroCamera(t) {
  const tr = W.track, train = W.train;

  // A (0–3.6s): 暮雪总站广角电影定场摇镜 (已确认保留)
  const sA = W.sStation + 44 + 2.4 * Math.min(t, 4.4);
  tr.getPoint(sA, _P); tr.getTangent(sA, _T); tr.getUp(sA, _U); _R.crossVectors(_T, _U).normalize();
  _a.copy(_P).addScaledVector(_R, 43 * frameK);
  _a.y = Math.max(5.5, _P.y + 9.2 + 0.36 * Math.min(t, 4.4));

  tr.getPoint(W.sStation - 1.0 + 1.8 * Math.min(t, 4.0), _ta);
  _ta.addScaledVector(_R, -5.8);
  _ta.y += 6.6;

  // B (3.6–7.4s): 石拱栈桥破云跟拍 (伴随列车驶过溶光冰晶石拱桥，穿入粉蓝发光流云)
  const mid = train.vehicles[2].center;
  const tailCar = train.vehicles[3].center;
  const fwd = train.vehicles[0].fwd;
  _fH.set(fwd.x, 0, fwd.z).normalize();
  _R.crossVectors(_fH, _UP).normalize();
  const k = clamp((t - 3.0) / 5.4, 0, 1);
  _b.copy(mid)
    .addScaledVector(_fH, -(36 + 14 * k) * frameK)
    .addScaledVector(_R, (30 + 6 * k) * frameK);
  _b.y = Math.max(5.5, mid.y + lerp(6.8, 7.6, k));
  _tb.copy(mid).addScaledVector(_fH, 22);
  _tb.y = mid.y + lerp(2.2, 5.2, k);

  // M (7.4–11.6s): 穿云迎星圆弧摇镜 —— 镜头从列车外侧后方柔顺环绕抬升，越过流光车厢望向正前方绽放的粉蓝星云与 2027!
  const km = smoothstep(6.8, 11.8, t);
  _mPos.copy(tailCar)
    .addScaledVector(_fH, -lerp(42, 56, km) * frameK)
    .addScaledVector(_R, lerp(22, -18, km) * frameK);
  _mPos.y = Math.max(12.0, tailCar.y + lerp(8.5, 16.0, km));
  _mTgt.copy(mid).addScaledVector(_fH, 16).lerp(TARGET_FINAL, smoothstep(7.4, 11.4, t) * 0.78);

  // C (11.6–14.8s): 梦幻亲密星海全景定格 (拉近 15% 景深，饱满呈现双旋臂粉蓝星云 + 冰晶星尘 2027 + 前景流光列车)
  const cz = CAM_FINAL.z * frameK;
  _c.set(CAM_FINAL.x, CAM_FINAL.y + (frameK - 1) * 4.5, cz);
  _tc.copy(TARGET_FINAL);

  const uAB = smoothstep(2.6, 4.9, t);
  const uBM = smoothstep(6.4, 9.6, t);
  const uMC = smoothstep(10.4, 14.2, t);

  introPos.copy(_a).lerp(_b, uAB).lerp(_mPos, uBM).lerp(_c, uMC);
  introTarget.copy(_ta).lerp(_tb, uAB).lerp(_mTgt, uBM).lerp(_tc, uMC);
  camera.position.copy(introPos);
  camera.lookAt(introTarget);
}

// 自由视角 & 三组电影机位 (星系全景 / 随车遨游 / 星夜云海) + 丝滑鼠标微视差
const orbit = { az: 0.046, pol: 1.50, dist: 131, azT: 0.046, polT: 1.50, distT: 131 };
const followCfg = { az: -0.22, azT: -0.22, elev: 0.17, elevT: 0.17, dist: 52, distT: 52 };
const orbitPos = new THREE.Vector3(), orbitTarget = TARGET_FINAL.clone();
const desiredPos = new THREE.Vector3(), desiredTarget = TARGET_FINAL.clone();
const camSmoothPos = new THREE.Vector3(), camSmoothTarget = TARGET_FINAL.clone();
let camSmoothInit = false;
const _look = new THREE.Vector3();

function syncOrbitFromCamera() {
  orbitTarget.copy(TARGET_FINAL);
  const v = _a.subVectors(camera.position, orbitTarget);
  const d = v.length();
  orbit.dist = orbit.distT = d;
  orbit.pol = orbit.polT = Math.acos(clamp(v.y / d, -1, 1));
  orbit.az = orbit.azT = Math.atan2(v.x, v.z);
  camSmoothPos.copy(camera.position);
  camSmoothTarget.copy(orbitTarget);
  camSmoothInit = true;
}

function setCamMode(mode) {
  if (!['galaxy', 'follow', 'valley'].includes(mode)) return;
  S.camMode = mode;
  S.lastInteract = S.clock;
  if (mode === 'galaxy') {
    orbit.azT = 0.046;
    orbit.polT = 1.50;
    orbit.distT = 131 * frameK;
  } else if (mode === 'valley') {
    // 梦幻星夜云海：上 75% 纯净粉蓝星河 + 极光 + 新月 + 2027 星云，底部 25% 轻盈透星的粉蓝发光流云
    orbit.azT = 0.18;
    orbit.polT = 1.43;
    orbit.distT = 148 * frameK;
  } else if (mode === 'follow') {
    // 随车遨游：立于外轨侧后方 (-az)，让观景尾车与整列弧形列车作为前景引导线自然弯向右侧 2027 星云，双主角 100% 完整同框绝不裁边!
    const pFac = clamp((0.9 - camera.aspect) / 0.45, 0, 1);
    followCfg.azT = lerp(-0.22, -0.10, pFac);
    followCfg.elevT = lerp(0.17, 0.21, pFac);
    followCfg.distT = 52 * lerp(1.0, 0.78, pFac) * frameK;
  }
  updateDockUI();
}

function updateOrbit(dt, t) {
  // 鼠标柔和 3D 视差阻尼 (不按住拖拽也有高级景深流动感)
  S.parX = damp(S.parX, S.mouseX, 3.8, dt);
  S.parY = damp(S.parY, S.mouseY, 3.8, dt);

  const wantTargetY = S.camMode === 'valley' ? 148.5 : TARGET_FINAL.y;
  orbitTarget.y = damp(orbitTarget.y, wantTargetY, 3.2, dt);

  if (S.camMode === 'follow' && S.state === 'cruise') {
    // 随车遨游机位：从外轨后上方俯迎整列五节蒸汽专列，车尾鎏金观景露台居左前三分之一、星云 2027 居右中三分之一，绝不切边!
    followCfg.az = damp(followCfg.az, followCfg.azT, 6.5, dt);
    followCfg.elev = damp(followCfg.elev, followCfg.elevT, 6.5, dt);
    followCfg.dist = damp(followCfg.dist, followCfg.distT, 6.0, dt);

    const anchor = W.train.vehicles[3].center;
    const lead = W.train.vehicles[1].center;
    const fwd = W.train.vehicles[2].fwd;
    _fH.copy(fwd).normalize();
    _R.crossVectors(_fH, _UP);
    if (_R.lengthSq() < 1e-4) _R.set(1, 0, 0);
    else _R.normalize();
    _U.crossVectors(_R, _fH).normalize();

    const az = followCfg.az + S.parX * 0.12;
    const el = clamp(followCfg.elev - S.parY * 0.07, -0.20, 0.68);
    const backD = Math.cos(az) * Math.cos(el) * followCfg.dist;
    const sideD = Math.sin(az) * Math.cos(el) * followCfg.dist;
    const upD = Math.sin(el) * followCfg.dist + 4.8;

    desiredPos.copy(anchor)
      .addScaledVector(_fH, -backD)
      .addScaledVector(_R, sideD)
      .addScaledVector(_U, upD);
    const pFac = clamp((0.9 - camera.aspect) / 0.45, 0, 1);
    desiredTarget.copy(lead).addScaledVector(_fH, lerp(8, 4, pFac)).lerp(CENTER, lerp(0.50, 0.14, pFac));
  } else {
    orbit.az = damp(orbit.az, orbit.azT, 7.2, dt);
    orbit.pol = damp(orbit.pol, orbit.polT, 7.2, dt);
    orbit.dist = damp(orbit.dist, orbit.distT, 5.2, dt);
    const idle = S.state === 'cruise' && !(W.rite && W.rite.active) ? smoothstep(2.0, 5.0, t - S.lastInteract) : 0;
    const breathDist = orbit.dist + idle * Math.sin(t * 0.36) * 4.2;
    const az = orbit.az + idle * Math.sin(t * 0.22) * 0.032 + S.parX * 0.085;
    const pol = clamp(orbit.pol + idle * Math.cos(t * 0.19) * 0.014 - S.parY * 0.048, 1.24, 2.26);
    const sp = Math.sin(pol), cp = Math.cos(pol);
    desiredPos.set(
      orbitTarget.x + breathDist * sp * Math.sin(az),
      orbitTarget.y + breathDist * cp + idle * Math.sin(t * 0.28) * 0.75,
      orbitTarget.z + breathDist * sp * Math.cos(az)
    );
    if (desiredPos.y < 14.0) desiredPos.y = 14.0;
    desiredTarget.copy(orbitTarget);
  }

  if (!camSmoothInit) {
    camSmoothPos.copy(desiredPos);
    camSmoothTarget.copy(desiredTarget);
    camSmoothInit = true;
  } else {
    const k = S.camMode === 'follow' ? 4.8 : 6.0;
    camSmoothPos.x = damp(camSmoothPos.x, desiredPos.x, k, dt);
    camSmoothPos.y = damp(camSmoothPos.y, desiredPos.y, k, dt);
    camSmoothPos.z = damp(camSmoothPos.z, desiredPos.z, k, dt);
    camSmoothTarget.x = damp(camSmoothTarget.x, desiredTarget.x, k, dt);
    camSmoothTarget.y = damp(camSmoothTarget.y, desiredTarget.y, k, dt);
    camSmoothTarget.z = damp(camSmoothTarget.z, desiredTarget.z, k, dt);
  }
  orbitPos.copy(camSmoothPos);
}

// ---------------------------------------------------------------- 输入 (含鼠标星尘拖尾、悬停减速、北极星彩蛋与快捷键)
const ptr = { down: false, x: 0, y: 0, sx: 0, sy: 0, t: 0, moved: false, id: -1 };
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const _dustPt = new THREE.Vector3();

function setRayFromClient(cx, cy) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
}

function bindInput() {
  canvas.addEventListener('pointerdown', (e) => {
    if (S.modalOpen) return;
    ptr.down = true; ptr.id = e.pointerId;
    ptr.x = ptr.sx = e.clientX; ptr.y = ptr.sy = e.clientY;
    ptr.t = performance.now(); ptr.moved = false;
    S.lastInteract = S.clock;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* */ }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (S.modalOpen) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width > 1 && rect.height > 1) {
      S.mouseX = clamp(((e.clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
      S.mouseY = clamp(-(((e.clientY - rect.top) / rect.height) * 2 - 1), -1, 1);
      W.gallery && W.gallery.setPointer(S.mouseX, S.mouseY);
    }
    // 巡航与星海模式：发射轻盈鼠标 3D 星尘拖尾 + 悬停减速检测
    if (S.state === 'cruise' || S.state === 'gallery') {
      setRayFromClient(e.clientX, e.clientY);
      const dist = S.state === 'gallery' ? 42 : 76;
      ray.ray.at(dist, _dustPt);
      W.cursorDust.emit(_dustPt, S.clock);

      if (S.state === 'gallery' && !ptr.down) {
        const hit = W.gallery.hitTest(ray);
        W.gallery.setHover(hit);
        canvas.style.cursor = hit >= 0 ? 'pointer' : 'grab';
      } else if (S.state === 'cruise' && !ptr.down) {
        const overStar = ray.ray.intersectsSphere(W.starSphere);
        const overCenter = ray.ray.intersectsSphere(W.pickSphere);
        const overTrain = hitTrain(ray);
        canvas.style.cursor = (overStar || overCenter || overTrain) ? 'pointer' : 'grab';
      }
    }

    if (!ptr.down || e.pointerId !== ptr.id) return;
    const dx = e.clientX - ptr.x, dy = e.clientY - ptr.y;
    ptr.x = e.clientX; ptr.y = e.clientY;
    if (Math.abs(e.clientX - ptr.sx) + Math.abs(e.clientY - ptr.sy) > 7) ptr.moved = true;
    if (!ptr.moved) return;
    S.lastInteract = S.clock;
    if (S.state === 'cruise') {
      if (S.camMode === 'follow') {
        followCfg.azT -= dx * 0.0055;
        followCfg.elevT = clamp(followCfg.elevT + dy * 0.0038, -0.22, 0.72);
      } else {
        orbit.azT -= dx * 0.0052;
        // 黄金视角护栏 (1.24..2.24)：上可仰望极光苍穹，下可俯瞰星夜云海地平线，绝不掉入俯拍黑泥地的穿帮角
        orbit.polT = clamp(orbit.polT - dy * 0.0038, 1.24, 2.24);
      }
    } else if (S.state === 'gallery') {
      if (W.gallery.mode === 'gallery') W.gallery.rotateBy(-dx * 0.0062);
    }
  });

  canvas.addEventListener('pointerleave', () => {
    S.mouseX = 0; S.mouseY = 0;
    W.gallery && W.gallery.setPointer(0, 0);
  });
  canvas.addEventListener('dblclick', () => {
    if (S.state === 'cruise' && !S.modalOpen) setCamMode(S.camMode);
  });

  const up = (e) => {
    if (!ptr.down) return;
    ptr.down = false;
    const dt = performance.now() - ptr.t;
    const totalDx = e.clientX - ptr.sx;
    if (S.state === 'gallery' && W.gallery.mode === 'focus' && Math.abs(totalDx) > 56 && Math.abs(e.clientY - ptr.sy) < 60) {
      W.gallery.step(totalDx < 0 ? 1 : -1);
      return;
    }
    if (!ptr.moved && dt < 600) onClick(e.clientX, e.clientY);
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', () => { ptr.down = false; });

  canvas.addEventListener('wheel', (e) => {
    if (S.modalOpen) return;
    e.preventDefault();
    S.lastInteract = S.clock;
    if (S.state === 'cruise') {
      if (S.camMode === 'follow') {
        followCfg.distT = clamp(followCfg.distT * Math.exp(e.deltaY * 0.0011), 22, 68);
      } else {
        orbit.distT = clamp(orbit.distT * Math.exp(e.deltaY * 0.0011), 62, 240);
      }
    } else if (S.state === 'gallery' && W.gallery.mode === 'gallery') {
      W.gallery.rotateBy(e.deltaY * 0.0022);
    }
  }, { passive: false });

  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if (S.modalOpen) {
      if (e.key === 'Escape') closeModal();
      else if (e.key === 'ArrowLeft') stepModal(-1);
      else if (e.key === 'ArrowRight') stepModal(1);
      return;
    }
    if (e.code === 'Space' && (S.state === 'cruise' || S.state === 'gallery')) {
      e.preventDefault();
      if (S.state === 'cruise') enterGallery();
      else leaveGallery();
      return;
    }
    if (e.key === 'Escape' && S.state === 'cruise' && W.rite && W.rite.active) {
      cancelWishRite();
      return;
    }
    if (S.state !== 'gallery') return;
    if (e.key === 'ArrowLeft') W.gallery.step(-1);
    else if (e.key === 'ArrowRight') W.gallery.step(1);
    else if (e.key === 'Escape') { if (W.gallery.mode === 'focus') W.gallery.unfocus(); else leaveGallery(); }
  });

  el('rotate-go').addEventListener('click', () => {
    S.rotDismissed = true;
    el('rotate-tip').classList.add('hidden');
  });
}

function hitTrain(r) {
  if (!W.train || !W.train.group.visible || S.worldFade < 0.35) return false;
  const rad = 5.8 * W.train.scale;
  for (let i = 0; i < W.train.vehicles.length; i++) {
    const v = W.train.vehicles[i];
    W.trainSphere.center.copy(v.center).addScaledVector(v.up, 1.8 * W.train.scale);
    W.trainSphere.radius = rad;
    if (r.ray.intersectsSphere(W.trainSphere)) return true;
  }
  return false;
}

function triggerTrainWhistle() {
  if (S.clock - (S.lastTrainClick || -9) < 1.5) return false;
  S.lastTrainClick = S.clock;
  sound.start();
  sound.whistle({ variant: 'click' });
  W.trail && W.train && W.trail.burstWhistleSteam(W.train);
  showToast('🚂 蒸汽汽笛长鸣 · 驶向 2027 星海', 2.6);
  return true;
}

function triggerNorthStarEgg() {
  const starPos = W.center.getNorthStarWorldPos(new THREE.Vector3());
  W.meteors.trigger(starPos);
  sound.meteor();
  showToast('✨ 流星雨降临，2027 愿望已点亮', 4.5);
}

// V5 · 零点跨年仪式：屏息 1.6s → 倒数 10→1 (星环心跳) → 零点 2026 碎金蜕变 2027 → 白金冲击波 + 12 发环形齐射 → 3D 金箔缓降 + 祝词逐字描金
function populateGildedWish(text) {
  const node = document.getElementById('wish-rite');
  if (!node) return;
  const title = node.querySelector('.wr-title');
  if (!title) return;
  title.innerHTML = '';
  const chars = Array.from(text || '2027，愿你所行皆坦途，所望皆星海。');
  chars.forEach((ch, idx) => {
    const sp = document.createElement('span');
    sp.className = 'wr-ch';
    sp.textContent = ch === ' ' ? '\u00A0' : ch;
    sp.style.transitionDelay = `${(idx * 0.055).toFixed(3)}s`;
    title.appendChild(sp);
  });
}

function startWishRite(opts = {}) {
  if (S.state !== 'cruise' || W.rite.active) return;
  W.autoRiteAt = -1;
  S.autoRitePlayed = true;
  if (S.camMode !== 'galaxy') setCamMode('galaxy');

  // 本机时间彩蛋：若处于 12/31 23:59:48–23:59:59，自动对齐真实跨年零点倒数
  let startT = 0;
  if (!opts.ignoreRealClock) {
    const now = new Date();
    if (now.getMonth() === 11 && now.getDate() === 31 && now.getHours() === 23 && now.getMinutes() === 59) {
      const rem = 60 - (now.getSeconds() + now.getMilliseconds() / 1000);
      if (rem > 0.5 && rem <= 11.2) {
        startT = clamp(11.6 - rem, 0, 11.0);
      }
    }
  }

  W.rite.active = true;
  W.rite.t = startT;
  W.rite.lastBeat = 11;
  W.rite.midnightDone = false;
  W.rite.wishShown = false;
  W.rite.savedDist = orbit.distT;
  S.lastInteract = S.clock;

  // 切换为「跳过仪式」轻态胶囊，随时可跳过
  const btn = document.getElementById('wish-btn');
  const lbl = document.getElementById('wish-btn-lbl');
  if (btn) { btn.disabled = false; btn.classList.add('skip-mode'); btn.title = '跳过零点仪式'; }
  if (lbl) lbl.textContent = '跳过仪式';

  const node = document.getElementById('wish-rite');
  if (node) node.classList.remove('on');
  const mc = document.getElementById('midnight-clock');
  if (mc) {
    const mt = document.getElementById('mc-time');
    const ms = document.getElementById('mc-sub');
    if (mt) mt.textContent = '23 : 59 : 50';
    if (ms) ms.textContent = '屏 息 以 待 · 零 点 将 至';
    mc.classList.add('on');
  }
  const guide = el('guide');
  if (guide) { guide.classList.remove('on'); guide.classList.add('off'); }

  // 屏息推镜 + BGM 轻柔收声
  orbit.azT = 0.03;
  orbit.polT = 1.50;
  orbit.distT = 104 * frameK;
  if (sound.setMusicDuck) sound.setMusicDuck(0.22, 0.55);
}

function updateWishRite(dtT) {
  if (!W.rite || !W.rite.active) return;
  W.rite.t += dtT;
  const rt = W.rite.t;
  const mc = document.getElementById('midnight-clock');
  const mt = document.getElementById('mc-time');
  const ms = document.getElementById('mc-sub');

  let dim = 1.0, midFlash = 0.0;
  let altKey = null, altMix = 0, shatter = 0, beatPop = 0, inlayVis = 1, heartbeat = 0, shockwave = 0;

  if (rt < 1.6) {
    // Phase 1：屏息（环境亮度平滑降至 36%，2027 收隐，粒子聚成 2026）
    const k = smoothstep(0.0, 1.4, rt);
    dim = lerp(1.0, 0.36, k);
    altKey = '2026';
    altMix = smoothstep(0.15, 1.15, rt);
    inlayVis = 1.0 - smoothstep(0.0, 0.65, rt);
  } else if (rt < 11.6) {
    // Phase 2：倒数 10 → 1，每秒一记钟 + 星环同步收缩回弹心跳
    dim = 0.36;
    const elapsed = rt - 1.6;
    const sec = Math.max(1, 10 - Math.floor(elapsed));
    const sub = elapsed - Math.floor(elapsed);
    altKey = String(sec);
    altMix = 1.0;
    inlayVis = 0.0;
    heartbeat = Math.exp(-sub * 5.2);
    beatPop = Math.exp(-sub * 6.2);
    if (sec < W.rite.lastBeat) {
      W.rite.lastBeat = sec;
      if (sound.countdownTick) sound.countdownTick(sec);
      if (mt) mt.textContent = `23 : 59 : ${String(60 - sec).padStart(2, '0')}`;
      if (ms) ms.textContent = sec <= 3 ? '星 轨 归 零 · 倒 数 迎 新' : '星 钟 渐 近 · 静 候 零 点';
    }
  } else {
    // Phase 3–5：零点触发！2026 碎为金尘 → 重组 2027 → 白金冲击波 + 12 发齐射 → 金箔缓降 + 祝词描金
    if (!W.rite.midnightDone) {
      W.rite.midnightDone = true;
      if (sound.midnightBell) sound.midnightBell();
      if (sound.setMusicDuck) sound.setMusicDuck(1.0, 0.9);
      W.fireworks.celebrateMidnight(CENTER, isMobile);
      if (W.confetti) W.confetti.trigger();
      post.flash(CENTER, [1.0, 0.92, 0.72], 0.85);
      orbit.distT = 131 * frameK;
      if (mt) mt.textContent = '00 : 00 : 00';
      if (ms) ms.textContent = '新 岁 启 封 · HAPPY NEW YEAR 2027';
    }
    const postT = rt - 11.6;
    dim = lerp(0.36, 1.0, smoothstep(0.0, 0.45, postT));
    midFlash = Math.sin(clamp(postT / 0.72, 0, 1) * Math.PI);

    if (postT < 0.55) {
      // 0.0–0.55s：2026 碎裂成满屏鎏金星尘
      altKey = '2026';
      altMix = 1.0;
      shatter = smoothstep(0.0, 0.55, postT);
      inlayVis = 0.0;
    } else if (postT < 1.85) {
      // 0.55–1.85s：金尘旋聚重组为雕塑鎏金 2027
      altMix = 1.0 - smoothstep(0.55, 1.45, postT);
      shatter = 1.0 - smoothstep(0.55, 1.70, postT);
      inlayVis = smoothstep(1.15, 1.85, postT);
    } else {
      altMix = 0.0;
      shatter = 0.0;
      inlayVis = 1.0;
    }

    shockwave = clamp((postT - 0.12) / 2.8, 0, 1);

    // 13.7s：微钟淡出，为祝词让出上方天空
    if (rt >= 13.7 && mc) mc.classList.remove('on');
    // 14.1s：祝词逐字描金浮现
    if (rt >= 14.1 && !W.rite.wishShown) {
      W.rite.wishShown = true;
      populateGildedWish(cfg.blessing || '2027，愿你所行皆坦途，所望皆星海。');
      const node = document.getElementById('wish-rite');
      if (node) {
        node.classList.remove('on');
        void node.offsetWidth;
        node.classList.add('on');
      }
    }
    if (rt >= 20.6) {
      const node = document.getElementById('wish-rite');
      if (node) node.classList.remove('on');
    }
  }

  post.uniforms.uDim.value = dim;
  post.uniforms.uMidFlash.value = midFlash;
  W.center.setRiteState({ altKey, altMix, shatter, beatPop, inlayVis, heartbeat, shockwave });

  if (rt >= W.rite.dur) {
    finishWishRite();
  }
}

function finishWishRite() {
  if (!W.rite) return;
  W.rite.active = false;
  S.riteCompleted = true;
  post.uniforms.uDim.value = 1.0;
  post.uniforms.uMidFlash.value = 0.0;
  W.center.setRiteState({ altMix: 0, shatter: 0, beatPop: 0, inlayVis: 1, heartbeat: 0, shockwave: 0 });
  if (sound.setMusicDuck) sound.setMusicDuck(1.0, 0.5);
  const node = document.getElementById('wish-rite');
  if (node) node.classList.remove('on');
  const mc = document.getElementById('midnight-clock');
  if (mc) mc.classList.remove('on');
  const btn = document.getElementById('wish-btn');
  const lbl = document.getElementById('wish-btn-lbl');
  if (btn) { btn.disabled = false; btn.classList.remove('skip-mode'); btn.title = '重温 2027 零点仪式'; }
  if (lbl) lbl.textContent = '再许一愿';
  orbit.distT = 131 * frameK;
}

function cancelWishRite() {
  if (!W.rite) return;
  if (W.fireworks) W.fireworks.queue.length = 0;
  finishWishRite();
}

function onClick(cx, cy) {
  setRayFromClient(cx, cy);
  if (S.state === 'cruise') {
    // 优先检测顶部八芒北极星彩蛋
    W.center.getNorthStarWorldPos(W.starSphere.center);
    if (ray.ray.intersectsSphere(W.starSphere)) {
      triggerNorthStarEgg();
      return;
    }
    if (ray.ray.intersectsSphere(W.pickSphere)) {
      enterGallery();
    } else if (hitTrain(ray)) {
      triggerTrainWhistle();
    } else {
      const p = ray.ray.at(112, _a);
      W.fireworks.spawn(p.clone(), rand(1.0, 1.38));
    }
  } else if (S.state === 'gallery') {
    const hit = W.gallery.hitTest(ray);
    if (hit >= 0) {
      if (W.gallery.mode === 'focus' && hit === W.gallery.focusIndex) return;
      W.gallery.focus(hit);
    } else if (W.gallery.mode === 'focus') {
      W.gallery.unfocus();
    } else {
      // 浏览态轻点非照片空白处，直接丝滑旋聚收拢回星环与列车巡航
      leaveGallery();
    }
  }
}

// ---------------------------------------------------------------- UI & 杂志极简导航 / GALLERY 弹窗
let modalTimer = null;

function openModal() {
  S.modalOpen = true;
  S.modalIdx = Math.max(0, W.gallery.focusIndex >= 0 ? W.gallery.focusIndex : S.modalIdx);
  el('gal-modal').classList.add('on');
  el('nav-exp').classList.remove('active');
  el('nav-gal').classList.add('active');
  if (modalDataUrls.length) renderModal();
  else cardsReadyPromise.then(() => { if (S.modalOpen) renderModal(); });
}

function closeModal() {
  S.modalOpen = false;
  setModalPlay(false);
  el('gal-modal').classList.remove('on');
  el('nav-gal').classList.remove('active');
  el('nav-exp').classList.add('active');
}

function stepModal(d) {
  const n = cfg.photos.length;
  if (!n) return;
  S.modalIdx = (S.modalIdx + d + n) % n;
  renderModal();
}

function setModalPlay(on) {
  S.modalPlay = !!on;
  const btn = el('gm-play');
  if (btn) btn.textContent = S.modalPlay ? '暂停放映' : '自动放映';
  clearInterval(modalTimer);
  if (S.modalPlay) {
    modalTimer = setInterval(() => stepModal(1), 3600);
  }
}

function renderModal() {
  const n = cfg.photos.length;
  if (!n) return;
  const idx = clamp(S.modalIdx, 0, n - 1);
  const p = cfg.photos[idx];
  el('gm-img').src = modalDataUrls[idx] || '';
  el('gm-date').textContent = p.date || '';
  el('gm-title').textContent = p.title || '';
  el('gm-note').textContent = p.note || '';
  el('gm-count').textContent = `${String(idx + 1).padStart(2, '0')} / ${String(n).padStart(2, '0')}`;

  const thumbs = el('gm-thumbs');
  thumbs.innerHTML = '';
  modalDataUrls.forEach((url, i) => {
    const img = document.createElement('img');
    img.src = url;
    if (i === idx) img.className = 'active';
    img.onclick = () => { S.modalIdx = i; renderModal(); };
    thumbs.appendChild(img);
  });
}

function bindUI() {
  el('g-prev').addEventListener('click', (e) => { e.stopPropagation(); W.gallery.step(-1); });
  el('g-next').addEventListener('click', (e) => { e.stopPropagation(); W.gallery.step(1); });

  el('wish-btn').addEventListener('click', (e) => {
    e.stopPropagation();
    if (W.rite && W.rite.active) cancelWishRite();
    else startWishRite();
  });

  // V5：右上角机位切换弹出菜单
  const navCam = el('nav-cam');
  const camBar = el('cam-bar');
  if (navCam && camBar) {
    navCam.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = camBar.classList.toggle('open');
      navCam.classList.toggle('open', open);
    });
    document.addEventListener('click', (e) => {
      if (!camBar.contains(e.target) && e.target !== navCam) {
        camBar.classList.remove('open');
        navCam.classList.remove('open');
      }
    });
  }

  el('btn-random').addEventListener('click', (e) => {
    e.stopPropagation();
    if (S.state === 'gallery') {
      W.gallery.pickRandom();
      sound.chime();
    }
  });
  document.querySelectorAll('.cam-pill').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (S.state === 'cruise') setCamMode(btn.dataset.cam);
      if (camBar) camBar.classList.remove('open');
      if (navCam) navCam.classList.remove('open');
    });
  });

  // 杂志极简顶栏
  el('nav-exp').addEventListener('click', () => {
    closeModal();
    const dr = el('gift-drawer');
    if (dr) dr.classList.remove('on');
  });
  el('nav-gal').addEventListener('click', () => {
    if (S.modalOpen) closeModal();
    else openModal();
  });
  el('nav-audio').addEventListener('click', () => {
    const muted = sound.toggleMute();
    el('nav-audio').classList.toggle('muted', muted);
  });
  el('nav-fs').addEventListener('click', () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen && document.exitFullscreen().catch(() => {});
    }
  });

  // GALLERY 弹窗交互
  el('gm-close').addEventListener('click', closeModal);
  el('gm-prev').addEventListener('click', () => stepModal(-1));
  el('gm-next').addEventListener('click', () => stepModal(1));
  el('gm-play').addEventListener('click', () => setModalPlay(!S.modalPlay));
  el('gal-modal').addEventListener('click', (e) => { if (e.target === el('gal-modal')) closeModal(); });
}

// ---------------------------------------------------------------- 3D 陶瓷光珠散开 / 收拢 (丝滑无缝切换)
function enterGallery() {
  if (S.state !== 'cruise') return;
  if (W.rite && W.rite.active) cancelWishRite();
  if (W.fireworks) W.fireworks.queue.length = 0;
  S.state = 'gallery';
  clearTimeout(toastTimer);
  const ts = el('toast'); if (ts) ts.classList.remove('on');
  S.worldFadeT = 0;  // 列车与轨道优雅淡出，彻底零遮挡
  S.openT = 1;       // 双旋臂星云光环物理炸散为 3D 陶瓷光珠铺满星海
  W.trail.reset();
  W.gallery.enter();
  sound.chime();
  updateDockUI();
}

function leaveGallery() {
  if (S.state !== 'gallery') return;
  W.gallery.exit();
  S.state = 'cruise';
  S.worldFadeT = 1;
  S.openT = 0;       // 3,800+ 颗光珠丝滑旋聚回双旋臂银河光环与 2027
  S.lastInteract = S.clock;
  updateDockUI();
}

let guideHideTimer = null;
function updateDockUI() {
  const inCruise = S.state === 'cruise';
  const inGal = S.state === 'gallery';
  const isFocus = inGal && W.gallery.mode === 'focus';

  const dock = el('dock');
  dock.classList.toggle('on', inCruise || inGal);
  el('btn-random').classList.toggle('hidden', !inGal);
  el('wish-btn').classList.toggle('hidden', !inCruise);
  const camWrap = el('cam-wrap');
  if (camWrap) camWrap.classList.toggle('hidden', !inCruise);
  const camBar = el('cam-bar');
  if (camBar) {
    if (!inCruise) camBar.classList.remove('open');
    camBar.querySelectorAll('.cam-pill').forEach((b) => {
      b.classList.toggle('active', b.dataset.cam === S.camMode);
    });
  }
  const lbl = el('wish-btn-lbl');
  if (lbl && !(W.rite && W.rite.active)) {
    lbl.textContent = S.riteCompleted ? '再许一愿' : '点亮新岁';
  }

  const guide = el('guide');
  clearTimeout(guideHideTimer);
  if (inCruise && !(W.rite && W.rite.active)) {
    guide.innerHTML = S.camMode === 'follow'
      ? '拖拽环绕列车 · 轻触 <em>2027 星环</em> 散开回忆 · 轻点夜空放烟花'
      : '拖拽漫游星河 · 轻触 <em>2027 星环</em> 散开回忆 · 点击 <em>北极星</em> 唤醒流星雨';
    guide.classList.add('on');
    guide.classList.remove('off');
    // V5：提示行 3.5 秒后自动淡出，还原纯粹作品画面
    guideHideTimer = setTimeout(() => {
      guide.classList.remove('on');
      guide.classList.add('off');
    }, 3500);
  } else if (inGal && !isFocus) {
    guide.innerHTML = '拖拽漫游光珠星海 · 轻触照片看特写 · 轻点 <em>空白处</em> 收拢星环';
    guide.classList.add('on');
    guide.classList.remove('off');
  } else {
    guide.classList.remove('on');
    guide.classList.add('off');
  }
}

function onGalleryChange() {
  const g = W.gallery;
  const cap = el('caption');
  const inG = S.state === 'gallery';
  const nav = inG && g.mode === 'focus';
  el('g-prev').classList.toggle('on', nav);
  el('g-next').classList.toggle('on', nav);
  el('hud').classList.toggle('veil', S.state === 'cruise' || nav);

  if (nav && g.focusIndex >= 0) {
    const p = cfg.photos[g.focusIndex];
    cap.querySelector('.date').textContent = '';
    cap.querySelector('.ttl').textContent = '';
    cap.querySelector('.txt').textContent = p.note || '';
    cap.querySelector('.idx').textContent = `${String(g.focusIndex + 1).padStart(2, '0')} / ${String(g.count).padStart(2, '0')}`;
    cap.classList.add('on');
  } else {
    cap.classList.remove('on');
  }
  updateDockUI();
}

function setTrainFade(k) {
  const vis = k > 0.012;
  W.train.group.visible = vis;
  const stVis = vis && S.stationK > 0.012;
  W.station.holder.visible = stVis;
  if (vis) {
    const solid = k > 0.995;
    for (const key in W.trainMats) {
      const m = W.trainMats[key];
      if (m.transparent === solid) m.transparent = !solid;
      m.opacity = solid ? 1 : k;
    }
    W.train.setGlowOpacity(k);
  }
  if (stVis) {
    const sk = S.stationK * k;
    const sSolid = sk > 0.995;
    for (const key in W.stationMats) {
      const m = W.stationMats[key];
      const wantT = m.userData.alwaysT || !sSolid;
      if (m.transparent !== wantT) m.transparent = wantT;
      m.opacity = m.userData.baseOp * sk;
    }
    if (W.station.extraMats) {
      for (const m of W.station.extraMats) {
        const wantT = m.userData.alwaysT || !sSolid;
        if (m.transparent !== wantT) m.transparent = wantT;
        m.opacity = m.userData.baseOp * sk;
      }
    }
  }
}

// ---------------------------------------------------------------- 主循环
let lastT = performance.now();
function loop(now) {
  const raw = (now - lastT) / 1000;
  lastT = now;
  const dt = Math.min(0.05, raw);
  const dtT = Math.min(0.25, raw);
  if (!S.frozen) {
    S.clock += dtT;
    updatePerfGuard(raw);
    renderFrame(dt, false, dtT);
  }
  requestAnimationFrame(loop);
}

function renderFrame(dt, noRender, dtT = dt) {
  const t = S.clock;
  if (!W.track) return;

  // --- 叙事时间 & 列车
  if (S.state !== 'ticket') S.t += dtT;
  const tt = S.state === 'ticket' ? 0 : S.t;
  W.train.setScale(lerp(1.2, 0.96, smoothstep(9.5, 13.0, tt)));
  W.train.update(W.sStart + sAt(tt));

  // --- 列车/轨道淡出 与 3D 陶瓷光珠散开 (uOpen)
  const lookDownPeek = S.state === 'cruise'
    ? (S.camMode === 'valley' ? 1.0 : (S.camMode === 'galaxy' ? smoothstep(1.44, 1.25, orbit.pol) : 0.04))
    : 0;
  S.stationK = S.state === 'ticket' ? 1 : 1 - smoothstep(6.8, 10.4, tt);
  const skyK = S.state === 'ticket' ? 0 : smoothstep(5.4, 11.0, tt);
  const landK = 1 - 0.50 * skyK;
  S.worldFade = damp(S.worldFade, S.worldFadeT, 5.2, dt);
  S.open = damp(S.open, S.openT, 3.2, dt);
  const wf = S.worldFade;
  setTrainFade(wf);

  const showRail = wf > 0.012;
  W.rail.visible = showRail;
  W.rail.material.uniforms.uOpacity.value = wf;
  // 云海天际视角下，穿云而上的发光星轨柔和显现
  W.rail.material.uniforms.uAFade.value = Math.max(lerp(1, 0.16, smoothstep(9.6, 13.2, tt)), lookDownPeek * 0.78);
  W.railDust.visible = showRail;
  W.railDust.material.uniforms.uOpacity.value = wf;
  W.railDust.material.uniforms.uAFade.value = W.rail.material.uniforms.uAFade.value;
  W.railDust.material.uniforms.uTime.value = t;
  W.trail.intensity = showRail ? wf : 0;

  // --- 星穹浑天圣殿汇聚 & 点燃高潮 & 3D 鎏金 2027 显现
  const ignite = S.state === 'ticket' ? 0 : smoothstep(9.0, 11.9, tt);
  const pulse  = S.state === 'ticket' ? 0 : clamp((tt - 11.3) / 1.8, 0, 1);
  const write  = S.state === 'ticket' ? 0 : smoothstep(12.0, 14.0, tt);
  const centerFade = S.state === 'ticket' ? 0 : smoothstep(8.0, 10.6, tt);
  W.center.setFade(centerFade);
  W.center.setIgnition(ignite, pulse, write);
  W.center.setOpen(S.open, W.gallery.orbitPhase);
  W.center.group.position.set(CENTER.x, CENTER.y, 0);
  W.center.group.scale.setScalar(1);

  // --- 相机
  let galleryEase = 0;
  if (S.state === 'ticket' || S.state === 'intro') {
    placeIntroCamera(tt);
    const fovWant = lerp(47, camera.userData.baseFov || FOV, smoothstep(3.0, 7.2, tt));
    if (Math.abs(camera.fov - fovWant) > 0.02) { camera.fov = fovWant; camera.updateProjectionMatrix(); }
    if (S.state === 'intro') {
      if (tt > 5.0 && !S.liftSfx) { S.liftSfx = true; sound.lift && sound.lift(); }
      if (tt > 5.3 && !S.ascentWhistleSfx) { S.ascentWhistleSfx = true; sound.whistle({ variant: 'ascent' }); }
      if (tt > 3.9 && !S.act2) { S.act2 = true; showAct('星轨栈桥 · 破云升空', 'STARLIGHT VIADUCT · ASCENT TO 2027', 3.0); }
      if (tt > 11.3 && !S.ignitedSfx) { S.ignitedSfx = true; sound.ignite && sound.ignite(); }
      if (tt >= T_INTRO_END) {
        S.state = 'cruise';
        clearTimeout(actTimer);
        el('act-title').classList.remove('on');
        syncOrbitFromCamera();
        el('hud').classList.add('veil');
        S.lastInteract = t;
        updateDockUI();
        // V5：进入巡航后自动播放一次零点跨年仪式（仅首次）
        if (!S.autoRitePlayed) {
          S.autoRitePlayed = true;
          W.autoRiteAt = t + 0.85;
        }
      }
    }
  } else {
    updateOrbit(dt, t);
    S.galleryK = damp(S.galleryK, S.state === 'gallery' ? 1 : 0, 3.6, dt);
    galleryEase = easeInOutCubic(clamp(S.galleryK, 0, 1));
    W.gallery.update(dt, t, camera.aspect, camera.fov);
    camera.position.lerpVectors(orbitPos, W.gallery.camPos, galleryEase);
    _look.lerpVectors(camSmoothTarget, W.gallery.camTarget, galleryEase);
    camera.lookAt(_look);
  }

  // 地面雪原、3D云杉林、石拱栈桥与暖窗小镇仅在低空起飞段呈现；升入高空星海后由「星夜云海」柔和承接
  const highSky = S.state === 'ticket' ? 0 : smoothstep(8.4, 11.8, tt);
  const groundVis = (1 - highSky) * (1 - smoothstep(0.05, 0.55, galleryEase));
  W.ground.visible = groundVis > 0.01;
  W.ground.material.uniforms.uAlpha.value = groundVis;
  W.mountains.visible = groundVis > 0.01;
  W.mountains.material.opacity = groundVis;
  if (W.pines && W.pines.userData.setOpacity) W.pines.userData.setOpacity(groundVis);
  if (W.village) W.village.setOpacity(groundVis * wf);
  if (W.viaduct) W.viaduct.setOpacity(groundVis * wf);
  stationWarmLight.intensity = 46 * groundVis * S.stationK;

  // --- 天空、360° 立体星海、星夜云海、满月、极光与流星雨响应
  const cm = S.state === 'ticket' ? 0.16 : lerp(0.16, 1.0, smoothstep(2.8, 9.0, tt));
  W.sky.material.uniforms.uCosmicMix.value = cm;
  W.sky.material.uniforms.uTime.value = t;
  W.sky.position.copy(camera.position);

  const cosmosOp = S.state === 'ticket' ? 0 : smoothstep(5.4, 10.6, tt);
  W.cosmos.update(t, camera, cosmosOp, S.open);

  const cloudOp = (S.state === 'ticket' ? 0 : smoothstep(6.2, 10.4, tt)) * (0.03 + 0.85 * lookDownPeek) * (1 - smoothstep(0.05, 0.55, galleryEase));
  W.cloudSea.update(t, cloudOp);
  if (W.ascentClouds) {
    const ascOp = S.state === 'ticket' ? 0 : smoothstep(4.2, 6.8, tt) * (1 - smoothstep(9.4, 12.6, tt)) * wf;
    W.ascentClouds.update(t, ascOp);
  }

  const moonOp = (1 - galleryEase * 0.72) * lerp(0.92, 0.88, skyK);
  W.moon.update(camera, moonOp, 1.0);

  W.meteors.update(dt, CENTER, camera, S.state === 'cruise');
  W.center.setStarBoost(W.meteors.boost);
  const auroraOp = lerp(0.0, 1.0, smoothstep(4.6, 10.0, tt)) * lerp(1.0, 0.55, galleryEase);
  W.aurora.update(t, S.state === 'ticket' ? 0 : auroraOp, W.meteors.boost);

  const fogD = lerp(FOG_DENSITY, 0.0028, skyK) * groundVis;
  scene.fog.density = fogD;

  W.ground.material.uniforms.uTime.value = t;
  W.ground.material.uniforms.uLand.value = landK;
  W.ground.material.uniforms.uPool.value = lerp(1, 0.12, skyK);
  W.ground.material.uniforms.uTrainPos.value.copy(W.train.vehicles[2].center);
  W.ground.material.uniforms.uTrainDir.value.copy(W.train.vehicles[0].fwd);
  W.ground.material.uniforms.uTrainGlow.value = wf;

  W.rail.material.uniforms.uTime.value = t;
  W.rail.material.uniforms.uFogDensity.value = fogD;
  W.railDust.material.uniforms.uFogDensity.value = fogD;
  W.rail.material.uniforms.uReveal.value = S.state === 'ticket'
    ? W.sStart + 36
    : Math.min(W.sStart + 36 + sAt(tt) + 36, W.track.La + W.track.Lo + 50);

  // V5：总站钟楼动态指针（待检票 23:59 → 启程后缓缓走至 00:00）
  if (W.station && W.station.setClockProgress) {
    W.station.setClockProgress(S.state === 'ticket' ? 0 : smoothstep(0.0, 4.2, tt));
  }

  // 离地瞬间 (4.6–7.8s) 雪花反向上飘失重感；巡航段保留 72% 梦雪层次
  const liftSnow = S.state === 'intro' ? Math.sin(clamp((tt - 4.5) / 3.4, 0, 1) * Math.PI) : 0;
  W.snow.material.uniforms.uTime.value = t;
  W.snow.material.uniforms.uCam.value.copy(camera.position);
  W.snow.material.uniforms.uLift.value = liftSnow;
  W.snow.material.uniforms.uOpacity.value = lerp(1.0, 0.72, skyK) * lerp(1.0, 0.26, galleryEase);

  const breath = S.state === 'cruise' ? 0.5 + 0.5 * Math.sin(t * 1.15) : 0;
  W.center.update(dt, t, breath, camera);

  // V5 自动零点仪式定时触发
  if (W.autoRiteAt > 0 && t >= W.autoRiteAt && S.state === 'cruise' && !W.rite.active) {
    W.autoRiteAt = -1;
    startWishRite();
  }

  // V4/V5 星愿金箔：只在星穹出现后随星环轻旋，进入回忆画廊时主动退到幕后
  const moteOp = (S.state === 'ticket' ? 0 : smoothstep(8.4, 11.8, tt)) * (1 - smoothstep(0.05, 0.62, galleryEase)) * wf;
  W.motes.update(t, moteOp, W.rite.active ? 0.9 : 0.0);

  // V5 零点跨年仪式状态机 + 3D 金箔雨
  updateWishRite(dtT);
  if (W.confetti) {
    const confTarget = W.rite.active && W.rite.t >= 11.9
      ? smoothstep(11.9, 13.4, W.rite.t) * (1 - smoothstep(19.6, 22.0, W.rite.t)) * (1 - galleryEase)
      : 0;
    W.confetti.update(dt, t, confTarget);
  }

  // V3 电影级分幕声场：站台喷汽与清晰轮轨 + 巡航掠过前景风鸣 + 随车温暖律动 + 零点屏息风声呼吸
  const trainAnchor = W.train.vehicles[1].center;
  sound.updateSceneAudio({
    t: tt,
    speed: rawSpeedAt(tt) * SPEED_K,
    state: S.state,
    camMode: S.camMode,
    riteActive: !!(W.rite && W.rite.active),
    riteT: W.rite ? W.rite.t : 0,
    trainZ: trainAnchor.z - CENTER.z,
    trainDist: camera.position.distanceTo(trainAnchor),
    dt: dtT
  });

  // --- 粒子与纯粹璀璨的银河丝带尾流
  W.trail.update(dt, t, W.train, camera);
  W.fireworks.update(dt, t);
  W.particles.update(dt, t);

  // V5：回忆画廊里调色与泛光退到 35%，保证拍立得照片原色；登车牌界面跳过冗余泛光 pass
  post.skipBloom = S.state === 'ticket';
  post.uniforms.uGrade.value = lerp(1.0, 0.35, galleryEase);
  post.uniforms.uBloom.value = S.state === 'ticket' ? 0.0 : lerp(0.6, 0.25, galleryEase);
  post.update(dt, t);
  if (!noRender) post.render();
}

// ---------------------------------------------------------------- 编辑器 & 调试接口
window.GiftApp = {
  getConfig: () => cfg,
  paintThumb(kind, size = 96) {
    const cv = paintMemory(kind || 'lamp', 320, 280);
    const out = document.createElement('canvas');
    out.width = size; out.height = size;
    out.getContext('2d').drawImage(cv, 20, 0, 280, 280, 0, 0, size, size);
    return out.toDataURL('image/jpeg', 0.8);
  },
  setStyle(style) {
    cfg.style = Object.assign({}, cfg.style || {}, style);
    applyStyle(cfg.style);
  },
  setMusic(musicCfg) {
    cfg.music = Object.assign({}, cfg.music || {}, musicCfg);
    sound.setMusicConfig(cfg.music, { autoApply: true });
  },
  previewMusic(on) {
    return sound.previewMusic(on);
  },
  getDefaultBgmInfo() {
    return {
      hasDefault: sound.hasDefaultBgm(),
      name: 'Winter Starlight Express（默认电影原声）'
    };
  },
  async setConfig(next) {
    cfg = next;
    applyStyle(cfg.style);
    if (cfg.music) sound.setMusicConfig(cfg.music, { autoApply: true });
    if (W.ticket) W.ticket.setTexts(cfg);
    await rebuildCards();
    onGalleryChange();
  },
  debug: {
    jump(t) {
      if (S.state === 'ticket') startJourney();
      S.t = t;
      sound.resetRailPhase();
      if (t >= T_INTRO_END) {
        S.state = 'cruise';
        S.autoRitePlayed = true;
        W.autoRiteAt = -1;
        clearTimeout(actTimer);
        el('act-title').classList.remove('on');
        S.worldFade = S.worldFadeT = 1;
        S.open = S.openT = 0;
        placeIntroCamera(T_INTRO_END);
        syncOrbitFromCamera();
        el('hud').classList.add('veil');
        S.lastInteract = S.clock;
        updateDockUI();
      } else {
        S.state = 'intro';
        placeIntroCamera(t);
      }
      W.train.update(W.sStart + sAt(t));
      W.trail && W.trail.reset();
    },
    gallery: () => {
      if (S.state !== 'cruise') window.GiftApp.debug.jump(T_INTRO_END);
      enterGallery();
    },
    leave: () => leaveGallery(),
    cam: (mode) => {
      if (S.state !== 'cruise') window.GiftApp.debug.jump(T_INTRO_END);
      setCamMode(mode);
    },
    orbit: (az, pol, dist) => {
      if (S.state !== 'cruise') window.GiftApp.debug.jump(T_INTRO_END);
      S.camMode = 'galaxy';
      orbit.az = orbit.azT = az;
      orbit.pol = orbit.polT = pol;
      orbit.dist = orbit.distT = dist;
      camSmoothInit = false;
    },
    meteor: () => {
      if (S.state !== 'cruise') window.GiftApp.debug.jump(T_INTRO_END);
      triggerNorthStarEgg();
    },
    trainClick: () => {
      if (S.state !== 'cruise') window.GiftApp.debug.jump(T_INTRO_END);
      S.lastTrainClick = -9;
      return triggerTrainWhistle();
    },
    wish: () => startWishRite({ ignoreRealClock: true }),
    skipWish: () => cancelWishRite(),
    riteState: () => ({ active: W.rite.active, t: W.rite.t, completed: !!S.riteCompleted, beat: W.rite.lastBeat, midnightDone: W.rite.midnightDone }),
    audioState: () => sound.getState(),
    perfState: () => ({
      tier: perf.tier,
      fps: Number(perf.fps.toFixed(1)),
      dpr: Number(renderer.getPixelRatio().toFixed(2)),
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      cardsReady: modalDataUrls.length
    }),
    setTier: (t) => applyPerfTier(t),
    firework: () => {
      if (S.state !== 'cruise') window.GiftApp.debug.jump(T_INTRO_END);
      W.fireworks.spawn(new THREE.Vector3(-48, CENTER.y + 20, 8), 1.25, { kind: 'kamuro' });
      W.fireworks.spawn(new THREE.Vector3(50, CENTER.y + 18, 12), 1.22, { kind: 'ring' });
    },
    freeze() { S.frozen = true; },
    resume() { S.frozen = false; lastT = performance.now(); },
    advance(sec, step = 1 / 30) {
      const n = Math.round(sec / step);
      for (let i = 0; i < n; i++) { S.clock += step; renderFrame(step, true); }
      if (S.frozen) post.render();
    },
    post: (on) => { post.enabled = on !== false; post.render(); return post.enabled; },
    fireState: () => ({ live: W.fireworks.live || 0, rockets: W.fireworks.rockets.length, queued: W.fireworks.queue.length, flashes: W.fireworks.flashes.length }),
    particles: () => {
      let n = 0;
      for (let i = 0; i < W.particles.life.length; i++) if (W.particles.life[i] > 0) n++;
      return n;
    },
    focus: (i) => W.gallery.focus(i),
    state: () => ({ state: S.state, mode: W.gallery.mode, t: S.t, open: S.open, cards: W.gallery.count, wish: W.rite.active })
  }
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}