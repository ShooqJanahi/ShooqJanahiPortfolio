import * as THREE from './vendor/three.module.js';

const CONFIG = {
  arena: 23,
  gameSeconds: 90,
  activeMugs: 12,
  secondBossAt: 6,
  lives: 3,
  playerSpeed: 5.6,
  dashSpeed: 12,
  dashTime: 0.22,
  dashCooldown: 2.2,
  managerPatrol: 2.6,
  managerChase: 3.7,
  catchRadius: 1.05,
  invulnTime: 2,
  scorePerMug: 100,
  scorePerLife: 200,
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
  saveBtn: $('#saveBtn'),
  saveNote: $('#saveNote'),
  menuNameInput: $('#menuNameInput'),
  menuNote: $('#menuNote'),
  bubbles: $('#bubbles'),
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

  makeIpadEmployee(4.5, 11);
  makePrinterWorker(7.5, 13.5);

  makeBreakArea(0, 6.2);
  makeEater(2.5, 8.0);
  makeBackSitter(-6, -19.35);
  makeBackBoss();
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

/* ---------------- the iPad guy ---------------- */

const ipadAlu = new THREE.MeshStandardMaterial({ color: 0xc7ced8, metalness: 0.6, roughness: 0.32 });
const ipadGlass = new THREE.MeshStandardMaterial({ color: 0x0d1620, roughness: 0.25, metalness: 0.15, emissive: 0x16324a, emissiveIntensity: 0.25 });
const EMPLOYEE_UP = new THREE.Vector3(0, 1, 0);
const employeeIpadPos = new THREE.Vector3();
const employeeArmDir = new THREE.Vector3();

let employee = null;

function makeIpadMesh() {
  const pad = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.026, 0.24), ipadAlu);
  body.castShadow = true;
  body.receiveShadow = true;
  pad.add(body);
  const screen = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.004, 0.205), ipadGlass);
  screen.position.y = 0.015;
  pad.add(screen);
  return pad;
}

const sparkGeo = new THREE.TetrahedronGeometry(0.03, 0);
const sparkMats = [0xffc75e, 0xfff2c8].map((color) => new THREE.MeshBasicMaterial({
  color,
  transparent: true,
  opacity: 0.95,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
}));

function makeCrackedIpad() {
  const pad = makeIpadMesh();

  const crackMat = new THREE.LineBasicMaterial({ color: 0xd8f3ff, transparent: true, opacity: 0.85 });
  const points = [];
  const cx = 0.035;
  const cz = 0.01;
  for (let i = 0; i < 9; i += 1) {
    const angle = (i / 9) * Math.PI * 2 + Math.random() * 0.35;
    const len = 0.05 + Math.random() * 0.085;
    const mid = len * 0.55;
    const midX = cx + Math.cos(angle) * mid + (Math.random() - 0.5) * 0.02;
    const midZ = cz + Math.sin(angle) * mid + (Math.random() - 0.5) * 0.02;
    points.push(
      new THREE.Vector3(cx, 0.02, cz),
      new THREE.Vector3(midX, 0.02, midZ),
      new THREE.Vector3(midX, 0.02, midZ),
      new THREE.Vector3(cx + Math.cos(angle) * len, 0.02, cz + Math.sin(angle) * len),
    );
  }
  pad.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(points), crackMat));

  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.028, 8), new THREE.MeshBasicMaterial({ color: 0x05080c }));
  hole.rotation.x = -Math.PI / 2;
  hole.position.set(cx, 0.019, cz);
  pad.add(hole);

  const emberMat = new THREE.MeshBasicMaterial({ color: 0xffb347 });
  const ember = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 6), emberMat);
  ember.position.set(cx + 0.012, 0.026, cz);
  pad.add(ember);

  const sparkLight = new THREE.PointLight(0xffa845, 0.5, 1.9, 2);
  sparkLight.position.set(cx, 0.08, cz);
  pad.add(sparkLight);

  pad.userData.cracks = crackMat;
  pad.userData.ember = ember;
  pad.userData.sparkLight = sparkLight;
  return pad;
}

function addIpadPile(parent, x, y, z, count) {
  for (let i = 0; i < count; i += 1) {
    const pad = makeIpadMesh();
    pad.position.set(x + (Math.random() - 0.5) * 0.05, y + i * 0.03, z + (Math.random() - 0.5) * 0.05);
    pad.rotation.y = (Math.random() - 0.5) * 0.4;
    pad.rotation.x = (Math.random() - 0.5) * 0.04;
    parent.add(pad);
  }
}

function makeIpadEmployee(x, z) {
  const chairZ = z + 1.45;
  const group = new THREE.Group();
  group.position.set(x, 0, chairZ);
  group.rotation.y = Math.PI;
  scene.add(group);

  const skin = new THREE.MeshStandardMaterial({ color: 0xd9a273, roughness: 0.65 });
  const shirt = new THREE.MeshStandardMaterial({ color: 0x2f7d6a, roughness: 0.85 });
  const pants = new THREE.MeshStandardMaterial({ color: 0x2a2f3a, roughness: 0.9 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x241a12, roughness: 0.9 });

  const add = (mesh, px, py, pz) => {
    mesh.position.set(px, py, pz);
    mesh.castShadow = true;
    group.add(mesh);
    return mesh;
  };

  add(new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 0.4, 6, 14), shirt), 0, 0.98, 0.02);

  const head = new THREE.Group();
  head.position.set(0, 1.4, 0.06);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.23, 18, 14), skin);
  skull.castShadow = true;
  head.add(skull);
  const hairMesh = new THREE.Mesh(new THREE.SphereGeometry(0.235, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat);
  hairMesh.position.y = 0.015;
  head.add(hairMesh);
  group.add(head);

  add(new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.17, 0.5), pants), -0.17, 0.62, 0.26);
  add(new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.17, 0.5), pants), 0.17, 0.62, 0.26);
  add(new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.5, 0.17), pants), -0.17, 0.37, 0.5);
  add(new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.5, 0.17), pants), 0.17, 0.37, 0.5);
  add(new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.09, 0.3), pants), -0.17, 0.07, 0.56);
  add(new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.09, 0.3), pants), 0.17, 0.07, 0.56);

  const leftArm = add(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.065, 0.52, 10), shirt), -0.4, 1.06, 0.28);
  leftArm.rotation.x = -0.85;
  add(new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), skin), -0.4, 0.95, 0.5);

  const shoulder = new THREE.Vector3(0.36, 1.2, 0.02);
  const armBone = add(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.07, 1, 10), shirt), shoulder.x, shoulder.y, shoulder.z);
  const hand = add(new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), skin), shoulder.x + 0.16, 1.0, 0.4);
  const heldIpad = makeCrackedIpad();
  heldIpad.rotation.x = -0.45;
  group.add(heldIpad);

  const sparks = [];
  for (let i = 0; i < 18; i += 1) {
    const mesh = new THREE.Mesh(sparkGeo, sparkMats[i % sparkMats.length]);
    mesh.visible = false;
    group.add(mesh);
    sparks.push({ mesh, vel: new THREE.Vector3(), life: 0, max: 1 });
  }

  addIpadPile(scene, x + 0.95, 1.03, z + 0.18, 6);
  addIpadPile(scene, x - 1.72, 0.03, z + 0.95, 5);
  addIpadPile(scene, x - 1.95, 0.03, z + 1.3, 3);

  addObstacle(x, chairZ, 0.5, 0.5);
  addObstacle(x - 1.8, z + 1.1, 0.55, 0.55);

  employee = {
    head,
    armBone,
    hand,
    heldIpad,
    shoulder,
    sparks,
    cracks: heldIpad.userData.cracks,
    ember: heldIpad.userData.ember,
    sparkLight: heldIpad.userData.sparkLight,
    sparkTimer: 0,
    prevClock: 0,
    rest: new THREE.Vector3(0.62, 1.05, 0.62),
    raised: new THREE.Vector3(0.2, 1.95, 0.03),
    hit: new THREE.Vector3(0.03, 1.7, 0.03),
    clock: Math.random(),
  };
}

