const dom = {
  canvas: document.getElementById('scene'),
  hud: document.getElementById('hud'),
  movesLeft: document.getElementById('movesLeft'),
  doorChip: document.getElementById('doorChip'),
  windowChip: document.getElementById('windowChip'),
  muteBtn: document.getElementById('muteBtn'),
  hint: document.getElementById('hint'),
  climbBar: document.getElementById('climbBar'),
  climbDoor: document.getElementById('climbDoor'),
  climbWindow: document.getElementById('climbWindow'),
  tray: document.getElementById('tray'),
  countMonitor: document.getElementById('countMonitor'),
  countPlant: document.getElementById('countPlant'),
  countCup: document.getElementById('countCup'),
  menu: document.getElementById('menu'),
  over: document.getElementById('over'),
  pause: document.getElementById('pause'),
  overEyebrow: document.getElementById('overEyebrow'),
  overTitle: document.getElementById('overTitle'),
  overLine: document.getElementById('overLine'),
  finalStars: document.getElementById('finalStars'),
  finalScore: document.getElementById('finalScore'),
  finalMoves: document.getElementById('finalMoves'),
  finalBest: document.getElementById('finalBest'),
  menuNameInput: document.getElementById('menuNameInput'),
  menuNote: document.getElementById('menuNote'),
  bestScore: document.getElementById('bestScore'),
  startBtn: document.getElementById('startBtn'),
  againBtn: document.getElementById('againBtn'),
  menuBtn: document.getElementById('menuBtn'),
  resumeBtn: document.getElementById('resumeBtn'),
  quitBtn: document.getElementById('quitBtn'),
};

/* ---------------- audio ---------------- */

let actx = null;
let muted = localStorage.getItem('deskEscapeMuted') === '1';

function ensureAudio() {
  if (!actx) {
    try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch { actx = null; }
  }
  if (actx && actx.state === 'suspended') actx.resume();
}

