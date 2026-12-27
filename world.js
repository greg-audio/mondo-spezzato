const SUPABASE_URL = "https://enjqvmvydhzyrjkxazfn.supabase.co";
const SUPABASE_ANON_KEY = 'sb_publishable_QLIgu_drujSyC3pbmEKyCw_ie-kLrdS';
const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let currentUser = null;
let currentWorld = null;
let myUsername = 'Viandante_' + Math.floor(1000 + Math.random() * 9000);
let myAvatarMesh = null;
let myDNA = { hair: 'corti', beard: 'nessuna', horns: 'nessuna', color: '#00ffff', isArtifact: false };
const otherPlayers = {};

// 1. SCENA 3D STEAMPUNK
const container = document.getElementById('canvas-container');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a1226);
scene.fog = new THREE.FogExp2(0x1a1226, 0.014);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
container.appendChild(renderer.domElement);

scene.add(new THREE.AmbientLight(0xffffff, 0.55));
const lightGlow = new THREE.PointLight(0xffd700, 2.2, 70);
lightGlow.position.set(0, 8, -25);
scene.add(lightGlow);

const darkGlow = new THREE.PointLight(0x9b30ff, 2.2, 70);
darkGlow.position.set(0, 8, 25);
scene.add(darkGlow);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(140, 140),
  new THREE.MeshStandardMaterial({ color: 0x262130, roughness: 0.85 })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

const river = new THREE.Mesh(
  new THREE.PlaneGeometry(140, 4),
  new THREE.MeshStandardMaterial({ color: 0x1e90ff, emissive: 0x003366, roughness: 0.2 })
);
river.rotation.x = -Math.PI / 2;
river.position.y = 0.05;
scene.add(river);

const bridge = new THREE.Mesh(
  new THREE.BoxGeometry(5, 0.4, 6),
  new THREE.MeshStandardMaterial({ color: 0xb8860b, metalness: 0.7, roughness: 0.3 })
);
bridge.position.set(0, 0.2, 0);
scene.add(bridge);

const lightAltar = new THREE.Mesh(
  new THREE.CylinderGeometry(2, 3, 5, 8),
  new THREE.MeshStandardMaterial({ color: 0xfff8dc, emissive: 0x554400 })
);
lightAltar.position.set(0, 2.5, -25);
scene.add(lightAltar);

const darkAltar = new THREE.Mesh(
  new THREE.ConeGeometry(2.5, 6, 4),
  new THREE.MeshStandardMaterial({ color: 0x111118, emissive: 0x330066 })
);
darkAltar.position.set(0, 3, 25);
scene.add(darkAltar);

// 2. AVATAR MODULARE
function buildAvatarMesh(dna) {
  const group = new THREE.Group();
  const bodyColor = dna.isArtifact ? 0xb8860b : 0xd2a679;
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 1.2, 0.5),
    new THREE.MeshStandardMaterial({ color: bodyColor, metalness: dna.isArtifact ? 0.8 : 0.1 })
  );
  body.position.y = 1.1;
  group.add(body);

  if (dna.isArtifact) {
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 8, 8),
      new THREE.MeshBasicMaterial({ color: dna.color || '#00ffff' })
    );
    core.position.set(0, 1.2, 0.28);
    group.add(core);
  }

  const head = new THREE.Mesh(
    new THREE.BoxGeometry(0.65, 0.65, 0.65),
    new THREE.MeshStandardMaterial({ color: bodyColor })
  );
  head.position.y = 2.05;
  group.add(head);

  if (dna.hair && dna.hair !== 'rasati') {
    const hairH = dna.hair === 'lunghi' ? 0.9 : 0.25;
    const hair = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, hairH, 0.7),
      new THREE.MeshStandardMaterial({ color: dna.color || '#d4af37' })
    );
    hair.position.set(0, dna.hair === 'lunghi' ? 2.0 : 2.45, -0.05);
    group.add(hair);
  }

  if (dna.beard && dna.beard !== 'nessuna') {
    const beardH = dna.beard === 'lunga' ? 0.6 : 0.25;
    const beard = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, beardH, 0.2),
      new THREE.MeshStandardMaterial({ color: dna.color || '#d4af37' })
    );
    beard.position.set(0, 1.75, 0.32);
    group.add(beard);
  }

  if (dna.horns && dna.horns !== 'nessuna') {
    const hornGeo = new THREE.ConeGeometry(0.1, 0.5, 6);
    const hornMat = new THREE.MeshStandardMaterial({ color: 0x333333 });
    const lH = new THREE.Mesh(hornGeo, hornMat); lH.position.set(-0.25, 2.55, 0);
    const rH = new THREE.Mesh(hornGeo, hornMat); rH.position.set(0.25, 2.55, 0);
    group.add(lH, rH);
  }
  return group;
}