function sparkBurst(origin, count) {
  let spawned = 0;
  for (const spark of employee.sparks) {
    if (spawned >= count) break;
    if (spark.life > 0) continue;
    spark.life = spark.max = 0.28 + Math.random() * 0.3;
    spark.mesh.visible = true;
    spark.mesh.position.set(
      origin.x + (Math.random() - 0.5) * 0.09,
      origin.y + (Math.random() - 0.5) * 0.05,
      origin.z + (Math.random() - 0.5) * 0.09,
    );
    spark.vel.set((Math.random() - 0.5) * 1.7, 0.5 + Math.random() * 1.4, (Math.random() - 0.5) * 1.7);
    spark.mesh.scale.setScalar(0.6 + Math.random() * 0.8);
    spawned += 1;
  }
}

function updateEmployee(dt) {
  if (!employee) return;
  const e = employee;
  e.clock = (e.clock + dt) % 0.95;
  const c = e.clock;

  if (c < 0.22) {
    employeeIpadPos.copy(e.hit);
  } else if (c < 0.66) {
    const k = (c - 0.22) / 0.44;
    employeeIpadPos.lerpVectors(e.hit, e.raised, k * k * (3 - 2 * k));
  } else if (c < 0.78) {
    const k = (c - 0.66) / 0.12;
    employeeIpadPos.lerpVectors(e.raised, e.hit, k * k);
  } else {
    employeeIpadPos.copy(e.hit);
  }

  const hitNow = c < 0.22 || c > 0.78;
  e.head.position.y = 1.4 - (hitNow ? 0.035 : 0);
  e.head.rotation.x = hitNow ? 0.12 : 0;

  e.heldIpad.position.copy(employeeIpadPos);
  e.hand.position.set(employeeIpadPos.x + 0.16, employeeIpadPos.y + 0.02, employeeIpadPos.z);

  employeeArmDir.subVectors(e.hand.position, e.shoulder);
  const len = employeeArmDir.length();
  e.armBone.position.copy(e.shoulder).addScaledVector(employeeArmDir, 0.5);
  e.armBone.scale.set(1, len, 1);
  e.armBone.quaternion.setFromUnitVectors(EMPLOYEE_UP, employeeArmDir.normalize());

  if (e.prevClock < 0.78 && c >= 0.78) sparkBurst(employeeIpadPos, 8);
  e.prevClock = c;

  e.sparkTimer -= dt;
  if (hitNow && e.sparkTimer <= 0) {
    sparkBurst(employeeIpadPos, 1);
    e.sparkTimer = 0.13 + Math.random() * 0.15;
  }

  for (const spark of e.sparks) {
    if (spark.life <= 0) continue;
    spark.life -= dt;
    if (spark.life <= 0) {
      spark.mesh.visible = false;
      continue;
    }
    spark.vel.y -= 7 * dt;
    spark.mesh.position.addScaledVector(spark.vel, dt);
    spark.mesh.scale.setScalar(0.2 + (spark.life / spark.max) * 1.1);
  }

  const flicker = Math.random();
  e.ember.scale.setScalar(0.6 + flicker * 1.1);
  e.ember.material.color.setHex(flicker > 0.5 ? 0xffb347 : 0xff7a1f);
  e.sparkLight.intensity = 0.2 + flicker * 0.9;
  e.cracks.opacity = 0.5 + flicker * 0.45;
}

/* ---------------- the printer guy ---------------- */

const printerShell = new THREE.MeshStandardMaterial({ color: 0xe9eaec, roughness: 0.5, metalness: 0.08 });
const printerTrim = new THREE.MeshStandardMaterial({ color: 0x2b313c, roughness: 0.45, metalness: 0.35 });
const printerGlassMat = new THREE.MeshStandardMaterial({ color: 0x121820, roughness: 0.22, metalness: 0.3 });
const printerPaperMat = new THREE.MeshStandardMaterial({ color: 0xf4f0e4, roughness: 0.88 });
const printerPaperGeo = new THREE.BoxGeometry(0.21, 0.006, 0.297);

const printerWorker = {
  group: null,
  worker: null,
  pos: new THREE.Vector3(7.5, 0, 13.5),
  facing: Math.PI,
  dir: -1,
  pause: 0,
  phase: 0,
  cooldown: 0,
  errorTimer: 0,
  minZ: -13.5,
  maxZ: 13.5,
  ledMat: null,
  screenMat: null,
  obstacle: { minX: 0, maxX: 0, minZ: 0, maxZ: 0 },
  papers: [],
};

function makeToshibaLabel() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 256, 64);
  ctx.fillStyle = '#1c2431';
  ctx.font = '700 44px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.letterSpacing = '4px';
  ctx.fillText('TOSHIBA', 128, 34);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  return new THREE.MeshBasicMaterial({ map: tex, transparent: true });
}

