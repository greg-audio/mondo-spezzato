const SUPABASE_URL = "https://" + String.fromCharCode(101,110,106,113,118,109,118,121,100,104,122,121,114,106,107,120,97,122,102,110,46,115,117,112,97,98,97,115,101,46,99,111);
const SUPABASE_ANON_KEY = 'sb_publishable_QLIgu_drujSyC3pbmEKyCw_ie-kLrdS';
const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let currentWorld = null;
let myPlayerId = localStorage.getItem('ms_player_id') || crypto.randomUUID();
localStorage.setItem('ms_player_id', myPlayerId);
let myUsername = localStorage.getItem('ms_username') || ('Viandante_' + Math.floor(1000 + Math.random() * 9000));
let myDNA = JSON.parse(localStorage.getItem('ms_dna') || '{"race":"Umano","hair":"corti","beard":"nessuna","horns":"nessuna","color":"#00ffff","isArtifact":false}');
window._raceCatalog = {};

let myAvatarMesh = null;
const otherPlayers = {};
const colliders = [];
const animatedEntities = [];

// 1. SCENA 3D & ILLUMINAZIONE
const container = document.getElementById('canvas-container');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x161024);
scene.fog = new THREE.FogExp2(0x161024, 0.00085);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 3500);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
container.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xfff2cc, 0x261a3d, 0.95));
const sunLight = new THREE.DirectionalLight(0xfff0d4, 1.0);
sunLight.position.set(120, 260, -180);
scene.add(sunLight);

const lightGlow = new THREE.PointLight(0xffd700, 3.0, 900);
lightGlow.position.set(0, 35, -7500);
scene.add(lightGlow);

const darkGlow = new THREE.PointLight(0x9b30ff, 3.0, 900);
darkGlow.position.set(0, 35, 7500);
scene.add(darkGlow);

// Stelle
const starGeo = new THREE.BufferGeometry();
const starPos = [];
for (let i = 0; i < 800; i++) starPos.push((Math.random() - 0.5) * 4000, 80 + Math.random() * 350, (Math.random() - 0.5) * 4000);
starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffeedd, size: 1.5 })));

// 2. TOPOGRAFIA 20x20 KM (TERRAFERMA CONTINUA + MARI ESTERNI + FIUME CENTRALE + AFFLUENTI + LAGHI)
function getWaterDepth(x, z) {
  // Mari costieri solo oltre +-6800m
  if (Math.abs(x) > 6800 || Math.abs(z) > 9200) return 14;
  // Grande Fiume Principale (largo 80m: z tra -40 e +40)
  if (Math.abs(z) < 40) return 6 * (1 - Math.abs(z) / 40);
  // Fiume Affluente Nord-Ovest (scende da -7000 a 0 lungo x ~ -1800)
  if (z < 0 && z > -7000 && Math.abs(x + 1800 - Math.sin(z * 0.0015) * 160) < 20) return 4;
  // Fiume Affluente Sud-Est (risale da +7000 a 0 lungo x ~ +1800)
  if (z > 0 && z < 7000 && Math.abs(x - 1800 - Math.sin(z * 0.0015) * 160) < 20) return 4;
  // 3 Laghi interni ben definiti
  const lakes = [[2600, -3600, 340], [-2600, 3600, 340], [1100, 420, 190]];
  for (const [lx, lz, lr] of lakes) {
    const d = Math.hypot(x - lx, z - lz);
    if (d < lr) return 7 * (1 - d / lr);
  }
  return 0;
}

function getTerrainHeight(x, z) {
  const depth = getWaterDepth(x, z);
  if (depth > 0) return -depth;
  // Corridoio pianeggiante lungo il fiume e lungo la Grande Strada Imperiale Nord-Sud (x tra -40 e +40)
  const riverFlat = Math.min(1, Math.max(0, (Math.abs(z) - 42) / 280));
  const roadFlat = Math.min(1, Math.max(0.15, (Math.abs(x) - 25) / 180));
  const hills = Math.sin(x * 0.0012) * Math.cos(z * 0.0012) * 32 + Math.sin(x * 0.004 + z * 0.003) * 9;
  const peaks = (Math.abs(x) > 3800 && Math.abs(x) < 6400) ? (Math.abs(Math.sin(x * 0.0009) * Math.cos(z * 0.0009)) * 115) : 0;
  return Math.max(0.6, (hills + peaks) * riverFlat * roadFlat);
}

function createGroundTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#332d3d';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1400; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(212,175,55,0.06)' : 'rgba(15,12,22,0.22)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 4, 4);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1600, 1600);
  return tex;
}