function tone(freq, dur = 0.12, type = 'sine', vol = 0.05, slide = 0) {
  if (muted || !actx) return;
  const t = actx.currentTime;
  const osc = actx.createOscillator();
  const gain = actx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.linearRampToValueAtTime(Math.max(40, freq + slide), t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(actx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

const sfx = {
  pick: () => tone(520, 0.05, 'square', 0.025),
  drop: () => tone(240, 0.09, 'square', 0.03, -50),
  land: () => { tone(170, 0.07, 'sine', 0.06); tone(110, 0.1, 'sine', 0.04); },
  tip: () => tone(320, 0.32, 'sawtooth', 0.045, -190),
  climb: () => { tone(330, 0.09, 'triangle', 0.05); setTimeout(() => tone(440, 0.09, 'triangle', 0.05), 90); setTimeout(() => tone(550, 0.12, 'triangle', 0.05), 180); },
  win: () => { tone(523, 0.12, 'triangle', 0.06); setTimeout(() => tone(659, 0.12, 'triangle', 0.06), 110); setTimeout(() => tone(784, 0.2, 'triangle', 0.07), 220); },
  stuck: () => { tone(220, 0.2, 'sawtooth', 0.04, -80); setTimeout(() => tone(150, 0.3, 'sawtooth', 0.04, -40), 180); },
};

function syncMuteButton() {
  dom.muteBtn.textContent = muted ? 'Sound off' : 'Sound on';
  dom.muteBtn.setAttribute('aria-pressed', String(muted));
}

dom.muteBtn.addEventListener('click', () => {
  muted = !muted;
  localStorage.setItem('deskEscapeMuted', muted ? '1' : '0');
  syncMuteButton();
  if (!muted) { ensureAudio(); tone(660, 0.08, 'sine', 0.05); }
});

/* ---------------- world ---------------- */

const VIEW_W = 12;
const VIEW_H = 6.5;
const WALL_X = 10.9;
const GRAV = 16;
const MOVE_TOTAL = 7;

const EXITS = {
  door: { threshold: 1.52, minCenterX: 8.8 },
  window: { threshold: 3.05, minCenterX: 9.6 },
};

const PIECE_TYPES = {
  monitor: { w: 0.66, h: 0.46, count: 3, label: 'Monitor' },
  plant: { w: 0.54, h: 1.02, count: 2, label: 'Plant' },
  cup: { w: 0.24, h: 0.26, count: 2, label: 'Coffee cup' },
};

const state = {
  mode: 'menu',
  paused: false,
  playerName: '',
  pieces: [],
  inventory: { monitor: 3, plant: 2, cup: 2 },
  selected: 'plant',
  movesLeft: MOVE_TOTAL,
  movesUsed: 0,
  climbAnim: null,
  stuckTimer: 0,
  time: 0,
  playerX: 3.35,
  playerY: 0,
  bubble: null,
  ghostX: 6,
  ghostOn: false,
  saidDoor: false,
  saidWindow: false,
  saidTip: false,
  result: null,
};

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (k) => k * k * (3 - 2 * k);

let nextId = 1;

function say(text, seconds = 2.2) {
  state.bubble = { text, t: seconds };
}

function autoSelect() {
  for (const type of ['plant', 'monitor', 'cup']) {
    if (state.inventory[type] > 0) { state.selected = type; return; }
  }
}

function resetRun() {
  state.pieces.length = 0;
  state.inventory = { monitor: PIECE_TYPES.monitor.count, plant: PIECE_TYPES.plant.count, cup: PIECE_TYPES.cup.count };
  state.selected = 'plant';
  state.movesLeft = MOVE_TOTAL;
  state.movesUsed = 0;
  state.climbAnim = null;
  state.stuckTimer = 0;
  state.playerX = 3.35;
  state.playerY = 0;
  state.bubble = null;
  state.saidDoor = false;
  state.saidWindow = false;
  state.saidTip = false;
  state.result = null;
  nextId = 1;
  syncUI();
}

/* ---------------- physics ---------------- */

function overlapX(a, b) {
  return Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
}

function pieceTop(p) {
  return p.y + p.h;
}

function landingFor(p, x, nextBottom, prevBottom) {
  let best = -1;
  for (const o of state.pieces) {
    if (o === p || o.mode !== 'settled') continue;
    if (overlapX(o, { x, w: p.w }) < 0.08) continue;
    const top = pieceTop(o);
    if (top <= prevBottom + 0.001 && top >= nextBottom - 0.001 && top > best) best = top;
  }
  if (nextBottom <= 0.001 && best < 0) best = 0;
  if (best < 0) return null;
  let sMin = Infinity;
  let sMax = -Infinity;
  for (const o of state.pieces) {
    if (o === p || o.mode !== 'settled') continue;
    if (Math.abs(pieceTop(o) - best) > 0.02) continue;
    if (overlapX(o, { x, w: p.w }) < 0.08) continue;
    sMin = Math.min(sMin, o.x);
    sMax = Math.max(sMax, o.x + o.w);
  }
  if (best === 0 && sMin === Infinity) { sMin = 0; sMax = WALL_X; }
  return { top: best, sMin, sMax };
}

function dropAt(worldX) {
  if (state.mode !== 'playing' || state.climbAnim) return false;
  if (state.pieces.some((p) => p.mode === 'falling' || p.mode === 'tipping')) return false;
  const type = state.selected;
  if (!type || state.inventory[type] <= 0 || state.movesLeft <= 0) return false;
  const t = PIECE_TYPES[type];
  const x = clamp(worldX - t.w / 2, 0.3, WALL_X - t.w - 0.15);
  const p = {
    id: nextId++,
    type,
    w: t.w,
    h: t.h,
    x,
    y: VIEW_H - 0.35,
    vy: 0,
    mode: 'falling',
    wob: 0,
    rot: 0,
    tip: null,
  };
  state.pieces.push(p);
  state.inventory[type] -= 1;
  state.movesLeft -= 1;
  state.movesUsed += 1;
  if (state.inventory[type] <= 0) autoSelect();
  sfx.drop();
  syncUI();
  return true;
}

function settle(p, land) {
  p.y = land.top;
  const cx = p.x + p.w / 2;
  const mid = (land.sMin + land.sMax) / 2;
  const inset = Math.min(0.18 * p.w, 0.12);
  if (land.sMax - land.sMin > 0.02 && cx >= land.sMin + inset && cx <= land.sMax - inset) {
    p.mode = 'settled';
    p.wob = 0.05;
    sfx.land();
    if (state.pieces.filter((q) => q.mode === 'settled').length === 1) say('ثبتت!', 1.6);
  } else {
    const dir = cx < mid ? -1 : 1;
    p.mode = 'tipping';
    p.tip = { t: 0, dir, pivotX: cx < mid ? land.sMin : land.sMax, topY: p.y };
    sfx.tip();
    if (!state.saidTip) { state.saidTip = true; say('لاااا…', 1.8); }
  }
}

function update(dt) {
  if (state.mode !== 'playing') return;
  state.time += dt;

  if (state.bubble) {
    state.bubble.t -= dt;
    if (state.bubble.t <= 0) state.bubble = null;
  }

  for (const p of state.pieces) {
    if (p.mode === 'falling') {
      p.vy += GRAV * dt;
      const prev = p.y;
      p.y -= p.vy * dt;
      const land = landingFor(p, p.x, p.y, prev);
      if (land) settle(p, land);
    } else if (p.mode === 'tipping') {
      p.tip.t += dt;
      const k = Math.min(1, p.tip.t / 0.55);
      p.rot = p.tip.dir * k * k * 1.45;
      if (k >= 1) {
        p.mode = 'fallen';
        p.rot = p.tip.dir * (Math.PI / 2);
        p.x = clamp(p.tip.pivotX + p.tip.dir * (p.w * 0.55 + p.h * 0.1), 0.2, WALL_X - p.w - 0.1);
        p.y = 0;
      }
    } else if (p.mode === 'settled' && p.wob > 0) {
      p.wob = Math.max(0, p.wob - dt * 0.16);
    }
  }

  if (state.climbAnim) {
    const a = state.climbAnim;
    a.t += dt;
    const d1 = 0.45, d2 = 0.55, d3 = 0.35;
    if (a.t < d1) {
      state.playerX = lerp(a.startX, a.standX, ease(a.t / d1));
      state.playerY = 0;
    } else if (a.t < d1 + d2) {
      state.playerX = a.standX;
      state.playerY = lerp(0, a.topY, ease((a.t - d1) / d2));
    } else if (a.t < d1 + d2 + d3) {
      const k = (a.t - d1 - d2) / d3;
      state.playerX = lerp(a.standX, a.exitX, ease(k));
      state.playerY = lerp(a.topY, a.exitY, ease(k));
    } else {
      state.climbAnim = null;
      endRun(a.kind);
      return;
    }
  }

  const opts = climbOptions();
  if (!state.climbAnim) {
    if (opts.door && !state.saidDoor) { state.saidDoor = true; say('الباب! الباب!', 1.8); }
    if (opts.window && !state.saidWindow) { state.saidWindow = true; say('الدريشة… قريبة!', 1.8); }
    if (state.movesLeft === 0 && !state.pieces.some((p) => p.mode === 'falling' || p.mode === 'tipping') && !opts.door && !opts.window) {
      state.stuckTimer += dt;
      if (state.stuckTimer > 1.6) { endRun('stuck'); return; }
    } else {
      state.stuckTimer = 0;
    }
  }

  syncUI();
}

function climbOptions() {
  const res = { door: null, window: null };
  for (const p of state.pieces) {
    if (p.mode !== 'settled') continue;
    const cx = p.x + p.w / 2;
    const top = pieceTop(p);
    for (const key of ['door', 'window']) {
      const ex = EXITS[key];
      if (cx < ex.minCenterX || top < ex.threshold - 0.01) continue;
      if (!res[key] || top > res[key].top) res[key] = { top, cx, piece: p };
    }
  }
  return res;
}

function climb(kind) {
  if (state.mode !== 'playing' || state.climbAnim) return false;
  const opts = climbOptions();
  if (!opts[kind]) return false;
  const target = opts[kind];
  state.climbAnim = {
    kind,
    t: 0,
    startX: state.playerX,
    standX: clamp(target.cx + 0.28, 0.6, WALL_X - 0.4),
    topY: target.top,
    exitX: WALL_X - 0.35,
    exitY: kind === 'window' ? EXITS.window.threshold + 0.55 : EXITS.door.threshold + 0.35,
  };
  say(kind === 'window' ? 'من هنا! دريشة!' : 'بطلع من الباب…', 1.6);
  sfx.climb();
  syncUI();
  return true;
}

/* ---------------- run / end ---------------- */

const defaultNote = 'Your name shows on the results screen. Write it in Arabic — اكتب اسمك بالعربي.';

function readName() {
  const name = dom.menuNameInput.value.trim().replace(/\s+/g, ' ');
  if (!name) {
    dom.menuNote.textContent = 'Enter your name first (1–16 characters). اكتب اسمك بالعربي.';
    dom.menuNote.classList.add('error');
    dom.menuNameInput.focus();
    return '';
  }
  if (!/[\u0600-\u06ff]/.test(name)) {
    dom.menuNote.textContent = 'Please write your name in Arabic letters — اكتب اسمك بالحروف العربية.';
    dom.menuNote.classList.add('error');
    dom.menuNameInput.focus();
    return '';
  }
  dom.menuNote.textContent = defaultNote;
  dom.menuNote.classList.remove('error');
  return name;
}

function startRun() {
  const name = readName();
  if (!name) return false;
  ensureAudio();
  state.playerName = name;
  localStorage.setItem('deskEscapeName', name);
  resetRun();
  state.mode = 'playing';
  state.paused = false;
  showScreen('playing');
  say('محتاج أطلع من هالمكتب…', 2.4);
  syncUI();
  return true;
}

function endRun(kind) {
  if (state.mode !== 'playing') return;
  state.mode = 'over';
  state.result = kind;

  const movesLeft = state.movesLeft;
  let stars = 0;
  let score = 0;
  let eyebrow = '';
  let title = '';
  let line = '';
  if (kind === 'window') {
    stars = movesLeft >= 2 ? 3 : 2;
    score = 400 + movesLeft * 100;
    eyebrow = 'Escaped · window route';
    title = 'You climbed out the window';
    line = 'Monitor tower, plant base, coffee on top — and out you go. The office will call it a structural miracle.';
  } else if (kind === 'door') {
    stars = 1;
    score = 150 + movesLeft * 60;
    eyebrow = 'Escaped · door route';
    title = 'You climbed over the deliveries';
    line = 'Out the door like it was a normal Tuesday. Nobody saw a thing — mostly because nobody looked up.';
  } else {
    eyebrow = 'Out of moves';
    title = 'Still stuck';
    line = 'The tower is built, and so is the wall. The window is right there, mocking you.';
  }
  const arabic = kind === 'window'
    ? 'طلعت من الدريشة… والقهوة بعدها حارة.'
    : kind === 'door'
      ? 'طلعت من الباب… ولا كأن شي صار.'
      : 'يلا، جرب مرة ثانية.';
  dom.overEyebrow.textContent = `${state.playerName} · ${eyebrow}`;
  dom.overTitle.textContent = title;
  dom.overLine.innerHTML = `${line}<span class="ar">${arabic}</span>`;
  dom.finalStars.innerHTML = [0, 1, 2]
    .map((i) => `<span class="${i < stars ? '' : 'dim'}">★</span>`)
    .join('');
  dom.finalScore.textContent = String(score);
  dom.finalMoves.textContent = String(movesLeft);

  const best = Math.max(Number(localStorage.getItem('deskEscapeBest') || 0), score);
  localStorage.setItem('deskEscapeBest', String(best));
  dom.finalBest.textContent = String(best);
  dom.bestScore.textContent = String(best);

  if (kind === 'stuck') sfx.stuck(); else sfx.win();
  showScreen('over');
}

/* ---------------- screens ---------------- */

function showScreen(name) {
  dom.menu.hidden = name !== 'menu';
  dom.over.hidden = name !== 'over';
  dom.pause.hidden = name !== 'pause';
  dom.hud.hidden = name !== 'playing';
  dom.tray.hidden = name !== 'playing';
  if (name !== 'playing') dom.climbBar.hidden = true;
}

function syncUI() {
  if (state.mode !== 'playing') {
    dom.climbBar.hidden = true;
    return;
  }
  dom.movesLeft.textContent = String(state.movesLeft);
  dom.countMonitor.textContent = String(state.inventory.monitor);
  dom.countPlant.textContent = String(state.inventory.plant);
  dom.countCup.textContent = String(state.inventory.cup);
  document.querySelectorAll('.piece-btn').forEach((btn) => {
    const type = btn.dataset.type;
    btn.disabled = state.inventory[type] <= 0 || state.movesLeft <= 0;
    btn.classList.toggle('selected', state.selected === type);
  });

  const opts = climbOptions();
  dom.doorChip.classList.toggle('ready', Boolean(opts.door));
  dom.windowChip.classList.toggle('ready', Boolean(opts.window));

  const show = Boolean(opts.door || opts.window) && !state.climbAnim && !state.paused;
  dom.climbBar.hidden = !show;
  dom.climbDoor.disabled = !opts.door;
  dom.climbWindow.disabled = !opts.window;
  dom.climbDoor.classList.toggle('accent', !opts.window);
  dom.climbWindow.classList.toggle('accent', Boolean(opts.window));
}

/* ---------------- menu wiring ---------------- */

dom.startBtn.addEventListener('click', startRun);
dom.againBtn.addEventListener('click', startRun);
dom.menuBtn.addEventListener('click', () => {
  state.mode = 'menu';
  resetRun();
  showScreen('menu');
});
dom.resumeBtn.addEventListener('click', togglePause);
dom.quitBtn.addEventListener('click', () => {
  state.paused = false;
  state.mode = 'menu';
  resetRun();
  showScreen('menu');
});
dom.menuNameInput.addEventListener('input', () => {
  dom.menuNote.textContent = defaultNote;
  dom.menuNote.classList.remove('error');
});

function togglePause() {
  if (state.mode === 'menu' || state.mode === 'over') return;
  state.paused = !state.paused;
  if (state.paused) showScreen('pause');
  else showScreen('playing');
  syncUI();
}

document.querySelectorAll('.piece-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (state.mode !== 'playing' || state.paused) return;
    if (state.inventory[btn.dataset.type] <= 0) return;
    state.selected = btn.dataset.type;
    sfx.pick();
    syncUI();
  });
});

