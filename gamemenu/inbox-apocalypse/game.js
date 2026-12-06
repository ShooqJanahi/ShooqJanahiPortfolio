const dom = {
  canvas: document.getElementById('scene'),
  hud: document.getElementById('hud'),
  clearedCount: document.getElementById('clearedCount'),
  bestCount: document.getElementById('bestCount'),
  pauseBtn: document.getElementById('pauseBtn'),
  muteBtn: document.getElementById('muteBtn'),
  menu: document.getElementById('menu'),
  over: document.getElementById('over'),
  pause: document.getElementById('pause'),
  overEyebrow: document.getElementById('overEyebrow'),
  overTitle: document.getElementById('overTitle'),
  overLine: document.getElementById('overLine'),
  finalStars: document.getElementById('finalStars'),
  finalCleared: document.getElementById('finalCleared'),
  finalAccuracy: document.getElementById('finalAccuracy'),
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
let muted = localStorage.getItem('inboxMuted') === '1';

function ensureAudio() {
  if (!actx) {
    try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch { actx = null; }
  }
  if (actx && actx.state === 'suspended') actx.resume();
}

function tone(freq, dur = 0.1, type = 'sine', vol = 0.05, slide = 0, delay = 0) {
  if (muted || !actx) return;
  const t = actx.currentTime + delay;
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
  delete: () => { tone(660, 0.05, 'square', 0.03, -120); tone(330, 0.09, 'sine', 0.05, -80, 0.03); },
  urgentHit: () => tone(180, 0.09, 'square', 0.05, -40),
  urgentDelete: () => { tone(240, 0.08, 'square', 0.05); tone(120, 0.18, 'sawtooth', 0.05, -60, 0.06); },
  absorb: () => { tone(120, 0.12, 'sine', 0.06, -40); tone(90, 0.16, 'sine', 0.04, -30, 0.05); },
  alert: () => { tone(740, 0.08, 'square', 0.035); tone(740, 0.08, 'square', 0.035, 0, 0.14); },
  overflow: () => {
    for (let i = 0; i < 4; i++) tone(380, 0.16, 'sawtooth', 0.05, -180, i * 0.18);
  },
  click: () => tone(880, 0.03, 'sine', 0.02),
};

function syncMuteButton() {
  dom.muteBtn.textContent = muted ? 'Sound off' : 'Sound on';
  dom.muteBtn.setAttribute('aria-pressed', String(muted));
}

dom.muteBtn.addEventListener('click', () => {
  muted = !muted;
  localStorage.setItem('inboxMuted', muted ? '1' : '0');
  syncMuteButton();
  if (!muted) { ensureAudio(); tone(660, 0.08, 'sine', 0.05); }
});

/* ---------------- data ---------------- */

const INBOX_CAP = 12;
const MAX_EMAILS = 16;

const REGULAR_MAIL = [
  { from: 'فاطمة علي', subject: 'الطابعة في الدور الثالث لا تعمل', ticket: 'ITSD-4021', type: 'incident', priority: 'P3' },
  { from: 'آدم كريم', subject: 'VPN يفصل كل ٥ دقايق', ticket: 'ITSD-4188', type: 'incident', priority: 'P3' },
  { from: 'سارة محمد', subject: 'شاشة سوداء بعد آخر تحديث', ticket: 'ITSD-4277', type: 'incident', priority: 'P3' },
  { from: 'مريم عبدالله', subject: 'ما أقدر أسجل دخول على البريد', ticket: 'ITSD-4302', type: 'incident', priority: 'P2' },
  { from: 'خالد يوسف', subject: 'الماسح الضوئي عطلان في المالية', ticket: 'ITSD-4356', type: 'incident', priority: 'P3' },
  { from: 'علي حسن', subject: 'صوت Teams ما يشتغل في الاجتماع', ticket: 'ITSD-4410', type: 'incident', priority: 'P3' },
  { from: 'Hussain Ahmed', subject: 'الكمبيوتر يطفي من نفسه', ticket: 'ITSD-4467', type: 'incident', priority: 'P3' },
  { from: 'قسم المحاسبة', subject: 'الشبكة تبطأ بعد الظهر', ticket: 'ITSD-4503', type: 'incident', priority: 'P4' },
  { from: 'الاستقبال', subject: 'الطابعة تطبع صفحات زيادة', ticket: 'ITSD-4521', type: 'incident', priority: 'P4' },
  { from: 'الموارد البشرية', subject: 'الواي فاي ما يظهر في الدور الثاني', ticket: 'ITSD-4588', type: 'incident', priority: 'P3' },
  { from: 'مريم عبدالله', subject: 'طلب لابتوب جديد — استبدال', ticket: 'ITSD-4030', type: 'hardware', priority: 'P4' },
  { from: 'آدم كريم', subject: 'طلب شاشة ثانية', ticket: 'ITSD-4141', type: 'hardware', priority: 'P4' },
  { from: 'فاطمة علي', subject: 'طلب ماوس ولوحة مفاتيح', ticket: 'ITSD-4229', type: 'hardware', priority: 'P4' },
  { from: 'خالد يوسف', subject: 'طلب Dock Station', ticket: 'ITSD-4315', type: 'hardware', priority: 'P4' },
  { from: 'سارة محمد', subject: 'طلب سماعة للاجتماعات', ticket: 'ITSD-4409', type: 'hardware', priority: 'P4' },
  { from: 'قسم المشتريات', subject: 'طلب شاحن لابتوب', ticket: 'ITSD-4470', type: 'hardware', priority: 'P4' },
  { from: 'Hussain Ahmed', subject: 'بطارية اللابتوب خربانة', ticket: 'ITSD-4517', type: 'hardware', priority: 'P3' },
  { from: 'الاستقبال', subject: 'طلب كيبورد عربي/إنجليزي', ticket: 'ITSD-4561', type: 'hardware', priority: 'P4' },
  { from: 'قسم المحاسبة', subject: 'صلاحية مجلد المالية', ticket: 'ITSD-4110', type: 'access', priority: 'P3' },
  { from: 'علي حسن', subject: 'إعادة تعيين كلمة المرور', ticket: 'ITSD-4260', type: 'access', priority: 'P3' },
  { from: 'الموارد البشرية', subject: 'صلاحية نظام الحضور', ticket: 'ITSD-4390', type: 'access', priority: 'P3' },
  { from: 'سارة محمد', subject: 'تنصيب Adobe Reader', ticket: 'ITSD-4444', type: 'software', priority: 'P4' },
  { from: 'فاطمة علي', subject: 'ترخيص Excel ما يفتح', ticket: 'ITSD-4499', type: 'software', priority: 'P3' },
];

const URGENT_MAIL = [
  { from: 'مراقبة الشبكة', subject: 'انقطاع شبكة كامل — الدور الثالث', ticket: 'ITSD-3101', type: 'incident', priority: 'P1' },
  { from: 'مركز العمليات', subject: 'نظام البريد واقف لكل المستخدمين', ticket: 'ITSD-3122', type: 'incident', priority: 'P1' },
  { from: 'المدير', subject: 'الإنترنت قاطع في قاعة الاجتماعات!', ticket: 'ITSD-3150', type: 'incident', priority: 'P1' },
  { from: 'أمن المعلومات', subject: 'محاولة دخول مشبوهة — رد فوري', ticket: 'ITSD-3184', type: 'access', priority: 'P1' },
  { from: 'المدير', subject: 'لابتوبي ما يشتغل قبل العرض', ticket: 'ITSD-3210', type: 'hardware', priority: 'P1' },
];

const TYPE_LABELS = { incident: 'عطل', hardware: 'جهاز', access: 'صلاحيات', software: 'برنامج' };
const TYPE_COLORS = { incident: '#b03a26', hardware: '#36619c', access: '#7a4f9e', software: '#2f7a58' };

const AVATAR_COLORS = ['#c46a4f', '#5c8fc4', '#6fae78', '#b98a3f', '#9a6fb8', '#4fa3a0', '#c4708f', '#7b8fc4'];

/* ---------------- state ---------------- */

const state = {
  mode: 'menu',
  paused: false,
  playerName: '',
  emails: [],
  demoEmails: [],
  particles: [],
  popups: [],
  cleared: 0,
  clicks: 0,
  hits: 0,
  inboxFilled: 0,
  spawnTimer: 0.9,
  demoTimer: 0.4,
  time: 0,
  alert: 0,
  trayFlash: 0,
  shake: 0,
};

let nextId = 1;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, k) => a + (b - a) * k;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

