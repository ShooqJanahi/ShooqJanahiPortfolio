import * as THREE from './vendor/three.module.js';

// Office footprint is built 1.35x the reference plan so rooms and furniture feel big in play.
// Only XZ grows; heights and characters stay human-scale.
const K = 1.35;

const CONFIG = {
  shiftSeconds: 120,
  lives: 3,
  playerSpeed: 4.3 * K,
  dashSpeed: 9.5 * K,
  dashTime: 0.2,
  dashCooldown: 2.2,
  shootCooldown: 0.22,
  ballSpeed: 24 * K,
  ballLife: 0.8,
  npcCap: 7,
  spawnEvery: [2.2, 4.0],
  rushFirst: 26,
  rushEvery: [32, 44],
  rushCount: 5,
  rushDuration: 18,
  hitInvuln: 1.6,
};

/* ---------------- dom ---------------- */

const dom = {
  canvas: document.getElementById('scene'),
  bubbles: document.getElementById('bubbles'),
  popups: document.getElementById('popups'),
  crosshair: document.getElementById('crosshair'),
  hud: document.getElementById('hud'),
  score: document.getElementById('score'),
  lives: document.getElementById('lives'),
  timeLeft: document.getElementById('timeLeft'),
  timerFill: document.getElementById('timerFill'),
  rushBanner: document.getElementById('rushBanner'),
  toast: document.getElementById('toast'),
  muteBtn: document.getElementById('muteBtn'),
  menu: document.getElementById('menu'),
  over: document.getElementById('over'),
  pause: document.getElementById('pause'),
  overEyebrow: document.getElementById('overEyebrow'),
  overTitle: document.getElementById('overTitle'),
  finalScore: document.getElementById('finalScore'),
  finalTags: document.getElementById('finalTags'),
  finalLives: document.getElementById('finalLives'),
  menuNameInput: document.getElementById('menuNameInput'),
  menuNote: document.getElementById('menuNote'),
  bestScore: document.getElementById('bestScore'),
  startBtn: document.getElementById('startBtn'),
  againBtn: document.getElementById('againBtn'),
  menuBtn: document.getElementById('menuBtn'),
  resumeBtn: document.getElementById('resumeBtn'),
  quitBtn: document.getElementById('quitBtn'),
  hitFlash: document.getElementById('hitFlash'),
  shootHint: document.getElementById('shootHint'),
  topScores: document.getElementById('topScores'),
  endScores: document.getElementById('endScores'),
  refreshTop: document.getElementById('refreshTop'),
  saveBtn: document.getElementById('saveBtn'),
  saveNote: document.getElementById('saveNote'),
};

/* ---------------- renderer / scene ---------------- */

const renderer = new THREE.WebGLRenderer({ canvas: dom.canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b0f15);
scene.fog = new THREE.Fog(0x0b0f15, 20 * K, 44 * K);

const camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.1, 120);
camera.position.set(2 * K, 12 * K, 14 * K);

scene.add(new THREE.HemisphereLight(0xdfe9ff, 0x3a3325, 1.05));
const sun = new THREE.DirectionalLight(0xfff1dc, 1.9);
sun.position.set(12 * K, 24 * K, 8 * K);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -28 * K;
sun.shadow.camera.right = 28 * K;
sun.shadow.camera.top = 28 * K;
sun.shadow.camera.bottom = -28 * K;
sun.shadow.camera.far = 60 * K;
scene.add(sun);
const fill = new THREE.DirectionalLight(0x88a5ff, 0.35);
fill.position.set(-14, 16, -12);
scene.add(fill);

/* ---------------- materials & textures ---------------- */

function makeCarpetTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#39404d';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 4200; i++) {
    const shade = 46 + Math.random() * 22;
    ctx.fillStyle = `rgba(${shade + 10},${shade + 16},${shade + 28},0.35)`;
    ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
  }
  ctx.strokeStyle = 'rgba(20,24,32,0.35)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= size; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10 * K, 8 * K);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const mat = {
  wall: new THREE.MeshStandardMaterial({ color: 0x8f93a1, roughness: 0.92 }),
  wallTrim: new THREE.MeshStandardMaterial({ color: 0x5c6270, roughness: 0.8 }),
  glass: new THREE.MeshStandardMaterial({ color: 0x9fd6e8, transparent: true, opacity: 0.22, roughness: 0.1, metalness: 0.1, side: THREE.DoubleSide }),
  desk: new THREE.MeshStandardMaterial({ color: 0x97714a, roughness: 0.8 }),
  deskEdge: new THREE.MeshStandardMaterial({ color: 0x6e5236, roughness: 0.85 }),
  metal: new THREE.MeshStandardMaterial({ color: 0x7b8492, roughness: 0.4, metalness: 0.5 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x20242d, roughness: 0.85 }),
  white: new THREE.MeshStandardMaterial({ color: 0xe9e6dc, roughness: 0.8 }),
  paper: new THREE.MeshStandardMaterial({ color: 0xf3f0e6, roughness: 0.95 }),
  screen: new THREE.MeshStandardMaterial({ color: 0x1b3346, roughness: 0.3, emissive: 0x1c3f5e, emissiveIntensity: 0.35 }),
  pot: new THREE.MeshStandardMaterial({ color: 0x8a4f36, roughness: 0.9 }),
  plant: new THREE.MeshStandardMaterial({ color: 0x3f7a4e, roughness: 0.9 }),
  leather: new THREE.MeshStandardMaterial({ color: 0x1b1c21, roughness: 0.55 }),
  chairWood: new THREE.MeshStandardMaterial({ color: 0x6f5a45, roughness: 0.85 }),
  teddy: new THREE.MeshStandardMaterial({ color: 0x8d7a68, roughness: 1 }),
  bin: new THREE.MeshStandardMaterial({ color: 0x157a5b, roughness: 0.8 }),
  mug: new THREE.MeshStandardMaterial({ color: 0xd9d4c8, roughness: 0.6 }),
  coffee: new THREE.MeshStandardMaterial({ color: 0x4a2c1a, roughness: 0.4 }),
  door: new THREE.MeshStandardMaterial({ color: 0x9a7650, roughness: 0.7 }),
  handle: new THREE.MeshStandardMaterial({ color: 0xc9a86b, roughness: 0.3, metalness: 0.7 }),
  blaster: new THREE.MeshStandardMaterial({ color: 0x2f6fd0, roughness: 0.5 }),
  blasterOrange: new THREE.MeshStandardMaterial({ color: 0xf08a2e, roughness: 0.5 }),
  foam: new THREE.MeshStandardMaterial({ color: 0xffb347, roughness: 0.6, emissive: 0x6b3d00, emissiveIntensity: 0.4 }),
};

const colliders = [];

function addCollider(minX, maxX, minZ, maxZ) {
  colliders.push({ minX, maxX, minZ, maxZ });
}

function box(w, h, d, x, y, z, material, opts = {}) {
  w *= K;
  d *= K;
  x *= K;
  z *= K;
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = opts.shadow !== false;
  mesh.receiveShadow = true;
  scene.add(mesh);
  if (opts.collide) addCollider(x - w / 2, x + w / 2, z - d / 2, z + d / 2);
  return mesh;
}

function wallSeg(x1, z1, x2, z2, material = mat.wall, height = 2.9, thickness = 0.22) {
  const w = Math.max(thickness, Math.abs(x2 - x1));
  const d = Math.max(thickness, Math.abs(z2 - z1));
  const cx = (x1 + x2) / 2;
  const cz = (z1 + z2) / 2;
  box(w, height, d, cx, height / 2, cz, material, { collide: true, shadow: material !== mat.glass });
}

/* ---------------- doors ---------------- */

const doors = [];

function makeDoor({ x, z, width, hinge, swing, axis = 'z', glass = false }) {
  x *= K;
  z *= K;
  width *= K;
  const hingeGroup = new THREE.Group();
  let leafGeo;
  let leafPos;
  let knobPos;
  let collider;
  if (axis === 'z') {
    hingeGroup.position.set(x, 0, z + hinge * (width / 2));
    leafGeo = new THREE.BoxGeometry(0.09, 2.15, width);
    leafPos = [0, 1.12, (-hinge * width) / 2];
    knobPos = [0.1, 1.1, -hinge * (width - 0.24)];
    collider = { minX: x - 0.14, maxX: x + 0.14, minZ: z - width / 2, maxZ: z + width / 2 };
  } else {
    hingeGroup.position.set(x + hinge * (width / 2), 0, z);
    leafGeo = new THREE.BoxGeometry(width, 2.15, 0.09);
    leafPos = [(-hinge * width) / 2, 1.12, 0];
    knobPos = [-hinge * (width - 0.24), 1.1, 0.1];
    collider = { minX: x - width / 2, maxX: x + width / 2, minZ: z - 0.14, maxZ: z + 0.14 };
  }
  scene.add(hingeGroup);

  const leaf = new THREE.Mesh(leafGeo, glass ? mat.glass : mat.door);
  leaf.position.set(...leafPos);
  leaf.castShadow = true;
  hingeGroup.add(leaf);

  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), mat.handle);
  knob.position.set(...knobPos);
  hingeGroup.add(knob);

  const door = {
    hingeGroup,
    x,
    z,
    width,
    swing,
    angle: 0,
    target: 0,
    open: false,
    closeTimer: 0,
    collider,
    center: new THREE.Vector2(x, z),
  };
  doors.push(door);
  return door;
}

function doorBlocks(door) {
  return Math.abs(door.angle) < 0.45;
}

function updateDoors(dt) {
  const actors = [player.pos, ...npcs.map((n) => n.pos), bossPos, grumpPos];
  for (const door of doors) {
    let near = false;
    for (const p of actors) {
      if (Math.hypot(p.x - door.x, p.z - door.z) < 1.15) { near = true; break; }
    }
    if (near && !door.open) {
      door.open = true;
      door.target = door.swing;
      door.closeTimer = 2.4;
      sfx.door();
    }
    if (door.open) {
      if (near) door.closeTimer = 2.4;
      else {
        door.closeTimer -= dt;
        if (door.closeTimer <= 0) {
          door.open = false;
          door.target = 0;
        }
      }
    }
    const k = 1 - Math.exp(-9 * dt);
    door.angle += (door.target - door.angle) * k;
    door.hingeGroup.rotation.y = door.angle;
  }
}

/* ---------------- office layout ---------------- */

const labRegistry = [];

function makeFloorLabel(text, x, z, scale = 1, color = '#e8a33d') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 512, 160);
  ctx.font = '700 84px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.72;
  ctx.fillText(text, 256, 84);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const plane = new THREE.Mesh(
    new THREE.PlaneGeometry(4.4 * scale * K, 1.4 * scale * K),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }),
  );
  plane.rotation.x = -Math.PI / 2;
  plane.position.set(x * K, 0.02, z * K);
  scene.add(plane);
  labRegistry.push(plane);
}

