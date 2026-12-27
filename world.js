const SUPABASE_URL = "https://" + String.fromCharCode(101,110,106,113,118,109,118,121,100,104,122,121,114,106,107,120,97,122,102,110,46,115,117,112,97,98,97,115,101,46,99,111);
const SUPABASE_ANON_KEY = 'sb_publishable_QLIgu_drujSyC3pbmEKyCw_ie-kLrdS';
const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let currentWorld = null;
let myPlayerId = localStorage.getItem('ms_player_id') || crypto.randomUUID();
localStorage.setItem('ms_player_id', myPlayerId);
let myUsername = localStorage.getItem('ms_username') || ('Viandante_' + Math.floor(1000 + Math.random() * 9000));
let myDNA = JSON.parse(localStorage.getItem('ms_dna') || '{"race":"Umano","hair":"corti","beard":"nessuna","horns":"nessuna","color":"#00ffff","isArtifact":false}');

let myAvatarMesh = null;
const otherPlayers = {};
const colliders = []; // Lista ostacoli solidi {x, z, r}
const animatedEntities = [];

// 1. SCENA 3D STEAMPUNK AVANZATA
const container = document.getElementById('canvas-container');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x130d1f);
scene.fog = new THREE.FogExp2(0x130d1f, 0.011);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 3200);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
container.appendChild(renderer.domElement);

// Luci ambientali e direzionali
scene.add(new THREE.HemisphereLight(0xffeeb1, 0x221638, 0.85));
const dirLight = new THREE.DirectionalLight(0xfff0d4, 0.9);
dirLight.position.set(20, 45, -20);
scene.add(dirLight);

const lightGlow = new THREE.PointLight(0xffd700, 2.5, 80);
lightGlow.position.set(0, 10, -25);
scene.add(lightGlow);

const darkGlow = new THREE.PointLight(0x9b30ff, 2.5, 80);
darkGlow.position.set(0, 10, 25);
scene.add(darkGlow);

// Texture procedurale terreno pietroso/steampunk
function createGroundTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#241e2e';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1200; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,215,0,0.04)' : 'rgba(0,0,0,0.18)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
  }
  ctx.strokeStyle = 'rgba(184,134,11,0.12)';
  ctx.strokeRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(36, 36);
  return tex;
}

// Funzione topografica regionale (6000x6000m): valli, colline, montagne a Nord e Sud, pianura lungo il fiume
// Topografia 20x20km con Mari (Ovest/Est), Grande Fiume (z=0), 2 Affluenti e 3 Laghi
function getWaterDepth(x, z) {
  // Mare a Ovest (x < -6500) e Mare a Est (x > +6500)
  if (Math.abs(x) > 6500) return Math.min(25, (Math.abs(x) - 6500) * 0.04);
  // Grande Fiume Principale (largo 90m: z tra -45 e +45)
  if (Math.abs(z) < 45) return 6 * (1 - Math.abs(z) / 45);
  // Affluente Nord-Ovest (x ~ -2200, z < 0)
  if (z < 0 && Math.abs(x + 2200 - Math.sin(z * 0.002) * 180) < 22) return 4;
  // Affluente Sud-Est (x ~ +2200, z > 0)
  if (z > 0 && Math.abs(x - 2200 - Math.sin(z * 0.002) * 180) < 22) return 4;
  // 3 Laghi: Lago Solare (2800, -3500), Lago dell'Abisso (-2800, 3500), Specchio Crepuscolo (1400, 350)
  const lakes = [[2800, -3500, 380], [-2800, 3500, 380], [1400, 350, 220]];
  for (const [lx, lz, lr] of lakes) {
    const d = Math.hypot(x - lx, z - lz);
    if (d < lr) return 8 * (1 - d / lr);
  }
  return 0;
}