dom.climbDoor.addEventListener('click', () => climb('door'));
dom.climbWindow.addEventListener('click', () => climb('window'));

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { togglePause(); return; }
  if (state.mode !== 'playing' || state.paused) return;
  if (e.key === '1') { state.selected = 'monitor'; sfx.pick(); syncUI(); }
  if (e.key === '2') { state.selected = 'plant'; sfx.pick(); syncUI(); }
  if (e.key === '3') { state.selected = 'cup'; sfx.pick(); syncUI(); }
});

/* ---------------- canvas ---------------- */

const canvas = dom.canvas;
const ctx = canvas.getContext('2d');
let dpr = 1;
let vs = 1;
let vox = 0;
let voy = 0;

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cw = window.innerWidth;
  const ch = window.innerHeight;
  canvas.width = Math.round(cw * dpr);
  canvas.height = Math.round(ch * dpr);
  vs = Math.min(cw / VIEW_W, ch / VIEW_H);
  vox = (cw - VIEW_W * vs) / 2;
  voy = (ch - VIEW_H * vs) / 2;
}

window.addEventListener('resize', resize);

const fy = (y) => VIEW_H - y;

function rect(x, y, w, h, fill, r = 0) {
  ctx.fillStyle = fill;
  if (r > 0) {
    ctx.beginPath();
    ctx.roundRect(x, fy(y + h), w, h, r);
    ctx.fill();
  } else {
    ctx.fillRect(x, fy(y + h), w, h);
  }
}