/* ---------------- canvas setup ---------------- */

const canvas = dom.canvas;
const ctx = canvas.getContext('2d');
let dpr = 1;
let W = 1200;
let H = 800;
let u = 1;
let trayTop = 700;

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  u = clamp(Math.min(W / 1200, H / 800), 0.72, 1.3);
  trayTop = H - 58 * u - 14;
}

window.addEventListener('resize', resize);

/* ---------------- helpers ---------------- */

function progress() {
  return Math.min(1, (state.cleared + state.time * 0.18) / 80);
}

function urgentChance() {
  return state.cleared < 6 ? 0 : Math.min(0.34, 0.05 + state.cleared * 0.0045);
}

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function burst(x, y, color, count) {
  for (let i = 0; i < count; i++) {
    state.particles.push({
      x,
      y,
      vx: rand(-160, 160),
      vy: rand(-220, -40),
      size: rand(2, 5) * u,
      rot: rand(0, Math.PI),
      vr: rand(-8, 8),
      life: rand(0.4, 0.75),
      t: 0,
      color,
    });
  }
}

function popup(x, y, text, color) {
  state.popups.push({ x, y, text, color, t: 0, life: 0.7 });
}

/* ---------------- emails ---------------- */

function spawnEmail(opts = {}) {
  if (state.mode !== 'playing' && !opts.demo) return null;
  const urgent = opts.urgent ?? Math.random() < urgentChance();
  const mail = urgent ? pick(URGENT_MAIL) : pick(REGULAR_MAIL);
  const w = (urgent ? 164 : 138) * u;
  const h = (urgent ? 94 : 80) * u;
  const x = opts.x ?? rand(14, Math.max(15, W - w - 14));
  const baseSpeed = H * lerp(0.125, 0.34, progress());
  const speed = opts.speed ?? baseSpeed * (urgent ? 1.2 : 1) * rand(0.9, 1.1);
  const e = {
    id: nextId++,
    x,
    y: opts.y ?? -h - 8,
    w,
    h,
    vy: speed,
    hp: urgent ? 3 : 1,
    maxHp: urgent ? 3 : 1,
    urgent,
    from: mail.from,
    subject: mail.subject,
    ticket: mail.ticket,
    type: mail.type,
    priority: mail.priority,
    rot: rand(-0.05, 0.05),
    seed: Math.random() * 10,
    shake: 0,
    dead: false,
  };
  if (urgent && !opts.demo) {
    state.alert = Math.max(state.alert, 0.7);
    sfx.alert();
  }
  if (opts.demo) state.demoEmails.push(e);
  else state.emails.push(e);
  return e;
}