function buildOffice() {
  const carpet = new THREE.MeshStandardMaterial({ map: makeCarpetTexture(), roughness: 0.96 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(34 * K, 32 * K), carpet);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(9 * K, 0, 1 * K);
  floor.receiveShadow = true;
  scene.add(floor);

  const sidewalk = new THREE.Mesh(new THREE.PlaneGeometry(10 * K, 4 * K), new THREE.MeshStandardMaterial({ color: 0x2c313b, roughness: 1 }));
  sidewalk.rotation.x = -Math.PI / 2;
  sidewalk.position.set(7.5 * K, 0.005, 12 * K);
  scene.add(sidewalk);

  // ---- outer shell: one huge open-plan floor (18 x 18 m reference) ----
  wallSeg(0, -8, 18, -8);
  wallSeg(18, -8, 18, 10);
  wallSeg(18, 10, 8.5, 10);
  wallSeg(6.5, 10, 0, 10);
  wallSeg(0, 10, 0, -8);

  // ---- west wing: conference / service desk / prayer / pantry / store ----
  wallSeg(4.4, -8, 4.4, -5.1);
  wallSeg(4.4, -4.1, 4.4, -1.5);
  wallSeg(4.4, -0.5, 4.4, 2.05);
  wallSeg(4.4, 3.05, 4.4, 5.5);
  wallSeg(4.4, 6.5, 4.4, 6.7);
  wallSeg(4.4, 7.7, 4.4, 8.2);
  wallSeg(0, -2.6, 4.4, -2.6);
  wallSeg(0, 1.2, 4.4, 1.2);
  wallSeg(0, 3.4, 4.4, 3.4);
  wallSeg(0, 6.4, 4.4, 6.4);
  wallSeg(0, 8.2, 4.4, 8.2);

  // ---- east wing: six private offices along the east wall ----
  wallSeg(13.6, -8, 13.6, -6.2);
  wallSeg(13.6, -5.2, 13.6, -3.8);
  wallSeg(13.6, -2.8, 13.6, -1.4);
  wallSeg(13.6, -0.4, 13.6, 2.0);
  wallSeg(13.6, 3.0, 13.6, 4.5);
  wallSeg(13.6, 5.5, 13.6, 6.9);
  wallSeg(13.6, 7.9, 13.6, 8.2);
  wallSeg(13.6, -4.8, 18, -4.8);
  wallSeg(13.6, -2.2, 18, -2.2);
  wallSeg(13.6, 0.8, 18, 0.8);
  wallSeg(13.6, 3.3, 18, 3.3);
  wallSeg(13.6, 5.5, 18, 5.5);
  wallSeg(13.6, 8.2, 18, 8.2);

  // ---- office doors ----
  makeDoor({ x: 4.4, z: -4.6, width: 0.95, hinge: 1, swing: -1.5 }); // conference
  makeDoor({ x: 4.4, z: -1.0, width: 0.95, hinge: -1, swing: -1.5 }); // service desk
  makeDoor({ x: 4.4, z: 2.55, width: 0.95, hinge: 1, swing: -1.5 }); // prayer
  makeDoor({ x: 4.4, z: 6.0, width: 0.95, hinge: -1, swing: -1.5 }); // pantry
  makeDoor({ x: 4.4, z: 7.2, width: 0.95, hinge: 1, swing: -1.5 }); // store
  makeDoor({ x: 13.6, z: -5.7, width: 0.95, hinge: 1, swing: 1.5 }); // Ali
  makeDoor({ x: 13.6, z: -3.3, width: 0.95, hinge: -1, swing: 1.5 }); // IT store
  makeDoor({ x: 13.6, z: -0.9, width: 0.95, hinge: 1, swing: 1.5 }); // Adam
  makeDoor({ x: 13.6, z: 2.5, width: 0.95, hinge: -1, swing: 1.5 }); // iPad store
  makeDoor({ x: 13.6, z: 5.0, width: 0.95, hinge: 1, swing: 1.5 }); // board store
  makeDoor({ x: 13.6, z: 7.4, width: 0.95, hinge: -1, swing: 1.5 }); // Fatema store

  // ---- double entrance doors (always open, no collision) ----
  for (const [hx, dir, rot] of [[6.5, 1, -1.2], [8.5, -1, 1.2]]) {
    const hinge = new THREE.Group();
    hinge.position.set(hx * K, 0, 10 * K);
    hinge.rotation.y = rot;
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.95 * K, 2.2, 0.08), mat.glass);
    leaf.position.set(dir * 0.475 * K, 1.12, 0);
    leaf.castShadow = true;
    hinge.add(leaf);
    scene.add(hinge);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.3, 0.1), mat.metal);
    frame.position.set(hx * K, 1.15, 10 * K);
    scene.add(frame);
  }
  box(2.1, 0.16, 0.16, 7.5, 2.34, 10, mat.metal);
  box(2.0, 0.03, 1.2, 7.5, 0.02, 10.75, new THREE.MeshStandardMaterial({ color: 0x2f3a4a, roughness: 1 }));

  // ---- labels ----
  makeFloorLabel('EUS', 9.0, 2.4, 0.8);
  makeFloorLabel('Pantry', 3.4, 4.3, 0.26, '#9fb4d8');
  makeFloorLabel('Conference', 2.2, -7.1, 0.34, '#8fdcc0');
  makeFloorLabel('Service desk', 2.2, -1.65, 0.26, '#9fb4d8');
  makeFloorLabel('Prayer', 3.5, 1.6, 0.16, '#9fb4d8');
  makeFloorLabel('Store', 2.3, 6.9, 0.2, '#9fb4d8');
  makeFloorLabel('Ali', 16.0, -7.3, 0.2);
  makeFloorLabel('IT store', 16.0, -4.3, 0.18, '#9fb4d8');
  makeFloorLabel('Adam', 16.0, -1.9, 0.2);
  makeFloorLabel('iPad store', 16.0, 1.2, 0.16, '#9fb4d8');
  makeFloorLabel('Board store', 15.8, 3.7, 0.15, '#9fb4d8');
  makeFloorLabel('Fatema store', 15.6, 6.0, 0.14, '#9fb4d8');
  makeFloorLabel('Quiet zone', 12.4, 7.85, 0.18, '#9fb4d8');

  buildFurniture();
}

// black padded office chair; face = sitter direction, yaw rotates the whole chair
function workChair(x, z, face = 1, yaw = 0) {
  const g = new THREE.Group();
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.08, 0.46), mat.dark);
  seat.position.y = 0.45;
  seat.castShadow = true;
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.52, 0.07), mat.dark);
  back.position.set(0, 0.73, -face * 0.21);
  back.castShadow = true;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.4, 8), mat.metal);
  stem.position.y = 0.22;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.04, 12), mat.dark);
  base.position.y = 0.03;
  g.add(seat, back, stem, base);
  g.position.set(x * K, 0, z * K);
  g.scale.set(K, 1, K);
  g.rotation.y = yaw;
  scene.add(g);
}

function officeDesk(x, z, yaw, opts = {}) {
  const g = new THREE.Group();
  g.position.set(x * K, 0, z * K);
  g.rotation.y = yaw;
  g.scale.set(K, 1, K);
  const add = (w, h, d, px, py, pz, material, shadow = true) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    m.position.set(px, py, pz);
    m.castShadow = shadow;
    m.receiveShadow = true;
    g.add(m);
    return m;
  };
  add(1.4, 0.06, 0.7, 0, 0.72, 0, mat.desk);
  add(1.3, 0.02, 0.6, 0, 0.755, 0, mat.deskEdge, false);
  for (const [lx, lz] of [[-0.64, -0.28], [0.64, -0.28], [-0.64, 0.28], [0.64, 0.28]]) {
    add(0.06, 0.69, 0.06, lx, 0.345, lz, mat.metal);
  }
  add(0.58, 0.36, 0.05, 0, 0.97, -0.2, mat.dark);
  add(0.52, 0.3, 0.02, 0, 0.97, -0.17, mat.screen, false);
  add(0.16, 0.05, 0.12, 0, 0.77, -0.2, mat.dark, false);
  add(0.36, 0.03, 0.13, 0, 0.77, 0.13, mat.dark, false);
  if (opts.papers) add(0.32, 0.02, 0.24, -0.42, 0.765, 0.14, mat.paper, false);
  if (opts.mug !== false) {
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.065, 0.12, 12), mat.mug);
    mug.position.set(-0.5, 0.81, -0.04);
    mug.castShadow = true;
    g.add(mug);
  }
  scene.add(g);
  x *= K;
  z *= K;
  if (Math.abs(Math.sin(yaw)) < 0.5) addCollider(x - 0.72 * K, x + 0.72 * K, z - 0.37 * K, z + 0.37 * K);
  else addCollider(x - 0.37 * K, x + 0.37 * K, z - 0.72 * K, z + 0.72 * K);
}

function rollingChair(x, z, yaw = 0) {
  const g = new THREE.Group();
  const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.07, 14), mat.dark);
  seat.position.y = 0.45;
  seat.castShadow = true;
  g.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.07), mat.dark);
  back.position.set(0, 0.7, 0.23);
  back.castShadow = true;
  g.add(back);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.38, 8), mat.metal);
  stem.position.y = 0.22;
  g.add(stem);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.3, 0.04, 12), mat.dark);
  base.position.y = 0.03;
  g.add(base);
  g.position.set(x * K, 0, z * K);
  g.scale.set(K, 1, K);
  g.rotation.y = yaw;
  scene.add(g);
}