const groundGeo = new THREE.PlaneGeometry(20000, 20000, 220, 220);
groundGeo.rotateX(-Math.PI / 2);
const posAttr = groundGeo.attributes.position;
const colors = [];
for (let i = 0; i < posAttr.count; i++) {
  const vx = posAttr.getX(i), vz = posAttr.getZ(i);
  const vy = getTerrainHeight(vx, vz);
  posAttr.setY(i, vy);
  if (vy < 0) colors.push(0.06, 0.14, 0.25); // Fondale acqua
  else if (vy < 1.8) colors.push(0.65, 0.58, 0.42); // Rive e spiagge sabbiose
  else if (vy > 68) colors.push(vz < 0 ? 0.92 : 0.18, vz < 0 ? 0.94 : 0.09, vz < 0 ? 0.99 : 0.26); // Vette innevate / ossidiana
  else if (vz < -1000) colors.push(0.28, 0.34, 0.22); // Praterie e boschi della Luce (Nord)
  else if (vz > 1000) colors.push(0.20, 0.13, 0.26); // Terre crepuscolari/corrotte dell'Ombra (Sud)
  else colors.push(0.25, 0.23, 0.30); // Pianura centrale dell'Eterno Crepuscolo
}
groundGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
const ground = new THREE.Mesh(groundGeo, new THREE.MeshStandardMaterial({ map: createGroundTexture(), vertexColors: true, roughness: 0.88 }));
scene.add(ground);

// Superficie Acqua a livello y = -0.35 (sotto la terraferma che sta a y >= +0.6!)
const waterPlane = new THREE.Mesh(
  new THREE.PlaneGeometry(20000, 20000),
  new THREE.MeshStandardMaterial({ color: 0x1565c0, emissive: 0x072547, roughness: 0.15, metalness: 0.5, transparent: true, opacity: 0.86 })
);
waterPlane.rotation.x = -Math.PI / 2;
waterPlane.position.y = -0.35;
scene.add(waterPlane);

// 3. GRANDE STRADA IMPERIALE LASTRICATA (COLLEGA CAPITALE LUCE -> CREPUSCOLO -> CAPITALE OMBRA) & 3 PONTI
const roadMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(14, 15000),
  new THREE.MeshStandardMaterial({ color: 0x4a4254, roughness: 0.6, metalness: 0.25 })
);
roadMesh.rotation.x = -Math.PI / 2;
roadMesh.position.set(0, 0.65, 0);
scene.add(roadMesh);

// Costruisce i 3 Grandi Ponti sul Fiume Principale (x = -3000, 0, +3000)
[-3000, 0, 3000].forEach(bx => {
  const bGroup = new THREE.Group();
  const deck = new THREE.Mesh(new THREE.BoxGeometry(18, 0.9, 96), new THREE.MeshStandardMaterial({ color: 0xb8860b, metalness: 0.75, roughness: 0.25 }));
  deck.position.y = 0.55;
  const railL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.4, 96), new THREE.MeshStandardMaterial({ color: 0xffd700, metalness: 0.85 }));
  railL.position.set(-8.6, 1.3, 0);
  const railR = railL.clone(); railR.position.x = 8.6;
  const arch = new THREE.Mesh(new THREE.TorusGeometry(8.5, 0.5, 8, 24, Math.PI), new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.85 }));
  arch.position.set(0, 1.0, 0);
  bGroup.add(deck, railL, railR, arch);
  bGroup.position.set(bx, 0, 0);
  scene.add(bGroup);
});

// Lampioni Steampunk lungo la Grande Strada e attorno ai Ponti
for (let z = -300; z <= 300; z += 30) {
  if (Math.abs(z) < 48) continue;
  [-8, 8].forEach(lx => {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 4.4, 8), new THREE.MeshStandardMaterial({ color: 0x8b6508, metalness: 0.8 }));
    p.position.set(lx, 2.8, z);
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 10), new THREE.MeshBasicMaterial({ color: z < 0 ? 0xffe066 : 0xc084fc }));
    b.position.set(lx, 5.1, z);
    scene.add(p, b);
    colliders.push({ x: lx, z, r: 0.5 });
  });
}

// 4. ETICHETTE 3D & ALTARI MONUMENTALI DISTANTI 15 KM (-7500 e +7500)
function makeLabel(text, color = '#ffd700') {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 96;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(15, 10, 25, 0.82)';
  ctx.beginPath(); ctx.roundRect(20, 14, 472, 68, 16); ctx.fill();
  ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 25px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(text.slice(0, 30), 256, 56);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true }));
  sprite.scale.set(6.0, 1.15, 1);
  return sprite;
}