function nextInterval() {
  return lerp(1.15, 0.42, progress()) * rand(0.85, 1.15);
}

function removeEmail(e) {
  state.emails = state.emails.filter((x) => x !== e);
}

function deleteEmail(e, px, py) {
  if (e.dead) return;
  e.dead = true;
  state.cleared += 1;
  burst(px ?? e.x + e.w / 2, py ?? e.y + e.h / 2, e.urgent ? '#e0553f' : '#efe9dc', e.urgent ? 14 : 9);
  popup(e.x + e.w / 2, e.y + e.h / 2, '+1', e.urgent ? '#ff8a76' : '#e8a33d');
  if (e.urgent) sfx.urgentDelete(); else sfx.delete();
  removeEmail(e);
  syncUI();
}

function clickAt(px, py) {
  if (state.mode !== 'playing') return null;
  state.clicks += 1;
  let target = null;
  for (let i = state.emails.length - 1; i >= 0; i--) {
    const e = state.emails[i];
    if (e.dead) continue;
    if (px >= e.x - 5 && px <= e.x + e.w + 5 && py >= e.y - 5 && py <= e.y + e.h + 5) {
      target = e;
      break;
    }
  }
  if (!target) return null;
  state.hits += 1;
  target.hp -= 1;
  target.shake = 0.22;
  if (target.hp <= 0) {
    deleteEmail(target, px, py);
  } else {
    burst(px, py, target.urgent ? '#ffb4a6' : '#e8a33d', 5);
    sfx.urgentHit();
  }
  syncUI();
  return target;
}