function makePrinterWorker(x, z) {
  const w = printerWorker;
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = Math.PI;
  scene.add(group);

  const worker = createCharacter({ suit: 0x5b6472, tie: 0xa3403a, skin: 0xc98f66, hair: 0x241a12 });
  group.add(worker);

  const printer = new THREE.Group();
  printer.position.set(0, 0, 0.72);
  group.add(printer);

  const part = (width, height, depth, px, py, pz, material) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
    mesh.position.set(px, py, pz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    printer.add(mesh);
    return mesh;
  };

  for (const sx of [-0.27, 0.27]) {
    for (const sz of [-0.17, 0.17]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 10), printerTrim);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(sx, 0.07, sz);
      wheel.castShadow = true;
      printer.add(wheel);
    }
  }

  part(0.78, 0.56, 0.56, 0, 0.43, 0, printerShell);
  part(0.62, 0.15, 0.04, 0, 0.26, 0.29, printerTrim);
  part(0.56, 0.03, 0.03, 0, 0.6, 0.288, printerTrim);
  part(0.56, 0.02, 0.16, 0, 0.55, 0.36, printerTrim);
  part(0.82, 0.1, 0.6, 0, 0.76, 0, printerShell);
  part(0.74, 0.035, 0.52, 0, 0.825, 0, printerGlassMat);
  part(0.3, 0.15, 0.07, 0.2, 0.72, 0.3, printerTrim);

  const screenMat = new THREE.MeshStandardMaterial({ color: 0x0d1a24, emissive: 0x2f7fb8, emissiveIntensity: 0.9, roughness: 0.3 });
  const screen = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.08, 0.012), screenMat);
  screen.position.set(0.2, 0.73, 0.338);
  printer.add(screen);

  const ledMat = new THREE.MeshBasicMaterial({ color: 0x2a9d5c });
  const led = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.02, 0.02), ledMat);
  led.position.set(0.33, 0.73, 0.338);
  printer.add(led);

  const label = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.1), makeToshibaLabel());
  label.position.set(-0.08, 0.47, 0.281);
  printer.add(label);

  w.group = group;
  w.worker = worker;
  w.pos.set(x, 0, z);
  w.facing = Math.PI;
  w.dir = -1;
  w.pause = 0;
  w.phase = 0;
  w.cooldown = 0;
  w.errorTimer = 0;
  w.ledMat = ledMat;
  w.screenMat = screenMat;
  w.papers = [];
  w.obstacle = { minX: 0, maxX: 0, minZ: 0, maxZ: 0 };
  obstacles.push(w.obstacle);
  updatePrinterObstacle();
}

function updatePrinterObstacle() {
  const w = printerWorker;
  const forwardZ = Math.cos(w.facing);
  const centerZ = w.pos.z + forwardZ * 0.3;
  w.obstacle.minX = w.pos.x - 0.55;
  w.obstacle.maxX = w.pos.x + 0.55;
  w.obstacle.minZ = centerZ - 0.85;
  w.obstacle.maxZ = centerZ + 0.85;
}

function triggerPrinterMishap() {
  const w = printerWorker;
  w.cooldown = 2.4;
  w.errorTimer = 2.4;
  sfx.printerError();
  spitPaper();
}

function spitPaper() {
  const w = printerWorker;
  const forwardX = Math.sin(w.facing);
  const forwardZ = Math.cos(w.facing);
  const count = 5 + Math.floor(Math.random() * 3);
  for (let i = 0; i < count; i += 1) {
    const sheet = new THREE.Mesh(printerPaperGeo, printerPaperMat);
    sheet.castShadow = true;
    sheet.position.set(
      w.pos.x + forwardX * 1.0 + (Math.random() - 0.5) * 0.16,
      0.58 + Math.random() * 0.1,
      w.pos.z + forwardZ * 1.0 + (Math.random() - 0.5) * 0.16,
    );
    sheet.rotation.set((Math.random() - 0.5) * 0.9, Math.random() * Math.PI, (Math.random() - 0.5) * 0.9);
    scene.add(sheet);
    const speed = 1.1 + Math.random() * 1.3;
    w.papers.push({
      mesh: sheet,
      vx: forwardX * speed + (Math.random() - 0.5) * 0.8,
      vy: 1.5 + Math.random() * 1.2,
      vz: forwardZ * speed + (Math.random() - 0.5) * 0.8,
      sx: (Math.random() - 0.5) * 12,
      sz: (Math.random() - 0.5) * 12,
      settled: false,
      life: 0,
    });
  }
  while (w.papers.length > 36) {
    const old = w.papers.shift();
    scene.remove(old.mesh);
  }
}

function updatePrinterGuy(dt) {
  const w = printerWorker;
  if (!w.group) return;

  w.cooldown = Math.max(0, w.cooldown - dt);

  if (w.pause > 0) {
    w.pause = Math.max(0, w.pause - dt);
  } else {
    w.pos.z += w.dir * 0.72 * dt;
    if (w.pos.z <= w.minZ) {
      w.pos.z = w.minZ;
      w.dir = 1;
      w.facing = 0;
      w.pause = 1.3;
    } else if (w.pos.z >= w.maxZ) {
      w.pos.z = w.maxZ;
      w.dir = -1;
      w.facing = Math.PI;
      w.pause = 1.3;
    }
    w.phase += dt * 5.4;
  }

  w.group.position.set(w.pos.x, 0, w.pos.z);
  w.group.rotation.y = smoothAngle(w.group.rotation.y, w.facing, 5, dt);
  updatePrinterObstacle();

  const moving = w.pause <= 0;
  const swing = moving ? Math.sin(w.phase) * 0.5 : 0;
  const ud = w.worker.userData;
  w.worker.position.y = moving ? Math.abs(Math.sin(w.phase)) * 0.04 : 0;
  ud.legL.rotation.x = swing;
  ud.legR.rotation.x = -swing;
  ud.armL.rotation.x = -0.72 + swing * 0.1;
  ud.armR.rotation.x = -0.72 - swing * 0.1;

  if (w.errorTimer > 0) {
    w.errorTimer = Math.max(0, w.errorTimer - dt);
    const blink = Math.floor(w.errorTimer * 12) % 2 === 0;
    w.ledMat.color.setHex(blink ? 0xff4a3a : 0x5c1812);
    w.screenMat.emissive.setHex(blink ? 0xff3226 : 0x2f7fb8);
    w.screenMat.emissiveIntensity = blink ? 1.5 : 0.9;
  } else {
    w.ledMat.color.setHex(0x2a9d5c);
    w.screenMat.emissive.setHex(0x2f7fb8);
    w.screenMat.emissiveIntensity = 0.9;
  }

  if (w.cooldown <= 0) {
    const nx = Math.max(w.obstacle.minX, Math.min(player.pos.x, w.obstacle.maxX));
    const nz = Math.max(w.obstacle.minZ, Math.min(player.pos.z, w.obstacle.maxZ));
    if (Math.hypot(player.pos.x - nx, player.pos.z - nz) < bodyRadius + 0.22) triggerPrinterMishap();
  }

  for (let i = w.papers.length - 1; i >= 0; i -= 1) {
    const p = w.papers[i];
    if (!p.settled) {
      p.vy -= 7 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += p.sx * dt;
      p.mesh.rotation.z += p.sz * dt;
      if (p.mesh.position.y <= 0.02) {
        p.mesh.position.y = 0.02;
        p.settled = true;
        p.mesh.rotation.x = 0;
        p.mesh.rotation.z = 0;
        p.life = 7;
      }
    } else {
      p.life -= dt;
      if (p.life < 0.9) p.mesh.scale.setScalar(Math.max(0.02, p.life / 0.9));
      if (p.life <= 0) {
        scene.remove(p.mesh);
        w.papers.splice(i, 1);
      }
    }
  }
}

