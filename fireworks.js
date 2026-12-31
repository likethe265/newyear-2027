(() => {
  'use strict';

  /* ======================== 基础配置 ======================== */
  const TARGET_2027 = new Date(2027, 0, 1, 0, 0, 0).getTime();
  const BLESSINGS = [
    '轻点夜空，以光影致敬新岁',
    '愿 2027 光耀长明，所愿皆赴山海',
    '岁启华章，万事胜意，长乐未央',
    '鎏金岁华，平安喜乐，行稳致远',
    '眼有星河，心存从容，静待繁花',
    '辞旧迎新，愿每一帧皆为高光时刻',
  ];

  // 高定克制香槟金 / 铂金 / 玫瑰金 / 丝绒酒红 配色板（避免廉价大红大绿）
  const PALETTES = [
    { hues: [38, 42, 46], sat: 66 },       // 经典香槟金
    { hues: [32, 39, 45], sat: 58 },       // 鎏金象牙
    { hues: [18, 28, 38], sat: 56 },       // 玫瑰香槟
    { hues: [42, 212, 46], sat: 46 },      // 月光铂金
    { hues: [352, 358, 38], sat: 64 },     // 丝绒酒红 × 香槟
    { hues: [36, 44, 50], sat: 42 },       // 淡银流金
  ];

  const MAX_PARTICLES = 2600;
  const MAX_SHELLS = 28;
  const MAX_FLASHES = 14;
  const MAX_FLARES = 8;

  /* ======================== DOM 引用 ======================== */
  const skyCanvas = document.getElementById('skyCanvas');
  const fxCanvas = document.getElementById('fxCanvas');
  const skyCtx = skyCanvas.getContext('2d');
  const fxCtx = fxCanvas.getContext('2d');

  const countdownEl = document.getElementById('countdown');
  const blessingEl = document.getElementById('blessing');
  const heroTitleEl = document.getElementById('heroTitle');
  const burstBannerEl = document.getElementById('burstBanner');
  const hintEl = document.getElementById('hint');

  /* ======================== 个性化称呼参数 ======================== */
  const urlParams = new URLSearchParams(window.location.search);
  const rawRecipient = (urlParams.get('name') || urlParams.get('to') || urlParams.get('n') || '').trim();
  const recipient = rawRecipient ? Array.from(rawRecipient).slice(0, 24).join('') : '';
  const personalizedTitle = recipient ? `祝${recipient}2027新年快乐!` : '祝你2027新年快乐!';

  document.title = personalizedTitle;
  const setMeta = (selector, value) => {
    const el = document.querySelector(selector);
    if (el) el.setAttribute('content', value);
  };
  setMeta('meta[property="og:title"]', personalizedTitle);
  setMeta('meta[name="twitter:title"]', personalizedTitle);
  setMeta('meta[itemprop="name"]', personalizedTitle);
  if (recipient && heroTitleEl) {
    heroTitleEl.textContent = personalizedTitle;
  }

  const salvoBtn = document.getElementById('salvoBtn');
  const textBtn = document.getElementById('textBtn');
  const autoBtn = document.getElementById('autoBtn');
  const autoLabel = document.getElementById('autoLabel');
  const soundBtn = document.getElementById('soundBtn');
  const soundIcon = document.getElementById('soundIcon');
  const soundLabel = document.getElementById('soundLabel');
  const soundQuickBtn = document.getElementById('soundQuickBtn');
  const soundQuickIcon = document.getElementById('soundQuickIcon');
  const blessingBtn = document.getElementById('blessingBtn');

  const SVG_MUTED = '<path d="M11 5L6 9H2v6h4l5 4V5z"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>';
  const SVG_SOUND = '<path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>';

  /* ======================== 画布与环境缓存 ======================== */
  let viewW = window.innerWidth;
  let viewH = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  const stars = [];
  const skyline = [];
  const windows = [];
  const glowCache = new Map();

  function getGlowSprite(hue, sat = 65, light = 72) {
    const qHue = Math.round(((hue % 360) + 360) % 360 / 12) * 12;
    const qSat = Math.min(100, Math.round(sat / 15) * 15);
    const key = `${qHue}-${qSat}-${light}`;
    let c = glowCache.get(key);
    if (c) return c;

    c = document.createElement('canvas');
    const size = 64;
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    const half = size / 2;
    const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0.0, `hsla(${qHue}, 45%, 97%, 1)`);
    grad.addColorStop(0.16, `hsla(${qHue}, ${qSat}%, ${light}%, 0.88)`);
    grad.addColorStop(0.42, `hsla(${qHue}, ${qSat}%, ${light - 12}%, 0.24)`);
    grad.addColorStop(1.0, `hsla(${qHue}, ${qSat}%, ${light - 20}%, 0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    glowCache.set(key, c);
    return c;
  }

  // 文字烟花点阵采样缓存（高定衬线数字）
  let cachedTextPoints = null;
  function get2027Points() {
    if (cachedTextPoints) return cachedTextPoints;
    const off = document.createElement('canvas');
    const w = 420;
    const h = 150;
    off.width = w;
    off.height = h;
    const ctx = off.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.font = '400 116px "Didot", "Bodoni MT", "Georgia", "Times New Roman", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('2 0 2 7', w / 2, h / 2);

    const img = ctx.getImageData(0, 0, w, h).data;
    const pts = [];
    const step = 4;
    for (let y = 0; y < h; y += step) {
      for (let x = 0; x < w; x += step) {
        if (img[(y * w + x) * 4 + 3] > 125) {
          pts.push({ x: (x - w / 2) / w, y: (y - h / 2) / h });
        }
      }
    }
    cachedTextPoints = pts;
    return pts;
  }

  function buildScene() {
    stars.length = 0;
    const starCount = Math.min(165, Math.floor((viewW * viewH) / 7600));
    for (let i = 0; i < starCount; i++) {
      stars.push({
        x: Math.random() * viewW,
        y: Math.random() * viewH * 0.8,
        r: Math.random() * 1.25 + 0.25,
        a: Math.random() * 0.55 + 0.2,
        phase: Math.random() * Math.PI * 2,
        speed: Math.random() * 1.4 + 0.5,
        warm: Math.random() < 0.35,
      });
    }

    skyline.length = 0;
    windows.length = 0;
    let x = -10;
    while (x < viewW + 20) {
      const bw = 28 + Math.random() * 62;
      const bh = viewH * (0.04 + Math.random() * 0.085);
      skyline.push({ x, y: viewH - bh, w: bw + 1, h: bh + 2 });

      const cols = Math.floor(bw / 11);
      const rows = Math.floor(bh / 14);
      for (let r = 1; r < rows; r++) {
        for (let c = 1; c < cols; c++) {
          if (Math.random() < 0.12) {
            windows.push({
              x: x + c * 11,
              y: viewH - bh + r * 14,
              w: 2,
              h: 3,
              a: 0.16 + Math.random() * 0.38,
            });
          }
        }
      }
      x += bw - 1;
    }
  }

  function resize() {
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);

    for (const c of [skyCanvas, fxCanvas]) {
      c.width = Math.round(viewW * dpr);
      c.height = Math.round(viewH * dpr);
      c.style.width = `${viewW}px`;
      c.style.height = `${viewH}px`;
    }
    skyCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    buildScene();
  }
  window.addEventListener('resize', resize);
  resize();

  /* ======================== 真实实录礼花音效引擎（MP3 采样） ======================== */
  const SOUND_SOURCES = {
    lift: ['./audio/lift1.mp3', './audio/lift2.mp3', './audio/lift3.mp3'],
    burst: ['./audio/burst1.mp3', './audio/burst2.mp3'],
    burstSmall: ['./audio/burst-sm-1.mp3', './audio/burst-sm-2.mp3'],
    crackle: ['./audio/crackle1.mp3'],
    crackleSmall: ['./audio/crackle-sm-1.mp3'],
  };

  const Sound = {
    ctx: null,
    master: null,
    buffers: { lift: [], burst: [], burstSmall: [], crackle: [], crackleSmall: [] },
    loaded: false,
    loading: false,
    enabled: true,
    openingPlayed: false,
    useHtmlAudioFallback: location.protocol === 'file:',

    init() {
      if (this.ctx) return;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) {
        this.useHtmlAudioFallback = true;
        return;
      }

      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 1.15;
      this.master.connect(this.ctx.destination);

      this.ctx.addEventListener('statechange', () => {
        if (this.enabled && this.ctx.state === 'running') {
          this.startAmbience();
          this.playOpeningAtmosphere();
        }
      });

      this.preload();
    },

    preload() {
      if (this.loaded || this.loading || this.useHtmlAudioFallback || !this.ctx) return;
      this.loading = true;
      const tasks = [];
      Object.entries(SOUND_SOURCES).forEach(([key, urls]) => {
        urls.forEach((url) => {
          const p = fetch(url)
            .then((res) => {
              if (!res.ok) throw new Error(`HTTP ${res.status}`);
              return res.arrayBuffer();
            })
            .then((buf) => this.ctx.decodeAudioData(buf))
            .then((decoded) => {
              this.buffers[key].push(decoded);
              if (this.enabled && this.ctx.state === 'running' && (key === 'burst' || key === 'burstSmall')) {
                this.startAmbience();
                this.playOpeningAtmosphere();
              }
            })
            .catch(() => {
              // 忽略单条失败，保留其余已加载采样
            });
          tasks.push(p);
        });
      });
      Promise.all(tasks).then(() => {
        this.loading = false;
        this.loaded = true;
      });
    },

    whenReady(fn) {
      if (!this.enabled) return;
      this.init();
      if (this.useHtmlAudioFallback) {
        fn();
        return;
      }
      if (!this.ctx) return;
      if (this.ctx.state === 'running') {
        fn();
      } else {
        this.ctx.resume().then(() => {
          if (this.enabled && this.ctx.state === 'running') fn();
        }).catch(() => {});
      }
    },

    unlockAndStart() {
      if (!this.enabled) return;
      this.init();
      if (this.useHtmlAudioFallback) {
        this.startAmbience();
        this.playOpeningAtmosphere();
        return;
      }
      if (!this.ctx) return;
      if (this.ctx.state === 'running') {
        this.startAmbience();
        this.playOpeningAtmosphere();
      } else {
        this.ctx.resume().then(() => {
          if (this.enabled && this.ctx.state === 'running') {
            this.startAmbience();
            this.playOpeningAtmosphere();
          }
        }).catch(() => {});
      }
    },

    playOpeningAtmosphere() {
      if (this.openingPlayed || !this.enabled) return;
      if (!this.useHtmlAudioFallback) {
        const hasBurst = this.buffers.burst.length > 0 || this.buffers.burstSmall.length > 0;
        if (!hasBurst || !this.ctx || this.ctx.state !== 'running') return;
      }
      this.openingPlayed = true;
      // 音频就绪即补播一记热烈开场礼花 + 噼啪碎裂，确保进页第一时间就有氛围
      this.playBurst(1.05, 0.36, true);
      setTimeout(() => {
        if (this.enabled) this.playBurst(0.95, 0.64, true);
      }, 220);
    },

    setEnabled(val, playAck = false) {
      this.enabled = val;
      if (val) {
        this.whenReady(() => {
          this.startAmbience();
          if (playAck) this.playBurst(0.9, 0.5, false);
        });
      } else {
        this.stopAmbience();
      }
      syncSoundUI();
    },

    playSample(key, { volume = 1, rate = 1, pan = 0, delay = 0 } = {}) {
      if (!this.enabled) return;

      // file:// 本地直接双击时的 HTMLAudio 降级方案
      if (this.useHtmlAudioFallback) {
        const urls = SOUND_SOURCES[key];
        if (!urls || !urls.length) return;
        const audio = new Audio(urls[Math.floor(Math.random() * urls.length)]);
        audio.volume = Math.max(0.05, Math.min(1, volume));
        audio.playbackRate = rate;
        if (delay > 0) {
          setTimeout(() => audio.play().catch(() => {}), delay * 1000);
        } else {
          audio.play().catch(() => {});
        }
        return;
      }

      this.whenReady(() => {
        const list = this.buffers[key];
        if (!list || !list.length) return;
        const buffer = list[Math.floor(Math.random() * list.length)];
        const src = this.ctx.createBufferSource();
        src.buffer = buffer;
        src.playbackRate.value = rate;

        const gain = this.ctx.createGain();
        gain.gain.value = Math.max(0.05, Math.min(1.4, volume));

        src.connect(gain);
        if (this.ctx.createStereoPanner) {
          const panner = this.ctx.createStereoPanner();
          panner.pan.value = Math.max(-0.8, Math.min(0.8, pan));
          gain.connect(panner);
          panner.connect(this.master || this.ctx.destination);
        } else {
          gain.connect(this.master || this.ctx.destination);
        }
        src.start(this.ctx.currentTime + delay);
      });
    },

    playLaunch(xRatio = 0.5) {
      const pan = (xRatio - 0.5) * 1.1;
      const rate = 0.92 + Math.random() * 0.22;
      this.playSample('lift', { volume: 0.72, rate, pan });
    },

    playBurst(scale = 1, xRatio = 0.5, crackle = true) {
      const pan = (xRatio - 0.5) * 1.25;
      const isBig = scale >= 0.96;
      const mainKey = isBig ? 'burst' : 'burstSmall';
      const vol = Math.min(1.25, Math.max(0.55, 0.85 * scale));
      const rate = (0.9 + Math.random() * 0.24) / Math.sqrt(Math.max(0.8, scale));

      this.playSample(mainKey, { volume: vol, rate, pan });

      if (crackle && Math.random() < 0.85) {
        this.playSample(isBig ? 'crackle' : 'crackleSmall', {
          volume: vol * 0.55,
          rate: 0.92 + Math.random() * 0.22,
          pan: pan + (Math.random() - 0.5) * 0.3,
          delay: 0.14 + Math.random() * 0.18,
        });
      }
    },

    playBoom(scale = 1, xRatio = 0.5, crackle = true) {
      this.playBurst(scale, xRatio, crackle);
    },

    playChime() {
      // 齐射/2027 高潮：叠加双发实录礼花炸裂 + 噼啪碎裂余音
      this.playBurst(1.18, 0.38, true);
      setTimeout(() => this.playBurst(1.05, 0.62, true), 180);
    },

    // 背景热闹鞭炮 / 远处礼花氛围床（使用真实采样经低通柔化，不抢前景主礼花）
    ambientTimer: null,
    startAmbience() {
      if (this.ambientTimer || !this.enabled) return;
      const tick = () => {
        if (!this.enabled) {
          this.ambientTimer = null;
          return;
        }
        // 随机播放一串远处鞭炮噼啪或闷响低音礼花
        const roll = Math.random();
        const pan = (Math.random() - 0.5) * 1.5;
        if (roll < 0.62) {
          this.playDistant('crackleSmall', 0.24 + Math.random() * 0.16, 0.95 + Math.random() * 0.35, pan, 1650);
          // 偶尔叠第二串密集鞭炮声
          if (Math.random() < 0.55) {
            setTimeout(() => {
              if (!this.enabled) return;
              this.playDistant('crackle', 0.18 + Math.random() * 0.12, 0.92 + Math.random() * 0.3, -pan * 0.8, 1350);
            }, 90 + Math.random() * 140);
          }
        } else if (roll < 0.88) {
          this.playDistant('burstSmall', 0.20 + Math.random() * 0.12, 0.82 + Math.random() * 0.24, pan, 900);
        } else {
          // 远处低沉闷响大礼花
          this.playDistant('burst', 0.16 + Math.random() * 0.10, 0.78 + Math.random() * 0.18, pan, 680);
        }

        const nextDelay = 240 + Math.random() * 440;
        this.ambientTimer = setTimeout(tick, nextDelay);
      };
      tick();
    },

    stopAmbience() {
      if (this.ambientTimer) {
        clearTimeout(this.ambientTimer);
        this.ambientTimer = null;
      }
    },

    playDistant(key, volume, rate, pan, cutoffHz) {
      if (!this.enabled) return;
      if (this.useHtmlAudioFallback) {
        this.playSample(key, { volume: volume * 0.65, rate, pan });
        return;
      }
      this.whenReady(() => {
        const list = this.buffers[key];
        if (!list || !list.length) return;
        const src = this.ctx.createBufferSource();
        src.buffer = list[Math.floor(Math.random() * list.length)];
        src.playbackRate.value = rate;

        // 低通滤波营造“远方热闹街巷鞭炮”的空气距离感与层次感
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = cutoffHz;

        const gain = this.ctx.createGain();
        gain.gain.value = volume;

        src.connect(filter);
        filter.connect(gain);
        if (this.ctx.createStereoPanner) {
          const panner = this.ctx.createStereoPanner();
          panner.pan.value = Math.max(-0.85, Math.min(0.85, pan));
          gain.connect(panner);
          panner.connect(this.master || this.ctx.destination);
        } else {
          gain.connect(this.master || this.ctx.destination);
        }
        src.start(this.ctx.currentTime);
      });
    },
  };

  // 微信内置浏览器自动解锁（WeixinJSBridge 回调在 iOS/Android 微信内可直接拉起声音）
  function unlockInWeixin() {
    if (typeof WeixinJSBridge !== 'undefined' && typeof WeixinJSBridge.invoke === 'function') {
      try {
        WeixinJSBridge.invoke('getNetworkType', {}, () => {
          if (Sound.enabled) Sound.unlockAndStart();
        });
      } catch (_) {}
    }
  }

  // 页面加载即默认开启音效并全力尝试自动播放
  if (!Sound.useHtmlAudioFallback) {
    Sound.init();
  }
  Sound.setEnabled(true, false);
  Sound.unlockAndStart();
  unlockInWeixin();

  window.addEventListener('DOMContentLoaded', () => {
    if (Sound.enabled) Sound.unlockAndStart();
    unlockInWeixin();
  });
  window.addEventListener('load', () => {
    if (Sound.enabled) Sound.unlockAndStart();
    unlockInWeixin();
  });
  window.addEventListener('pageshow', () => {
    if (Sound.enabled) Sound.unlockAndStart();
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && Sound.enabled) Sound.unlockAndStart();
  });

  /* ======================== 实体池 ======================== */
  const shells = [];
  const particles = [];
  const flashes = [];
  const shockwaves = [];
  const flares = [];

  let autoPlay = true;
  let autoTimer = 0.35;
  let shakeMag = 0;
  let blessingIdx = 0;
  let bannerTimer = null;
  let celebrated2027 = false;
  let firstInteracted = false;

  const rand = (min, max) => min + Math.random() * (max - min);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  /* ======================== 生成烟花 ======================== */
  function addFlash(x, y, hue, sat, radius, alpha = 0.34) {
    if (flashes.length >= MAX_FLASHES) flashes.shift();
    flashes.push({ x, y, hue, sat, radius, alpha, life: 1, decay: rand(1.4, 2.2) });
  }

  function addShockwave(x, y, hue, maxR, sat = 52, width = 1.6, alpha = 0.32) {
    shockwaves.push({ x, y, hue, sat, maxR, width, alpha, r: 8, life: 1, decay: 2.1 });
  }

  function addFlare(x, y, scale = 1) {
    if (flares.length >= MAX_FLARES) flares.shift();
    flares.push({
      x,
      y,
      scale,
      life: 1,
      decay: rand(1.15, 1.55),
      angle: rand(-0.28, 0.28),
    });
  }

  function explodeRedGlareFirework(x, y, scale = 1.18) {
    // 强效红色天空闪光 + 炽白核心爆闪
    const bigRadius = Math.max(viewW, viewH) * 0.56 * scale;
    const coreRadius = Math.max(viewW, viewH) * 0.26 * scale;
    addFlash(x, y, 356, 98, bigRadius, 0.68);
    addFlash(x, y, 8, 92, coreRadius, 0.88);
    addFlare(x, y, scale);

    // 双重冲击波（炽白内环 + 烈红光环）
    addShockwave(x, y, 10, 128 * scale, 100, 3.2, 0.72);
    addShockwave(x, y, 356, 205 * scale, 96, 2.2, 0.54);

    // 更强的震屏反馈与爆裂音效
    shakeMag = Math.min(11, shakeMag + 5.8 * scale);
    Sound.playBoom(scale * 1.18, x / viewW, true);

    // 内核炽白高光爆裂（营造极强炫光冲击）
    const coreCount = Math.round(42 * scale);
    for (let i = 0; i < coreCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = rand(1.6, 5.4) * scale;
      spawnParticle({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        hue: pick([0, 6, 355]),
        sat: 95,
        light: rand(88, 97),
        size: rand(2.2, 3.4),
        glowSize: rand(26, 38),
        drag: 0.942,
        gravity: 0.018,
        decay: rand(0.022, 0.036),
        flicker: true,
        flickerFreq: rand(26, 42),
      });
    }

    // 主体炽烈正红礼花球（大光晕 + 高饱和）
    const mainCount = Math.round(115 * scale);
    for (let i = 0; i < mainCount; i++) {
      const a = (Math.PI * 2 * i) / mainCount + rand(-0.06, 0.06);
      const sp = rand(2.4, 7.6) * scale;
      spawnParticle({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        hue: pick([352, 356, 0, 3, 7]),
        sat: 98,
        light: i % 3 === 0 ? 78 : rand(58, 70),
        size: rand(2.1, 3.2),
        glowSize: rand(22, 34),
        drag: 0.974,
        gravity: 0.042,
        decay: rand(0.0082, 0.0145),
        flicker: Math.random() < 0.72,
        flickerFreq: rand(18, 34),
        subBurst: i % 9 === 0,
      });
    }

    // 外圈流火长尾闪烁红星
    const outerCount = Math.round(44 * scale);
    for (let i = 0; i < outerCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = rand(5.2, 8.8) * scale;
      spawnParticle({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        hue: pick([354, 0, 10]),
        sat: 100,
        light: 72,
        size: rand(1.6, 2.5),
        glowSize: rand(20, 30),
        drag: 0.968,
        gravity: 0.056,
        decay: rand(0.0068, 0.012),
        flicker: true,
        flickerFreq: rand(22, 38),
      });
    }
  }

  function spawnParticle(opts) {
    if (particles.length >= MAX_PARTICLES) return;
    particles.push({
      x: opts.x,
      y: opts.y,
      px: opts.x,
      py: opts.y,
      vx: opts.vx,
      vy: opts.vy,
      hue: opts.hue,
      sat: opts.sat ?? 60,
      light: opts.light ?? 72,
      size: opts.size ?? 2.1,
      glowSize: opts.glowSize ?? 13,
      drag: opts.drag ?? 0.982,
      gravity: opts.gravity ?? 0.042,
      alpha: 1,
      decay: opts.decay ?? rand(0.010, 0.020),
      flicker: opts.flicker ?? (Math.random() < 0.5),
      flickerFreq: rand(14, 28),
      phase: Math.random() * Math.PI * 2,
      subBurst: opts.subBurst ?? false,
      age: 0,
      maxTrail: opts.maxTrail ?? true,
    });
  }

  function explodeFirework(x, y, forcedType = null, scale = 1) {
    const pal = pick(PALETTES);
    const primaryHue = pal.hues[0];
    const secondaryHue = pal.hues[1] ?? primaryHue;
    const accentHue = pal.hues[2] ?? 42;
    const sat = pal.sat;

    const types = ['chrysanthemum', 'peony', 'willow', 'double', 'ring', 'heart', 'star'];
    const type = forcedType || pick(types);

    const flashRadius = Math.max(viewW, viewH) * (type === 'text2027' ? 0.42 : 0.30) * scale;
    addFlash(x, y, type === 'willow' || type === 'text2027' ? 40 : primaryHue, Math.min(sat, 58), flashRadius, 0.32 * Math.min(1.2, scale));
    addShockwave(x, y, type === 'text2027' ? 42 : primaryHue, (type === 'text2027' ? 165 : 102) * scale);
    shakeMag = Math.min(7, shakeMag + (type === 'text2027' ? 4.5 : 2.6) * scale);
    Sound.playBoom(scale, x / viewW, type !== 'heart' && type !== 'ring');

    if (type === 'text2027') {
      const points = get2027Points();
      const spreadX = Math.min(viewW * 0.74, 380) * scale;
      const spreadY = spreadX * 0.36;
      for (let i = 0; i < points.length; i++) {
        const pt = points[i];
        spawnParticle({
          x: x + pt.x * spreadX,
          y: y + pt.y * spreadY,
          vx: pt.x * 0.42 + rand(-0.16, 0.16),
          vy: pt.y * 0.34 + rand(-0.16, 0.16),
          hue: i % 3 === 0 ? 44 : 38,
          sat: 58,
          light: i % 4 === 0 ? 90 : 76,
          size: 2.0,
          glowSize: 15,
          drag: 0.96,
          gravity: 0.012,
          decay: rand(0.0052, 0.0085),
          flicker: true,
        });
      }
      // 周围散落细碎星尘
      for (let i = 0; i < 42; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = rand(2.6, 5.8) * scale;
        spawnParticle({
          x, y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          hue: 40,
          sat: 52,
          light: 82,
          size: 1.5,
          glowSize: 13,
          drag: 0.972,
          gravity: 0.03,
          decay: rand(0.010, 0.018),
          flicker: true,
        });
      }
      return;
    }

    if (type === 'willow') {
      const count = Math.round(98 * scale);
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + rand(-0.07, 0.07);
        const speed = rand(2.1, 6.0) * scale;
        spawnParticle({
          x, y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          hue: rand(34, 46),
          sat: 58,
          light: rand(70, 86),
          size: rand(1.6, 2.3),
          glowSize: 14,
          drag: 0.968,
          gravity: 0.064,
          decay: rand(0.0062, 0.011),
          flicker: Math.random() < 0.7,
        });
      }
      return;
    }

    if (type === 'heart') {
      const count = Math.round(86 * scale);
      const s = 0.27 * scale;
      for (let i = 0; i < count; i++) {
        const t = (Math.PI * 2 * i) / count;
        const hx = 16 * Math.pow(Math.sin(t), 3);
        const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
        spawnParticle({
          x, y,
          vx: hx * s + rand(-0.14, 0.14),
          vy: hy * s + rand(-0.14, 0.14),
          hue: pick([18, 28, 38, 355]),
          sat: 56,
          light: 78,
          size: 2.0,
          glowSize: 14,
          drag: 0.974,
          gravity: 0.022,
          decay: rand(0.0085, 0.0135),
          flicker: true,
        });
      }
      return;
    }

    if (type === 'ring') {
      const count = Math.round(72 * scale);
      const tilt = rand(-0.52, 0.52);
      const cosT = Math.cos(tilt);
      const sinT = Math.sin(tilt);
      const squash = rand(0.42, 0.68);
      const speedBase = 4.9 * scale;
      for (let i = 0; i < count; i++) {
        const a = (Math.PI * 2 * i) / count;
        const rx = Math.cos(a) * speedBase;
        const ry = Math.sin(a) * speedBase * squash;
        spawnParticle({
          x, y,
          vx: rx * cosT - ry * sinT,
          vy: rx * sinT + ry * cosT,
          hue: i % 2 === 0 ? primaryHue : accentHue,
          sat,
          light: 80,
          size: 2.0,
          glowSize: 14,
          drag: 0.975,
          gravity: 0.03,
          decay: rand(0.0095, 0.015),
          flicker: true,
        });
      }
      for (let i = 0; i < 24; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = rand(0.8, 2.2) * scale;
        spawnParticle({
          x, y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          hue: secondaryHue,
          sat: 48,
          light: 86,
          size: 1.6,
          glowSize: 11,
          drag: 0.978,
          gravity: 0.038,
          decay: rand(0.013, 0.021),
        });
      }
      return;
    }

    if (type === 'star') {
      const pts = 5;
      const count = Math.round(92 * scale);
      for (let i = 0; i < count; i++) {
        const frac = i / count;
        const seg = frac * pts * 2;
        const idx = Math.floor(seg);
        const f = seg - idx;
        const r1 = idx % 2 === 0 ? 5.5 * scale : 2.3 * scale;
        const r2 = idx % 2 === 0 ? 2.3 * scale : 5.5 * scale;
        const a1 = (idx * Math.PI) / pts - Math.PI / 2;
        const a2 = ((idx + 1) * Math.PI) / pts - Math.PI / 2;
        spawnParticle({
          x, y,
          vx: Math.cos(a1) * r1 * (1 - f) + Math.cos(a2) * r2 * f + rand(-0.12, 0.12),
          vy: Math.sin(a1) * r1 * (1 - f) + Math.sin(a2) * r2 * f + rand(-0.12, 0.12),
          hue: idx % 2 === 0 ? 42 : primaryHue,
          sat: 54,
          light: 82,
          size: 2.0,
          glowSize: 14,
          drag: 0.972,
          gravity: 0.024,
          decay: rand(0.0085, 0.014),
          flicker: true,
        });
      }
      return;
    }

    if (type === 'double') {
      const count = Math.round(48 * scale);
      for (let i = 0; i < count; i++) {
        const a = (Math.PI * 2 * i) / count + rand(-0.08, 0.08);
        const sp = rand(2.2, 5.2) * scale;
        spawnParticle({
          x, y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          hue: i % 2 === 0 ? primaryHue : secondaryHue,
          sat,
          light: 78,
          size: 2.2,
          glowSize: 16,
          drag: 0.975,
          gravity: 0.038,
          decay: rand(0.013, 0.020),
          subBurst: i % 4 === 0,
        });
      }
      return;
    }

    const count = Math.round((type === 'peony' ? 114 : 92) * scale);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const ringFactor = type === 'peony' && i % 3 === 0 ? 0.56 : 1;
      const sp = rand(2.3, 6.2) * ringFactor * scale;
      spawnParticle({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        hue: i % 3 === 0 ? secondaryHue : (i % 5 === 0 ? accentHue : primaryHue),
        sat,
        light: i % 4 === 0 ? 88 : 72,
        size: rand(1.6, 2.4),
        glowSize: rand(11, 17),
        drag: 0.978,
        gravity: 0.04,
        decay: rand(0.0085, 0.016),
        flicker: Math.random() < 0.55,
      });
    }
  }

  function spawnMiniBurst(x, y, hue) {
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = rand(1.0, 3.2);
      spawnParticle({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        hue: hue + rand(-8, 8),
        sat: 55,
        light: 82,
        size: rand(1.2, 1.9),
        glowSize: 11,
        drag: 0.955,
        gravity: 0.036,
        decay: rand(0.022, 0.035),
        flicker: true,
      });
    }
  }

  function launchShell(targetX = null, targetY = null, forcedType = null, scale = 1) {
    if (shells.length >= MAX_SHELLS) return;
    const tx = targetX ?? rand(viewW * 0.14, viewW * 0.86);
    const ty = targetY ?? rand(viewH * 0.18, viewH * 0.45);
    const startX = tx + rand(-viewW * 0.07, viewW * 0.07);
    const startY = viewH + 12;

    const flightTime = rand(0.58, 0.86);
    const gravity = 320;
    const vx = (tx - startX) / flightTime;
    const vy = (ty - startY - 0.5 * gravity * flightTime * flightTime) / flightTime;

    shells.push({
      x: startX,
      y: startY,
      px: startX,
      py: startY,
      vx,
      vy,
      gravity,
      hue: 40,
      timer: 0,
      flightTime,
      forcedType,
      scale,
    });

    Sound.playLaunch(startX / viewW);
  }

  function fireSalvo(include2027 = true) {
    const count = 5;
    for (let i = 0; i < count; i++) {
      setTimeout(() => {
        const x = viewW * (0.16 + (0.68 * i) / (count - 1)) + rand(-22, 22);
        const y = rand(viewH * 0.20, viewH * 0.44);
        launchShell(x, y, i === 2 ? 'willow' : null, rand(0.95, 1.22));
      }, i * 165);
    }
    if (include2027) {
      setTimeout(() => {
        explodeFirework(viewW * 0.5, viewH * 0.39, 'text2027', 1.08);
        showBanner(3400);
        Sound.playChime();
      }, 980);
    }
  }

  function showBanner(duration = 3200) {
    burstBannerEl.classList.add('show');
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => {
      burstBannerEl.classList.remove('show');
    }, duration);
  }

  function cycleBlessing() {
    blessingIdx = (blessingIdx + 1) % BLESSINGS.length;
    blessingEl.classList.add('swap');
    setTimeout(() => {
      blessingEl.textContent = BLESSINGS[blessingIdx];
      blessingEl.classList.remove('swap');
    }, 300);
  }

  /* ======================== UI 同步与交互 ======================== */
  function syncSoundUI() {
    const on = Sound.enabled;
    soundIcon.innerHTML = on ? SVG_SOUND : SVG_MUTED;
    soundQuickIcon.innerHTML = on ? SVG_SOUND : SVG_MUTED;
    soundLabel.textContent = on ? '声音' : '静音';
    soundBtn.classList.toggle('active', on);
    soundBtn.setAttribute('aria-pressed', String(on));
    soundQuickBtn.classList.toggle('on', on);
  }

  function handleFirstInteraction() {
    if (firstInteracted) return;
    firstInteracted = true;
    hintEl.classList.add('hidden');
    if (Sound.enabled) {
      Sound.whenReady(() => Sound.startAmbience());
    }
  }

  let isPointerDown = false;
  let lastDragTime = 0;

  fxCanvas.addEventListener('pointerdown', (e) => {
    if (e.button && e.button !== 0) return;
    handleFirstInteraction();
    isPointerDown = true;

    const x = e.clientX;
    const y = e.clientY;

    explodeRedGlareFirework(x, y, rand(1.05, 1.28));
    const startX = x + rand(-24, 24);
    spawnParticle({
      x: startX, y: viewH,
      vx: (x - startX) * 0.08,
      vy: (y - viewH) * 0.09,
      hue: 356,
      sat: 98,
      light: 76,
      size: 2.6,
      glowSize: 22,
      drag: 0.9,
      gravity: 0,
      decay: 0.08,
      flicker: false,
    });
  });

  fxCanvas.addEventListener('pointermove', (e) => {
    if (!isPointerDown) return;
    const now = performance.now();
    if (now - lastDragTime < 52) return;
    lastDragTime = now;
    spawnMiniBurst(e.clientX, e.clientY, pick([352, 357, 2]));
    addFlash(e.clientX, e.clientY, 356, 98, 130, 0.24);
  });

  window.addEventListener('pointerup', () => { isPointerDown = false; });
  window.addEventListener('pointercancel', () => { isPointerDown = false; });

  // 微信内置浏览器兼容 + 任意交互自动唤醒音频（无需点击音量键）
  document.addEventListener('WeixinJSBridgeReady', () => {
    if (Sound.enabled) {
      Sound.unlockAndStart();
      unlockInWeixin();
    }
  }, false);

  const autoUnlockOnGesture = () => {
    if (Sound.enabled && (!Sound.ctx || Sound.ctx.state !== 'running')) {
      Sound.unlockAndStart();
    }
  };
  ['pointerdown', 'touchstart', 'touchend', 'click', 'keydown'].forEach((evt) => {
    window.addEventListener(evt, autoUnlockOnGesture, { capture: true, passive: true });
  });

  salvoBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    handleFirstInteraction();
    fireSalvo(true);
  });

  textBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    handleFirstInteraction();
    explodeFirework(viewW * 0.5, viewH * 0.39, 'text2027', 1.05);
    showBanner(2800);
    Sound.playChime();
  });

  autoBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    handleFirstInteraction();
    autoPlay = !autoPlay;
    autoBtn.classList.toggle('active', autoPlay);
    autoBtn.setAttribute('aria-pressed', String(autoPlay));
    autoLabel.textContent = autoPlay ? '自动' : '暂停';
  });

  const toggleSound = (e) => {
    e.stopPropagation();
    firstInteracted = true;
    hintEl.classList.add('hidden');
    const next = !Sound.enabled;
    Sound.setEnabled(next, next);
  };
  soundBtn.addEventListener('click', toggleSound);
  soundQuickBtn.addEventListener('click', toggleSound);

  blessingBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    handleFirstInteraction();
    cycleBlessing();
  });

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
      e.preventDefault();
      handleFirstInteraction();
      fireSalvo(false);
    } else if (e.key === 'm' || e.key === 'M') {
      toggleSound(e);
    }
  });

  /* ======================== 2027 跨年倒计时 ======================== */
  function updateCountdown() {
    const now = Date.now();
    const diff = TARGET_2027 - now;

    if (diff > 0) {
      const totalSec = Math.floor(diff / 1000);
      const h = Math.floor(totalSec / 3600);
      const m = Math.floor((totalSec % 3600) / 60);
      const s = totalSec % 60;
      const pad = (n) => String(n).padStart(2, '0');
      countdownEl.textContent = `MMXXVII  ·  ${pad(h)} : ${pad(m)} : ${pad(s)}`;
    } else {
      countdownEl.textContent = 'WELCOME TO MMXXVII';
      heroTitleEl.textContent = recipient ? personalizedTitle : '2027 新年快乐';
      if (!celebrated2027) {
        celebrated2027 = true;
        if (Math.abs(diff) < 120000) {
          fireSalvo(true);
          setTimeout(() => fireSalvo(true), 2200);
          showBanner(5500);
        }
      }
    }
  }
  updateCountdown();
  setInterval(updateCountdown, 500);

  /* ======================== 主渲染循环 ======================== */
  let lastTime = performance.now();
  let elapsed = 0;

  function renderSky(dt) {
    // 黑曜石深空丝绒渐变（高级中性暗色）
    const grad = skyCtx.createLinearGradient(0, 0, 0, viewH);
    grad.addColorStop(0.0, '#040407');
    grad.addColorStop(0.62, '#08090f');
    grad.addColorStop(1.0, '#10121b');
    skyCtx.fillStyle = grad;
    skyCtx.fillRect(0, 0, viewW, viewH);

    // 细腻星屑
    for (let i = 0; i < stars.length; i++) {
      const st = stars[i];
      const twinkle = 0.55 + 0.45 * Math.sin(elapsed * st.speed + st.phase);
      const alpha = st.a * twinkle;
      skyCtx.fillStyle = st.warm
        ? `rgba(246, 232, 200, ${alpha})`
        : `rgba(255, 255, 255, ${alpha})`;
      skyCtx.beginPath();
      skyCtx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
      skyCtx.fill();
    }

    // 动态香槟泛光
    skyCtx.save();
    skyCtx.globalCompositeOperation = 'lighter';
    for (let i = flashes.length - 1; i >= 0; i--) {
      const f = flashes[i];
      f.life -= f.decay * dt;
      if (f.life <= 0) {
        flashes.splice(i, 1);
        continue;
      }
      const a = f.alpha * f.life * f.life;
      const g = skyCtx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.radius);
      g.addColorStop(0, `hsla(${f.hue}, ${f.sat}%, 68%, ${a})`);
      g.addColorStop(0.45, `hsla(${f.hue}, ${f.sat}%, 48%, ${a * 0.4})`);
      g.addColorStop(1, `hsla(${f.hue}, ${f.sat}%, 30%, 0)`);
      skyCtx.fillStyle = g;
      skyCtx.fillRect(0, 0, viewW, viewH);
    }
    skyCtx.restore();

    // 极简天际线剪影
    skyCtx.fillStyle = '#030305';
    for (let i = 0; i < skyline.length; i++) {
      const b = skyline[i];
      skyCtx.fillRect(b.x, b.y, b.w, b.h);
    }
    for (let i = 0; i < windows.length; i++) {
      const win = windows[i];
      skyCtx.fillStyle = `rgba(229, 207, 160, ${win.a})`;
      skyCtx.fillRect(win.x, win.y, win.w, win.h);
    }
  }

  function stepAndRenderFX(dt) {
    const dt60 = Math.min(2.2, dt * 60);

    fxCtx.save();
    fxCtx.globalCompositeOperation = 'destination-out';
    fxCtx.fillStyle = `rgba(0, 0, 0, ${0.18 * Math.min(1.5, dt60)})`;
    fxCtx.fillRect(0, 0, viewW, viewH);
    fxCtx.restore();

    fxCtx.save();
    if (shakeMag > 0.1) {
      fxCtx.translate((Math.random() - 0.5) * shakeMag * 1.2, (Math.random() - 0.5) * shakeMag * 1.2);
      shakeMag *= Math.pow(0.06, dt);
    } else {
      shakeMag = 0;
    }

    fxCtx.globalCompositeOperation = 'lighter';

    for (let i = shells.length - 1; i >= 0; i--) {
      const s = shells[i];
      s.px = s.x;
      s.py = s.y;
      s.timer += dt;
      s.vy += s.gravity * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;

      if (Math.random() < 0.72) {
        spawnParticle({
          x: s.x,
          y: s.y,
          vx: rand(-0.38, 0.38),
          vy: rand(0.2, 1.0),
          hue: 40,
          sat: 50,
          light: 85,
          size: rand(1.0, 1.6),
          glowSize: 8,
          drag: 0.92,
          gravity: 0.02,
          decay: rand(0.048, 0.085),
          flicker: false,
        });
      }

      fxCtx.strokeStyle = 'rgba(246, 232, 200, 0.88)';
      fxCtx.lineWidth = 2.0;
      fxCtx.beginPath();
      fxCtx.moveTo(s.px, s.py);
      fxCtx.lineTo(s.x, s.y);
      fxCtx.stroke();

      const glow = getGlowSprite(40, 50, 82);
      fxCtx.drawImage(glow, s.x - 9, s.y - 9, 18, 18);

      if (s.timer >= s.flightTime) {
        shells.splice(i, 1);
        explodeFirework(s.x, s.y, s.forcedType, s.scale);
      }
    }

    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const sw = shockwaves[i];
      sw.life -= sw.decay * dt;
      if (sw.life <= 0) {
        shockwaves.splice(i, 1);
        continue;
      }
      sw.r += (sw.maxR - sw.r) * Math.min(1, dt * 8.5);
      fxCtx.strokeStyle = `hsla(${sw.hue}, ${sw.sat ?? 52}%, 84%, ${sw.life * (sw.alpha ?? 0.32)})`;
      fxCtx.lineWidth = (sw.width ?? 1.6) * sw.life + 0.4;
      fxCtx.beginPath();
      fxCtx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
      fxCtx.stroke();
    }

    // 点击红烟花强效炫光与镜头星芒
    for (let i = flares.length - 1; i >= 0; i--) {
      const fl = flares[i];
      fl.life -= fl.decay * dt;
      if (fl.life <= 0) {
        flares.splice(i, 1);
        continue;
      }
      const p = fl.life;
      const e = p * p;
      const baseR = 230 * fl.scale * (1.25 - 0.35 * p);

      // 外层炽红光晕 + 中心白炽过曝爆闪
      const halo = fxCtx.createRadialGradient(fl.x, fl.y, 0, fl.x, fl.y, baseR);
      halo.addColorStop(0.0, `rgba(255, 250, 245, ${0.95 * e})`);
      halo.addColorStop(0.14, `rgba(255, 110, 96, ${0.78 * e})`);
      halo.addColorStop(0.36, `rgba(255, 24, 36, ${0.46 * e})`);
      halo.addColorStop(0.68, `rgba(200, 0, 24, ${0.14 * e})`);
      halo.addColorStop(1.0, 'rgba(180, 0, 20, 0)');
      fxCtx.fillStyle = halo;
      fxCtx.beginPath();
      fxCtx.arc(fl.x, fl.y, baseR, 0, Math.PI * 2);
      fxCtx.fill();

      // 横向变形镜头光斑拉丝（Anamorphic Flare）
      fxCtx.save();
      fxCtx.translate(fl.x, fl.y);
      fxCtx.rotate(fl.angle);
      const streakW = Math.max(viewW * 0.62, 340) * fl.scale * (0.82 + 0.25 * (1 - p));
      const streakH = (12 + 26 * p) * fl.scale;
      const sg = fxCtx.createLinearGradient(-streakW, 0, streakW, 0);
      sg.addColorStop(0.0, 'rgba(255, 20, 30, 0)');
      sg.addColorStop(0.32, `rgba(255, 40, 48, ${0.42 * p})`);
      sg.addColorStop(0.5, `rgba(255, 242, 232, ${0.92 * p})`);
      sg.addColorStop(0.68, `rgba(255, 40, 48, ${0.42 * p})`);
      sg.addColorStop(1.0, 'rgba(255, 20, 30, 0)');
      fxCtx.fillStyle = sg;
      fxCtx.fillRect(-streakW, -streakH * 0.5, streakW * 2, streakH);

      // 六芒星放射炫光射线
      const rays = 6;
      const rayLen = 190 * fl.scale * (0.75 + 0.35 * (1 - p));
      for (let r = 0; r < rays; r++) {
        fxCtx.save();
        fxCtx.rotate((Math.PI * r) / (rays * 0.5) * 0.5);
        const rg = fxCtx.createLinearGradient(-rayLen, 0, rayLen, 0);
        rg.addColorStop(0.0, 'rgba(255, 30, 40, 0)');
        rg.addColorStop(0.45, `rgba(255, 130, 110, ${0.38 * p})`);
        rg.addColorStop(0.5, `rgba(255, 250, 245, ${0.72 * p})`);
        rg.addColorStop(0.55, `rgba(255, 130, 110, ${0.38 * p})`);
        rg.addColorStop(1.0, 'rgba(255, 30, 40, 0)');
        fxCtx.fillStyle = rg;
        const rh = (2.5 + 4 * p) * fl.scale;
        fxCtx.fillRect(-rayLen, -rh * 0.5, rayLen * 2, rh);
        fxCtx.restore();
      }
      fxCtx.restore();
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.px = p.x;
      p.py = p.y;
      p.age += dt;

      const dragFactor = Math.pow(p.drag, dt60);
      p.vx *= dragFactor;
      p.vy *= dragFactor;
      p.vy += p.gravity * dt60;
      p.x += p.vx * dt60;
      p.y += p.vy * dt60;
      p.alpha -= p.decay * dt60;

      if (p.alpha <= 0.015 || p.y > viewH + 40) {
        if (p.subBurst && p.alpha <= 0.05) {
          spawnMiniBurst(p.x, p.y, 40);
        }
        particles.splice(i, 1);
        continue;
      }

      const twinkle = p.flicker
        ? 0.55 + 0.45 * Math.sin(p.age * p.flickerFreq + p.phase)
        : 1;
      const a = Math.max(0, Math.min(1, p.alpha * twinkle));

      if (p.maxTrail) {
        fxCtx.strokeStyle = `hsla(${p.hue}, ${p.sat}%, ${p.light}%, ${a * 0.9})`;
        fxCtx.lineWidth = Math.max(0.7, p.size * (0.45 + 0.55 * p.alpha));
        fxCtx.lineCap = 'round';
        fxCtx.beginPath();
        fxCtx.moveTo(p.px, p.py);
        fxCtx.lineTo(p.x, p.y);
        fxCtx.stroke();
      }

      const gSize = p.glowSize * (0.55 + 0.55 * p.alpha);
      if (gSize > 4) {
        const sprite = getGlowSprite(p.hue, p.sat, p.light);
        fxCtx.globalAlpha = a * 0.65;
        fxCtx.drawImage(sprite, p.x - gSize * 0.5, p.y - gSize * 0.5, gSize, gSize);
        fxCtx.globalAlpha = 1;
      }
    }

    fxCtx.restore();
  }

  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    elapsed += dt;

    if (autoPlay) {
      autoTimer -= dt;
      if (autoTimer <= 0) {
        const roll = Math.random();
        if (roll < 0.22) {
          // 三连发扇形齐射，热闹磅礴
          launchShell(rand(viewW * 0.14, viewW * 0.32), rand(viewH * 0.20, viewH * 0.44), null, rand(0.9, 1.16));
          setTimeout(() => {
            launchShell(rand(viewW * 0.40, viewW * 0.60), rand(viewH * 0.16, viewH * 0.36), null, rand(1.0, 1.24));
          }, 150);
          setTimeout(() => {
            launchShell(rand(viewW * 0.68, viewW * 0.86), rand(viewH * 0.20, viewH * 0.44), null, rand(0.9, 1.16));
          }, 300);
          autoTimer = rand(0.95, 1.45);
        } else if (roll < 0.60) {
          // 双发对放
          launchShell(rand(viewW * 0.15, viewW * 0.44), rand(viewH * 0.18, viewH * 0.44), null, rand(0.88, 1.16));
          setTimeout(() => {
            launchShell(rand(viewW * 0.56, viewW * 0.85), rand(viewH * 0.18, viewH * 0.44), null, rand(0.88, 1.16));
          }, 160);
          autoTimer = rand(0.68, 1.12);
        } else if (roll < 0.68) {
          // 2027 主视觉礼花 + 两侧陪衬
          launchShell(viewW * 0.5, viewH * 0.39, 'text2027', 1.04);
          setTimeout(() => launchShell(viewW * 0.22, viewH * 0.32, 'willow', 0.95), 140);
          setTimeout(() => launchShell(viewW * 0.78, viewH * 0.32, 'willow', 0.95), 260);
          autoTimer = rand(1.6, 2.3);
        } else {
          // 紧凑单发保持夜空始终热闹不断档
          launchShell(null, null, null, rand(0.92, 1.24));
          autoTimer = rand(0.38, 0.72);
        }
      }
    }

    renderSky(dt);
    stepAndRenderFX(dt);
    requestAnimationFrame(loop);
  }

  // 开场四连发，进页面瞬间就热烈绽放
  setTimeout(() => launchShell(viewW * 0.26, viewH * 0.34, 'peony', 1.08), 120);
  setTimeout(() => launchShell(viewW * 0.50, viewH * 0.26, 'willow', 1.15), 280);
  setTimeout(() => launchShell(viewW * 0.74, viewH * 0.32, 'chrysanthemum', 1.08), 440);
  setTimeout(() => launchShell(viewW * 0.38, viewH * 0.36, 'star', 0.98), 660);
  requestAnimationFrame(loop);
})();