myAvatarMesh = buildAvatarMesh(myDNA);
myAvatarMesh.position.set(0, 0, 4);
scene.add(myAvatarMesh);

// 3. MOVIMENTO & SINCRONIZZAZIONE MULTIPLAYER
const keys = {};
window.addEventListener('keydown', e => {
  if (['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
  keys[e.key.toLowerCase()] = true;
});
window.addEventListener('keyup', e => keys[e.key.toLowerCase()] = false);

let touchX = 0, touchY = 0, lastSync = 0;
window.addEventListener('touchstart', e => { touchX = e.touches[0].clientX; touchY = e.touches[0].clientY; });
window.addEventListener('touchmove', e => {
  myAvatarMesh.position.x += (e.touches[0].clientX - touchX) * 0.002;
  myAvatarMesh.position.z += (e.touches[0].clientY - touchY) * 0.002;
});

function updateMovement() {
  const speed = 0.16;
  let moved = false;
  if (keys['w'] || keys['arrowup']) { myAvatarMesh.position.z -= speed; moved = true; }
  if (keys['s'] || keys['arrowdown']) { myAvatarMesh.position.z += speed; moved = true; }
  if (keys['a'] || keys['arrowleft']) { myAvatarMesh.position.x -= speed; moved = true; }
  if (keys['d'] || keys['arrowright']) { myAvatarMesh.position.x += speed; moved = true; }

  camera.position.x = myAvatarMesh.position.x;
  camera.position.z = myAvatarMesh.position.z + 14;
  camera.position.y = 11;
  camera.lookAt(myAvatarMesh.position.x, 1.5, myAvatarMesh.position.z);

  if (moved && currentUser && currentWorld && Date.now() - lastSync > 1200) {
    lastSync = Date.now();
    supabaseClient.from('avatars').upsert({
      user_id: currentUser.id,
      world_id: currentWorld.id,
      pos_x: myAvatarMesh.position.x,
      pos_z: myAvatarMesh.position.z,
      visual_dna: myDNA
    });
  }
}

// 4. CARICAMENTO DATI DA SUPABASE
async function initGame() {
  const { data: world, error: wErr } = await supabaseClient.from('worlds').select('*').eq('slug', 'steampunk-1').single(); if (wErr) { document.getElementById('deities-subtitle').innerText = 'Errore DB: ' + wErr.message; }
  if (world) {
    currentWorld = world;
    document.getElementById('world-title').innerText = `⚙️ ${world.official_name} (Era ${world.current_era})`;
    document.getElementById('deities-subtitle').innerText = `☀️ ${world.deity_light_name} vs 🌑 ${world.deity_dark_name}`;
  }

  loadWorldEntities(); loadDynamicRaces(); let authData = null; try { const resA = await supabaseClient.auth.signInAnonymously(); authData = resA.data; } catch(e) {}
  if (authData?.user) {
    currentUser = authData.user;
    document.getElementById('player-name').innerText = myUsername;
    document.getElementById('nick-input').value = myUsername;
    await supabaseClient.from('profiles').upsert({ id: currentUser.id, username: myUsername });
  }

  loadWorldEntities(); loadDynamicRaces();
  loadOtherPlayers();
  setupRealtime();
}

const animatedEntities = [];
function renderEntity3D(ent) {
  const vp = ent.visual_params || {};
  const col = new THREE.Color(vp.color || "#d4af37");
  const s = vp.scala || 1;
  const forma = vp.forma || (ent.entity_type === "fauna" ? "creatura_meccanica" : ent.entity_type === "flora" ? "cristallo" : "torre_ingranaggi");
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: col, metalness: 0.55, roughness: 0.35 });
  const glowMat = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.5 });

  if (vp.is_npc) {
    const npcGroup = buildAvatarMesh({ color: vp.color, isArtifact: vp.isArtifact, hair: "corti", horns: ent.created_by === "dark" ? "punte" : "nessuna" });
    npcGroup.position.set(ent.pos_x, 0, ent.pos_z);
    scene.add(npcGroup);
    animatedEntities.push({ mesh: npcGroup, rotY: 0.008 });
    return;
  }
  if (vp.procedural_script) {
    try {
      const factory = new Function("THREE", "group", "window", "document", "fetch", "localStorage", vp.procedural_script);
      const tickFn = factory(THREE, g, undefined, undefined, undefined, undefined);
      if (typeof tickFn === "function") animatedEntities.push({ customTick: tickFn });
    } catch (err) { console.warn("Errore rendering procedurale:", ent.name, err); }
  } else if (vp.custom_blueprint && Array.isArray(vp.parti) && vp.parti.length > 0) {
    vp.parti.forEach(pt => {
      let geo;
      if (pt.geo === "sfera") geo = new THREE.SphereGeometry(0.6, 14, 12);
      else if (pt.geo === "cono") geo = new THREE.ConeGeometry(0.6, 1.2, 8);
      else if (pt.geo === "toro") geo = new THREE.TorusGeometry(0.7, 0.14, 8, 20);
      else if (pt.geo === "cristallo") geo = new THREE.OctahedronGeometry(0.65, 0);
      else if (pt.geo === "cubo") geo = new THREE.BoxGeometry(1, 1, 1);
      else if (pt.geo === "arco") geo = new THREE.TorusGeometry(0.8, 0.15, 8, 16, Math.PI);
      else geo = new THREE.CylinderGeometry(0.5, 0.5, 1, 12);

      const pCol = new THREE.Color(pt.color || "#d4af37");
      const pMat = new THREE.MeshStandardMaterial({
        color: pCol,
        metalness: pt.metallo ? 0.75 : 0.15,
        roughness: pt.metallo ? 0.25 : 0.7,
        emissive: pt.luce ? pCol : new THREE.Color(0x000000),
        emissiveIntensity: pt.luce ? 0.65 : 0
      });
      const mesh = new THREE.Mesh(geo, pMat);
      mesh.position.set(pt.px || 0, pt.py || 0.5, pt.pz || 0);
      mesh.rotation.set(pt.rx || 0, pt.ry || 0, pt.rz || 0);
      mesh.scale.set(pt.sx || 1, pt.sy || 1, pt.sz || 1);
      g.add(mesh);
      if (pt.ruotaY) animatedEntities.push({ mesh, rotY: pt.ruotaY });
    });
  } else if (forma === "cupola_aether") {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.5, 1.5, 12), mat); base.position.y = 0.75;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(2.1, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), glowMat); dome.position.y = 1.5;
    g.add(base, dome);
  } else if (forma === "obelisco_runico") {
    const spire = new THREE.Mesh(new THREE.ConeGeometry(1.4, 6.5, 4), mat); spire.position.y = 3.25;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.15, 8, 20), glowMat); ring.position.y = 4.2; ring.rotation.x = Math.PI / 2;
    g.add(spire, ring);
    animatedEntities.push({ mesh: ring, rotY: 0.03 });
  } else if (forma === "arco_ponte") {
    const arch = new THREE.Mesh(new THREE.TorusGeometry(3, 0.45, 8, 20, Math.PI), mat); arch.position.y = 0.2;
    g.add(arch);
  } else if (forma === "picco_roccioso" || ent.entity_type === "montagna") {
    const peak = new THREE.Mesh(new THREE.ConeGeometry(4.5, 9, 7), new THREE.MeshStandardMaterial({ color: 0x4a4554, roughness: 0.9 })); peak.position.y = 4.5;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(1.6, 3.2, 7), glowMat); cap.position.y = 7.4;
    g.add(peak, cap);
  } else if (forma === "cristallo") {
    const crys = new THREE.Mesh(new THREE.OctahedronGeometry(0.9, 0), glowMat); crys.position.y = 1.2;
    g.add(crys);
    animatedEntities.push({ mesh: crys, rotY: 0.02 });
  } else if (forma === "albero_vapore") {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.4, 2.5, 8), new THREE.MeshStandardMaterial({ color: 0x5c4033 })); trunk.position.y = 1.25;
    const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.4, 1), mat); crown.position.y = 3.1;
    g.add(trunk, crown);
  } else if (forma === "creatura_meccanica") {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.65, 10, 10), mat); body.position.y = 0.9;
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.8, 6), glowMat); head.position.set(0, 1.3, 0.65); head.rotation.x = Math.PI / 2;
    g.add(body, head);
    animatedEntities.push({ mesh: g, bob: true, baseY: 0 });
  } else {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.8, 5, 10), mat); tower.position.y = 2.5;
    const gear = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.22, 6, 12), glowMat); gear.position.y = 3.8; gear.rotation.x = Math.PI / 2;
    g.add(tower, gear);
    animatedEntities.push({ mesh: gear, rotY: -0.025 });
  }

  g.scale.set(s, s, s);
  g.position.set(ent.pos_x, 0, ent.pos_z);
  scene.add(g);
}