function getTerrainHeight(x, z) {
  const depth = getWaterDepth(x, z);
  if (depth > 0) return -depth;
  const distRiver = Math.abs(z);
  const valleyMask = Math.min(1, Math.max(0, (distRiver - 45) / 380));
  const hills = Math.sin(x * 0.0012) * Math.cos(z * 0.0012) * 36 + Math.sin(x * 0.004 + z * 0.003) * 11;
  const peaks = (Math.abs(x) > 4200 && Math.abs(x) < 6200 || Math.abs(z) > 8200) ? (Math.abs(Math.sin(x * 0.0009) * Math.cos(z * 0.0009)) * 125) : 0;
  return Math.max(0.2, (hills + peaks) * valleyMask);
}

const groundGeo = new THREE.PlaneGeometry(20000, 20000, 200, 200);
groundGeo.rotateX(-Math.PI / 2);
const posAttr = groundGeo.attributes.position;
const colors = [];
for (let i = 0; i < posAttr.count; i++) {
  const vx = posAttr.getX(i), vz = posAttr.getZ(i);
  const vy = getTerrainHeight(vx, vz);
  posAttr.setY(i, vy);
  if (vy < 0) colors.push(0.08, 0.14, 0.24); // Fondale marino/fluviale
  else if (vy < 2.2) colors.push(0.68, 0.62, 0.46); // Spiagge e rive sabbiose
  else if (vy > 75) colors.push(vz < 0 ? 0.92 : 0.16, vz < 0 ? 0.94 : 0.07, vz < 0 ? 0.99 : 0.24);
  else if (vz < -1200) colors.push(0.24, 0.26, 0.19);
  else if (vz > 1200) colors.push(0.15, 0.09, 0.21);
  else colors.push(0.19, 0.17, 0.26);
}
groundGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
const ground = new THREE.Mesh(groundGeo, new THREE.MeshStandardMaterial({ map: createGroundTexture(), vertexColors: true, roughness: 0.88 }));
scene.add(ground);

// Superficie Acqua Globale (Mari, Grande Fiume, Affluenti e Laghi a livello y = -0.3)
const waterPlane = new THREE.Mesh(
  new THREE.PlaneGeometry(20000, 20000),
  new THREE.MeshStandardMaterial({ color: 0x1565c0, emissive: 0x06213e, roughness: 0.12, metalness: 0.55, transparent: true, opacity: 0.88 })
);
waterPlane.rotation.x = -Math.PI / 2;
waterPlane.position.y = -0.3;
scene.add(waterPlane);

// Stelle nel cielo
const starGeo = new THREE.BufferGeometry();
const starPos = [];
for (let i = 0; i < 600; i++) {
  starPos.push((Math.random() - 0.5) * 300, 25 + Math.random() * 90, (Math.random() - 0.5) * 300);
}
starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffeedd, size: 0.6 })));

// Fiume dell'Eterno Crepuscolo & Ponte d'Ottone con Ingranaggi


const bridgeGroup = new THREE.Group();
const deck = new THREE.Mesh(new THREE.BoxGeometry(6, 0.35, 7.5), new THREE.MeshStandardMaterial({ color: 0xb8860b, metalness: 0.75, roughness: 0.25 }));
deck.position.y = 0.25;
const railL = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.3, 105), new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.8 }));
railL.position.set(-2.85, 0.8, 0);
const railR = railL.clone(); railR.position.x = 2.85;
const gearL = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.14, 8, 16), new THREE.MeshStandardMaterial({ color: 0xffd700, metalness: 0.85 }));
gearL.position.set(-3.1, 1.1, 0); gearL.rotation.y = Math.PI / 2;
const gearR = gearL.clone(); gearR.position.x = 3.1;
bridgeGroup.add(deck, railL, railR, gearL, gearR);
scene.add(bridgeGroup);
animatedEntities.push({ mesh: gearL, rotX: 0.02 }, { mesh: gearR, rotX: -0.02 });

// Etichette 3D fluttuanti (Sprite)
function makeLabel(text, color = '#ffd700') {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 96;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(15, 10, 25, 0.78)';
  ctx.beginPath(); ctx.roundRect(24, 16, 464, 64, 16); ctx.fill();
  ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 26px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(text.slice(0, 30), 256, 56);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true }));
  sprite.scale.set(5.5, 1.05, 1);
  return sprite;
}