function buildAltar(x, z, isLight) {
  const g = new THREE.Group();
  const yBase = getTerrainHeight(x, z);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 5.8, 1.4, 16), new THREE.MeshStandardMaterial({ color: isLight ? 0xf5f5dc : 0x1c1626, metalness: 0.45 }));
  base.position.y = 0.7;
  const core = new THREE.Mesh(
    isLight ? new THREE.OctahedronGeometry(2.2, 0) : new THREE.ConeGeometry(2.4, 6.5, 6),
    new THREE.MeshStandardMaterial({ color: isLight ? 0xffd700 : 0x9b30ff, emissive: isLight ? 0xb8860b : 0x4b0082, emissiveIntensity: 0.75, metalness: 0.65 })
  );
  core.position.y = 4.6;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(3.6, 0.18, 10, 28), new THREE.MeshStandardMaterial({ color: isLight ? 0xffd700 : 0xbb66ff, emissive: isLight ? 0x664400 : 0x330066 }));
  ring.position.y = 4.6; ring.rotation.x = Math.PI / 2;
  const lbl = makeLabel(isLight ? '☀️ Altare della Luce (Nord)' : '🌑 Monolite dell\'Ombra (Sud)', isLight ? '#ffd700' : '#bb66ff');
  lbl.position.y = 8.8;
  g.add(base, core, ring, lbl);
  g.position.set(x, yBase, z);
  scene.add(g);
  colliders.push({ x, z, r: 5.5 });
  animatedEntities.push({ mesh: core, rotY: isLight ? 0.015 : -0.015 }, { mesh: ring, rotZ: 0.02 });
}
buildAltar(0, -7500, true);
buildAltar(0, 7500, false);

// Rocce e Boschi naturali distribuiti sulla terraferma
for (let i = 0; i < 260; i++) {
  const rx = Math.sin(i * 78.233) * 6400;
  const rz = Math.cos(i * 45.164) * 8500;
  if (Math.abs(rx) < 35 || getWaterDepth(rx, rz) > 0) continue;
  const ry = getTerrainHeight(rx, rz);
  if (i % 3 === 0) {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(3.0 + (i % 5), 1), new THREE.MeshStandardMaterial({ color: rz < 0 ? 0x635e6e : 0x291e38, roughness: 0.9 }));
    rock.position.set(rx, ry + 1.8, rz);
    scene.add(rock);
    colliders.push({ x: rx, z: rz, r: 2.6 });
  } else {
    const tree = new THREE.Group();
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.65, 4.5, 8), new THREE.MeshStandardMaterial({ color: 0x3b281c })); tr.position.y = 2.25;
    const cr = new THREE.Mesh(new THREE.SphereGeometry(2.6, 10, 8), new THREE.MeshStandardMaterial({ color: rz < -200 ? 0x2d6a4f : rz > 200 ? 0x3c1e54 : 0x405146 })); cr.position.y = 5.4;
    tree.add(tr, cr);
    tree.position.set(rx, ry, rz);
    scene.add(tree);
    colliders.push({ x: rx, z: rz, r: 0.9 });
  }
}

