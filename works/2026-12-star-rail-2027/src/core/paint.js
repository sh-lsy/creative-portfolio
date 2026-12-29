// 程序化绘制：默认"记忆"插画 + 卡片贴图
import { rand, pick, clamp } from './util.js';

const TAU = Math.PI * 2;

function bokeh(c, x, y, r, col, a) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, col.replace('A', String(a)));
  g.addColorStop(0.72, col.replace('A', String(a * 0.72)));
  g.addColorStop(1, col.replace('A', '0'));
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
}

function snowfall(c, w, h, n, seed = 1) {
  let s = seed * 9973;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < n; i++) {
    const x = rnd() * w, y = rnd() * h, r = 0.8 + rnd() * 2.6;
    c.fillStyle = `rgba(240,247,255,${0.18 + rnd() * 0.5})`;
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.fill();
  }
}

function grain(c, w, h, amt = 0.05) {
  const id = c.getImageData(0, 0, w, h);
  const d = id.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * 255 * amt;
    d[i] = clamp(d[i] + n, 0, 255);
    d[i + 1] = clamp(d[i + 1] + n, 0, 255);
    d[i + 2] = clamp(d[i + 2] + n, 0, 255);
  }
  c.putImageData(id, 0, 0);
}

function vignette(c, w, h, s = 0.62) {
  const g = c.createRadialGradient(w / 2, h * 0.48, h * 0.18, w / 2, h / 2, h * 0.95);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, `rgba(4,7,14,${s})`);
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
}

