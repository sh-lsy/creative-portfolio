// 3D 实体厚度鎏金拍立得星海画廊 (实体卡纸厚度 + 暗蓝鎏金背面 + 按照片自适应背光 + 悬停微倾与减速)
import * as THREE from 'three';
import { CENTER } from './track.js';
import { damp, dampAngle, clamp, lerp, easeInOutCubic, rand, smoothstep } from './util.js';
import { CARD_W, CARD_H, buildGlowTexture, buildCardBackCanvas } from './paint.js';

const TAU = Math.PI * 2;

export class Gallery {
  constructor(scene, camera) {
    this.scene = scene;
    this.camera = camera;
    this.group = new THREE.Group();
    this.group.name = 'Gallery';
    this.group.visible = false;
    scene.add(this.group);
    this.cards = [];
    this.mode = 'off';        // off | gallery | focus
    this.focusIndex = -1;
    this.hoverIndex = -1;
    this.lastRandom = -1;
    this.angle = 0;
    this.angleTarget = 0;
    this.orbitPhase = 0;
    this.hoverSlow = 1;       // 1 = 正常自转, 0.14 = 悬停减速
    this.k = 0;               // 0..1 展开进度 (同步驱动 3D 奶霜珍珠星海散开)
    this.kTarget = 0;
    this.ptrX = 0;
    this.ptrY = 0;

    this.glowTex = new THREE.CanvasTexture(buildGlowTexture(128, 'rgba(255,244,226,0.52)', 'rgba(186,220,255,0.14)'));
    this.backTex = new THREE.CanvasTexture(buildCardBackCanvas());
    this.backTex.colorSpace = THREE.SRGBColorSpace;

    this.H = 10.6;
    this.W = this.H * (CARD_W / CARD_H);
    this.THICK = 0.24;        // 实体质感卡纸厚度
    this.cardGeo = new THREE.BoxGeometry(this.W, this.H, this.THICK);
    this.glowGeo = new THREE.PlaneGeometry(this.W * 1.95, this.H * 1.72);
    this.maxR = 24;
    this.camPos = new THREE.Vector3(0, CENTER.y, 58);
    this.camTarget = new THREE.Vector3(0, CENTER.y, 0);
    this.onChange = null;
    this.onFocus = null;

    // 星海记忆金丝星轨环 (轻盈串联整圈悬浮拍立得的鎏金星环细线)
    const ringPts = [];
    for (let i = 0; i <= 128; i++) {
      const a = (i / 128) * TAU;
      ringPts.push(new THREE.Vector3(Math.sin(a), Math.sin(a * 3.0) * 0.06, Math.cos(a)));
    }
    const orbitGeo = new THREE.BufferGeometry().setFromPoints(ringPts);
    this.orbitLineMat = new THREE.LineBasicMaterial({
      color: 0xf4d9a6, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false
    });
    this.orbitLine = new THREE.Line(orbitGeo, this.orbitLineMat);
    this.orbitLine.position.y = CENTER.y;
    this.orbitLine.renderOrder = 15;
    this.group.add(this.orbitLine);
  }

  setScale() {}

  setPointer(nx, ny) {
    this.ptrX = clamp(nx, -1, 1);
    this.ptrY = clamp(ny, -1, 1);
  }

  // ------------------------------------------------------------------ 3D 星海错落环绕布局
  _layout(n) {
    const L = [];
    if (n <= 10) {
      const R = Math.max(23.5, n * 2.35);
      for (let i = 0; i < n; i++) {
        const yOff = Math.sin(i * 1.9 + 0.4) * 3.8;
        const rOff = (i % 2 === 0 ? -1.4 : 1.8);
        L.push({ r: R + rOff, y: yOff, a: (i / n) * TAU, tilt: ((i % 2 === 0 ? 1 : -1) * 0.045) });
      }
      this.maxR = R + 2;
    } else {
      const n1 = Math.ceil(n / 2), n2 = n - n1;
      const R1 = Math.max(22.5, n1 * 2.1), R2 = Math.max(28.5, n2 * 2.1);
      for (let i = 0; i < n; i++) {
        if (i % 2 === 0) {
          const j = i / 2;
          L.push({ r: R1, y: -5.8 + Math.sin(j * 1.7) * 1.4, a: (j / n1) * TAU, tilt: 0.038 });
        } else {
          const j = (i - 1) / 2;
          L.push({ r: R2, y: 6.2 + Math.cos(j * 1.5) * 1.4, a: ((j + 0.5) / n2) * TAU, tilt: -0.038 });
        }
      }
      this.maxR = R2;
    }
    return L;
  }

