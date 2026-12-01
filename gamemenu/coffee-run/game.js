import * as THREE from './vendor/three.module.js';

const CONFIG = {
  arena: 23,
  gameSeconds: 90,
  totalMugs: 12,
  lives: 3,
  playerSpeed: 5.6,
  dashSpeed: 12,
  dashTime: 0.22,
  dashCooldown: 2.2,
  managerPatrol: 2.6,
  managerChase: 3.7,
  managerVision: 8,
  catchRadius: 1.05,
  invulnTime: 2,
  scorePerMug: 100,
  scorePerLife: 200,
  fullSetBonus: 500,
};

const FAIL_MESSAGES = {
  invalid_name: 'Use 1–16 letters, numbers, spaces or . _ -',
  invalid_score: 'That score could not be saved.',
  'permission-denied': 'Saving scores is turned off right now.',
  'resource-exhausted': 'Too many saves — wait a moment and try again.',
  unavailable: 'No connection — check your internet and retry.',
  default: 'Could not save right now — check your connection and retry.',
};

const $ = (sel) => document.querySelector(sel);
const dom = {
  hud: $('#hud'),
  menu: $('#menu'),
  over: $('#over'),
  pause: $('#pause'),
  mugCount: $('#mugCount'),
  lives: $('#lives'),
  timeLeft: $('#timeLeft'),
  timerFill: $('#timerFill'),
  muteBtn: $('#muteBtn'),
  toast: $('#toast'),
  topScores: $('#topScores'),
  endScores: $('#endScores'),
  finalScore: $('#finalScore'),
  finalMugs: $('#finalMugs'),
  finalLives: $('#finalLives'),
  overTitle: $('#overTitle'),
  overEyebrow: $('#overEyebrow'),
  saveForm: $('#saveForm'),
  nameInput: $('#nameInput'),
  saveBtn: $('#saveBtn'),
  saveNote: $('#saveNote'),
  startBtn: $('#startBtn'),
  againBtn: $('#againBtn'),
  refreshTop: $('#refreshTop'),
  resumeBtn: $('#resumeBtn'),
  quitBtn: $('#quitBtn'),
  touchControls: $('#touchControls'),
  joy: $('#joy'),
  joyKnob: $('#joyKnob'),
  dashBtn: $('#dashBtn'),
};

/* ---------------- renderer, scene, camera ---------------- */

const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.34;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0d1117);
scene.fog = new THREE.Fog(0x0d1117, 52, 88);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 200);
camera.position.set(0, 18, 30);
camera.lookAt(0, 0, 0);

const hemi = new THREE.HemisphereLight(0xbfcdea, 0x262b36, 1.35);
scene.add(hemi);

const sun = new THREE.DirectionalLight(0xffe2bd, 2.5);
sun.position.set(14, 24, 10);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -30;
sun.shadow.camera.right = 30;
sun.shadow.camera.top = 30;
sun.shadow.camera.bottom = -30;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 70;
sun.shadow.bias = -0.0004;
scene.add(sun);

const fill = new THREE.DirectionalLight(0x9db6e0, 0.55);
fill.position.set(-14, 16, -12);
scene.add(fill);

const warm = new THREE.PointLight(0xffb45e, 14, 34, 2);
warm.position.set(-9, 6, -12);
scene.add(warm);
const cool = new THREE.PointLight(0x6fa8ff, 6, 30, 2);
cool.position.set(12, 6, 12);
scene.add(cool);

/* ---------------- materials & helpers ---------------- */

const mat = {
  carpet: null,
  desk: new THREE.MeshStandardMaterial({ color: 0x8a6a4a, roughness: 0.85 }),
  deskEdge: new THREE.MeshStandardMaterial({ color: 0x5c4632, roughness: 0.9 }),
  metal: new THREE.MeshStandardMaterial({ color: 0x3a404c, roughness: 0.55, metalness: 0.45 }),
  wall: new THREE.MeshStandardMaterial({ color: 0x2b313d, roughness: 0.95 }),
  wallTrim: new THREE.MeshStandardMaterial({ color: 0x1f242e, roughness: 0.9 }),
  screen: new THREE.MeshStandardMaterial({ color: 0x0f2030, emissive: 0x2f7fb8, emissiveIntensity: 0.9, roughness: 0.3 }),
  plant: new THREE.MeshStandardMaterial({ color: 0x2f7d4f, roughness: 0.9 }),
  pot: new THREE.MeshStandardMaterial({ color: 0x6e5a4b, roughness: 0.8 }),
  mug: new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.5 }),
  coffee: new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.4 }),
  amber: new THREE.MeshBasicMaterial({ color: 0xe8a33d }),
  amberSoft: new THREE.MeshBasicMaterial({ color: 0xe8a33d, transparent: true, opacity: 0.45 }),
  white: new THREE.MeshStandardMaterial({ color: 0xeef1f4, roughness: 0.7 }),
  paper: new THREE.MeshStandardMaterial({ color: 0xf1e8d6, roughness: 0.9 }),
};

const obstacles = [];

function makeCarpetTexture() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#333a48';
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      if ((x + y) % 2 === 0) ctx.fillRect(x * 16, y * 16, 16, 16);
    }
  }
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = `rgba(0,0,0,${Math.random() * 0.08})`;
    ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.03)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= size; i += 32) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, size); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(size, i); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return tex;
}

function addObstacle(cx, cz, halfX, halfZ) {
  obstacles.push({ minX: cx - halfX, maxX: cx + halfX, minZ: cz - halfZ, maxZ: cz + halfZ });
}

function box(w, h, d, x, y, z, material, { collide = false, shadow = true, collidePad = 0 } = {}) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = shadow;
  mesh.receiveShadow = shadow;
  scene.add(mesh);
  if (collide) addObstacle(x, z, w / 2 + collidePad, d / 2 + collidePad);
  return mesh;
}