const PAINTERS = {
  // 初雪夜灯：欧式鹅卵石雪巷、铁艺六角煤气街灯、覆雪尖顶与金色雪地倒影
  lamp(c, w, h) {
    const g = c.createLinearGradient(0, 0, 0, h * 0.72);
    g.addColorStop(0, '#080e1f'); g.addColorStop(0.5, '#152342'); g.addColorStop(1, '#26385e');
    c.fillStyle = g; c.fillRect(0, 0, w, h);

    // 远景教堂钟塔与欧式陡顶雪屋群
    c.fillStyle = '#0e172c';
    c.beginPath();
    c.moveTo(w * 0.24, h * 0.66); c.lineTo(w * 0.24, h * 0.36); c.lineTo(w * 0.28, h * 0.20);
    c.lineTo(w * 0.32, h * 0.36); c.lineTo(w * 0.32, h * 0.66); c.fill();
    for (let i = 0; i < 8; i++) {
      const x = i * w * 0.13 - 12, bw = w * 0.14, bh = h * (0.18 + ((i * 29) % 9) * 0.018);
      const top = h * 0.67 - bh;
      c.fillStyle = i % 2 ? '#101a30' : '#0c1426';
      c.fillRect(x, top, bw, bh);
      // 覆雪屋脊
      c.fillStyle = '#7e9bc9';
      c.beginPath(); c.moveTo(x - 6, top + 2); c.lineTo(x + bw * 0.5, top - h * 0.075); c.lineTo(x + bw + 6, top + 2); c.closePath(); c.fill();
      c.fillStyle = '#142038';
      c.beginPath(); c.moveTo(x - 3, top + 5); c.lineTo(x + bw * 0.5, top - h * 0.062); c.lineTo(x + bw + 3, top + 5); c.closePath(); c.fill();
      // 暖光格窗
      for (let r = 0; r < 2; r++) {
        for (let k = 0; k < 2; k++) {
          if ((i + r + k) % 3 === 0) continue;
          const wx = x + bw * (0.22 + k * 0.36), wy = top + h * (0.04 + r * 0.065);
          bokeh(c, wx + 4, wy + 5, w * 0.035, 'rgba(255,204,132,A)', 0.28);
          c.fillStyle = 'rgba(255,222,162,0.82)';
          c.fillRect(wx, wy, w * 0.018, h * 0.030);
        }
      }
    }

    // 左侧覆雪云杉剪影
    for (let t = 0; t < 4; t++) {
      const tx = w * 0.09, ty = h * (0.34 + t * 0.075), tw = w * (0.07 + t * 0.035);
      c.fillStyle = '#0d1a2d';
      c.beginPath(); c.moveTo(tx, ty - h * 0.07); c.lineTo(tx - tw, ty + h * 0.04); c.lineTo(tx + tw, ty + h * 0.04); c.fill();
      c.strokeStyle = 'rgba(206,228,255,0.55)'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(tx - tw * 0.85, ty + h * 0.035); c.quadraticCurveTo(tx, ty + h * 0.01, tx + tw * 0.85, ty + h * 0.035); c.stroke();
    }

    // 覆雪街道与金色倒影径
    const sg = c.createLinearGradient(0, h * 0.66, 0, h);
    sg.addColorStop(0, '#2e3f64'); sg.addColorStop(0.5, '#22304e'); sg.addColorStop(1, '#131b30');
    c.fillStyle = sg; c.fillRect(0, h * 0.66, w, h * 0.34);

    // 维多利亚古典六角街灯
    const lx = w * 0.66, ly = h * 0.30;
    bokeh(c, lx, ly + h * 0.03, w * 0.34, 'rgba(255,204,132,A)', 0.46);
    bokeh(c, lx, ly + h * 0.03, w * 0.14, 'rgba(255,234,190,A)', 0.72);
    // 向下投射的柔和暖光锥
    const cg = c.createLinearGradient(0, ly + h * 0.06, 0, h * 0.96);
    cg.addColorStop(0, 'rgba(255,220,156,0.24)'); cg.addColorStop(1, 'rgba(255,196,120,0)');
    c.fillStyle = cg;
    c.beginPath(); c.moveTo(lx - w * 0.03, ly + h * 0.06); c.lineTo(lx + w * 0.03, ly + h * 0.06);
    c.lineTo(lx + w * 0.26, h * 0.96); c.lineTo(lx - w * 0.26, h * 0.96); c.closePath(); c.fill();

    // 灯柱与雕花底座
    c.strokeStyle = '#090e1a'; c.lineWidth = w * 0.015; c.lineCap = 'round';
    c.beginPath(); c.moveTo(lx, h * 0.90); c.lineTo(lx, ly + h * 0.09); c.stroke();
    c.fillStyle = '#090e1a';
    c.fillRect(lx - w * 0.024, h * 0.86, w * 0.048, h * 0.05);
    // 六角玻璃灯笼头 + 积雪帽
    c.fillStyle = '#fff5dc';
    c.beginPath();
    c.moveTo(lx - w * 0.028, ly + h * 0.01); c.lineTo(lx + w * 0.028, ly + h * 0.01);
    c.lineTo(lx + w * 0.020, ly + h * 0.085); c.lineTo(lx - w * 0.020, ly + h * 0.085); c.closePath(); c.fill();
    c.strokeStyle = '#151c2e'; c.lineWidth = 2.2; c.stroke();
    c.fillStyle = '#0b1020';
    c.beginPath(); c.moveTo(lx - w * 0.038, ly + h * 0.01); c.lineTo(lx, ly - h * 0.035); c.lineTo(lx + w * 0.038, ly + h * 0.01); c.closePath(); c.fill();
    c.fillStyle = '#dcebff';
    c.beginPath(); c.ellipse(lx, ly - h * 0.004, w * 0.032, h * 0.010, 0, Math.PI, TAU); c.fill();

    // 雪面碎金光斑
    for (let i = 0; i < 10; i++) {
      const ry = h * (0.72 + i * 0.024);
      bokeh(c, lx + (Math.sin(i * 2.3) * w * 0.04), ry, w * (0.04 + i * 0.012), 'rgba(255,212,144,A)', 0.16);
    }
    snowfall(c, w, h, 165, 3);
    vignette(c, w, h, 0.56);
  },

  // 圣诞集市：广场中央璀璨圣诞星树、木屋摊位暖棚与漫天彩灯串
  market(c, w, h) {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#080e1e'); g.addColorStop(0.52, '#17233f'); g.addColorStop(1, '#292746');
    c.fillStyle = g; c.fillRect(0, 0, w, h);

    // 广场中心高耸覆雪圣诞树
    const tx = w * 0.50, ty = h * 0.20;
    bokeh(c, tx, ty + h * 0.22, w * 0.32, 'rgba(255,208,136,A)', 0.28);
    for (let k = 0; k < 5; k++) {
      const cy = ty + k * h * 0.082, rw = w * (0.045 + k * 0.034);
      c.fillStyle = '#102636';
      c.beginPath(); c.moveTo(tx, cy - h * 0.05); c.lineTo(tx - rw, cy + h * 0.06); c.lineTo(tx + rw, cy + h * 0.06); c.fill();
      for (let b = 0; b < 4 + k; b++) {
        const bx = tx - rw * 0.7 + (b / (3 + k)) * rw * 1.4;
        bokeh(c, bx, cy + h * 0.03, w * 0.022, b % 3 === 0 ? 'rgba(255,140,170,A)' : 'rgba(255,226,160,A)', 0.85);
      }
    }
    bokeh(c, tx, ty - h * 0.04, w * 0.065, 'rgba(255,244,196,A)', 0.95);

    // 两侧童话覆雪木摊位
    for (const i of [0, 1, 2, 3]) {
      const x = i < 2 ? w * (0.04 + i * 0.21) : w * (0.55 + (i - 2) * 0.21);
      const bw = w * 0.19, top = h * (0.48 + (i % 2) * 0.025);
      c.fillStyle = '#181e33'; c.fillRect(x, top, bw, h * 0.28);
      bokeh(c, x + bw / 2, top + h * 0.11, bw * 0.85, 'rgba(255,198,124,A)', 0.48);
      c.fillStyle = 'rgba(255,224,166,0.82)'; c.fillRect(x + bw * 0.13, top + h * 0.06, bw * 0.74, h * 0.12);
      // 红白/蓝金条纹遮阳檐 + 厚积雪屋顶
      c.fillStyle = i % 2 ? '#58293c' : '#243b5c';
      c.beginPath(); c.moveTo(x - w * 0.02, top + 2); c.lineTo(x + bw / 2, top - h * 0.085); c.lineTo(x + bw + w * 0.02, top + 2); c.fill();
      c.strokeStyle = '#d8e8ff'; c.lineWidth = 4.5; c.lineCap = 'round';
      c.beginPath(); c.moveTo(x - w * 0.018, top); c.lineTo(x + bw / 2, top - h * 0.085); c.lineTo(x + bw + w * 0.018, top); c.stroke();
    }

    // 悬链彩灯花环
    for (let k = 0; k < 3; k++) {
      const y0 = h * (0.12 + k * 0.068);
      for (let i = 0; i <= 24; i++) {
        const t = i / 24, x = w * t, y = y0 + Math.sin(t * Math.PI) * h * 0.065;
        bokeh(c, x, y, w * 0.026, `rgba(${pick(['255,214,148', '255,176,204', '176,226,255'])},A)`, 0.82);
      }
    }

    // 雪地广场暖反光与围巾旅人剪影
    const sg = c.createLinearGradient(0, h * 0.76, 0, h);
    sg.addColorStop(0, '#3a466b'); sg.addColorStop(1, '#171d32');
    c.fillStyle = sg; c.fillRect(0, h * 0.76, w, h * 0.24);
    bokeh(c, w * 0.5, h * 0.84, w * 0.52, 'rgba(255,204,136,A)', 0.24);
    for (let i = 0; i < 6; i++) {
      const x = w * (0.13 + i * 0.145), y = h * (0.88 + (i % 2) * 0.03), s = h * (0.095 + (i % 3) * 0.01);
      c.fillStyle = '#0c1222';
      c.beginPath(); c.arc(x, y - s * 1.38, s * 0.23, 0, TAU); c.fill();
      c.beginPath(); c.moveTo(x - s * 0.34, y); c.lineTo(x - s * 0.24, y - s * 1.12); c.lineTo(x + s * 0.24, y - s * 1.12); c.lineTo(x + s * 0.34, y); c.fill();
    }
    snowfall(c, w, h, 130, 7);
    vignette(c, w, h, 0.54);
  },

  // 围炉热可可：冰花木格窗外新月雪松、窗台烛火与肉桂棉花糖热可可
  cocoa(c, w, h) {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#1e1622'); g.addColorStop(1, '#362528');
    c.fillStyle = g; c.fillRect(0, 0, w, h);

    // 窗外冬夜新月与覆雪松林
    c.save();
    roundRect(c, w * 0.09, h * 0.07, w * 0.82, h * 0.52, 8); c.clip();
    const wg = c.createLinearGradient(0, h * 0.07, 0, h * 0.59);
    wg.addColorStop(0, '#091126'); wg.addColorStop(0.6, '#17294c'); wg.addColorStop(1, '#2f4570');
    c.fillStyle = wg; c.fillRect(0, 0, w, h);
    // 窗外峨眉新月
    bokeh(c, w * 0.72, h * 0.20, w * 0.14, 'rgba(210,235,255,A)', 0.35);
    c.fillStyle = '#fff8e8'; c.beginPath(); c.arc(w * 0.72, h * 0.20, w * 0.042, 0, TAU); c.fill();
    c.fillStyle = '#11203e'; c.beginPath(); c.arc(w * 0.736, h * 0.192, w * 0.038, 0, TAU); c.fill();
    for (let i = 0; i < 8; i++) {
      const x = w * (0.08 + i * 0.115), s = h * (0.14 + ((i * 23) % 6) * 0.018);
      c.fillStyle = '#0c162b';
      c.beginPath(); c.moveTo(x, h * 0.60); c.lineTo(x + s * 0.38, h * 0.60 - s * 1.55); c.lineTo(x + s * 0.76, h * 0.60); c.fill();
    }
    snowfall(c, w, h * 0.60, 120, 11);
    // 窗角冰霜柔光
    bokeh(c, w * 0.12, h * 0.56, w * 0.18, 'rgba(210,236,255,A)', 0.22);
    bokeh(c, w * 0.88, h * 0.56, w * 0.18, 'rgba(210,236,255,A)', 0.22);
    c.restore();

    // 十字胡桃木窗棂
    c.strokeStyle = 'rgba(244,214,164,0.52)'; c.lineWidth = w * 0.014;
    roundRect(c, w * 0.09, h * 0.07, w * 0.82, h * 0.52, 8); c.stroke();
    c.beginPath(); c.moveTo(w * 0.5, h * 0.07); c.lineTo(w * 0.5, h * 0.59);
    c.moveTo(w * 0.09, h * 0.34); c.lineTo(w * 0.91, h * 0.34); c.stroke();

    // 橡木窗台与小烛台
    const sg = c.createLinearGradient(0, h * 0.59, 0, h);
    sg.addColorStop(0, '#523b34'); sg.addColorStop(1, '#1b1315');
    c.fillStyle = sg; c.fillRect(0, h * 0.59, w, h * 0.41);
    bokeh(c, w * 0.22, h * 0.68, w * 0.18, 'rgba(255,196,116,A)', 0.48);
    c.fillStyle = '#f5ead8'; c.fillRect(w * 0.195, h * 0.70, w * 0.05, h * 0.09);
    bokeh(c, w * 0.22, h * 0.68, w * 0.032, 'rgba(255,244,196,A)', 0.98);

    // 陶瓷热可可杯 + 奶油顶 + 肉桂棒
    const cx = w * 0.54, cy = h * 0.78, cw = w * 0.28, ch = h * 0.19;
    bokeh(c, cx, cy, w * 0.38, 'rgba(255,204,136,A)', 0.32);
    c.fillStyle = 'rgba(12,8,10,0.45)'; c.beginPath(); c.ellipse(cx, cy + ch * 0.56, cw * 0.52, ch * 0.13, 0, 0, TAU); c.fill();
    c.strokeStyle = '#f5ece0'; c.lineWidth = w * 0.024;
    c.beginPath(); c.arc(cx + cw * 0.48, cy + ch * 0.02, ch * 0.28, -1.2, 1.2); c.stroke();
    c.fillStyle = '#f6eee2';
    c.beginPath();
    c.moveTo(cx - cw / 2, cy - ch / 2); c.lineTo(cx + cw / 2, cy - ch / 2);
    c.quadraticCurveTo(cx + cw * 0.46, cy + ch * 0.52, cx + cw * 0.30, cy + ch * 0.52);
    c.lineTo(cx - cw * 0.30, cy + ch * 0.52);
    c.quadraticCurveTo(cx - cw * 0.46, cy + ch * 0.52, cx - cw / 2, cy - ch / 2); c.fill();
    // 金边杯口与热可可+棉花糖+肉桂棒
    c.fillStyle = '#5c3120'; c.beginPath(); c.ellipse(cx, cy - ch * 0.48, cw * 0.45, ch * 0.12, 0, 0, TAU); c.fill();
    c.strokeStyle = '#8b4c2b'; c.lineWidth = w * 0.018; c.lineCap = 'round';
    c.beginPath(); c.moveTo(cx + cw * 0.12, cy - ch * 0.48); c.lineTo(cx + cw * 0.30, cy - ch * 0.82); c.stroke();
    c.fillStyle = '#fff9f0';
    for (let i = 0; i < 5; i++) {
      c.beginPath(); c.arc(cx - cw * 0.20 + i * cw * 0.085, cy - ch * 0.49 - (i === 2 ? 3 : 0), cw * 0.065, 0, TAU); c.fill();
    }
    for (let i = 0; i < 3; i++) {
      c.strokeStyle = `rgba(255,246,232,${0.20 + i * 0.05})`; c.lineWidth = w * 0.014;
      c.beginPath();
      const x0 = cx - cw * 0.18 + i * cw * 0.18;
      c.moveTo(x0, cy - ch * 0.68);
      c.bezierCurveTo(x0 - w * 0.045, cy - ch * 1.15, x0 + w * 0.045, cy - ch * 1.6, x0, cy - ch * 2.1);
      c.stroke();
    }
    vignette(c, w, h, 0.48);
  },

  // 雪中漫步：银河新月雪山、提灯双人漫步与蜿蜒金光雪径
  walk(c, w, h) {
    const g = c.createLinearGradient(0, 0, 0, h * 0.65);
    g.addColorStop(0, '#070c1c'); g.addColorStop(0.5, '#16264a'); g.addColorStop(1, '#314874');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    // 淡淡斜向银河柔带
    bokeh(c, w * 0.32, h * 0.18, w * 0.35, 'rgba(156,204,255,A)', 0.16);
    bokeh(c, w * 0.56, h * 0.28, w * 0.32, 'rgba(236,178,226,A)', 0.14);
    bokeh(c, w * 0.76, h * 0.18, w * 0.15, 'rgba(235,245,255,A)', 0.48);
    c.fillStyle = '#fff9eb'; c.beginPath(); c.arc(w * 0.76, h * 0.18, w * 0.036, 0, TAU); c.fill();
    c.fillStyle = '#132242'; c.beginPath(); c.arc(w * 0.774, h * 0.173, w * 0.032, 0, TAU); c.fill();
    for (let i = 0; i < 65; i++) bokeh(c, rand(w), rand(h * 0.48), rand(0.8, 2.2), 'rgba(240,247,255,A)', rand(0.35, 0.9));

    // 覆雪阿尔卑斯远山
    c.fillStyle = '#182644';
    c.beginPath(); c.moveTo(0, h * 0.60);
    for (let x = 0; x <= w; x += 12) c.lineTo(x, h * 0.58 - Math.abs(Math.sin(x / w * 3.8 + 0.4)) * h * 0.12 - Math.sin(x / w * 11) * h * 0.02);
    c.lineTo(w, h); c.lineTo(0, h); c.fill();

    // 雪坡与脚印小径
    const sg = c.createLinearGradient(0, h * 0.58, 0, h);
    sg.addColorStop(0, '#495d86'); sg.addColorStop(1, '#1d2740');
    c.fillStyle = sg; c.fillRect(0, h * 0.58, w, h * 0.42);
    bokeh(c, w * 0.74, h * 0.62, w * 0.36, 'rgba(204,228,255,A)', 0.22);

    c.fillStyle = 'rgba(14,20,36,0.46)';
    for (let i = 0; i < 14; i++) {
      const t = i / 13, x = w * (0.84 - t * 0.44), y = h * (0.95 - t * 0.19);
      c.beginPath(); c.ellipse(x + (i % 2) * 9, y, w * 0.014, h * 0.008, 0, 0, TAU); c.fill();
    }

    // 提着暖金风灯并肩前行的双人剪影
    bokeh(c, w * 0.33, h * 0.73, w * 0.20, 'rgba(255,206,136,A)', 0.38);
    const drawPerson = (x, y, s, col, scarfCol) => {
      c.fillStyle = col;
      c.beginPath(); c.arc(x, y - s * 1.48, s * 0.25, 0, TAU); c.fill();
      c.beginPath(); c.moveTo(x - s * 0.40, y); c.lineTo(x - s * 0.28, y - s * 1.24);
      c.lineTo(x + s * 0.28, y - s * 1.24); c.lineTo(x + s * 0.40, y); c.fill();
      c.fillStyle = scarfCol;
      c.fillRect(x - s * 0.30, y - s * 1.30, s * 0.60, s * 0.13);
    };
    drawPerson(w * 0.37, h * 0.79, h * 0.15, '#0e1628', '#e69b7e');
    drawPerson(w * 0.455, h * 0.805, h * 0.136, '#152038', '#f2d096');
    bokeh(c, w * 0.32, h * 0.73, w * 0.032, 'rgba(255,244,204,A)', 0.96);
    snowfall(c, w, h, 155, 5);
    vignette(c, w, h, 0.54);
  },

  // 跨年烟花：雪港石桥倒影与三重垂柳金粉冰蓝礼花
  firework(c, w, h) {
    const g = c.createLinearGradient(0, 0, 0, h * 0.74);
    g.addColorStop(0, '#060a18'); g.addColorStop(0.55, '#141d3c'); g.addColorStop(1, '#2b254a');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 65; i++) bokeh(c, rand(w), rand(h * 0.56), rand(0.7, 1.9), 'rgba(240,247,255,A)', rand(0.28, 0.85));

    const burst = (x, y, r, col, n) => {
      bokeh(c, x, y, r * 1.15, col, 0.22);
      bokeh(c, x, y, r * 0.25, 'rgba(255,250,238,A)', 0.75);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + (i % 2) * 0.04, rr = r * (0.58 + ((i * 37) % 10) / 22);
        const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr * 0.94 + rr * rr * 0.0011;
        c.strokeStyle = col.replace('A', String(0.35 + (i % 3) * 0.15));
        c.lineWidth = 1.8; c.lineCap = 'round';
        c.beginPath();
        c.moveTo(x + Math.cos(a) * rr * 0.22, y + Math.sin(a) * rr * 0.22);
        c.quadraticCurveTo(x + Math.cos(a) * rr * 0.65, y + Math.sin(a) * rr * 0.62, px, py);
        c.stroke();
        bokeh(c, px, py, 5.2, col, 0.92);
      }
    };
    burst(w * 0.30, h * 0.27, w * 0.21, 'rgba(255,216,144,A)', 44);
    burst(w * 0.70, h * 0.22, w * 0.17, 'rgba(166,224,255,A)', 38);
    burst(w * 0.52, h * 0.40, w * 0.13, 'rgba(248,178,224,A)', 32);

    // 港湾湖面与绚丽波光倒影
    const wg = c.createLinearGradient(0, h * 0.74, 0, h);
    wg.addColorStop(0, '#182242'); wg.addColorStop(1, '#080c1a');
    c.fillStyle = wg; c.fillRect(0, h * 0.74, w, h * 0.26);
    for (let i = 0; i < 14; i++) {
      const ry = h * (0.76 + i * 0.016);
      bokeh(c, w * 0.30 + Math.sin(i * 2) * 8, ry, w * 0.08, 'rgba(255,212,140,A)', 0.12);
      bokeh(c, w * 0.70 + Math.cos(i * 2) * 8, ry, w * 0.07, 'rgba(166,224,255,A)', 0.10);
      bokeh(c, w * 0.52, ry, w * 0.06, 'rgba(248,178,224,A)', 0.09);
    }

    // 岸边欧式尖塔与石拱桥剪影
    c.fillStyle = '#0a0f1f';
    c.fillRect(0, h * 0.71, w, h * 0.04);
    for (let i = 0; i < 12; i++) {
      const bx = i * w / 12, bw = w * 0.085, bh = h * (0.07 + ((i * 19) % 7) * 0.018);
      c.fillRect(bx, h * 0.74 - bh, bw, bh);
      if (i === 3 || i === 8) {
        c.beginPath(); c.moveTo(bx + bw * 0.2, h * 0.74 - bh); c.lineTo(bx + bw * 0.5, h * 0.74 - bh - h * 0.08); c.lineTo(bx + bw * 0.8, h * 0.74 - bh); c.fill();
      }
    }
    c.fillStyle = 'rgba(255,214,148,0.75)';
    for (let i = 0; i < 18; i++) c.fillRect(w * (0.04 + i * 0.053), h * 0.705 - (i % 3) * 10, 4, 5);
    vignette(c, w, h, 0.52);
  },

  // 星夜极光：冰湖镜面极光竖帘、覆雪松岸与暖灯木屋
  aurora(c, w, h) {
    const g = c.createLinearGradient(0, 0, 0, h * 0.66);
    g.addColorStop(0, '#050a17'); g.addColorStop(0.55, '#10213e'); g.addColorStop(1, '#1c3458');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 85; i++) bokeh(c, rand(w), rand(h * 0.58), rand(0.7, 2.0), 'rgba(240,247,255,A)', rand(0.32, 0.9));

    // 多重丝绸竖帘极光
    for (let b = 0; b < 3; b++) {
      for (let i = 0; i < 76; i++) {
        const t = i / 75, x = w * t;
        const y = h * (0.14 + b * 0.085) + Math.sin(t * 4.8 + b * 1.6) * h * 0.068 + Math.sin(t * 12 + b) * h * 0.018;
        const col = b === 1 ? 'rgba(238,162,224,A)' : (b === 2 ? 'rgba(138,188,255,A)' : 'rgba(98,238,224,A)');
        const rayH = h * (0.18 + 0.08 * Math.sin(t * 19 + b * 3));
        const gg = c.createLinearGradient(0, y - h * 0.04, 0, y + rayH);
        gg.addColorStop(0, 'rgba(0,0,0,0)');
        gg.addColorStop(0.28, col.replace('A', '0.24'));
        gg.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = gg;
        c.fillRect(x - w * 0.018, y - h * 0.04, w * 0.036, rayH + h * 0.04);
      }
    }

    // 远岸冰川雪山
    c.fillStyle = '#0e1930';
    c.beginPath(); c.moveTo(0, h * 0.65);
    for (let x = 0; x <= w; x += 10) c.lineTo(x, h * 0.65 - Math.abs(Math.sin(x / w * 4.1 + 0.3)) * h * 0.13 - Math.sin(x / w * 16) * h * 0.012);
    c.lineTo(w, h); c.lineTo(0, h); c.fill();

    // 冰湖镜面极光倒影
    const lg = c.createLinearGradient(0, h * 0.65, 0, h);
    lg.addColorStop(0, '#1a3350'); lg.addColorStop(0.5, '#12243c'); lg.addColorStop(1, '#091120');
    c.fillStyle = lg; c.fillRect(0, h * 0.65, w, h * 0.35);
    bokeh(c, w * 0.38, h * 0.76, w * 0.38, 'rgba(98,238,224,A)', 0.18);
    bokeh(c, w * 0.66, h * 0.78, w * 0.34, 'rgba(238,162,224,A)', 0.15);

    // 湖畔覆雪暖窗小木屋 + 门前暖灯倒影
    const hx = w * 0.24, hy = h * 0.68;
    bokeh(c, hx + w * 0.06, hy - h * 0.03, w * 0.16, 'rgba(255,204,132,A)', 0.42);
    bokeh(c, hx + w * 0.06, hy + h * 0.09, w * 0.10, 'rgba(255,204,132,A)', 0.25);
    c.fillStyle = '#131b2e'; c.fillRect(hx, hy - h * 0.065, w * 0.13, h * 0.065);
    c.fillStyle = '#d4e6ff';
    c.beginPath(); c.moveTo(hx - w * 0.016, hy - h * 0.062); c.lineTo(hx + w * 0.065, hy - h * 0.125); c.lineTo(hx + w * 0.146, hy - h * 0.062); c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,222,156,0.96)';
    c.fillRect(hx + w * 0.030, hy - h * 0.044, w * 0.024, h * 0.024);
    c.fillRect(hx + w * 0.074, hy - h * 0.044, w * 0.024, h * 0.024);

    snowfall(c, w, h, 65, 9);
    vignette(c, w, h, 0.48);
  }
};