  setCards(textures, glowColors = []) {
    for (const c of this.cards) {
      this.group.remove(c.mesh);
      this.group.remove(c.glow);
      if (Array.isArray(c.mesh.material)) {
        const uniq = new Set(c.mesh.material);
        for (const m of uniq) m.dispose();
      } else {
        c.mesh.material.dispose();
      }
      c.glow.material.dispose();
    }
    this.cards = [];
    const n = textures.length;
    const L = this._layout(n);
    for (let i = 0; i < n; i++) {
      // 3D 实体卡纸六面材质：正面高锐度拍立得(toneMapped:false)、背面暗蓝鎏金星徽、侧边哑光香槟金卡纸边
      const frontMat = new THREE.MeshBasicMaterial({
        map: textures[i], transparent: true, opacity: 0, fog: false, depthWrite: true, toneMapped: false
      });
      const backMat = new THREE.MeshBasicMaterial({
        map: this.backTex, transparent: true, opacity: 0, fog: false, depthWrite: true, toneMapped: false
      });
      const edgeMat = new THREE.MeshBasicMaterial({
        color: 0xdcc49a, transparent: true, opacity: 0, fog: false, depthWrite: true, toneMapped: false
      });
      // BoxGeometry 材质顺序: +X, -X, +Y, -Y, +Z(正), -Z(背)
      const mats = [edgeMat, edgeMat, edgeMat, edgeMat, frontMat, backMat];
      const mesh = new THREE.Mesh(this.cardGeo, mats);
      mesh.renderOrder = 20;
      mesh.userData.index = i;

      const gc = glowColors[i] || [0.96, 0.88, 0.76];
      const gm = new THREE.MeshBasicMaterial({
        map: this.glowTex, color: new THREE.Color(gc[0], gc[1], gc[2]),
        transparent: true, opacity: 0, blending: THREE.AdditiveBlending,
        depthWrite: false, fog: false, toneMapped: false
      });
      const glow = new THREE.Mesh(this.glowGeo, gm);
      glow.renderOrder = 19;
      this.group.add(glow);
      this.group.add(mesh);
      this.cards.push({
        mesh, glow, frontMat, backMat, edgeMat, lay: L[i],
        op: 0, opTarget: 0, sc: 1, scTarget: 1,
        push: 0, pushTarget: 0, tx: 0, ty: 0, phase: rand(TAU)
      });
    }
    this.focusIndex = -1;
    this.hoverIndex = -1;
  }

  get count() { return this.cards.length; }

  // ------------------------------------------------------------------ 状态切换
  enter() {
    this.mode = 'gallery';
    this.kTarget = 1;
    this.group.visible = true;
    this.focusIndex = -1;
    this.hoverIndex = -1;
    for (const c of this.cards) { c.opTarget = 1; c.scTarget = 1; c.pushTarget = 0; }
    if (this.onChange) this.onChange();
  }

  exit() {
    this.mode = 'off';
    this.kTarget = 0;
    this.focusIndex = -1;
    this.hoverIndex = -1;
    for (const c of this.cards) { c.opTarget = 0; c.pushTarget = 0; }
    if (this.onChange) this.onChange();
  }

  focus(i) {
    if (i < 0 || i >= this.cards.length) return;
    const changed = this.mode !== 'focus' || this.focusIndex !== i;
    this.mode = 'focus';
    this.focusIndex = i;
    this.hoverIndex = -1;
    this.angleTarget = -this.cards[i].lay.a;
    this.cards.forEach((c, k) => {
      c.opTarget = k === i ? 1 : 0.22;
      c.pushTarget = k === i ? 0 : 7.0;
      c.scTarget = 1;
    });
    if (changed && this.onFocus) this.onFocus(i);
    if (this.onChange) this.onChange();
  }

  unfocus() {
    if (this.mode !== 'focus') return;
    this.mode = 'gallery';
    this.focusIndex = -1;
    for (const c of this.cards) { c.opTarget = 1; c.pushTarget = 0; c.scTarget = 1; }
    if (this.onChange) this.onChange();
  }

  step(d) {
    if (this.mode !== 'focus' || !this.cards.length) return;
    const n = this.cards.length;
    this.focus((this.focusIndex + d + n) % n);
  }

  pickRandom() {
    const n = this.cards.length;
    if (!n) return;
    if (this.mode === 'off') this.enter();
    let idx = Math.floor(Math.random() * n);
    if (n > 1 && (idx === this.focusIndex || idx === this.lastRandom)) {
      idx = (idx + 1 + Math.floor(Math.random() * (n - 1))) % n;
    }
    this.lastRandom = idx;
    this.focus(idx);
  }

  rotateBy(dx) {
    this.angleTarget += dx;
    this.orbitPhase += dx * 0.65;
  }

  setHover(idx) {
    if (this.mode !== 'gallery') idx = -1;
    if (this.hoverIndex === idx) return;
    this.hoverIndex = idx;
    this.cards.forEach((c, k) => {
      c.scTarget = k === idx ? 1.09 : 1.0;
    });
  }

