const SUPABASE_URL = 'https://enjqvmvydhzyrjkxazfn.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_QLIgu_drujSyC3pbmEKyCw_ie-kLrdS';

const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let currentUser = null;
let currentWorld = null;
let myAvatarMesh = null;
let myDNA = { hair: 'corti', beard: 'nessuna', horns: 'nessuna', color: '#00ffff', isArtifact: false };

// --- 1. INIZIALIZZAZIONE SCENA 3D STEAMPUNK (THREE.JS) ---
const container = document.getElementById('canvas-container');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a1226); // Atmosfera Eterno Crepuscolo
scene.fog = new THREE.FogExp2(0x1a1226, 0.015);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 12, 18);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
container.appendChild(renderer.domElement);

// Luci ambientali (Luce dorata a Nord, Luce violacea a Sud)
const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
scene.add(ambientLight);

const lightDeityGlow = new THREE.PointLight(0xffd700, 2, 60);
lightDeityGlow.position.set(0, 8, -25);
scene.add(lightDeityGlow);

const darkDeityGlow = new THREE.PointLight(0x9b30ff, 2, 60);
darkDeityGlow.position.set(0, 8, 25);
scene.add(darkDeityGlow);

// Terreno Base (Il Vuoto Primordiale)
const groundGeo = new THREE.PlaneGeometry(120, 120);
const groundMat = new THREE.MeshStandardMaterial({ color: 0x262130, roughness: 0.8 });
const ground = new THREE.Mesh(groundGeo, groundMat);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

// Il Ruscello / Fiume Centrale
const riverGeo = new THREE.PlaneGeometry(120, 4);
const riverMat = new THREE.MeshStandardMaterial({ color: 0x1e90ff, emissive: 0x003366, roughness: 0.2 });
const river = new THREE.Mesh(riverGeo, riverMat);
river.rotation.x = -Math.PI / 2;
river.position.y = 0.05;
scene.add(river);

// Ponte di Ottone sul Ruscello
const bridge = new THREE.Mesh(
  new THREE.BoxGeometry(5, 0.4, 6),
  new THREE.MeshStandardMaterial({ color: 0xb8860b, metalness: 0.7, roughness: 0.3 })
);
bridge.position.set(0, 0.2, 0);
scene.add(bridge);

// Altare della Luce (Nord: z = -25)
const lightAltar = new THREE.Mesh(
  new THREE.CylinderGeometry(2, 3, 5, 8),
  new THREE.MeshStandardMaterial({ color: 0xfff8dc, emissive: 0x554400 })
);
lightAltar.position.set(0, 2.5, -25);
scene.add(lightAltar);

// Monolite dell'Ombra (Sud: z = 25)
const darkAltar = new THREE.Mesh(
  new THREE.ConeGeometry(2.5, 6, 4),
  new THREE.MeshStandardMaterial({ color: 0x111118, emissive: 0x330066 })
);
darkAltar.position.set(0, 3, 25);
scene.add(darkAltar);

// --- 2. COSTRUZIONE MODULARE AVATAR (DNA VISIVO) ---
function buildAvatarMesh(dna) {
  const group = new THREE.Group();
  const bodyColor = dna.isArtifact ? 0xb8860b : 0xd2a679;
  
  // Busto
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 1.2, 0.5),
    new THREE.MeshStandardMaterial({ color: bodyColor, metalness: dna.isArtifact ? 0.8 : 0.1 })
  );
  body.position.y = 1.1;
  group.add(body);

  // Nucleo Energetico (se Razza Artefatto)
  if (dna.isArtifact) {
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 8, 8),
      new THREE.MeshBasicMaterial({ color: dna.color })
    );
    core.position.set(0, 1.2, 0.28);
    group.add(core);
  }

  // Testa
  const head = new THREE.Mesh(
    new THREE.BoxGeometry(0.65, 0.65, 0.65),
    new THREE.MeshStandardMaterial({ color: bodyColor })
  );
  head.position.y = 2.05;
  group.add(head);

  // Capelli / Cresta
  if (dna.hair !== 'rasati') {
    const hairHeight = dna.hair === 'lunghi' ? 0.9 : 0.25;
    const hair = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, hairHeight, 0.7),
      new THREE.MeshStandardMaterial({ color: dna.color })
    );
    hair.position.set(0, dna.hair === 'lunghi' ? 2.0 : 2.45, -0.05);
    group.add(hair);
  }

  // Barba
  if (dna.beard !== 'nessuna') {
    const beardH = dna.beard === 'lunga' ? 0.6 : 0.25;
    const beard = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, beardH, 0.2),
      new THREE.MeshStandardMaterial({ color: dna.color })
    );
    beard.position.set(0, 1.75, 0.32);
    group.add(beard);
  }

  // Corna / Bobine
  if (dna.horns !== 'nessuna') {
    const hornGeo = new THREE.ConeGeometry(0.1, 0.5, 6);
    const hornMat = new THREE.MeshStandardMaterial({ color: 0x333333 });
    const leftHorn = new THREE.Mesh(hornGeo, hornMat);
    leftHorn.position.set(-0.25, 2.55, 0);
    const rightHorn = new THREE.Mesh(hornGeo, hornMat);
    rightHorn.position.set(0.25, 2.55, 0);
    group.add(leftHorn, rightHorn);
  }

  return group;
}

