const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d', { alpha: false });

const startScreen = document.getElementById('startScreen');
const levelCompleteScreen = document.getElementById('levelCompleteScreen');
const pauseOverlay = document.getElementById('pauseOverlay');
const hud = document.getElementById('hud');
const controls = document.getElementById('controls');

const startButton = document.getElementById('startButton');
const nextLevelButton = document.getElementById('nextLevelButton');
const musicButton = document.getElementById('musicButton');
const pauseButton = document.getElementById('pauseButton');
const resumeButton = document.getElementById('resumeButton');
const restartButton = document.getElementById('restartButton');

const levelText = document.getElementById('levelText');
const scoreText = document.getElementById('scoreText');
const messageText = document.getElementById('messageText');
const levelCompleteTitle = document.getElementById('levelCompleteTitle');
const levelCompleteCopy = document.getElementById('levelCompleteCopy');

const TAU = Math.PI * 2;
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const lerp = (a, b, t) => a + (b - a) * t;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const rand = (min, max) => min + Math.random() * (max - min);

let dpr = 1;
let W = 0;
let H = 0;
let worldScale = 1;
let running = false;
let paused = false;
let lastTime = 0;
let elapsed = 0;
let confetti = [];
let sparkles = [];
let ripples = [];
let dragonflies = [];
let flowers = [];
let grassBlades = [];

const pond = { cx: 0, cy: 0, rx: 0, ry: 0 };
const basket = { x: 0, y: 0, r: 60 };
const dock = { dropX: 0, dropY: 0, endX: 0, endY: 0, w: 0 };
const ducky = {
  x: 0,
  y: 0,
  targetX: 0,
  targetY: 0,
  r: 42,
  angle: 0,
  carrying: null,
  wobble: 0,
  happyTimer: 0,
  dragging: false
};

const eggColours = [
  { name: 'pink', fill: '#ff87bd', shadow: '#d84d89' },
  { name: 'blue', fill: '#83cfff', shadow: '#3a98d1' },
  { name: 'yellow', fill: '#ffe86e', shadow: '#e3b829' },
  { name: 'purple', fill: '#caa2ff', shadow: '#8e64d7' },
  { name: 'green', fill: '#9ef090', shadow: '#59b85c' },
  { name: 'orange', fill: '#ffb45d', shadow: '#db7430' }
];

const levelConfigs = [
  {
    name: 'Sunny Pond',
    total: 3,
    obstacles: 1,
    hidden: 0,
    colourHunt: false,
    message: 'Find an egg Ducky!'
  },
  {
    name: 'Lily Pad Lane',
    total: 4,
    obstacles: 3,
    hidden: 0,
    colourHunt: false,
    message: 'Swim round the lily pads!'
  },
  {
    name: 'Rainbow Eggs',
    total: 5,
    obstacles: 3,
    hidden: 0,
    colourHunt: true,
    message: 'Find the matching egg!'
  },
  {
    name: 'Reed Hideout',
    total: 5,
    obstacles: 4,
    hidden: 3,
    colourHunt: true,
    message: 'Some eggs are hiding!'
  },
  {
    name: 'Golden Garden',
    total: 6,
    obstacles: 5,
    hidden: 3,
    colourHunt: true,
    message: 'Fill the basket Ducky!'
  }
];

const state = {
  levelIndex: 0,
  delivered: 0,
  eggs: [],
  obstacles: [],
  targetColour: null,
  started: false,
  levelFinished: false,
  messageTimer: 0,
  message: 'Find an egg Ducky!'
};

class GardenAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.fxGain = null;
    this.musicOn = true;
    this.musicTimer = null;
    this.step = 0;
    this.notes = [523.25, 659.25, 783.99, 659.25, 587.33, 698.46, 880.0, 783.99];
  }

  async start() {
    if (!this.ctx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.fxGain = this.ctx.createGain();
      this.master.gain.value = 0.55;
      this.musicGain.gain.value = this.musicOn ? 0.16 : 0;
      this.fxGain.gain.value = 0.55;
      this.musicGain.connect(this.master);
      this.fxGain.connect(this.master);
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') await this.ctx.resume();
    this.startMusicLoop();
  }

  startMusicLoop() {
    if (this.musicTimer || !this.ctx) return;
    this.musicTimer = setInterval(() => this.playMusicNote(), 520);
    this.playMusicNote();
  }

  playMusicNote() {
    if (!this.ctx || !this.musicOn) return;
    const now = this.ctx.currentTime;
    const freq = this.notes[this.step % this.notes.length];
    this.step += 1;
    this.tone(freq, 0.42, 'sine', this.musicGain, 0.018, now);
    if (this.step % 4 === 0) this.tone(freq / 2, 0.55, 'triangle', this.musicGain, 0.012, now + 0.02);
  }

  tone(freq, dur, type, destination, volume, start = this.ctx.currentTime) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(gain);
    gain.connect(destination);
    osc.start(start);
    osc.stop(start + dur + 0.04);
  }

  noise(dur, destination, volume = 0.07) {
    if (!this.ctx) return;
    const bufferSize = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    const source = this.ctx.createBufferSource();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1300;
    gain.gain.value = volume;
    source.buffer = buffer;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(destination);
    source.start();
  }

  setMusic(on) {
    this.musicOn = on;
    if (this.musicGain) this.musicGain.gain.setTargetAtTime(on ? 0.16 : 0, this.ctx.currentTime, 0.08);
  }

  pickup() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.tone(784, 0.12, 'sine', this.fxGain, 0.10, now);
    this.tone(1046, 0.15, 'sine', this.fxGain, 0.09, now + 0.08);
  }

  deliver() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    [659, 784, 988, 1175].forEach((f, i) => this.tone(f, 0.22, 'triangle', this.fxGain, 0.10, now + i * 0.08));
    this.noise(0.18, this.fxGain, 0.045);
  }

  wrong() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.tone(330, 0.14, 'sine', this.fxGain, 0.07, now);
    this.tone(294, 0.16, 'sine', this.fxGain, 0.05, now + 0.09);
  }

  splash() {
    if (!this.ctx) return;
    this.noise(0.12, this.fxGain, 0.025);
  }

  levelWin() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.28, 'triangle', this.fxGain, 0.12, now + i * 0.10));
  }
}

