const $ = (id) => document.getElementById(id);

const canvas = $('scene');
const ctx = canvas.getContext('2d');

const hudEl = $('hud');
const menuEl = $('menu');
const overEl = $('over');
const pauseEl = $('pause');

const scoreValue = $('scoreValue');
const heartsEl = $('hearts');
const clockValue = $('clockValue');
const timerFill = $('timerFill');

const menuNameInput = $('menuNameInput');
const menuNote = $('menuNote');
const startBtn = $('startBtn');
const bestScoreEl = $('bestScore');

const overEyebrow = $('overEyebrow');
const overTitle = $('overTitle');
const overLine = $('overLine');
const finalStars = $('finalStars');
const finalScore = $('finalScore');
const finalLives = $('finalLives');
const finalBest = $('finalBest');
const againBtn = $('againBtn');
const menuBtn = $('menuBtn');

const pauseBtn = $('pauseBtn');
const muteBtn = $('muteBtn');
const resumeBtn = $('resumeBtn');
const quitBtn = $('quitBtn');

const WORLD_W = 16;
const WORLD_H = 10;
const BOUND = 0.45;
const DURATION = 90;
const PLAYER_R = 0.33;
const PLAYER_SPEED = 4.4;
const PLAYER_ACCEL = 32;
const PLAYER_DAMP = 6.5;
const PRINTER_R = 1.02;
const PRINTER_TURN = 2.4;
const HIT_DIST = 1.32;
const MAX_PICKUPS = 7;

const NOTE_DEFAULT = menuNote.textContent;

const PICKUP_INFO = {
  jam: { points: 10, color: '#efe9dc' },
  toner: { points: 30, color: '#79c7e8' },
  ticket: { points: 50, color: '#d96a52' },
};

const DESK_DEFS = [
  { x0: 3.2, y0: 1.4, x1: 5.6, y1: 2.4 },
  { x0: 9.8, y0: 1.3, x1: 12.2, y1: 2.3 },
  { x0: 3.4, y0: 7.4, x1: 5.8, y1: 8.4 },
  { x0: 9.9, y0: 7.5, x1: 12.3, y1: 8.5 },
  { x0: 6.7, y0: 4.2, x1: 8.5, y1: 5.8 },
];

const state = {
  mode: 'menu',
  time: 0,
  elapsed: 0,
  score: 0,
  hp: 3,
  name: '',
  best: 0,
  muted: false,
  invuln: 0,
  boost: 0,
  shake: 0,
  flash: 0,
  spawnT: 0.9,
  spawnEnabled: true,
  keys: new Set(),
  pointer: { active: false, x: 0, y: 0 },
  player: { x: 2.2, y: 5, vx: 0, vy: 0, r: PLAYER_R, face: 0 },
  printer: { x: 13.6, y: 5, angle: Math.PI, r: PRINTER_R },
  pickups: [],
  desks: [],
  particles: [],
  floats: [],
};

const view = { scale: 1, ox: 0, oy: 0 };
let dpr = 1;
let last = 0;

/* ---------- audio ---------- */

let actx = null;

function ensureAudio() {
  if (!actx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) actx = new AC();
    } catch {
      actx = null;
    }
  }
  if (actx && actx.state === 'suspended') actx.resume().catch(() => {});
}

function tone(freq, dur, type = 'sine', vol = 0.06, slide = 0, delay = 0) {
  if (!actx || state.muted) return;
  const t0 = actx.currentTime + delay;
  const o = actx.createOscillator();
  const g = actx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.linearRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(actx.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.04);
}

const sfx = {
  jam() { tone(540, 0.09, 'triangle', 0.05, 130); },
  toner() { tone(430, 0.1, 'sine', 0.06, 120); tone(660, 0.12, 'sine', 0.05, 160, 0.09); },
  ticket() { tone(620, 0.1, 'square', 0.035, 120); tone(930, 0.14, 'square', 0.03, 180, 0.09); },
  hit() { tone(130, 0.24, 'sawtooth', 0.09, -70); tone(90, 0.2, 'square', 0.05, -40, 0.02); },
  smash() { tone(95, 0.3, 'sawtooth', 0.08, -45); tone(320, 0.14, 'square', 0.045, -220, 0.01); },
  start() { tone(440, 0.08, 'triangle', 0.05, 120); tone(660, 0.1, 'triangle', 0.05, 160, 0.08); },
  win() { tone(523, 0.12, 'triangle', 0.06); tone(659, 0.12, 'triangle', 0.06, 0, 0.12); tone(784, 0.2, 'triangle', 0.06, 0, 0.24); },
  lose() { tone(330, 0.16, 'sawtooth', 0.05, -80); tone(220, 0.22, 'sawtooth', 0.05, -70, 0.14); tone(140, 0.3, 'sawtooth', 0.05, -50, 0.3); },
};

/* ---------- storage ---------- */

function loadSettings() {
  const best = parseInt(localStorage.getItem('printerBest') || '0', 10);
  state.best = Number.isFinite(best) && best > 0 ? best : 0;
  state.muted = localStorage.getItem('printerMuted') === '1';
  state.name = localStorage.getItem('printerName') || '';
  menuNameInput.value = state.name;
}