function circle(cx, cy, rad, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(cx, fy(cy), rad, 0, Math.PI * 2);
  ctx.fill();
}

function ellipse(cx, cy, rx, ry, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(cx, fy(cy), rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function line(x1, y1, x2, y2, color, w = 0.02) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.moveTo(x1, fy(y1));
  ctx.lineTo(x2, fy(y2));
  ctx.stroke();
}

function label(str, x, y, size, color, align = 'center', weight = 700) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, fy(y));
  ctx.textAlign = 'left';
}

/* ---------------- scene art ---------------- */

function drawWall() {
  const g = ctx.createLinearGradient(0, fy(VIEW_H), 0, fy(0));
  g.addColorStop(0, '#1b2431');
  g.addColorStop(0.6, '#18202b');
  g.addColorStop(1, '#141a23');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, fy(0) + 1);

  // wall panel seams
  for (let x = 0.8; x < VIEW_W; x += 1.9) line(x, 0.2, x, VIEW_H, 'rgba(255,255,255,0.025)', 0.015);

  // ceiling
  rect(0, VIEW_H - 0.22, VIEW_W, 0.22, '#202936');

  // floor
  rect(0, -0.5, VIEW_W, 0.5, '#10151d');
  rect(0, -0.5, VIEW_W, 0.06, '#0c1016');
  for (let x = 0; x < VIEW_W; x += 0.8) line(x, -0.36, x + 0.4, -0.36, 'rgba(255,255,255,0.045)', 0.012);
  // skirting board
  rect(0, 0, VIEW_W, 0.15, '#232c39');
  line(0, 0.15, VIEW_W, 0.15, '#2e3947', 0.012);
}