const audio = new GardenAudio();

function resize() {
  dpr = clamp(window.devicePixelRatio || 1, 1, 2);
  W = Math.floor(window.innerWidth);
  H = Math.floor(window.innerHeight);
  canvas.width = Math.floor(W * dpr);
  canvas.height = Math.floor(H * dpr);
  canvas.style.width = `${W}px`;
  canvas.style.height = `${H}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  worldScale = clamp(Math.min(W / 390, H / 720), 0.82, 1.38);
  layoutWorld();
  if (state.started) resetLevel(false);
}

function layoutWorld() {
  pond.cx = W * 0.50;
  pond.cy = H * 0.53;
  pond.rx = Math.min(W * 0.48, 355 * worldScale);
  pond.ry = Math.min(H * 0.37, 315 * worldScale);
  if (W > H) {
    pond.rx = Math.min(W * 0.38, 450 * worldScale);
    pond.ry = Math.min(H * 0.42, 250 * worldScale);
  }
  basket.r = 52 * worldScale;
  const edgeBias = W > H ? 0.84 : 0.64;
  const bankX = pond.cx + pond.rx * edgeBias;
  const bankY = pond.cy + pond.ry * 0.10;
  basket.x = clamp(bankX + basket.r * 0.52, basket.r + 18, W - basket.r - 18);
  basket.y = clamp(bankY - basket.r * 0.18, 118 * worldScale, H - basket.r - 86);
  const reachableDrop = clampToPond(basket.x - basket.r * 0.78, basket.y + basket.r * 0.43, 0.91);
  dock.dropX = reachableDrop.x;
  dock.dropY = reachableDrop.y;
  dock.endX = basket.x;
  dock.endY = basket.y + basket.r * 0.35;
  dock.w = basket.r * 1.15;
  ducky.r = 37 * worldScale;
  ducky.x = pond.cx - pond.rx * 0.18;
  ducky.y = pond.cy + pond.ry * 0.12;
  ducky.targetX = ducky.x;
  ducky.targetY = ducky.y;
  buildDecor();
}

function buildDecor() {
  flowers = [];
  grassBlades = [];
  dragonflies = [];
  const flowerCount = Math.floor(clamp((W * H) / 17000, 18, 62));
  for (let i = 0; i < flowerCount; i++) {
    const p = randomLandPoint(20);
    flowers.push({
      x: p.x,
      y: p.y,
      size: rand(7, 14) * worldScale,
      petals: Math.floor(rand(5, 7)),
      hue: rand(0, 360),
      sway: rand(0, TAU)
    });
  }
  const grassCount = Math.floor(clamp((W * H) / 12500, 28, 95));
  for (let i = 0; i < grassCount; i++) {
    const p = randomLandPoint(8);
    grassBlades.push({ x: p.x, y: p.y, h: rand(10, 25) * worldScale, sway: rand(0, TAU) });
  }
  for (let i = 0; i < 4; i++) {
    dragonflies.push({ x: rand(30, W - 30), y: rand(90, H * 0.65), a: rand(0, TAU), speed: rand(0.35, 0.75), wing: rand(0, TAU) });
  }
}

function randomLandPoint(margin = 10) {
  for (let attempts = 0; attempts < 300; attempts++) {
    const x = rand(margin, W - margin);
    const y = rand(70, H - 60);
    if (!insidePond(x, y, 1.08) && Math.hypot(x - basket.x, y - basket.y) > basket.r * 1.4) return { x, y };
  }
  return { x: rand(20, W - 20), y: rand(80, H - 80) };
}

function insidePond(x, y, scale = 1) {
  const nx = (x - pond.cx) / (pond.rx * scale);
  const ny = (y - pond.cy) / (pond.ry * scale);
  const wobble = 0.06 * Math.sin(nx * 5 + elapsed * 0.6) + 0.04 * Math.cos(ny * 6 - elapsed * 0.4);
  return nx * nx + ny * ny <= 1 + wobble;
}

function clampToPond(x, y, edge = 0.94) {
  const dx = x - pond.cx;
  const dy = y - pond.cy;
  const nx = dx / (pond.rx * edge);
  const ny = dy / (pond.ry * edge);
  const value = nx * nx + ny * ny;
  if (value <= 1) return { x, y };
  const factor = 1 / Math.sqrt(value);
  return {
    x: pond.cx + dx * factor,
    y: pond.cy + dy * factor
  };
}

function randomPondPoint(edge = 0.78) {
  for (let attempts = 0; attempts < 300; attempts++) {
    const a = rand(0, TAU);
    const r = Math.sqrt(rand(0.05, edge));
    const x = pond.cx + Math.cos(a) * pond.rx * r;
    const y = pond.cy + Math.sin(a) * pond.ry * r;
    if (Math.hypot(x - basket.x, y - basket.y) > basket.r * 1.65 && Math.hypot(x - ducky.x, y - ducky.y) > ducky.r * 3) return { x, y };
  }
  return { x: pond.cx, y: pond.cy };
}

function resetLevel(resetDucky = true) {
  const cfg = levelConfigs[state.levelIndex % levelConfigs.length];
  state.delivered = 0;
  state.eggs = [];
  state.obstacles = [];
  state.levelFinished = false;
  state.message = cfg.message;
  state.messageTimer = 1.2;
  confetti = [];
  sparkles = [];
  ripples = [];

  if (resetDucky) {
    ducky.x = pond.cx - pond.rx * 0.25;
    ducky.y = pond.cy + pond.ry * 0.05;
    ducky.targetX = ducky.x;
    ducky.targetY = ducky.y;
    ducky.carrying = null;
  }

  for (let i = 0; i < cfg.obstacles; i++) {
    let p = randomPondPoint(0.88);
    if (Math.hypot(p.x - ducky.x, p.y - ducky.y) < ducky.r * 4) p = randomPondPoint(0.88);
    state.obstacles.push({
      x: p.x,
      y: p.y,
      r: rand(28, 45) * worldScale,
      type: i % 2 === 0 ? 'lily' : 'reeds',
      spin: rand(0, TAU)
    });
  }

  const availableColours = shuffle([...eggColours]).slice(0, Math.max(cfg.total, 4));
  for (let i = 0; i < cfg.total; i++) {
    let p = randomPondPoint(0.88);
    let safety = 0;
    while ((tooCloseToObstacles(p, 68 * worldScale) || state.eggs.some(e => Math.hypot(e.x - p.x, e.y - p.y) < 75 * worldScale)) && safety < 200) {
      p = randomPondPoint(0.88);
      safety += 1;
    }
    const colour = availableColours[i % availableColours.length];
    const hidden = i < cfg.hidden;
    state.eggs.push({
      id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${i}`,
      x: p.x,
      y: p.y,
      baseX: p.x,
      baseY: p.y,
      r: 20 * worldScale,
      colour,
      found: false,
      delivered: false,
      hidden,
      revealed: !hidden,
      bob: rand(0, TAU),
      onPad: Math.random() > 0.45
    });
  }

  chooseTargetColour();
  updateHud();
}

