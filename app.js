(() => {
  'use strict';

  /* =========================================================
   * UNIVERSAL WISHES DATASET (8 Categories)
   * ========================================================= */
  const WISH_CATEGORIES = [
    {
      id: 'happiness',
      label: 'Happiness',
      wishes: [
        'May 2027 bring unhurried afternoons, genuine laughter, and everyday moments that stay with you long after the calendar turns.',
        'Wishing you a year full of small, bright surprises that make ordinary days feel worthwhile.',
        'May joy find you naturally this year—in shared tables, good news, and quiet satisfaction.'
      ]
    },
    {
      id: 'health',
      label: 'Health',
      wishes: [
        'Here is to steady energy, restful sleep, and a body and mind that feel supported through every season of 2027.',
        'May this year give you the space to care for yourself without guilt and the strength to enjoy every mile.',
        'Wishing you clear skies, calm nerves, and lasting vitality in the months ahead.'
      ]
    },
    {
      id: 'success',
      label: 'Success',
      wishes: [
        'May 2027 reward your patience, sharpen your craft, and turn quiet preparation into meaningful milestones.',
        'Wishing you progress measured not only in results, but in the confidence you build along the way.',
        'May the right doors open at the right time—and may you recognize the work that earned them.'
      ]
    },
    {
      id: 'peace',
      label: 'Peace',
      wishes: [
        'May this year bring fewer rushed decisions, softer evenings, and a steadier sense of calm.',
        'Wishing you room to breathe, clarity when choices feel heavy, and comfort in your own rhythm.',
        'May 2027 leave you feeling grounded, whatever the pace of the world outside.'
      ]
    },
    {
      id: 'new-beginnings',
      label: 'New Beginnings',
      wishes: [
        'May 2027 welcome fresh chapters with curiosity rather than pressure, and courage without haste.',
        'Every January offers a clean margin—may you fill yours with projects, habits, and places you love.',
        'Here is to starting again where needed, continuing what works, and stepping forward with poise.'
      ]
    },
    {
      id: 'dreams-opportunities',
      label: 'Dreams and Opportunities',
      wishes: [
        'May the ambitions you have kept on hold finally meet the timing, support, and momentum they deserve.',
        'Wishing you thoughtful risks, generous mentors, and conversations that spark something lasting.',
        'May 2027 bring opportunities that stretch your abilities while respecting your values.'
      ]
    },
    {
      id: 'love-togetherness',
      label: 'Love and Togetherness',
      wishes: [
        'May your circle stay warm, forgiving, and close—across every distance and busy schedule.',
        'Wishing you friendships that listen well, families that show up, and belonging wherever you gather.',
        'May 2027 deepen the bonds that already matter most.'
      ]
    },
    {
      id: 'gratitude',
      label: 'Gratitude',
      wishes: [
        'May you notice the lessons in what worked, the grace in what passed, and the richness already in reach.',
        'Wishing you a year that turns appreciation into a daily habit rather than a once-a-year thought.',
        'May 2027 leave you with plenty to look back on with warmth.'
      ]
    }
  ];

  const ALL_WISHES = WISH_CATEGORIES.flatMap((cat) =>
    cat.wishes.map((text) => ({ text, category: cat.label }))
  );

  /* =========================================================
   * DOM REFERENCES
   * ========================================================= */
  const canvas = document.getElementById('sky-canvas');
  const ctx = canvas.getContext('2d');
  const header = document.getElementById('site-header');
  const openingScreen = document.getElementById('opening-screen');
  const experienceMain = document.getElementById('experience-main');
  const openBtn = document.getElementById('open-surprise-btn');
  const burstBtn = document.getElementById('burst-btn');
  const replayBtn = document.getElementById('replay-btn');
  const soundToggle = document.getElementById('sound-toggle');
  const soundText = document.getElementById('sound-text');
  const tabsContainer = document.getElementById('category-tabs');
  const wishGrid = document.getElementById('wish-grid');
  const randomWishText = document.getElementById('random-wish-text');
  const randomWishTheme = document.getElementById('random-wish-theme');
  const generateWishBtn = document.getElementById('generate-wish-btn');
  const copyRandomBtn = document.getElementById('copy-random-btn');
  const toast = document.getElementById('toast');

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isCompactViewport = () => window.innerWidth < 640;

  let width = 0;
  let height = 0;
  let hasStarted = false;
  let lastWishIndex = 0;
  let lastPopTime = 0;
  let toastTimer = null;

  /* =========================================================
   * AUDIO ENGINE (Unlocked on "Open Your Surprise")
   * ========================================================= */
  const AudioEngine = {
    ctx: null,
    master: null,
    ambienceGain: null,
    ambienceNodes: [],
    muted: false,
    unlocked: false,

    async unlockAndStart() {
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;

        if (!this.ctx) {
          this.ctx = new AudioCtx();
          this.master = this.ctx.createGain();
          this.master.gain.value = 0.72;
          this.master.connect(this.ctx.destination);

          this.ambienceGain = this.ctx.createGain();
          this.ambienceGain.gain.value = 0.0001;
          this.ambienceGain.connect(this.master);
        }

        if (this.ctx.state === 'suspended') {
          await this.ctx.resume();
        }

        this.unlocked = true;
        this.muted = false;
        this.updateUI();

        this.playOpeningChime();
        this.playTransitionWhoosh();
        this.playCelebrationSwell();
        this.startAmbience();
      } catch (_) {
        // Fail gracefully if audio hardware/policy blocks playback
      }
    },

    toggleMute() {
      if (!this.unlocked || !this.ctx || !this.master) return;
      this.muted = !this.muted;
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(this.muted ? 0.0001 : 0.72, now, 0.12);
      this.updateUI();
    },

    updateUI() {
      soundToggle.setAttribute('aria-pressed', String(this.muted));
      soundText.textContent = this.muted ? 'Muted' : 'Sound On';
    },

    startAmbience() {
      if (!this.ctx || this.ambienceNodes.length > 0) return;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 460;
      filter.connect(this.ambienceGain);

      const chord = [130.81, 196.0, 246.94, 293.66]; // Cmaj9 warm pad
      chord.forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = idx === 0 ? 'sine' : 'triangle';
        osc.frequency.value = freq;
        gain.gain.value = idx === 0 ? 0.075 : 0.03;
        osc.connect(gain);
        gain.connect(filter);
        osc.start();
        this.ambienceNodes.push(osc);
      });

      const now = this.ctx.currentTime;
      this.ambienceGain.gain.cancelScheduledValues(now);
      this.ambienceGain.gain.setValueAtTime(0.0001, now);
      this.ambienceGain.gain.exponentialRampToValueAtTime(0.35, now + 3.2);
    },

    playOpeningChime() {
      if (!this.unlocked || this.muted) return;
      const now = this.ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const t = now + i * 0.08;
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(0.11, t + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);
        osc.connect(gain);
        gain.connect(this.master);
        osc.start(t);
        osc.stop(t + 1.55);
      });
    },

    playTransitionWhoosh() {
      if (!this.unlocked || this.muted) return;
      const now = this.ctx.currentTime;
      const len = Math.floor(this.ctx.sampleRate * 0.9);
      const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

      const src = this.ctx.createBufferSource();
      src.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 1.8;
      filter.frequency.setValueAtTime(160, now);
      filter.frequency.exponentialRampToValueAtTime(860, now + 0.42);
      filter.frequency.exponentialRampToValueAtTime(200, now + 0.88);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.12, now + 0.28);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.89);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      src.start(now);
      src.stop(now + 0.9);
    },

    playCelebrationSwell() {
      if (!this.unlocked || this.muted) return;
      const now = this.ctx.currentTime + 0.35;
      [261.63, 329.63, 392.0, 493.88, 587.33].forEach((freq) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.045, now + 0.75);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 3.4);
        osc.connect(gain);
        gain.connect(this.master);
        osc.start(now);
        osc.stop(now + 3.5);
      });
    },

    playFireworkSoft() {
      if (!this.unlocked || this.muted) return;
      const now = performance.now();
      if (now - lastPopTime < 150) return;
      lastPopTime = now;

      const t = this.ctx.currentTime;
      const len = Math.floor(this.ctx.sampleRate * 0.36);
      const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * 0.08));
      }

      const src = this.ctx.createBufferSource();
      src.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 520 + Math.random() * 380;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.085, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      src.start(t);
      src.stop(t + 0.36);
    }
  };

  /* =========================================================
   * CANVAS: STARS, FIREWORKS & SUBTLE CONFETTI
   * ========================================================= */
  const PALETTE = ['#f6e4b5', '#e7c77b', '#f5f0e6', '#c7b8ea', '#9db8f0'];
  const stars = [];
  const rockets = [];
  const particles = [];
  const confetti = [];
  let autoShowTimer = null;

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    stars.length = 0;
    const count = isCompactViewport() ? 55 : 120;
    for (let i = 0; i < count; i++) {
      stars.push({
        x: Math.random() * width,
        y: Math.random() * height,
        r: Math.random() * 1.4 + 0.35,
        alpha: Math.random() * 0.6 + 0.15,
        phase: Math.random() * Math.PI * 2,
        speed: Math.random() * 0.012 + 0.003
      });
    }
  }

  function launchRocket(x = width * (0.15 + Math.random() * 0.7), targetY = height * (0.15 + Math.random() * 0.32)) {
    if (prefersReducedMotion) return;
    const styles = ['peony', 'chrysanthemum', 'willow'];
    rockets.push({
      x,
      y: height + 8,
      targetY,
      vy: -(Math.random() * 3.2 + 6.8),
      color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
      style: styles[Math.floor(Math.random() * styles.length)]
    });
  }

  function burstAt(x, y, color, style = 'peony') {
    AudioEngine.playFireworkSoft();
    const count = isCompactViewport() ? 30 : 54;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.18;
      const speed = style === 'willow'
        ? Math.random() * 2.1 + 0.8
        : Math.random() * 3.4 + 1.1;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        alpha: 1,
        decay: style === 'willow' ? 0.0085 : 0.013,
        gravity: style === 'willow' ? 0.055 : 0.03,
        size: style === 'chrysanthemum' ? 1.3 : 1.9,
        color
      });
    }
  }

  function spawnSubtleConfetti() {
    if (prefersReducedMotion) return;
    const count = isCompactViewport() ? 32 : 68;
    for (let i = 0; i < count; i++) {
      confetti.push({
        x: Math.random() * width,
        y: -15 - Math.random() * height * 0.25,
        w: Math.random() * 6 + 3,
        h: Math.random() * 3 + 1.8,
        vx: (Math.random() - 0.5) * 1.2,
        vy: Math.random() * 1.4 + 0.9,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.08,
        alpha: 0.78,
        color: PALETTE[i % PALETTE.length]
      });
    }
  }

  function startAutoFireworks() {
    stopAutoFireworks();
    if (prefersReducedMotion) return;

    launchRocket(width * 0.3, height * 0.25);
    setTimeout(() => launchRocket(width * 0.7, height * 0.22), 380);
    setTimeout(() => launchRocket(width * 0.5, height * 0.19), 760);

    autoShowTimer = setInterval(() => {
      if (hasStarted && document.visibilityState === 'visible') {
        launchRocket();
      }
    }, isCompactViewport() ? 2800 : 2100);
  }

  function stopAutoFireworks() {
    if (autoShowTimer) {
      clearInterval(autoShowTimer);
      autoShowTimer = null;
    }
  }

  function renderSky() {
    ctx.clearRect(0, 0, width, height);

    // Stars
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      if (!prefersReducedMotion) s.phase += s.speed;
      const a = Math.max(0.08, Math.min(0.9, s.alpha + Math.sin(s.phase) * 0.2));
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(245, 240, 230, ${a})`;
      ctx.fill();
    }

    // Rockets
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      r.y += r.vy;
      r.vy *= 0.985;
      ctx.beginPath();
      ctx.arc(r.x, r.y, 2, 0, Math.PI * 2);
      ctx.fillStyle = r.color;
      ctx.fill();

      if (r.y <= r.targetY || r.vy > -1.1) {
        burstAt(r.x, r.y, r.color, r.style);
        rockets.splice(i, 1);
      }
    }

    // Fireworks particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.985;
      p.vy += p.gravity;
      p.alpha -= p.decay;

      if (p.alpha <= 0) {
        particles.splice(i, 1);
        continue;
      }

      ctx.globalAlpha = p.alpha;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.fill();
    }

    // Subtle confetti
    for (let i = confetti.length - 1; i >= 0; i--) {
      const c = confetti[i];
      c.x += c.vx + Math.sin(c.rot) * 0.35;
      c.y += c.vy;
      c.rot += c.vRot;
      c.alpha -= 0.0022;

      if (c.alpha <= 0 || c.y > height + 20) {
        confetti.splice(i, 1);
        continue;
      }

      ctx.save();
      ctx.globalAlpha = c.alpha;
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.fillStyle = c.color;
      ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
      ctx.restore();
    }

    ctx.globalAlpha = 1;
    requestAnimationFrame(renderSky);
  }

  /* =========================================================
   * WISHES UI & RANDOM GENERATOR
   * ========================================================= */
  function renderCategoryTabs(activeId) {
    tabsContainer.innerHTML = '';
    WISH_CATEGORIES.forEach((cat) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.role = 'tab';
      btn.className = 'category-tab';
      btn.textContent = cat.label;
      btn.setAttribute('aria-selected', String(cat.id === activeId));
      btn.addEventListener('click', () => {
        renderCategoryTabs(cat.id);
        renderWishes(cat);
      });
      tabsContainer.appendChild(btn);
    });
  }

  function renderWishes(category) {
    wishGrid.innerHTML = '';
    category.wishes.forEach((text) => {
      const card = document.createElement('article');
      card.className = 'wish-card';

      const quote = document.createElement('p');
      quote.className = 'wish-card__text';
      quote.textContent = text;

      const footer = document.createElement('div');
      footer.className = 'wish-card__footer';

      const label = document.createElement('span');
      label.textContent = category.label;

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'copy-btn';
      copyBtn.textContent = 'Copy';
      copyBtn.addEventListener('click', () => copyToClipboard(text));

      footer.append(label, copyBtn);
      card.append(quote, footer);
      wishGrid.appendChild(card);
    });
  }

  function pickRandomWish() {
    let idx = Math.floor(Math.random() * ALL_WISHES.length);
    if (idx === lastWishIndex && ALL_WISHES.length > 1) {
      idx = (idx + 1) % ALL_WISHES.length;
    }
    lastWishIndex = idx;
    const item = ALL_WISHES[idx];

    randomWishText.classList.add('is-swapping');
    setTimeout(() => {
      randomWishText.textContent = item.text;
      randomWishTheme.textContent = item.category;
      randomWishText.classList.remove('is-swapping');
    }, 180);
  }

  async function copyToClipboard(text) {
    try {
      await navigator.clipboard.writeText(text);
      showToast('Wish copied to clipboard.');
    } catch (_) {
      showToast('Select the wish text to copy.');
    }
  }

  function showToast(message) {
    toast.textContent = message;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.hidden = true;
    }, 2400);
  }

  /* =========================================================
   * FLOW & INTERACTIONS
   * ========================================================= */
  async function openExperience() {
    await AudioEngine.unlockAndStart();

    openingScreen.classList.add('is-leaving');
    setTimeout(() => {
      openingScreen.hidden = true;
      experienceMain.hidden = false;
      header.hidden = false;
      hasStarted = true;

      void experienceMain.offsetWidth;
      experienceMain.classList.add('is-revealed');
      window.scrollTo({ top: 0, behavior: 'instant' });

      spawnSubtleConfetti();
      startAutoFireworks();
    }, prefersReducedMotion ? 10 : 580);
  }

  function replayOpening() {
    stopAutoFireworks();
    hasStarted = false;
    experienceMain.classList.remove('is-revealed');
    experienceMain.hidden = true;
    header.hidden = true;

    openingScreen.hidden = false;
    void openingScreen.offsetWidth;
    openingScreen.classList.remove('is-leaving');
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  openBtn.addEventListener('click', openExperience);
  replayBtn.addEventListener('click', replayOpening);
  soundToggle.addEventListener('click', () => AudioEngine.toggleMute());

  burstBtn.addEventListener('click', () => {
    launchRocket(width * (0.2 + Math.random() * 0.6), height * (0.16 + Math.random() * 0.25));
  });

  generateWishBtn.addEventListener('click', pickRandomWish);
  copyRandomBtn.addEventListener('click', () => copyToClipboard(randomWishText.textContent));

  // Interactive sky clicks/taps
  canvas.addEventListener('pointerdown', (e) => {
    if (!hasStarted || prefersReducedMotion) return;
    const x = e.clientX;
    const y = e.clientY;
    const color = PALETTE[Math.floor(Math.random() * PALETTE.length)];
    burstAt(x, y, color, 'peony');
  });

  window.addEventListener('resize', resizeCanvas);

  // Init
  renderCategoryTabs(WISH_CATEGORIES[0].id);
  renderWishes(WISH_CATEGORIES[0]);
  resizeCanvas();
  requestAnimationFrame(renderSky);
})();
const owner = {
  name: "Your Name",
  x: "Your X profile",
  github: "Your GitHub profile",
  email: "Your email"
};