function resetPrinterWorker() {
  const w = printerWorker;
  if (!w.group) return;
  w.pos.set(7.5, 0, 13.5);
  w.dir = -1;
  w.facing = Math.PI;
  w.pause = 0;
  w.phase = 0;
  w.cooldown = 0;
  w.errorTimer = 0;
  w.group.position.copy(w.pos);
  w.group.rotation.y = Math.PI;
  for (const p of w.papers) scene.remove(p.mesh);
  w.papers.length = 0;
  updatePrinterObstacle();
}

/* ---------------- the sandwich guy ---------------- */

const eater = {
  group: null,
  pos: new THREE.Vector3(2.5, 0, 8.0),
  head: null,
  armBone: null,
  hand: null,
  sandwich: null,
  shoulder: new THREE.Vector3(0.36, 1.32, 0.02),
  rest: new THREE.Vector3(0.32, 1.02, 0.3),
  mouth: new THREE.Vector3(0.03, 1.57, 0.32),
  baseYaw: 0.75,
  bubble: null,
  phase: 0,
  soundTimer: 2.5,
  bubbleTimer: 4,
  bubbleTime: 0,
};
const eaterHandPos = new THREE.Vector3();
const eaterArmDir = new THREE.Vector3();
const eaterScreen = new THREE.Vector3();

function makeSandwichMesh() {
  const group = new THREE.Group();
  const bread = new THREE.MeshStandardMaterial({ color: 0xd9ab6a, roughness: 0.85 });
  const crust = new THREE.MeshStandardMaterial({ color: 0xa8763d, roughness: 0.9 });
  const filling = new THREE.MeshStandardMaterial({ color: 0x9c4f43, roughness: 0.8 });
  const bottom = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.035, 0.16), crust);
  bottom.position.y = -0.026;
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.04, 0.16), bread);
  top.position.y = 0.026;
  const fill = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.02, 0.13), filling);
  group.add(bottom, top, fill);
  group.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return group;
}

function makeEater(x, z) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = eater.baseYaw;
  scene.add(group);

  const shirtMat = new THREE.MeshStandardMaterial({ color: 0x71875a, roughness: 0.85 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xc08a5f, roughness: 0.65 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x2a2f38, roughness: 0.9 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x1b1d22, roughness: 0.9 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x241a12, roughness: 0.9 });

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.33, 0.58, 6, 14), shirtMat);
  torso.position.y = 1.0;
  torso.castShadow = true;
  group.add(torso);

  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.62, 0.22), pantsMat);
    leg.position.set(side * 0.16, 0.31, 0);
    leg.castShadow = true;
    group.add(leg);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.11, 0.34), shoeMat);
    shoe.position.set(side * 0.16, 0.055, 0.06);
    shoe.castShadow = true;
    group.add(shoe);
  }

  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.5, 0.18), shirtMat);
  leftArm.position.set(-0.42, 1.05, 0.03);
  leftArm.rotation.z = 0.12;
  leftArm.castShadow = true;
  group.add(leftArm);
  const leftHand = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), skinMat);
  leftHand.position.set(-0.46, 0.78, 0.07);
  group.add(leftHand);

  const head = new THREE.Group();
  head.position.set(0, 1.6, 0.02);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.26, 18, 14), skinMat);
  skull.castShadow = true;
  head.add(skull);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.267, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat);
  hair.position.y = 0.012;
  head.add(hair);
  group.add(head);

  const armBone = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.07, 1, 10), shirtMat);
  armBone.castShadow = true;
  group.add(armBone);
  const hand = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), skinMat);
  group.add(hand);
  const sandwich = makeSandwichMesh();
  group.add(sandwich);

  const bubble = document.createElement('div');
  bubble.className = 'bubble';
  bubble.dir = 'auto';
  bubble.textContent = 'mmm';
  dom.bubbles.appendChild(bubble);

  eater.group = group;
  eater.pos.set(x, 0, z);
  eater.head = head;
  eater.armBone = armBone;
  eater.hand = hand;
  eater.sandwich = sandwich;
  eater.bubble = bubble;
  addObstacle(x, z, 0.45, 0.45);
  updateEater(1 / 60);
}

function resetEater() {
  const e = eater;
  if (!e.group) return;
  e.phase = 0;
  e.soundTimer = 2.5;
  e.bubbleTimer = 4;
  e.bubbleTime = 0;
  if (e.bubble) e.bubble.classList.remove('show');
}

function updateEater(dt) {
  const e = eater;
  if (!e.group) return;
  e.phase += dt;

  const cycle = 7.5;
  const p = (e.phase % cycle) / cycle;
  let k = 0;
  let biting = false;
  if (p < 0.14) {
    const t = p / 0.14;
    k = t * t * (3 - 2 * t);
  } else if (p < 0.2) {
    k = 1;
    biting = true;
  } else if (p < 0.32) {
    const t = (p - 0.2) / 0.12;
    k = 1 - t * t * (3 - 2 * t);
  }
  const chewing = p > 0.36 && p < 0.98;
  const chewWave = chewing ? Math.sin(e.phase * 2.4) : 0;

  eaterHandPos.copy(e.rest).lerp(e.mouth, k);
  eaterHandPos.y += (1 - k) * chewWave * 0.014;
  eaterHandPos.z += (1 - k) * chewWave * 0.004;
  e.hand.position.copy(eaterHandPos);
  e.sandwich.position.copy(eaterHandPos);
  e.sandwich.position.y += 0.03;
  e.sandwich.rotation.x = -0.75 * k;
  e.sandwich.rotation.z = 0.12 + chewWave * 0.03;

  eaterArmDir.subVectors(eaterHandPos, e.shoulder);
  const armLen = eaterArmDir.length();
  e.armBone.position.copy(e.shoulder).addScaledVector(eaterArmDir, 0.5);
  e.armBone.scale.set(1, armLen, 1);
  e.armBone.quaternion.setFromUnitVectors(EMPLOYEE_UP, eaterArmDir.normalize());

  if (biting) {
    e.head.rotation.x = 0.26;
    e.head.position.y = 1.585;
  } else {
    e.head.rotation.x = chewWave * 0.05;
    e.head.position.y = 1.6 + chewWave * 0.008;
  }
  e.group.rotation.y = e.baseYaw + Math.sin(e.phase * 0.55) * 0.06;

  const near = player.pos.distanceTo(e.pos) < 6.5;
  eaterScreen.set(e.pos.x, 1.7, e.pos.z).project(camera);
  const visible = eaterScreen.z < 1
    && Math.abs(eaterScreen.x) < 0.94
    && Math.abs(eaterScreen.y) < 0.94;

  e.soundTimer -= dt;
  if (e.soundTimer <= 0) {
    if (chewing && (near || visible)) {
      sfx.chew();
      e.soundTimer = 2.4 + Math.random() * 2.8;
    } else {
      e.soundTimer = 0.6;
    }
  }

  e.bubbleTimer -= dt;
  if (e.bubbleTime > 0) e.bubbleTime = Math.max(0, e.bubbleTime - dt);
  if (e.bubbleTimer <= 0) {
    e.bubbleTimer = 4.5 + Math.random() * 4;
    if (near || visible) e.bubbleTime = 1.9;
  }
}