function drawWindow() {
  // sill
  rect(9.88, 2.94, 1.02, 0.12, '#2c3542', 0.02);
  // frame
  rect(10.02, 2.98, 0.88, 1.66, '#d8d0bd', 0.03);
  // glass
  const g = ctx.createLinearGradient(0, fy(4.6), 0, fy(3.1));
  g.addColorStop(0, '#2e5d7d');
  g.addColorStop(0.55, '#4f8fae');
  g.addColorStop(1, '#8fc6d2');
  ctx.fillStyle = g;
  ctx.fillRect(10.08, fy(4.56), 0.76, 1.5);
  // skyline
  ctx.fillStyle = '#2c465c';
  const base = fy(3.16);
  const skyline = [[10.1, 0.14, 0.35], [10.27, 0.1, 0.22], [10.4, 0.16, 0.44], [10.59, 0.12, 0.28], [10.74, 0.09, 0.18]];
  for (const [x, w, h] of skyline) ctx.fillRect(x, base - h, w, h);
  circle(10.62, 4.28, 0.11, '#e8c46a');
  // mullions
  line(10.46, 3.06, 10.46, 4.5, '#cfc6b2', 0.03);
  line(10.08, 3.8, 10.84, 3.8, '#cfc6b2', 0.025);
  // glow
  ctx.fillStyle = 'rgba(143,198,210,0.05)';
  ctx.fillRect(9.0, fy(2.9), 1.9, 2.9);
}

function drawDoor() {
  // frame
  rect(9.98, 0.14, 0.94, 2.22, '#2e3947', 0.02);
  // opening
  rect(10.05, 0.14, 0.86, 2.16, '#12161f', 0.02);
  // handle + sign
  circle(10.78, 1.1, 0.035, '#c9b98f');
  rect(10.1, 2.42, 0.76, 0.26, '#123028', 0.03);
  label('EXIT', 10.48, 2.49, 0.13, '#7fe0b0');
  // delivery boxes blocking the doorway
  const boxes = [
    [10.06, 0.14, 0.84, 0.5, '#a97b4a'],
    [10.12, 0.64, 0.76, 0.48, '#b98a55'],
    [10.2, 1.1, 0.66, 0.42, '#a97b4a'],
  ];
  for (const [x, y, w, h, c] of boxes) {
    rect(x, y, w, h, c, 0.02);
    line(x + 0.03, y + h - 0.05, x + w - 0.03, y + h - 0.05, 'rgba(60,40,20,0.35)', 0.02);
    line(x + w / 2, y + 0.03, x + w / 2, y + h - 0.03, 'rgba(255,255,255,0.18)', 0.03);
  }
  label('deliveries', 10.5, 0.62, 0.11, 'rgba(30,20,10,0.55)', 'center', 700);
}

function drawDesk() {
  // desk top + legs
  rect(1.0, 0.7, 2.6, 0.09, '#8a5a2b', 0.02);
  rect(1.05, 0.0, 0.09, 0.7, '#5d3c1d');
  rect(3.44, 0.0, 0.09, 0.7, '#5d3c1d');
  rect(1.0, 0.28, 0.06, 0.42, '#5d3c1d');
  // drawers
  rect(3.12, 0.24, 0.42, 0.46, '#7a4f26', 0.02);
  line(3.16, 0.44, 3.5, 0.44, 'rgba(0,0,0,0.25)', 0.015);
  circle(3.33, 0.34, 0.025, '#2c1c0d');
  // monitor on the desk
  rect(1.75, 0.79, 0.78, 0.5, '#232933', 0.04);
  rect(1.8, 0.84, 0.68, 0.4, '#16323f', 0.02);
  line(1.86, 0.98, 2.36, 0.98, '#79c7e8', 0.02);
  line(1.86, 1.06, 2.22, 1.06, '#3d7d97', 0.02);
  // mug
  rect(2.72, 0.79, 0.15, 0.15, '#e8e2d4', 0.02);
  circle(2.89, 0.86, 0.045, 'rgba(232,226,212,0.9)');
  // tiny desk plant
  rect(2.98, 0.79, 0.14, 0.14, '#b06b3f', 0.02);
  circle(3.05, 0.99, 0.09, '#4a9e74');
  circle(2.99, 1.03, 0.07, '#3c8a63');
  // chair
  rect(2.42, 0.42, 0.42, 0.07, '#20242c', 0.02);
  rect(2.46, 0.49, 0.06, 0.4, '#20242c');
  rect(2.42, 0.86, 0.08, 0.32, '#20242c', 0.02);
  // shelf with binders (right of desk)
  rect(4.0, 1.72, 1.3, 0.06, '#5d3c1d');
  rect(4.0, 1.15, 1.3, 0.06, '#5d3c1d');
  const binders = ['#c46a4f', '#4f7bb8', '#6fae78', '#c9994f'];
  binders.forEach((c, i) => rect(4.1 + i * 0.28, 1.78, 0.2, 0.5, c, 0.015));
  binders.forEach((c, i) => rect(4.14 + i * 0.3, 1.21, 0.18, 0.44, c, 0.015));
}