function absorb(e) {
  e.dead = true;
  state.inboxFilled += e.urgent ? 2 : 1;
  state.trayFlash = 0.5;
  state.shake = Math.max(state.shake, 0.18);
  sfx.absorb();
  if (state.inboxFilled >= INBOX_CAP) {
    state.inboxFilled = Math.min(state.inboxFilled, INBOX_CAP);
    endRun();
  }
}

/* ---------------- run flow ---------------- */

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

function resetRun() {
  state.emails = [];
  state.particles = [];
  state.popups = [];
  state.cleared = 0;
  state.clicks = 0;
  state.hits = 0;
  state.inboxFilled = 0;
  state.spawnTimer = 0.9;
  state.time = 0;
  state.alert = 0;
  state.trayFlash = 0;
  state.shake = 0;
  syncUI();
}

function startRun() {
  const name = readName();
  if (!name) return false;
  ensureAudio();
  state.playerName = name;
  localStorage.setItem('inboxName', name);
  resetRun();
  state.mode = 'playing';
  state.paused = false;
  showScreen('playing');
  syncUI();
  return true;
}

function endRun() {
  if (state.mode !== 'playing') return;
  state.mode = 'over';
  const cleared = state.cleared;
  const accuracy = state.clicks > 0 ? Math.round((state.hits / state.clicks) * 100) : 0;
  const stars = cleared >= 45 ? 3 : cleared >= 20 ? 2 : cleared >= 1 ? 1 : 0;
  let line = '';
  let arabic = '';
  if (stars === 3) {
    line = 'The inbox fears you now. HR is drafting a policy about it.';
    arabic = 'نظفت الوارد… والمدير يبحث عن تقريره.';
  } else if (stars === 2) {
    line = 'Respectable. The archive folder has never looked better.';
    arabic = 'الوارد هدأ شوي… بس الإيميلات عارفة وين بيتك.';
  } else if (stars === 1) {
    line = 'The inbox overflowed, but at least it overflowed politely.';
    arabic = 'امتلأ الوارد… والقهوة بعدها ما وصلت.';
  } else {
    line = 'You did not delete a single email. The unread badge is now a lifestyle.';
    arabic = 'ولا إيميل؟ الوارد فاز بجدارة.';
  }
  dom.overEyebrow.textContent = `${state.playerName} · inbox overflow`;
  dom.overTitle.textContent = 'The inbox won';
  dom.overLine.innerHTML = `${line}<span class="ar">${arabic}</span>`;
  dom.finalStars.innerHTML = [0, 1, 2]
    .map((i) => `<span class="${i < stars ? '' : 'dim'}">★</span>`)
    .join('');
  dom.finalCleared.textContent = String(cleared);
  dom.finalAccuracy.textContent = `${accuracy}%`;

  const best = Math.max(Number(localStorage.getItem('inboxBest') || 0), cleared);
  localStorage.setItem('inboxBest', String(best));
  dom.finalBest.textContent = String(best);
  dom.bestCount.textContent = String(best);
  dom.bestScore.textContent = String(best);

  sfx.overflow();
  showScreen('over');
  syncUI();
}