// Altari Monumentali con Collisioni
function buildAltar(x, z, isLight) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.2, 0.8, 12), new THREE.MeshStandardMaterial({ color: isLight ? 0xf5f5dc : 0x1c1626, metalness: 0.4 }));
  base.position.y = 0.4;
  const core = new THREE.Mesh(
    isLight ? new THREE.OctahedronGeometry(1.3, 0) : new THREE.ConeGeometry(1.4, 3.8, 5),
    new THREE.MeshStandardMaterial({ color: isLight ? 0xffd700 : 0x9b30ff, emissive: isLight ? 0xb8860b : 0x4b0082, emissiveIntensity: 0.7, metalness: 0.6 })
  );
  core.position.y = 2.6;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.12, 8, 24), new THREE.MeshStandardMaterial({ color: isLight ? 0xffd700 : 0xbb66ff, emissive: isLight ? 0x664400 : 0x330066 }));
  ring.position.y = 2.6; ring.rotation.x = Math.PI / 2;
  const lbl = makeLabel(isLight ? '☀️ Altare della Luce' : '🌑 Monolite dell\'Ombra', isLight ? '#ffd700' : '#bb66ff');
  lbl.position.y = 5.2;
  g.add(base, core, ring, lbl);
  g.position.set(x, 0, z);
  scene.add(g);
  colliders.push({ x, z, r: 3.1 });
  animatedEntities.push({ mesh: core, rotY: isLight ? 0.015 : -0.015 }, { mesh: ring, rotZ: 0.02 });
}
buildAltar(0, -25, true);
buildAltar(0, 25, false);

// Lampioni Steampunk lungo il viale centrale
[[-4, -10], [4, -10], [-4, 10], [4, 10], [-4, -18], [4, -18], [-4, 18], [4, 18]].forEach(([lx, lz]) => {
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 3.4, 8), new THREE.MeshStandardMaterial({ color: 0x8b6508, metalness: 0.8 }));
  pole.position.set(lx, 1.7, lz);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 10), new THREE.MeshBasicMaterial({ color: lz < 0 ? 0xffe066 : 0xc084fc }));
  bulb.position.set(lx, 3.5, lz);
  scene.add(pole, bulb);
  colliders.push({ x: lx, z: lz, r: 0.45 });
});