function drawWallDecor() {
  // clock
  circle(6.3, 4.9, 0.34, '#202834');
  circle(6.3, 4.9, 0.28, '#e8e2d4');
  line(6.3, 4.9, 6.3, 5.1, '#20242c', 0.03);
  line(6.3, 4.9, 6.44, 4.82, '#20242c', 0.03);
  circle(6.3, 4.9, 0.02, '#20242c');

  // framed notices
  rect(4.9, 3.9, 0.8, 0.6, '#242e3c', 0.02);
  rect(4.96, 3.96, 0.68, 0.48, '#d9d2c2', 0.01);
  line(5.06, 4.3, 5.54, 4.3, '#8a8f97', 0.015);
  line(5.06, 4.18, 5.44, 4.18, '#8a8f97', 0.015);
  line(5.06, 4.06, 5.5, 4.06, '#8a8f97', 0.015);

  rect(7.4, 4.1, 1.0, 0.72, '#242e3c', 0.02);
  rect(7.46, 4.16, 0.88, 0.6, '#c9d7e2', 0.01);
  circle(7.7, 4.42, 0.1, '#6f9db8');
  line(7.86, 4.56, 8.2, 4.56, '#7c8794', 0.015);
  line(7.86, 4.44, 8.1, 4.44, '#7c8794', 0.015);

  // hanging plant top-left
  line(0.7, VIEW_H, 0.7, 5.5, '#39424f', 0.015);
  circle(0.7, 5.4, 0.16, '#3c8a63');
  circle(0.6, 5.28, 0.12, '#4a9e74');
  circle(0.82, 5.3, 0.11, '#4a9e74');

  // lamp
  line(8.6, VIEW_H, 8.6, 5.6, '#39424f', 0.015);
  ctx.fillStyle = '#c9994f';
  ctx.beginPath();
  ctx.moveTo(8.36, fy(5.6));
  ctx.lineTo(8.84, fy(5.6));
  ctx.lineTo(8.74, fy(5.36));
  ctx.lineTo(8.46, fy(5.36));
  ctx.closePath();
  ctx.fill();
  ellipse(8.6, 5.34, 0.04, 0.02, '#ffe6a8');
}

function drawScene() {
  drawWall();
  drawWindow();
  drawDoor();
  drawDesk();
  drawWallDecor();
}

/* ---------------- pieces ---------------- */

function drawMonitor(x, y, w, h) {
  rect(x, y, w, h, '#232933', 0.05);
  rect(x + 0.035, y + 0.045, w - 0.07, h - 0.09, '#0f141c', 0.03);
  rect(x + 0.06, y + 0.075, w - 0.12, h - 0.15, '#173a4b', 0.02);
  ctx.fillStyle = '#79c7e8';
  ctx.fillRect(x + 0.1, fy(y + h - 0.14), (w - 0.2) * 0.62, 0.03);
  ctx.fillStyle = '#3d7d97';
  ctx.fillRect(x + 0.1, fy(y + h - 0.2), (w - 0.2) * 0.42, 0.025);
  circle(x + w - 0.1, y + 0.08, 0.015, '#c9d7e2');
}

function drawPlant(x, y, w, h) {
  const potW = w * 0.62;
  const potH = h * 0.3;
  ctx.fillStyle = '#b06b3f';
  ctx.beginPath();
  ctx.moveTo(x + (w - potW) / 2, fy(y + potH));
  ctx.lineTo(x + (w + potW) / 2, fy(y + potH));
  ctx.lineTo(x + (w + potW * 0.82) / 2, fy(y));
  ctx.lineTo(x + (w - potW * 0.82) / 2, fy(y));
  ctx.closePath();
  ctx.fill();
  rect(x + (w - potW) / 2 - 0.02, y + potH - 0.035, potW + 0.04, 0.05, '#c47b4a', 0.02);
  // foliage
  circle(x + w / 2, y + h * 0.56, w * 0.34, '#3c8a63');
  circle(x + w * 0.28, y + h * 0.74, w * 0.27, '#4a9e74');
  circle(x + w * 0.72, y + h * 0.76, w * 0.26, '#4a9e74');
  circle(x + w * 0.5, y + h * 0.88, w * 0.22, '#57b083');
  line(x + w / 2, y + potH, x + w / 2, y + h * 0.6, '#2f6f4f', 0.02);
}