async function loadWorldEntities() {
  if (!currentWorld) return;
  const { data } = await supabaseClient.from('world_entities').select('*').eq('world_id', currentWorld.id);
  if (data) data.forEach(renderEntity3D);
}

async function loadOtherPlayers() {
  if (!currentWorld || !currentUser) return;
  const { data } = await supabaseClient.from('avatars').select('*').eq('world_id', currentWorld.id);
  if (!data) return;
  data.forEach(av => {
    if (av.user_id === currentUser.id) return;
    if (!otherPlayers[av.user_id]) {
      otherPlayers[av.user_id] = buildAvatarMesh(av.visual_dna || {});
      scene.add(otherPlayers[av.user_id]);
    }
    otherPlayers[av.user_id].position.set(av.pos_x || 0, 0, av.pos_z || 0);
  });
}

function setupRealtime() {
  if (!currentWorld) return;
  supabaseClient.channel('world-live')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'world_entities' }, payload => {
      if (payload.new.world_id === currentWorld.id) renderEntity3D(payload.new);
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'avatars' }, payload => {
      const av = payload.new;
      if (!av || av.world_id !== currentWorld.id || av.user_id === currentUser?.id) return;
      if (!otherPlayers[av.user_id]) {
        otherPlayers[av.user_id] = buildAvatarMesh(av.visual_dna || {});
        scene.add(otherPlayers[av.user_id]);
      }
      otherPlayers[av.user_id].position.set(av.pos_x || 0, 0, av.pos_z || 0);
    })
    .subscribe();
}