/* ---------------- the back-office grump ---------------- */

const backScene = {
  sitter: null,
  boss: null,
  bossObstacle: null,
  bossHome: new THREE.Vector3(-4.6, 0, -18.35),
  stage: 'idle',
  inView: false,
  repeat: 0,
  talkTimer: 0,
  hitDelay: 0,
  hitTime: -1,
  hitSounded: false,
};

const backView = new THREE.Vector3();
const backArmDir = new THREE.Vector3();
const backHandPos = new THREE.Vector3();
const backContactPoint = new THREE.Vector3();

function setBackArm(sitter, handTarget) {
  sitter.hand.position.copy(handTarget);
  backArmDir.subVectors(handTarget, sitter.shoulder);
  const length = Math.max(0.12, backArmDir.length());
  sitter.armBone.position.copy(sitter.shoulder).addScaledVector(backArmDir, 0.5);
  sitter.armBone.scale.set(1, length, 1);
  sitter.armBone.quaternion.setFromUnitVectors(EMPLOYEE_UP, backArmDir.normalize());
}

function makeBackSitter(x, z) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  scene.add(group);

  const chairMat = new THREE.MeshStandardMaterial({ color: 0x3f4652, roughness: 0.8 });
  const deskMat = new THREE.MeshStandardMaterial({ color: 0xb08a5a, roughness: 0.85 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0x8f7b46, roughness: 0.85 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xb9835c, roughness: 0.65 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x2c333d, roughness: 0.9 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x1b1d22, roughness: 0.9 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x2a2018, roughness: 0.9 });

  const deskTop = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.07, 0.8), deskMat);
  deskTop.position.set(0, 0.76, 0.55);
  deskTop.castShadow = true;
  group.add(deskTop);
  for (const sx of [-0.8, 0.8]) {
    for (const sz of [0.25, 0.85]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.72, 0.07), chairMat);
      leg.position.set(sx, 0.37, sz);
      leg.castShadow = true;
      group.add(leg);
    }
  }

  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.09, 0.52), chairMat);
  seat.position.set(0, 0.46, -0.05);
  seat.castShadow = true;
  group.add(seat);
  const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.6, 0.08), chairMat);
  backrest.position.set(0, 0.78, -0.34);
  backrest.castShadow = true;
  group.add(backrest);
  for (const sx of [-0.22, 0.22]) {
    for (const sz of [-0.24, 0.14]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.46, 8), chairMat);
      leg.position.set(sx, 0.23, sz);
      group.add(leg);
    }
  }

  const hips = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.42), pantsMat);
  hips.position.set(0, 0.6, 0);
  hips.castShadow = true;
  group.add(hips);
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 0.48, 6, 12), shirtMat);
  torso.position.set(0, 0.96, 0.04);
  torso.rotation.x = 0.08;
  torso.castShadow = true;
  group.add(torso);

  for (const side of [-1, 1]) {
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.17, 0.44), pantsMat);
    thigh.position.set(side * 0.13, 0.56, 0.23);
    thigh.castShadow = true;
    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.44, 0.16), pantsMat);
    shin.position.set(side * 0.13, 0.26, 0.44);
    shin.castShadow = true;
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.1, 0.28), shoeMat);
    shoe.position.set(side * 0.13, 0.05, 0.5);
    shoe.castShadow = true;
    group.add(thigh, shin, shoe);
  }

  const rightUpper = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.32, 0.14), shirtMat);
  rightUpper.position.set(-0.35, 1.04, 0.1);
  rightUpper.rotation.x = -0.55;
  rightUpper.castShadow = true;
  const rightFore = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.38), shirtMat);
  rightFore.position.set(-0.33, 0.86, 0.32);
  rightFore.castShadow = true;
  const rightHand = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), skinMat);
  rightHand.position.set(-0.32, 0.82, 0.52);
  group.add(rightUpper, rightFore, rightHand);

  const armBone = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.065, 1, 10), shirtMat);
  armBone.castShadow = true;
  group.add(armBone);
  const armHand = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), skinMat);
  armHand.castShadow = true;
  group.add(armHand);

  const head = new THREE.Group();
  head.position.set(0, 1.47, 0.05);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.24, 18, 14), skinMat);
  skull.castShadow = true;
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.247, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), hairMat);
  head.add(skull, hair);
  group.add(head);

  const bubble = document.createElement('div');
  bubble.className = 'bubble';
  bubble.dir = 'auto';
  dom.bubbles.appendChild(bubble);

  const sitter = {
    group,
    bubble,
    head,
    sayTime: 0,
    anchorY: 2.05,
    armBone,
    hand: armHand,
    shoulder: new THREE.Vector3(0.35, 1.06, 0.06),
    restHand: new THREE.Vector3(0.33, 0.82, 0.52),
    windup: new THREE.Vector3(0.85, 1.8, 0.45),
  };
  setBackArm(sitter, sitter.restHand);
  backScene.sitter = sitter;
  addObstacle(x, z + 0.55, 0.95, 0.45);
  addObstacle(x, z - 0.05, 0.42, 0.42);
}

function makeBackBoss() {
  const group = createCharacter({ suit: 0x2a3f58, tie: 0xc75a4a, skin: 0xc98f66, hair: 0x3a2a1c });
  group.position.copy(backScene.bossHome);
  group.rotation.y = -2.2;
  group.visible = false;
  const bubble = document.createElement('div');
  bubble.className = 'bubble';
  bubble.dir = 'auto';
  dom.bubbles.appendChild(bubble);
  backScene.boss = { group, bubble, sayTime: 0, anchorY: 2.55 };
}

function showBackBoss() {
  const b = backScene.boss;
  if (!b || b.group.visible) return;
  b.group.visible = true;
  if (!backScene.bossObstacle) {
    backScene.bossObstacle = { minX: -5.15, maxX: -4.05, minZ: -18.9, maxZ: -17.8 };
    obstacles.push(backScene.bossObstacle);
  }
}

function sayBack(speaker, text, seconds, yell = false) {
  if (!speaker) return;
  speaker.bubble.textContent = text;
  speaker.bubble.classList.toggle('yell', yell);
  speaker.sayTime = seconds;
}

function isSitterInView() {
  const s = backScene.sitter;
  backView.set(s.group.position.x, 1.6, s.group.position.z).project(camera);
  return backView.z < 1
    && Math.abs(backView.x) < 0.82
    && backView.y < 0.55
    && backView.y > -0.9;
}

function startBackHit() {
  const s = backScene;
  s.stage = 'hit';
  s.hitTime = 0;
  s.hitSounded = false;
  s.boss.group.position.copy(s.bossHome);
  s.boss.group.rotation.z = 0;
}

