// V3 声境鎏光音频引擎：
// 1) 内嵌电影原声 BGM（Winter Starlight Express）+ ATELIER 自定义配乐热切换 + 零点屏息自动闪避 + 经典八音盒兜底
// 2) 分幕电影级列车声场：烫金落章 / 三音和弦蒸汽汽笛（发车/破云回声/点车彩蛋） / 起步加速节律喷汽(chug)
//    / 清晰双连轮轨与石拱栈桥共振 / 高空全景前景掠过风鸣 / 随车遨游温暖车厢共鸣与星轨滑行脉动
const N = (m) => 440 * Math.pow(2, (m - 69) / 12);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

// 兜底八音盒旋律（仅在无内嵌音频或解码异常时启用）
const MELODY = [
  [78, 2], [81, 1], [86, 2], [83, 1], [81, 2], [78, 1], [76, 3],
  [78, 2], [81, 1], [86, 2], [88, 1], [90, 2], [86, 1], [81, 3],
  [83, 2], [86, 1], [85, 2], [81, 1], [83, 2], [79, 1], [81, 3],
  [78, 2], [81, 1], [86, 2], [83, 1], [81, 2], [76, 1], [74, 3]
];
const BASS = [50, 47, 43, 45, 50, 45, 50, 45, 43, 45, 47, 45, 50, 43, 45, 50];
const BEAT = 0.56;

function readDefaultBgmDataUrl() {
  try {
    const node = document.getElementById('gift-default-bgm');
    const raw = node ? node.textContent.trim() : '';
    if (!raw || raw.startsWith('/*')) return '';
    return raw.startsWith('data:audio') ? raw : '';
  } catch (e) {
    return '';
  }
}