function drawCup(x, y, w, h) {
  rect(x + 0.015, y, w - 0.03, h * 0.78, '#e8e2d4', 0.03);
  ellipse(x + w / 2, y + h * 0.8, (w - 0.03) / 2 - 0.005, 0.022, '#5a3d24');
  ctx.strokeStyle = '#e8e2d4';
  ctx.lineWidth = 0.028;
  ctx.beginPath();
  ctx.arc(x + w - 0.02, fy(y + h * 0.4), 0.05, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();
  // steam
  ctx.strokeStyle = 'rgba(255,255,255,0.3)';
  ctx.lineWidth = 0.012;
  ctx.beginPath();
  const sx = x + w / 2;
  ctx.moveTo(sx, fy(y + h));
  ctx.bezierCurveTo(sx - 0.04, fy(y + h + 0.08), sx + 0.05, fy(y + h + 0.12), sx, fy(y + h + 0.2));
  ctx.stroke();
}

function drawPieceShape(p) {
  if (p.type === 'monitor') drawMonitor(p.x, p.y, p.w, p.h);
  else if (p.type === 'plant') drawPlant(p.x, p.y, p.w, p.h);
  else drawCup(p.x, p.y, p.w, p.h);
}

function drawFallen(p) {
  const flat = Math.max(0.1, p.h * 0.42);
  if (p.type === 'monitor') {
    rect(p.x, 0.02, p.w, flat, '#232933', 0.03);
    rect(p.x + 0.04, 0.06, p.w - 0.08, flat - 0.08, '#0f141c', 0.02);
  } else if (p.type === 'plant') {
    rect(p.x, 0.02, 0.22, 0.16, '#b06b3f', 0.02);
    circle(p.x + 0.3, 0.12, 0.13, '#3c8a63');
    circle(p.x + 0.44, 0.09, 0.1, '#4a9e74');
    ellipse(p.x + 0.38, 0.2, 0.06, 0.04, '#5a3d24');
  } else {
    rect(p.x, 0.02, p.w, 0.14, '#e8e2d4', 0.03);
    ellipse(p.x + p.w + 0.02, 0.1, 0.04, 0.03, '#5a3d24');
  }
}

function drawPieces() {
  for (const p of state.pieces) {
    if (p.mode === 'fallen') { drawFallen(p); continue; }
    if (p.mode === 'tipping') {
      const angle = p.rot;
      ctx.save();
      ctx.translate(p.tip.pivotX, fy(p.tip.topY));
      ctx.rotate(p.tip.dir * angle);
      ctx.translate(-p.tip.pivotX, -fy(p.tip.topY));
      drawPieceShape(p);
      ctx.restore();
      continue;
    }
    if (p.mode === 'settled' && p.wob > 0.001) {
      const cx = p.x + p.w / 2;
      const angle = Math.sin(state.time * 20) * p.wob;
      ctx.save();
      ctx.translate(cx, fy(p.y));
      ctx.rotate(angle);
      ctx.translate(-cx, -fy(p.y));
      drawPieceShape(p);
      ctx.restore();
      continue;
    }
    drawPieceShape(p);
  }
}

function predictLanding(x, w) {
  let best = -1;
  for (const o of state.pieces) {
    if (o.mode !== 'settled') continue;
    if (overlapX(o, { x, w }) < 0.08) continue;
    best = Math.max(best, pieceTop(o));
  }
  if (best < 0) best = 0;
  let sMin = Infinity;
  let sMax = -Infinity;
  if (best > 0) {
    for (const o of state.pieces) {
      if (o.mode !== 'settled') continue;
      if (Math.abs(pieceTop(o) - best) > 0.02) continue;
      if (overlapX(o, { x, w }) < 0.08) continue;
      sMin = Math.min(sMin, o.x);
      sMax = Math.max(sMax, o.x + o.w);
    }
  }
  if (best === 0) { sMin = 0; sMax = WALL_X; }
  const cx = x + w / 2;
  const inset = Math.min(0.18 * w, 0.12);
  const stable = sMax - sMin > 0.02 && cx >= sMin + inset && cx <= sMax - inset;
  return { y: best, stable };
}

function drawGhost() {
  if (!state.ghostOn || state.mode !== 'playing' || state.climbAnim) return;
  if (state.pieces.some((p) => p.mode === 'falling' || p.mode === 'tipping')) return;
  const t = PIECE_TYPES[state.selected];
  if (!t || state.inventory[state.selected] <= 0 || state.movesLeft <= 0) return;
  const x = clamp(state.ghostX - t.w / 2, 0.3, WALL_X - t.w - 0.15);
  const pred = predictLanding(x, t.w);
  const color = pred.stable ? 'rgba(111,191,143,0.8)' : 'rgba(224,87,79,0.85)';
  ctx.save();
  ctx.setLineDash([0.08, 0.06]);
  ctx.strokeStyle = color;
  ctx.lineWidth = 0.025;
  ctx.strokeRect(x, fy(pred.y + t.h), t.w, t.h);
  ctx.beginPath();
  ctx.moveTo(x + t.w / 2, fy(VIEW_H - 0.15));
  ctx.lineTo(x + t.w / 2, fy(pred.y + t.h + 0.1));
  ctx.stroke();
  ctx.restore();
}

/* ---------------- player ---------------- */

function drawPlayer() {
  const x = state.playerX;
  const y = state.playerY;
  const walking = state.climbAnim && state.climbAnim.t < 0.45;
  const swing = walking ? Math.sin(state.time * 24) * 0.06 : 0;

  ellipse(x, 0.02, 0.32, 0.05, 'rgba(0,0,0,0.35)');
  // legs
  rect(x - 0.14, y + 0.0, 0.11, 0.42 + swing, '#23262e');
  rect(x + 0.04, y + 0.0, 0.11, 0.42 - swing, '#23262e');
  // shoes
  rect(x - 0.17, y + 0.0, 0.15, 0.07, '#14171c', 0.02);
  rect(x + 0.03, y + 0.0, 0.15, 0.07, '#14171c', 0.02);
  // torso
  rect(x - 0.19, y + 0.4, 0.38, 0.42, '#3f6fd8', 0.07);
  // tie
  ctx.fillStyle = '#e8a33d';
  ctx.beginPath();
  ctx.moveTo(x, fy(y + 0.78));
  ctx.lineTo(x + 0.055, fy(y + 0.7));
  ctx.lineTo(x, fy(y + 0.52));
  ctx.lineTo(x - 0.055, fy(y + 0.7));
  ctx.closePath();
  ctx.fill();
  // arms
  rect(x - 0.27, y + 0.44, 0.09, 0.3, '#3461c0', 0.035);
  rect(x + 0.18, y + 0.44, 0.09, 0.3, '#3461c0', 0.035);
  // head
  circle(x, y + 1.0, 0.155, '#e0ac7e');
  ctx.fillStyle = '#2a1d15';
  ctx.beginPath();
  ctx.arc(x, fy(y + 1.03), 0.155, Math.PI, Math.PI * 2);
  ctx.fill();
  // face dots
  circle(x - 0.05, y + 1.0, 0.016, '#20242c');
  circle(x + 0.05, y + 1.0, 0.016, '#20242c');
}

function drawBubble() {
  if (!state.bubble) return;
  const text = state.bubble.text;
  const x = clamp(state.playerX, 1.6, WALL_X - 1.6);
  const y = state.playerY + 1.36;
  ctx.font = '700 0.19px "Segoe UI", system-ui, sans-serif';
  const tw = ctx.measureText(text).width;
  const w = tw + 0.42;
  const h = 0.4;
  ctx.save();
  ctx.globalAlpha = Math.min(1, state.bubble.t * 2);
  ctx.fillStyle = 'rgba(242,237,227,0.96)';
  ctx.beginPath();
  ctx.roundRect(x - w / 2, fy(y + h), w, h, 0.08);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - 0.08, fy(y));
  ctx.lineTo(x + 0.08, fy(y));
  ctx.lineTo(x, fy(y - 0.12));
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1a1306';
  ctx.textAlign = 'center';
  ctx.direction = 'rtl';
  ctx.fillText(text, x, fy(y + 0.14));
  ctx.direction = 'ltr';
  ctx.textAlign = 'left';
  ctx.restore();
}