/* ---------------- screens ---------------- */

function showScreen(name) {
  dom.menu.hidden = name !== 'menu';
  dom.over.hidden = name !== 'over';
  dom.pause.hidden = name !== 'pause';
  dom.hud.hidden = name !== 'playing';
}

function syncUI() {
  dom.clearedCount.textContent = String(state.cleared);
  const best = Math.max(Number(localStorage.getItem('inboxBest') || 0), state.cleared);
  dom.bestCount.textContent = String(best);
}

function togglePause() {
  if (state.mode === 'menu' || state.mode === 'over') return;
  state.paused = !state.paused;
  if (state.paused) showScreen('pause');
  else showScreen('playing');
  syncUI();
}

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
dom.pauseBtn.addEventListener('click', () => {
  if (state.mode === 'playing') togglePause();
});
dom.menuNameInput.addEventListener('input', () => {
  dom.menuNote.textContent = defaultNote;
  dom.menuNote.classList.remove('error');
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') togglePause();
});

canvas.addEventListener('pointerdown', (e) => {
  if (state.mode !== 'playing' || state.paused) return;
  ensureAudio();
  const rect = canvas.getBoundingClientRect();
  clickAt(e.clientX - rect.left, e.clientY - rect.top);
});

/* ---------------- update ---------------- */

function update(dt) {
  if (state.mode !== 'playing') return;
  state.time += dt;

  state.spawnTimer -= dt;
  if (state.spawnTimer <= 0) {
    if (state.emails.length < MAX_EMAILS) spawnEmail();
    state.spawnTimer = nextInterval();
  }

  for (const e of state.emails) {
    if (e.dead) continue;
    e.y += e.vy * dt;
    e.shake = Math.max(0, e.shake - dt);
    if (e.y + e.h >= trayTop) {
      absorb(e);
      if (state.mode !== 'playing') break;
    }
  }
  state.emails = state.emails.filter((e) => !e.dead);

  for (const p of state.particles) {
    p.t += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 900 * dt;
    p.rot += p.vr * dt;
  }
  state.particles = state.particles.filter((p) => p.t < p.life);
  for (const p of state.popups) p.t += dt;
  state.popups = state.popups.filter((p) => p.t < p.life);

  syncUI();
}

function updateDemo(dt) {
  state.demoTimer -= dt;
  if (state.demoTimer <= 0) {
    if (state.demoEmails.length < 6) spawnEmail({ demo: true, urgent: false, speed: H * rand(0.05, 0.09) });
    state.demoTimer = rand(1.1, 2.0);
  }
  for (const e of state.demoEmails) e.y += e.vy * dt;
  state.demoEmails = state.demoEmails.filter((e) => e.y < H + 120);
}

/* ---------------- drawing ---------------- */

function drawBackground() {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0c1118');
  g.addColorStop(0.55, '#0d1219');
  g.addColorStop(1, '#101720');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // faint wall seams
  ctx.strokeStyle = 'rgba(255,255,255,0.022)';
  ctx.lineWidth = 1;
  for (let x = 60; x < W; x += 160) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }

  // ceiling mailbox hatch strip
  ctx.fillStyle = 'rgba(232,163,61,0.05)';
  ctx.fillRect(0, 0, W, 46 * u);
  ctx.fillStyle = 'rgba(232,163,61,0.35)';
  for (let x = 40; x < W; x += 96) ctx.fillRect(x, 44 * u, 46 * u, 2);

  // top glow
  const glow = ctx.createLinearGradient(0, 0, 0, 220 * u);
  glow.addColorStop(0, 'rgba(232,163,61,0.07)');
  glow.addColorStop(1, 'rgba(232,163,61,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, 220 * u);
}