function spawnBackHitFx(sitter) {
  if (sitter.hitFx) return;
  const fx = new THREE.Mesh(
    new THREE.RingGeometry(0.1, 0.26, 18),
    new THREE.MeshBasicMaterial({ color: 0xfff1cf, transparent: true, opacity: 0.95, depthWrite: false }),
  );
  fx.position.copy(backContactPoint);
  sitter.group.add(fx);
  sitter.hitFx = fx;
}

function clearBackHitFx(sitter) {
  if (!sitter.hitFx) return;
  sitter.group.remove(sitter.hitFx);
  sitter.hitFx.geometry.dispose();
  sitter.hitFx.material.dispose();
  sitter.hitFx = null;
}

function updateBackHit(dt) {
  const s = backScene;
  const sitter = s.sitter;
  s.hitTime += dt;
  const t = s.hitTime;
  const smooth = (x) => {
    const k = Math.min(1, Math.max(0, x));
    return k * k * (3 - 2 * k);
  };

  backContactPoint.set(
    s.bossHome.x - sitter.group.position.x - 0.1,
    1.72,
    s.bossHome.z - sitter.group.position.z - 0.05,
  );
  if (t < 0.35) backHandPos.copy(sitter.restHand).lerp(sitter.windup, smooth(t / 0.35));
  else if (t < 0.55) backHandPos.copy(sitter.windup).lerp(backContactPoint, smooth((t - 0.35) / 0.2));
  else if (t < 0.8) backHandPos.copy(backContactPoint);
  else if (t < 1.25) backHandPos.copy(backContactPoint).lerp(sitter.restHand, smooth((t - 0.8) / 0.45));
  else backHandPos.copy(sitter.restHand);
  setBackArm(sitter, backHandPos);
  sitter.head.rotation.y = 1.2 * Math.min(1, t / 0.3);

  let r = 0;
  if (t >= 0.55) {
    if (t < 0.73) r = smooth((t - 0.55) / 0.18);
    else if (t < 1.3) r = 1;
    else r = 1 - smooth((t - 1.3) / 0.45);
    r = Math.max(0, r);
  }
  s.boss.group.position.set(s.bossHome.x + 0.28 * r, 0, s.bossHome.z + 0.12 * r);
  s.boss.group.rotation.z = -0.22 * r;

  if (!s.hitSounded && t >= 0.55) {
    s.hitSounded = true;
    crunch(0.16);
    spawnBackHitFx(sitter);
  }

  if (sitter.hitFx) {
    const k = Math.min(1, Math.max(0, (t - 0.55) / 0.3));
    sitter.hitFx.scale.setScalar(0.8 + k * 1.6);
    sitter.hitFx.material.opacity = 0.95 * (1 - k);
    if (k >= 1) clearBackHitFx(sitter);
  }

  if (t >= 1.9) {
    s.stage = 'done';
    s.boss.group.position.copy(s.bossHome);
    s.boss.group.rotation.z = 0;
    sitter.head.rotation.y = 0;
    setBackArm(sitter, sitter.restHand);
    clearBackHitFx(sitter);
  }
}

function updateBackScene(dt) {
  const s = backScene;
  if (!s.sitter) return;

  const inView = isSitterInView();
  if (inView && !s.inView) {
    if (s.stage === 'idle') {
      sayBack(s.sitter, 'صباح الزفت', 2.4);
      s.stage = 'greeted';
    } else if (s.stage === 'greeted') {
      showBackBoss();
      s.stage = 'boss';
      s.repeat = 0;
      s.talkTimer = 0.6;
    }
  }
  s.inView = inView;

  if (inView) {
    s.sitter.sayTime = Math.max(0, s.sitter.sayTime - dt);
    if (s.boss && s.boss.group.visible) s.boss.sayTime = Math.max(0, s.boss.sayTime - dt);
  }

  if (s.stage === 'boss' && inView) {
    s.talkTimer -= dt;
    if (s.talkTimer <= 0) {
      if (s.repeat < 5) {
        s.repeat += 1;
        sayBack(s.boss, 'جناحي', 0.7);
        s.talkTimer = 1.05;
      } else {
        s.boss.sayTime = 0;
        sayBack(s.sitter, 'بس لا', 2.6, true);
        s.stage = 'yelled';
        s.hitDelay = 1.1;
      }
    }
  }

  if (s.stage === 'yelled' && inView && s.sitter.sayTime <= 0) {
    s.hitDelay -= dt;
    if (s.hitDelay <= 0) startBackHit();
  }

  if (s.stage === 'hit') updateBackHit(dt);
}

function resetBackScene() {
  const s = backScene;
  if (!s.sitter) return;
  s.stage = 'idle';
  s.inView = false;
  s.repeat = 0;
  s.talkTimer = 0;
  s.hitDelay = 0;
  s.hitTime = -1;
  s.hitSounded = false;
  s.sitter.sayTime = 0;
  s.sitter.head.rotation.y = 0;
  setBackArm(s.sitter, s.sitter.restHand);
  clearBackHitFx(s.sitter);
  s.sitter.bubble.classList.remove('show', 'yell');
  if (s.boss) {
    s.boss.group.visible = false;
    s.boss.group.position.copy(s.bossHome);
    s.boss.group.rotation.z = 0;
    s.boss.sayTime = 0;
    s.boss.bubble.classList.remove('show', 'yell');
  }
  if (s.bossObstacle) {
    const index = obstacles.indexOf(s.bossObstacle);
    if (index !== -1) obstacles.splice(index, 1);
    s.bossObstacle = null;
  }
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
  { role: 'first', pos: new THREE.Vector3(-12, 0, -17), phase: 0, suit: 0x2f3440, tie: 0xd0453a },
  { role: 'second', pos: new THREE.Vector3(12, 0, -16), phase: 1.7, suit: 0x3d3355, tie: 0xe8a33d },
];

const managers = [];