function buildOffice() {
  mat.carpet = new THREE.MeshStandardMaterial({ map: makeCarpetTexture(), roughness: 0.96 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(46, 46), mat.carpet);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const rim = new THREE.Mesh(new THREE.RingGeometry(23.2, 23.8, 64), mat.wallTrim);
  rim.rotation.x = -Math.PI / 2;
  rim.position.y = 0.02;
  scene.add(rim);

  const wallH = 3.4;
  box(46.4, wallH, 0.6, 0, wallH / 2, -23.2, mat.wall);
  box(46.4, wallH, 0.6, 0, wallH / 2, 23.2, mat.wall);
  box(0.6, wallH, 46.4, -23.2, wallH / 2, 0, mat.wall);
  box(0.6, wallH, 46.4, 23.2, wallH / 2, 0, mat.wall);

  box(46, 0.22, 0.12, 0, 0.11, -22.85, mat.wallTrim);
  box(46, 0.22, 0.12, 0, 0.11, 22.85, mat.wallTrim);
  box(0.12, 0.22, 46, -22.85, 0.11, 0, mat.wallTrim);
  box(0.12, 0.22, 46, 22.85, 0.11, 0, mat.wallTrim);

  const lightMat = new THREE.MeshStandardMaterial({ color: 0xfff4de, emissive: 0xffd9a2, emissiveIntensity: 1.5 });
  for (const [lx, lz] of [[-10, -10], [10, -10], [-10, 10], [10, 10], [0, 0]]) {
    box(3.2, 0.12, 1.6, lx, 3.55, lz, lightMat, { shadow: false });
  }

  const posterMat = new THREE.MeshStandardMaterial({ color: 0xd9c6a5, roughness: 0.95 });
  const posters = [
    { x: -8, z: -22.85, w: 2.2, text: 0xe8a33d },
    { x: 8, z: 22.85, w: 2.6, text: 0x6fa8ff },
  ];
  for (const p of posters) {
    box(p.w, 1.5, 0.08, p.x, 2.1, p.z, posterMat);
    box(p.w * 0.7, 0.16, 0.1, p.x, 2.45, p.z, new THREE.MeshBasicMaterial({ color: p.text }));
    box(p.w * 0.5, 0.1, 0.1, p.x, 2.15, p.z, new THREE.MeshBasicMaterial({ color: 0x8d949f }));
  }

  const desks = [
    [-15, -11], [-10.5, -11], [-4.5, -11], [4.5, -11], [10.5, -11], [15, -11],
    [-15, 0], [-10.5, 0], [10.5, 0], [15, 0],
    [-15, 11], [-10.5, 11], [-4.5, 11], [4.5, 11], [10.5, 11], [15, 11],
  ];
  for (const [dx, dz] of desks) makeDesk(dx, dz);

  makeBreakArea(0, 6.2);
  makeCounter(-7, -21.6);
  makeCounter(7, 21.6);

  for (const [px, pz] of [[-20.5, -20.5], [20.5, -20.5], [-20.5, 20.5], [20.5, 20.5], [-3.4, -21.4], [3.4, 21.4]]) {
    makePlant(px, pz);
  }

  makeWaterCooler(-21.2, -6);
  makePrinter(21.2, 6);
  makeReception(0, -21.6);
}

function makeDesk(x, z) {
  const top = box(3.4, 0.12, 1.6, x, 0.95, z, mat.desk, { collide: true, collidePad: 0.02 });
  top.receiveShadow = true;
  box(3.2, 0.06, 1.4, x, 0.86, z, mat.deskEdge, { shadow: false });
  for (const [ox, oz] of [[-1.55, -0.65], [1.55, -0.65], [-1.55, 0.65], [1.55, 0.65]]) {
    box(0.1, 0.9, 0.1, x + ox, 0.45, z + oz, mat.metal);
  }
  box(0.95, 0.6, 0.06, x, 1.32, z - 0.35, mat.metal);
  box(0.86, 0.5, 0.02, x, 1.32, z - 0.31, mat.screen, { shadow: false });
  box(0.5, 0.04, 0.18, x, 1.02, z + 0.25, mat.wallTrim);
  box(0.42, 0.2, 0.34, x + 0.9, 1.06, z + 0.35, mat.paper);
  const chair = new THREE.Group();
  const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.1, 16), mat.metal);
  seat.position.y = 0.55;
  seat.castShadow = true;
  chair.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.6, 0.1), mat.metal);
  back.position.set(0, 0.95, 0.42);
  back.castShadow = true;
  chair.add(back);
  chair.position.set(x, 0, z + 1.45);
  scene.add(chair);
}

function makePlant(x, z) {
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.28, 0.5, 14), mat.pot);
  pot.position.set(x, 0.25, z);
  pot.castShadow = pot.receiveShadow = true;
  scene.add(pot);
  const foliage = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 0), mat.plant);
  foliage.position.set(x, 0.95, z);
  foliage.scale.set(1, 1.25, 1);
  foliage.castShadow = true;
  scene.add(foliage);
  addObstacle(x, z, 0.5, 0.5);
}

function makeWaterCooler(x, z) {
  box(0.9, 1.0, 0.9, x, 0.5, z, mat.white, { collide: true });
  box(0.62, 0.78, 0.62, x, 1.45, z, new THREE.MeshStandardMaterial({ color: 0x7fb7dc, roughness: 0.2, metalness: 0.1 }));
}

function makePrinter(x, z) {
  box(1.1, 0.8, 0.9, x, 0.4, z, mat.metal, { collide: true });
  box(0.9, 0.08, 0.6, x, 0.84, z, mat.wallTrim);
  box(0.5, 0.03, 0.4, x, 0.89, z + 0.12, mat.paper);
}