// 5. PERSONAGGIO 3D SCOLPITO (ZERO CUBI: TESTA SFERICA, OCCHI, BUSTO AFFUSOLATO, MANTELLO, ARTI CILINDRICI)
function buildAvatarMesh(dna, labelText = '') {
  const group = new THREE.Group();
  const isArt = Boolean(dna.isArtifact);
  const skinCol = dna.colore_pelle ? new THREE.Color(dna.colore_pelle) : new THREE.Color(isArt ? 0xc59b27 : 0xdcb896);
  const clothCol = new THREE.Color(isArt ? 0x3d311d : 0x261f36);
  const accentCol = new THREE.Color(dna.color || '#00ffff');

  const skinMat = new THREE.MeshStandardMaterial({ color: skinCol, metalness: isArt ? 0.85 : 0.12, roughness: isArt ? 0.25 : 0.6 });
  const clothMat = new THREE.MeshStandardMaterial({ color: clothCol, metalness: isArt ? 0.75 : 0.2, roughness: 0.48 });
  const glowMat = new THREE.MeshStandardMaterial({ color: accentCol, emissive: accentCol, emissiveIntensity: 0.9 });

  // Busto sagomato + Spallacci sferici + Cintura d'ottone
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.27, 0.96, 16), clothMat);
  torso.position.y = 1.32;
  const chestCore = new THREE.Mesh(new THREE.SphereGeometry(isArt ? 0.14 : 0.075, 12, 12), glowMat);
  chestCore.position.set(0, 1.46, 0.31);
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.31, 0.13, 16), new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.85 }));
  belt.position.y = 0.86;
  group.add(torso, chestCore, belt);

  // Arti cilindrici affusolati e arrotondati
  const shGeo = new THREE.SphereGeometry(0.16, 12, 12);
  const armGeo = new THREE.CylinderGeometry(0.105, 0.08, 0.78, 12);
  const legGeo = new THREE.CylinderGeometry(0.135, 0.095, 0.82, 12);

  const armL = new THREE.Group(); armL.position.set(-0.46, 1.68, 0);
  const aL = new THREE.Mesh(armGeo, skinMat); aL.position.y = -0.38;
  armL.add(new THREE.Mesh(shGeo, clothMat), aL);

  const armR = new THREE.Group(); armR.position.set(0.46, 1.68, 0);
  const aR = new THREE.Mesh(armGeo, skinMat); aR.position.y = -0.38;
  armR.add(new THREE.Mesh(shGeo, clothMat), aR);

  const legL = new THREE.Group(); legL.position.set(-0.18, 0.82, 0);
  const lL = new THREE.Mesh(legGeo, clothMat); lL.position.y = -0.41;
  legL.add(lL);

  const legR = new THREE.Group(); legR.position.set(0.18, 0.82, 0);
  const lR = new THREE.Mesh(legGeo, clothMat); lR.position.y = -0.41;
  legR.add(lR);

  group.add(armL, armR, legL, legR);
  group.userData = { legL, legR, armL, armR };

  // Collo & Testa sferica scolpita con Occhi luminosi
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.18, 12), skinMat);
  neck.position.y = 1.85;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.30, 18, 16), skinMat);
  head.scale.set(0.92, 1.08, 0.96);
  head.position.y = 2.14;

  const eyeGeo = new THREE.SphereGeometry(0.042, 10, 10);
  const eyeL = new THREE.Mesh(eyeGeo, glowMat); eyeL.position.set(-0.10, 2.16, 0.26);
  const eyeR = new THREE.Mesh(eyeGeo, glowMat); eyeR.position.set(0.10, 2.16, 0.26);
  group.add(neck, head, eyeL, eyeR);

  // Capelli scolpiti, Barba, Corna e Ali Meccaniche
  const hairMat = new THREE.MeshStandardMaterial({ color: accentCol, roughness: 0.4, metalness: isArt ? 0.7 : 0.1 });
  if (dna.hair && dna.hair !== 'rasati') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
    cap.position.set(0, 2.16, -0.02);
    group.add(cap);
    if (dna.hair === 'lunghi') {
      const mane = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.65, 14), hairMat);
      mane.position.set(0, 1.88, -0.14);
      group.add(mane);
    }
  }
  if (dna.beard && dna.beard !== 'nessuna') {
    const beard = new THREE.Mesh(new THREE.ConeGeometry(0.22, dna.beard === 'lunga' ? 0.55 : 0.25, 12), hairMat);
    beard.rotation.x = Math.PI;
    beard.position.set(0, dna.beard === 'lunga' ? 1.72 : 1.86, 0.22);
    group.add(beard);
  }
  if ((dna.horns && dna.horns !== 'nessuna') || dna.tratti_nativi === 'corna') {
    const hGeo = new THREE.ConeGeometry(0.065, 0.44, 10);
    const hMat = new THREE.MeshStandardMaterial({ color: 0x1e1b24, metalness: 0.7 });
    const lH = new THREE.Mesh(hGeo, hMat); lH.position.set(-0.18, 2.48, 0.04); lH.rotation.z = 0.25;
    const rH = new THREE.Mesh(hGeo, hMat); rH.position.set(0.18, 2.48, 0.04); rH.rotation.z = -0.25;
    group.add(lH, rH);
  }
  if (dna.tratti_nativi === 'ali_meccaniche') {
    const wingGeo = new THREE.CylinderGeometry(0.04, 0.28, 0.95, 6);
    const wingMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.85 });
    const wL = new THREE.Mesh(wingGeo, wingMat); wL.position.set(-0.55, 1.55, -0.26); wL.rotation.z = 0.85;
    const wR = new THREE.Mesh(wingGeo, wingMat); wR.position.set(0.55, 1.55, -0.26); wR.rotation.z = -0.85;
    group.add(wL, wR);
  }

  const hScale = Number(dna.altezza_scala) || 1.0;
  const bScale = Number(dna.corporatura) || 1.0;
  group.scale.set(bScale, hScale, bScale);

  if (labelText) {
    const lbl = makeLabel(labelText, dna.color || '#ffd700');
    lbl.position.y = 2.95;
    lbl.scale.set(3.4, 0.65, 1);
    group.add(lbl);
  }
  return group;
}

myAvatarMesh = buildAvatarMesh(myDNA, myUsername);
myAvatarMesh.position.set(0, getTerrainHeight(0, 65), 65);
scene.add(myAvatarMesh);

// 6. MOVIMENTO, TELECAMERA 360° & COLLISIONI
const keys = {};
let camAngle = 0, camPitch = 0.45, isDragging = false, prevX = 0, prevY = 0;

window.addEventListener('keydown', e => {
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) return;
  keys[e.key.toLowerCase()] = true;
});
window.addEventListener('keyup', e => keys[e.key.toLowerCase()] = false);