function buildFurniture() {
  // ---- open floor: four shared desk pods beside the central aisle ----
  for (const [cx, cz] of [[6.45, 0.9], [6.45, 4.0], [10.55, 0.9], [10.55, 4.0]]) {
    for (const tx of [-0.55, 0.55]) {
      box(1.05, 0.06, 0.68, cx + tx, 0.72, cz, mat.dark);
      box(0.95, 0.02, 0.58, cx + tx, 0.755, cz, mat.deskEdge, { shadow: false });
      box(0.14, 0.02, 0.1, cx + tx + 0.18, 0.765, cz, mat.paper, { shadow: false });
    }
    for (const lx of [-1.0, 0, 1.0]) {
      for (const lz of [-0.3, 0.3]) box(0.06, 0.69, 0.06, cx + lx, 0.345, cz + lz, mat.deskEdge);
    }
    addCollider((cx - 1.0) * K, (cx + 1.0) * K, (cz - 0.7) * K, (cz + 0.7) * K);
    workChair(cx - 0.5, cz - 0.95, 1);
    workChair(cx + 0.5, cz - 0.95, 1);
    workChair(cx - 0.5, cz + 0.95, -1);
    workChair(cx + 0.5, cz + 0.95, -1);
  }

  // ---- shared tables along the north wall ----
  for (const cx of [6.2, 11.4]) {
    box(3.4, 0.06, 0.8, cx, 0.72, -7.15, mat.desk);
    box(3.3, 0.02, 0.7, cx, 0.755, -7.15, mat.deskEdge, { shadow: false });
    for (const lx of [-1.6, 0, 1.6]) {
      for (const lz of [-0.34, 0.34]) box(0.06, 0.69, 0.06, cx + lx, 0.345, -7.15 + lz, mat.deskEdge);
    }
    addCollider((cx - 1.7) * K, (cx + 1.7) * K, -7.55 * K, -6.75 * K);
    for (let i = 0; i < 3; i++) {
      workChair(cx - 1.1 + i * 1.1, -6.4, -1);
      box(0.2, 0.02, 0.14, cx - 1.1 + i * 1.1, 0.765, -7.15, mat.paper, { shadow: false });
    }
  }

  // ---- pantry: counter run, cabinet, fridge, cups ----
  box(0.65, 0.9, 1.6, 0.55, 0.45, 5.4, mat.desk, { collide: true });
  box(0.7, 0.04, 1.66, 0.55, 0.92, 5.4, mat.white, { shadow: false });
  box(0.36, 0.03, 0.3, 0.55, 0.94, 5.1, mat.metal, { shadow: false });
  box(0.04, 0.24, 0.04, 0.55, 1.06, 4.98, mat.metal, { shadow: false });
  box(0.32, 0.42, 0.34, 0.55, 1.15, 5.55, mat.dark);
  box(0.22, 0.26, 0.22, 0.55, 1.07, 5.85, mat.metal);
  box(0.6, 1.8, 0.7, 0.6, 0.9, 3.75, mat.desk, { collide: true });
  box(0.7, 1.8, 0.7, 3.9, 0.9, 3.75, mat.deskEdge, { collide: true });
  for (let i = 0; i < 3; i++) {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.09, 10), mat.mug);
    cup.position.set(0.4 * K, 0.985, (4.9 + i * 0.12) * K);
    cup.castShadow = true;
    scene.add(cup);
  }

  // ---- store room: tall shelf ----
  box(0.5, 1.85, 1.2, 0.55, 0.92, 7.25, mat.deskEdge, { collide: true });
  box(0.3, 0.2, 0.26, 0.5, 1.95, 6.9, mat.paper);
  box(0.26, 0.16, 0.3, 0.52, 1.93, 7.6, mat.dark);

  // ---- conference: long table, six chairs, whiteboard, credenza ----
  box(2.6, 0.06, 1.1, 2.2, 0.72, -5.4, mat.desk, { collide: true });
  box(2.5, 0.02, 1.0, 2.2, 0.755, -5.4, mat.deskEdge, { shadow: false });
  for (const [ox, oz] of [[-1.2, -0.45], [1.2, -0.45], [-1.2, 0.45], [1.2, 0.45]]) {
    box(0.06, 0.69, 0.06, 2.2 + ox, 0.345, -5.4 + oz, mat.deskEdge);
  }
  for (const cx of [1.35, 2.2, 3.05]) {
    workChair(cx, -6.35, 1);
    workChair(cx, -4.45, -1);
  }
  box(0.06, 1.3, 2.4, 0.12, 1.5, -5.4, mat.white);
  box(0.14, 0.05, 2.3, 0.2, 0.82, -5.4, mat.metal, { shadow: false });
  box(0.42, 0.55, 1.5, 4.05, 0.28, -3.3, mat.deskEdge, { collide: true });
  const pitcher = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.2, 12), mat.white);
  pitcher.position.set(4.05 * K, 0.66, -3.3 * K);
  pitcher.castShadow = true;
  scene.add(pitcher);

  // ---- service desk office ----
  officeDesk(2.2, -2.15, 0);
  workChair(2.2, -1.45, -1);
  for (const tx of [-0.6, 0.6]) {
    box(1.15, 0.06, 0.7, 2.2 + tx, 0.72, 0.2, mat.desk);
    box(1.05, 0.02, 0.6, 2.2 + tx, 0.755, 0.2, mat.deskEdge, { shadow: false });
  }
  addCollider(1.0 * K, 3.4 * K, -0.15 * K, 0.55 * K);
  workChair(1.6, 0.85, -1);
  workChair(2.8, 0.85, -1);
  box(0.24, 0.02, 0.18, 1.9, 0.765, 0.05, mat.paper, { shadow: false });
  box(0.42, 1.85, 0.9, 0.35, 0.92, 0.35, mat.deskEdge, { collide: true });
  box(0.24, 0.3, 0.22, 0.4, 1.98, 0.25, mat.white, { shadow: false });
  box(0.3, 0.22, 0.26, 0.4, 1.96, 0.7, mat.dark, { shadow: false });
  const bin1 = new THREE.Mesh(new THREE.CylinderGeometry(0.17 * K, 0.15 * K, 0.44, 12), mat.bin);
  bin1.position.set(3.95 * K, 0.22, 0.95 * K);
  bin1.castShadow = true;
  scene.add(bin1);

  // ---- prayer room ----
  const prayerRug = new THREE.Mesh(
    new THREE.BoxGeometry(1.0 * K, 0.02, 1.4 * K),
    new THREE.MeshStandardMaterial({ color: 0x2f6b60, roughness: 1 }),
  );
  prayerRug.position.set(2.2 * K, 0.012, 2.3 * K);
  prayerRug.receiveShadow = true;
  scene.add(prayerRug);
  box(0.3, 0.5, 0.9, 0.4, 0.25, 2.3, mat.deskEdge, { collide: true });
  box(0.22, 0.04, 0.18, 0.4, 0.52, 2.0, mat.white, { shadow: false });

  // ---- Ali office ----
  officeDesk(17.2, -6.3, -Math.PI / 2);
  workChair(16.45, -6.3, 1, Math.PI / 2);
  box(0.4, 0.55, 0.5, 13.9, 0.28, -5.4, mat.deskEdge, { collide: true });
  rollingChair(16.5, -5.3, 0.4);

  // ---- IT store ----
  box(0.5, 1.8, 1.5, 17.55, 0.9, -3.5, mat.deskEdge, { collide: true });
  for (let lvl = 0; lvl < 3; lvl++) box(0.42, 0.04, 1.4, 17.55, 0.42 + lvl * 0.6, -3.5, mat.dark, { shadow: false });
  box(0.3, 0.26, 0.3, 17.5, 0.56, -3.9, mat.paper, { shadow: false });
  box(0.26, 0.2, 0.24, 17.5, 1.14, -3.1, mat.dark, { shadow: false });

  // ---- Adam office ----
  officeDesk(17.2, -0.7, -Math.PI / 2);
  workChair(16.45, -0.7, 1, Math.PI / 2);
  box(0.4, 0.55, 0.5, 13.9, 0.28, -1.8, mat.deskEdge, { collide: true });

  // ---- iPad store ----
  box(0.5, 1.75, 1.6, 17.55, 0.87, 2.05, mat.deskEdge, { collide: true });
  for (const lvl of [0.6, 1.2]) box(0.42, 0.04, 1.5, 17.55, lvl, 2.05, mat.dark, { shadow: false });
  for (let k = 0; k < 5; k++) box(0.3, 0.022, 0.22, 17.5, 0.64 + k * 0.026, 1.6, mat.screen, { shadow: false });
  for (let k = 0; k < 4; k++) box(0.3, 0.022, 0.22, 17.5, 1.25 + k * 0.026, 2.45, mat.screen, { shadow: false });
  box(0.44, 0.3, 0.38, 17.48, 1.92, 1.55, mat.white);
  box(0.44, 0.3, 0.38, 17.48, 1.92, 2.55, mat.white);
  box(0.36, 0.03, 0.28, 17.48, 2.08, 1.55, mat.paper, { shadow: false });

  // ---- board store: huge whiteboard on the east wall ----
  box(0.06, 1.3, 1.9, 17.92, 1.5, 4.4, mat.white);
  box(0.16, 0.05, 1.85, 17.86, 0.85, 4.4, mat.metal, { shadow: false });
  const leaner = box(0.08, 1.4, 0.8, 17.74, 0.72, 4.65, mat.white, { shadow: false });
  leaner.rotation.z = -0.12;
  for (let i = 0; i < 3; i++) {
    const marker = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.13, 8), mat.dark);
    marker.position.set(17.82 * K, 0.9, (3.9 + i * 0.18) * K);
    scene.add(marker);
  }

  // ---- Fatema store: IT equipment ----
  box(0.5, 1.85, 1.8, 17.55, 0.92, 6.9, mat.deskEdge, { collide: true });
  for (let lvl = 0; lvl < 3; lvl++) {
    for (let i = 0; i < 3; i++) {
      box(0.36, 0.24, 0.3, 17.5, 0.42 + lvl * 0.6, 6.3 + i * 0.5, i % 2 ? mat.dark : mat.paper, { shadow: false });
    }
  }
  box(0.7, 0.4, 0.5, 14.4, 0.2, 7.6, mat.paper);
  box(0.5, 0.3, 0.4, 14.9, 0.15, 7.1, mat.deskEdge);

  // ---- quiet zone rug, cooler, bins, plants ----
  const quiet = new THREE.Mesh(
    new THREE.CircleGeometry(0.9 * K, 30),
    new THREE.MeshStandardMaterial({ color: 0x4b4358, roughness: 1 }),
  );
  quiet.rotation.x = -Math.PI / 2;
  quiet.position.set(12.4 * K, 0.015, 6.55 * K);
  quiet.receiveShadow = true;
  scene.add(quiet);

  box(0.56, 0.95, 0.56, 13.1, 0.47, 8.9, mat.white, { collide: true });
  box(0.4, 0.5, 0.4, 13.1, 1.45, 8.9, new THREE.MeshStandardMaterial({ color: 0x7fb7dc, roughness: 0.2 }));

  const bin2 = new THREE.Mesh(new THREE.CylinderGeometry(0.17 * K, 0.15 * K, 0.44, 12), mat.bin);
  bin2.position.set(9.0 * K, 0.22, 9.4 * K);
  bin2.castShadow = true;
  scene.add(bin2);

  for (const [px, pz] of [[4.75, 9.5], [13.25, 9.5]]) {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.26 * K, 0.22 * K, 0.4, 12), mat.pot);
    pot.position.set(px * K, 0.2, pz * K);
    pot.castShadow = true;
    scene.add(pot);
    const foliage = new THREE.Mesh(new THREE.IcosahedronGeometry(0.48 * K, 0), mat.plant);
    foliage.position.set(px * K, 0.78, pz * K);
    foliage.scale.set(1, 1.25, 1);
    foliage.castShadow = true;
    scene.add(foliage);
  }
}

/* ---------------- characters ---------------- */

const EMPTY_UP = new THREE.Vector3(0, 1, 0);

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

/* ---------------- sfx (tiny synth) ---------------- */

const AudioCtx = window.AudioContext || window.webkitAudioContext;
let audioCtx = null;
let audioMuted = localStorage.getItem('srpMuted') === '1';