function makeReception(x, z) {
  box(5.4, 1.1, 0.9, x, 0.55, z, mat.deskEdge, { collide: true });
  box(5.6, 0.1, 1.05, x, 1.14, z, mat.desk, { shadow: false });
  box(1.2, 0.55, 0.06, x - 1.4, 1.5, z - 0.2, mat.screen);
  box(0.5, 0.06, 0.36, x + 0.6, 1.22, z + 0.1, mat.paper);
  box(0.22, 0.3, 0.22, x + 1.7, 1.34, z, mat.mug);
}

function makeBreakArea(x, z) {
  const rug = new THREE.Mesh(new THREE.CircleGeometry(4.2, 40), new THREE.MeshStandardMaterial({ color: 0x7a4f3a, roughness: 1 }));
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(x, 0.015, z);
  rug.receiveShadow = true;
  scene.add(rug);

  const table = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.1, 24), mat.desk);
  table.position.set(x, 0.82, z);
  table.castShadow = table.receiveShadow = true;
  scene.add(table);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.8, 10), mat.metal);
  stem.position.set(x, 0.4, z);
  stem.castShadow = true;
  scene.add(stem);
  addObstacle(x, z, 1.2, 1.2);

  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * Math.PI * 2 + 0.6;
    const sx = x + Math.cos(angle) * 1.9;
    const sz = z + Math.sin(angle) * 1.9;
    const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.3, 0.08, 14), mat.metal);
    stool.position.set(sx, 0.55, sz);
    stool.castShadow = true;
    scene.add(stool);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.52, 8), mat.wallTrim);
    leg.position.set(sx, 0.28, sz);
    scene.add(leg);
  }
}

function makeCounter(x, z) {
  box(3.6, 1.0, 1.0, x, 0.5, z, mat.deskEdge, { collide: true });
  box(3.8, 0.1, 1.15, x, 1.05, z, mat.desk, { shadow: false });
  box(0.8, 0.85, 0.6, x - 0.9, 1.5, z, mat.metal);
  box(0.6, 0.5, 0.42, x + 0.9, 1.32, z, mat.white);
  box(0.3, 0.08, 0.3, x + 0.9, 1.6, z, mat.coffee);
}


/* ---------------- characters ---------------- */

function createCharacter({ suit, tie, skin, hair, brows = false }) {
  const group = new THREE.Group();
  const suitMat = new THREE.MeshStandardMaterial({ color: suit, roughness: 0.78 });
  const skinMat = new THREE.MeshStandardMaterial({ color: skin, roughness: 0.65 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hair, roughness: 0.85 });
  const tieMat = new THREE.MeshStandardMaterial({ color: tie, roughness: 0.6 });

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.4, 0.66, 6, 16), suitMat);
  body.position.y = 1.0;
  body.castShadow = true;
  group.add(body);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.29, 18, 14), skinMat);
  head.position.y = 1.72;
  head.castShadow = true;
  group.add(head);

  const hairMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.3, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
    hairMat,
  );
  hairMesh.position.y = 1.74;
  hairMesh.castShadow = true;
  group.add(hairMesh);

  const tieMesh = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.5, 0.05), tieMat);
  tieMesh.position.set(0, 1.12, 0.4);
  group.add(tieMesh);
  const knot = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.1, 0.06), tieMat);
  knot.position.set(0, 1.38, 0.4);
  group.add(knot);

  const armL = new THREE.Group();
  const armR = new THREE.Group();
  for (const [arm, side] of [[armL, -1], [armR, 1]]) {
    arm.position.set(side * 0.48, 1.34, 0);
    const limb = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.46, 0.17), suitMat);
    limb.position.y = -0.2;
    limb.castShadow = true;
    arm.add(limb);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), skinMat);
    hand.position.y = -0.46;
    arm.add(hand);
    group.add(arm);
  }

  const legL = new THREE.Group();
  const legR = new THREE.Group();
  for (const [leg, side] of [[legL, -1], [legR, 1]]) {
    leg.position.set(side * 0.17, 0.42, 0);
    const limb = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.52, 0.21), new THREE.MeshStandardMaterial({ color: 0x22262f, roughness: 0.9 }));
    limb.position.y = -0.24;
    limb.castShadow = true;
    leg.add(limb);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.32), new THREE.MeshStandardMaterial({ color: 0x14171c, roughness: 0.6 }));
    shoe.position.set(0, -0.5, 0.05);
    leg.add(shoe);
    group.add(leg);
  }

  if (brows) {
    const browMat = new THREE.MeshStandardMaterial({ color: 0x2a1c14, roughness: 0.9 });
    const browL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.035, 0.04), browMat);
    browL.position.set(-0.11, 1.8, 0.27);
    browL.rotation.z = -0.32;
    group.add(browL);
    const browR = browL.clone();
    browR.position.x = 0.11;
    browR.rotation.z = 0.32;
    group.add(browR);
  }

  group.userData = { armL, armR, legL, legR };
  scene.add(group);
  return group;
}

const player = {
  group: null,
  pos: new THREE.Vector3(0, 0, 16),
  facing: Math.PI,
  invuln: 0,
  dashTimer: 0,
  dashCooldown: 0,
  walkPhase: 0,
};

const managerStarts = [
  { pos: new THREE.Vector3(-12, 0, -17), phase: 0 },
  { pos: new THREE.Vector3(12, 0, -16), phase: 1.7 },
  { pos: new THREE.Vector3(0, 0, -3), phase: 3.1 },
];

const managers = [];