myAvatarMesh = buildAvatarMesh(myDNA);
myAvatarMesh.position.set(0, 0, 4);
scene.add(myAvatarMesh);

// --- 3. MOVIMENTO PC & TOUCH ---
const keys = {};
window.addEventListener('keydown', e => keys[e.key.toLowerCase()] = true);
window.addEventListener('keyup', e => keys[e.key.toLowerCase()] = false);

// Supporto Touch base per Smartphone
let touchStartX = 0, touchStartY = 0;
window.addEventListener('touchstart', e => {
  touchStartX = e.touches[0].clientX;
  touchStartY = e.touches[0].clientY;
});
window.addEventListener('touchmove', e => {
  const dx = e.touches[0].clientX - touchStartX;
  const dy = e.touches[0].clientY - touchStartY;
  myAvatarMesh.position.x += dx * 0.002;
  myAvatarMesh.position.z += dy * 0.002;
});

function updateMovement() {
  const speed = 0.15;
  if (keys['w'] || keys['arrowup']) myAvatarMesh.position.z -= speed;
  if (keys['s'] || keys['arrowdown']) myAvatarMesh.position.z += speed;
  if (keys['a'] || keys['arrowleft']) myAvatarMesh.position.x -= speed;
  if (keys['d'] || keys['arrowright']) myAvatarMesh.position.x += speed;

  // La telecamera segue l'avatar
  camera.position.x = myAvatarMesh.position.x;
  camera.position.z = myAvatarMesh.position.z + 14;
  camera.lookAt(myAvatarMesh.position.x, 1.5, myAvatarMesh.position.z);
}

// --- 4. CONNESSIONE A SUPABASE (INGRESSO ISTANTANEO) ---
async function initGame() {
  const { data: world } = await supabaseClient.from('worlds').select('*').eq('slug', 'steampunk-1').single();
  if (world) {
    currentWorld = world;
    document.getElementById('world-title').innerText = `⚙️ ${world.official_name} (Era ${world.current_era})`;
  }

  // Login anonimo istantaneo
  const { data: authData } = await supabaseClient.auth.signInAnonymously();
  if (authData?.user) {
    currentUser = authData.user;
    const randomName = 'Viandante_' + Math.floor(1000 + Math.random() * 9000);
    document.getElementById('player-name').innerText = randomName;
    await supabaseClient.from('profiles').upsert({ id: currentUser.id, username: randomName });
  }

  loadWorldEntities();
  loadDivineLogs();
}

// Disegna gli oggetti creati dalle Divinità IA dal Database
async function loadWorldEntities() {
  if (!currentWorld) return;
  const { data: entities } = await supabaseClient.from('world_entities').select('*').eq('world_id', currentWorld.id);
  if (!entities) return;

  entities.forEach(ent => {
    const color = ent.visual_params?.color || '#d4af37';
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(ent.visual_params?.w || 2, ent.visual_params?.h || 3, ent.visual_params?.d || 2),
      new THREE.MeshStandardMaterial({ color })
    );
    mesh.position.set(ent.pos_x, (ent.visual_params?.h || 3) / 2, ent.pos_z);
    scene.add(mesh);
  });
}

// Legge le Cronache delle Divinità
async function loadDivineLogs() {
  if (!currentWorld) return;
  const { data: logs } = await supabaseClient
    .from('divine_logs')
    .select('*')
    .eq('world_id', currentWorld.id)
    .order('created_at', { ascending: false })
    .limit(10);

  const box = document.getElementById('divine-logs-list');
  if (!logs || logs.length === 0) {
    box.innerHTML = '<div class="log-box">Il Vuoto è ancora silenzioso. Le due Divinità stanno per risvegliarsi per il Primo Turno di Genesi...</div>';
    return;
  }
  box.innerHTML = logs.map(l => `<div class="log-box"><b>[${l.speaker.toUpperCase()}]</b>: ${l.message}</div>`).join('');
}

// Salva DNA Avatar nel Database e aggiorna il modello 3D
async function saveAvatarDNA() {
  const [raceName, isArt] = document.getElementById('race-select').value.split('|');
  myDNA = {
    hair: document.getElementById('hair-select').value,
    beard: document.getElementById('beard-select').value,
    horns: document.getElementById('horns-select').value,
    color: document.getElementById('color-select').value,
    isArtifact: isArt === 'true'
  };

  const oldPos = myAvatarMesh.position.clone();
  scene.remove(myAvatarMesh);
  myAvatarMesh = buildAvatarMesh(myDNA);
  myAvatarMesh.position.copy(oldPos);
  scene.add(myAvatarMesh);

  if (currentUser && currentWorld) {
    await supabaseClient.from('avatars').upsert({
      user_id: currentUser.id,
      world_id: currentWorld.id,
      race_name: raceName,
      is_artifact_race: myDNA.isArtifact,
      visual_dna: myDNA
    });
  }
  toggleModal('modal-avatar');
}

function toggleModal(id) {
  document.getElementById(id).classList.toggle('active');
}

function animate() {
  requestAnimationFrame(animate);
  updateMovement();
  lightAltar.rotation.y += 0.01;
  darkAltar.rotation.y -= 0.01;
  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

initGame();
animate();