function audio() {
  if (!audioCtx) audioCtx = new AudioCtx();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

function tone({ freq = 440, to = freq, dur = 0.12, type = 'square', vol = 0.05, delay = 0 }) {
  if (audioMuted) return;
  const ctx = audio();
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  osc.frequency.exponentialRampToValueAtTime(Math.max(30, to), t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst({ dur = 0.2, vol = 0.08, cutoff = 1200, delay = 0 }) {
  if (audioMuted) return;
  const ctx = audio();
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = cutoff;
  const gain = ctx.createGain();
  gain.gain.value = vol;
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(t0);
}

const sfx = {
  shoot() { tone({ freq: 720, to: 300, dur: 0.08, type: 'square', vol: 0.035 }); },
  hit() { tone({ freq: 180, to: 70, dur: 0.12, type: 'sine', vol: 0.12 }); noiseBurst({ dur: 0.09, vol: 0.05, cutoff: 700 }); },
  boing() { tone({ freq: 240, to: 520, dur: 0.16, type: 'triangle', vol: 0.07 }); },
  door() { noiseBurst({ dur: 0.16, vol: 0.03, cutoff: 900 }); tone({ freq: 210, to: 160, dur: 0.12, type: 'triangle', vol: 0.02 }); },
  shotPlayer() { tone({ freq: 260, to: 90, dur: 0.2, type: 'sawtooth', vol: 0.09 }); },
  rush() {
    tone({ freq: 620, to: 620, dur: 0.12, type: 'square', vol: 0.05 });
    tone({ freq: 820, to: 820, dur: 0.12, type: 'square', vol: 0.05, delay: 0.16 });
    tone({ freq: 620, to: 620, dur: 0.12, type: 'square', vol: 0.05, delay: 0.32 });
  },
  error() { tone({ freq: 140, to: 130, dur: 0.25, type: 'sawtooth', vol: 0.05 }); },
  mmm() { tone({ freq: 320, to: 250, dur: 0.18, type: 'sine', vol: 0.04 }); },
  throw() { tone({ freq: 420, to: 180, dur: 0.14, type: 'triangle', vol: 0.05 }); },
  tick() { tone({ freq: 900, to: 900, dur: 0.05, type: 'sine', vol: 0.03 }); },
};

/* ---------------- pathing ---------------- */

const NODES = {
  outN: [7.5, 12.4],
  ent: [7.5, 9.1],
  hub: [8.4, 5.6],
  nMid: [8.4, -1.2],
  mMid: [8.4, 2.5],
  nTop: [8.4, -3.2],
  sMid: [8.4, 6.6],
  wConf: [5.0, -4.6],
  wServ: [5.0, -1.0],
  wPray: [5.0, 2.55],
  wKit: [5.0, 6.0],
  wVest: [5.0, 7.2],
  eAli: [13.0, -5.7],
  eIt: [13.0, -3.3],
  eAdam: [13.0, -0.9],
  eIpad: [13.0, 2.5],
  eBoard: [13.0, 5.0],
  eFaten: [13.0, 7.4],
};

// Chains start at the entrance and end at the target room's door node.
const ROUTE = {
  out: ['ent', 'outN'],
  hall: ['ent'],
  central: ['ent', 'hub'],
  conference: ['ent', 'hub', 'nMid', 'nTop', 'wConf'],
  servicedesk: ['ent', 'hub', 'mMid', 'nMid', 'wServ'],
  prayer: ['ent', 'hub', 'mMid', 'wPray'],
  kitchenette: ['ent', 'hub', 'wKit'],
  vestibule: ['ent', 'hub', 'wVest'],
  ali: ['ent', 'hub', 'nMid', 'nTop', 'eAli'],
  itstore: ['ent', 'hub', 'nMid', 'eIt'],
  adam: ['ent', 'hub', 'nMid', 'eAdam'],
  ipadstore: ['ent', 'hub', 'mMid', 'eIpad'],
  boardstore: ['ent', 'hub', 'eBoard'],
  fatenstore: ['ent', 'hub', 'eFaten'],
};

const ROOMS = {
  conference: { minX: 0, maxX: 4.4, minZ: -8, maxZ: -2.6 },
  servicedesk: { minX: 0, maxX: 4.4, minZ: -2.6, maxZ: 1.2 },
  prayer: { minX: 0, maxX: 4.4, minZ: 1.2, maxZ: 3.4 },
  kitchenette: { minX: 0, maxX: 4.4, minZ: 3.4, maxZ: 6.4 },
  vestibule: { minX: 0, maxX: 4.4, minZ: 6.4, maxZ: 8.2 },
  ali: { minX: 13.6, maxX: 18, minZ: -8, maxZ: -4.8 },
  itstore: { minX: 13.6, maxX: 18, minZ: -4.8, maxZ: -2.2 },
  adam: { minX: 13.6, maxX: 18, minZ: -2.2, maxZ: 0.8 },
  ipadstore: { minX: 13.6, maxX: 18, minZ: 0.8, maxZ: 3.3 },
  boardstore: { minX: 13.6, maxX: 18, minZ: 3.3, maxZ: 5.5 },
  fatenstore: { minX: 13.6, maxX: 18, minZ: 5.5, maxZ: 8.2 },
  central: { minX: 4.4, maxX: 13.6, minZ: -8, maxZ: 8.2 },
  hall: { minX: 0, maxX: 18, minZ: 8.2, maxZ: 10 },
  out: { minX: 0, maxX: 18, minZ: 10, maxZ: 14 },
};

function roomAt(pos) {
  for (const [name, r] of Object.entries(ROOMS)) {
    if (pos.x >= r.minX && pos.x <= r.maxX && pos.z >= r.minZ && pos.z <= r.maxZ) return name;
  }
  return 'central';
}

const SPOTS = {
  central: [[7.5, 6.2], [6.6, 2.5], [10.4, 2.5], [8.6, -6.1], [10.4, 6.0], [10.6, 7.3], [6.6, 5.9], [9.9, 7.9]],
  hall: [[7.5, 9.0], [5.8, 8.8], [9.2, 8.8]],
  conference: [[2.2, -3.4], [2.2, -7.2], [0.55, -5.4], [3.85, -5.4]],
  servicedesk: [[2.2, -1.35], [1.6, 0.95], [2.9, 0.95]],
  prayer: [[2.2, 2.3], [3.6, 2.2]],
  kitchenette: [[2.1, 4.25], [2.6, 5.6], [1.6, 3.9]],
  vestibule: [[2.4, 7.2], [3.2, 7.6]],
  ali: [[16.2, -6.3], [16.0, -5.2], [15.2, -6.3]],
  itstore: [[16.4, -3.4], [15.6, -4.1]],
  adam: [[16.2, -0.7], [15.3, -1.6]],
  ipadstore: [[16.3, 2.1], [15.4, 2.9]],
  boardstore: [[16.2, 4.4], [15.5, 5.1]],
  fatenstore: [[16.3, 6.9], [15.5, 7.7]],
};

// Scale the waypoint / room / spot map to the enlarged footprint.
for (const n of Object.values(NODES)) {
  n[0] *= K;
  n[1] *= K;
}
for (const r of Object.values(ROOMS)) {
  r.minX *= K;
  r.maxX *= K;
  r.minZ *= K;
  r.maxZ *= K;
}
for (const list of Object.values(SPOTS)) {
  for (const s of list) {
    s[0] *= K;
    s[1] *= K;
  }
}

function routeInto(room) {
  const keys = ROUTE[room] || [];
  return keys.map((k) => {
    const [x, z] = NODES[k];
    return new THREE.Vector2(x, z);
  });
}

function centralHint(x, z) {
  if (z < -2.6 * K) return NODES.nTop;
  if (z > 4.8 * K) return null;
  if (x < 7.0 * K || x > 9.8 * K) return NODES.mMid;
  return null;
}

/* ---------------- game state ---------------- */

const state = {
  mode: 'menu',
  paused: false,
  playerName: '',
  timeLeft: CONFIG.shiftSeconds,
  lives: CONFIG.lives,
  score: 0,
  tags: 0,
  rushActive: false,
  rushBanner: 0,
  rushTimeLeft: 0,
  spawnTimer: 3,
  rushTimer: CONFIG.rushFirst,
  rushSpawnQueue: [],
  runId: 0,
  shake: 0,
  lastTickSecond: null,
  resultSaved: false,
  saving: false,
};

const player = {
  group: null,
  pos: new THREE.Vector3(7.5 * K, 0, 11.4 * K),
  facing: Math.PI,
  invuln: 0,
  dashTimer: 0,
  dashCooldown: 0,
  walkPhase: 0,
  shootCooldown: 0,
};

let mouseDown = false;
const aimPoint = new THREE.Vector3(7.5 * K, 1, 9.0 * K);
const mouseNdc = new THREE.Vector2(0, 0);

/* ---------------- player ---------------- */

function buildPlayer() {
  player.group = createCharacter({ suit: 0x3f6fd8, tie: 0xe8a33d, skin: 0xe0ac7e, hair: 0x2a1d15 });
  player.group.position.copy(player.pos);
  player.group.rotation.y = player.facing;

  // foam blaster
  const gun = new THREE.Group();
  const bodyMat = mat.blaster;
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.5), bodyMat);
  body.position.set(0, 0, 0.1);
  gun.add(body);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.4, 10), mat.blasterOrange);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.02, 0.42);
  gun.add(barrel);
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.2, 12), mat.dark);
  drum.rotation.x = Math.PI / 2;
  drum.position.set(0, -0.06, 0.04);
  gun.add(drum);
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.18, 0.1), mat.dark);
  grip.position.set(0, -0.14, -0.06);
  gun.add(grip);
  gun.position.set(0.32, 1.06, 0.42);
  player.group.add(gun);
  player.gun = gun;
}

function updatePlayer(dt) {
  const x = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
  const z = (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0);
  let len = Math.hypot(x, z);
  let mx = x;
  let mz = z;
  if (len > 1) { mx /= len; mz /= len; }

  const speed = player.dashTimer > 0 ? CONFIG.dashSpeed : CONFIG.playerSpeed;
  if (player.dashTimer > 0) player.dashTimer -= dt;
  if (player.dashCooldown > 0) player.dashCooldown = Math.max(0, player.dashCooldown - dt);
  if (player.invuln > 0) player.invuln = Math.max(0, player.invuln - dt);
  if (player.shootCooldown > 0) player.shootCooldown = Math.max(0, player.shootCooldown - dt);

  if (len > 0.05) {
    player.pos.x += mx * speed * dt;
    player.pos.z += mz * speed * dt;
    resolveCollisions(player.pos, 0.32);
    player.walkPhase += dt * (speed * 1.7);
  } else {
    player.walkPhase += dt * 2;
  }

  const wantFacing = Math.atan2(aimPoint.x - player.pos.x, aimPoint.z - player.pos.z);
  player.facing = smoothAngle(player.facing, wantFacing, 18, dt);

  const ud = player.group.userData;
  const swing = Math.sin(player.walkPhase) * (len > 0.05 ? 0.7 : 0.05);
  ud.legL.rotation.x = swing;
  ud.legR.rotation.x = -swing;
  ud.armL.rotation.x = -swing * 0.7;
  ud.armR.rotation.x = -0.9 + Math.sin(performance.now() * 0.004) * 0.02;

  const bob = len > 0.05 ? Math.abs(Math.sin(player.walkPhase)) * 0.05 : 0;
  player.group.position.set(player.pos.x, bob, player.pos.z);
  player.group.rotation.y = player.facing;
  player.group.visible = player.invuln <= 0 || Math.floor(player.invuln * 12) % 2 === 0;

  if (mouseDown) tryShoot();
}

function smoothAngle(current, target, speed, dt) {
  const diff = ((target - current + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return current + diff * Math.min(1, speed * dt);
}

/* ---------------- input ---------------- */

const keys = new Set();
const mouseNdcSmooth = new THREE.Vector2();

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
  mouseDown = false;
  if (state.mode === 'playing' && !state.paused) togglePause();
});

window.addEventListener('mousemove', (e) => {
  mouseNdc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
  if (state.mode === 'playing' && !state.paused) {
    dom.crosshair.style.left = `${e.clientX}px`;
    dom.crosshair.style.top = `${e.clientY}px`;
  }
});

window.addEventListener('mousedown', (e) => {
  if (e.target.closest && e.target.closest('button, input, .panel')) return;
  if (e.button === 0) {
    mouseDown = true;
    if (state.mode === 'playing' && !state.paused) tryShoot();
  }
});
window.addEventListener('mouseup', (e) => { if (e.button === 0) mouseDown = false; });

function tryDash() {
  if (player.dashTimer > 0 || player.dashCooldown > 0) return;
  player.dashTimer = CONFIG.dashTime;
  player.dashCooldown = CONFIG.dashCooldown;
  sfx.door();
}

/* ---------------- aiming & shooting ---------------- */

const raycaster = new THREE.Raycaster();
const aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.9);

function updateAim() {
  raycaster.setFromCamera(mouseNdc, camera);
  const hit = new THREE.Vector3();
  if (raycaster.ray.intersectPlane(aimPlane, hit)) {
    aimPoint.copy(hit);
  }
}

const balls = [];

function tryShoot() {
  if (player.shootCooldown > 0) return;
  player.shootCooldown = CONFIG.shootCooldown;
  const dir = new THREE.Vector3(aimPoint.x - player.pos.x, 0, aimPoint.z - player.pos.z);
  if (dir.lengthSq() < 0.01) return;
  dir.normalize();

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), mat.foam);
  mesh.castShadow = true;
  mesh.position.set(player.pos.x + dir.x * 0.7, 1.05, player.pos.z + dir.z * 0.7);
  scene.add(mesh);
  balls.push({ mesh, vel: dir.clone().multiplyScalar(CONFIG.ballSpeed), life: CONFIG.ballLife });
  sfx.shoot();
  dom.crosshair.classList.add('hit');
  clearTimeout(tryShoot._t);
  tryShoot._t = setTimeout(() => dom.crosshair.classList.remove('hit'), 90);
}

function segDist2(px, pz, ax, az, bx, bz) {
  const abx = bx - ax;
  const abz = bz - az;
  const denom = abx * abx + abz * abz || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / denom));
  const cx = ax + abx * t;
  const cz = az + abz * t;
  return (px - cx) * (px - cx) + (pz - cz) * (pz - cz);
}

function updateBalls(dt) {
  for (let i = balls.length - 1; i >= 0; i--) {
    const b = balls[i];
    b.life -= dt;
    const prevX = b.mesh.position.x;
    const prevZ = b.mesh.position.z;
    b.mesh.position.addScaledVector(b.vel, dt);
    const nx = b.mesh.position.x;
    const nz = b.mesh.position.z;
    let dead = b.life <= 0;

    const HIT2 = 0.62 * 0.62;
    if (!dead) {
      for (const n of npcs) {
        if (n.state === 'ko') continue;
        if (segDist2(n.pos.x, n.pos.z, prevX, prevZ, nx, nz) < HIT2) {
          tagNpc(n, b.mesh.position);
          dead = true;
          break;
        }
      }
    }
    if (!dead && boss && segDist2(bossPos.x, bossPos.z, prevX, prevZ, nx, nz) < 0.66 * 0.66) {
      tagBoss(b.mesh.position);
      dead = true;
    }
    if (!dead && segDist2(grumpPos.x, grumpPos.z, prevX, prevZ, nx, nz) < 0.66 * 0.66) {
      tagGrump(b.mesh.position);
      dead = true;
    }
    if (!dead) {
      for (const o of colliders) {
        if (nx > o.minX && nx < o.maxX && nz > o.minZ && nz < o.maxZ) {
          dead = true;
          break;
        }
      }
    }
    if (dead) {
      scene.remove(b.mesh);
      b.mesh.geometry.dispose();
      b.mesh.material.dispose();
      balls.splice(i, 1);
    }
  }
}

/* ---------------- NPCs ---------------- */