/* ---------------- input ---------------- */

function pointerWorld(e) {
  const rectBox = canvas.getBoundingClientRect();
  const px = e.clientX - rectBox.left;
  return { x: (px - vox) / vs };
}

canvas.addEventListener('pointermove', (e) => {
  state.ghostX = pointerWorld(e).x;
  state.ghostOn = true;
});

canvas.addEventListener('pointerleave', () => { state.ghostOn = false; });

canvas.addEventListener('pointerdown', (e) => {
  if (state.mode !== 'playing' || state.paused) return;
  const wx = pointerWorld(e).x;
  state.ghostX = wx;
  dropAt(wx);
});

/* ---------------- loop ---------------- */

const clock = { last: performance.now() };

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - clock.last) / 1000);
  clock.last = now;
  if (state.mode === 'playing' && !state.paused) update(dt);
  else state.time += dt;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#0b0f15';
  ctx.fillRect(0, 0, window.innerWidth, window.innerHeight);
  ctx.save();
  ctx.translate(vox, voy);
  ctx.scale(vs, vs);
  drawScene();
  drawPieces();
  drawPlayer();
  drawGhost();
  drawBubble();
  ctx.restore();
}

/* ---------------- boot ---------------- */

resize();
syncMuteButton();
showScreen('menu');
dom.menuNameInput.value = localStorage.getItem('deskEscapeName') || '';
dom.bestScore.textContent = localStorage.getItem('deskEscapeBest') || '0';
state.playerName = dom.menuNameInput.value || 'شوق';
syncUI();
requestAnimationFrame(animate);

// test hooks
window.__desk = {
  state, PIECE_TYPES, EXITS, MOVE_TOTAL,
  dropAt, climb, climbOptions, update, startRun, endRun, resetRun,
  predictLanding, select(type) { if (state.inventory[type] > 0) { state.selected = type; syncUI(); } },
};