export const GEN_KINDS = ['lamp', 'market', 'cocoa', 'walk', 'firework', 'aurora'];

export function paintMemory(kind, w = 640, h = 560) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const c = cv.getContext('2d');
  (PAINTERS[kind] || PAINTERS.lamp)(c, w, h);
  grain(c, w, h, 0.035);
  return cv;
}

// ---------------------------------------------------------------------------
// 卡片贴图 (拍立得 / 票根风格, 暗金半透明画框)
// ---------------------------------------------------------------------------
export const CARD_W = 720, CARD_H = 860;
export const CARD_SCALE = 0.84;
const PAD = 40, PHOTO_H = 560;

function roundRect(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function coverDraw(c, src, x, y, w, h) {
  const sw = src.width, sh = src.height;
  const sr = sw / sh, dr = w / h;
  let cw = sw, ch = sh, ox = 0, oy = 0;
  if (sr > dr) { cw = sh * dr; ox = (sw - cw) / 2; }
  else { ch = sw / dr; oy = (sh - ch) / 2; }
  c.drawImage(src, ox, oy, cw, ch, x, y, w, h);
}

export function buildCardCanvas(drawable, photo, index, total) {
  const cv = document.createElement('canvas');
  cv.width = Math.round(CARD_W * CARD_SCALE);
  cv.height = Math.round(CARD_H * CARD_SCALE);
  const c = cv.getContext('2d');
  c.scale(CARD_SCALE, CARD_SCALE);

  // 画框底 (柔和哑光珍珠白 → 浅香槟, 不刺眼发白)
  roundRect(c, 2, 2, CARD_W - 4, CARD_H - 4, 22);
  const g = c.createLinearGradient(0, 0, 0, CARD_H);
  g.addColorStop(0, 'rgba(244,241,234,0.94)');
  g.addColorStop(0.55, 'rgba(236,229,216,0.94)');
  g.addColorStop(1, 'rgba(226,215,196,0.94)');
  c.fillStyle = g;
  c.fill();

  // 照片
  const px = PAD, py = PAD, pw = CARD_W - PAD * 2;
  c.save();
  roundRect(c, px, py, pw, PHOTO_H, 10);
  c.clip();
  c.fillStyle = '#0a0e1a';
  c.fillRect(px, py, pw, PHOTO_H);
  coverDraw(c, drawable, px, py, pw, PHOTO_H);
  // 极轻的边缘柔化, 保持照片色彩通透真实
  const vg = c.createRadialGradient(CARD_W / 2, py + PHOTO_H / 2, PHOTO_H * 0.42, CARD_W / 2, py + PHOTO_H / 2, PHOTO_H * 0.98);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(4,6,12,0.10)');
  c.fillStyle = vg;
  c.fillRect(px, py, pw, PHOTO_H);
  c.restore();

  // 照片香槟金边
  c.strokeStyle = 'rgba(198,154,96,0.85)';
  c.lineWidth = 2.5;
  roundRect(c, px, py, pw, PHOTO_H, 10);
  c.stroke();

  // 外框细线
  c.strokeStyle = 'rgba(206,166,110,0.72)';
  c.lineWidth = 2;
  roundRect(c, 12, 12, CARD_W - 24, CARD_H - 24, 16);
  c.stroke();
  c.strokeStyle = 'rgba(255,253,248,0.92)';
  c.lineWidth = 1.5;
  roundRect(c, 2.5, 2.5, CARD_W - 5, CARD_H - 5, 21);
  c.stroke();

  // 文字
  const baseY = PAD + PHOTO_H + 58;
  c.textAlign = 'center';
  c.fillStyle = 'rgba(122,92,48,0.98)';
  c.font = '500 26px "Georgia","Times New Roman",serif';
  const date = (photo.date || '').split('').join(' ');
  c.fillText(date, CARD_W / 2, baseY);

  c.fillStyle = 'rgba(34,42,66,0.98)';
  c.font = '600 40px "Songti SC","STSong","SimSun","Noto Serif SC",serif';
  let title = photo.title || '';
  while (c.measureText(title).width > CARD_W - PAD * 2 - 40 && title.length > 2) title = title.slice(0, -1);
  c.fillText(title, CARD_W / 2, baseY + 62);

  // 分隔线 + 编号
  c.strokeStyle = 'rgba(190,150,100,0.55)';
  c.lineWidth = 1.5;
  c.beginPath();
  c.moveTo(CARD_W / 2 - 120, baseY + 88);
  c.lineTo(CARD_W / 2 + 120, baseY + 88);
  c.stroke();
  c.fillStyle = 'rgba(92,80,66,0.82)';
  c.font = '400 20px "Georgia",serif';
  c.fillText('No.' + String(index + 1).padStart(2, '0') + ' / ' + String(total).padStart(2, '0'), CARD_W / 2, baseY + 122);
  return cv;
}

// 按照片内容自动提取克制柔和的背光主色调 (上传任何真实照片都能自然融入星海光晕)
export function extractPhotoGlowColor(drawable) {
  try {
    const cv = document.createElement('canvas');
    cv.width = 24; cv.height = 24;
    const c = cv.getContext('2d', { willReadFrequently: true });
    c.drawImage(drawable, 0, 0, 24, 24);
    const d = c.getImageData(0, 0, 24, 24).data;
    let r = 0, g = 0, b = 0, wsum = 0;
    for (let i = 0; i < d.length; i += 4) {
      const pr = d[i] / 255, pg = d[i + 1] / 255, pb = d[i + 2] / 255;
      const mx = Math.max(pr, pg, pb), mn = Math.min(pr, pg, pb);
      const sat = mx - mn;
      const w = 0.35 + sat * 1.65;
      r += pr * w; g += pg * w; b += pb * w; wsum += w;
    }
    if (wsum > 0) { r /= wsum; g /= wsum; b /= wsum; }
    // 柔和提亮并与暖香槟/冰蓝基底融合，确保暗图也能发光、亮图不过曝
    const mixW = (v, base) => Math.min(1, Math.max(0.45, v * 0.62 + base * 0.38));
    return [mixW(r, 0.96), mixW(g, 0.88), mixW(b, 0.78)];
  } catch (e) {
    return [0.96, 0.88, 0.76];
  }
}

// 3D 拍立得高定暗蓝鎏金背面贴图 (翻面旋转时展现星轨邮票纹饰，告别单面透明纸片)
export function buildCardBackCanvas() {
  const W = 512, H = 612;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const c = cv.getContext('2d');
  const bg = c.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#182442');
  bg.addColorStop(0.55, '#101830');
  bg.addColorStop(1, '#0b1022');
  c.fillStyle = bg;
  c.fillRect(0, 0, W, H);

  // 细密对角烫金暗纹
  c.strokeStyle = 'rgba(244,217,166,0.06)';
  c.lineWidth = 1;
  for (let i = -H; i < W + H; i += 22) {
    c.beginPath(); c.moveTo(i, 0); c.lineTo(i - H, H); c.stroke();
  }
  // 双层鎏金内框
  c.strokeStyle = 'rgba(244,217,166,0.68)';
  c.lineWidth = 3;
  roundRect(c, 20, 20, W - 40, H - 40, 18);
  c.stroke();
  c.strokeStyle = 'rgba(244,217,166,0.32)';
  c.lineWidth = 1.5;
  roundRect(c, 32, 32, W - 64, H - 64, 12);
  c.stroke();

  // 中央八芒星轨徽章
  const cx = W / 2, cy = H * 0.45;
  c.strokeStyle = 'rgba(244,217,166,0.45)';
  c.lineWidth = 1.6;
  c.beginPath(); c.arc(cx, cy, 78, 0, TAU); c.stroke();
  c.beginPath(); c.arc(cx, cy, 62, 0, TAU); c.stroke();
  c.fillStyle = 'rgba(244,217,166,0.85)';
  c.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU - Math.PI / 2;
    const rad = i % 2 === 0 ? (i % 4 === 0 ? 44 : 28) : 10;
    const px = cx + Math.cos(a) * rad, py = cy + Math.sin(a) * rad;
    if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
  }
  c.closePath();
  c.fill();

  c.textAlign = 'center';
  c.fillStyle = 'rgba(244,217,166,0.88)';
  c.font = '500 22px "Georgia",serif';
  c.fillText('STAR RAIL · 2027', cx, cy + 126);
  c.fillStyle = 'rgba(186,220,255,0.52)';
  c.font = '400 13px "Georgia",serif';
  c.fillText('WINTER MEMORY ARCHIVE', cx, cy + 154);
  return cv;
}