const npcs = [];
const bubbles = [];
const npcNames = ['سالم', 'مريم', 'خالد', 'نورة', 'يوسف', 'لطيفة', 'حسن', 'شيخة', 'عبدالله', 'منى'];

const NPC_TYPES = {
  generic: {
    weight: 46, value: 50, speed: 3.0,
    suits: [0x54607a, 0x6b5a6e, 0x4e6a5c, 0x7a5c4a, 0x5d6b7c],
    ties: [0xd0453a, 0xe8a33d, 0x6fa8ff, 0x9a6ad8],
    lines: ['شسويت؟!', 'ليش؟!', 'أنا شسويت؟', 'ها؟!', 'مو زين!'],
  },
  ipad: {
    weight: 16, value: 150, speed: 3.1,
    suits: [0x7d6a4f], ties: [0x2f6fd0],
    lines: ['آي بادي!!', 'لا لا لا', 'الـ iPad!', 'شوي شوي!'],
  },
  printer: {
    weight: 12, value: 150, speed: 2.7,
    suits: [0x4f5b66], ties: [0x9aa4ad],
    lines: ['الطابعة!!', 'ERROR? ERROR!', 'ورق ورررق!'],
  },
  eater: {
    weight: 14, value: 100, speed: 3.0,
    suits: [0x6a5f4a], ties: [0xc75a4a],
    lines: ['كنت آكل!', 'الساندويتش!', 'mmm... لا!'],
  },
};

const eaterBubbleLines = ['mmm', 'mmm...'];

function makeBubble() {
  const bubble = document.createElement('div');
  bubble.className = 'bubble';
  bubble.dir = 'auto';
  dom.bubbles.appendChild(bubble);
  return bubble;
}

function pickType() {
  const entries = Object.entries(NPC_TYPES);
  const total = entries.reduce((s, [, t]) => s + t.weight, 0);
  let roll = Math.random() * total;
  for (const [name, t] of entries) {
    roll -= t.weight;
    if (roll <= 0) return name;
  }
  return 'generic';
}

function pickSpot(room) {
  const list = SPOTS[room] || SPOTS.central;
  return list[Math.floor(Math.random() * list.length)];
}

function pickTargetRoom() {
  const roll = Math.random();
  if (roll < 0.40) return 'central';
  if (roll < 0.47) return 'hall';
  if (roll < 0.57) return 'conference';
  if (roll < 0.64) return 'servicedesk';
  if (roll < 0.69) return 'kitchenette';
  if (roll < 0.72) return 'prayer';
  if (roll < 0.77) return 'ali';
  if (roll < 0.82) return 'adam';
  if (roll < 0.87) return 'ipadstore';
  if (roll < 0.91) return 'boardstore';
  if (roll < 0.96) return 'fatenstore';
  return 'itstore';
}

function spawnNpc({ room = null, rusher = false } = {}) {
  if (npcs.length >= CONFIG.npcCap + (rusher ? CONFIG.rushCount : 0)) return null;
  const typeName = rusher ? 'generic' : pickType();
  const type = NPC_TYPES[typeName];
  const suit = type.suits[Math.floor(Math.random() * type.suits.length)];
  const tie = type.ties[Math.floor(Math.random() * type.ties.length)];
  const group = createCharacter({ suit, tie, skin: 0xd9a273, hair: 0x1d1712 });
  group.position.set(7.5 * K, 0, 12.3 * K);

  const npc = {
    id: `${state.runId}-${Math.random().toString(36).slice(2, 7)}`,
    type: typeName,
    group,
    bubble: makeBubble(),
    pos: new THREE.Vector3(7.5 * K, 0, 12.3 * K),
    facing: Math.PI,
    speed: (type.speed + (rusher ? 1.4 : 0)) * K,
    state: 'enter',
    path: [],
    pathIndex: 0,
    stuck: 0,
    workTimer: 12 + Math.random() * 18,
    koTimer: 0,
    koSide: Math.random() < 0.5 ? -1 : 1,
    sayTime: 0,
    sayDelay: rusher ? Math.random() * 0.8 : 0,
    bubbleCD: Math.random() * 5 + 3,
    phase: Math.random() * Math.PI * 2,
    age: 0,
    targetRoom: room || pickTargetRoom(),
    targetSpot: null,
    rusher,
    jitterX: rusher ? (Math.random() - 0.5) * 1.4 * K : 0,
    jitterZ: rusher ? (Math.random() - 0.5) * 1.4 * K : 0,
    patrolTimer: 3 + Math.random() * 4,
    prop: null,
    printerMesh: null,
    homeSpot: null,
  };

  if (npc.targetRoom === 'out') npc.targetRoom = 'hall';
  npc.targetSpot = pickSpot(npc.targetRoom);
  npc.path = buildPathToRoom(npc.targetRoom, npc.targetSpot);
  npc.group.userData.state = npc.state;

  // props per type
  if (typeName === 'ipad') {
    const pad = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.026, 0.24), new THREE.MeshStandardMaterial({ color: 0xc7ced8, metalness: 0.6, roughness: 0.3 }));
    pad.add(body);
    pad.position.set(0, -0.5, 0.02);
    pad.rotation.x = -0.4;
    npc.group.userData.armR.add(pad);
    npc.prop = pad;
    npc.whackTimer = 1.2 + Math.random() * 2;
  } else if (typeName === 'printer') {
    const printer = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.42, 0.62), mat.white);
    body.position.y = 0.29;
    body.castShadow = true;
    printer.add(body);
    const tray = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.05, 0.4), mat.paper);
    tray.position.set(0, 0.52, 0.05);
    printer.add(tray);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.02), mat.dark);
    panel.position.set(0.22, 0.43, 0.32);
    printer.add(panel);
    printer.visible = false;
    scene.add(printer);
    npc.printerMesh = printer;
  } else if (typeName === 'eater') {
    const sandwich = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.14), new THREE.MeshStandardMaterial({ color: 0xd9a85c, roughness: 0.8 }));
    sandwich.position.set(0, -0.5, 0.06);
    npc.group.userData.armR.add(sandwich);
    npc.prop = sandwich;
  } else if (typeName === 'generic') {
    const papers = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.03, 0.22), mat.paper);
    papers.position.set(0, -0.48, 0.04);
    npc.group.userData.armL.add(papers);
    npc.prop = papers;
  }

  npcs.push(npc);
  bubbles.push({ bubble: npc.bubble, npc });
  return npc;
}

function buildPathToRoom(room, spot) {
  const pts = routeInto(room);
  if (room === 'central') {
    const hint = centralHint(spot[0], spot[1]);
    if (hint) pts.push(new THREE.Vector2(hint[0], hint[1]));
  }
  pts.push(new THREE.Vector2(spot[0], spot[1]));
  return pts;
}

function buildChasePath(npc) {
  const distP = npc ? Math.hypot(npc.pos.x - player.pos.x, npc.pos.z - player.pos.z) : 99;
  const shrink = distP < 5 ? 0.15 : 1;
  const jx = npc ? (npc.jitterX || 0) * shrink : 0;
  const jz = npc ? (npc.jitterZ || 0) * shrink : 0;
  const goal = new THREE.Vector2(player.pos.x + jx, player.pos.z + jz);
  const targetRoom = roomAt(player.pos);
  if (npc && roomAt(npc.pos) === targetRoom) return [goal];
  const chain = routeInto(targetRoom);
  if (targetRoom === 'central') {
    const hint = centralHint(goal.x, goal.y);
    if (hint) chain.push(new THREE.Vector2(hint[0], hint[1]));
  }
  let start = 0;
  if (npc) {
    let best = 6;
    for (let i = 1; i < chain.length; i++) {
      const d = Math.hypot(chain[i].x - npc.pos.x, chain[i].y - npc.pos.z);
      if (d < best) { best = d; start = i; }
    }
  }
  const pts = chain.slice(start);
  pts.push(goal);
  return pts;
}

function pathOut(npc) {
  const room = roomAt(npc.pos);
  if (room === 'out') return [new THREE.Vector2(NODES.outN[0], NODES.outN[1])];
  const chain = routeInto(room);
  if (room === 'central') {
    const hint = centralHint(npc.pos.x, npc.pos.z);
    if (hint) chain.push(new THREE.Vector2(hint[0], hint[1]));
  }
  chain.reverse();
  chain.push(new THREE.Vector2(NODES.outN[0], NODES.outN[1]));
  return chain;
}

function followPath(npc, dt) {
  if (npc.pathIndex >= npc.path.length) return true;
  const target = npc.path[npc.pathIndex];
  const dx = target.x - npc.pos.x;
  const dz = target.y - npc.pos.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.35) {
    npc.pathIndex += 1;
    return npc.pathIndex >= npc.path.length;
  }
  const step = Math.min(npc.speed * dt, dist);
  const ox = npc.pos.x;
  const oz = npc.pos.z;
  npc.pos.x += (dx / dist) * step;
  npc.pos.z += (dz / dist) * step;
  resolveCollisions(npc.pos, 0.3);
  const moved = Math.hypot(npc.pos.x - ox, npc.pos.z - oz);
  npc.facing = smoothAngle(npc.facing, Math.atan2(dx, dz), 10, dt);
  npc.walkPhase += dt * (npc.speed * 1.7);
  if (moved < step * 0.3) {
    npc.stuck += dt;
    if (npc.stuck > 0.7) {
      npc.stuck = 0;
      npc.pathIndex += 1;
    }
  } else {
    npc.stuck = 0;
  }
  return false;
}

function sayNpc(npc, text, seconds = 2, yell = false) {
  npc.bubble.textContent = text;
  npc.bubble.classList.toggle('yell', yell);
  npc.sayTime = seconds;
}

const RUSH_LINES = ['معاكم سكرتير السي اي او', 'في انسدنت'];

function randomLine(npc) {
  const lines = npc.type === 'rusher'
    ? [...RUSH_LINES, 'راش آور!', 'افتح!', 'عنّك!']
    : NPC_TYPES[npc.type].lines;
  return lines[Math.floor(Math.random() * lines.length)];
}