function dataUrlToArrayBuffer(dataUrl) {
  const idx = dataUrl.indexOf(',');
  if (idx < 0) return null;
  const b64 = dataUrl.slice(idx + 1).replace(/\s+/g, '');
  const bin = atob(b64);
  const len = bin.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

export class Sound {
  constructor() {
    this.ctx = null;
    this.musicOn = false;
    this.muted = false;
    this.timer = null;

    // BGM 音轨状态（支持默认内嵌原声与 ATELIER 自定义上传音频）
    this.defaultBgmData = readDefaultBgmDataUrl();
    this.musicCfg = {
      mode: 'default',
      name: 'Winter Starlight Express（默认电影原声）',
      src: '',
      volume: 0.85
    };
    this.bgmSourceNode = null;
    this.bgmAudioEl = null;
    this.bgmBufferCache = new Map();
    this.bgmDecodeToken = 0;
    this.bgmPlayingKind = 'none'; // 'none' | 'buffer' | 'element' | 'synth'
    this.bgmPreviewing = false;

    // V3 列车声场状态机（随渲染时钟推进，彻底免疫切后台堆积与时间跳转连响）
    this.railTimer = 0;
    this.chugTimer = 0;
    this.glideTimer = 0;
    this.passCooldown = 4.0;
    this.prevTrainZ = -999;
    this.lastIntroT = -1;
    this.curWindGain = 0;
    this.curWindFreq = 360;
    this.curFollowGain = 0;
    this.curRailAmt = 0;
    this.curChugAmt = 0;
    this.musicDuckTarget = 1.0;

    this.stats = {
      stamp: 0, whistle: 0, ascentWhistle: 0, trainClick: 0,
      departSteam: 0, chug: 0, railClack: 0, passBy: 0, starGlide: 0,
      lift: 0, ignite: 0, countdownTick: 0, midnightBell: 0,
      pop: 0, chime: 0, meteor: 0, cardTurn: 0, wish: 0
    };
  }

  hasDefaultBgm() {
    return !!this.defaultBgmData;
  }

  getActiveBgmDataUrl() {
    if (this.musicCfg.mode === 'custom' && this.musicCfg.src && this.musicCfg.src.startsWith('data:')) {
      return this.musicCfg.src;
    }
    return this.defaultBgmData;
  }

  setMuted(m) {
    this.muted = !!m;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0.0001 : 0.60, this.ctx.currentTime, 0.08);
    }
    if (this.bgmAudioEl) {
      this.bgmAudioEl.muted = this.muted;
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  start() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0.0001 : 0.60;
    this.master.connect(ctx.destination);

    // 独立 BGM 总线：供零点仪式屏息段统一柔和收声、零点后再温暖回升
    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = this.musicDuckTarget;
    this.musicBus.connect(this.master);

    // 母带级成品音轨专用直通增益（不叠合成混响，保持钢琴/弦乐清透度）
    this.bgmTrackGain = ctx.createGain();
    this.bgmTrackGain.gain.value = clamp(this.musicCfg.volume, 0, 1) * 0.62;
    this.bgmTrackGain.connect(this.musicBus);

    // 兜底合成八音盒专用子通道（带混响）
    this.synthMusicBus = ctx.createGain();
    this.synthMusicBus.gain.value = clamp(this.musicCfg.volume, 0, 1);
    this.synthMusicBus.connect(this.musicBus);

    // 立体声大厅混响 IR
    const len = Math.floor(ctx.sampleRate * 3.0);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const k = i / len;
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - k, 2.55) * (i < 420 ? i / 420 : 1);
      }
    }
    this.rev = ctx.createConvolver();
    this.rev.buffer = ir;
    const wet = ctx.createGain();
    wet.gain.value = 0.42;
    this.rev.connect(wet);
    wet.connect(this.master);
    this.musicRev = ctx.createGain();
    this.musicRev.gain.value = 0.46;
    this.synthMusicBus.connect(this.musicRev);
    this.musicRev.connect(this.rev);

    // 白噪缓冲（汽笛蒸汽 / 节律喷汽 / 烟花噼啪 / 拍立得纸卡微拂）
    const nb = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
    const nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    this.noiseBuf = nb;

    // 粉红/布朗混合暖噪缓冲（冬夜雪风 + 随车车厢暖低频共鸣）
    const bbLen = ctx.sampleRate * 6;
    const bb = ctx.createBuffer(1, bbLen, ctx.sampleRate);
    const bd = bb.getChannelData(0);
    let b0 = 0, last = 0, peak = 0;
    for (let i = 0; i < bbLen; i++) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.028 * w) / 1.028;
      b0 = b0 * 0.96 + w * 0.04;
      const v = last * 2.4 + b0 * 0.7;
      bd[i] = v;
      if (Math.abs(v) > peak) peak = Math.abs(v);
    }
    const norm = peak > 0 ? 0.85 / peak : 1;
    for (let i = 0; i < bbLen; i++) bd[i] *= norm;
    const fadeN = Math.floor(ctx.sampleRate * 0.08);
    for (let i = 0; i < fadeN; i++) {
      const a = i / fadeN;
      bd[i] = bd[i] * a + bd[bbLen - fadeN + i] * (1 - a);
    }
    this.brownBuf = bb;

    // 雪风呼吸底噪
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = bb;
    windSrc.loop = true;
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'lowpass';
    this.windFilter.frequency.value = 360;
    this.windFilter.Q.value = 0.5;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0.044;
    windSrc.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.master);
    windSrc.start();
    this.curWindGain = 0.044;
    this.curWindFreq = 360;

    // 随车遨游（follow）温暖车厢空气与轨枕低频共鸣
    const folSrc = ctx.createBufferSource();
    folSrc.buffer = bb;
    folSrc.loop = true;
    this.followFilter = ctx.createBiquadFilter();
    this.followFilter.type = 'lowpass';
    this.followFilter.frequency.value = 285;
    this.followFilter.Q.value = 0.75;
    this.followGain = ctx.createGain();
    this.followGain.gain.value = 0.0001;
    folSrc.connect(this.followFilter);
    this.followFilter.connect(this.followGain);
    this.followGain.connect(this.master);
    folSrc.start(ctx.currentTime, 1.3);
    this.curFollowGain = 0.0001;

    // V3 强化轮轨与蒸汽机车专属总线（放宽低通至 980Hz，清晰呈现铁轨质感与雪原空间感）
    this.railBus = ctx.createGain();
    this.railBus.gain.value = 0.94;
    this.railLp = ctx.createBiquadFilter();
    this.railLp.type = 'lowpass';
    this.railLp.frequency.value = 980;
    this.railLp.Q.value = 0.55;
    this.railBus.connect(this.railLp);
    this.railLp.connect(this.master);
    this.railRev = ctx.createGain();
    this.railRev.gain.value = 0.30;
    this.railLp.connect(this.railRev);
    this.railRev.connect(this.rev);
  }

  _env(node, t0, a, d, peak) {
    node.gain.setValueAtTime(0.0001, t0);
    node.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + a);
    node.gain.exponentialRampToValueAtTime(0.0001, t0 + a + d);
  }

  setMusicDuck(level = 1.0, tc = 0.45) {
    this.musicDuckTarget = clamp(level, 0.0001, 1.0);
    if (this.ctx && this.musicBus) {
      this.musicBus.gain.setTargetAtTime(Math.max(0.0001, level), this.ctx.currentTime, tc);
    }
    this._syncElementVolume();
  }

  setMusicVolume(vol) {
    const v = clamp(Number(vol), 0, 1);
    if (!Number.isFinite(v)) return;
    this.musicCfg.volume = v;
    if (this.ctx && this.bgmTrackGain) {
      this.bgmTrackGain.gain.setTargetAtTime(Math.max(0.0001, v * 0.62), this.ctx.currentTime, 0.08);
    }
    if (this.ctx && this.synthMusicBus) {
      this.synthMusicBus.gain.setTargetAtTime(Math.max(0.0001, v), this.ctx.currentTime, 0.08);
    }
    this._syncElementVolume();
  }

  _syncElementVolume() {
    if (this.bgmAudioEl) {
      this.bgmAudioEl.muted = this.muted;
      this.bgmAudioEl.volume = clamp(this.musicCfg.volume * 0.62 * this.musicDuckTarget * 0.60, 0, 1);
    }
  }

  setMusicConfig(nextCfg, { autoApply = true } = {}) {
    if (!nextCfg) return;
    const prevKey = `${this.musicCfg.mode}:${this.musicCfg.src.length}:${this.musicCfg.name}`;
    this.musicCfg = {
      mode: nextCfg.mode === 'custom' && nextCfg.src ? 'custom' : 'default',
      name: nextCfg.name || 'Winter Starlight Express（默认电影原声）',
      src: nextCfg.mode === 'custom' && nextCfg.src ? nextCfg.src : '',
      volume: Number.isFinite(Number(nextCfg.volume)) ? clamp(Number(nextCfg.volume), 0, 1) : 0.85
    };
    this.setMusicVolume(this.musicCfg.volume);
    const nextKey = `${this.musicCfg.mode}:${this.musicCfg.src.length}:${this.musicCfg.name}`;
    if (autoApply && prevKey !== nextKey && (this.musicOn || this.bgmPreviewing)) {
      this._stopBgmPlayback();
      this._launchBgmTrack(0.08);
    }
  }

  previewMusic(on) {
    this.bgmPreviewing = !!on;
    if (on) {
      this.start();
      if (!this.musicOn) {
        this._stopBgmPlayback();
        this._launchBgmTrack(0.05);
      } else if (this.bgmPlayingKind === 'none') {
        this._launchBgmTrack(0.05);
      }
      return true;
    }
    if (!this.musicOn) {
      this._stopBgmPlayback();
    }
    return false;
  }

  _stopBgmPlayback() {
    this.bgmDecodeToken++;
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    if (this.bgmSourceNode) {
      try { this.bgmSourceNode.stop(); this.bgmSourceNode.disconnect(); } catch (e) { /* ignore */ }
      this.bgmSourceNode = null;
    }
    if (this.bgmAudioEl) {
      try { this.bgmAudioEl.pause(); this.bgmAudioEl.currentTime = 0; } catch (e) { /* ignore */ }
      this.bgmAudioEl = null;
    }
    this.bgmPlayingKind = 'none';
  }

  _decodeAudioData(ab) {
    const ctx = this.ctx;
    return new Promise((resolve, reject) => {
      try {
        const ret = ctx.decodeAudioData(ab, resolve, reject);
        if (ret && typeof ret.then === 'function') ret.then(resolve, reject);
      } catch (err) {
        reject(err);
      }
    });
  }

  _launchBgmTrack(delay = 1.2) {
    if (!this.ctx) return;
    const dataUrl = this.getActiveBgmDataUrl();
    if (!dataUrl) {
      this._startSynthFallback(delay);
      return;
    }
    const token = ++this.bgmDecodeToken;
    const cacheKey = this.musicCfg.mode === 'custom'
      ? `custom:${dataUrl.length}:${dataUrl.slice(0, 48)}:${dataUrl.slice(-24)}`
      : 'default';

    const playDecoded = (audioBuf) => {
      if (token !== this.bgmDecodeToken || !this.ctx) return;
      if (this.bgmSourceNode) {
        try { this.bgmSourceNode.stop(); this.bgmSourceNode.disconnect(); } catch (e) { /* */ }
      }
      const src = this.ctx.createBufferSource();
      src.buffer = audioBuf;
      src.loop = true;
      const fadeG = this.ctx.createGain();
      const t0 = this.ctx.currentTime + Math.max(0.02, delay);
      fadeG.gain.setValueAtTime(0.0001, t0);
      fadeG.gain.linearRampToValueAtTime(1.0, t0 + 1.35);
      src.connect(fadeG);
      fadeG.connect(this.bgmTrackGain);
      src.start(t0);
      this.bgmSourceNode = src;
      this.bgmPlayingKind = 'buffer';
    };

    const cached = this.bgmBufferCache.get(cacheKey);
    if (cached) {
      playDecoded(cached);
      return;
    }

    try {
      const ab = dataUrlToArrayBuffer(dataUrl);
      if (!ab) throw new Error('invalid audio data url');
      this._decodeAudioData(ab).then((audioBuf) => {
        if (this.bgmBufferCache.size > 4) this.bgmBufferCache.clear();
        this.bgmBufferCache.set(cacheKey, audioBuf);
        playDecoded(audioBuf);
      }).catch(() => {
        if (token !== this.bgmDecodeToken) return;
        this._playElementFallback(dataUrl, delay, token);
      });
    } catch (e) {
      this._playElementFallback(dataUrl, delay, token);
    }
  }

  _playElementFallback(dataUrl, delay, token) {
    try {
      const a = new Audio(dataUrl);
      a.loop = true;
      a.preload = 'auto';
      this.bgmAudioEl = a;
      this._syncElementVolume();
      setTimeout(() => {
        if (token !== this.bgmDecodeToken || this.bgmAudioEl !== a) return;
        a.play().then(() => {
          this.bgmPlayingKind = 'element';
        }).catch(() => {
          this._startSynthFallback(0.1);
        });
      }, Math.max(0, delay * 1000));
    } catch (e) {
      this._startSynthFallback(0.1);
    }
  }

  _startSynthFallback(delay = 1.2) {
    if (!this.ctx || this.timer) return;
    this.bgmPlayingKind = 'synth';
    const ctx = this.ctx;
    const loopLen = MELODY.reduce((s, m) => s + m[1], 0) * BEAT;
    let t0 = ctx.currentTime + delay;
    const schedule = () => {
      let t = t0;
      let bar = 0, beat = 0;
      for (const [m, d] of MELODY) {
        this._box(N(m), t, 0.13, 1.75, true);
        if (beat === 0) {
          const root = BASS[bar % BASS.length];
          this._box(N(root), t, 0.10, 2.2, true);
          this._box(N(root + 12), t + BEAT, 0.055, 1.35, true);
          this._box(N(root + 16), t + BEAT * 2, 0.055, 1.35, true);
          if (bar % 4 === 3) this._box(N(root + 24), t + BEAT * 2.5, 0.04, 1.8, true);
          if (bar % 2 === 0) this._pad(N(root + 12), t, 0.040, BEAT * 5.8);
        }
        t += d * BEAT;
        beat += d;
        while (beat >= 3) { beat -= 3; bar++; }
      }
      t0 += loopLen;
    };
    schedule();
    this.timer = setInterval(schedule, loopLen * 1000 - 200);
  }

  startMusic(delay = 1.4) {
    if (!this.ctx) return;
    if (this.musicOn) return;
    this.musicOn = true;
    this.bgmPreviewing = false;
    // 若试听中已在播放，无缝衔接无需重头打断
    if (this.bgmPlayingKind !== 'none') return;
    this._launchBgmTrack(delay);
  }

  resetRailPhase() {
    this.railTimer = 0;
    this.chugTimer = 0;
    this.glideTimer = 0;
    this.lastIntroT = -1;
    this.prevTrainZ = -999;
    this.passCooldown = 4.0;
  }

  // V3 电影级列车声场统一调度
  updateSceneAudio({
    t = 0, speed = 0, state = 'ticket', camMode = 'galaxy',
    riteActive = false, riteT = 0, trainZ = 0, trainDist = 140, dt = 0.016
  } = {}) {
    const inIntro = state === 'intro';
    const inCruise = state === 'cruise';
    const inRiteHush = riteActive && riteT < 11.6;
    const inRitePeak = riteActive && riteT >= 11.6 && riteT < 14.5;

    // 1. 雪风呼吸
    const targetWindGain = inRiteHush ? 0.018 : (inRitePeak ? 0.054 : (state === 'gallery' ? 0.028 : 0.044));
    const targetWindFreq = inRiteHush ? 220 : (inRitePeak ? 470 : (inIntro && t > 4.4 && t < 8.8 ? 500 : 360));
    const kW = 1 - Math.exp(-dt * 2.8);
    this.curWindGain = lerp(this.curWindGain, targetWindGain, kW);
    this.curWindFreq = lerp(this.curWindFreq, targetWindFreq, kW);

    // 2. 随车遨游（follow）温暖车厢共鸣 + 轻快星轨滑行脉动
    const wantFollow = inCruise && camMode === 'follow' && !inRiteHush;
    const targetFollowGain = wantFollow ? 0.092 : 0.0001;
    const kF = 1 - Math.exp(-dt * 2.4);
    this.curFollowGain = lerp(this.curFollowGain, targetFollowGain, kF);

    if (this.ctx && this.windGain && this.windFilter) {
      const now = this.ctx.currentTime;
      this.windGain.gain.setTargetAtTime(targetWindGain, now, 0.32);
      this.windFilter.frequency.setTargetAtTime(targetWindFreq, now, 0.32);
      if (this.followGain) {
        this.followGain.gain.setTargetAtTime(targetFollowGain, now, 0.38);
      }
    }

    const hidden = typeof document !== 'undefined' && document.hidden;

    // 3. 高空星环巡航期列车声：随车视角轻柔星轨滑行脉动；全景/云海视角列车掠过前景低弧触发轻盈风鸣
    if (inCruise && !inRiteHush && !hidden) {
      if (camMode === 'follow') {
        this.glideTimer -= dt;
        if (this.glideTimer <= 0) {
          this._starGlide();
          this.glideTimer = 0.56 + Math.random() * 0.08;
        }
      } else {
        this.passCooldown = Math.max(0, this.passCooldown - dt);
        if (this.prevTrainZ > -900 && this.prevTrainZ <= 36 && trainZ > 36 && trainDist < 185 && this.passCooldown <= 0) {
          this._trainPassBy();
          this.passCooldown = 14.0;
        }
      }
      this.prevTrainZ = trainZ;
    } else {
      this.prevTrainZ = trainZ;
    }

    // 4. 发车段：站台起步 → 石拱栈桥加速 → 破云升空（节律喷汽 chug + 清晰双连轮轨与桥体共振）
    if (!inIntro || t < 1.05 || t > 9.85) {
      this.curRailAmt = 0;
      this.curChugAmt = 0;
      if (!inIntro || t > 9.85) this.lastIntroT = -1;
      return;
    }

    const railAmt = smoothstep(1.15, 2.20, t) * (1 - smoothstep(6.20, 9.85, t));
    const chugAmt = smoothstep(1.05, 1.95, t) * (1 - smoothstep(5.40, 8.60, t));
    this.curRailAmt = railAmt;
    this.curChugAmt = chugAmt;

    // 跳转防护：时间大幅跃迁只重置相位不连响
    if (this.lastIntroT < 0 || t < this.lastIntroT || (t - this.lastIntroT) > 0.5) {
      this.lastIntroT = t;
      this.railTimer = 0.08;
      this.chugTimer = 0.06;
      return;
    }
    const stepDt = t - this.lastIntroT;
    this.lastIntroT = t;
    if (hidden) return;

    const speedNorm = clamp(speed / 68, 0, 1);
    const onViaduct = t > 4.1 && t < 7.8;

    if (chugAmt >= 0.04) {
      this.chugTimer -= stepDt;
      if (this.chugTimer <= 0) {
        this._steamChug(chugAmt, speedNorm);
        this.chugTimer = lerp(0.58, 0.24, speedNorm) * (0.95 + Math.random() * 0.10);
      }
    }

    if (railAmt >= 0.04) {
      this.railTimer -= stepDt;
      if (this.railTimer <= 0) {
        this._railClack(railAmt, speedNorm, onViaduct);
        this.railTimer = lerp(0.76, 0.30, speedNorm) * (0.94 + Math.random() * 0.12);
      }
    }
  }

  _box(freq, t0, vol = 0.16, dur = 1.5, toMusic = false) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    this._env(g, t0, 0.004, dur, vol);
    const o1 = ctx.createOscillator(); o1.type = 'sine'; o1.frequency.value = freq;
    const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = freq * 2.0;
    const o3 = ctx.createOscillator(); o3.type = 'triangle'; o3.frequency.value = freq * 3.01;
    const g2 = ctx.createGain(); g2.gain.value = 0.22;
    const g3 = ctx.createGain(); g3.gain.value = 0.07;
    o1.connect(g); o2.connect(g2); g2.connect(g); o3.connect(g3); g3.connect(g);
    if (toMusic && this.synthMusicBus) {
      g.connect(this.synthMusicBus);
    } else {
      g.connect(this.master); g.connect(this.rev);
    }
    o1.start(t0); o2.start(t0); o3.start(t0);
    o1.stop(t0 + dur + 0.1); o2.stop(t0 + dur + 0.1); o3.stop(t0 + dur + 0.1);
  }

  // 烫金登车牌落章
  stamp() {
    this.stats.stamp++;
    if (!this.ctx) return;
    const ctx = this.ctx, t0 = ctx.currentTime + 0.005;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(148, t0);
    o.frequency.exponentialRampToValueAtTime(56, t0 + 0.13);
    const g = ctx.createGain();
    this._env(g, t0, 0.004, 0.14, 0.16);
    o.connect(g); g.connect(this.master); g.connect(this.rev);
    o.start(t0); o.stop(t0 + 0.18);

    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 1850; bp.Q.value = 1.6;
    const ng = ctx.createGain();
    this._env(ng, t0, 0.003, 0.048, 0.052);
    n.connect(bp); bp.connect(ng); ng.connect(this.master);
    n.start(t0); n.stop(t0 + 0.08);

    this._box(N(86), t0 + 0.025, 0.026, 0.58);
  }

  // V3 立体三音蒸汽汽笛：支持 depart（发车长鸣）、ascent（破云远场回声）、click（点击列车俏皮双鸣彩蛋）
  whistle(opts = {}) {
    const variant = typeof opts === 'string' ? opts : (opts.variant || 'depart');
    if (variant === 'ascent') this.stats.ascentWhistle++;
    else if (variant === 'click') this.stats.trainClick++;
    else this.stats.whistle++;
    if (!this.ctx) return;

    const ctx = this.ctx;
    const playTone = (startOff, holdDur, peakVol, lpFreq, pitchMul = 1.0) => {
      const t0 = ctx.currentTime + startOff;
      const tail = holdDur + 0.72;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(peakVol, t0 + 0.22);
      g.gain.setValueAtTime(peakVol, t0 + holdDur);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + tail);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = lpFreq; lp.Q.value = 0.65;
      lp.connect(g); g.connect(this.master); g.connect(this.rev);

      // 温暖低八度 F3 胸腔管体共鸣 + 经典 F4/A4/C5 三音和弦
      [
        [174.6 * pitchMul, 0.26, 'triangle'],
        [349.2 * pitchMul, 0.52, 'sawtooth'],
        [440.0 * pitchMul, 0.38, 'sawtooth'],
        [523.3 * pitchMul, 0.34, 'sawtooth']
      ].forEach(([f, w, type]) => {
        const o = ctx.createOscillator();
        o.type = type;
        o.frequency.setValueAtTime(f * 0.94, t0);
        o.frequency.exponentialRampToValueAtTime(f, t0 + 0.20);
        o.frequency.setValueAtTime(f, t0 + holdDur);
        o.frequency.exponentialRampToValueAtTime(f * 0.93, t0 + tail - 0.04);
        const og = ctx.createGain();
        og.gain.value = w;
        o.connect(og); og.connect(lp);
        o.start(t0); o.stop(t0 + tail + 0.08);
      });

      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = 1480; bp.Q.value = 0.68;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.0001, t0);
      ng.gain.exponentialRampToValueAtTime(peakVol * 0.48, t0 + 0.18);
      ng.gain.exponentialRampToValueAtTime(0.0001, t0 + tail + 0.15);
      n.connect(bp); bp.connect(ng); ng.connect(this.master); ng.connect(this.rev);
      n.start(t0); n.stop(t0 + tail + 0.22);
    };

    if (variant === 'click') {
      // 俏皮清晰双短鸣（呜— 呜！）
      playTone(0.03, 0.34, 0.21, 2050, 1.02);
      playTone(0.48, 0.56, 0.23, 2150, 1.0);
    } else if (variant === 'ascent') {
      // 离地破云空灵远场回声汽笛
      playTone(0.05, 0.78, 0.14, 1520, 1.06);
    } else {
      // 暮雪总站饱满发车长鸣
      playTone(0.05, 1.18, 0.24, 2100, 1.0);
    }
  }

  // 起步松闸蒸汽释压
  departSteam(delay = 0.38) {
    this.stats.departSteam++;
    if (!this.ctx) return;
    const ctx = this.ctx, t0 = ctx.currentTime + delay;
    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 0.78;
    bp.frequency.setValueAtTime(1280, t0);
    bp.frequency.exponentialRampToValueAtTime(340, t0 + 1.85);
    const ng = ctx.createGain();
    this._env(ng, t0, 0.12, 1.75, 0.135);
    n.connect(bp); bp.connect(ng);
    ng.connect(this.master);
    ng.connect(this.rev);
    n.start(t0); n.stop(t0 + 2.05);
  }

  // V3 蒸汽机车起步加速节律喷汽（“呼嗤—呼嗤—呼嗤”）
  _steamChug(intensity = 0.7, speedNorm = 0.4) {
    this.stats.chug++;
    if (!this.ctx || !this.railBus) return;
    const ctx = this.ctx, t0 = ctx.currentTime;
    const dur = lerp(0.24, 0.11, speedNorm);
    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(lerp(560, 1080, speedNorm) * (0.94 + Math.random() * 0.12), t0);
    bp.frequency.exponentialRampToValueAtTime(240, t0 + dur);
    bp.Q.value = 0.95;
    const ng = ctx.createGain();
    this._env(ng, t0, 0.014, dur, 0.125 * intensity);
    n.connect(bp); bp.connect(ng); ng.connect(this.railBus);
    n.start(t0); n.stop(t0 + dur + 0.04);

    // 活塞低沉推送闷音
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(lerp(72, 96, speedNorm), t0);
    o.frequency.exponentialRampToValueAtTime(38, t0 + dur * 0.75);
    const og = ctx.createGain();
    this._env(og, t0, 0.008, dur * 0.78, 0.068 * intensity);
    o.connect(og); og.connect(this.railBus);
    o.start(t0); o.stop(t0 + dur + 0.03);
  }

  // V3 清晰有质感双连轮轨（枕木暖沉响 + 钢轨接缝脆响 + 石拱栈桥共振）
  _railClack(intensity = 0.6, speedNorm = 0.5, onViaduct = false) {
    this.stats.railClack++;
    if (!this.ctx || !this.railBus) return;
    const ctx = this.ctx, now = ctx.currentTime;
    const gap = clamp(0.115 - speedNorm * 0.034, 0.072, 0.118);
    const jitterVol = 0.92 + Math.random() * 0.16;
    const hits = [
      { dt: 0, amp: 1.0, pitch: 1.0 },
      { dt: gap, amp: 0.76, pitch: 1.08 }
    ];
    for (const h of hits) {
      const t0 = now + h.dt;
      const a = intensity * h.amp * jitterVol;

      // 暖低频枕木/桥墩沉响
      const o = ctx.createOscillator();
      o.type = 'sine';
      const f0 = (onViaduct ? 94 : 84) * h.pitch;
      o.frequency.setValueAtTime(f0, t0);
      o.frequency.exponentialRampToValueAtTime(f0 * 0.50, t0 + 0.085);
      const og = ctx.createGain();
      this._env(og, t0, 0.003, onViaduct ? 0.11 : 0.088, (onViaduct ? 0.115 : 0.095) * a);
      o.connect(og); og.connect(this.railBus);
      o.start(t0); o.stop(t0 + 0.13);

      // 清晰金属钢轨接缝瞬态
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = (540 + speedNorm * 280) * h.pitch;
      bp.Q.value = 1.65;
      const ng = ctx.createGain();
      this._env(ng, t0, 0.002, 0.058, 0.082 * a);
      n.connect(bp); bp.connect(ng); ng.connect(this.railBus);
      n.start(t0); n.stop(t0 + 0.085);
    }
  }

  // V3 随车遨游视角专属：柔和轻快的星轨滑行节律微拍
  _starGlide() {
    this.stats.starGlide++;
    if (!this.ctx || !this.railBus) return;
    const ctx = this.ctx, t0 = ctx.currentTime;
    const n = ctx.createBufferSource();
    n.buffer = this.brownBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 380; bp.Q.value = 1.1;
    const ng = ctx.createGain();
    this._env(ng, t0, 0.018, 0.14, 0.055);
    n.connect(bp); bp.connect(ng); ng.connect(this.railBus);
    n.start(t0, Math.random() * 4); n.stop(t0 + 0.18);
  }

  // V3 高空星环全景巡航：列车掠过前景低弧时的轻盈多普勒星风与微铃
  _trainPassBy() {
    this.stats.passBy++;
    if (!this.ctx) return;
    const ctx = this.ctx, t0 = ctx.currentTime;
    const n = ctx.createBufferSource();
    n.buffer = this.brownBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.Q.value = 0.85;
    bp.frequency.setValueAtTime(240, t0);
    bp.frequency.exponentialRampToValueAtTime(760, t0 + 0.95);
    bp.frequency.exponentialRampToValueAtTime(220, t0 + 2.35);
    const ng = ctx.createGain();
    this._env(ng, t0, 0.85, 1.55, 0.095);
    n.connect(bp); bp.connect(ng); ng.connect(this.master); ng.connect(this.rev);
    n.start(t0, Math.random() * 2.5); n.stop(t0 + 2.5);
    // 极轻两颗星轨滑行微铃
    this._box(N(86), t0 + 0.72, 0.022, 1.0);
    this._box(N(93), t0 + 0.98, 0.018, 1.1);
  }

  cardTurn() {
    this.stats.cardTurn++;
    if (!this.ctx) return;
    const ctx = this.ctx, t0 = ctx.currentTime + 0.004;
    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 2350; bp.Q.value = 0.9;
    const ng = ctx.createGain();
    this._env(ng, t0, 0.006, 0.052, 0.024);
    n.connect(bp); bp.connect(ng); ng.connect(this.master);
    n.start(t0); n.stop(t0 + 0.08);
    this._box(N(93), t0 + 0.012, 0.015, 0.28);
  }

  _pad(freq, t0, vol = 0.042, dur = 2.6) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.55);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 820;
    const o1 = ctx.createOscillator(); o1.type = 'sine'; o1.frequency.value = freq;
    const o2 = ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.value = freq * 1.5;
    const g2 = ctx.createGain(); g2.gain.value = 0.32;
    o1.connect(lp); o2.connect(g2); g2.connect(lp);
    lp.connect(g);
    if (this.synthMusicBus) g.connect(this.synthMusicBus);
    else { g.connect(this.master); g.connect(this.rev); }
    o1.start(t0); o2.start(t0);
    o1.stop(t0 + dur + 0.1); o2.stop(t0 + dur + 0.1);
  }

  lift() {
    this.stats.lift++;
    if (!this.ctx) return;
    const ctx = this.ctx, t0 = ctx.currentTime;
    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.Q.value = 1.6;
    bp.frequency.setValueAtTime(320, t0);
    bp.frequency.exponentialRampToValueAtTime(1600, t0 + 1.8);
    const ng = ctx.createGain();
    this._env(ng, t0, 0.45, 1.8, 0.095);
    n.connect(bp); bp.connect(ng); ng.connect(this.master); ng.connect(this.rev);
    n.start(t0); n.stop(t0 + 2.4);
    [N(81), N(86), N(90), N(93)].forEach((f, i) => this._box(f, t0 + 0.18 + i * 0.12, 0.08, 1.8));
  }

  ignite() {
    this.stats.ignite++;
    if (!this.ctx) return;
    const ctx = this.ctx, t0 = ctx.currentTime;
    const arp = [62, 69, 74, 78, 81, 86, 90, 93, 98];
    arp.forEach((m, i) => {
      this._box(N(m), t0 + i * 0.075, 0.12 + (i / arp.length) * 0.05, 3.2);
    });
    const o = ctx.createOscillator();
    o.type = 'sine'; o.frequency.value = N(50);
    const g = ctx.createGain();
    this._env(g, t0, 0.18, 3.6, 0.14);
    o.connect(g); g.connect(this.master); g.connect(this.rev);
    o.start(t0); o.stop(t0 + 3.9);
  }

  chime() {
    this.stats.chime++;
    if (!this.ctx) return;
    const ctx = this.ctx, t0 = ctx.currentTime;
    [N(86), N(90), N(93), N(98)].forEach((f, i) => {
      const t = t0 + i * 0.11;
      const g = ctx.createGain();
      this._env(g, t, 0.004, 3.4, 0.12);
      [[1, 1], [2.76, 0.32], [5.4, 0.14]].forEach(([mul, amp]) => {
        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.value = f * mul;
        const og = ctx.createGain();
        og.gain.value = amp;
        o.connect(og); og.connect(g);
        o.start(t); o.stop(t + 3.6);
      });
      g.connect(this.master); g.connect(this.rev);
    });
  }

  meteor() {
    this.stats.meteor++;
    if (!this.ctx) return;
    const ctx = this.ctx, t0 = ctx.currentTime;
    const notes = [86, 90, 93, 98, 102, 98, 93, 95, 98];
    notes.forEach((m, i) => this._box(N(m), t0 + i * 0.085, 0.11, 2.6));
  }

  wish() {
    this.stats.wish++;
    if (!this.ctx) return;
    const ctx = this.ctx, t0 = ctx.currentTime + 0.04;
    const bells = [[53, 0.0, 0.142], [58, 0.92, 0.118], [65, 1.84, 0.102]];
    bells.forEach(([m, dt, vol]) => {
      const f = N(m), t = t0 + dt;
      [[1, 1.0, 5.4], [2.003, 0.34, 4.0], [2.76, 0.20, 2.8], [4.07, 0.09, 2.1], [5.43, 0.045, 1.4]].forEach(([mul, amp, dur]) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine'; o.frequency.value = f * mul;
        this._env(g, t, 0.006, dur, vol * amp);
        o.connect(g); g.connect(this.master); g.connect(this.rev);
        o.start(t); o.stop(t + dur + 0.1);
      });
    });
    [74, 81, 86, 90, 93, 98, 102].forEach((m, i) => {
      this._box(N(m), t0 + 2.58 + i * 0.105, 0.052 - i * 0.003, 3.0);
    });
  }

  countdownTick(sec = 10) {
    this.stats.countdownTick++;
    if (!this.ctx) return;
    const ctx = this.ctx, t0 = ctx.currentTime + 0.01;
    const urgent = sec <= 3;
    const baseMidi = sec === 1 ? 62 : (urgent ? 57 : 50);
    const f = N(baseMidi);
    const vol = urgent ? 0.145 : 0.105;
    [[1, 1.0, 1.6], [2.002, 0.34, 1.15], [2.756, 0.18, 0.85]].forEach(([mul, amp, dur]) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = f * mul;
      this._env(g, t0, 0.004, dur, vol * amp);
      o.connect(g); g.connect(this.master); g.connect(this.rev);
      o.start(t0); o.stop(t0 + dur + 0.1);
    });
    if (urgent) {
      this._box(N(86 + (3 - sec) * 2), t0 + 0.02, 0.07, 1.2);
    }
  }

  midnightBell() {
    this.stats.midnightBell++;
    if (!this.ctx) return;
    const ctx = this.ctx, t0 = ctx.currentTime + 0.02;
    [[38, 0.18, 6.2], [50, 0.16, 5.8], [62, 0.11, 4.6]].forEach(([midi, vol, baseDur]) => {
      const f = N(midi);
      [[1, 1.0, baseDur], [2.003, 0.38, baseDur * 0.72], [2.758, 0.22, baseDur * 0.50], [4.07, 0.10, baseDur * 0.34]].forEach(([mul, amp, dur]) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine'; o.frequency.value = f * mul;
        this._env(g, t0, 0.008, dur, vol * amp);
        o.connect(g); g.connect(this.master); g.connect(this.rev);
        o.start(t0); o.stop(t0 + dur + 0.12);
      });
    });
    [62, 66, 69, 74, 78, 81, 86, 90, 93, 98].forEach((m, i) => {
      this._box(N(m), t0 + 0.25 + i * 0.085, 0.095, 3.4);
    });
  }

  pop(delay = 0, scale = 1) {
    this.stats.pop++;
    if (!this.ctx) return;
    const ctx = this.ctx, t0 = ctx.currentTime + Math.max(0, Math.min(0.45, delay));
    const sk = Math.max(0.6, Math.min(1.5, scale));
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(72 * (1.12 - sk * 0.12), t0);
    sub.frequency.exponentialRampToValueAtTime(26, t0 + 0.55);
    const subG = ctx.createGain();
    this._env(subG, t0, 0.008, 0.62, 0.26 * sk);
    sub.connect(subG); subG.connect(this.master);
    sub.start(t0); sub.stop(t0 + 0.68);

    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuf;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2400, t0);
    lp.frequency.exponentialRampToValueAtTime(240, t0 + 0.62);
    const g = ctx.createGain();
    this._env(g, t0, 0.006, 0.65, 0.13 * sk);
    n.connect(lp); lp.connect(g); g.connect(this.master); g.connect(this.rev);
    n.start(t0); n.stop(t0 + 0.78);

    for (let k = 0; k < 6; k++) {
      const td = t0 + 0.22 + k * 0.095 + Math.random() * 0.06;
      const cn = ctx.createBufferSource();
      cn.buffer = this.noiseBuf;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass'; hp.frequency.value = 3400;
      const cg = ctx.createGain();
      this._env(cg, td, 0.002, 0.055, 0.042 * sk);
      cn.connect(hp); hp.connect(cg); cg.connect(this.master);
      cn.start(td); cn.stop(td + 0.08);
    }
  }

  getState() {
    return {
      ctxState: this.ctx ? this.ctx.state : 'idle',
      muted: this.muted,
      musicOn: this.musicOn,
      bgmMode: this.musicCfg.mode,
      bgmName: this.musicCfg.name,
      bgmVolume: Number(this.musicCfg.volume.toFixed(2)),
      bgmPlayingKind: this.bgmPlayingKind,
      hasDefaultBgm: this.hasDefaultBgm(),
      musicDuckTarget: Number(this.musicDuckTarget.toFixed(3)),
      windGain: Number(this.curWindGain.toFixed(4)),
      windFreq: Math.round(this.curWindFreq),
      followGain: Number(this.curFollowGain.toFixed(4)),
      railAmt: Number(this.curRailAmt.toFixed(4)),
      chugAmt: Number(this.curChugAmt.toFixed(4)),
      stats: { ...this.stats }
    };
  }
}