function persistBest() {
  if (state.score > state.best) {
    state.best = state.score;
    localStorage.setItem('printerBest', String(state.best));
  }
  bestScoreEl.textContent = String(state.best);
  finalBest.textContent = String(state.best);
}

/* ---------- helpers ---------- */

function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}

function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

function clockText(elapsed) {
  const total = 990 + Math.floor(clamp(elapsed / DURATION, 0, 1) * 30);
  const h24 = Math.floor(total / 60);
  const mm = total % 60;
  const h12 = ((h24 + 11) % 12) + 1;
  return `${h12}:${String(mm).padStart(2, '0')} PM`;
}

function showScreen(name) {
  menuEl.hidden = name !== 'menu';
  overEl.hidden = name !== 'over';
  pauseEl.hidden = name !== 'pause';
  hudEl.hidden = name === 'menu';
}

/* ---------- run lifecycle ---------- */

function resetRun() {
  state.elapsed = 0;
  state.score = 0;
  state.hp = 3;
  state.invuln = 0;
  state.boost = 0;
  state.shake = 0;
  state.flash = 0;
  state.spawnT = 0.9;
  state.keys.clear();
  state.pointer.active = false;

  state.player = { x: 2.2, y: 5, vx: 0, vy: 0, r: PLAYER_R, face: 0 };
  state.printer = { x: 13.6, y: 5, angle: Math.PI, r: PRINTER_R };
  state.pickups = [];
  state.particles = [];
  state.floats = [];
  state.desks = DESK_DEFS.map((d) => ({ ...d, alive: true }));

  updateHUD();
}

function resetDemo() {
  resetRun();
  state.player.x = 3.0;
  state.player.y = 5.6;
  state.player.face = 0.5;
  state.printer.x = 12.2;
  state.printer.y = 4.4;
  state.printer.angle = Math.PI * 0.94;
  [
    ['jam', 5.0, 3.0],
    ['toner', 4.4, 6.9],
    ['ticket', 7.6, 2.2],
    ['jam', 10.6, 7.6],
    ['toner', 13.0, 1.7],
  ].forEach(([kind, x, y]) => spawnPickup(kind, x, y, 9999));
}

function startRun() {
  resetRun();
  state.mode = 'playing';
  showScreen(null);
  for (let i = 0; i < 3; i += 1) spawnOne();
  updateHUD();
}

function endRun(reason) {
  if (state.mode !== 'playing') return;
  state.mode = 'over';
  state.keys.clear();
  state.pointer.active = false;

  const win = reason === 'win';
  if (win) state.score += 100 * state.hp;

  const stars = state.score >= 700 ? 3 : state.score >= 400 ? 2 : state.score >= 100 ? 1 : 0;
  persistBest();

  finalScore.textContent = String(state.score);
  finalLives.textContent = String(state.hp);
  finalStars.textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
  finalStars.setAttribute('aria-label', `${stars} of 3 stars`);

  const who = escapeHtml(state.name);
  if (win) {
    overEyebrow.textContent = '5:00 PM — clocked out';
    overTitle.textContent = 'You survived the day';
    overLine.innerHTML =
      `You survived until 5:00 PM with ${state.hp} ${state.hp === 1 ? 'life' : 'lives'} left. +${100 * state.hp} end-of-day bonus.` +
      `<span class="ar">خلص الدوام يا ${who}، والطابعة ما لحقتك… باجر بتحط عطل جديد. أكيد.</span>`;
    sfx.win();
  } else {
    overEyebrow.textContent = clockText(state.elapsed);
    overTitle.textContent = 'The printer got you';
    overLine.innerHTML =
      `Caught at ${clockText(state.elapsed)}. It is now printing your resignation letter.` +
      `<span class="ar">يا ${who}، الطابعة مسكتك. لا تحاتي، بتطبع الاستقالة بدال عنك.</span>`;
    sfx.lose();
  }

  updateHUD();
  showScreen('over');
}

function pauseGame() {
  if (state.mode !== 'playing') return;
  state.mode = 'paused';
  state.keys.clear();
  state.pointer.active = false;
  showScreen('pause');
}

function resumeGame() {
  if (state.mode !== 'paused') return;
  state.mode = 'playing';
  showScreen(null);
}

/* ---------- pickups ---------- */

function spawnPickup(kind, x, y, ttl) {
  const p = {
    kind,
    x,
    y,
    seed: Math.random() * 10,
    ttl: ttl !== undefined ? ttl : kind === 'ticket' ? 14 : Infinity,
  };
  state.pickups.push(p);
  return p;
}

function randomSpot() {
  for (let i = 0; i < 40; i += 1) {
    const x = 0.95 + Math.random() * (WORLD_W - 1.9);
    const y = 0.95 + Math.random() * (WORLD_H - 1.9);
    if (dist2(x, y, state.printer.x, state.printer.y) < 2.6 * 2.6) continue;
    if (dist2(x, y, state.player.x, state.player.y) < 1.0) continue;
    if (state.desks.some((d) => d.alive && x > d.x0 - 0.45 && x < d.x1 + 0.45 && y > d.y0 - 0.45 && y < d.y1 + 0.45)) continue;
    if (state.pickups.some((p) => dist2(x, y, p.x, p.y) < 0.8 * 0.8)) continue;
    return { x, y };
  }
  return null;
}