// 5. MODALI & INTERAZIONI GIOCATORE
function closeModals() {
  document.querySelectorAll('.modal').forEach(m => m.classList.remove('active'));
}

async function openModal(id) {
  closeModals();
  document.getElementById(id).classList.add('active');
  if (!currentWorld) return;

  if (id === 'modal-divine') {
    const { data } = await supabaseClient.from('divine_logs').select('*').eq('world_id', currentWorld.id).order('created_at', { ascending: false }).limit(12);
    document.getElementById('divine-logs-list').innerHTML = data?.length
      ? data.map(l => `<div class="card-item ${l.speaker === 'dark' ? 'card-dark' : ''}"><b>[Turno ${l.turn_number} - ${l.speaker.toUpperCase()}]</b>: ${l.message}</div>`).join('')
      : '<div class="card-item">Nessuna voce ancora udita.</div>';
  }

  if (id === 'modal-laws') {
    const { data } = await supabaseClient.from('divine_primitives').select('*').eq('world_id', currentWorld.id).order('created_at', { ascending: false });
    document.getElementById('primitives-list').innerHTML = data?.length
      ? data.map(p => `<div class="card-item ${p.creator === 'dark' ? 'card-dark' : ''}"><b>${p.name}</b> <i>(${p.category})</i><br>${p.rules?.descrizione || ''}</div>`).join('')
      : '<div class="card-item">Le Divinità non hanno ancora forgiato Primitive.</div>';
  }

  if (id === 'modal-book') {
    const { data } = await supabaseClient.from('world_chapters').select('*').eq('world_id', currentWorld.id).order('chapter_number', { ascending: false });
    document.getElementById('chapters-list').innerHTML = data?.length
      ? data.map(c => `<div class="card-item"><h3 style="color:#ffd700; margin-bottom:4px;">${c.title}</h3><p>${c.content}</p></div>`).join('')
      : '<div class="card-item">Il Libro del Mondo è ancora bianco.</div>';
  }
}