function createManagers() {
  for (const start of managerStarts) {
    const group = createCharacter({ suit: 0x2f3440, tie: 0xd0453a, skin: 0xd9a273, hair: 0x1d1712, brows: true });
    group.position.copy(start.pos);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.05, 8, 40), new THREE.MeshBasicMaterial({ color: 0xe0553f, transparent: true, opacity: 0 }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.06;
    group.add(ring);
    managers.push({
      group,
      ring,
      pos: start.pos.clone(),
      facing: 0,
      target: new THREE.Vector3(),
      waypoint: null,
      repathIn: 0,
      phase: start.phase,
      chase: false,
      age: 0,
    });
    pickWaypoint(managers[managers.length - 1]);
  }
}

const waypoints = [
  [-7, -17], [7, -17], [-7, -5], [7, -5], [-7, 6], [7, 6], [-7, 18], [7, 18],
  [-19.5, -14], [-19.5, 8], [19.5, -8], [19.5, 14], [0, -7], [0, 13], [0, 20], [0, -19],
];

function pickWaypoint(manager) {
  let candidate = null;
  for (let tries = 0; tries < 8; tries++) {
    candidate = waypoints[Math.floor(Math.random() * waypoints.length)];
    if (!manager.waypoint || Math.hypot(candidate[0] - manager.pos.x, candidate[1] - manager.pos.z) > 6) break;
  }
  manager.waypoint = candidate;
  manager.target.set(candidate[0], 0, candidate[1]);
}

/* ---------------- mugs ---------------- */

const mugSpots = [
  [-7.5, -18.5], [0, -17.5], [7.5, -18.5],
  [-19.5, -5], [-19.5, 6], [-19.5, 16.5],
  [19.5, -5], [19.5, 6], [19.5, 16.5],
  [-7.5, 18.5], [0, 19.5], [7.5, 18.5],
];

const mugs = [];

function createMug(x, z) {
  const group = new THREE.Group();
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.17, 0.3, 16), mat.mug);
  cup.position.y = 0.55;
  cup.castShadow = true;
  group.add(cup);
  const coffee = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.02, 16), mat.coffee);
  coffee.position.y = 0.69;
  group.add(coffee);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.03, 8, 14), mat.mug);
  handle.position.set(0.22, 0.56, 0);
  handle.rotation.y = Math.PI / 2;
  group.add(handle);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.025, 6, 32), mat.amberSoft);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  group.add(ring);
  group.position.set(x, 0, z);
  scene.add(group);
  return { group, ring, baseY: 0.35, taken: false, age: Math.random() * Math.PI * 2 };
}

function spawnMugs() {
  for (const m of mugs) scene.remove(m.group);
  mugs.length = 0;
  for (const [x, z] of mugSpots) mugs.push(createMug(x, z));
}

/* ---------------- effects ---------------- */

const effects = [];

function popRing(position) {
  const mesh = new THREE.Mesh(
    new THREE.TorusGeometry(0.3, 0.04, 6, 26),
    new THREE.MeshBasicMaterial({ color: 0xe8a33d, transparent: true, opacity: 0.9 }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.copy(position);
  mesh.position.y = 0.7;
  scene.add(mesh);
  effects.push({ mesh, life: 0, max: 0.45 });
}

function updateEffects(dt) {
  for (let i = effects.length - 1; i >= 0; i--) {
    const e = effects[i];
    e.life += dt;
    const t = e.life / e.max;
    e.mesh.scale.setScalar(1 + t * 3);
    e.mesh.material.opacity = Math.max(0, 0.9 * (1 - t));
    e.mesh.position.y = 0.7 + t * 0.8;
    if (t >= 1) {
      scene.remove(e.mesh);
      e.mesh.geometry.dispose();
      e.mesh.material.dispose();
      effects.splice(i, 1);
    }
  }
}

/* ---------------- game state ---------------- */

const state = {
  mode: 'menu',
  paused: false,
  timeLeft: CONFIG.gameSeconds,
  livesLeft: CONFIG.lives,
  collected: 0,
  score: 0,
  resultSaved: false,
  shake: 0,
  lastTickSecond: null,
};

const clock = new THREE.Clock();
const keys = new Set();
const joystick = { active: false, x: 0, y: 0, pointerId: null };
let needsHudSync = true;

function resetRun() {
  player.pos.set(0, 0, 16);
  player.group.position.copy(player.pos);
  player.facing = Math.PI;
  player.group.rotation.y = player.facing;
  player.invuln = 0;
  player.dashTimer = 0;
  player.dashCooldown = 0;
  player.walkPhase = 0;

  managers.forEach((m, i) => {
    m.pos.copy(managerStarts[i].pos);
    m.group.position.copy(m.pos);
    m.group.rotation.set(0, 0, 0);
    m.chase = false;
    m.repathIn = 0;
    m.ring.material.opacity = 0;
    pickWaypoint(m);
  });

  for (const m of mugs) {
    m.taken = false;
    m.group.visible = true;
    m.group.scale.setScalar(1);
  }

  for (const e of effects) scene.remove(e.mesh);
  effects.length = 0;

  state.timeLeft = CONFIG.gameSeconds;
  state.livesLeft = CONFIG.lives;
  state.collected = 0;
  state.score = 0;
  state.resultSaved = false;
  state.shake = 0;
  state.lastTickSecond = null;
  needsHudSync = true;

  camera.position.set(player.pos.x, 13, player.pos.z + 11);
}

/* ---------------- input ---------------- */

const coarse = window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
if (coarse) {
  document.body.classList.add('touch-mode');
  dom.touchControls.hidden = false;
}

window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape') {
    if (state.mode === 'playing') togglePause();
    return;
  }
  if (state.mode !== 'playing' || state.paused) return;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  keys.add(e.code);
  if (e.code === 'Space') tryDash();
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => {
  keys.clear();
  if (state.mode === 'playing' && !state.paused) togglePause();
});