function drawTray() {
  const trayW = Math.min(W - 36, 640 * u);
  const trayH = 58 * u;
  const left = (W - trayW) / 2;
  const top = trayTop;

  const nearFull = state.inboxFilled >= INBOX_CAP - 3;
  const pulse = nearFull ? 0.5 + 0.5 * Math.sin(state.time * 7) : 0;

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 18 * u;
  ctx.fillStyle = 'rgba(20,26,35,0.94)';
  roundRect(left, top, trayW, trayH, 14 * u);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = nearFull
    ? `rgba(224,85,63,${0.5 + pulse * 0.45})`
    : 'rgba(42,49,64,0.95)';
  ctx.lineWidth = nearFull ? 2 * u : 1.5 * u;
  roundRect(left, top, trayW, trayH, 14 * u);
  ctx.stroke();

  const padX = 10 * u;
  const gap = 4 * u;
  const slotW = (trayW - padX * 2 - gap * (INBOX_CAP - 1)) / INBOX_CAP;
  const slotH = trayH - 22 * u;
  const slotTop = top + 14 * u;

  for (let i = 0; i < INBOX_CAP; i++) {
    const x = left + padX + i * (slotW + gap);
    const filled = i < state.inboxFilled;
    if (filled) {
      const grad = ctx.createLinearGradient(0, slotTop, 0, slotTop + slotH);
      if (state.inboxFilled >= INBOX_CAP - 2) {
        grad.addColorStop(0, '#ff8a76');
        grad.addColorStop(1, '#c23a28');
      } else {
        grad.addColorStop(0, '#f0bc68');
        grad.addColorStop(1, '#c07a1f');
      }
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = 'rgba(9,13,19,0.9)';
    }
    roundRect(x, slotTop, slotW, slotH, 4 * u);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    roundRect(x, slotTop, slotW, slotH, 4 * u);
    ctx.stroke();
  }

  ctx.fillStyle = '#98a1b0';
  ctx.font = `700 ${Math.round(9.5 * u)}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = 'left';
  ctx.fillText('INBOX', left + 2, top - 6 * u);
  ctx.textAlign = 'right';
  ctx.fillText(`${state.inboxFilled} / ${INBOX_CAP}`, left + trayW - 2, top - 6 * u);
  ctx.textAlign = 'left';
}

function fitText(str, maxW, font) {
  ctx.font = font;
  if (ctx.measureText(str).width <= maxW) return str;
  let s = str;
  while (s.length > 1 && ctx.measureText(`${s}…`).width > maxW) s = s.slice(0, -1);
  return `${s}…`;
}

function wrapText(str, maxW, font, maxLines = 2) {
  ctx.font = font;
  const words = str.split(' ');
  const lines = [];
  let line = '';
  let consumed = 0;
  for (let i = 0; i < words.length; i++) {
    const attempt = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(attempt).width <= maxW || !line) {
      line = attempt;
      consumed = i + 1;
    } else {
      lines.push(line);
      line = words[i];
      consumed = i + 1;
      if (lines.length === maxLines) break;
    }
  }
  if (lines.length < maxLines && line) lines.push(line);
  if (consumed < words.length && lines.length) {
    let last = lines[lines.length - 1];
    while (last.length > 1 && ctx.measureText(`${last}…`).width > maxW) last = last.slice(0, -1);
    lines[lines.length - 1] = `${last}…`;
  }
  return lines.slice(0, maxLines);
}

function avatarColor(name) {
  let hashV = 0;
  for (let i = 0; i < name.length; i++) hashV = (hashV * 31 + name.charCodeAt(i)) % 997;
  return AVATAR_COLORS[hashV % AVATAR_COLORS.length];
}

function drawEmail(e, alpha = 1) {
  const cx = e.x + e.w / 2;
  const cy = e.y + e.h / 2;
  const wobble = Math.sin(state.time * 1.6 + e.seed) * 0.02;
  const rot = e.rot + wobble;
  const shakeX = e.shake > 0 ? Math.sin(state.time * 70) * e.shake * 5 : 0;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx + shakeX, cy);
  ctx.rotate(rot);
  ctx.translate(-cx, -cy);

  ctx.shadowColor = 'rgba(0,0,0,0.4)';
  ctx.shadowBlur = 13 * u;
  ctx.shadowOffsetY = 5 * u;
  ctx.fillStyle = e.urgent ? '#f7e0da' : '#efe9dc';
  roundRect(e.x, e.y, e.w, e.h, 9 * u);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  ctx.strokeStyle = e.urgent ? 'rgba(217,106,82,0.95)' : 'rgba(0,0,0,0.14)';
  ctx.lineWidth = e.urgent ? 2 * u : 1 * u;
  roundRect(e.x, e.y, e.w, e.h, 9 * u);
  ctx.stroke();

  // avatar (right side, RTL inbox)
  const ar = 13 * u;
  const ax = e.x + e.w - 11 * u - ar;
  const ay = e.y + 17 * u;
  ctx.fillStyle = avatarColor(e.from);
  ctx.beginPath();
  ctx.arc(ax, ay, ar, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.font = `800 ${Math.round(12 * u)}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(e.from.trim().charAt(0), ax, ay + 1);
  ctx.textBaseline = 'alphabetic';

  if (!e.urgent) {
    ctx.fillStyle = '#e8a33d';
    ctx.beginPath();
    ctx.arc(ax + ar * 0.75, ay - ar * 0.75, 3.2 * u, 0, Math.PI * 2);
    ctx.fill();
  }

  const textRight = e.x + e.w - 11 * u - ar * 2 - 6 * u;
  const textWidth = textRight - e.x - 12 * u;
  const senderFont = `700 ${Math.round(11.5 * u)}px "Segoe UI", system-ui, sans-serif`;
  const subjectFont = `${Math.round(10.8 * u)}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = 'right';
  ctx.fillStyle = e.urgent ? '#8f2f1f' : '#20242c';
  ctx.font = senderFont;
  ctx.fillText(fitText(e.from, textWidth, senderFont), textRight, e.y + 19 * u);
  ctx.fillStyle = e.urgent ? '#a3422e' : '#5b6470';
  ctx.font = subjectFont;
  const subjectLines = wrapText(e.subject, textWidth, subjectFont, 2);
  subjectLines.forEach((ln, i) => {
    ctx.fillText(ln, textRight, e.y + (34 + i * 13) * u);
  });
  ctx.textAlign = 'left';

  ctx.fillStyle = '#8a8f97';
  ctx.font = `600 ${Math.round(9.5 * u)}px "Segoe UI", system-ui, sans-serif`;
  ctx.fillText(`${e.ticket} · ${e.priority}`, e.x + 11 * u, e.y + e.h - 10 * u);
  ctx.textAlign = 'right';
  ctx.fillStyle = TYPE_COLORS[e.type] || '#8a8f97';
  ctx.fillText(TYPE_LABELS[e.type] || '', e.x + e.w - 11 * u, e.y + e.h - 10 * u);
  ctx.textAlign = 'left';

  if (e.urgent) {
    ctx.fillStyle = '#d0452c';
    roundRect(e.x + 10 * u, e.y + 10 * u, 38 * u, 17 * u, 8 * u);
    ctx.fill();
    ctx.fillStyle = '#fff4ef';
    ctx.font = `800 ${Math.round(9.5 * u)}px "Segoe UI", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('عاجل', e.x + 29 * u, e.y + 22 * u);
    ctx.textAlign = 'left';

    // remaining hits
    for (let i = 0; i < e.maxHp; i++) {
      ctx.fillStyle = i < e.hp ? '#d0452c' : 'rgba(160,80,60,0.25)';
      ctx.beginPath();
      ctx.arc(e.x + 15 * u + i * 10 * u, e.y + 37 * u, 3 * u, 0, Math.PI * 2);
      ctx.fill();
    }

    const lost = e.maxHp - e.hp;
    if (lost > 0) {
      ctx.strokeStyle = 'rgba(150,45,30,0.5)';
      ctx.lineWidth = 1.5 * u;
      for (let i = 0; i < lost; i++) {
        const bx = e.x + 58 * u + i * 26 * u;
        ctx.beginPath();
        ctx.moveTo(bx, e.y + 54 * u);
        ctx.lineTo(bx + 6 * u, e.y + 66 * u);
        ctx.lineTo(bx + 2 * u, e.y + 70 * u);
        ctx.lineTo(bx + 7 * u, e.y + e.h - 14 * u);
        ctx.stroke();
      }
    }
  }

  ctx.restore();
}