function updateNpc(npc, dt) {
  npc.age += dt;
  npc.sayTime = Math.max(0, npc.sayTime - dt);
  if (npc.sayDelay > 0) {
    npc.sayDelay -= dt;
    if (npc.sayDelay <= 0) {
      sayNpc(npc, RUSH_LINES[Math.floor(Math.random() * RUSH_LINES.length)], 2.8, true);
    }
  }

  if (npc.state === 'ko') {
    npc.koTimer -= dt;
    const k = Math.min(1, Math.max(0, (2.2 - npc.koTimer) / 0.25));
    npc.group.rotation.z = npc.koSide * 1.42 * k;
    npc.group.position.y = 0.3 * k;
    if (npc.koTimer <= 0) {
      npc.state = 'leaving';
      npc.group.rotation.z = 0;
      npc.group.position.y = 0;
      npc.path = pathOut(npc);
      npc.pathIndex = 0;
      npc.bubble.classList.remove('show');
    }
    return;
  }

  if (npc.state === 'enter') {
    const done = followPath(npc, dt);
    if (done) {
      npc.state = 'work';
      npc.workTimer = npc.type === 'ipad' ? 22 + Math.random() * 16 : 16 + Math.random() * 18;
      npc.path = [];
      if (npc.printerMesh) npc.printerMesh.visible = true;
    }
  } else if (npc.state === 'work') {
    npc.workTimer -= dt;
    npc.patrolTimer -= dt;
    if (npc.type === 'printer') {
      if (npc.patrolTimer <= 0) {
        npc.patrolTimer = 3.5 + Math.random() * 3;
        const list = SPOTS[roomAt(npc.pos)] || SPOTS.central;
        const spot = list[Math.floor(Math.random() * list.length)];
        npc.path = [new THREE.Vector2(spot[0], spot[1])];
        npc.pathIndex = 0;
        npc.state = 'patrol';
      }
    }
    if (npc.workTimer <= 0) {
      npc.state = 'leaving';
      npc.path = pathOut(npc);
      npc.pathIndex = 0;
    }
  } else if (npc.state === 'patrol') {
    const done = followPath(npc, dt);
    if (done) {
      npc.state = 'work';
      npc.patrolTimer = 3.5 + Math.random() * 3;
    }
  } else if (npc.state === 'leaving') {
    const done = followPath(npc, dt);
    if (done || npc.pos.z > 13.4 * K) {
      despawnNpc(npc);
      return;
    }
  } else if (npc.state === 'rusher') {
    npc.pathTimer = (npc.pathTimer || 0) - dt;
    if (npc.pathTimer <= 0) {
      npc.pathTimer = 1.1;
      npc.path = buildChasePath(npc);
      npc.pathIndex = 0;
    }
    followPath(npc, dt);
    const distP = Math.hypot(npc.pos.x - player.pos.x, npc.pos.z - player.pos.z);
    if (distP < 0.95) {
      hitPlayer(npc);
      npc.state = 'leaving';
      npc.path = pathOut(npc);
      npc.pathIndex = 0;
    }
    if (state.rushTimeLeft <= 0) {
      npc.state = 'leaving';
      npc.path = pathOut(npc);
      npc.pathIndex = 0;
    }
  }

  // walk animation
  const ud = npc.group.userData;
  const swing = Math.sin(npc.walkPhase) * 0.6;
  ud.legL.rotation.x = swing;
  ud.legR.rotation.x = -swing;
  ud.armL.rotation.x = -swing * 0.6;

  // type animations while working
  if (npc.state === 'work') {
    if (npc.type === 'ipad') {
      npc.whackTimer -= dt;
      const arm = npc.group.userData.armR;
      if (npc.whackTimer < 0.35) {
        const t = Math.max(0, npc.whackTimer) / 0.35;
        arm.rotation.x = -2.2 + (1 - t) * 2.9;
      } else {
        arm.rotation.x = -0.35;
      }
      if (npc.whackTimer <= 0) {
        npc.whackTimer = 2.2 + Math.random() * 2.4;
        sfx.error();
        npc.group.position.y = 0.06;
        spawnSpark(npc.pos);
      }
    } else if (npc.type === 'eater') {
      const arm = npc.group.userData.armR;
      arm.rotation.x = -1.5 + Math.sin(npc.age * 3.2) * 0.25;
      npc.bubbleCD -= dt;
      if (npc.bubbleCD <= 0) {
        npc.bubbleCD = 5 + Math.random() * 5;
        const near = Math.hypot(npc.pos.x - player.pos.x, npc.pos.z - player.pos.z) < 7;
        if (near) {
          sayNpc(npc, eaterBubbleLines[Math.floor(Math.random() * eaterBubbleLines.length)], 1.6);
          sfx.mmm();
        }
      }
    } else if (npc.type === 'printer') {
      npc.group.userData.armR.rotation.x = -0.8;
    }
    // soft idle bob
    npc.group.position.y = Math.sin(npc.age * 2.1 + npc.phase) * 0.02;
  } else {
    npc.group.position.y = 0;
  }

  if (npc.type === 'printer' && npc.printerMesh && npc.printerMesh.visible) {
    npc.printerMesh.position.set(npc.pos.x + Math.sin(npc.facing) * 0.95, 0, npc.pos.z + Math.cos(npc.facing) * 0.95);
    npc.printerMesh.rotation.y = npc.facing;
  }

  npc.group.position.x = npc.pos.x;
  npc.group.position.z = npc.pos.z;
  npc.group.rotation.y = npc.facing;
}

function despawnNpc(npc) {
  const i = npcs.indexOf(npc);
  if (i !== -1) npcs.splice(i, 1);
  const bi = bubbles.findIndex((b) => b.npc === npc);
  if (bi !== -1) bubbles.splice(bi, 1);
  scene.remove(npc.group);
  if (npc.printerMesh) scene.remove(npc.printerMesh);
  npc.bubble.remove();
}

/* ---------------- tagging / ragdolls ---------------- */

function tagNpc(npc, at) {
  const value = npc.rusher ? 75 : NPC_TYPES[npc.type].value;
  state.score += value;
  state.tags += 1;
  needsHudSync = true;
  npc.state = 'ko';
  npc.koTimer = 2.4;
  npc.bubble.classList.remove('yell');
  sayNpc(npc, randomLine(npc), 2.2);
  sfx.hit();
  sfx.boing();
  spawnPopup(at, `+${value}`);
  addShake(0.5);

  // scatter props
  if (npc.type === 'ipad' && npc.prop) {
    for (let i = 0; i < 5; i++) {
      spawnDebris(npc.pos, 'ipad');
    }
  } else if (npc.type === 'printer') {
    printerMishap(npc, true);
  } else if (npc.type === 'eater' && npc.prop) {
    spawnDebris(npc.pos, 'sandwich');
  } else if (npc.prop) {
    spawnDebris(npc.pos, 'paper');
  }
}

function printerMishap(npc, wild = false) {
  sfx.error();
  for (let i = 0; i < 12; i++) spawnDebris(npc.pos, 'paper', 1 + (wild ? 1 : 0));
  sayNpc(npc, 'ERROR!', 1.6, true);
  if (wild && npc.printerMesh) {
    npc.printerMesh.visible = true;
    wildPrinters.push({ npc, t: 3 });
  }
}

const wildPrinters = [];

function updateWildPrinters(dt) {
  for (let i = wildPrinters.length - 1; i >= 0; i--) {
    const w = wildPrinters[i];
    w.t -= dt;
    const printer = w.npc.printerMesh;
    if (printer) {
      printer.rotation.x = Math.sin(performance.now() * 0.03) * 0.08;
      if (Math.random() < dt * 14) {
        const p = new THREE.Vector3(printer.position.x, 0.6, printer.position.z);
        p.x += (Math.random() - 0.5) * 0.4;
        spawnDebris(p, 'paper', 2);
      }
    }
    if (w.t <= 0) {
      if (printer) {
        printer.rotation.x = 0;
        printer.visible = false;
      }
      wildPrinters.splice(i, 1);
    }
  }
}

/* ---------------- debris & effects ---------------- */

const debris = [];
const sparks = [];

function spawnDebris(pos, kind, boost = 1) {
  let mesh;
  if (kind === 'ipad') {
    mesh = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.025, 0.22), new THREE.MeshStandardMaterial({ color: 0xc7ced8, metalness: 0.6, roughness: 0.3 }));
  } else if (kind === 'paper') {
    mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.34), new THREE.MeshStandardMaterial({ color: 0xf3f0e6, side: THREE.DoubleSide }));
  } else if (kind === 'sandwich') {
    mesh = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.14), new THREE.MeshStandardMaterial({ color: 0xd9a85c, roughness: 0.8 }));
  } else {
    mesh = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), mat.paper);
  }
  mesh.castShadow = true;
  mesh.position.set(pos.x + (Math.random() - 0.5) * 0.5, 1.1 + Math.random() * 0.5, pos.z + (Math.random() - 0.5) * 0.5);
  scene.add(mesh);
  const angle = Math.random() * Math.PI * 2;
  const speed = (1.6 + Math.random() * 2.4) * boost;
  debris.push({
    mesh,
    vel: new THREE.Vector3(Math.cos(angle) * speed, 2.4 + Math.random() * 2.2, Math.sin(angle) * speed),
    spin: new THREE.Vector3(Math.random() * 6 - 3, Math.random() * 6 - 3, Math.random() * 6 - 3),
    life: 4.5,
  });
}

function updateDebris(dt) {
  for (let i = debris.length - 1; i >= 0; i--) {
    const d = debris[i];
    d.life -= dt;
    d.vel.y -= 9.8 * dt;
    d.mesh.position.addScaledVector(d.vel, dt);
    d.mesh.rotation.x += d.spin.x * dt;
    d.mesh.rotation.y += d.spin.y * dt;
    d.mesh.rotation.z += d.spin.z * dt;
    if (d.mesh.position.y < 0.06) {
      d.mesh.position.y = 0.06;
      d.vel.y *= -0.35;
      d.vel.x *= 0.7;
      d.vel.z *= 0.7;
      d.spin.multiplyScalar(0.8);
    }
    if (d.life < 0.6) {
      d.mesh.scale.setScalar(Math.max(0.01, d.life / 0.6));
    }
    if (d.life <= 0) {
      scene.remove(d.mesh);
      d.mesh.geometry.dispose();
      d.mesh.material.dispose();
      debris.splice(i, 1);
    }
  }
}

function spawnSpark(pos) {
  const mesh = new THREE.Mesh(new THREE.TetrahedronGeometry(0.06, 0), new THREE.MeshBasicMaterial({ color: 0xffd36b }));
  mesh.position.set(pos.x, 1.85, pos.z);
  scene.add(mesh);
  sparks.push({ mesh, vel: new THREE.Vector3((Math.random() - 0.5) * 2, 2.4, (Math.random() - 0.5) * 2), life: 0.5 });
}

function updateSparks(dt) {
  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i];
    s.life -= dt;
    s.vel.y -= 8 * dt;
    s.mesh.position.addScaledVector(s.vel, dt);
    if (s.life <= 0) {
      scene.remove(s.mesh);
      s.mesh.geometry.dispose();
      s.mesh.material.dispose();
      sparks.splice(i, 1);
    }
  }
}

/* ---------------- residents: boss & grump ---------------- */

const bossHome = { a: new THREE.Vector3(8.0 * K, 0, -3.8 * K), b: new THREE.Vector3(11.8 * K, 0, -5.6 * K) };
const bossPos = new THREE.Vector3(8.0 * K, 0, -3.8 * K);
let boss = null;
let bossTarget = 0;
let bossPause = 0;
let bossSayTime = 0;
let bossLines = [];
let bossLineIndex = 0;
let bossBubbleCooldown = 0;

function buildBoss() {
  const group = createCharacter({ suit: 0x2a3f58, tie: 0xc75a4a, skin: 0xc98f66, hair: 0x3a2a1c, brows: true });
  group.position.copy(bossPos);
  boss = {
    group,
    bubble: makeBubble(),
    facing: 1.1,
    phase: Math.random() * 6,
    koTimer: 0,
    state: 'pace',
  };
  bubbles.push({ bubble: boss.bubble, resident: boss, pos: bossPos, anchorY: 2.6 });
}

function updateBoss(dt) {
  if (!boss) return;
  bossSayTime = Math.max(0, bossSayTime - dt);
  if (boss.koTimer > 0) {
    boss.koTimer -= dt;
    const k = Math.min(1, Math.max(0, (2.2 - boss.koTimer) / 0.25));
    boss.group.rotation.z = 1.35 * k;
    boss.group.position.y = 0.3 * k;
    if (boss.koTimer <= 0) {
      boss.group.rotation.z = 0;
      boss.group.position.y = 0;
      boss.state = 'pace';
      boss.group.visible = true;
    }
    return;
  }

  const target = bossTarget === 0 ? bossHome.a : bossHome.b;
  const dx = target.x - bossPos.x;
  const dz = target.z - bossPos.z;
  const dist = Math.hypot(dx, dz);
  if (bossPause > 0) {
    bossPause -= dt;
  } else if (dist > 0.3) {
    const step = 1.55 * K * dt;
    bossPos.x += (dx / dist) * step;
    bossPos.z += (dz / dist) * step;
    boss.facing = smoothAngle(boss.facing, Math.atan2(dx, dz), 6, dt);
    boss.group.userData.legL.rotation.x = Math.sin(performance.now() * 0.008) * 0.4;
    boss.group.userData.legR.rotation.x = -Math.sin(performance.now() * 0.008) * 0.4;
  } else {
    bossTarget = 1 - bossTarget;
    bossPause = 1.6 + Math.random() * 2.2;
  }
  boss.group.position.set(bossPos.x, 0, bossPos.z);
  boss.group.rotation.y = boss.facing;

  bossBubbleCooldown -= dt;
  if (bossBubbleCooldown <= 0 && dist < 2) {
    bossBubbleCooldown = 8 + Math.random() * 6;
    if (Math.hypot(player.pos.x - bossPos.x, player.pos.z - bossPos.z) < 9 * K) {
      const line = bossLines[bossLineIndex % bossLines.length];
      bossLineIndex += 1;
      boss.bubble.textContent = line;
      boss.bubble.classList.remove('yell');
      bossSayTime = 2;
      sfx.mmm();
    }
  }
}