function movementInput() {
  let x = 0;
  let z = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) z -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) z += 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
  x += joystick.x;
  z += joystick.y;
  const length = Math.hypot(x, z);
  if (length > 1) { x /= length; z /= length; }
  return { x, z, length: Math.min(length, 1) };
}

function setupJoystick() {
  if (!coarse) return;
  const radius = 40;
  const update = (event) => {
    const rect = dom.joy.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = event.clientX - cx;
    let dy = event.clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > radius) { dx = (dx / dist) * radius; dy = (dy / dist) * radius; }
    dom.joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
    joystick.x = dx / radius;
    joystick.y = dy / radius;
  };
  dom.joy.addEventListener('pointerdown', (e) => {
    joystick.active = true;
    joystick.pointerId = e.pointerId;
    dom.joy.setPointerCapture(e.pointerId);
    update(e);
  });
  dom.joy.addEventListener('pointermove', (e) => {
    if (joystick.active && e.pointerId === joystick.pointerId) update(e);
  });
  const end = (e) => {
    if (e.pointerId !== joystick.pointerId) return;
    joystick.active = false;
    joystick.pointerId = null;
    joystick.x = joystick.y = 0;
    dom.joyKnob.style.transform = 'translate(0,0)';
  };
  dom.joy.addEventListener('pointerup', end);
  dom.joy.addEventListener('pointercancel', end);
  dom.dashBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    tryDash();
  });
}

function tryDash() {
  if (state.mode !== 'playing' || state.paused) return;
  if (player.dashCooldown > 0 || player.dashTimer > 0) return;
  const input = movementInput();
  if (input.length < 0.1) return;
  player.dashTimer = CONFIG.dashTime;
  player.dashCooldown = CONFIG.dashCooldown;
  sfx.dash();
}

/* ---------------- collision ---------------- */

const bodyRadius = 0.42;

function resolveCollisions(pos) {
  const limit = CONFIG.arena - bodyRadius - 0.35;
  for (const o of obstacles) {
    const cx = Math.max(o.minX, Math.min(pos.x, o.maxX));
    const cz = Math.max(o.minZ, Math.min(pos.z, o.maxZ));
    const dx = pos.x - cx;
    const dz = pos.z - cz;
    const distSq = dx * dx + dz * dz;
    if (distSq < bodyRadius * bodyRadius) {
      if (distSq > 0.000001) {
        const dist = Math.sqrt(distSq);
        const push = (bodyRadius - dist) / dist;
        pos.x += dx * push;
        pos.z += dz * push;
      } else {
        const toLeft = pos.x - o.minX;
        const toRight = o.maxX - pos.x;
        const toBack = pos.z - o.minZ;
        const toFront = o.maxZ - pos.z;
        const min = Math.min(toLeft, toRight, toBack, toFront);
        if (min === toLeft) pos.x = o.minX - bodyRadius;
        else if (min === toRight) pos.x = o.maxX + bodyRadius;
        else if (min === toBack) pos.z = o.minZ - bodyRadius;
        else pos.z = o.maxZ + bodyRadius;
      }
    }
  }
  pos.x = Math.max(-limit, Math.min(limit, pos.x));
  pos.z = Math.max(-limit, Math.min(limit, pos.z));
}

function segmentHitsBox(x1, z1, x2, z2, o) {
  let tmin = 0;
  let tmax = 1;
  const dx = x2 - x1;
  const dz = z2 - z1;
  for (const [p, d, min, max] of [[x1, dx, o.minX, o.maxX], [z1, dz, o.minZ, o.maxZ]]) {
    if (Math.abs(d) < 1e-6) {
      if (p < min || p > max) return false;
    } else {
      let t1 = (min - p) / d;
      let t2 = (max - p) / d;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return false;
    }
  }
  return true;
}

function hasLineOfSight(ax, az, bx, bz) {
  for (const o of obstacles) {
    if (segmentHitsBox(ax, az, bx, bz, o)) return false;
  }
  return true;
}

/* ---------------- update ---------------- */

function update(dt) {
  updatePlayer(dt);
  updateManagers(dt);
  updateMugs(dt);
  updateEffects(dt);

  state.timeLeft = Math.max(0, state.timeLeft - dt);
  const sec = Math.ceil(state.timeLeft);
  if (sec <= 10 && sec !== state.lastTickSecond) {
    state.lastTickSecond = sec;
    if (sec > 0) sfx.tick();
  }
  if (state.timeLeft <= 0) endRun(false);

  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 2.2);
  updateHud();
}

function updatePlayer(dt) {
  const input = movementInput();
  const speed = player.dashTimer > 0 ? CONFIG.dashSpeed : CONFIG.playerSpeed;

  if (player.dashTimer > 0) player.dashTimer -= dt;
  if (player.dashCooldown > 0) player.dashCooldown = Math.max(0, player.dashCooldown - dt);
  if (player.invuln > 0) player.invuln = Math.max(0, player.invuln - dt);

  if (input.length > 0.05) {
    const dx = input.x * speed * dt;
    const dz = input.z * speed * dt;
    player.pos.x += dx;
    player.pos.z += dz;
    resolveCollisions(player.pos);
    const targetAngle = Math.atan2(input.x, input.z);
    player.facing = smoothAngle(player.facing, targetAngle, 14, dt);
    player.walkPhase += dt * (speed * 1.6);
  } else {
    player.walkPhase += dt * 2;
  }

  const ud = player.group.userData;
  const swing = Math.sin(player.walkPhase) * (input.length > 0.05 ? 0.75 : 0.06);
  ud.legL.rotation.x = swing;
  ud.legR.rotation.x = -swing;
  ud.armL.rotation.x = -swing * 0.8;
  ud.armR.rotation.x = swing * 0.8;
  ud.armL.rotation.z = 0.08;
  ud.armR.rotation.z = -0.08;

  const bob = input.length > 0.05 ? Math.abs(Math.sin(player.walkPhase)) * 0.06 : 0;
  player.group.position.set(player.pos.x, bob, player.pos.z);
  player.group.rotation.y = player.facing;
  player.group.visible = player.invuln <= 0 || Math.floor(player.invuln * 12) % 2 === 0;
}