// 柔光贴图 (粒子光晕 / 卡片背光)
export function buildGlowTexture(size = 256, inner = 'rgba(255,255,255,1)', mid = 'rgba(255,255,255,0.28)') {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const c = cv.getContext('2d');
  const g = c.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, inner);
  g.addColorStop(0.28, mid);
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, size, size);
  return cv;
}

// 针叶松树 Alpha 贴图 (多层手绘感针叶 + 积雪)
export function buildPineTexture(w = 256, h = 512) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const c = cv.getContext('2d');
  c.clearRect(0, 0, w, h);
  const cx = w / 2;
  // 树干
  c.fillStyle = '#0a0f1a';
  c.fillRect(cx - w * 0.022, h * 0.82, w * 0.044, h * 0.18);
  const tiers = 9;
  for (let t = 0; t < tiers; t++) {
    const k = t / (tiers - 1);            // 0 顶 → 1 底
    const y = h * (0.07 + k * 0.74);
    const halfW = w * (0.07 + k * 0.40);
    const tierH = h * (0.10 + k * 0.045);
    // 针叶团
    for (let i = 0; i < 46; i++) {
      const u = (i / 45) * 2 - 1;
      const px = cx + u * halfW * (0.86 + Math.random() * 0.2);
      const py = y + (Math.random() * 0.9 + 0.1) * tierH * (0.55 + Math.abs(u) * 0.75);
      const r = w * (0.035 + Math.random() * 0.045) * (0.6 + k * 0.7);
      const shade = 10 + Math.random() * 16;
      c.fillStyle = `rgba(${shade * 0.7 | 0},${shade * 0.95 | 0},${shade * 1.55 | 0},0.96)`;
      c.beginPath();
      c.ellipse(px, py, r, r * 0.62, 0, 0, TAU);
      c.fill();
    }
    // 枝干骨架
    c.strokeStyle = 'rgba(8,12,22,0.9)';
    c.lineWidth = Math.max(1, w * 0.008);
    c.beginPath();
    c.moveTo(cx, y - tierH * 0.2);
    c.lineTo(cx - halfW * 0.92, y + tierH * 0.95);
    c.moveTo(cx, y - tierH * 0.2);
    c.lineTo(cx + halfW * 0.92, y + tierH * 0.95);
    c.stroke();
    // 积雪
    for (let i = 0; i < 16; i++) {
      const u = (Math.random() * 2 - 1) * 0.85;
      const px = cx + u * halfW;
      const py = y + tierH * (0.12 + Math.abs(u) * 0.5);
      const r = w * (0.016 + Math.random() * 0.03);
      c.fillStyle = `rgba(${150 + Math.random() * 40 | 0},${175 + Math.random() * 35 | 0},${215 + Math.random() * 30 | 0},${0.35 + Math.random() * 0.35})`;
      c.beginPath();
      c.ellipse(px, py, r * 1.5, r * 0.5, 0, 0, TAU);
      c.fill();
    }
  }
  // 顶部
  c.fillStyle = 'rgba(12,18,32,0.98)';
  c.beginPath();
  c.moveTo(cx, h * 0.015);
  c.lineTo(cx - w * 0.05, h * 0.11);
  c.lineTo(cx + w * 0.05, h * 0.11);
  c.fill();
  // 底部雾化淡出
  const fg = c.createLinearGradient(0, h * 0.72, 0, h);
  fg.addColorStop(0, 'rgba(0,0,0,0)');
  fg.addColorStop(1, 'rgba(0,0,0,0.55)');
  c.globalCompositeOperation = 'destination-out';
  c.fillStyle = fg;
  c.fillRect(0, h * 0.72, w, h * 0.28);
  c.globalCompositeOperation = 'source-over';
  return cv;
}