function tagBoss(at) {
  if (boss.koTimer > 0) return;
  state.score += 500;
  state.tags += 1;
  needsHudSync = true;
  boss.koTimer = 2.6;
  boss.group.rotation.z = 1.35;
  boss.group.position.y = 0.3;
  boss.bubble.textContent = bossLines[0];
  boss.bubble.classList.add('yell');
  bossSayTime = 2.4;
  sfx.hit();
  sfx.boing();
  spawnPopup(at, '+500');
  addShake(0.8);
  toast('The boss calls everyone back — rush hour incoming!');
  state.rushTimer = 1.2;
  for (let i = 0; i < 4; i++) spawnDebris(bossPos, 'paper', 1.4);
}

// ---- grump ----

const grumpPos = new THREE.Vector3(12.4 * K, 0, 6.8 * K);
let grump = null;
let grumpSayTime = 0;
let grumpCooldown = 0;
let grumpNear = false;
let grumpMugCooldown = 0;
let grumpHits = 0;
const grumpComplaints = ['بس لا', 'اهوه', 'اذيتنه'];
const grumpMugs = [];

function buildGrump() {
  const group = new THREE.Group();
  group.position.copy(grumpPos);
  group.rotation.y = Math.PI;
  scene.add(group);

  const chairMat = new THREE.MeshStandardMaterial({ color: 0x3f4652, roughness: 0.8 });
  const deskMat = new THREE.MeshStandardMaterial({ color: 0x9a7a52, roughness: 0.85 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0x8f7b46, roughness: 0.85 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xb9835c, roughness: 0.65 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x2c333d, roughness: 0.9 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x2a2018, roughness: 0.9 });

  const deskTop = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.07, 0.8), deskMat);
  deskTop.position.set(0, 0.76, 0.62);
  deskTop.castShadow = true;
  group.add(deskTop);
  for (const sx of [-0.8, 0.8]) {
    for (const sz of [0.32, 0.92]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.72, 0.07), chairMat);
      leg.position.set(sx, 0.37, sz);
      group.add(leg);
    }
  }
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.09, 0.52), chairMat);
  seat.position.set(0, 0.46, -0.05);
  group.add(seat);
  const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.6, 0.08), chairMat);
  backrest.position.set(0, 0.78, -0.34);
  group.add(backrest);
  const hips = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.42), pantsMat);
  hips.position.set(0, 0.58, -0.05);
  group.add(hips);
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.62, 0.32), shirtMat);
  torso.position.set(0, 1.05, -0.03);
  torso.castShadow = true;
  group.add(torso);
  for (const sx of [-0.12, 0.12]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.5), pantsMat);
    leg.position.set(sx, 0.5, 0.25);
    leg.rotation.x = -0.5;
    group.add(leg);
  }
  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.13, 0.44), shirtMat);
  armL.position.set(-0.33, 0.98, 0.24);
  armL.rotation.x = -0.7;
  group.add(armL);
  const armR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.13, 0.44), shirtMat);
  armR.position.set(0.33, 0.98, 0.24);
  armR.rotation.x = -0.7;
  group.add(armR);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), skinMat);
  head.position.set(0, 1.5, 0.05);
  head.castShadow = true;
  group.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.245, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), hairMat);
  hair.position.set(0, 1.52, 0.05);
  group.add(hair);

  // mug on desk
  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.14, 12), mat.mug);
  mug.position.set(0.5, 0.87, 0.7);
  group.add(mug);

  addCollider(grumpPos.x - 0.9, grumpPos.x + 0.9, grumpPos.z - 1.05, grumpPos.z - 0.2);
  addCollider(grumpPos.x - 0.42, grumpPos.x + 0.42, grumpPos.z - 0.2, grumpPos.z + 0.45);

  grump = { group, bubble: makeBubble(), head };
  bubbles.push({ bubble: grump.bubble, resident: grump, pos: grumpPos, anchorY: 2.1 });
}

function updateGrump(dt) {
  if (!grump) return;
  grumpSayTime = Math.max(0, grumpSayTime - dt);
  grumpMugCooldown = Math.max(0, grumpMugCooldown - dt);
  const dist = Math.hypot(player.pos.x - grumpPos.x, player.pos.z - grumpPos.z);
  if (dist < 5 * K && !grumpNear && grumpHits === 0) {
    grumpNear = true;
    grump.bubble.textContent = 'صباح الزفت';
    grump.bubble.classList.add('yell');
    grumpSayTime = 2.6;
    sfx.mmm();
  } else if (dist > 6 * K) {
    grumpNear = false;
  }
  if (grumpCooldown > 0) grumpCooldown -= dt;
}

function tagGrump(at) {
  state.score += 300;
  state.tags += 1;
  needsHudSync = true;
  grumpHits += 1;
  if (grumpHits % 5 === 0) {
    const line = grumpComplaints[(grumpHits / 5 - 1) % grumpComplaints.length];
    grump.bubble.textContent = line;
    grump.bubble.classList.add('yell');
    grumpSayTime = 2.6;
  } else {
    grumpSayTime = 0;
    grump.bubble.classList.remove('show', 'yell');
  }
  if (Math.hypot(player.pos.x - grumpPos.x, player.pos.z - grumpPos.z) < 5 * K) grumpNear = true;
  sfx.hit();
  spawnPopup(at, '+300');
  addShake(0.6);
  for (let i = 0; i < 3; i++) spawnDebris(grumpPos, 'paper');
  if (grumpMugCooldown <= 0) {
    grumpMugCooldown = 4.5;
    throwMug();
  }
}

function throwMug() {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.09, 0.16, 12), mat.mug);
  mesh.castShadow = true;
  mesh.position.set(grumpPos.x, 1.6, grumpPos.z - 0.4);
  scene.add(mesh);
  const dx = player.pos.x - grumpPos.x;
  const dz = player.pos.z - grumpPos.z;
  const len = Math.hypot(dx, dz) || 1;
  grumpMugs.push({
    mesh,
    vel: new THREE.Vector3((dx / len) * 8 * K, 0, (dz / len) * 8 * K),
    life: 2.4,
  });
  sfx.throw();
}

function updateGrumpMugs(dt) {
  for (let i = grumpMugs.length - 1; i >= 0; i--) {
    const m = grumpMugs[i];
    m.life -= dt;
    m.mesh.position.addScaledVector(m.vel, dt);
    m.mesh.rotation.x += dt * 8;
    let dead = m.life <= 0;
    if (!dead && player.invuln <= 0 && Math.hypot(player.pos.x - m.mesh.position.x, player.pos.z - m.mesh.position.z) < 0.6) {
      hitPlayer(null);
      dead = true;
    }
    if (m.mesh.position.y < 0.1) dead = true;
    if (dead) {
      scene.remove(m.mesh);
      m.mesh.geometry.dispose();
      m.mesh.material.dispose();
      grumpMugs.splice(i, 1);
    }
  }
}

/* ---------------- collisions ---------------- */

function resolveCollisions(pos, radius = 0.4) {
  for (const o of colliders) {
    const nx = Math.max(o.minX, Math.min(pos.x, o.maxX));
    const nz = Math.max(o.minZ, Math.min(pos.z, o.maxZ));
    const dx = pos.x - nx;
    const dz = pos.z - nz;
    const d2 = dx * dx + dz * dz;
    if (d2 < radius * radius) {
      if (d2 > 1e-6) {
        const d = Math.sqrt(d2);
        pos.x = nx + (dx / d) * radius;
        pos.z = nz + (dz / d) * radius;
      } else {
        const left = pos.x - o.minX;
        const right = o.maxX - pos.x;
        const top = pos.z - o.minZ;
        const bottom = o.maxZ - pos.z;
        const m = Math.min(left, right, top, bottom);
        if (m === left) pos.x = o.minX - radius;
        else if (m === right) pos.x = o.maxX + radius;
        else if (m === top) pos.z = o.minZ - radius;
        else pos.z = o.maxZ + radius;
      }
    }
  }
  for (const door of doors) {
    if (!doorBlocks(door)) continue;
    const o = door.collider;
    const nx = Math.max(o.minX, Math.min(pos.x, o.maxX));
    const nz = Math.max(o.minZ, Math.min(pos.z, o.maxZ));
    const dx = pos.x - nx;
    const dz = pos.z - nz;
    if (dx * dx + dz * dz < radius * radius) {
      const d = Math.hypot(dx, dz) || 0.001;
      pos.x = nx + (dx / d) * radius;
      pos.z = nz + (dz / d) * radius;
    }
  }
}

function separateNpcs() {
  for (let i = 0; i < npcs.length; i++) {
    for (let j = i + 1; j < npcs.length; j++) {
      const a = npcs[i];
      const b = npcs[j];
      const dx = b.pos.x - a.pos.x;
      const dz = b.pos.z - a.pos.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.001 && d < 0.55) {
        const push = (0.55 - d) * 0.5;
        a.pos.x -= (dx / d) * push;
        a.pos.z -= (dz / d) * push;
        b.pos.x += (dx / d) * push;
        b.pos.z += (dz / d) * push;
      }
    }
  }
}

/* ---------------- player hit / rush ---------------- */

function hitPlayer(byNpc) {
  if (player.invuln > 0) return;
  state.lives = Math.max(0, state.lives - 1);
  player.invuln = CONFIG.hitInvuln;
  state.shake = 1;
  sfx.shotPlayer();
  dom.hitFlash.animate([{ opacity: 0.45 }, { opacity: 0 }], { duration: 320, easing: 'ease-out' });
  toast(state.lives > 0 ? 'Overwhelmed! −1 composure. Keep your distance.' : 'You snapped. The office wins.');

  const pushX = byNpc ? player.pos.x - byNpc.pos.x : -0.01;
  const pushZ = byNpc ? player.pos.z - byNpc.pos.z : -0.01;
  const len = Math.hypot(pushX, pushZ) || 1;
  player.pos.x += (pushX / len) * 1.1;
  player.pos.z += (pushZ / len) * 1.1;
  resolveCollisions(player.pos, 0.32);

  needsHudSync = true;
  if (state.lives <= 0) endRun('snapped');
}

function startRush() {
  if (state.rushActive) return;
  state.rushActive = true;
  state.rushTimeLeft = CONFIG.rushDuration;
  state.rushBanner = CONFIG.rushDuration;
  dom.rushBanner.hidden = false;
  sfx.rush();
  toast('RUSH HOUR — everyone in! راش آور!');
  for (let i = 0; i < CONFIG.rushCount; i++) {
    state.rushSpawnQueue.push({ at: i * 0.22, done: false });
  }
}

function updateRush(dt) {
  for (const item of state.rushSpawnQueue) {
    if (item.done) continue;
    item.at -= dt;
    if (item.at <= 0) {
      item.done = true;
      const npc = spawnNpc({ rusher: true });
      if (npc) {
        npc.pos.x = (6.4 + Math.random() * 2.2) * K;
        npc.group.position.x = npc.pos.x;
        npc.state = 'rusher';
        npc.path = buildChasePath(npc);
        npc.pathIndex = 0;
        npc.pathTimer = 0;
      }
    }
  }
  if (!state.rushSpawnQueue.some((i) => !i.done)) state.rushSpawnQueue.length = 0;

  if (state.rushActive) {
    state.rushTimeLeft -= dt;
    state.rushBanner -= dt;
    if (state.rushTimeLeft <= 0) {
      state.rushActive = false;
      dom.rushBanner.hidden = true;
    }
  }
}

/* ---------------- bubbles & popups ---------------- */

const anchor = new THREE.Vector3();

function projectToScreen(x, y, z) {
  anchor.set(x, y, z).project(camera);
  return {
    x: (anchor.x * 0.5 + 0.5) * window.innerWidth,
    y: (-anchor.y * 0.5 + 0.5) * window.innerHeight,
    behind: anchor.z > 1,
  };
}