function drawParticles() {
  for (const p of state.particles) {
    const k = 1 - p.t / p.life;
    ctx.save();
    ctx.globalAlpha = k;
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.7);
    ctx.restore();
  }
  for (const p of state.popups) {
    const k = 1 - p.t / p.life;
    ctx.save();
    ctx.globalAlpha = k;
    ctx.fillStyle = p.color;
    ctx.font = `800 ${Math.round(20 * u)}px "Segoe UI", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(p.text, p.x, p.y - p.t * 55 * u);
    ctx.restore();
  }
}

function drawAlert() {
  if (state.alert <= 0) return;
  const a = Math.min(0.5, state.alert);
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.35);
  g.addColorStop(0, `rgba(224,85,63,${a * 0.35})`);
  g.addColorStop(1, 'rgba(224,85,63,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H * 0.35);
  ctx.strokeStyle = `rgba(224,85,63,${a * 0.8})`;
  ctx.lineWidth = 5 * u;
  ctx.strokeRect(3, 3, W - 6, H - 6);
}

/* ---------------- loop ---------------- */

const clock = { last: performance.now() };

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - clock.last) / 1000);
  clock.last = now;

  state.shake = Math.max(0, state.shake - dt);
  state.alert = Math.max(0, state.alert - dt);
  state.trayFlash = Math.max(0, state.trayFlash - dt);
  if (state.mode === 'playing' && !state.paused) update(dt);
  else if (!state.paused) {
    state.time += dt;
    if (state.mode === 'menu') updateDemo(dt);
  }

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  if (state.shake > 0) {
    const s = state.shake * 10;
    ctx.translate(rand(-s, s), rand(-s, s));
  }
  drawBackground();
  if (state.mode === 'menu') for (const e of state.demoEmails) drawEmail(e, 0.5);
  drawTray();
  for (const e of state.emails) drawEmail(e);
  drawParticles();
  drawAlert();
  ctx.restore();
}

/* ---------------- boot ---------------- */

resize();
syncMuteButton();
showScreen('menu');
dom.menuNameInput.value = localStorage.getItem('inboxName') || '';
dom.bestScore.textContent = localStorage.getItem('inboxBest') || '0';
dom.bestCount.textContent = localStorage.getItem('inboxBest') || '0';
state.playerName = dom.menuNameInput.value || 'شوق';
syncUI();
for (let i = 0; i < 4; i++) {
  spawnEmail({ demo: true, urgent: false, speed: H * rand(0.05, 0.08), y: -140 + i * 190 });
}
requestAnimationFrame(animate);

// test hooks
window.__inbox = {
  state, INBOX_CAP,
  spawnEmail, clickAt, update, startRun, endRun, resetRun,
  getLayout: () => ({ W, H, u, trayTop }),
};
