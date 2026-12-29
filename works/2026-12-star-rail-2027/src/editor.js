// ATELIER 定制抽屉 + 自定义背景音乐 + 不可编辑礼盒导出（导出时自动移除编辑脚本，换自定义 BGM 时剔除默认音轨防双倍体积）
(function () {
  function capture() { window.__GIFT_SRC__ = document.documentElement.outerHTML; }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', capture);
  else capture();

  var $ = function (id) { return document.getElementById(id); };
  var cfg = window.GiftApp ? window.GiftApp.getConfig() : null;
  if (!cfg) return;
  cfg.style = cfg.style || { blueHue: 0.56, pinkHue: 0.89, glowBrightness: 1.0 };
  cfg.music = Object.assign({
    mode: 'default',
    name: 'Winter Starlight Express（默认电影原声）',
    src: '',
    volume: 0.85
  }, cfg.music || {});

  var SOFT_BGM_LIMIT_BYTES = 8 * 1024 * 1024; // 8 MB 软上限提示
  var navAtelier = $('nav-atelier'), drawer = $('gift-drawer');
  var fRec = $('gf-recipient'), fNote = $('gf-note'), fBless = $('gf-blessing');
  var fBlue = $('gf-blue'), fPink = $('gf-pink'), fGlow = $('gf-glow');
  var fBlueV = $('gf-blue-v'), fPinkV = $('gf-pink-v'), fGlowV = $('gf-glow-v');
  var fBgmFile = $('gf-bgm-file'), fBgmName = $('gf-bgm-name'), fBgmMeta = $('gf-bgm-meta');
  var fBgmWarn = $('gf-bgm-warn'), fBgmPreview = $('gf-bgm-preview'), fBgmReset = $('gf-bgm-reset');
  var fBgmVol = $('gf-bgm-vol'), fBgmVolV = $('gf-bgm-vol-v');
  var files = $('gf-files'), list = $('gf-list'), count = $('gf-count'), btnExport = $('gf-export');
  var timer = null;
  var previewing = false;
  var customBytes = 0;

  function fmtSize(bytes) {
    if (!bytes) return '';
    if (bytes >= 1048576) return (bytes / 1048576).toFixed(2) + ' MB';
    return Math.max(1, Math.round(bytes / 1024)) + ' KB';
  }

  function sync() {
    clearTimeout(timer);
    timer = setTimeout(function () {
      if (window.GiftApp) window.GiftApp.setConfig(JSON.parse(JSON.stringify(cfg)));
    }, 260);
  }

  function syncStyleLive() {
    if (fBlueV) fBlueV.textContent = Math.round(cfg.style.blueHue * 360) + '°';
    if (fPinkV) fPinkV.textContent = Math.round(cfg.style.pinkHue * 360) + '°';
    if (fGlowV) fGlowV.textContent = Math.round(cfg.style.glowBrightness * 100) + '%';
    if (window.GiftApp && window.GiftApp.setStyle) window.GiftApp.setStyle(cfg.style);
  }

  function renderBgmUI() {
    if (!fBgmName) return;
    var isCustom = cfg.music.mode === 'custom' && !!cfg.music.src;
    fBgmName.textContent = isCustom ? (cfg.music.name || '自定义背景音乐') : 'Winter Starlight Express（默认电影原声）';
    if (fBgmMeta) {
      if (isCustom) {
        var estBytes = customBytes || Math.round((cfg.music.src.length - cfg.music.src.indexOf(',') - 1) * 0.75);
        fBgmMeta.textContent = '已加载自定义音频 · ' + fmtSize(estBytes) + '（导出将自动替换默认配乐）';
      } else {
        fBgmMeta.textContent = '内置无缝循环电影原声 · 支持上传本地 MP3 / M4A / WAV';
      }
    }
    if (fBgmWarn) {
      var showWarn = isCustom && customBytes > SOFT_BGM_LIMIT_BYTES;
      fBgmWarn.classList.toggle('hidden', !showWarn);
      if (showWarn) {
        fBgmWarn.textContent = '提示：当前音频 ' + fmtSize(customBytes) + ' 超过 8 MB 软上限，导出单文件会偏大，建议先压为 MP3（仍可直接导出）。';
      }
    }
    if (fBgmReset) fBgmReset.disabled = !isCustom;
    if (fBgmPreview) fBgmPreview.textContent = previewing ? '停止试听' : '试听配乐';
    if (fBgmVol && fBgmVolV) {
      fBgmVol.value = cfg.music.volume;
      fBgmVolV.textContent = Math.round(cfg.music.volume * 100) + '%';
    }
  }

  function syncMusicLive() {
    renderBgmUI();
    if (window.GiftApp && window.GiftApp.setMusic) {
      window.GiftApp.setMusic(JSON.parse(JSON.stringify(cfg.music)));
    }
  }

  if (fBgmFile) {
    fBgmFile.addEventListener('change', function () {
      var file = (fBgmFile.files || [])[0];
      if (!file) return;
      if (fBgmMeta) fBgmMeta.textContent = '正在读取音频…';
      var reader = new FileReader();
      reader.onload = function () {
        var dataUrl = String(reader.result || '');
        if (!dataUrl.startsWith('data:')) {
          alert('音频读取失败，请更换 MP3 / M4A / WAV 文件');
          renderBgmUI();
          return;
        }
        customBytes = file.size || 0;
        cfg.music.mode = 'custom';
        cfg.music.name = (file.name || '自定义配乐').replace(/\.[^.]+$/, '').slice(0, 36);
        cfg.music.src = dataUrl;
        fBgmFile.value = '';
        syncMusicLive();
      };
      reader.onerror = function () {
        alert('音频读取失败，请重试');
        fBgmFile.value = '';
        renderBgmUI();
      };
      reader.readAsDataURL(file);
    });
  }

  if (fBgmPreview) {
    fBgmPreview.addEventListener('click', function () {
      previewing = !previewing;
      if (window.GiftApp && window.GiftApp.previewMusic) {
        window.GiftApp.previewMusic(previewing);
      }
      renderBgmUI();
    });
  }

  if (fBgmReset) {
    fBgmReset.addEventListener('click', function () {
      customBytes = 0;
      cfg.music.mode = 'default';
      cfg.music.name = 'Winter Starlight Express（默认电影原声）';
      cfg.music.src = '';
      syncMusicLive();
    });
  }

  if (fBgmVol) {
    fBgmVol.oninput = function () {
      cfg.music.volume = parseFloat(fBgmVol.value);
      syncMusicLive();
    };
  }

  function render() {
    list.innerHTML = '';
    cfg.photos.forEach(function (p, i) {
      var row = document.createElement('div');
      row.className = 'gf-item';
      var img = document.createElement('img');
      if (p.src) img.src = p.src;
      else img.src = genThumb(p.gen);
      var f = document.createElement('div');
      f.className = 'f';
      var d = document.createElement('input');
      d.value = p.date || ''; d.placeholder = '日期 2026.12.31'; d.maxLength = 24;
      d.oninput = function () { p.date = d.value; sync(); };
      var t = document.createElement('input');
      t.value = p.title || ''; t.placeholder = '短标题'; t.maxLength = 16;
      t.oninput = function () { p.title = t.value; sync(); };
      var n = document.createElement('textarea');
      n.value = p.note || ''; n.placeholder = '特写长配文'; n.maxLength = 120;
      n.oninput = function () { p.note = n.value; sync(); };
      f.appendChild(d); f.appendChild(t); f.appendChild(n);
      var ops = document.createElement('div');
      ops.className = 'ops';
      var up = mk('↑', '上移', function () { swap(i, i - 1); });
      var dn = mk('↓', '下移', function () { swap(i, i + 1); });
      var del = mk('×', '删除', function () {
        if (cfg.photos.length <= 6) { alert('至少保留 6 张照片'); return; }
        cfg.photos.splice(i, 1); render(); sync();
      });
      del.className = 'del';
      ops.appendChild(up); ops.appendChild(dn); ops.appendChild(del);
      row.appendChild(img); row.appendChild(f); row.appendChild(ops);
      list.appendChild(row);
    });
    count.textContent = '当前 ' + cfg.photos.length + ' 张（需 6 – 18 张）';
    btnExport.disabled = cfg.photos.length < 6;
  }

  function mk(txt, title, fn) {
    var b = document.createElement('button');
    b.type = 'button'; b.textContent = txt; b.title = title;
    b.onclick = fn;
    return b;
  }

  function swap(a, b) {
    if (b < 0 || b >= cfg.photos.length) return;
    var t = cfg.photos[a]; cfg.photos[a] = cfg.photos[b]; cfg.photos[b] = t;
    render(); sync();
  }

  var thumbCache = {};
  function genThumb(kind) {
    if (thumbCache[kind]) return thumbCache[kind];
    var url = '';
    try { url = window.GiftApp.paintThumb(kind, 96); } catch (e) { url = ''; }
    if (!url) {
      var cv = document.createElement('canvas');
      cv.width = 96; cv.height = 96;
      var c = cv.getContext('2d');
      var g = c.createLinearGradient(0, 0, 0, 96);
      g.addColorStop(0, '#1a2338'); g.addColorStop(1, '#0d1322');
      c.fillStyle = g; c.fillRect(0, 0, 96, 96);
      c.fillStyle = 'rgba(244,217,166,.75)';
      c.font = '12px sans-serif'; c.textAlign = 'center';
      c.fillText('示例', 48, 52);
      url = cv.toDataURL('image/png');
    }
    thumbCache[kind] = url;
    return url;
  }

  function loadImage(file) {
    return new Promise(function (res, rej) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () { URL.revokeObjectURL(url); res(img); };
      img.onerror = function () { URL.revokeObjectURL(url); rej(new Error('bad image')); };
      img.src = url;
    });
  }

  function compress(file) {
    return loadImage(file).then(function (img) {
      var maxEdge = 960;
      var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
      var k = Math.min(1, maxEdge / Math.max(w, h));
      w = Math.max(2, Math.round(w * k)); h = Math.max(2, Math.round(h * k));
      var cv = document.createElement('canvas');
      cv.width = w; cv.height = h;
      var c = cv.getContext('2d');
      c.fillStyle = '#0b101d';
      c.fillRect(0, 0, w, h);
      c.drawImage(img, 0, 0, w, h);
      return cv.toDataURL('image/jpeg', 0.82);
    });
  }

  files.addEventListener('change', function () {
    var arr = Array.prototype.slice.call(files.files || []);
    if (!arr.length) return;
    var room = 18 - cfg.photos.length;
    if (room <= 0) { alert('最多 18 张照片'); files.value = ''; return; }
    arr = arr.slice(0, room);
    count.textContent = '正在压缩照片…';
    Promise.all(arr.map(function (f) {
      return compress(f).then(function (src) {
        var name = (f.name || '').replace(/\.[^.]+$/, '').slice(0, 12);
        var d = new Date(f.lastModified || Date.now());
        var pad = function (n) { return (n < 10 ? '0' : '') + n; };
        return {
          src: src,
          date: d.getFullYear() + '.' + pad(d.getMonth() + 1) + '.' + pad(d.getDate()),
          title: name || '回忆',
          note: ''
        };
      }).catch(function () { return null; });
    })).then(function (items) {
      items.forEach(function (it) { if (it) cfg.photos.push(it); });
      files.value = '';
      render(); sync();
    });
  });

  fRec.value = cfg.recipient; fNote.value = cfg.ticketNote; fBless.value = cfg.blessing;
  fRec.oninput = function () { cfg.recipient = fRec.value; sync(); };
  fNote.oninput = function () { cfg.ticketNote = fNote.value; sync(); };
  fBless.oninput = function () { cfg.blessing = fBless.value; sync(); };

  if (fBlue && fPink && fGlow) {
    fBlue.value = cfg.style.blueHue;
    fPink.value = cfg.style.pinkHue;
    fGlow.value = cfg.style.glowBrightness;
    syncStyleLive();
    fBlue.oninput = function () { cfg.style.blueHue = parseFloat(fBlue.value); syncStyleLive(); };
    fPink.oninput = function () { cfg.style.pinkHue = parseFloat(fPink.value); syncStyleLive(); };
    fGlow.oninput = function () { cfg.style.glowBrightness = parseFloat(fGlow.value); syncStyleLive(); };
  }

  if (navAtelier) {
    navAtelier.addEventListener('click', function () {
      drawer.classList.toggle('on');
    });
  }
  $('gf-close').addEventListener('click', function () {
    drawer.classList.remove('on');
    if (previewing) {
      previewing = false;
      if (window.GiftApp && window.GiftApp.previewMusic) window.GiftApp.previewMusic(false);
      renderBgmUI();
    }
  });

  var CMT = '<' + '!--', ECMT = '--' + '>';

  function buildLockedHtml() {
    var src = window.__GIFT_SRC__;
    if (!src) return null;
    var outCfg = JSON.parse(JSON.stringify(cfg));
    var hasCustomBgm = !!(outCfg.music && outCfg.music.mode === 'custom' && outCfg.music.src);
    if (!hasCustomBgm) {
      outCfg.music = {
        mode: 'default',
        name: 'Winter Starlight Express（默认电影原声）',
        src: '',
        volume: outCfg.music ? outCfg.music.volume : 0.85
      };
    }
    var data = JSON.stringify(outCfg).replace(/</g, '\\u003c');
    var reData = new RegExp('(<script id="gift-data" type="application/json">)[\\s\\S]*?(<' + '/script>)');
    var reDefBgm = new RegExp('(<script id="gift-default-bgm" type="text/plain">)[\\s\\S]*?(<' + '/script>)');
    var reLock = new RegExp(esc(CMT + 'GIFT_LOCK' + ECMT) + '[\\s\\S]*?' + esc(CMT + 'END_GIFT_LOCK' + ECMT));
    var reEd = new RegExp(esc(CMT + 'GIFT_EDITOR' + ECMT) + '[\\s\\S]*?' + esc(CMT + 'END_GIFT_EDITOR' + ECMT), 'g');
    var reEdS = new RegExp(esc(CMT + 'GIFT_EDITOR_SCRIPT' + ECMT) + '[\\s\\S]*?' + esc(CMT + 'END_GIFT_EDITOR_SCRIPT' + ECMT), 'g');
    var reCss = new RegExp(esc('/*GIFT_EDITOR_CSS*/') + '[\\s\\S]*?' + esc('/*END_GIFT_EDITOR_CSS*/'), 'g');
    var lock = '<script>window.GIFT_LOCKED=true;<' + '/script>';
    var html = src
      .replace(reData, function (m, a, b) { return a + data + b; })
      .replace(reLock, lock)
      .replace(reEd, '')
      .replace(reEdS, '')
      .replace(reCss, '');
    // 若用户替换了自定义 BGM，剔除默认内嵌音轨，避免导出文件重复存两首歌
    if (hasCustomBgm) {
      html = html.replace(reDefBgm, function (m, a, b) { return a + b; });
    }
    return html;
  }
  window.GiftExport = { html: buildLockedHtml };

  btnExport.addEventListener('click', function () {
    if (cfg.photos.length < 6) return;
    var html = buildLockedHtml();
    if (!html) { alert('导出失败：未取得页面模板'); return; }
    var name = '致' + (cfg.recipient || '你').replace(/[\\/:*?"<>|]/g, '') + '_开往2027的星轨列车.html';
    var blob = new Blob(['\ufeff' + html], { type: 'text/html;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  });

  function esc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

  renderBgmUI();
  render();
})();