function smoothAngle(current, target, speed, dt) {
  let diff = ((target - current + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return current + diff * Math.min(1, speed * dt);
}

function updateManagers(dt) {
  for (const m of managers) {
    m.age += dt;
    const dxp = player.pos.x - m.pos.x;
    const dzp = player.pos.z - m.pos.z;
    const distToPlayer = Math.hypot(dxp, dzp);

    const canSee = distToPlayer < CONFIG.managerVision && hasLineOfSight(m.pos.x, m.pos.z, player.pos.x, player.pos.z);
    m.chase = canSee || (m.chase && distToPlayer < CONFIG.managerVision * 1.25 && hasLineOfSight(m.pos.x, m.pos.z, player.pos.x, player.pos.z));

    m.ring.material.opacity = THREE.MathUtils.lerp(m.ring.material.opacity, m.chase ? 0.75 : 0, 0.12);

    let targetX;
    let targetZ;
    if (m.chase) {
      targetX = player.pos.x;
      targetZ = player.pos.z;
    } else {
      if (!m.waypoint || Math.hypot(m.target.x - m.pos.x, m.target.z - m.pos.z) < 1.1) pickWaypoint(m);
      targetX = m.target.x;
      targetZ = m.target.z;
    }

    let dirX = targetX - m.pos.x;
    let dirZ = targetZ - m.pos.z;
    const dist = Math.hypot(dirX, dirZ);
    if (dist > 0.001) {
      dirX /= dist;
      dirZ /= dist;
      const speed = m.chase ? CONFIG.managerChase : CONFIG.managerPatrol;
      const prevX = m.pos.x;
      const prevZ = m.pos.z;
      m.pos.x += dirX * speed * dt;
      m.pos.z += dirZ * speed * dt;
      resolveCollisions(m.pos);
      const moved = Math.hypot(m.pos.x - prevX, m.pos.z - prevZ);
      if (moved < speed * dt * 0.4) {
        m.repathIn -= dt;
        if (m.repathIn <= 0) {
          m.repathIn = 0.7;
          const tangent = Math.random() < 0.5 ? 1 : -1;
          m.pos.x += -dirZ * tangent * speed * dt * 0.9;
          m.pos.z += dirX * tangent * speed * dt * 0.9;
          resolveCollisions(m.pos);
        }
      }
      m.facing = smoothAngle(m.facing, Math.atan2(dirX, dirZ), 8, dt);
    }

    const bob = Math.abs(Math.sin(m.age * 7 + m.phase)) * 0.05;
    m.group.position.set(m.pos.x, bob, m.pos.z);
    m.group.rotation.y = m.facing;
    const ud = m.group.userData;
    const swing = Math.sin(m.age * 7 + m.phase) * (m.chase ? 0.85 : 0.55);
    ud.legL.rotation.x = swing;
    ud.legR.rotation.x = -swing;
    ud.armL.rotation.x = -swing * 0.8;
    ud.armR.rotation.x = swing * 0.8;

    if (distToPlayer < CONFIG.catchRadius && player.invuln <= 0) {
      hitPlayer(m);
    }
  }
}

function hitPlayer(manager) {
  state.livesLeft = Math.max(0, state.livesLeft - 1);
  state.shake = 1;
  player.invuln = CONFIG.invulnTime;
  sfx.hit();
  toast(state.livesLeft > 0 ? 'Caught! −1 life. Keep moving!' : 'The boss caught up with you.');
  playHitFlash();

  const dx = player.pos.x - manager.pos.x;
  const dz = player.pos.z - manager.pos.z;
  const len = Math.hypot(dx, dz) || 1;
  player.pos.x += (dx / len) * 2.2;
  player.pos.z += (dz / len) * 2.2;
  resolveCollisions(player.pos);

  manager.chase = false;
  pickWaypoint(manager);

  if (state.livesLeft <= 0) endRun(true);
  needsHudSync = true;
}

function playHitFlash() {
  const flash = document.getElementById('hitFlash');
  if (flash) flash.animate([{ opacity: 0.5 }, { opacity: 0 }], { duration: 340, easing: 'ease-out' });
}

function updateMugs(dt) {
  for (const m of mugs) {
    if (m.taken) continue;
    m.age += dt;
    m.group.position.y = Math.sin(m.age * 2.2) * 0.08;
    m.group.rotation.y += dt * 1.4;
    const ringScale = 1 + Math.sin(m.age * 3) * 0.12;
    m.ring.scale.setScalar(ringScale);

    const d = Math.hypot(player.pos.x - m.group.position.x, player.pos.z - m.group.position.z);
    if (d < 1.05) {
      m.taken = true;
      m.group.visible = false;
      state.collected += 1;
      state.score += CONFIG.scorePerMug;
      popRing(new THREE.Vector3(m.group.position.x, 0, m.group.position.z));
      sfx.collect(state.collected === CONFIG.totalMugs);
      if (state.collected === CONFIG.totalMugs) toast('All twelve mugs! Now just survive.');
      needsHudSync = true;
    }
  }
}

/* ---------------- camera ---------------- */

const camTarget = new THREE.Vector3();
const camDesired = new THREE.Vector3();

function updateCamera(dt, mode) {
  if (mode === 'menu') {
    const t = performance.now() * 0.00012;
    const radius = 26;
    camera.position.set(Math.sin(t) * radius, 15, Math.cos(t) * radius);
    camera.lookAt(0, 1, 0);
    return;
  }

  camTarget.set(player.pos.x, 0.9, player.pos.z);
  camDesired.set(player.pos.x, 12.8, player.pos.z + 10.6);
  camera.position.lerp(camDesired, 1 - Math.exp(-4.5 * dt));
  if (state.shake > 0) {
    const s = state.shake * 0.45;
    camera.position.x += (Math.random() - 0.5) * s;
    camera.position.y += (Math.random() - 0.5) * s;
    camera.position.z += (Math.random() - 0.5) * s;
  }
  camera.lookAt(camTarget);
}

/* ---------------- HUD ---------------- */

function updateHud() {
  if (needsHudSync) {
    dom.mugCount.textContent = `${state.collected} / ${CONFIG.totalMugs}`;
    dom.lives.innerHTML = '';
    for (let i = 0; i < CONFIG.lives; i++) {
      const heart = document.createElement('span');
      heart.className = 'heart' + (i >= state.livesLeft ? ' lost' : '');
      heart.textContent = '♥';
      dom.lives.appendChild(heart);
    }
    needsHudSync = false;
  }
  const t = Math.max(0, state.timeLeft);
  const totalSeconds = Math.ceil(t);
  dom.timeLeft.textContent = `${Math.floor(totalSeconds / 60)}:${String(totalSeconds % 60).padStart(2, '0')}`;
  dom.timerFill.style.width = `${(t / CONFIG.gameSeconds) * 100}%`;
  dom.timerFill.classList.toggle('low', t <= 15);
}

let toastTimer = null;
function toast(message) {
  dom.toast.textContent = message;
  dom.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => dom.toast.classList.remove('show'), 2600);
}

/* ---------------- audio ---------------- */

const audio = { ctx: null, muted: localStorage.getItem('coffeeRunMuted') === '1' };

function ensureAudio() {
  if (!audio.ctx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audio.ctx = new Ctx();
  }
  if (audio.ctx.state === 'suspended') audio.ctx.resume();
  return audio.ctx;
}

function tone(freq, duration, type, volume, slideTo) {
  const ctx = ensureAudio();
  if (!ctx || audio.muted) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const now = ctx.currentTime;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.05);
}