renderer.domElement.addEventListener('mousedown', e => { isDragging = true; prevX = e.clientX; prevY = e.clientY; });
window.addEventListener('mouseup', () => isDragging = false);
window.addEventListener('mousemove', e => {
  if (!isDragging) return;
  camAngle -= (e.clientX - prevX) * 0.007;
  camPitch = Math.max(0.16, Math.min(1.1, camPitch + (e.clientY - prevY) * 0.005));
  prevX = e.clientX; prevY = e.clientY;
});
renderer.domElement.addEventListener('touchstart', e => { isDragging = true; prevX = e.touches[0].clientX; prevY = e.touches[0].clientY; });
window.addEventListener('touchend', () => isDragging = false);
window.addEventListener('touchmove', e => {
  if (!isDragging) return;
  camAngle -= (e.touches[0].clientX - prevX) * 0.008;
  camPitch = Math.max(0.16, Math.min(1.1, camPitch + (e.touches[0].clientY - prevY) * 0.006));
  prevX = e.touches[0].clientX; prevY = e.touches[0].clientY;
});

function checkCollision(nx, nz) {
  if (Math.abs(nx) > 9500 || Math.abs(nz) > 9500) return true;
  const onBridge = (Math.abs(nz) < 48 && (Math.abs(nx) < 8.2 || Math.abs(nx + 3000) < 8.2 || Math.abs(nx - 3000) < 8.2));
  if (!onBridge && getWaterDepth(nx, nz) > 1.2) return true;
  for (const c of colliders) {
    if (Math.hypot(nx - c.x, nz - c.z) < c.r + 0.55) return true;
  }
  return false;
}

let lastSync = 0;
function updateMovement() {
  if (keys['q']) camAngle += 0.035;
  if (keys['e']) camAngle -= 0.035;

  let forward = 0, strafe = 0;
  if (keys['w'] || keys['arrowup']) forward += 1;
  if (keys['s'] || keys['arrowdown']) forward -= 1;
  if (keys['a'] || keys['arrowleft']) strafe -= 1;
  if (keys['d'] || keys['arrowright']) strafe += 1;

  const isMoving = forward !== 0 || strafe !== 0;
  if (isMoving) {
    const sin = Math.sin(camAngle), cos = Math.cos(camAngle);
    const vx = (-sin * forward + cos * strafe);
    const vz = (-cos * forward - sin * strafe);
    const len = Math.hypot(vx, vz) || 1;
    const speed = keys['shift'] ? 3.5 : 0.42;
    const dx = (vx / len) * speed;
    const dz = (vz / len) * speed;

    myAvatarMesh.rotation.y = Math.atan2(dx, dz);
    if (!checkCollision(myAvatarMesh.position.x + dx, myAvatarMesh.position.z)) myAvatarMesh.position.x += dx;
    if (!checkCollision(myAvatarMesh.position.x, myAvatarMesh.position.z + dz)) myAvatarMesh.position.z += dz;
    myAvatarMesh.position.y = getTerrainHeight(myAvatarMesh.position.x, myAvatarMesh.position.z);

    const swing = Math.sin(Date.now() * 0.012) * 0.55;
    myAvatarMesh.userData.legL.rotation.x = swing;
    myAvatarMesh.userData.legR.rotation.x = -swing;
    myAvatarMesh.userData.armL.rotation.x = -swing * 0.8;
    myAvatarMesh.userData.armR.rotation.x = swing * 0.8;
  } else {
    myAvatarMesh.userData.legL.rotation.x = 0;
    myAvatarMesh.userData.legR.rotation.x = 0;
    myAvatarMesh.userData.armL.rotation.x = 0;
    myAvatarMesh.userData.armR.rotation.x = 0;
  }

  const dist = 11;
  camera.position.x = myAvatarMesh.position.x + Math.sin(camAngle) * dist * Math.cos(camPitch);
  camera.position.z = myAvatarMesh.position.z + Math.cos(camAngle) * dist * Math.cos(camPitch);
  camera.position.y = myAvatarMesh.position.y + 1.8 + Math.sin(camPitch) * dist;
  camera.lookAt(myAvatarMesh.position.x, myAvatarMesh.position.y + 1.8, myAvatarMesh.position.z);

  if (isMoving && currentWorld && Date.now() - lastSync > 1200) {
    lastSync = Date.now();
    supabaseClient.from('avatars').upsert({
      user_id: myPlayerId, world_id: currentWorld.id,
      pos_x: myAvatarMesh.position.x, pos_z: myAvatarMesh.position.z, visual_dna: myDNA
    });
  }
}

function teleportTo(x, z) {
  myAvatarMesh.position.set(x, getTerrainHeight(x, z), z);
}