function createManagers() {
  for (const start of managerStarts) {
    const group = createCharacter({ suit: start.suit, tie: start.tie, skin: 0xd9a273, hair: 0x1d1712, brows: true });
    group.position.copy(start.pos);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.05, 8, 40), new THREE.MeshBasicMaterial({ color: 0xe0553f, transparent: true, opacity: 0 }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.06;
    group.add(ring);
    const bubble = document.createElement('div');
    bubble.className = 'bubble';
    bubble.dir = 'auto';
    dom.bubbles.appendChild(bubble);
    managers.push({
      group,
      ring,
      bubble,
      role: start.role,
      activated: start.role === 'first',
      speaking: 0,
      speakTimer: 2 + Math.random() * 2,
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

function blockedAt(x, z, pad) {
  for (const o of obstacles) {
    if (x > o.minX - pad && x < o.maxX + pad && z > o.minZ - pad && z < o.maxZ + pad) return true;
  }
  return false;
}

function findMugSpot(mug) {
  let fallback = { x: 0, z: 0 };
  for (let attempt = 0; attempt < 60; attempt++) {
    const x = (Math.random() * 2 - 1) * 20.4;
    const z = (Math.random() * 2 - 1) * 19.6;
    fallback = { x, z };
    if (blockedAt(x, z, 0.85)) continue;
    if (Math.hypot(x - player.pos.x, z - player.pos.z) < 4) continue;
    let clash = false;
    for (const other of mugs) {
      if (other === mug) continue;
      if (Math.hypot(x - other.group.position.x, z - other.group.position.z) < 2.2) { clash = true; break; }
    }
    if (clash) continue;
    for (const m of managers) {
      if (Math.hypot(x - m.pos.x, z - m.pos.z) < 1.6) { clash = true; break; }
    }
    if (!clash) return { x, z };
  }
  return fallback;
}

function placeMug(m, x, z) {
  m.group.position.set(x, 0, z);
  m.group.rotation.y = 0;
  m.group.scale.setScalar(0.2);
  m.group.visible = true;
  m.taken = false;
  m.age = Math.random() * Math.PI * 2;
}

function spawnMugs() {
  for (const m of mugs) scene.remove(m.group);
  mugs.length = 0;
  for (let i = 0; i < CONFIG.activeMugs; i++) {
    const spot = mugSpots[i];
    const mug = spot ? createMug(spot[0], spot[1]) : createMug(0, 0);
    if (!spot) {
      const p = findMugSpot(mug);
      placeMug(mug, p.x, p.z);
    }
    mugs.push(mug);
  }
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
  playerName: '',
  timeLeft: CONFIG.gameSeconds,
  livesLeft: CONFIG.lives,
  collected: 0,
  score: 0,
  resultSaved: false,
  saving: false,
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

  resetPrinterWorker();
  resetEater();
  resetBackScene();

  managers.forEach((m, i) => {
    m.pos.copy(managerStarts[i].pos);
    m.group.position.copy(m.pos);
    m.group.rotation.set(0, 0, 0);
    m.activated = m.role === 'first';
    m.speaking = 0;
    m.speakTimer = 2 + Math.random() * 2;
    m.chase = m.activated;
    m.repathIn = 0;
    m.ring.material.opacity = 0;
    m.bubble.classList.remove('show');
    pickWaypoint(m);
  });

  for (const m of mugs) {
    const spot = findMugSpot(m);
    placeMug(m, spot.x, spot.z);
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

const charGap = 0.92;

function separatePair(a, b) {
  let dx = a.x - b.x;
  let dz = a.z - b.z;
  let dist = Math.hypot(dx, dz);
  if (dist >= charGap) return;
  if (dist < 0.0001) {
    dx = 1;
    dz = 0;
    dist = 1;
  }
  const push = (charGap - dist) / 2;
  const ux = (dx / dist) * push;
  const uz = (dz / dist) * push;
  a.x += ux;
  a.z += uz;
  b.x -= ux;
  b.z -= uz;
}

function separateCharacters() {
  for (const m of managers) separatePair(player.pos, m.pos);
  for (let i = 0; i < managers.length; i += 1) {
    for (let j = i + 1; j < managers.length; j += 1) separatePair(managers[i].pos, managers[j].pos);
  }
  resolveCollisions(player.pos);
  for (const m of managers) resolveCollisions(m.pos);
  player.group.position.x = player.pos.x;
  player.group.position.z = player.pos.z;
  for (const m of managers) {
    m.group.position.x = m.pos.x;
    m.group.position.z = m.pos.z;
  }
}

/* ---------------- update ---------------- */

function update(dt) {
  updatePrinterGuy(dt);
  updateEater(dt);
  updateBackScene(dt);
  updatePlayer(dt);
  updateManagers(dt);
  separateCharacters();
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

    m.chase = m.activated;

    m.ring.material.opacity = THREE.MathUtils.lerp(m.ring.material.opacity, m.chase ? 0.75 : 0, 0.12);

    if (m.chase) {
      if (m.speaking > 0) {
        m.speaking = Math.max(0, m.speaking - dt);
      } else {
        m.speakTimer -= dt;
        if (m.speakTimer <= 0) {
          m.speaking = 2.4;
          m.speakTimer = 5 + Math.random() * 2.5;
        }
      }
    } else {
      m.speaking = 0;
    }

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

    if (m.chase && distToPlayer < CONFIG.catchRadius && player.invuln <= 0) {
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

  manager.pos.x -= (dx / len) * 2.2;
  manager.pos.z -= (dz / len) * 2.2;
  resolveCollisions(manager.pos);

  if (state.livesLeft <= 0) endRun(true);
  needsHudSync = true;
}

function playHitFlash() {
  const flash = document.getElementById('hitFlash');
  if (flash) flash.animate([{ opacity: 0.5 }, { opacity: 0 }], { duration: 340, easing: 'ease-out' });
}

function updateMugs(dt) {
  for (const m of mugs) {
    m.age += dt;
    if (m.group.scale.x < 1) m.group.scale.setScalar(Math.min(1, m.group.scale.x + dt * 4));
    m.group.position.y = Math.sin(m.age * 2.2) * 0.08;
    m.group.rotation.y += dt * 1.4;
    m.ring.scale.setScalar(1 + Math.sin(m.age * 3) * 0.12);

    const d = Math.hypot(player.pos.x - m.group.position.x, player.pos.z - m.group.position.z);
    if (d < 1.05) {
      popRing(new THREE.Vector3(m.group.position.x, 0, m.group.position.z));
      state.collected += 1;
      state.score += CONFIG.scorePerMug;
      sfx.collect();
      const spot = findMugSpot(m);
      placeMug(m, spot.x, spot.z);
      needsHudSync = true;
      if (state.collected === CONFIG.secondBossAt) activateSecondBoss();
    }
  }
}

function activateSecondBoss() {
  const boss = managers.find((m) => m.role === 'second');
  if (!boss || boss.activated) return;
  boss.activated = true;
  boss.speaking = 3.4;
  boss.speakTimer = 6;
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

/* ---------------- speech bubbles ---------------- */

const bubbleAnchor = new THREE.Vector3();

function placeBubble(bubble, worldX, worldY, worldZ) {
  bubbleAnchor.set(worldX, worldY, worldZ).project(camera);
  const x = (bubbleAnchor.x * 0.5 + 0.5) * window.innerWidth;
  const y = (-bubbleAnchor.y * 0.5 + 0.5) * window.innerHeight;
  if (bubbleAnchor.z > 1 || x < 0 || x > window.innerWidth || y < 0 || y > window.innerHeight) {
    bubble.classList.remove('show');
    return;
  }
  bubble.style.left = `${x}px`;
  bubble.style.top = `${y}px`;
  bubble.classList.add('show');
}

function updateBubbles() {
  const active = state.mode === 'playing' && !state.paused;
  for (const m of managers) {
    if (!active || !m.chase || m.speaking <= 0) {
      m.bubble.classList.remove('show');
      continue;
    }
    placeBubble(m.bubble, m.pos.x, 2.75, m.pos.z);
  }

  const eaterActive = state.mode === 'menu' || active;
  const eb = eater.bubble;
  if (eb) {
    if (!eaterActive || eater.bubbleTime <= 0) eb.classList.remove('show');
    else placeBubble(eb, eater.pos.x, 2.3, eater.pos.z);
  }

  for (const speaker of [backScene.sitter, backScene.boss]) {
    if (!speaker) continue;
    if (!active || speaker.sayTime <= 0 || !speaker.group.visible) {
      speaker.bubble.classList.remove('show');
      continue;
    }
    placeBubble(speaker.bubble, speaker.group.position.x, speaker.anchorY, speaker.group.position.z);
  }
}

/* ---------------- HUD ---------------- */

function updateHud() {
  if (needsHudSync) {
    dom.mugCount.textContent = String(state.collected);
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

function crunch(volume) {
  const ctx = ensureAudio();
  if (!ctx || audio.muted) return;
  const duration = 0.09;
  const len = Math.max(1, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 900 + Math.random() * 700;
  const gain = ctx.createGain();
  const now = ctx.currentTime;
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start(now);
}

const sfx = {
  collect() {
    tone(880, 0.1, 'sine', 0.06);
    setTimeout(() => tone(1320, 0.16, 'sine', 0.055), 70);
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
  printerError() {
    tone(190, 0.15, 'square', 0.1);
    setTimeout(() => tone(150, 0.16, 'square', 0.11), 170);
    setTimeout(() => tone(110, 0.32, 'sawtooth', 0.12, 78), 340);
    setTimeout(() => tone(2300, 0.55, 'sawtooth', 0.05, 720), 120);
  },
  chew() {
    crunch(0.05);
    setTimeout(() => crunch(0.04), 120 + Math.random() * 40);
    setTimeout(() => crunch(0.045), 250 + Math.random() * 50);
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

async function fetchScoreDocs() {
  const { getDocs, query, orderBy, limit, scores } = await loadScoresApi();
  const snapshot = await getDocs(query(scores, orderBy('score', 'desc'), limit(200)));
  return snapshot.docs;
}

async function fetchScores() {
  return (await fetchScoreDocs()).map((doc) => doc.data());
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
    mugs.textContent = `${entry.mugs} mugs`;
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

async function saveScore() {
  if (state.resultSaved || state.saving || !state.playerName) return;
  state.saving = true;
  dom.saveBtn.disabled = true;
  dom.saveBtn.textContent = 'Saving…';
  try {
    const { addDoc, updateDoc, serverTimestamp, scores } = await loadScoresApi();
    const nameKey = state.playerName.trim().toLowerCase();
    const docs = await fetchScoreDocs();
    const existing = docs.find((doc) => String(doc.data().name || '').trim().toLowerCase() === nameKey);
    if (existing && existing.data().score >= state.score) {
      state.resultSaved = true;
      dom.saveBtn.textContent = 'Saved';
      setSaveNote(`You already have ${existing.data().score} on the board — the higher score stays.`, 'ok');
    } else if (existing) {
      await updateDoc(existing.ref, {
        name: existing.data().name,
        score: state.score,
        mugs: state.collected,
      });
      state.resultSaved = true;
      dom.saveBtn.textContent = 'Saved';
      setSaveNote(`Saved — best score is now ${state.score}.`, 'ok');
    } else {
      await addDoc(scores, {
        name: state.playerName,
        score: state.score,
        mugs: state.collected,
        createdAt: serverTimestamp(),
      });
      state.resultSaved = true;
      dom.saveBtn.textContent = 'Saved';
      setSaveNote(`Saved as ${state.playerName}. You are on the leaderboard.`, 'ok');
    }
    await loadScores();
  } catch (error) {
    const code = typeof error?.code === 'string' ? error.code : 'default';
    console.warn('coffee-run: score save failed', code);
    setSaveNote(FAIL_MESSAGES[code] || FAIL_MESSAGES.default, 'error');
    dom.saveBtn.disabled = false;
    dom.saveBtn.textContent = 'Save score';
  } finally {
    state.saving = false;
  }
}

dom.saveBtn.addEventListener('click', saveScore);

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
  managers.forEach((m) => {
    m.bubble.textContent = m.role === 'first' ? `اه ${state.playerName}` : 'مو صعب';
    m.bubble.classList.remove('show');
  });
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

  state.score = state.collected * CONFIG.scorePerMug + state.livesLeft * CONFIG.scorePerLife;

  dom.overTitle.textContent = caught ? 'You’ve been fired' : 'Shift complete';
  dom.overEyebrow.textContent = caught ? 'Caught three times' : 'The clock ran out';
  dom.finalScore.textContent = String(state.score);
  dom.finalMugs.textContent = String(state.collected);
  dom.finalLives.textContent = String(state.livesLeft);

  state.resultSaved = false;
  state.saving = false;
  dom.saveBtn.disabled = false;
  dom.saveBtn.textContent = 'Save score';
  dom.saveNote.textContent = `Playing as ${state.playerName}. Save your score to the leaderboard.`;
  dom.saveNote.className = 'field-note';

  showScreen('over');
  dom.hud.hidden = true;
  sfx.end(!caught);
  loadScores();
}

function readMenuName() {
  const name = dom.menuNameInput.value.trim().replace(/\s+/g, ' ');
  return name.length >= 1 && name.length <= 16 ? name : null;
}

function startFromMenu() {
  const name = readMenuName();
  if (!name) {
    dom.menuNote.textContent = 'Enter your name first (1–16 characters). اكتب اسمك بالعربي.';
    dom.menuNote.className = 'field-note error';
    dom.menuNameInput.focus();
    return;
  }
  if (!/[\u0600-\u06ff]/.test(name)) {
    dom.menuNote.textContent = 'Please write your name in Arabic letters — اكتب اسمك بالحروف العربية.';
    dom.menuNote.className = 'field-note error';
    dom.menuNameInput.focus();
    return;
  }
  dom.menuNote.textContent = 'The boss will call you by it — write it in Arabic. اكتب اسمك بالعربي.';
  dom.menuNote.className = 'field-note';
  state.playerName = name;
  localStorage.setItem('coffeeRunName', name);
  startRun();
}

dom.startBtn.addEventListener('click', startFromMenu);
dom.menuNameInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') startFromMenu();
});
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
dom.menuNameInput.value = localStorage.getItem('coffeeRunName') || '';
loadScores();

// expose for smoke tests
window.__coffeeRun = { state, CONFIG, startRun, endRun, mugs, managers, player, keys, joystick, employee, camera, updateEmployee, printerWorker, triggerPrinterMishap, eater, updateEater, backScene, updateBackScene, resetBackScene };

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  if (state.mode === 'playing' && !state.paused) {
    update(dt);
    updateCamera(dt, 'game');
    updateEmployee(dt);
  } else if (state.mode === 'menu') {
    updateCamera(dt, 'menu');
    updateEffects(dt);
    updateEmployee(dt);
    updateEater(dt);
  }
  updateBubbles();
  renderer.render(scene, camera);
}
updateCamera(0, 'menu');
animate();