const sfx = {
  collect(complete) {
    tone(880, 0.1, 'sine', 0.06);
    setTimeout(() => tone(1320, 0.16, 'sine', 0.055), 70);
    if (complete) setTimeout(() => tone(1760, 0.3, 'triangle', 0.05), 180);
  },
  hit() {
    tone(160, 0.28, 'sawtooth', 0.07, 70);
  },
  dash() {
    tone(300, 0.16, 'sine', 0.045, 620);
  },
  tick() {
    tone(1200, 0.05, 'square', 0.03);
  },
  start() {
    [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.16, 'triangle', 0.05), i * 110));
  },
  end(good) {
    const notes = good ? [523, 659, 784, 1046] : [400, 320, 240];
    notes.forEach((f, i) => setTimeout(() => tone(f, 0.24, 'triangle', 0.05), i * 140));
  },
};

function syncMuteButton() {
  dom.muteBtn.textContent = audio.muted ? 'Sound off' : 'Sound on';
  dom.muteBtn.setAttribute('aria-pressed', String(audio.muted));
}
dom.muteBtn.addEventListener('click', () => {
  audio.muted = !audio.muted;
  localStorage.setItem('coffeeRunMuted', audio.muted ? '1' : '0');
  syncMuteButton();
  if (!audio.muted) tone(660, 0.08, 'sine', 0.05);
});

/* ---------------- leaderboard ---------------- */

// Public web config from Firebase — safe to ship in client code.
const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyAGtNNMj_cx9-oUceUBvKjxmc890L4jFLc',
  authDomain: 'minigame-cd98f.firebaseapp.com',
  projectId: 'minigame-cd98f',
  appId: '1:595987375195:web:2e56461fc1973935af0b7e',
};

// Every arcade game owns one scores collection: games/{GAME_ID}/scores
const GAME_ID = 'coffee-run';

const topCache = [];
let scoresApiPromise = null;

function loadScoresApi() {
  if (!scoresApiPromise) {
    scoresApiPromise = (async () => {
      const [appMod, fsMod] = await Promise.all([
        import('https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js'),
        import('https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js'),
      ]);
      const app = appMod.getApps().length ? appMod.getApp() : appMod.initializeApp(FIREBASE_CONFIG);
      return {
        ...fsMod,
        scores: fsMod.collection(fsMod.getFirestore(app), 'games', GAME_ID, 'scores'),
      };
    })().catch((error) => {
      scoresApiPromise = null;
      throw error;
    });
  }
  return scoresApiPromise;
}

async function fetchScores() {
  const { getDocs, query, orderBy, limit, scores } = await loadScoresApi();
  const snapshot = await getDocs(query(scores, orderBy('score', 'desc'), limit(200)));
  return snapshot.docs.map((doc) => doc.data());
}

function bestPerPlayer(scores) {
  const best = new Map();
  for (const entry of scores) {
    const key = String(entry.name).toLowerCase();
    if (!best.has(key)) best.set(key, entry);
  }
  return [...best.values()].sort((a, b) => b.score - a.score).slice(0, 10);
}