// 2. AVATAR ARTICOLATO CON GAMBE, BRACCIA & NOME
function buildAvatarMesh(dna, labelText = '') {
  const group = new THREE.Group();
  const isArt = Boolean(dna.isArtifact);
  const skinCol = isArt ? 0xc59b27 : 0xdcb896;
  const clothCol = isArt ? 0x3d311d : 0x261f36;
  const accentCol = new THREE.Color(dna.color || '#00ffff');

  const skinMat = new THREE.MeshStandardMaterial({ color: skinCol, metalness: isArt ? 0.85 : 0.12, roughness: isArt ? 0.25 : 0.65 });
  const clothMat = new THREE.MeshStandardMaterial({ color: clothCol, metalness: isArt ? 0.75 : 0.2, roughness: 0.5 });
  const glowMat = new THREE.MeshStandardMaterial({ color: accentCol, emissive: accentCol, emissiveIntensity: 0.85 });

  // Busto anatomico affusolato + Spallacci + Cintura
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.28, 0.95, 14), clothMat);
  torso.position.y = 1.32;
  const chestCore = new THREE.Mesh(new THREE.SphereGeometry(isArt ? 0.14 : 0.08, 12, 12), glowMat);
  chestCore.position.set(0, 1.45, 0.31);
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.31, 0.14, 14), new THREE.MeshStandardMaterial({ color: 0xb8860b, metalness: 0.8 }));
  belt.position.y = 0.86;
  group.add(torso, chestCore, belt);

  // Spalle arrotondate, Braccia e Gambe cilindriche affusolate con stivali
  const shoulderGeo = new THREE.SphereGeometry(0.16, 10, 10);
  const armGeo = new THREE.CylinderGeometry(0.11, 0.08, 0.78, 10);
  const legGeo = new THREE.CylinderGeometry(0.14, 0.10, 0.82, 10);

  const armL = new THREE.Group(); armL.position.set(-0.46, 1.68, 0);
  const shL = new THREE.Mesh(shoulderGeo, clothMat);
  const aMeshL = new THREE.Mesh(armGeo, skinMat); aMeshL.position.y = -0.38;
  armL.add(shL, aMeshL);

  const armR = new THREE.Group(); armR.position.set(0.46, 1.68, 0);
  const shR = new THREE.Mesh(shoulderGeo, clothMat);
  const aMeshR = new THREE.Mesh(armGeo, skinMat); aMeshR.position.y = -0.38;
  armR.add(shR, aMeshR);

  const legL = new THREE.Group(); legL.position.set(-0.18, 0.82, 0);
  const lMeshL = new THREE.Mesh(legGeo, clothMat); lMeshL.position.y = -0.41;
  legL.add(lMeshL);

  const legR = new THREE.Group(); legR.position.set(0.18, 0.82, 0);
  const lMeshR = new THREE.Mesh(legGeo, clothMat); lMeshR.position.y = -0.41;
  legR.add(lMeshR);

  group.add(armL, armR, legL, legR);
  group.userData = { legL, legR, armL, armR };

  // Collo & Testa sferica scolpita con Occhi luminosi
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.18, 10), skinMat);
  neck.position.y = 1.85;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.30, 16, 14), skinMat);
  head.scale.set(0.92, 1.08, 0.96);
  head.position.y = 2.14;

  const eyeGeo = new THREE.SphereGeometry(0.042, 8, 8);
  const eyeL = new THREE.Mesh(eyeGeo, glowMat); eyeL.position.set(-0.10, 2.16, 0.26);
  const eyeR = new THREE.Mesh(eyeGeo, glowMat); eyeR.position.set(0.10, 2.16, 0.26);
  group.add(neck, head, eyeL, eyeR);

  // Capelli scolpiti / Cresta / Visore
  const hairMat = new THREE.MeshStandardMaterial({ color: accentCol, roughness: 0.4, metalness: isArt ? 0.7 : 0.1 });
  if (dna.hair && dna.hair !== 'rasati') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
    cap.position.set(0, 2.16, -0.02);
    group.add(cap);
    if (dna.hair === 'lunghi') {
      const mane = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.65, 12), hairMat);
      mane.position.set(0, 1.88, -0.14);
      group.add(mane);
    }
  }
  if (dna.beard && dna.beard !== 'nessuna') {
    const beard = new THREE.Mesh(new THREE.ConeGeometry(0.22, dna.beard === 'lunga' ? 0.55 : 0.25, 10), hairMat);
    beard.rotation.x = Math.PI;
    beard.position.set(0, dna.beard === 'lunga' ? 1.72 : 1.86, 0.22);
    group.add(beard);
  }
  if (dna.horns && dna.horns !== 'nessuna') {
    const hGeo = new THREE.ConeGeometry(0.065, 0.44, 8);
    const hMat = new THREE.MeshStandardMaterial({ color: 0x1e1b24, metalness: 0.7 });
    const lH = new THREE.Mesh(hGeo, hMat); lH.position.set(-0.18, 2.48, 0.04); lH.rotation.z = 0.25;
    const rH = new THREE.Mesh(hGeo, hMat); rH.position.set(0.18, 2.48, 0.04); rH.rotation.z = -0.25;
    group.add(lH, rH);
  }
  if (labelText) {
    const lbl = makeLabel(labelText, dna.color || '#ffd700');
    lbl.position.y = 2.95;
    lbl.scale.set(3.4, 0.65, 1);
    group.add(lbl);
  }
  return group;
}

myAvatarMesh = buildAvatarMesh(myDNA, myUsername);
myAvatarMesh.position.set(0, 0, 58);
scene.add(myAvatarMesh);

// 3. CONTROLLI TELECAMERA 360°, MOVIMENTO RELATIVO & COLLISIONI
const keys = {};
let camAngle = 0; // Angolo orizzontale telecamera
let camPitch = 0.48; // Altezza visuale
let isDragging = false, prevX = 0, prevY = 0;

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
  camPitch = Math.max(0.18, Math.min(1.1, camPitch + (e.clientY - prevY) * 0.005));
  prevX = e.clientX; prevY = e.clientY;
});