async function saveAvatarDNA() {
  const [raceName, isArt] = document.getElementById('race-select').value.split('|');
  const newNick = document.getElementById('nick-input').value.trim();
  if (newNick) {
    myUsername = newNick;
    document.getElementById('player-name').innerText = myUsername;
    if (currentUser) await supabaseClient.from('profiles').upsert({ id: currentUser.id, username: myUsername });
  }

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
  closeModals();
}

async function sendPrayer() {
  const target = document.getElementById('prayer-target').value;
  const text = document.getElementById('prayer-text').value.trim();
  if (!text || !currentWorld) return;

  await supabaseClient.from('player_prayers').insert({
    world_id: currentWorld.id,
    user_id: currentUser?.id || null,
    username: myUsername,
    target_deity: target,
    prayer_text: text
  });
  document.getElementById('prayer-text').value = '';
  alert('La tua preghiera è salita all\'Altare! Le Divinità la leggeranno nel prossimo turno.');
  closeModals();
}

function animate() {
  requestAnimationFrame(animate);
  updateMovement();
  lightAltar.rotation.y += 0.01;
  darkAltar.rotation.y -= 0.01;
  animatedEntities.forEach(a => { if (a.rotY) a.mesh.rotation.y += a.rotY; if (a.bob) a.mesh.position.y = Math.abs(Math.sin(Date.now() * 0.003)) * 0.35; if (a.customTick) { try { a.customTick(Date.now() * 0.001); } catch(e) {} } });
  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

initGame();
animate();

async function loadDynamicRaces() {
  if (!currentWorld) return;
  const { data } = await supabaseClient.from("divine_primitives").select("*").eq("world_id", currentWorld.id).eq("category", "razza_giocabile");
  const sel = document.getElementById("race-select");
  if (data && sel) {
    data.forEach(r => {
      const opt = document.createElement("option");
      opt.value = r.name + "|" + Boolean(r.rules?.is_artefatto);
      opt.text = (r.rules?.is_artefatto ? "⚙️ " : "✨ ") + r.name + " (Creata dalle Divinità)";
      sel.appendChild(opt);
    });
  }
}