function renderScores(target, scores, limit) {
  target.innerHTML = '';
  if (!scores.length) {
    const li = document.createElement('li');
    li.className = 'muted';
    li.textContent = 'No scores yet — be the first on the board.';
    target.appendChild(li);
    return;
  }
  scores.slice(0, limit).forEach((entry, index) => {
    const li = document.createElement('li');
    const rank = document.createElement('span');
    rank.className = 'rank';
    rank.textContent = `#${index + 1}`;
    const name = document.createElement('span');
    name.className = 'name';
    name.textContent = entry.name;
    const mugs = document.createElement('span');
    mugs.className = 'mugs';
    mugs.textContent = `${entry.mugs}/12 mugs`;
    const pts = document.createElement('span');
    pts.className = 'pts';
    pts.textContent = entry.score;
    li.append(rank, name, mugs, pts);
    target.appendChild(li);
  });
}

async function loadScores() {
  try {
    const scores = bestPerPlayer(await fetchScores());
    topCache.length = 0;
    topCache.push(...scores);
    renderScores(dom.topScores, topCache, 3);
    renderScores(dom.endScores, topCache, 10);
  } catch {
    const message = 'Leaderboard is offline right now.';
    dom.topScores.innerHTML = `<li class="muted">${message}</li>`;
    dom.endScores.innerHTML = `<li class="muted">${message}</li>`;
  }
}

dom.refreshTop.addEventListener('click', loadScores);

dom.saveForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (state.resultSaved) return;
  const name = dom.nameInput.value.trim().replace(/\s+/g, ' ');
  if (name.length < 1 || name.length > 16) {
    setSaveNote('Enter a name between 1 and 16 characters.', 'error');
    dom.nameInput.focus();
    return;
  }
  dom.saveBtn.disabled = true;
  dom.saveBtn.textContent = 'Saving…';
  try {
    const { addDoc, serverTimestamp, scores } = await loadScoresApi();
    await addDoc(scores, {
      name,
      score: state.score,
      mugs: state.collected,
      createdAt: serverTimestamp(),
    });
    localStorage.setItem('coffeeRunName', name);
    state.resultSaved = true;
    dom.saveBtn.textContent = 'Saved';
    dom.saveNote.textContent = 'Nice. You are on the leaderboard.';
    dom.saveNote.className = 'field-note ok';
    await loadScores();
  } catch (error) {
    const code = typeof error?.code === 'string' ? error.code : 'default';
    console.warn('coffee-run: score save failed', code);
    setSaveNote(FAIL_MESSAGES[code] || FAIL_MESSAGES.default, 'error');
    dom.saveBtn.disabled = false;
    dom.saveBtn.textContent = 'Save score';
  }
});

function setSaveNote(text, kind) {
  dom.saveNote.textContent = text;
  dom.saveNote.className = `field-note ${kind || ''}`.trim();
}

/* ---------------- flow ---------------- */

function showScreen(name) {
  dom.menu.hidden = name !== 'menu';
  dom.over.hidden = name !== 'over';
  dom.pause.hidden = name !== 'pause';
  dom.hud.hidden = name === 'menu';
}

function startRun() {
  ensureAudio();
  resetRun();
  state.mode = 'playing';
  state.paused = false;
  showScreen('game');
  dom.hud.hidden = false;
  sfx.start();
  clock.getDelta();
}

function togglePause() {
  if (state.mode !== 'playing') return;
  state.paused = !state.paused;
  dom.pause.hidden = !state.paused;
  if (!state.paused) clock.getDelta();
}

function endRun(caught) {
  if (state.mode !== 'playing') return;
  state.mode = 'over';
  state.paused = false;

  const allMugs = state.collected === CONFIG.totalMugs;
  state.score = state.collected * CONFIG.scorePerMug + state.livesLeft * CONFIG.scorePerLife + (allMugs ? CONFIG.fullSetBonus : 0);

  const survived = !caught && state.livesLeft > 0;
  dom.overTitle.textContent = caught ? 'You’ve been fired' : allMugs ? 'Coffee legend' : 'Shift complete';
  dom.overEyebrow.textContent = caught ? 'Caught three times' : allMugs ? 'Every mug collected' : 'The clock ran out';
  dom.finalScore.textContent = String(state.score);
  dom.finalMugs.textContent = `${state.collected} / ${CONFIG.totalMugs}`;
  dom.finalLives.textContent = String(state.livesLeft);

  state.resultSaved = false;
  dom.saveBtn.disabled = false;
  dom.saveBtn.textContent = 'Save score';
  dom.saveNote.textContent = 'First time? Add your name and save it to the leaderboard.';
  dom.saveNote.className = 'field-note';
  dom.nameInput.value = localStorage.getItem('coffeeRunName') || '';

  showScreen('over');
  dom.hud.hidden = true;
  sfx.end(survived);
  loadScores();
  setTimeout(() => { if (!state.resultSaved) dom.nameInput.focus(); }, 250);
}

dom.startBtn.addEventListener('click', startRun);
dom.againBtn.addEventListener('click', startRun);
dom.resumeBtn.addEventListener('click', togglePause);
dom.quitBtn.addEventListener('click', () => {
  state.mode = 'menu';
  state.paused = false;
  resetRun();
  showScreen('menu');
  loadScores();
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

/* ---------------- boot ---------------- */

buildOffice();
player.group = createCharacter({ suit: 0x3f6fd8, tie: 0xe8a33d, skin: 0xe0ac7e, hair: 0x2a1d15 });
player.group.position.copy(player.pos);
player.group.rotation.y = player.facing;
createManagers();
spawnMugs();
setupJoystick();
syncMuteButton();
loadScores();

// expose for smoke tests
window.__coffeeRun = { state, CONFIG, startRun, endRun, mugs, managers, player, keys, joystick };

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  if (state.mode === 'playing' && !state.paused) {
    update(dt);
    updateCamera(dt, 'game');
  } else if (state.mode === 'menu') {
    updateCamera(dt, 'menu');
    updateEffects(dt);
  }
  renderer.render(scene, camera);
}
updateCamera(0, 'menu');
animate();