renderer.domElement.addEventListener('touchstart', e => { isDragging = true; prevX = e.touches[0].clientX; prevY = e.touches[0].clientY; });
window.addEventListener('touchend', () => isDragging = false);
window.addEventListener('touchmove', e => {
  if (!isDragging) return;
  camAngle -= (e.touches[0].clientX - prevX) * 0.008;
  camPitch = Math.max(0.18, Math.min(1.1, camPitch + (e.touches[0].clientY - prevY) * 0.006));
  prevX = e.touches[0].clientX; prevY = e.touches[0].clientY;
});

function checkCollision(nx, nz) {
  if (Math.abs(nx) > 74 || Math.abs(nz) > 74) return true;
  // Blocca attraversamento fiume tranne sul ponte centrale (x tra -2.6 e 2.6)
  if (Math.abs(nz) < 2.3 && Math.abs(nx) > 2.6) return true;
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
    const speed = 0.17;
    const dx = (vx / len) * speed;
    const dz = (vz / len) * speed;

    // Ruota l'avatar nella direzione di marcia
    myAvatarMesh.rotation.y = Math.atan2(dx, dz);

    // Scivolamento fluido lungo gli ostacoli
    if (!checkCollision(myAvatarMesh.position.x + dx, myAvatarMesh.position.z)) myAvatarMesh.position.x += dx;
    if (!checkCollision(myAvatarMesh.position.x, myAvatarMesh.position.z + dz)) myAvatarMesh.position.z += dz;
    myAvatarMesh.position.y = getTerrainHeight(myAvatarMesh.position.x, myAvatarMesh.position.z);

    // Animazione camminata gambe e braccia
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

  // Telecamera orbitale fluida attorno all'avatar
  const dist = 12;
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

// 4. CARICAMENTO DATI & ENTITÀ 3D DA SUPABASE
function renderEntity3D(ent) {
  const vp = ent.visual_params || {};
  const col = new THREE.Color(vp.color || '#d4af37');
  const s = vp.scala || 1;
  const g = new THREE.Group();

  if (vp.is_npc) {
    const npc = buildAvatarMesh({ color: vp.color, isArtifact: vp.isArtifact, hair: 'corti', horns: ent.created_by === 'dark' ? 'punte' : 'nessuna' }, ent.name);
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
      else if (pt.geo === 'cubo') geo = new THREE.BoxGeometry(1, 1, 1);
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
      const b = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.5, 1.5, 12), mat); b.position.y = 0.75;
      const d = new THREE.Mesh(new THREE.SphereGeometry(2.1, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), glowMat); d.position.y = 1.5;
      g.add(b, d);
    } else if (forma === 'obelisco_runico') {
      const sp = new THREE.Mesh(new THREE.ConeGeometry(1.4, 6.5, 4), mat); sp.position.y = 3.25;
      const rg = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.15, 8, 20), glowMat); rg.position.y = 4.2; rg.rotation.x = Math.PI / 2;
      g.add(sp, rg); animatedEntities.push({ mesh: rg, rotY: 0.03 });
    } else if (forma === 'cristallo') {
      const cr = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), glowMat); cr.position.y = 1.3;
      g.add(cr); animatedEntities.push({ mesh: cr, rotY: 0.025 });
    } else {
      const tw = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.9, 5.2, 10), mat); tw.position.y = 2.6;
      const gr = new THREE.Mesh(new THREE.TorusGeometry(2.0, 0.22, 6, 12), glowMat); gr.position.y = 4.0; gr.rotation.x = Math.PI / 2;
      g.add(tw, gr); animatedEntities.push({ mesh: gr, rotY: -0.025 });
    }
  }

  const lbl = makeLabel(ent.name, vp.color || '#ffd700');
  lbl.position.y = 6.2;
  g.add(lbl);
  g.scale.set(s, s, s);
  g.position.set(ent.pos_x, getTerrainHeight(ent.pos_x, ent.pos_z), ent.pos_z);
  scene.add(g);
  colliders.push({ x: ent.pos_x, z: ent.pos_z, r: 2.1 * s }); if (vp.is_portal || ent.entity_type === "portale" || ent.entity_type === "insediamento") { const ps = document.getElementById("portal-select"); if (ps) { const o = document.createElement("option"); o.value = `${ent.pos_x},${ent.pos_z + 12}`; o.text = `🌀 ${ent.name} (${Math.round(ent.pos_x)}, ${Math.round(ent.pos_z)})`; ps.appendChild(o); } }
}