function tooCloseToObstacles(p, padding) {
  return state.obstacles.some(o => Math.hypot(o.x - p.x, o.y - p.y) < o.r + padding);
}

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function chooseTargetColour() {
  const cfg = levelConfigs[state.levelIndex % levelConfigs.length];
  if (!cfg.colourHunt) {
    state.targetColour = null;
    return;
  }
  const next = state.eggs.find(e => !e.delivered && !e.found);
  state.targetColour = next ? next.colour.name : null;
  if (state.targetColour) setMessage(`Find the ${state.targetColour} egg Ducky!`, 2.2);
}

function setMessage(text, seconds = 1.8) {
  state.message = text;
  state.messageTimer = seconds;
  updateHud();
}

function updateHud() {
  const cfg = levelConfigs[state.levelIndex % levelConfigs.length];
  levelText.textContent = `${state.levelIndex + 1}`;
  scoreText.textContent = `${state.delivered}/${cfg.total}`;
  messageText.textContent = state.message;
}

function pointerPosition(event) {
  const rect = canvas.getBoundingClientRect();
  const source = event.touches ? event.touches[0] : event;
  return { x: source.clientX - rect.left, y: source.clientY - rect.top };
}

function onPointerStart(event) {
  if (!running || paused || state.levelFinished) return;
  event.preventDefault();
  const p = pointerPosition(event);
  const dd = Math.hypot(p.x - ducky.x, p.y - ducky.y);
  ducky.dragging = dd < ducky.r * 2.2 || insidePond(p.x, p.y, 1.1);
  if (ducky.dragging) moveDuckyTarget(p);
}

function onPointerMove(event) {
  if (!ducky.dragging || !running || paused || state.levelFinished) return;
  event.preventDefault();
  moveDuckyTarget(pointerPosition(event));
}

function onPointerEnd() {
  ducky.dragging = false;
}

function moveDuckyTarget(p) {
  const edgeP = clampToPond(p.x, p.y, 0.93);
  ducky.targetX = edgeP.x;
  ducky.targetY = edgeP.y;
  if (Math.random() > 0.75) addRipple(ducky.x, ducky.y, 1);
}

canvas.addEventListener('mousedown', onPointerStart);
window.addEventListener('mousemove', onPointerMove);
window.addEventListener('mouseup', onPointerEnd);
canvas.addEventListener('touchstart', onPointerStart, { passive: false });
canvas.addEventListener('touchmove', onPointerMove, { passive: false });
canvas.addEventListener('touchend', onPointerEnd);
canvas.addEventListener('touchcancel', onPointerEnd);

startButton.addEventListener('click', async () => {
  await audio.start();
  state.started = true;
  running = true;
  paused = false;
  startScreen.classList.add('hidden');
  hud.classList.remove('hidden');
  controls.classList.remove('hidden');
  resetLevel(true);
  lastTime = performance.now();
  requestAnimationFrame(loop);
});

musicButton.addEventListener('click', async () => {
  await audio.start();
  audio.setMusic(!audio.musicOn);
  musicButton.textContent = audio.musicOn ? 'Music On' : 'Music Off';
  musicButton.setAttribute('aria-pressed', String(audio.musicOn));
});

pauseButton.addEventListener('click', () => pauseGame());
resumeButton.addEventListener('click', () => resumeGame());
restartButton.addEventListener('click', () => {
  resetLevel(true);
  paused = false;
  running = true;
  pauseOverlay.classList.add('hidden');
  setMessage('Find an egg Ducky!', 1.5);
});

function pauseGame() {
  if (!running || state.levelFinished) return;
  paused = true;
  pauseOverlay.classList.remove('hidden');
  pauseButton.textContent = 'Paused';
  pauseButton.setAttribute('aria-pressed', 'true');
}

