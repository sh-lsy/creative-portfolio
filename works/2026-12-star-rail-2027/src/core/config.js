// 礼盒配置 (含双色调光珠配色参数与背景音乐配置)
export const DEFAULT_CONFIG = {
  recipient: '亲爱的你',
  ticketNote: '愿这一年的风雪，都成为奔向星辰的序章。',
  blessing: '2027，愿你所行皆坦途，所望皆星海。',
  style: {
    blueHue: 0.56,
    pinkHue: 0.89,
    glowBrightness: 1.0
  },
  music: {
    mode: 'default', // 'default' | 'custom'
    name: 'Winter Starlight Express（默认电影原声）',
    src: '',
    volume: 0.85
  },
  photos: [
    { gen: 'lamp', date: '2026.01.18', title: '初雪夜灯', note: '那天路灯下的第一场雪，你说想把它一直存起来。' },
    { gen: 'market', date: '2026.12.24', title: '圣诞集市', note: '热红酒的香气里，我们把愿望挂上了最高的那棵树。' },
    { gen: 'cocoa', date: '2026.02.14', title: '围炉热可可', note: '窗外风雪很大，屋里的可可很烫，时间很慢。' },
    { gen: 'walk', date: '2026.11.09', title: '雪中漫步', note: '脚印一直延伸到看不见的地方，我们没有回头。' },
    { gen: 'firework', date: '2026.12.31', title: '跨年烟火', note: '倒数结束的那一刻，所有人都在欢呼。' },
    { gen: 'aurora', date: '2026.12.07', title: '星夜极光', note: '我们说好，2027 也要一起去看一次极光。' }
  ]
};

export function loadConfig() {
  try {
    const node = document.getElementById('gift-data');
    const raw = node ? node.textContent.trim() : '';
    if (!raw || raw.startsWith('/*')) return JSON.parse(JSON.stringify(DEFAULT_CONFIG));
    const cfg = JSON.parse(raw);
    if (!cfg || !Array.isArray(cfg.photos) || cfg.photos.length < 6) {
      return JSON.parse(JSON.stringify(DEFAULT_CONFIG));
    }
    cfg.photos = cfg.photos.slice(0, 18);
    cfg.recipient = cfg.recipient || DEFAULT_CONFIG.recipient;
    cfg.ticketNote = cfg.ticketNote || DEFAULT_CONFIG.ticketNote;
    cfg.blessing = cfg.blessing || DEFAULT_CONFIG.blessing;
    cfg.style = Object.assign({}, DEFAULT_CONFIG.style, cfg.style || {});
    cfg.music = Object.assign({}, DEFAULT_CONFIG.music, cfg.music || {});
    const v = Number(cfg.music.volume);
    cfg.music.volume = Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : DEFAULT_CONFIG.music.volume;
    if (cfg.music.mode !== 'custom' || !cfg.music.src) {
      cfg.music.mode = 'default';
      cfg.music.src = '';
    }
    return cfg;
  } catch (e) {
    return JSON.parse(JSON.stringify(DEFAULT_CONFIG));
  }
}