function spawnOne() {
  if (state.pickups.length >= MAX_PICKUPS) return null;
  const spot = randomSpot();
  if (!spot) return null;
  const roll = Math.random();
  const kind = roll < 0.55 ? 'jam' : roll < 0.8 ? 'toner' : 'ticket';
  return spawnPickup(kind, spot.x, spot.y);
}

function spawnTick(dt) {
  if (!state.spawnEnabled) return;
  state.spawnT -= dt;
  if (state.spawnT <= 0) {
    spawnOne();
    state.spawnT = 1.2 + Math.random() * 0.8;
  }
}

function collectPickup(p) {
  const info = PICKUP_INFO[p.kind];
  state.score += info.points;
  state.floats.push({ x: p.x, y: p.y - 0.2, text: `+${info.points}`, color: info.color, life: 1, max: 1, size: 0.34 });
  burst(p.x, p.y, info.color, 8);
  if (p.kind === 'jam') sfx.jam();
  else if (p.kind === 'toner') {
    state.boost = 2.6;
    sfx.toner();
  } else sfx.ticket();
}

/* ---------- effects ---------- */

function burst(x, y, color, n) {
  for (let i = 0; i < n; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const sp = 1 + Math.random() * 2.6;
    state.particles.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      life: 0.4 + Math.random() * 0.35,
      max: 0.75,
      color,
      size: 0.05 + Math.random() * 0.06,
    });
  }
}

function smashDesk(d) {
  d.alive = false;
  const cx = (d.x0 + d.x1) / 2;
  const cy = (d.y0 + d.y1) / 2;
  for (let i = 0; i < 22; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const sp = 1.5 + Math.random() * 4;
    state.particles.push({
      x: cx + (Math.random() - 0.5) * (d.x1 - d.x0),
      y: cy + (Math.random() - 0.5) * (d.y1 - d.y0),
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      life: 0.6 + Math.random() * 0.5,
      max: 1.1,
      color: Math.random() < 0.5 ? '#3b4553' : '#8b7350',
      size: 0.07 + Math.random() * 0.08,
    });
  }
  state.floats.push({ x: cx, y: cy - 0.4, text: 'طاخ!', color: '#ff8a6f', life: 1.1, max: 1.1, size: 0.42 });
  state.shake = Math.max(state.shake, 0.55);
  sfx.smash();
}

/* ---------- simulation ---------- */

function movePlayer(dt) {
  const p = state.player;
  let ax = 0;
  let ay = 0;
  const k = state.keys;
  if (k.has('KeyW') || k.has('ArrowUp')) ay -= 1;
  if (k.has('KeyS') || k.has('ArrowDown')) ay += 1;
  if (k.has('KeyA') || k.has('ArrowLeft')) ax -= 1;
  if (k.has('KeyD') || k.has('ArrowRight')) ax += 1;

  if (ax || ay) {
    const len = Math.hypot(ax, ay);
    ax /= len;
    ay /= len;
  } else if (state.pointer.active) {
    const dx = state.pointer.x - p.x;
    const dy = state.pointer.y - p.y;
    const len = Math.hypot(dx, dy);
    if (len > 0.22) {
      ax = dx / len;
      ay = dy / len;
    }
  }

  const damp = Math.exp(-PLAYER_DAMP * dt);
  p.vx = (p.vx + ax * PLAYER_ACCEL * dt) * damp;
  p.vy = (p.vy + ay * PLAYER_ACCEL * dt) * damp;

  const maxSpeed = PLAYER_SPEED * (state.boost > 0 ? 1.35 : 1);
  const sp = Math.hypot(p.vx, p.vy);
  if (sp > maxSpeed) {
    p.vx = (p.vx / sp) * maxSpeed;
    p.vy = (p.vy / sp) * maxSpeed;
  }

  p.x += p.vx * dt;
  p.y += p.vy * dt;

  if (Math.abs(p.vx) + Math.abs(p.vy) > 0.6) {
    p.face = Math.atan2(p.vy, p.vx);
  }

  p.x = clamp(p.x, BOUND + p.r, WORLD_W - BOUND - p.r);
  p.y = clamp(p.y, BOUND + p.r, WORLD_H - BOUND - p.r);

  for (const d of state.desks) {
    if (!d.alive) continue;
    const cx = clamp(p.x, d.x0, d.x1);
    const cy = clamp(p.y, d.y0, d.y1);
    let dx = p.x - cx;
    let dy = p.y - cy;
    let d2 = dx * dx + dy * dy;
    if (d2 >= p.r * p.r) continue;
    if (d2 < 1e-8) {
      const edges = [
        { axis: 'x', sign: -1, dist: p.x - d.x0, pos: d.x0 - p.r },
        { axis: 'x', sign: 1, dist: d.x1 - p.x, pos: d.x1 + p.r },
        { axis: 'y', sign: -1, dist: p.y - d.y0, pos: d.y0 - p.r },
        { axis: 'y', sign: 1, dist: d.y1 - p.y, pos: d.y1 + p.r },
      ].sort((a, b) => a.dist - b.dist)[0];
      if (edges.axis === 'x') {
        p.x = edges.pos;
        p.vx = 0;
      } else {
        p.y = edges.pos;
        p.vy = 0;
      }
      continue;
    }
    const dist = Math.sqrt(d2);
    const push = p.r - dist;
    p.x += (dx / dist) * push;
    p.y += (dy / dist) * push;
    if (Math.abs(dx) > Math.abs(dy)) p.vx = 0;
    else p.vy = 0;
  }
}