function drawMinimap() {
  const mm = document.getElementById('minimap');
  if (!mm || !myAvatarMesh) return;
  const ctx = mm.getContext('2d');
  ctx.clearRect(0, 0, 130, 130);
  const scale = 0.0075;
  const cx = 65, cy = 65;
  const gps = document.getElementById('gps-coords');
  if (gps) gps.innerText = `X: ${Math.round(myAvatarMesh.position.x)} | Z: ${Math.round(myAvatarMesh.position.z)}`;

  const riverY = cy + (0 - myAvatarMesh.position.z) * scale;
  ctx.fillStyle = '#1b6ca8';
  ctx.fillRect(0, riverY - 2, 130, 4);

  const drawDot = (wx, wz, col, r) => {
    const dx = cx + (wx - myAvatarMesh.position.x) * scale;
    const dy = cy + (wz - myAvatarMesh.position.z) * scale;
    if (Math.hypot(dx - cx, dy - cy) < 62) {
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(dx, dy, r, 0, Math.PI * 2); ctx.fill();
    }
  };
  drawDot(0, -7500, '#ffd700', 5);
  drawDot(0, 7500, '#9b30ff', 5);
  [-3000, 0, 3000].forEach(bx => drawDot(bx, 0, '#d4af37', 2.5));
  colliders.forEach(c => { if (c.r > 1.8) drawDot(c.x, c.z, '#e0b0ff', 2.5); });
  ctx.fillStyle = '#00ffff'; ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill();
}

// 7. RENDERING ENTITÀ CREATE DALLE DIVINITÀ
function renderEntity3D(ent) {
  const vp = ent.visual_params || {};
  const col = new THREE.Color(vp.color || '#d4af37');
  const s = vp.scala || 1;
  const g = new THREE.Group();

  if (vp.is_npc) {
    const npc = buildAvatarMesh({ color: vp.color, isArtifact: vp.isArtifact, hair: 'corti', horns: ent.created_by === 'dark' ? 'punte' : 'nessuna', ...vp }, ent.name);
    npc.position.set(ent.pos_x, getTerrainHeight(ent.pos_x, ent.pos_z), ent.pos_z);
    scene.add(npc);
    colliders.push({ x: ent.pos_x, z: ent.pos_z, r: 0.7 });
    animatedEntities.push({ mesh: npc, rotY: 0.008 });
    return;
  }

  if (vp.procedural_script) {
    try {
      const factory = new Function('THREE', 'group', 'window', 'document', 'fetch', 'localStorage', vp.procedural_script);
      const tickFn = factory(THREE, g, undefined, undefined, undefined, undefined);
      if (typeof tickFn === 'function') animatedEntities.push({ customTick: tickFn });
    } catch (e) {}
  } else if (vp.custom_blueprint && Array.isArray(vp.parti) && vp.parti.length > 0) {
    vp.parti.forEach(pt => {
      let geo;
      if (pt.geo === 'sfera') geo = new THREE.SphereGeometry(0.6, 14, 12);
      else if (pt.geo === 'cono') geo = new THREE.ConeGeometry(0.6, 1.2, 8);
      else if (pt.geo === 'toro') geo = new THREE.TorusGeometry(0.7, 0.14, 8, 20);
      else if (pt.geo === 'cristallo') geo = new THREE.OctahedronGeometry(0.65, 0);
      else if (pt.geo === 'arco') geo = new THREE.TorusGeometry(0.8, 0.15, 8, 16, Math.PI);
      else geo = new THREE.CylinderGeometry(0.5, 0.5, 1, 12);
      const pCol = new THREE.Color(pt.color || '#d4af37');
      const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: pCol, metalness: pt.metallo ? 0.75 : 0.2, roughness: 0.3, emissive: pt.luce ? pCol : 0x000000, emissiveIntensity: pt.luce ? 0.65 : 0 }));
      mesh.position.set(pt.px || 0, pt.py || 0.5, pt.pz || 0);
      mesh.rotation.set(pt.rx || 0, pt.ry || 0, pt.rz || 0);
      mesh.scale.set(pt.sx || 1, pt.sy || 1, pt.sz || 1);
      g.add(mesh);
      if (pt.ruotaY) animatedEntities.push({ mesh, rotY: pt.ruotaY });
    });
  } else {
    const forma = vp.forma || (ent.entity_type === 'fauna' ? 'creatura_meccanica' : ent.entity_type === 'flora' ? 'cristallo' : 'torre_ingranaggi');
    const mat = new THREE.MeshStandardMaterial({ color: col, metalness: 0.6, roughness: 0.3 });
    const glowMat = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.55 });
    if (forma === 'cupola_aether') {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 3.0, 2.0, 14), mat); b.position.y = 1.0;
      const d = new THREE.Mesh(new THREE.SphereGeometry(2.4, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), glowMat); d.position.y = 2.0;
      g.add(b, d);
    } else if (forma === 'obelisco_runico') {
      const sp = new THREE.Mesh(new THREE.ConeGeometry(1.6, 7.5, 5), mat); sp.position.y = 3.75;
      const rg = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.16, 8, 20), glowMat); rg.position.y = 4.8; rg.rotation.x = Math.PI / 2;
      g.add(sp, rg); animatedEntities.push({ mesh: rg, rotY: 0.03 });
    } else if (forma === 'cristallo') {
      const cr = new THREE.Mesh(new THREE.OctahedronGeometry(1.1, 0), glowMat); cr.position.y = 1.5;
      g.add(cr); animatedEntities.push({ mesh: cr, rotY: 0.025 });
    } else {
      const tw = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.2, 6.0, 12), mat); tw.position.y = 3.0;
      const gr = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.24, 8, 16), glowMat); gr.position.y = 4.6; gr.rotation.x = Math.PI / 2;
      g.add(tw, gr); animatedEntities.push({ mesh: gr, rotY: -0.025 });
    }
  }

  const lbl = makeLabel(ent.name, vp.color || '#ffd700');
  lbl.position.y = 6.8;
  g.add(lbl);
  g.scale.set(s, s, s);
  g.position.set(ent.pos_x, getTerrainHeight(ent.pos_x, ent.pos_z), ent.pos_z);
  scene.add(g);
  colliders.push({ x: ent.pos_x, z: ent.pos_z, r: 2.3 * s });

  if (vp.is_portal || ent.entity_type === 'portale' || ent.entity_type === 'insediamento') {
    const ps = document.getElementById('portal-select');
    if (ps) {
      const o = document.createElement('option');
      o.value = `${ent.pos_x},${ent.pos_z + 15}`;
      o.text = `🌀 ${ent.name} (${Math.round(ent.pos_x)}, ${Math.round(ent.pos_z)})`;
      ps.appendChild(o);
    }
  }
}