  hitTest(raycaster) {
    if (this.mode === 'off') return -1;
    const meshes = this.cards.map((c) => c.mesh);
    const hit = raycaster.intersectObjects(meshes, false);
    if (!hit.length) return -1;
    return hit[0].object.userData.index;
  }

  // ------------------------------------------------------------------ 更新
  update(dt, t, aspect, fov) {
    this.k = damp(this.k, this.kTarget, 3.6, dt);
    const appear = easeInOutCubic(clamp(this.k, 0, 1));

    const wantSlow = (this.mode === 'gallery' && this.hoverIndex >= 0) ? 0.14 : (this.mode === 'focus' ? 0.08 : 1.0);
    this.hoverSlow = damp(this.hoverSlow, wantSlow, 5.5, dt);
    if (this.mode === 'gallery') {
      const spin = dt * 0.11 * this.hoverSlow;
      this.angleTarget += spin;
      this.orbitPhase += spin * 0.85;
    } else if (this.mode === 'focus') {
      this.orbitPhase += dt * 0.03;
    }

    if (this.k < 0.002 && this.kTarget === 0) { this.group.visible = false; return; }
    this.group.visible = true;
    this.angle = dampAngle(this.angle, this.angleTarget, 7.2, dt);

    const ringScale = lerp(7.0, this.maxR - 0.8, appear);
    this.orbitLine.scale.set(ringScale, 14.0 * appear, ringScale);
    this.orbitLine.rotation.y = this.angle;
    this.orbitLineMat.opacity = appear * (this.mode === 'focus' ? 0.08 : 0.22);

    const tanH = Math.tan((fov * Math.PI) / 360);
    const af = aspect < 1.3 ? Math.pow(1.3 / aspect, 0.58) : 1;
    const D = (this.maxR + 30) * af;
    this.camPos.set(0, CENTER.y, D);
    this.camTarget.set(0, CENTER.y, 0);
    const focusDist = Math.max(this.H * 1.66 / (2 * tanH), this.W * 1.65 / (2 * tanH * aspect));

    for (let i = 0; i < this.cards.length; i++) {
      const c = this.cards[i];
      c.op = damp(c.op, c.opTarget, 6.2, dt);
      c.sc = damp(c.sc, c.scTarget, 7.5, dt);
      c.push = damp(c.push, c.pushTarget, 5.5, dt);

      const phi = c.lay.a + this.angle;
      const cosP = Math.cos(phi), sinP = Math.sin(phi);
      const bob = Math.sin(t * 0.85 + c.phase) * 0.36;
      const r = lerp(7.0, c.lay.r + c.push, appear);
      const px = sinP * r, pz = cosP * r, py = CENTER.y + c.lay.y * appear + bob;
      let x = px, y = py, z = pz, ry = Math.atan2(-px, c.lay.r + 12 - pz);
      let rz = c.lay.tilt + Math.sin(t * 0.6 + c.phase) * 0.015;

      const isFocus = this.mode === 'focus' && i === this.focusIndex;
      const isHover = this.mode === 'gallery' && i === this.hoverIndex;
      // 悬停或特写时轻柔响应光标产生实体卡纸 3D 微倾，展现鎏金侧边厚度
      const wantTx = (isFocus || isHover) ? -this.ptrY * (isFocus ? 0.075 : 0.11) : 0;
      const wantTy = (isFocus || isHover) ? this.ptrX * (isFocus ? 0.095 : 0.14) : 0;
      c.tx = damp(c.tx, wantTx, 6.5, dt);
      c.ty = damp(c.ty, wantTy, 6.5, dt);

      if (isFocus) {
        const w = easeInOutCubic(clamp((this.k - 0.12) / 0.88, 0, 1));
        x = lerp(px, 0, w);
        y = lerp(py, CENTER.y + 1.85, w);
        z = lerp(pz, D - focusDist, w);
        ry = lerp(ry, 0, w);
        rz = lerp(rz, 0, w);
      }

      const depth = isFocus ? 1 : smoothstep(-0.35, 0.45, cosP);
      const opFinal = c.op * appear * depth;
      const m = c.mesh;
      m.position.set(x, y, z);
      m.rotation.set(c.tx, ry + c.ty, rz);
      m.scale.setScalar(c.sc * lerp(0.32, 1, appear));
      c.frontMat.opacity = opFinal;
      c.backMat.opacity = opFinal;
      c.edgeMat.opacity = opFinal;

      c.glow.position.set(x, y, z);
      c.glow.rotation.copy(m.rotation);
      c.glow.position.z -= 0.18 * Math.cos(ry + c.ty);
      c.glow.position.x -= 0.18 * Math.sin(ry + c.ty);
      c.glow.scale.setScalar(m.scale.x);
      c.glow.material.opacity = (isHover ? 0.38 : (isFocus ? 0.28 : 0.22)) * opFinal;
    }
  }
}
