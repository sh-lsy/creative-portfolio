// Act 0：鎏金星轨登车牌
import { el, rand } from './util.js';

export function initTicket(cfg, onStart, onStamp) {
  el('tk-recipient').textContent = cfg.recipient;
  el('tk-note').textContent = cfg.ticketNote;

  const stage = el('ticket-stage');
  const card = el('tk-card');
  const glare = el('tk-glare');
  const btn = el('tk-btn');
  const seal = el('tk-seal');
  const wave = el('tk-wave');
  const cv = el('ticket-snow');
  const c = cv.getContext('2d');

  let W = 0, H = 0, dpr = 1;
  const flakes = [];
  const sparks = [];
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = cv.clientWidth; H = cv.clientHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    flakes.length = 0;
    for (let i = 0; i < 135; i++) {
      const gold = i % 4 === 0;
      flakes.push({
        x: rand(W), y: rand(H),
        r: gold ? rand(0.9, 2.5) : rand(0.6, 2.3),
        v: gold ? -rand(7, 19) : rand(8, 25),
        a: gold ? rand(0.24, 0.72) : rand(0.15, 0.58),
        p: rand(6.28),
        gold
      });
    }
  }
  resize();
  window.addEventListener('resize', resize);

  let alive = true;
  let last = performance.now();
  function frame(now) {
    if (!alive) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, W, H);
    for (const f of flakes) {
      f.y += f.v * dt;
      f.x += Math.sin(now * 0.0006 + f.p) * (f.gold ? 13 : 8) * dt;
      if (f.v > 0 && f.y > H + 5) { f.y = -5; f.x = rand(W); }
      else if (f.v < 0 && f.y < -6) { f.y = H + 6; f.x = rand(W); }
      const tw = f.gold ? (0.58 + 0.42 * Math.sin(now * 0.0022 + f.p)) : 1;
      if (f.gold) {
        c.fillStyle = `rgba(255,222,162,${f.a * tw * 0.22})`;
        c.beginPath(); c.arc(f.x, f.y, f.r * 2.6, 0, 6.283); c.fill();
      }
      c.fillStyle = f.gold ? `rgba(255,236,192,${f.a * tw})` : `rgba(226,238,255,${f.a})`;
      c.beginPath(); c.arc(f.x, f.y, f.r, 0, 6.283); c.fill();
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.t += dt;
      s.x += s.vx * dt; s.y += s.vy * dt;
      s.vy += 30 * dt;
      s.vx *= 0.985; s.vy *= 0.985;
      const k = 1 - s.t / s.life;
      if (k <= 0) { sparks.splice(i, 1); continue; }
      c.fillStyle = `rgba(${s.col},${k * 0.9})`;
      c.beginPath(); c.arc(s.x, s.y, s.r * (0.4 + 0.6 * k), 0, 6.283); c.fill();
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // 鼠标视差 + 反光
  const onMove = (e) => {
    const r = card.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    card.style.transform = `rotateY(${(px * 9).toFixed(2)}deg) rotateX(${(-py * 7).toFixed(2)}deg)`;
    glare.style.setProperty('--gx', (50 + px * 90).toFixed(1) + '%');
    glare.style.setProperty('--gy', (40 + py * 90).toFixed(1) + '%');
    glare.style.opacity = 1;
  };
  const onLeave = () => {
    card.style.transform = 'rotateY(0deg) rotateX(0deg)';
    glare.style.opacity = 0;
  };
  stage.addEventListener('pointermove', onMove);
  stage.addEventListener('pointerleave', onLeave);

  let started = false;
  btn.addEventListener('click', () => {
    if (started) return;
    started = true;
    btn.disabled = true;
    if (typeof onStamp === 'function') onStamp();
    seal.classList.add('on');
    wave.classList.add('on');
    card.classList.add('shake');
    const stub = card.querySelector('.tk-stub');
    if (stub) setTimeout(() => stub.classList.add('tear'), 240);
    // 星尘迸发
    const r = card.getBoundingClientRect();
    const cx = r.left + r.width * 0.62, cy = r.top + r.height * 0.44;
    for (let i = 0; i < 90; i++) {
      const a = rand(6.283), sp = rand(60, 380);
      sparks.push({
        x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60,
        r: rand(0.8, 2.6), t: 0, life: rand(0.7, 1.7),
        col: Math.random() < 0.6 ? '255,222,168' : '190,226,255'
      });
    }
    setTimeout(() => onStart(), 620);
    setTimeout(() => {
      stage.classList.add('gone');
      stage.removeEventListener('pointermove', onMove);
      stage.removeEventListener('pointerleave', onLeave);
    }, 980);
    setTimeout(() => { alive = false; stage.style.display = 'none'; }, 2600);
  });

  return {
    setTexts(cfg2) {
      el('tk-recipient').textContent = cfg2.recipient;
      el('tk-note').textContent = cfg2.ticketNote;
    }
  };
}