async function initGame() {
  document.getElementById('player-name').innerText = myUsername;
  document.getElementById('nick-input').value = myUsername;

  const { data: world } = await supabaseClient.from('worlds').select('*').eq('slug', 'steampunk-1').single();
  if (!world) return;
  currentWorld = world;
  document.getElementById('world-title').innerText = `⚙️ ${world.official_name} (Era ${world.current_era})`;
  document.getElementById('deities-subtitle').innerText = `☀️ ${world.deity_light_name} vs 🌑 ${world.deity_dark_name}`;

  const { data: ents } = await supabaseClient.from('world_entities').select('*').eq('world_id', world.id);
  if (ents) ents.forEach(renderEntity3D);

  const { data: races } = await supabaseClient.from('divine_primitives').select('*').eq('world_id', world.id).eq('category', 'razza_giocabile');
  const sel = document.getElementById('race-select');
  if (races && sel) {
    races.forEach(r => {
      window._raceCatalog[r.name] = r.rules || {};
      const opt = document.createElement('option');
      opt.value = r.name + '|' + Boolean(r.rules?.is_artefatto);
      opt.text = (r.rules?.is_artefatto ? '⚙️ ' : '✨ ') + r.name + ` (HP ${(r.rules?.bonus_hp||0)>=0?'+':''}${r.rules?.bonus_hp||0} | Mana ${(r.rules?.bonus_mana||0)>=0?'+':''}${r.rules?.bonus_mana||0})`;
      sel.appendChild(opt);
    });
    sel.onchange = () => {
      const rName = sel.value.split('|')[0];
      const info = window._raceCatalog[rName];
      const box = document.getElementById('race-details-box');
      if (!box) return;
      box.innerHTML = info
        ? `<b>${rName}</b>: ${info.descrizione || ''}<br>✨ <b>Abilità:</b> ${info.abilita_passiva || '-'} | ⚠️ <b>Debolezza:</b> ${info.debolezza || '-'}<br>📏 Altezza: ${info.altezza_scala||1}x | 💪 Corporatura: ${info.corporatura||1}x | ❤️ HP: ${100 + (info.bonus_hp||0)} | 💧 Mana: ${100 + (info.bonus_mana||0)}`
        : 'Razza base del Mondo Spezzato (HP 100 | Mana 100).';
    };
  }
}

// 8. MODALI, AVATAR & PREGHIERE
function closeModals() { document.querySelectorAll('.modal').forEach(m => m.classList.remove('active')); }

