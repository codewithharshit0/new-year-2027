(() => {
  'use strict';

  // DOM Elements
  const canvas = document.getElementById('scene-canvas');
  const ctx = canvas.getContext('2d');
  const introScreen = document.getElementById('intro-screen');
  const revealScreen = document.getElementById('reveal-screen');
  const openBtn = document.getElementById('open-btn');
  const replayBtn = document.getElementById('replay-btn');
  const soundToggle = document.getElementById('sound-toggle');
  const soundIcon = document.getElementById('sound-icon');
  const soundLabel = document.getElementById('sound-label');
  const musicToggle = document.getElementById('music-toggle');
  const musicLabel = document.getElementById('music-label');

  // Motion & Device Checks
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isSmallScreen = () => window.innerWidth < 600;

  // App State
  let currentScreen = 'intro';
  let fireworkTimer = null;
  let width = 0;
  let height = 0;
  let dpr = 1;

  // Particles
  const stars = [];
  const fireworks = [];
  const sparks = [];

  /* =========================================================
   * 1. LIGHTWEIGHT WEB AUDIO ENGINE (Zero external files)
   * ========================================================= */
  const SoundEngine = {
    ctx: null,
    masterGain: null,
    ambientGain: null,
    ambientNodes: [],
    enabled: false,
    musicEnabled: true,

    init() {
      if (this.ctx) return;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.7;
      this.masterGain.connect(this.ctx.destination);

      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = 0;
      this.ambientGain.connect(this.masterGain);
    },

    async toggle() {
      this.init();
      if (!this.ctx) return false;

      if (this.ctx.state === 'suspended') {
        await this.ctx.resume();
      }

      this.enabled = !this.enabled;
      if (this.enabled) {
        this.playClick();
        if (this.musicEnabled) this.startAmbience();
      } else {
        this.stopAmbience();
      }
      return this.enabled;
    },

    toggleMusic() {
      this.musicEnabled = !this.musicEnabled;
      if (!this.enabled) return this.musicEnabled;

      if (this.musicEnabled) {
        this.startAmbience();
      } else {
        this.stopAmbience();
      }
      return this.musicEnabled;
    },

    startAmbience() {
      if (!this.ctx || this.ambientNodes.length > 0) return;

      // Warm, subtle Dmaj9 ambient drone
      const freqs = [146.83, 220.0, 277.18, 329.63];
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 520;
      filter.connect(this.ambientGain);

      freqs.forEach((f, i) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = i % 2 === 0 ? 'sine' : 'triangle';
        osc.frequency.value = f;
        gain.gain.value = i === 0 ? 0.08 : 0.035;
        osc.connect(gain);
        gain.connect(filter);
        osc.start();
        this.ambientNodes.push({ osc, gain });
      });

      const now = this.ctx.currentTime;
      this.ambientGain.gain.cancelScheduledValues(now);
      this.ambientGain.gain.setValueAtTime(this.ambientGain.gain.value, now);
      this.ambientGain.gain.linearRampToValueAtTime(0.45, now + 2.5);
    },

    stopAmbience() {
      if (!this.ctx || !this.ambientGain) return;
      const now = this.ctx.currentTime;
      this.ambientGain.gain.cancelScheduledValues(now);
      this.ambientGain.gain.setValueAtTime(this.ambientGain.gain.value, now);
      this.ambientGain.gain.linearRampToValueAtTime(0, now + 0.8);

      const nodes = this.ambientNodes;
      this.ambientNodes = [];
      setTimeout(() => {
        nodes.forEach(({ osc }) => {
          try { osc.stop(); osc.disconnect(); } catch (_) {}
        });
      }, 900);
    },

    playClick() {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.exponentialRampToValueAtTime(440, now + 0.06);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.08);
    },

    playChime() {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime;
      const notes = [587.33, 739.99, 880.0, 1174.66]; // D major arpeggio
      notes.forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const start = now + idx * 0.09;
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(0.14, start + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.8);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(start);
        osc.stop(start + 1.85);
      });
    },

    playWhoosh() {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime;
      const bufferSize = this.ctx.sampleRate * 1.1;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 1.6;
      filter.frequency.setValueAtTime(180, now);
      filter.frequency.exponentialRampToValueAtTime(920, now + 0.45);
      filter.frequency.exponentialRampToValueAtTime(220, now + 1.0);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.3);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.05);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      noise.start(now);
      noise.stop(now + 1.1);
    },

    playCelebrationSwell() {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime;
      const chord = [293.66, 369.99, 440.0, 554.37, 659.25];
      chord.forEach((freq) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.055, now + 0.7);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 3.2);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 3.3);
      });
    },

    playFireworkPop() {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime;
      const bufferSize = this.ctx.sampleRate * 0.45;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * 0.1));
      }

      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 600 + Math.random() * 450;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      noise.start(now);
      noise.stop(now + 0.45);
    }
  };

  /* =========================================================
   * 2. CANVAS VISUALS (Stars & Tasteful Fireworks)
   * ========================================================= */
  const PALETTE = ['#f7e3b0', '#e6c67c', '#f4efe6', '#d8b4f8', '#ffdf9e'];

  function resizeCanvas() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    initStars();
  }

  function initStars() {
    stars.length = 0;
    const count = isSmallScreen() ? 55 : 110;
    for (let i = 0; i < count; i++) {
      stars.push({
        x: Math.random() * width,
        y: Math.random() * height,
        radius: Math.random() * 1.4 + 0.3,
        baseAlpha: Math.random() * 0.55 + 0.2,
        twinkleSpeed: Math.random() * 0.015 + 0.004,
        phase: Math.random() * Math.PI * 2,
        driftY: -(Math.random() * 0.08 + 0.02)
      });
    }
  }

  function launchFirework(customX) {
    if (prefersReducedMotion) return;
    const x = typeof customX === 'number'
      ? customX
      : width * (0.14 + Math.random() * 0.72);
    const targetY = height * (0.14 + Math.random() * 0.34);

    fireworks.push({
      x,
      y: height + 10,
      targetY,
      vy: -(Math.random() * 3.5 + 6.5),
      color: PALETTE[Math.floor(Math.random() * PALETTE.length)]
    });
  }

  function createBurst(x, y, color) {
    SoundEngine.playFireworkPop();
    const count = isSmallScreen() ? 32 : 52;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.15;
      const speed = Math.random() * 2.8 + 1.1;
      sparks.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        alpha: 1,
        decay: Math.random() * 0.012 + 0.01,
        radius: Math.random() * 1.8 + 0.8,
        color
      });
    }
  }

  function startFireworkShow() {
    stopFireworkShow();
    if (prefersReducedMotion) return;

    // Gentle opening trio
    launchFirework(width * 0.32);
    setTimeout(() => launchFirework(width * 0.68), 420);
    setTimeout(() => launchFirework(width * 0.5), 880);

    fireworkTimer = setInterval(() => {
      if (currentScreen === 'reveal' && document.visibilityState === 'visible') {
        launchFirework();
      }
    }, isSmallScreen() ? 2200 : 1700);
  }

  function stopFireworkShow() {
    if (fireworkTimer) {
      clearInterval(fireworkTimer);
      fireworkTimer = null;
    }
  }

  function render() {
    ctx.clearRect(0, 0, width, height);

    // Draw twinkling floating stars
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      if (!prefersReducedMotion) {
        s.phase += s.twinkleSpeed;
        s.y += s.driftY;
        if (s.y < -4) {
          s.y = height + 4;
          s.x = Math.random() * width;
        }
      }
      const alpha = s.baseAlpha + Math.sin(s.phase) * 0.22;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(244, 239, 230, ${Math.max(0.08, Math.min(0.95, alpha))})`;
      ctx.fill();
    }

    // Update & draw rising firework rockets
    for (let i = fireworks.length - 1; i >= 0; i--) {
      const f = fireworks[i];
      f.y += f.vy;
      f.vy *= 0.985;

      ctx.beginPath();
      ctx.arc(f.x, f.y, 2, 0, Math.PI * 2);
      ctx.fillStyle = f.color;
      ctx.fill();

      if (f.y <= f.targetY || f.vy > -1.2) {
        createBurst(f.x, f.y, f.color);
        fireworks.splice(i, 1);
      }
    }

    // Update & draw burst sparks
    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.032; // soft gravity
      p.vx *= 0.985;
      p.alpha -= p.decay;

      if (p.alpha <= 0) {
        sparks.splice(i, 1);
        continue;
      }

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = p.alpha;
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    requestAnimationFrame(render);
  }

  /* =========================================================
   * 3. SCREEN TRANSITIONS & INTERACTIONS
   * ========================================================= */
  function showReveal() {
    if (currentScreen === 'reveal') return;
    currentScreen = 'reveal';

    SoundEngine.playClick();
    SoundEngine.playChime();
    SoundEngine.playWhoosh();

    introScreen.classList.remove('screen--active');
    introScreen.classList.add('screen--exiting');
    introScreen.setAttribute('aria-hidden', 'true');

    setTimeout(() => {
      introScreen.hidden = true;
      introScreen.classList.remove('screen--exiting');

      revealScreen.hidden = false;
      revealScreen.setAttribute('aria-hidden', 'false');

      // Force reflow so staggered transitions play cleanly
      void revealScreen.offsetWidth;
      revealScreen.classList.add('screen--active');

      SoundEngine.playCelebrationSwell();
      startFireworkShow();
    }, prefersReducedMotion ? 10 : 620);
  }

  function replayGreeting() {
    if (currentScreen !== 'reveal') return;
    currentScreen = 'intro';

    SoundEngine.playClick();
    stopFireworkShow();
    fireworks.length = 0;

    revealScreen.classList.remove('screen--active');
    revealScreen.classList.add('screen--exiting');
    revealScreen.setAttribute('aria-hidden', 'true');

    setTimeout(() => {
      revealScreen.hidden = true;
      revealScreen.classList.remove('screen--exiting');

      introScreen.hidden = false;
      introScreen.setAttribute('aria-hidden', 'false');

      void introScreen.offsetWidth;
      introScreen.classList.add('screen--active');
    }, prefersReducedMotion ? 10 : 520);
  }

  // Event Listeners
  openBtn.addEventListener('click', showReveal);
  replayBtn.addEventListener('click', replayGreeting);

  soundToggle.addEventListener('click', async () => {
    const isOn = await SoundEngine.toggle();
    soundToggle.setAttribute('aria-pressed', String(isOn));
    soundIcon.textContent = isOn ? '🔊' : '🔇';
    soundLabel.textContent = isOn ? 'Sound On' : 'Sound Off';
    musicToggle.hidden = !isOn;
  });

  musicToggle.addEventListener('click', () => {
    const isMusicOn = SoundEngine.toggleMusic();
    musicToggle.setAttribute('aria-pressed', String(isMusicOn));
    musicLabel.textContent = isMusicOn ? 'Ambience On' : 'Ambience Off';
  });

  window.addEventListener('resize', resizeCanvas);

  // Initialize
  resizeCanvas();
  requestAnimationFrame(render);
})();