function circleHitsDesk(x, y, r, d) {
  const cx = clamp(x, d.x0, d.x1);
  const cy = clamp(y, d.y0, d.y1);
  return dist2(x, y, cx, cy) < r * r;
}

function movePrinter(dt) {
  const pr = state.printer;
  const p = state.player;

  const desired = Math.atan2(p.y - pr.y, p.x - pr.x);
  let diff = ((desired - pr.angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  pr.angle += clamp(diff, -PRINTER_TURN * dt, PRINTER_TURN * dt);

  const prog = clamp(state.elapsed / DURATION, 0, 1);
  const speed = 1.55 + 0.6 * prog;
  pr.x += Math.cos(pr.angle) * speed * dt;
  pr.y += Math.sin(pr.angle) * speed * dt;
  pr.x = clamp(pr.x, BOUND + pr.r * 0.8, WORLD_W - BOUND - pr.r * 0.8);
  pr.y = clamp(pr.y, BOUND + pr.r * 0.8, WORLD_H - BOUND - pr.r * 0.8);

  for (const d of state.desks) {
    if (d.alive && circleHitsDesk(pr.x, pr.y, pr.r * 0.82, d)) smashDesk(d);
  }

  if (dist2(pr.x, pr.y, p.x, p.y) < HIT_DIST * HIT_DIST && state.invuln <= 0) {
    state.hp -= 1;
    state.invuln = 1.6;
    state.shake = 0.6;
    state.flash = 1;
    const a = Math.atan2(p.y - pr.y, p.x - pr.x);
    p.vx += Math.cos(a) * 11;
    p.vy += Math.sin(a) * 11;
    state.floats.push({ x: p.x, y: p.y - 0.35, text: '-1 ♥', color: '#ff5a3c', life: 0.9, max: 0.9, size: 0.38 });
    burst(p.x, p.y, '#ff5a3c', 12);
    sfx.hit();
    if (state.hp <= 0) {
      endRun('caught');
    }
  }
}

function updatePickups(dt) {
  const p = state.player;
  for (let i = state.pickups.length - 1; i >= 0; i -= 1) {
    const it = state.pickups[i];
    if (it.kind === 'ticket') {
      it.ttl -= dt;
      if (it.ttl <= 0) {
        state.pickups.splice(i, 1);
        continue;
      }
    }
    if (dist2(p.x, p.y, it.x, it.y) < (p.r + 0.34) * (p.r + 0.34)) {
      collectPickup(it);
      state.pickups.splice(i, 1);
    }
  }
}

function coreUpdate(dt) {
  if (state.mode !== 'playing') return;
  state.elapsed += dt;
  if (state.elapsed >= DURATION) {
    state.elapsed = DURATION;
    endRun('win');
    return;
  }
  state.invuln = Math.max(0, state.invuln - dt);
  state.boost = Math.max(0, state.boost - dt);

  movePlayer(dt);
  movePrinter(dt);
  if (state.mode !== 'playing') return;
  updatePickups(dt);
  spawnTick(dt);
}

function updateEffects(dt) {
  for (let i = state.particles.length - 1; i >= 0; i -= 1) {
    const pt = state.particles[i];
    pt.life -= dt;
    if (pt.life <= 0) {
      state.particles.splice(i, 1);
      continue;
    }
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= Math.exp(-3 * dt);
    pt.vy *= Math.exp(-3 * dt);
  }
  for (let i = state.floats.length - 1; i >= 0; i -= 1) {
    const f = state.floats[i];
    f.life -= dt;
    f.y -= 0.75 * dt;
    if (f.life <= 0) state.floats.splice(i, 1);
  }
}

/* ---------- HUD ---------- */

const heartSpans = [];

function buildHearts() {
  for (let i = 0; i < 3; i += 1) {
    const s = document.createElement('span');
    s.className = 'heart';
    s.textContent = '♥';
    heartsEl.appendChild(s);
    heartSpans.push(s);
  }
}

function updateHUD() {
  scoreValue.textContent = String(state.score);
  for (let i = 0; i < heartSpans.length; i += 1) {
    heartSpans[i].classList.toggle('lost', i >= state.hp);
  }
  heartsEl.setAttribute('aria-label', `${state.hp} of 3 lives`);

  clockValue.textContent = clockText(state.elapsed);
  const remain = clamp(1 - state.elapsed / DURATION, 0, 1);
  timerFill.style.width = `${remain * 100}%`;
  timerFill.classList.toggle('late', remain < 0.25);
}

/* ---------- rendering ---------- */

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
  view.portrait = window.innerHeight > window.innerWidth * 1.15;
  const uW = view.portrait ? WORLD_H : WORLD_W;
  const uH = view.portrait ? WORLD_W : WORLD_H;
  const scale = Math.min(window.innerWidth / uW, window.innerHeight / uH);
  view.scale = scale;
  view.ox = (window.innerWidth - uW * scale) / 2;
  view.oy = (window.innerHeight - uH * scale) / 2;
}

function roundRect(x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawFloor() {
  ctx.fillStyle = '#0b0f15';
  ctx.fillRect(-2, -2, WORLD_W + 4, WORLD_H + 4);

  const g = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  g.addColorStop(0, '#151c26');
  g.addColorStop(1, '#111720');
  ctx.fillStyle = g;
  roundRect(0, 0, WORLD_W, WORLD_H, 0.28);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255,255,255,0.024)';
  ctx.lineWidth = 0.025;
  ctx.beginPath();
  for (let x = 1; x < WORLD_W; x += 1) {
    ctx.moveTo(x, 0.1);
    ctx.lineTo(x, WORLD_H - 0.1);
  }
  for (let y = 1; y < WORLD_H; y += 1) {
    ctx.moveTo(0.1, y);
    ctx.lineTo(WORLD_W - 0.1, y);
  }
  ctx.stroke();

  ctx.save();
  ctx.setLineDash([0.22, 0.18]);
  ctx.strokeStyle = 'rgba(232,163,61,0.10)';
  ctx.lineWidth = 0.05;
  ctx.beginPath();
  ctx.arc(WORLD_W / 2, WORLD_H / 2, 1.6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = '#242d3c';
  ctx.lineWidth = 0.2;
  ctx.strokeRect(BOUND, BOUND, WORLD_W - BOUND * 2, WORLD_H - BOUND * 2);
  ctx.strokeStyle = 'rgba(232,163,61,0.12)';
  ctx.lineWidth = 0.045;
  ctx.strokeRect(BOUND + 0.18, BOUND + 0.18, WORLD_W - BOUND * 2 - 0.36, WORLD_H - BOUND * 2 - 0.36);
}

function drawDesks() {
  for (const d of state.desks) {
    if (!d.alive) continue;
    const w = d.x1 - d.x0;
    const h = d.y1 - d.y0;
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    roundRect(d.x0 + 0.08, d.y0 + 0.1, w, h, 0.14);
    ctx.fill();

    ctx.fillStyle = '#1d2532';
    roundRect(d.x0, d.y0, w, h, 0.14);
    ctx.fill();
    ctx.strokeStyle = '#313c4e';
    ctx.lineWidth = 0.04;
    ctx.stroke();

    ctx.fillStyle = '#232d3d';
    roundRect(d.x0 + 0.1, d.y0 + 0.09, w - 0.2, h - 0.18, 0.1);
    ctx.fill();

    const mx = d.x0 + w * 0.5 - 0.32;
    const my = d.y0 + h * 0.26;
    ctx.fillStyle = '#101722';
    roundRect(mx, my, 0.64, 0.34, 0.05);
    ctx.fill();
    ctx.fillStyle = 'rgba(121,199,232,0.5)';
    roundRect(mx + 0.05, my + 0.05, 0.54, 0.22, 0.03);
    ctx.fill();

    ctx.fillStyle = '#39445a';
    roundRect(d.x0 + w * 0.3, d.y1 - 0.34, w * 0.4, 0.13, 0.04);
    ctx.fill();

    ctx.fillStyle = '#8b7350';
    roundRect(d.x0 + w - 0.36, d.y0 + 0.2, 0.16, 0.16, 0.03);
    ctx.fill();

    ctx.fillStyle = '#e8a33d';
    roundRect(d.x0 + 0.16, d.y0 + 0.16, 0.15, 0.12, 0.02);
    ctx.fill();
  }
}

function drawShadow(x, y, rx, ry) {
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawPickup(p) {
  const info = PICKUP_INFO[p.kind];
  const bob = Math.sin(state.time * 2.6 + p.seed) * 0.035;
  const x = p.x;
  const y = p.y + bob;

  if (p.kind === 'ticket' && p.ttl < 3) {
    ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(state.time * 9));
  }

  drawShadow(p.x, p.y + 0.22, 0.2, 0.08);

  if (p.kind === 'jam') {
    ctx.fillStyle = '#efe9dc';
    ctx.beginPath();
    ctx.arc(x, y, 0.27, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#b9b1a2';
    ctx.lineWidth = 0.025;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(120,112,98,0.55)';
    ctx.beginPath();
    ctx.moveTo(x - 0.14, y - 0.05);
    ctx.lineTo(x - 0.03, y + 0.02);
    ctx.moveTo(x + 0.04, y - 0.12);
    ctx.lineTo(x + 0.12, y + 0.04);
    ctx.stroke();
  } else if (p.kind === 'toner') {
    ctx.fillStyle = '#23282f';
    roundRect(x - 0.19, y - 0.26, 0.38, 0.52, 0.07);
    ctx.fill();
    ctx.strokeStyle = '#454f5d';
    ctx.lineWidth = 0.03;
    ctx.stroke();
    ctx.fillStyle = '#79c7e8';
    roundRect(x - 0.19, y - 0.04, 0.38, 0.09, 0.03);
    ctx.fill();
    ctx.fillStyle = '#39424e';
    roundRect(x - 0.12, y - 0.33, 0.24, 0.08, 0.03);
    ctx.fill();
    roundRect(x - 0.12, y + 0.25, 0.24, 0.08, 0.03);
    ctx.fill();
  } else {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(state.time * 2 + p.seed) * 0.1);
    ctx.fillStyle = '#f6e7e1';
    roundRect(-0.18, -0.21, 0.36, 0.42, 0.03);
    ctx.fill();
    ctx.strokeStyle = '#d96a52';
    ctx.lineWidth = 0.03;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(150,80,64,0.55)';
    ctx.lineWidth = 0.02;
    ctx.beginPath();
    ctx.moveTo(-0.11, -0.09);
    ctx.lineTo(0.11, -0.09);
    ctx.moveTo(-0.11, -0.02);
    ctx.lineTo(0.11, -0.02);
    ctx.stroke();
    ctx.fillStyle = '#c14a35';
    ctx.font = 'bold 0.19px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('!', 0, 0.1);
    ctx.restore();
  }

  ctx.globalAlpha = 1;
}

function drawPlayer() {
  const p = state.player;
  const r = p.r;

  drawShadow(p.x, p.y + r * 0.42, r * 1.06, r * 0.46);

  ctx.save();
  ctx.translate(p.x, p.y);

  if (state.invuln > 0 && Math.floor(state.time * 14) % 2 === 0) {
    ctx.globalAlpha = 0.45;
  }

  if (state.boost > 0) {
    ctx.strokeStyle = 'rgba(121,199,232,0.5)';
    ctx.lineWidth = 0.05;
    ctx.beginPath();
    ctx.arc(0, 0, r + 0.16, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.save();
  ctx.rotate(p.face);

  ctx.fillStyle = '#323b4a';
  roundRect(-r * 1.1, -r * 0.44, r * 0.56, r * 0.88, 0.08);
  ctx.fill();

  ctx.fillStyle = '#e8a33d';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#a86f1d';
  ctx.lineWidth = 0.04;
  ctx.stroke();

  ctx.fillStyle = 'rgba(255,255,255,0.13)';
  ctx.beginPath();
  ctx.arc(-r * 0.12, -r * 0.3, r * 0.42, Math.PI * 1.05, Math.PI * 1.7);
  ctx.lineTo(-r * 0.1, 0);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#fff8ea';
  roundRect(r * 0.1, -0.09, 0.2, 0.14, 0.02);
  ctx.fill();
  ctx.fillStyle = '#9a6a1f';
  ctx.font = 'bold 0.09px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('IT', r * 0.2, -0.018);

  ctx.fillStyle = '#f2cda6';
  ctx.beginPath();
  ctx.arc(r * 0.42, 0, 0.17, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#b98a5c';
  ctx.lineWidth = 0.025;
  ctx.stroke();

  ctx.fillStyle = '#2b2118';
  ctx.beginPath();
  ctx.arc(r * 0.36, -0.03, 0.055, Math.PI, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  ctx.restore();
}

function drawPrinter() {
  const pr = state.printer;
  const p = state.player;
  const d = Math.sqrt(dist2(pr.x, pr.y, p.x, p.y));
  const danger = clamp(1 - d / 5.2, 0, 1);

  drawShadow(pr.x, pr.y + 0.55, pr.r * 1.15, pr.r * 0.5);

  if (danger > 0) {
    const glow = ctx.createRadialGradient(pr.x, pr.y, pr.r * 0.5, pr.x, pr.y, pr.r * 2.3);
    glow.addColorStop(0, `rgba(224,85,63,${0.26 * danger})`);
    glow.addColorStop(1, 'rgba(224,85,63,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(pr.x, pr.y, pr.r * 2.3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  ctx.translate(pr.x, pr.y);
  ctx.rotate(pr.angle);

  ctx.fillStyle = '#20252d';
  for (const [wx, wy] of [[-0.72, -0.74], [-0.72, 0.74], [0.58, -0.74], [0.58, 0.74]]) {
    ctx.beginPath();
    ctx.arc(wx, wy, 0.16, 0, Math.PI * 2);
    ctx.fill();
  }

  const bodyG = ctx.createLinearGradient(-0.9, -0.8, 0.9, 0.8);
  bodyG.addColorStop(0, '#454f5e');
  bodyG.addColorStop(0.55, '#3a4351');
  bodyG.addColorStop(1, '#2f3743');
  ctx.fillStyle = bodyG;
  roundRect(-0.95, -0.8, 1.9, 1.6, 0.26);
  ctx.fill();
  ctx.strokeStyle = '#5b6779';
  ctx.lineWidth = 0.06;
  ctx.stroke();

  ctx.fillStyle = '#232a34';
  roundRect(-0.64, -0.56, 0.82, 1.12, 0.1);
  ctx.fill();
  ctx.fillStyle = 'rgba(244,239,226,0.82)';
  for (let i = 0; i < 3; i += 1) {
    roundRect(-0.56, -0.48 + i * 0.3, 0.66, 0.2, 0.02);
    ctx.fill();
  }

  ctx.fillStyle = '#161c25';
  roundRect(0.78, -0.36, 0.2, 0.72, 0.05);
  ctx.fill();

  ctx.fillStyle = '#f4efe2';
  ctx.save();
  ctx.translate(0.92, 0.02);
  ctx.rotate(Math.sin(state.time * 5) * 0.04 + 0.08);
  roundRect(0, -0.22, 0.34, 0.44, 0.02);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,110,96,0.6)';
  ctx.lineWidth = 0.012;
  ctx.beginPath();
  ctx.moveTo(0.05, -0.1);
  ctx.lineTo(0.29, -0.1);
  ctx.moveTo(0.05, -0.02);
  ctx.lineTo(0.29, -0.02);
  ctx.moveTo(0.05, 0.06);
  ctx.lineTo(0.29, 0.06);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#10161e';
  roundRect(0.32, -0.74, 0.48, 0.36, 0.06);
  ctx.fill();

  const blink = Math.sin(state.time * 3.1) > 0.92 ? 0.25 : 1;
  ctx.save();
  ctx.shadowColor = '#ff5a3c';
  ctx.shadowBlur = 0.24;
  ctx.fillStyle = `rgba(255,90,60,${blink})`;
  ctx.beginPath();
  ctx.arc(0.56, -0.64, 0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0.56, -0.48, 0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.font = '0.15px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.save();
  ctx.translate(0.05, 0.6);
  ctx.rotate(-pr.angle - (view.portrait ? Math.PI / 2 : 0));
  ctx.fillText('IT-PRINT 9000', 0, 0);
  ctx.restore();

  ctx.restore();

  if (danger > 0.25) {
    ctx.save();
    ctx.setLineDash([0.2, 0.16]);
    ctx.lineDashOffset = -state.time * 0.8;
    ctx.strokeStyle = `rgba(224,85,63,${0.55 * danger})`;
    ctx.lineWidth = 0.05;
    ctx.beginPath();
    ctx.arc(pr.x, pr.y, pr.r + 0.26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawEffects() {
  for (const pt of state.particles) {
    ctx.globalAlpha = clamp(pt.life / pt.max, 0, 1);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const f of state.floats) {
    ctx.globalAlpha = clamp(f.life / f.max, 0, 1);
    ctx.font = `bold ${f.size}px "Segoe UI", sans-serif`;
    ctx.fillStyle = f.color;
    if (view.portrait) {
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(-Math.PI / 2);
      ctx.fillText(f.text, 0, 0);
      ctx.restore();
    } else {
      ctx.fillText(f.text, f.x, f.y);
    }
  }
  ctx.globalAlpha = 1;
}

function drawVignette() {
  const p = state.player;
  const pr = state.printer;
  const d = Math.sqrt(dist2(p.x, p.y, pr.x, pr.y));
  const intensity = clamp((6 - d) / 6, 0, 1);
  if (intensity > 0) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.26, w / 2, h / 2, Math.max(w, h) * 0.64);
    g.addColorStop(0, 'rgba(224,85,63,0)');
    g.addColorStop(1, `rgba(224,85,63,${0.26 * intensity})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
  if (state.flash > 0) {
    ctx.fillStyle = `rgba(224,85,63,${0.18 * state.flash})`;
    ctx.fillRect(0, 0, window.innerWidth, window.innerHeight);
  }
}

function draw() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

  const shake = state.shake > 0 ? state.shake : 0;
  const sx = (Math.random() * 2 - 1) * shake * 9;
  const sy = (Math.random() * 2 - 1) * shake * 9;

  ctx.translate(view.ox + sx, view.oy + sy);
  if (view.portrait) {
    ctx.translate(WORLD_H * view.scale, 0);
    ctx.rotate(Math.PI / 2);
  }
  ctx.scale(view.scale, view.scale);

  drawFloor();
  drawDesks();
  for (const p of state.pickups) drawPickup(p);
  drawPlayer();
  drawPrinter();
  drawEffects();

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawVignette();
}

/* ---------- loop ---------- */

function frame(now) {
  const dt = last ? clamp((now - last) / 1000, 0, 0.05) : 0;
  last = now;
  state.time += dt;

  if (state.mode === 'playing') coreUpdate(dt);
  updateEffects(dt);
  state.shake = Math.max(0, state.shake - dt * 26);
  state.flash = Math.max(0, state.flash - dt * 3.2);

  draw();
  updateHUD();

  requestAnimationFrame(frame);
}

/* ---------- input ---------- */

function pointerWorld(clientX, clientY) {
  if (view.portrait) {
    return {
      x: (clientY - view.oy) / view.scale,
      y: (WORLD_H * view.scale - (clientX - view.ox)) / view.scale,
    };
  }
  return {
    x: (clientX - view.ox) / view.scale,
    y: (clientY - view.oy) / view.scale,
  };
}

function worldToScreen(x, y) {
  if (view.portrait) {
    return {
      x: view.ox + (WORLD_H - y) * view.scale,
      y: view.oy + x * view.scale,
    };
  }
  return {
    x: view.ox + x * view.scale,
    y: view.oy + y * view.scale,
  };
}

canvas.addEventListener('pointerdown', (e) => {
  if (state.mode !== 'playing') return;
  e.preventDefault();
  try { canvas.setPointerCapture(e.pointerId); } catch { /* noop */ }
  state.pointer.active = true;
  const w = pointerWorld(e.clientX, e.clientY);
  state.pointer.x = w.x;
  state.pointer.y = w.y;
});

canvas.addEventListener('pointermove', (e) => {
  if (!state.pointer.active) return;
  const w = pointerWorld(e.clientX, e.clientY);
  state.pointer.x = w.x;
  state.pointer.y = w.y;
});

['pointerup', 'pointercancel'].forEach((ev) => {
  canvas.addEventListener(ev, () => { state.pointer.active = false; });
});

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape') {
    e.preventDefault();
    if (state.mode === 'playing') pauseGame();
    else if (state.mode === 'paused') resumeGame();
    return;
  }
  if (state.mode !== 'playing') return;
  if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
    state.keys.add(e.code);
    e.preventDefault();
  }
});

window.addEventListener('keyup', (e) => {
  state.keys.delete(e.code);
});

window.addEventListener('blur', () => {
  state.keys.clear();
  state.pointer.active = false;
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) pauseGame();
});

window.addEventListener('resize', resize);

/* ---------- buttons ---------- */

function setNote(text, error) {
  menuNote.textContent = text;
  menuNote.classList.toggle('error', Boolean(error));
}

function tryStart() {
  const raw = menuNameInput.value.trim();
  if (!raw) {
    setNote('Write your name first — اكتب اسمك أول.', true);
    menuNameInput.focus();
    return;
  }
  if (!/[\u0600-\u06ff]/.test(raw)) {
    setNote('Please write your name in Arabic — يرجى كتابة الاسم بالعربي.', true);
    menuNameInput.focus();
    return;
  }
  setNote(NOTE_DEFAULT, false);
  state.name = raw;
  localStorage.setItem('printerName', raw);
  ensureAudio();
  sfx.start();
  startRun();
}

startBtn.addEventListener('click', tryStart);

menuNameInput.addEventListener('input', () => {
  if (menuNote.classList.contains('error')) setNote(NOTE_DEFAULT, false);
  localStorage.setItem('printerName', menuNameInput.value.trim());
});

menuNameInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') tryStart();
});

againBtn.addEventListener('click', () => {
  ensureAudio();
  startRun();
});

menuBtn.addEventListener('click', () => {
  state.mode = 'menu';
  resetDemo();
  showScreen('menu');
});

pauseBtn.addEventListener('click', () => {
  if (state.mode === 'playing') pauseGame();
  else if (state.mode === 'paused') resumeGame();
});

resumeBtn.addEventListener('click', resumeGame);

quitBtn.addEventListener('click', () => {
  state.mode = 'menu';
  resetDemo();
  showScreen('menu');
});

function updateMuteBtn() {
  muteBtn.textContent = state.muted ? 'Sound off' : 'Sound on';
  muteBtn.setAttribute('aria-pressed', state.muted ? 'true' : 'false');
}

muteBtn.addEventListener('click', () => {
  state.muted = !state.muted;
  localStorage.setItem('printerMuted', state.muted ? '1' : '0');
  updateMuteBtn();
  if (!state.muted) {
    ensureAudio();
    sfx.jam();
  }
});

/* ---------- debug hook ---------- */

window.__printer = {
  state,
  DURATION,
  layout: { w: WORLD_W, h: WORLD_H },
  update: (dt = 1 / 60) => coreUpdate(dt),
  startRun,
  resetRun,
  resetDemo,
  endRun,
  spawnPickup: (kind, x, y, ttl) => spawnPickup(kind, x, y, ttl),
  spawnOne,
  clearPickups: () => { state.pickups.length = 0; },
  setPlayer: (x, y) => {
    state.player.x = x;
    state.player.y = y;
    state.player.vx = 0;
    state.player.vy = 0;
  },
  setPrinter: (x, y, angle) => {
    state.printer.x = x;
    state.printer.y = y;
    if (angle !== undefined) state.printer.angle = angle;
  },
  setScore: (v) => { state.score = v; },
  setHp: (v) => { state.hp = v; },
  forceTime: (t) => { state.elapsed = t; },
  hideScreens: () => showScreen(null),
  screenPos: (x, y) => worldToScreen(
    x === undefined ? state.player.x : x,
    y === undefined ? state.player.y : y,
  ),
  pauseGame,
  resumeGame,
};

/* ---------- boot ---------- */

loadSettings();
buildHearts();
updateMuteBtn();
resize();
resetDemo();
showScreen('menu');
bestScoreEl.textContent = String(state.best);
requestAnimationFrame(frame);