async function initGame() {
  document.getElementById('player-name').innerText = myUsername;
  document.getElementById('nick-input').value = myUsername;

  const { data: world, error } = await supabaseClient.from('worlds').select('*').eq('slug', 'steampunk-1').single();
  if (error || !world) {
    document.getElementById('deities-subtitle').innerText = 'Connessione DB in corso...';
    return;
  }
  currentWorld = world;
  document.getElementById('world-title').innerText = `⚙️ ${world.official_name} (Era ${world.current_era})`;
  document.getElementById('deities-subtitle').innerText = `☀️ ${world.deity_light_name} vs 🌑 ${world.deity_dark_name}`;

  const { data: ents } = await supabaseClient.from('world_entities').select('*').eq('world_id', world.id);
  if (ents) ents.forEach(renderEntity3D);

  const { data: races } = await supabaseClient.from('divine_primitives').select('*').eq('world_id', world.id).eq('category', 'razza_giocabile');
  const sel = document.getElementById('race-select');
  if (races && sel) {
    races.forEach(r => {
      const opt = document.createElement('option');
      opt.value = r.name + '|' + Boolean(r.rules?.is_artefatto);
      opt.text = (r.rules?.is_artefatto ? '⚙️ ' : '✨ ') + r.name;
      sel.appendChild(opt);
    });
  }

  supabaseClient.channel('world-live')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'world_entities' }, p => { if (p.new.world_id === world.id) renderEntity3D(p.new); })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'avatars' }, p => {
      const av = p.new;
      if (!av || av.world_id !== world.id || av.user_id === myPlayerId) return;
      if (!otherPlayers[av.user_id]) {
        otherPlayers[av.user_id] = buildAvatarMesh(av.visual_dna || {}, 'Viandante');
        scene.add(otherPlayers[av.user_id]);
      }
      otherPlayers[av.user_id].position.set(av.pos_x || 0, 0, av.pos_z || 0);
    }).subscribe();
}

// 5. MODALI, SALVATAGGIO AVATAR & PREGHIERE CON STORICO VISIBILE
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

  myDNA = {
    race: raceName,
    hair: document.getElementById('hair-select').value,
    beard: document.getElementById('beard-select').value,
    horns: document.getElementById('horns-select').value,
    color: document.getElementById('color-select').value,
    isArtifact: isArt === 'true'
  };
  localStorage.setItem('ms_dna', JSON.stringify(myDNA));

  const oldPos = myAvatarMesh.position.clone();
  scene.remove(myAvatarMesh);
  myAvatarMesh = buildAvatarMesh(myDNA, myUsername);
  myAvatarMesh.position.copy(oldPos);
  scene.add(myAvatarMesh);

  if (currentWorld) {
    await supabaseClient.from('profiles').upsert({ id: myPlayerId, username: myUsername });
    const { error } = await supabaseClient.from('avatars').upsert({
      user_id: myPlayerId, world_id: currentWorld.id,
      race_name: raceName, is_artifact_race: myDNA.isArtifact, visual_dna: myDNA
    });
    if (error) alert('Nota DB Avatar: ' + error.message);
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
  if (error) {
    alert('Errore invio preghiera (esegui lo script SQL permessi su Supabase): ' + error.message);
    return;
  }
  document.getElementById('prayer-text').value = '';
  openModal('modal-pray'); // Ricarica subito la lista preghiere mostrando la tua!
}

function animate() {
  requestAnimationFrame(animate);
  updateMovement();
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