function resumeGame() {
  if (!state.started) return;
  paused = false;
  pauseOverlay.classList.add('hidden');
  pauseButton.textContent = 'Pause';
  pauseButton.setAttribute('aria-pressed', 'false');
  lastTime = performance.now();
  requestAnimationFrame(loop);
}

function loop(now) {
  if (!running || paused) return;
  const dt = clamp((now - lastTime) / 1000, 0, 0.033);
  lastTime = now;
  elapsed += dt;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

function update(dt) {
  if (state.messageTimer > 0) {
    state.messageTimer -= dt;
    if (state.messageTimer <= 0) {
      const cfg = levelConfigs[state.levelIndex % levelConfigs.length];
      if (ducky.carrying) state.message = 'Take the egg to the basket!';
      else if (state.targetColour) state.message = `Find the ${state.targetColour} egg Ducky!`;
      else state.message = cfg.message;
      updateHud();
    }
  }

  ducky.wobble += dt * 6;
  ducky.happyTimer = Math.max(0, ducky.happyTimer - dt);

  const prev = { x: ducky.x, y: ducky.y };
  const speed = ducky.dragging ? 0.38 : 0.18;
  ducky.x = lerp(ducky.x, ducky.targetX, speed);
  ducky.y = lerp(ducky.y, ducky.targetY, speed);

  resolveObstacleCollisions();
  if (Math.hypot(ducky.x - prev.x, ducky.y - prev.y) > 1) {
    ducky.angle = Math.atan2(ducky.y - prev.y, ducky.x - prev.x);
    if (Math.random() > 0.93) {
      addRipple(ducky.x - Math.cos(ducky.angle) * ducky.r * 0.5, ducky.y - Math.sin(ducky.angle) * ducky.r * 0.5, 0.8);
      if (Math.random() > 0.65) audio.splash();
    }
  }

  for (const egg of state.eggs) {
    if (egg.hidden && !egg.revealed && Math.hypot(egg.x - ducky.x, egg.y - ducky.y) < 95 * worldScale) {
      egg.revealed = true;
      sparkleBurst(egg.x, egg.y, egg.colour.fill, 10);
      setMessage('You found a hidden egg!', 1.6);
      audio.pickup();
    }
  }

  if (!ducky.carrying) checkEggPickup();
  else {
    ducky.carrying.x = ducky.x + Math.cos(ducky.angle + 1.95) * ducky.r * 0.82;
    ducky.carrying.y = ducky.y + Math.sin(ducky.angle + 1.95) * ducky.r * 0.82 - Math.sin(elapsed * 9) * 3;
    checkBasketDrop();
  }

  updateParticles(dt);
  updateDragonflies(dt);
}

function resolveObstacleCollisions() {
  for (const o of state.obstacles) {
    const dx = ducky.x - o.x;
    const dy = ducky.y - o.y;
    const minD = ducky.r * 0.65 + o.r * 0.68;
    const d = Math.hypot(dx, dy);
    if (d > 0 && d < minD) {
      const push = (minD - d) / d;
      ducky.x += dx * push;
      ducky.y += dy * push;
      const p = clampToPond(ducky.x, ducky.y, 0.93);
      ducky.x = p.x;
      ducky.y = p.y;
      ducky.targetX = ducky.x;
      ducky.targetY = ducky.y;
    }
  }
}

function checkEggPickup() {
  const cfg = levelConfigs[state.levelIndex % levelConfigs.length];
  for (const egg of state.eggs) {
    if (egg.delivered || egg.found || !egg.revealed) continue;
    if (Math.hypot(ducky.x - egg.x, ducky.y - egg.y) < ducky.r * 0.8 + egg.r) {
      if (cfg.colourHunt && state.targetColour && egg.colour.name !== state.targetColour) {
        setMessage(`Try the ${state.targetColour} egg Ducky!`, 1.4);
        audio.wrong();
        sparkleBurst(egg.x, egg.y, '#ffffff', 5);
        return;
      }
      egg.found = true;
      ducky.carrying = egg;
      ducky.happyTimer = 0.8;
      sparkleBurst(egg.x, egg.y, egg.colour.fill, 14);
      addRipple(egg.x, egg.y, 1.2);
      audio.pickup();
      setMessage('Take the egg to the basket!', 2.0);
      return;
    }
  }
}

function checkBasketDrop() {
  if (!ducky.carrying) return;
  const dropPoint = { x: dock.dropX, y: dock.dropY };
  if (Math.hypot(ducky.x - dropPoint.x, ducky.y - dropPoint.y) < basket.r * 1.15) {
    const egg = ducky.carrying;
    egg.delivered = true;
    egg.found = false;
    egg.x = basket.x + rand(-12, 12) * worldScale;
    egg.y = basket.y + rand(-10, 9) * worldScale;
    ducky.carrying = null;
    state.delivered += 1;
    ducky.happyTimer = 1;
    audio.deliver();
    sparkleBurst(basket.x, basket.y - basket.r * 0.3, egg.colour.fill, 26);
    addConfetti(basket.x, basket.y - basket.r * 0.75, 22);
    setMessage('Well done, you found an egg Ducky!', 2.3);
    updateHud();

    const cfg = levelConfigs[state.levelIndex % levelConfigs.length];
    if (state.delivered >= cfg.total) {
      finishLevel();
    } else {
      chooseTargetColour();
    }
  }
}

function finishLevel() {
  state.levelFinished = true;
  running = false;
  audio.levelWin();
  addConfetti(W * 0.5, H * 0.42, 95);
  draw();
  const finalLevel = state.levelIndex >= levelConfigs.length - 1;
  levelCompleteTitle.textContent = finalLevel ? 'Amazing! Ducky filled every basket!' : 'Amazing! Basket filled!';
  levelCompleteCopy.textContent = finalLevel
    ? 'You helped Ducky finish the whole garden pond adventure.'
    : 'You helped Ducky bring every egg safely home.';
  nextLevelButton.textContent = finalLevel ? 'Play Again' : 'Next Garden';
  if (finalLevel) {
    nextLevelButton.onclick = () => {
      levelCompleteScreen.classList.add('hidden');
      state.levelIndex = 0;
      running = true;
      paused = false;
      resetLevel(true);
      lastTime = performance.now();
      requestAnimationFrame(loop);
    };
  } else {
    nextLevelButton.onclick = () => {
      levelCompleteScreen.classList.add('hidden');
      running = true;
      paused = false;
      state.levelIndex += 1;
      resetLevel(true);
      lastTime = performance.now();
      requestAnimationFrame(loop);
    };
  }
  setTimeout(() => levelCompleteScreen.classList.remove('hidden'), 700);
}

function updateParticles(dt) {
  for (const r of ripples) { r.life -= dt; r.radius += dt * 58 * r.power; }
  ripples = ripples.filter(r => r.life > 0);
  for (const s of sparkles) {
    s.life -= dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.vy += 35 * dt;
    s.spin += dt * s.spinSpeed;
  }
  sparkles = sparkles.filter(s => s.life > 0);
  for (const c of confetti) {
    c.life -= dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.vy += 120 * dt;
    c.spin += c.spinSpeed * dt;
  }
  confetti = confetti.filter(c => c.life > 0);
}

function updateDragonflies(dt) {
  for (const d of dragonflies) {
    d.a += dt * d.speed;
    d.wing += dt * 16;
    d.x += Math.cos(d.a * 1.3) * dt * 24 + Math.sin(elapsed * 0.5 + d.a) * dt * 10;
    d.y += Math.sin(d.a * 1.7) * dt * 16;
    if (d.x < 10) d.x = W - 10;
    if (d.x > W - 10) d.x = 10;
    if (d.y < 80) d.y = H * 0.58;
    if (d.y > H * 0.68) d.y = 90;
  }
}

function addRipple(x, y, power = 1) {
  ripples.push({ x, y, power, radius: 4 * worldScale, life: 0.7 });
  if (ripples.length > 35) ripples.shift();
}

function sparkleBurst(x, y, colour, count) {
  for (let i = 0; i < count; i++) {
    const a = rand(0, TAU);
    const speed = rand(28, 128) * worldScale;
    sparkles.push({
      x,
      y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed - rand(10, 45),
      size: rand(3, 7) * worldScale,
      colour,
      life: rand(0.45, 0.95),
      spin: rand(0, TAU),
      spinSpeed: rand(-8, 8)
    });
  }
}

function addConfetti(x, y, count) {
  const colours = ['#ff6fae', '#65d6ff', '#ffe45e', '#a77cff', '#77e27d', '#ff9b45'];
  for (let i = 0; i < count; i++) {
    const a = rand(-Math.PI, 0);
    const speed = rand(80, 255) * worldScale;
    confetti.push({
      x: x + rand(-20, 20) * worldScale,
      y: y + rand(-12, 12) * worldScale,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      w: rand(5, 10) * worldScale,
      h: rand(7, 16) * worldScale,
      colour: colours[Math.floor(rand(0, colours.length))],
      life: rand(1.1, 2.2),
      spin: rand(0, TAU),
      spinSpeed: rand(-10, 10)
    });
  }
}

function draw() {
  drawSkyAndGarden();
  drawGardenDetails();
  drawPond();
  drawDock();
  drawBasketShadow();
  drawObstaclesBack();
  drawEggs(false);
  drawDucky();
  drawEggs(true);
  drawObstaclesFront();
  drawBasket();
  drawParticles();
  drawDragonflies();
  drawVignette();
}

function drawSkyAndGarden() {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#a9efff');
  sky.addColorStop(0.42, '#d2fbff');
  sky.addColorStop(0.43, '#b6f0a5');
  sky.addColorStop(1, '#72d66a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.globalAlpha = 0.55;
  drawCloud(W * 0.16, H * 0.13, 44 * worldScale);
  drawCloud(W * 0.78, H * 0.17, 37 * worldScale);
  if (W > 500) drawCloud(W * 0.48, H * 0.09, 30 * worldScale);
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = 0.95;
  const sunR = 48 * worldScale;
  const sx = W - sunR * 1.45;
  const sy = 72 * worldScale;
  const sun = ctx.createRadialGradient(sx, sy, 5, sx, sy, sunR * 1.8);
  sun.addColorStop(0, '#fff7a8');
  sun.addColorStop(0.45, '#ffe45c');
  sun.addColorStop(1, 'rgba(255, 228, 92, 0)');
  ctx.fillStyle = sun;
  ctx.beginPath();
  ctx.arc(sx, sy, sunR * 1.8, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#fff073';
  ctx.beginPath();
  ctx.arc(sx, sy, sunR, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawCloud(x, y, s) {
  ctx.fillStyle = 'white';
  ctx.beginPath();
  ctx.arc(x - s * 0.7, y + s * 0.12, s * 0.55, 0, TAU);
  ctx.arc(x, y, s * 0.75, 0, TAU);
  ctx.arc(x + s * 0.75, y + s * 0.18, s * 0.52, 0, TAU);
  ctx.rect(x - s * 1.25, y + s * 0.1, s * 2.5, s * 0.72);
  ctx.fill();
}

function drawGardenDetails() {
  for (const g of grassBlades) {
    const sway = Math.sin(elapsed * 1.5 + g.sway) * 2.2 * worldScale;
    ctx.strokeStyle = 'rgba(42, 144, 65, 0.42)';
    ctx.lineWidth = 2 * worldScale;
    ctx.beginPath();
    ctx.moveTo(g.x, g.y);
    ctx.quadraticCurveTo(g.x + sway, g.y - g.h * 0.55, g.x + sway * 1.7, g.y - g.h);
    ctx.stroke();
  }

  for (const f of flowers) {
    const sway = Math.sin(elapsed * 1.8 + f.sway) * 2 * worldScale;
    ctx.strokeStyle = 'rgba(55, 135, 60, 0.55)';
    ctx.lineWidth = 2 * worldScale;
    ctx.beginPath();
    ctx.moveTo(f.x, f.y + f.size * 1.4);
    ctx.quadraticCurveTo(f.x + sway, f.y + f.size * 0.6, f.x + sway, f.y);
    ctx.stroke();
    ctx.save();
    ctx.translate(f.x + sway, f.y);
    for (let i = 0; i < f.petals; i++) {
      const a = (i / f.petals) * TAU;
      ctx.fillStyle = `hsl(${f.hue}, 85%, 68%)`;
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * f.size * 0.55, Math.sin(a) * f.size * 0.55, f.size * 0.34, f.size * 0.48, a, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#ffd947';
    ctx.beginPath();
    ctx.arc(0, 0, f.size * 0.34, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

function drawPond() {
  ctx.save();
  ctx.translate(pond.cx, pond.cy);

  ctx.fillStyle = 'rgba(49, 130, 84, 0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 10 * worldScale, pond.rx * 1.04, pond.ry * 1.07, 0, 0, TAU);
  ctx.fill();

  const edge = ctx.createLinearGradient(0, -pond.ry, 0, pond.ry);
  edge.addColorStop(0, '#8fe7ff');
  edge.addColorStop(0.5, '#31c8e7');
  edge.addColorStop(1, '#2aaaee');

  ctx.fillStyle = edge;
  ctx.beginPath();
  organicEllipsePath(0, 0, pond.rx, pond.ry, elapsed * 0.4);
  ctx.fill();

  ctx.globalAlpha = 0.36;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.lineWidth = 3 * worldScale;
  for (let i = 0; i < 8; i++) {
    const y = -pond.ry * 0.72 + i * pond.ry * 0.21 + Math.sin(elapsed + i) * 4 * worldScale;
    ctx.beginPath();
    ctx.ellipse(Math.sin(elapsed * 0.5 + i) * 12 * worldScale, y, pond.rx * (0.18 + (i % 4) * 0.06), 7 * worldScale, Math.sin(i) * 0.2, 0, TAU);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  const shine = ctx.createRadialGradient(-pond.rx * 0.3, -pond.ry * 0.35, 5, -pond.rx * 0.3, -pond.ry * 0.35, pond.rx * 0.75);
  shine.addColorStop(0, 'rgba(255,255,255,0.32)');
  shine.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = shine;
  ctx.beginPath();
  ctx.ellipse(-pond.rx * 0.22, -pond.ry * 0.18, pond.rx * 0.58, pond.ry * 0.45, -0.12, 0, TAU);
  ctx.fill();

  ctx.restore();

  for (const r of ripples) {
    const alpha = clamp(r.life / 0.7, 0, 1);
    ctx.strokeStyle = `rgba(255,255,255,${0.42 * alpha})`;
    ctx.lineWidth = 2 * worldScale;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, r.radius * 1.35, r.radius * 0.58, Math.sin(elapsed) * 0.2, 0, TAU);
    ctx.stroke();
  }
}

function organicEllipsePath(cx, cy, rx, ry, phase) {
  const points = 84;
  for (let i = 0; i <= points; i++) {
    const a = (i / points) * TAU;
    const wobble = 1 + 0.025 * Math.sin(a * 5 + phase) + 0.018 * Math.cos(a * 7 - phase * 1.7);
    const x = cx + Math.cos(a) * rx * wobble;
    const y = cy + Math.sin(a) * ry * wobble;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawBasketShadow() {
  ctx.save();
  ctx.fillStyle = 'rgba(28, 88, 35, 0.23)';
  ctx.beginPath();
  ctx.ellipse(basket.x, basket.y + basket.r * 0.72, basket.r * 0.9, basket.r * 0.35, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawDock() {
  const dx = dock.dropX;
  const dy = dock.dropY;
  const ex = dock.endX;
  const ey = dock.endY;
  if (!dx || !dy || !ex || !ey) return;

  const angle = Math.atan2(ey - dy, ex - dx);
  const length = Math.hypot(ex - dx, ey - dy);
  const w = dock.w;

  ctx.save();
  ctx.translate(dx, dy);
  ctx.rotate(angle);

  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(35, 70, 62, 0.18)';
  ctx.lineWidth = w + 14 * worldScale;
  ctx.beginPath();
  ctx.moveTo(0, 9 * worldScale);
  ctx.lineTo(length, 9 * worldScale);
  ctx.stroke();

  const wood = ctx.createLinearGradient(0, -w / 2, 0, w / 2);
  wood.addColorStop(0, '#d8a058');
  wood.addColorStop(0.5, '#b97935');
  wood.addColorStop(1, '#86501f');
  ctx.strokeStyle = wood;
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(length, 0);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 225, 160, 0.55)';
  ctx.lineWidth = 3 * worldScale;
  for (let t = 0.12; t <= 0.92; t += 0.16) {
    const x = length * t;
    ctx.beginPath();
    ctx.moveTo(x, -w * 0.46);
    ctx.lineTo(x, w * 0.46);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(90, 46, 18, 0.30)';
  ctx.lineWidth = 3 * worldScale;
  ctx.beginPath();
  ctx.moveTo(0, -w * 0.42);
  ctx.lineTo(length, -w * 0.42);
  ctx.moveTo(0, w * 0.42);
  ctx.lineTo(length, w * 0.42);
  ctx.stroke();
  ctx.restore();

  if (ducky.carrying) {
    const pulse = 0.72 + Math.sin(elapsed * 5) * 0.12;
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.strokeStyle = '#fff071';
    ctx.lineWidth = 5 * worldScale;
    ctx.beginPath();
    ctx.ellipse(dx, dy, basket.r * 0.72, basket.r * 0.42, 0, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 241, 113, 0.16)';
    ctx.beginPath();
    ctx.ellipse(dx, dy, basket.r * 0.78, basket.r * 0.47, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

function drawObstaclesBack() {
  for (const o of state.obstacles) {
    if (o.type === 'lily') drawLilyPad(o, false);
    else drawReeds(o, false);
  }
}

function drawObstaclesFront() {
  for (const o of state.obstacles) {
    if (o.type === 'lily') drawLilyPad(o, true);
    else drawReeds(o, true);
  }
}

function drawLilyPad(o, front) {
  if (front) return;
  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.rotate(o.spin + Math.sin(elapsed + o.spin) * 0.05);
  ctx.fillStyle = '#42b66d';
  ctx.strokeStyle = '#23894d';
  ctx.lineWidth = 3 * worldScale;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, o.r, 0.18, TAU - 0.75);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 2 * worldScale;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(o.r * 0.7, o.r * 0.18);
  ctx.stroke();
  ctx.restore();
}

function drawReeds(o, front) {
  ctx.save();
  ctx.translate(o.x, o.y);
  const count = front ? 7 : 4;
  for (let i = 0; i < count; i++) {
    const offset = (i - count / 2) * o.r * 0.19;
    const h = o.r * randStable(i + Math.floor(o.x), 1.4, 2.2);
    const sway = Math.sin(elapsed * 1.8 + i + o.spin) * 5 * worldScale;
    ctx.strokeStyle = i % 2 ? '#297a42' : '#3b9c51';
    ctx.lineWidth = 4 * worldScale;
    ctx.beginPath();
    ctx.moveTo(offset, o.r * 0.55);
    ctx.quadraticCurveTo(offset + sway, -h * 0.25, offset + sway * 1.3, -h);
    ctx.stroke();
    ctx.fillStyle = '#9b6a31';
    ctx.beginPath();
    ctx.ellipse(offset + sway * 1.3, -h, 5 * worldScale, 13 * worldScale, 0.05, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function randStable(seed, min, max) {
  const x = Math.sin(seed * 999) * 10000;
  return min + (x - Math.floor(x)) * (max - min);
}

function drawEggs(deliveredLayer) {
  for (const egg of state.eggs) {
    if (deliveredLayer !== egg.delivered) continue;
    if (!egg.revealed && !egg.delivered) {
      drawHiddenHint(egg);
      continue;
    }
    if (egg.found && ducky.carrying === egg) continue;
    if (!egg.delivered && egg.onPad) drawTinyPad(egg.x, egg.y + egg.r * 0.85, egg.r * 1.45);
    drawEgg(egg.x, egg.y + Math.sin(elapsed * 2.7 + egg.bob) * 2.5 * worldScale, egg.r, egg.colour, !egg.delivered);
  }
}

function drawHiddenHint(egg) {
  const pulse = 0.45 + Math.sin(elapsed * 3 + egg.bob) * 0.15;
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.arc(egg.x, egg.y, 10 * worldScale, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawTinyPad(x, y, r) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(0.4);
  ctx.fillStyle = '#58c878';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0.25, TAU - 0.55);
  ctx.lineTo(0, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawEgg(x, y, r, colour, shine = true) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(23, 75, 90, 0.16)';
  ctx.beginPath();
  ctx.ellipse(0, r * 0.76, r * 0.86, r * 0.28, 0, 0, TAU);
  ctx.fill();
  const grad = ctx.createLinearGradient(-r, -r, r, r * 1.2);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.17, colour.fill);
  grad.addColorStop(1, colour.shadow);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.78, r * 1.05, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.62)';
  ctx.lineWidth = 2 * worldScale;
  ctx.stroke();
  if (shine) {
    ctx.fillStyle = 'rgba(255,255,255,0.62)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.22, -r * 0.32, r * 0.18, r * 0.28, -0.45, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawDucky() {
  ctx.save();
  ctx.translate(ducky.x, ducky.y + Math.sin(ducky.wobble) * 2 * worldScale);
  ctx.rotate(ducky.angle * 0.13);
  const flip = Math.cos(ducky.angle) < -0.15 ? -1 : 1;
  ctx.scale(flip, 1);

  ctx.fillStyle = 'rgba(30, 90, 110, 0.20)';
  ctx.beginPath();
  ctx.ellipse(0, ducky.r * 0.8, ducky.r * 1.1, ducky.r * 0.32, 0, 0, TAU);
  ctx.fill();

  const bodyGrad = ctx.createLinearGradient(-ducky.r, -ducky.r, ducky.r, ducky.r);
  bodyGrad.addColorStop(0, '#fff497');
  bodyGrad.addColorStop(0.55, '#ffd83f');
  bodyGrad.addColorStop(1, '#f4a800');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.ellipse(-ducky.r * 0.05, ducky.r * 0.18, ducky.r * 0.92, ducky.r * 0.67, -0.12, 0, TAU);
  ctx.fill();

  ctx.fillStyle = '#ffdc44';
  ctx.beginPath();
  ctx.arc(ducky.r * 0.55, -ducky.r * 0.3, ducky.r * 0.48, 0, TAU);
  ctx.fill();

  ctx.fillStyle = '#f5be13';
  ctx.beginPath();
  ctx.ellipse(-ducky.r * 0.38, ducky.r * 0.15, ducky.r * 0.45, ducky.r * 0.24, -0.45, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(176, 112, 0, 0.18)';
  ctx.lineWidth = 2 * worldScale;
  ctx.stroke();

  ctx.fillStyle = '#ff8b26';
  ctx.beginPath();
  ctx.ellipse(ducky.r * 0.98, -ducky.r * 0.23, ducky.r * 0.32, ducky.r * 0.18, 0.06, 0, TAU);
  ctx.fill();

  ctx.fillStyle = '#173247';
  ctx.beginPath();
  ctx.arc(ducky.r * 0.67, -ducky.r * 0.43, ducky.r * 0.07, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'white';
  ctx.beginPath();
  ctx.arc(ducky.r * 0.695, -ducky.r * 0.46, ducky.r * 0.025, 0, TAU);
  ctx.fill();

  if (ducky.happyTimer > 0) {
    ctx.strokeStyle = '#173247';
    ctx.lineWidth = 2.4 * worldScale;
    ctx.beginPath();
    ctx.arc(ducky.r * 0.63, -ducky.r * 0.33, ducky.r * 0.18, 0.15, Math.PI - 0.15);
    ctx.stroke();
  }

  ctx.restore();

  if (ducky.carrying) {
    const egg = ducky.carrying;
    drawEgg(egg.x, egg.y, egg.r * 0.82, egg.colour, true);
  }
}

function drawBasket() {
  ctx.save();
  ctx.translate(basket.x, basket.y);
  const r = basket.r;

  ctx.strokeStyle = '#9d622d';
  ctx.lineWidth = 7 * worldScale;
  ctx.beginPath();
  ctx.arc(0, -r * 0.12, r * 0.62, Math.PI * 1.05, Math.PI * 1.95);
  ctx.stroke();

  const grad = ctx.createLinearGradient(0, -r, 0, r);
  grad.addColorStop(0, '#d9964e');
  grad.addColorStop(1, '#8e5527');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-r * 0.8, -r * 0.20);
  ctx.quadraticCurveTo(-r * 0.62, r * 0.72, 0, r * 0.78);
  ctx.quadraticCurveTo(r * 0.62, r * 0.72, r * 0.8, -r * 0.20);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 230, 170, 0.38)';
  ctx.lineWidth = 3 * worldScale;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(i * r * 0.25, -r * 0.13);
    ctx.quadraticCurveTo(i * r * 0.14, r * 0.25, i * r * 0.05, r * 0.70);
    ctx.stroke();
  }
  for (let i = 0; i < 4; i++) {
    const y = -r * 0.05 + i * r * 0.18;
    ctx.beginPath();
    ctx.moveTo(-r * 0.68 + i * 2, y);
    ctx.quadraticCurveTo(0, y + r * 0.13 * (i % 2 ? -1 : 1), r * 0.68 - i * 2, y);
    ctx.stroke();
  }

  ctx.fillStyle = '#6b3d1d';
  ctx.beginPath();
  ctx.ellipse(0, -r * 0.2, r * 0.83, r * 0.22, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#fff5cc';
  ctx.beginPath();
  ctx.ellipse(0, -r * 0.24, r * 0.72, r * 0.13, 0, 0, TAU);
  ctx.fill();

  const delivered = state.eggs.filter(e => e.delivered);
  delivered.slice(-8).forEach((egg, i) => {
    const angle = (i / Math.max(delivered.length, 1)) * TAU;
    const ex = Math.cos(angle) * r * 0.32 + randStable(i + state.levelIndex * 20, -8, 8) * worldScale;
    const ey = -r * 0.29 + Math.sin(angle) * r * 0.07 + (i % 2) * 6 * worldScale;
    drawEgg(ex, ey, r * 0.18, egg.colour, false);
  });

  ctx.restore();
}

function drawParticles() {
  for (const s of sparkles) {
    const alpha = clamp(s.life / 0.75, 0, 1);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(s.x, s.y);
    ctx.rotate(s.spin);
    ctx.fillStyle = s.colour;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? s.size : s.size * 0.35;
      const a = (i / 8) * TAU;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  for (const c of confetti) {
    ctx.save();
    ctx.globalAlpha = clamp(c.life / 1.4, 0, 1);
    ctx.translate(c.x, c.y);
    ctx.rotate(c.spin);
    ctx.fillStyle = c.colour;
    ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
    ctx.restore();
  }
}

function drawDragonflies() {
  ctx.save();
  for (const d of dragonflies) {
    const wing = Math.sin(d.wing) * 0.35;
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(Math.sin(d.a) * 0.7);
    ctx.globalAlpha = 0.8;
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath();
    ctx.ellipse(-8 * worldScale, -2 * worldScale, 12 * worldScale, 5 * worldScale, wing, 0, TAU);
    ctx.ellipse(8 * worldScale, -2 * worldScale, 12 * worldScale, 5 * worldScale, -wing, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#50a88a';
    ctx.beginPath();
    ctx.ellipse(0, 0, 3 * worldScale, 12 * worldScale, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawVignette() {
  const grad = ctx.createRadialGradient(W * 0.5, H * 0.46, Math.min(W, H) * 0.2, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
  grad.addColorStop(0, 'rgba(255,255,255,0)');
  grad.addColorStop(1, 'rgba(27, 95, 70, 0.11)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
}

window.addEventListener('resize', resize);
resize();
draw();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