function updateBubbles() {
  const active = state.mode === 'playing' && !state.paused;
  for (const entry of bubbles) {
    const bubble = entry.bubble;
    let px;
    let pz;
    let time;
    let visible = true;
    if (entry.npc) {
      px = entry.npc.pos.x;
      pz = entry.npc.pos.z;
      time = entry.npc.sayTime;
    } else {
      px = entry.pos.x;
      pz = entry.pos.z;
      if (entry.resident === boss) {
        time = bossSayTime;
        visible = boss.group.visible;
        px = bossPos.x;
        pz = bossPos.z;
      } else {
        time = grumpSayTime;
      }
    }
    if (!active || time <= 0 || !visible) {
      bubble.classList.remove('show');
      continue;
    }
    const s = projectToScreen(px, entry.anchorY || 2.15, pz);
    if (s.behind || s.x < -40 || s.x > window.innerWidth + 40 || s.y < -10 || s.y > window.innerHeight + 10) {
      bubble.classList.remove('show');
      continue;
    }
    bubble.style.left = `${s.x}px`;
    bubble.style.top = `${s.y}px`;
    bubble.classList.add('show');
  }
}

function spawnPopup(at, text) {
  const s = projectToScreen(at.x, 1.9, at.z);
  if (s.behind) return;
  const el = document.createElement('div');
  el.className = 'popup';
  el.textContent = text;
  el.style.left = `${s.x}px`;
  el.style.top = `${s.y}px`;
  dom.popups.appendChild(el);
  setTimeout(() => el.remove(), 950);
}

let toastTimer = 0;

function toast(text) {
  dom.toast.textContent = text;
  dom.toast.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => dom.toast.classList.remove('show'), 2200);
}

/* ---------------- HUD / screens ---------------- */

let needsHudSync = true;

function buildHearts() {
  dom.lives.innerHTML = '';
  for (let i = 0; i < CONFIG.lives; i++) {
    const heart = document.createElement('span');
    heart.className = 'heart';
    heart.textContent = '♥';
    dom.lives.appendChild(heart);
  }
}

function updateHud() {
  if (needsHudSync) {
    dom.score.textContent = String(state.score);
    const hearts = dom.lives.children;
    for (let i = 0; i < hearts.length; i++) {
      hearts[i].classList.toggle('lost', i >= state.lives);
    }
    needsHudSync = false;
  }
  const sec = Math.ceil(state.timeLeft);
  dom.timeLeft.textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  dom.timerFill.style.transform = `scaleX(${Math.max(0, state.timeLeft / CONFIG.shiftSeconds)})`;
  dom.timerFill.classList.toggle('low', state.timeLeft < 20);
}

function showScreen(name) {
  dom.menu.hidden = name !== 'menu';
  dom.over.hidden = name !== 'over';
  dom.pause.hidden = name !== 'pause';
  dom.hud.hidden = name === 'menu' || name === 'over';
  dom.crosshair.hidden = name !== 'playing';
  dom.shootHint.hidden = name !== 'playing';
  document.body.classList.toggle('playing', name === 'playing');
}

function togglePause() {
  if (state.mode !== 'playing') return;
  state.paused = !state.paused;
  showScreen(state.paused ? 'pause' : 'playing');
  if (!state.paused) clock.getDelta();
}

function resetRun() {
  for (const n of [...npcs]) despawnNpc(n);
  for (const b of [...balls]) { scene.remove(b.mesh); }
  balls.length = 0;
  for (const d of debris) scene.remove(d.mesh);
  debris.length = 0;
  for (const m of grumpMugs) scene.remove(m.mesh);
  grumpMugs.length = 0;
  for (const s of sparks) scene.remove(s.mesh);
  sparks.length = 0;
  wildPrinters.length = 0;

  for (const door of doors) {
    door.open = false;
    door.target = 0;
    door.angle = 0;
    door.closeTimer = 0;
    door.hingeGroup.rotation.y = 0;
  }

  player.pos.set(7.5 * K, 0, 11.4 * K);
  player.group.position.copy(player.pos);
  player.facing = Math.PI;
  player.invuln = 0;
  player.dashTimer = 0;
  player.dashCooldown = 0;
  player.shootCooldown = 0;
  player.walkPhase = 0;

  if (boss) {
    bossPos.copy(bossHome.a);
    boss.group.position.copy(bossPos);
    boss.group.rotation.set(0, 0, 0);
    boss.group.visible = true;
    boss.koTimer = 0;
    boss.state = 'pace';
    bossTarget = 0;
    bossPause = 0;
    bossSayTime = 0;
    bossLineIndex = 0;
    bossBubbleCooldown = 2;
    bossLines = buildBossLines();
  }
  if (grump) {
    grumpSayTime = 0;
    grumpNear = false;
    grumpCooldown = 0;
    grumpMugCooldown = 2;
    grumpHits = 0;
    grump.bubble.classList.remove('show', 'yell');
  }

  state.timeLeft = CONFIG.shiftSeconds;
  state.lives = CONFIG.lives;
  state.score = 0;
  state.tags = 0;
  state.rushActive = false;
  state.rushBanner = 0;
  state.rushTimeLeft = 0;
  state.rushSpawnQueue.length = 0;
  dom.rushBanner.hidden = true;
  state.spawnTimer = 2.5;
  state.rushTimer = CONFIG.rushFirst;
  state.lastTickSecond = null;
  state.shake = 0;
  state.resultSaved = false;
  state.saving = false;
  needsHudSync = true;
  updateHud();

  camera.position.set(player.pos.x, 13.5, player.pos.z + 11.5);
}

function buildBossLines() {
  const name = state.playerName || 'شوق';
  return [`اه ${name}!`, 'مو صعب'];
}

function startRun() {
  const name = readName();
  if (!name) return false;
  state.playerName = name;
  localStorage.setItem('srpName', name);
  state.mode = 'playing';
  state.paused = false;
  state.runId += 1;
  resetRun();
  showScreen('playing');
  clock.getDelta();
  audio();
  spawnNpc();
  spawnNpc();
  return true;
}

function endRun(reason) {
  if (state.mode !== 'playing') return;
  state.mode = 'over';
  state.resultReason = reason;
  const best = Math.max(Number(localStorage.getItem('srpBest') || 0), state.score);
  localStorage.setItem('srpBest', String(best));
  dom.bestScore.textContent = String(best);
  dom.overEyebrow.textContent = reason === 'snapped' ? 'You snapped' : 'Shift complete';
  dom.overTitle.textContent = reason === 'snapped' ? 'The office won.' : 'Shift complete';
  dom.finalScore.textContent = String(state.score);
  dom.finalTags.textContent = String(state.tags);
  dom.finalLives.textContent = String(state.lives);
  dom.saveBtn.disabled = false;
  dom.saveBtn.textContent = 'Save score';
  dom.saveNote.textContent = `Playing as ${state.playerName}. Save your score to the leaderboard.`;
  dom.saveNote.className = 'field-note';
  loadScores();
  showScreen('over');
  sfx.error();
}

/* ---------------- menu ---------------- */

const defaultNote = 'The boss will yell it when tagged — write it in Arabic. اكتب اسمك بالعربي.';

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

function syncMuteButton() {
  dom.muteBtn.textContent = audioMuted ? 'Sound off' : 'Sound on';
  dom.muteBtn.setAttribute('aria-pressed', String(audioMuted));
}
dom.muteBtn.addEventListener('click', () => {
  audioMuted = !audioMuted;
  localStorage.setItem('srpMuted', audioMuted ? '1' : '0');
  syncMuteButton();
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
const GAME_ID = 'stress-relief';

const SAVE_FAIL_MESSAGES = {
  'permission-denied': 'Saving scores is turned off right now.',
  'resource-exhausted': 'Too many saves — wait a moment and try again.',
  unavailable: 'No connection — check your internet and retry.',
  default: 'Could not save right now — check your connection and retry.',
};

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
    mugs.textContent = `${entry.mugs} tagged`;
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
        mugs: state.tags,
      });
      state.resultSaved = true;
      dom.saveBtn.textContent = 'Saved';
      setSaveNote(`Saved — best score is now ${state.score}.`, 'ok');
    } else {
      await addDoc(scores, {
        name: state.playerName,
        score: state.score,
        mugs: state.tags,
        createdAt: serverTimestamp(),
      });
      state.resultSaved = true;
      dom.saveBtn.textContent = 'Saved';
      setSaveNote(`Saved as ${state.playerName}. You are on the leaderboard.`, 'ok');
    }
    await loadScores();
  } catch (error) {
    const code = typeof error?.code === 'string' ? error.code : 'default';
    console.warn('stress-relief: score save failed', code);
    setSaveNote(SAVE_FAIL_MESSAGES[code] || SAVE_FAIL_MESSAGES.default, 'error');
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

/* ---------------- camera & loop ---------------- */

const camTarget = new THREE.Vector3();
const camDesired = new THREE.Vector3();

function updateCamera(dt, mode) {
  if (mode === 'menu') {
    const t = performance.now() * 0.0001;
    camera.position.set(9 * K + Math.sin(t) * 16, 15, 1 * K + Math.cos(t) * 16);
    camera.lookAt(9 * K, 0.6, 1 * K);
    return;
  }
  camTarget.set(player.pos.x, 0.85, player.pos.z);
  camDesired.set(player.pos.x, 13.5, player.pos.z + 11.5);
  camera.position.lerp(camDesired, 1 - Math.exp(-4.5 * dt));
  if (state.shake > 0) {
    const s = state.shake * 0.5;
    camera.position.x += (Math.random() - 0.5) * s;
    camera.position.y += (Math.random() - 0.5) * s;
    camera.position.z += (Math.random() - 0.5) * s;
  }
  camera.lookAt(camTarget);
}

function addShake(v) { state.shake = Math.min(1.4, state.shake + v); }

const clock = new THREE.Clock();
let menuTime = 0;

function update(dt) {
  updateDoors(dt);
  updateAim();
  updatePlayer(dt);
  updateRush(dt);
  updateBoss(dt);
  updateGrump(dt);
  updateGrumpMugs(dt);

  for (const npc of [...npcs]) updateNpc(npc, dt);

  // regular spawns
  if (!state.rushActive) {
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0 && npcs.length < CONFIG.npcCap) {
      spawnNpc();
      state.spawnTimer = CONFIG.spawnEvery[0] + Math.random() * (CONFIG.spawnEvery[1] - CONFIG.spawnEvery[0]);
    }
    state.rushTimer -= dt;
    if (state.rushTimer <= 0) {
      startRush();
      state.rushTimer = CONFIG.rushEvery[0] + Math.random() * (CONFIG.rushEvery[1] - CONFIG.rushEvery[0]);
    }
  }

  updateBalls(dt);
  updateDebris(dt);
  updateSparks(dt);
  updateWildPrinters(dt);
  separateNpcs();

  state.timeLeft = Math.max(0, state.timeLeft - dt);
  const sec = Math.ceil(state.timeLeft);
  if (sec <= 10 && sec !== state.lastTickSecond) {
    state.lastTickSecond = sec;
    if (sec > 0) sfx.tick();
  }
  if (state.timeLeft <= 0) endRun('complete');

  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 2.4);
  updateHud();
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  if (state.mode === 'playing' && !state.paused) {
    update(dt);
    updateCamera(dt, 'game');
  } else if (state.mode === 'menu') {
    menuTime += dt;
    updateCamera(dt, 'menu');
    updateDebris(dt);
    updateSparks(dt);
    if (boss) updateBoss(dt);
    if (grump) updateGrump(dt);
    updateGrumpMugs(dt);
  }
  updateBubbles();
  renderer.render(scene, camera);
}

/* ---------------- boot ---------------- */

buildOffice();
buildPlayer();
buildBoss();
buildGrump();
buildHearts();
syncMuteButton();
showScreen('menu');
dom.menuNameInput.value = localStorage.getItem('srpName') || '';
dom.bestScore.textContent = localStorage.getItem('srpBest') || '0';
state.playerName = dom.menuNameInput.value || 'شوق';
bossLines = buildBossLines();
updateCamera(0, 'menu');
loadScores();
animate();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// smoke-test hooks
window.__srp = {
  state, CONFIG, player, npcs, doors, boss, grump, camera, scene, balls, colliders,
  startRun, endRun, startRush, spawnNpc, despawnNpc, tagNpc, tagBoss, tagGrump, throwMug,
  hitPlayer, update, updateCamera, resetRun, roomAt, NODES, ROOMS, sfx, buildPathToRoom, buildChasePath,
  loadScores, saveScore,
};