async function openModal(id) {
  closeModals();
  document.getElementById(id).classList.add('active');
  if (!currentWorld) return;

  if (id === 'modal-pray') {
    const { data } = await supabaseClient.from('player_prayers').select('*').eq('world_id', currentWorld.id).order('created_at', { ascending: false }).limit(6);
    let hist = document.getElementById('prayers-history');
    if (!hist) {
      hist = document.createElement('div'); hist.id = 'prayers-history'; hist.style.marginTop = '12px';
      document.getElementById('modal-pray').appendChild(hist);
    }
    hist.innerHTML = '<div style="font-size:12px;color:#d4af37;margin-bottom:6px;">📜 Ultime Preghiere agli Altari:</div>' +
      (data?.length ? data.map(p => `<div class="card-item ${p.target_deity === 'dark' ? 'card-dark' : ''}"><b>${p.username}</b> (${p.processed ? '✅ Letta dalle IA' : '⏳ In attesa'}): "${p.prayer_text}"</div>`).join('') : '<div class="card-item">Nessuna preghiera ancora inviata.</div>');
  }
  if (id === 'modal-divine') {
    const { data } = await supabaseClient.from('divine_logs').select('*').eq('world_id', currentWorld.id).order('created_at', { ascending: false }).limit(15);
    document.getElementById('divine-logs-list').innerHTML = data?.length ? data.map(l => `<div class="card-item ${l.speaker === 'dark' ? 'card-dark' : ''}"><b>[Turno ${l.turn_number} - ${l.speaker.toUpperCase()}]</b>: ${l.message}</div>`).join('') : '<div class="card-item">Nessuna voce ancora udita.</div>';
  }
  if (id === 'modal-laws') {
    const { data } = await supabaseClient.from('divine_primitives').select('*').eq('world_id', currentWorld.id).order('created_at', { ascending: false });
    document.getElementById('primitives-list').innerHTML = data?.length ? data.map(p => `<div class="card-item ${p.creator === 'dark' ? 'card-dark' : ''}"><b>${p.name}</b> <i>(${p.category})</i><br>${p.rules?.descrizione || ''}</div>`).join('') : '<div class="card-item">Nessuna legge ancora forgiata.</div>';
  }
  if (id === 'modal-book') {
    const { data } = await supabaseClient.from('world_chapters').select('*').eq('world_id', currentWorld.id).order('chapter_number', { ascending: false });
    document.getElementById('chapters-list').innerHTML = data?.length ? data.map(c => `<div class="card-item"><h3 style="color:#ffd700;margin-bottom:4px;">${c.title}</h3><p>${c.content}</p></div>`).join('') : '<div class="card-item">Il Libro del Mondo verrà scritto domenica sera (o con ?force_chapter=true).</div>';
  }
}

async function saveAvatarDNA() {
  const [raceName, isArt] = document.getElementById('race-select').value.split('|');
  const newNick = document.getElementById('nick-input').value.trim();
  if (newNick) {
    myUsername = newNick;
    localStorage.setItem('ms_username', myUsername);
    document.getElementById('player-name').innerText = myUsername;
  }
  const rMeta = (window._raceCatalog && window._raceCatalog[raceName]) || {};
  myDNA = {
    race: raceName,
    hair: document.getElementById('hair-select').value,
    beard: document.getElementById('beard-select').value,
    horns: document.getElementById('horns-select').value,
    color: document.getElementById('color-select').value,
    isArtifact: isArt === 'true',
    altezza_scala: rMeta.altezza_scala || 1,
    corporatura: rMeta.corporatura || 1,
    tratti_nativi: rMeta.tratti_nativi || 'nessuno',
    colore_pelle: rMeta.colore_pelle || null
  };
  localStorage.setItem('ms_dna', JSON.stringify(myDNA));
  document.getElementById('hp-val').innerText = 100 + (Number(rMeta.bonus_hp) || 0);
  document.getElementById('mana-val').innerText = 100 + (Number(rMeta.bonus_mana) || 0);

  const oldPos = myAvatarMesh.position.clone();
  scene.remove(myAvatarMesh);
  myAvatarMesh = buildAvatarMesh(myDNA, myUsername);
  myAvatarMesh.position.copy(oldPos);
  scene.add(myAvatarMesh);

  if (currentWorld) {
    await supabaseClient.from('profiles').upsert({ id: myPlayerId, username: myUsername });
    await supabaseClient.from('avatars').upsert({
      user_id: myPlayerId, world_id: currentWorld.id,
      race_name: raceName, is_artifact_race: myDNA.isArtifact, visual_dna: myDNA
    });
  }
  closeModals();
}

async function sendPrayer() {
  const target = document.getElementById('prayer-target').value;
  const text = document.getElementById('prayer-text').value.trim();
  if (!text || !currentWorld) return;
  const { error } = await supabaseClient.from('player_prayers').insert({
    world_id: currentWorld.id, user_id: myPlayerId,
    username: myUsername, target_deity: target, prayer_text: text
  });
  if (error) { alert('Errore invio: ' + error.message); return; }
  document.getElementById('prayer-text').value = '';
  openModal('modal-pray');
}

function animate() {
  requestAnimationFrame(animate);
  updateMovement();
  drawMinimap();
  animatedEntities.forEach(a => {
    if (a.rotX) a.mesh.rotation.x += a.rotX;
    if (a.rotY) a.mesh.rotation.y += a.rotY;
    if (a.rotZ) a.mesh.rotation.z += a.rotZ;
    if (a.customTick) { try { a.customTick(Date.now() * 0.001); } catch (e) {} }
  });
  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

initGame();
animate();
