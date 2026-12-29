window.onerror = (m, s, l) => { const el = document.getElementById('deities-subtitle'); if (el) el.innerText = '⚠️ JS Err L' + l + ': ' + m; };
const SUPABASE_URL = "https://enjqvmvydhzyrjkxazfn.supabase.co";
const SUPABASE_ANON_KEY = 'sb_publishable_QLIgu_drujSyC3pbmEKyCw_ie-kLrdS';
const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let currentWorld = null, authUser = null;
let myPlayerId = localStorage.getItem('ms_player_id') || crypto.randomUUID();
localStorage.setItem('ms_player_id', myPlayerId);
let myUsername = localStorage.getItem('ms_username') || ('Viandante_' + Math.floor(1000 + Math.random() * 9000));
let myProfile = { role: 'player', copper_balance: 2500, p2p_bandwidth_active: false };
let myDNA = JSON.parse(localStorage.getItem('ms_dna') || '{"race":"Umano","silhouette":"umana","occhi":"dorati","naso":"dritto","mento":"scolpito","capelli":"chioma_fluente","tatuaggi":"rune_solari","extra":"nessuno","altezza":1.0,"muscolosita":1.0,"color":"#00ffff","isArtifact":false}');
let myEquipped = JSON.parse(localStorage.getItem('ms_equipped') || '{}');
let myPet = JSON.parse(localStorage.getItem('ms_pet') || 'null');
let worldItemsCatalog = [], worldEntitiesList = [];
window._raceCatalog = {};

let myAvatarMesh = null, myPetMesh = null;
const colliders = [], animatedEntities = [], interactiveEntities = [];
let sprintActive = false;

const container = document.getElementById('canvas-container');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x161024);
scene.fog = new THREE.FogExp2(0x161024, 0.0008);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 3600);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
if (window.HQGraphics) HQGraphics.initToneMapping(renderer);
renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%'; renderer.domElement.style.display = 'block'; container.appendChild(renderer.domElement);
camera.position.set(0, 5.5, 74);
const orbitCtrl = THREE.OrbitControls ? new THREE.OrbitControls(camera, renderer.domElement) : null;
if (orbitCtrl) { orbitCtrl.enableDamping = true; orbitCtrl.dampingFactor = 0.08; orbitCtrl.maxPolarAngle = Math.PI * 0.48; orbitCtrl.minDistance = 4; orbitCtrl.maxDistance = 45; }

const hemiLight = new THREE.HemisphereLight(0xfff2cc, 0x261a3d, 0.9);
scene.add(hemiLight);
const sunLight = new THREE.DirectionalLight(0xfff0d4, 1.15);
sunLight.castShadow = true;
scene.add(sunLight);

const sunOrb = new THREE.Mesh(new THREE.SphereGeometry(45, 16, 16), new THREE.MeshBasicMaterial({ color: 0xffd700 }));
const moonOrb = new THREE.Mesh(new THREE.SphereGeometry(38, 16, 16), new THREE.MeshBasicMaterial({ color: 0xb366ff }));
scene.add(sunOrb, moonOrb);

function makePBRMaterial(matType, customHex) {
  if (matType === "cristallo_crepuscolo") {
    const col = new THREE.Color(customHex || "#00e5ff");
    return new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.7, roughness: 0.1, metalness: 0.25, transparent: true, opacity: 0.88 });
  }
  if (window.HQGraphics) return HQGraphics.makeDetailedMaterial(matType, customHex);
  return new THREE.MeshStandardMaterial({ color: customHex || 0xd4af37, roughness: 0.35, metalness: 0.7 });
}

const ground = new THREE.Mesh(new THREE.PlaneGeometry(20000, 20000), new THREE.MeshStandardMaterial({ color: 0x241e2e, roughness: 0.9 }));
ground.rotation.x = -Math.PI / 2; scene.add(ground);

const river = new THREE.Mesh(new THREE.PlaneGeometry(20000, 28), new THREE.MeshStandardMaterial({ color: 0x1565c0, emissive: 0x06213e, roughness: 0.15, metalness: 0.5 }));
river.rotation.x = -Math.PI / 2; river.position.y = 0.03; scene.add(river);

[-3000, 0, 3000].forEach(bx => {
  const b = new THREE.Mesh(new THREE.BoxGeometry(16, 0.7, 34), makePBRMaterial('ottone', '#b8860b'));
  b.position.set(bx, 0.35, 0); scene.add(b);
});

function makeLabel(text, color = '#ffd700') {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(14, 10, 24, 0.84)'; ctx.beginPath(); ctx.roundRect(18, 14, 476, 68, 16); ctx.fill();
  ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 24px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(text.slice(0, 32), 256, 56);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true }));
  sprite.scale.set(6.2, 1.15, 1); return sprite;
}

function makeSkinTexture(baseColorHex, tattooStyle) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const ctx = c.getContext('2d'); ctx.fillStyle = baseColorHex || '#dcb896'; ctx.fillRect(0, 0, 256, 256);
  if (tattooStyle && tattooStyle !== 'nessuno') {
    ctx.strokeStyle = tattooStyle === 'cicatrici_abisso' ? '#9b30ff' : tattooStyle === 'tribali_crepuscolo' ? '#00e5ff' : '#ffd700';
    ctx.lineWidth = 4;
    for (let i = 24; i < 240; i += 36) { ctx.beginPath(); ctx.moveTo(i, 20); ctx.lineTo(i + 18, 128); ctx.lineTo(i, 236); ctx.stroke(); }
  }
  return new THREE.CanvasTexture(c);
}

function buildAvatarMesh(dna, equipped = {}, labelText = '') {
  const group = new THREE.Group();
  const sil = dna.silhouette || (dna.isArtifact ? 'automa' : 'umana');
  const isArt = Boolean(dna.isArtifact || sil === 'automa' || sil === 'golem');
  const skinHex = dna.colore_pelle || (sil === 'automa' ? '#c59b27' : sil === 'golem' ? '#4a4554' : sil === 'orchesca' ? '#5c7c4e' : sil === 'demoniaca' ? '#7a283b' : '#dcb896');
  const accentCol = new THREE.Color(dna.color || '#00ffff');

  const skinMat = new THREE.MeshStandardMaterial({ map: makeSkinTexture(skinHex, dna.tatuaggi), metalness: isArt ? 0.85 : 0.08, roughness: isArt ? 0.25 : 0.62 });
  const clothMat = new THREE.MeshStandardMaterial({ color: isArt ? 0x3b2f1c : 0x261f38, roughness: 0.55, metalness: isArt ? 0.7 : 0.15 });
  const glowMat = new THREE.MeshStandardMaterial({ color: accentCol, emissive: accentCol, emissiveIntensity: 0.9 });

  const torsoPts = [new THREE.Vector2(0.01, 0.82), new THREE.Vector2(0.26, 0.84), new THREE.Vector2(0.24, 1.12), new THREE.Vector2(0.36, 1.48), new THREE.Vector2(0.32, 1.72), new THREE.Vector2(0.01, 1.75)];
  group.add(new THREE.Mesh(new THREE.LatheGeometry(torsoPts, 18), clothMat));

  const core = new THREE.Mesh(new THREE.OctahedronGeometry(isArt ? 0.13 : 0.07, 1), glowMat);
  core.position.set(0, 1.44, 0.34); group.add(core);

  const buildLimb = (rTop, rBot, len, mat) => {
    const gL = new THREE.Group();
    gL.add(new THREE.Mesh(new THREE.SphereGeometry(rTop * 1.15, 12, 12), mat));
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, len, 14), mat); seg.position.y = -len / 2;
    const tip = new THREE.Mesh(new THREE.SphereGeometry(rBot * 1.1, 10, 10), mat); tip.position.y = -len;
    gL.add(seg, tip); return gL;
  };

  const armL = buildLimb(0.105, 0.075, 0.76, skinMat); armL.position.set(-0.42, 1.66, 0);
  const armR = buildLimb(0.105, 0.075, 0.76, skinMat); armR.position.set(0.42, 1.66, 0);
  const legL = buildLimb(0.135, 0.09, 0.82, clothMat); legL.position.set(-0.17, 0.84, 0);
  const legR = buildLimb(0.135, 0.09, 0.82, clothMat); legR.position.set(0.17, 0.84, 0);
  group.add(armL, armR, legL, legR);
  group.userData = { legL, legR, armL, armR };

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.12, 0.18, 12), skinMat); neck.position.y = 1.80;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 18), skinMat);
  head.scale.set(sil === 'elfica' ? 0.88 : 0.96, sil === 'nanica' ? 0.95 : 1.08, 0.98); head.position.y = 2.08;
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 10), glowMat); eyeL.position.set(-0.095, 2.11, 0.25);
  const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 10), glowMat); eyeR.position.set(0.095, 2.11, 0.25);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.10, 8), skinMat); nose.rotation.x = Math.PI / 2.2; nose.position.set(0, 2.06, 0.28);
  const chin = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), skinMat); chin.position.set(0, 1.94, 0.22);
  group.add(neck, head, eyeL, eyeR, nose, chin);

  if (sil === 'elfica') {
    const earGeo = new THREE.ConeGeometry(0.04, 0.26, 6);
    const eL = new THREE.Mesh(earGeo, skinMat); eL.position.set(-0.31, 2.10, -0.02); eL.rotation.z = 1.15;
    const eR = new THREE.Mesh(earGeo, skinMat); eR.position.set(0.31, 2.10, -0.02); eR.rotation.z = -1.15;
    group.add(eL, eR);
  } else if (sil === 'nanica') {
    const beard = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.58, 12), new THREE.MeshStandardMaterial({ color: 0xb8860b }));
    beard.rotation.x = Math.PI; beard.position.set(0, 1.72, 0.20); group.add(beard);
  } else if (sil === 'orchesca') {
    const tuskGeo = new THREE.ConeGeometry(0.025, 0.12, 6); const tMat = new THREE.MeshStandardMaterial({ color: 0xf5f5dc });
    const tL = new THREE.Mesh(tuskGeo, tMat); tL.position.set(-0.09, 1.98, 0.27);
    const tR = new THREE.Mesh(tuskGeo, tMat); tR.position.set(0.09, 1.98, 0.27); group.add(tL, tR);
  } else if (sil === 'automa') {
    const gearBack = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.04, 6, 12), makePBRMaterial('ottone'));
    gearBack.position.set(0, 1.45, -0.32); group.add(gearBack); animatedEntities.push({ mesh: gearBack, rotZ: 0.04 });
  }

  const hairMat = new THREE.MeshStandardMaterial({ color: accentCol, roughness: 0.45 });
  if (dna.capelli && dna.capelli !== 'rasati') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.30, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
    cap.position.set(0, 2.10, -0.02); group.add(cap);
  }
  if (dna.extra === 'corna_ricurve' || sil === 'demoniaca') {
    const hGeo = new THREE.ConeGeometry(0.055, 0.42, 8); const hMat = makePBRMaterial('ossidiana');
    const hL = new THREE.Mesh(hGeo, hMat); hL.position.set(-0.17, 2.40, 0.04); hL.rotation.z = 0.28;
    const hR = new THREE.Mesh(hGeo, hMat); hR.position.set(0.17, 2.40, 0.04); hR.rotation.z = -0.28; group.add(hL, hR);
  }
  if (dna.extra === 'ali_meccaniche') {
    const wGeo = new THREE.BoxGeometry(0.95, 0.42, 0.05); const wMat = makePBRMaterial('ottone');
    const wL = new THREE.Mesh(wGeo, wMat); wL.position.set(-0.56, 1.52, -0.28); wL.rotation.y = 0.35;
    const wR = new THREE.Mesh(wGeo, wMat); wR.position.set(0.56, 1.52, -0.28); wR.rotation.y = -0.35; group.add(wL, wR);
  }
  if (dna.extra === 'coda_eterea' || sil === 'demoniaca') {
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.015, 0.85, 8), hairMat);
    tail.position.set(0, 0.72, -0.38); tail.rotation.x = -0.75; group.add(tail);
  }

  if (equipped.elmo) {
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), makePBRMaterial(equipped.elmo.material, equipped.elmo.visual_params?.color));
    helm.position.set(0, 2.11, 0); group.add(helm);
  }
  if (equipped.corazza) {
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.30, 0.88, 16), makePBRMaterial(equipped.corazza.material, equipped.corazza.visual_params?.color));
    plate.position.y = 1.32; group.add(plate);
  }
  if (equipped.spallacci) {
    const pL = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), makePBRMaterial(equipped.spallacci.material, equipped.spallacci.visual_params?.color));
    pL.position.set(-0.46, 1.72, 0); const pR = pL.clone(); pR.position.x = 0.46; group.add(pL, pR);
  }
  if (equipped.guanti) {
    const brL = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.34, 10), makePBRMaterial(equipped.guanti.material, equipped.guanti.visual_params?.color));
    brL.position.y = -0.55; armL.add(brL); armR.add(brL.clone());
  }
  if (equipped.schinieri) {
    const grL = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.10, 0.42, 10), makePBRMaterial(equipped.schinieri.material, equipped.schinieri.visual_params?.color));
    grL.position.y = -0.58; legL.add(grL); legR.add(grL.clone());
  }
  if (equipped.mantello) {
    const cape = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.18, 0.06), makePBRMaterial(equipped.mantello.material, equipped.mantello.visual_params?.color));
    cape.position.set(0, 1.15, -0.34); cape.rotation.x = 0.14; group.add(cape);
  }

  const hScale = sil === 'nanica' ? 0.82 : (Number(dna.altezza) || 1.0);
  const mScale = sil === 'nanica' || sil === 'orchesca' || sil === 'golem' ? 1.24 : (Number(dna.muscolosita) || 1.0);
  group.scale.set(mScale, hScale, mScale);
  if (labelText) { const lbl = makeLabel(labelText, dna.color || '#ffd700'); lbl.position.y = 2.95; lbl.scale.set(3.4, 0.65, 1); group.add(lbl); }
  if (window.GLBSystem) GLBSystem.attachRealModel(group, dna);
  return group;
}

myAvatarMesh = buildAvatarMesh(myDNA, myEquipped, myUsername);
myAvatarMesh.position.set(0, 0, 65);
scene.add(myAvatarMesh);

function spawnPetMesh() {
  if (myPetMesh) scene.remove(myPetMesh);
  if (!myPet) return;
  myPetMesh = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 12), makePBRMaterial('ottone', myPet.color || '#ffd700'));
  body.position.y = 0.7;
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.65, 8), makePBRMaterial('cristallo_crepuscolo'));
  head.rotation.x = Math.PI / 2; head.position.set(0, 1.05, 0.55);
  const lbl = makeLabel('🐾 ' + myPet.name, '#00ffff'); lbl.position.y = 1.8; lbl.scale.set(2.8, 0.55, 1);
  myPetMesh.add(body, head, lbl);
  myPetMesh.position.set(myAvatarMesh.position.x + 2, 0, myAvatarMesh.position.z + 2);
  scene.add(myPetMesh);
}
spawnPetMesh();

function buildArchitecturalEntity(ent) {
  const vp = ent.visual_params || {};
  const col = vp.color || (ent.created_by === 'dark' ? '#9b30ff' : '#ffd700');
  const forma = vp.forma || (vp.stile === 'romano' ? 'tempio_romano' : 'cattedrale_gotica');
  const g = new THREE.Group();

  if (ent.name?.includes('Altare') || ent.name?.includes('Santuario') || ent.entity_type === 'citta_centro') {
    const deityStat = buildAvatarMesh({
      silhouette: ent.created_by === 'dark' ? 'demoniaca' : 'umana',
      isArtifact: true, color: col, extra: ent.created_by === 'light' ? 'ali_meccaniche' : 'corna_ricurve'
    }, {}, '');
    deityStat.scale.set(2.4, 2.4, 2.4); deityStat.position.set(0, 0.5, -4); g.add(deityStat);
  }

  if (forma === 'tempio_romano') {
    const mMat = makePBRMaterial('marmo_acciaio', '#f3efe6');
    const gMat = makePBRMaterial('ottone', col);
    const floor = new THREE.Mesh(new THREE.BoxGeometry(14, 0.6, 18), mMat); floor.position.y = 0.3;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(10.5, 4.2, 4), gMat); roof.position.set(0, 9.2, 0); roof.rotation.y = Math.PI / 4;
    const step2 = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.5, 16.6), mMat); step2.position.y = 0.85;
    const pediment = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 7.6, 3.2, 3), gMat);
    pediment.rotation.z = Math.PI / 2; pediment.rotation.y = Math.PI / 2; pediment.position.set(0, 8.6, 8.6);
    const altarFire = new THREE.PointLight(col, 2.2, 38); altarFire.position.set(0, 4.2, 2);
    g.add(floor, step2, roof, pediment, altarFire);
    [-5.5, 5.5].forEach(cx => {
      for (let cz = -7; cz <= 7; cz += 3.5) {
        const colMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.52, 6.8, 12), mMat);
        colMesh.position.set(cx, 3.8, cz); g.add(colMesh);
        colliders.push({ x: ent.pos_x + cx, z: ent.pos_z + cz, r: 0.6 });
      }
    });
  } else if (forma === 'casa_legno' || forma === 'casa_lamiera') {
    const wallMat = makePBRMaterial(forma === 'casa_legno' ? 'legno_cuoio' : 'lamiera', col);
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(7, 4.2, 0.4), wallMat); backWall.position.set(0, 2.1, -3.5);
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4.2, 7), wallMat); leftWall.position.set(-3.5, 2.1, 0);
    const rightWall = leftWall.clone(); rightWall.position.x = 3.5;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(5.6, 2.6, 4), makePBRMaterial(forma === 'casa_legno' ? 'legno_cuoio' : 'ossidiana'));
    roof.position.set(0, 5.4, 0); roof.rotation.y = Math.PI / 4;
    const table = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.9, 10), makePBRMaterial('legno_cuoio')); table.position.set(0, 0.45, -1);
    g.add(backWall, leftWall, rightWall, roof, table);
    colliders.push({ x: ent.pos_x - 3.5, z: ent.pos_z, r: 1.2 }, { x: ent.pos_x + 3.5, z: ent.pos_z, r: 1.2 }, { x: ent.pos_x, z: ent.pos_z - 3.5, r: 1.5 });
  } else {
    const stMat = makePBRMaterial('marmo_acciaio', '#363042');
    const brMat = makePBRMaterial('ottone', col);
    const naveFloor = new THREE.Mesh(new THREE.BoxGeometry(16, 0.6, 22), stMat); naveFloor.position.y = 0.3;
    const spireL = new THREE.Mesh(new THREE.ConeGeometry(1.8, 16, 6), brMat); spireL.position.set(-6.5, 8.5, 8);
    const spireR = spireL.clone(); spireR.position.x = 6.5;
    const roseWindow = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.25, 8, 18), makePBRMaterial('cristallo_crepuscolo', col));
    roseWindow.position.set(0, 7.5, 10.5);
    g.add(naveFloor, spireL, spireR, roseWindow);
    if (window.HQGraphics) {
      for (let az = -8; az <= 8; az += 4) {
        const arch = HQGraphics.buildGothicArch(13.5, 9.2, 0.7, stMat);
        arch.position.set(0, 0.6, az);
        g.add(arch);
      }
    }
    const brazierLight = new THREE.PointLight(col, 2.2, 38);
    brazierLight.position.set(0, 4.5, 4);
    g.add(brazierLight);
    animatedEntities.push({ mesh: roseWindow, rotZ: 0.015 });
    [-6.5, 6.5].forEach(px => {
      for (let pz = -8; pz <= 8; pz += 4) {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 9.5, 1.1), stMat);
        pillar.position.set(px, 5.0, pz); g.add(pillar);
        colliders.push({ x: ent.pos_x + px, z: ent.pos_z + pz, r: 0.8 });
      }
    });
  }

  if (vp.is_city_hub || vp.is_portal || ent.entity_type === 'portale') {
    const pRing = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.28, 10, 24), makePBRMaterial('cristallo_crepuscolo', '#00ffff'));
    pRing.position.set(0, 3.2, 12); g.add(pRing); animatedEntities.push({ mesh: pRing, rotZ: 0.03 });
    const ps = document.getElementById('portal-select');
    if (ps && !Array.from(ps.options).some(o => o.text.includes(ent.name))) {
      const opt = document.createElement('option');
      opt.value = `${ent.pos_x},${ent.pos_z + 18}`;
      opt.text = `🌀 ${ent.name} (${Math.round(ent.pos_x)}, ${Math.round(ent.pos_z)})`;
      ps.appendChild(opt);
    }
  }

  const lbl = makeLabel(ent.name, col); lbl.position.y = 12.5; g.add(lbl);
  g.position.set(ent.pos_x, 0, ent.pos_z); scene.add(g);
}

function renderEntity3D(ent) {
  worldEntitiesList.push(ent);
  const vp = ent.visual_params || {};
  const col = vp.color || '#d4af37';

  if (vp.is_npc) {
    const npc = buildAvatarMesh({ color: col, ...vp }, {}, ent.name);
    npc.position.set(ent.pos_x, 0, ent.pos_z); scene.add(npc);
    animatedEntities.push({ mesh: npc, patrolOriginX: ent.pos_x, patrolOriginZ: ent.pos_z, phase: Math.random() * 6 });
    interactiveEntities.push({ ent, mesh: npc }); return;
  }

  if (vp.is_geo) {
    const gt = vp.geo_type, rad = vp.raggio || 35, alt = vp.altezza || 45;
    if (gt === 'montagna') {
      const m = new THREE.Mesh(new THREE.ConeGeometry(rad, alt, 7), makePBRMaterial('marmo_acciaio', col));
      m.position.set(ent.pos_x, alt / 2, ent.pos_z); scene.add(m); colliders.push({ x: ent.pos_x, z: ent.pos_z, r: rad * 0.8 });
    } else if (gt === 'lago' || gt === 'mare') {
      const lk = new THREE.Mesh(new THREE.CircleGeometry(rad, 32), new THREE.MeshStandardMaterial({ color: 0x1565c0, emissive: 0x06213e, roughness: 0.15, metalness: 0.5 }));
      lk.rotation.x = -Math.PI / 2; lk.position.set(ent.pos_x, 0.06, ent.pos_z); scene.add(lk);
    } else if (gt === 'strada' || gt === 'ponte') {
      const dx = (vp.x2 || 0) - ent.pos_x, dz = (vp.z2 || 0) - ent.pos_z;
      const rd = new THREE.Mesh(new THREE.BoxGeometry(12, 0.25, Math.max(12, Math.hypot(dx, dz))), makePBRMaterial('marmo_acciaio', '#524a5e'));
      rd.position.set((ent.pos_x + (vp.x2 || 0)) / 2, 0.12, (ent.pos_z + (vp.z2 || 0)) / 2); rd.rotation.y = Math.atan2(dx, dz); scene.add(rd);
    } else if (gt === 'foresta') {
      for (let i = 0; i < 16; i++) {
        const tx = ent.pos_x + Math.cos(i * 2.4) * (rad * (i / 16));
        const tz = ent.pos_z + Math.sin(i * 2.4) * (rad * (i / 16));
        const tr = new THREE.Mesh(new THREE.ConeGeometry(2.6, 8.5, 7), new THREE.MeshStandardMaterial({ color: col }));
        tr.position.set(tx, 4.2, tz); scene.add(tr);
      }
    }
    return;
  }

  if (ent.entity_type === 'fauna' || ent.entity_type === 'flora') {
    const g = new THREE.Group();
    const m = new THREE.Mesh(ent.entity_type === 'fauna' ? new THREE.SphereGeometry(0.75, 12, 12) : new THREE.OctahedronGeometry(1.1, 0), makePBRMaterial('cristallo_crepuscolo', col));
    m.position.y = 1.1;
    const lbl = makeLabel((ent.entity_type === 'fauna' ? '🦌 ' : '🌿 ') + ent.name, col); lbl.position.y = 2.6; lbl.scale.set(3.2, 0.6, 1);
    g.add(m, lbl); g.position.set(ent.pos_x, 0, ent.pos_z); scene.add(g);
    interactiveEntities.push({ ent, mesh: g }); return;
  }

  if (vp.glb_url && THREE.GLTFLoader) {
    const loader = new THREE.GLTFLoader();
    loader.load(vp.glb_url, gltf => {
      const m = gltf.scene;
      const sc = Number(vp.scala) || 1.5;
      m.scale.set(sc, sc, sc);
      m.position.set(ent.pos_x, 0, ent.pos_z);
      const lbl = makeLabel(ent.name, col); lbl.position.y = 8; m.add(lbl);
      scene.add(m);
    });
    return;
  }
  if (vp.procedural_script) {
    const g = new THREE.Group();
    try {
      const factory = new Function('THREE', 'group', 'window', 'document', 'fetch', 'localStorage', vp.procedural_script);
      const tickFn = factory(THREE, g, undefined, undefined, undefined, undefined);
      if (typeof tickFn === 'function') animatedEntities.push({ customTick: tickFn });
    } catch (e) {}
    g.position.set(ent.pos_x, 0, ent.pos_z); scene.add(g); return;
  }

  buildArchitecturalEntity(ent);
}

renderEntity3D({ name: '☀️ Altare Supremo di Aurelius Solis', entity_type: 'citta_centro', created_by: 'light', pos_x: 0, pos_z: -7500, visual_params: { stile: 'romano', is_city_hub: true, color: '#ffd700' } });
renderEntity3D({ name: '🌑 Cattedrale Nera di Noxum Obsidian', entity_type: 'citta_centro', created_by: 'dark', pos_x: 0, pos_z: 7500, visual_params: { stile: 'gotico_steampunk', is_city_hub: true, color: '#9b30ff' } });

const keys = {};
let camAngle = 0, camPitch = 0.44, camDist = 10.5, isDragging = false, prevX = 0, prevY = 0, joyX = 0, joyY = 0;

window.addEventListener('keydown', e => { if (!['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName)) keys[e.key.toLowerCase()] = true; });
window.addEventListener('keyup', e => keys[e.key.toLowerCase()] = false);
let prevMouseX = null, prevMouseY = null;
window.addEventListener('mousedown', e => {
  if (e.target.closest('.panel, .modal, button, select, input, textarea, #joy-zone, #minimap')) return;
  isDragging = true; prevMouseX = e.clientX; prevMouseY = e.clientY;
}, true);
window.addEventListener('mouseup', () => { isDragging = false; prevMouseX = null; prevMouseY = null; }, true);
window.addEventListener('mousemove', e => {
  if (e.target.closest('.modal, input, textarea, select')) return;
  if (isDragging || e.buttons === 1 || e.buttons === 2) {
    if (prevMouseX !== null) {
      camAngle -= (e.clientX - prevMouseX) * 0.008;
      camPitch = Math.max(0.15, Math.min(1.15, camPitch + (e.clientY - prevMouseY) * 0.006));
    }
    prevMouseX = e.clientX; prevMouseY = e.clientY;
  } else {
    prevMouseX = e.clientX; prevMouseY = e.clientY;
  }
}, true);
window.addEventListener('wheel', e => {
  if (e.target.closest('.modal')) return;
  camDist = Math.max(4, Math.min(38, camDist + e.deltaY * 0.012));
}, { passive: true, capture: true }); 
window.addEventListener('touchend', () => isDragging = false);
window.addEventListener('touchmove', e => { if (!isDragging) return; camAngle -= (e.touches[0].clientX - prevX) * 0.008; camPitch = Math.max(0.15, Math.min(1.1, camPitch + (e.touches[0].clientY - prevY) * 0.006)); prevX = e.touches[0].clientX; prevY = e.touches[0].clientY; });

const joyZone = document.getElementById('joy-zone'), joyKnob = document.getElementById('joy-knob');
joyZone.addEventListener('touchmove', e => {
  e.stopPropagation();
  const rect = joyZone.getBoundingClientRect();
  const dx = e.touches[0].clientX - (rect.left + 48), dy = e.touches[0].clientY - (rect.top + 48);
  const dist = Math.min(32, Math.hypot(dx, dy)), ang = Math.atan2(dy, dx);
  joyX = (Math.cos(ang) * dist) / 32; joyY = -(Math.sin(ang) * dist) / 32;
  joyKnob.style.transform = `translate(${Math.cos(ang) * dist}px, ${Math.sin(ang) * dist}px)`;
});
joyZone.addEventListener('touchend', () => { joyX = 0; joyY = 0; joyKnob.style.transform = 'translate(0px,0px)'; });

function toggleSprint() { sprintActive = !sprintActive; document.getElementById('btn-sprint').innerText = sprintActive ? '⚡ Corsa: ON' : '⚡ Corsa: OFF'; }
function checkCollision(nx, nz) {
  if (Math.abs(nx) > 9600 || Math.abs(nz) > 9600) return true;
  if (Math.abs(nz) < 13.5 && Math.abs(nx) > 7.5 && Math.abs(nx + 3000) > 7.5 && Math.abs(nx - 3000) > 7.5) return true;
  for (const c of colliders) if (Math.hypot(nx - c.x, nz - c.z) < c.r + 0.5) return true;
  return false;
}

function getCelestialCycle() {
  const angle = (Date.now() * 0.00008) % (Math.PI * 2);
  const sunY = Math.sin(angle);
  sunOrb.position.set(myAvatarMesh.position.x + Math.cos(angle) * 900, sunY * 900, myAvatarMesh.position.z - 400);
  moonOrb.position.set(myAvatarMesh.position.x - Math.cos(angle) * 900, -sunY * 900, myAvatarMesh.position.z + 400);
  sunLight.position.copy(sunOrb.position);
  if (sunY > 0.25) { scene.background.setHex(0x282138); hemiLight.intensity = 1.1; sunLight.intensity = 1.25; return { phase: '☀️ Giorno', bonusText: '+20% Forza Luce | -15% Ombra' }; }
  if (sunY < -0.25) { scene.background.setHex(0x1f2942); hemiLight.intensity = 1.25; sunLight.intensity = 1.1; return { phase: '🌑 Notte', bonusText: '+20% Forza & Mana Ombra | -15% Luce' }; }
  scene.background.setHex(0x2d2442); hemiLight.intensity = 1.35; sunLight.intensity = 1.2; return { phase: '🌆 Crepuscolo', bonusText: '+30% Potere Crepuscolo & Traditori' };
}

function updateHUDWallet() {
  const tot = Number(myProfile.copper_balance) || 0;
  document.getElementById('wallet-hud').innerText = `${Math.floor(tot / 10000)} Oro ${Math.floor((tot % 10000) / 100)} Arg ${tot % 100} Ram`;
}

let lastSync = 0;
function updateMovement() {
  if (keys['q']) camAngle += 0.035;
  if (keys['e']) camAngle -= 0.035;
  let forward = joyY, strafe = joyX;
  if (keys['w'] || keys['arrowup']) forward += 1;
  if (keys['s'] || keys['arrowdown']) forward -= 1;
  if (keys['a'] || keys['arrowleft']) strafe -= 1;
  if (keys['d'] || keys['arrowright']) strafe += 1;

  const isMoving = Math.abs(forward) > 0.05 || Math.abs(strafe) > 0.05;
  if (isMoving) {
    const sin = Math.sin(camAngle), cos = Math.cos(camAngle);
    const vx = (-sin * forward + cos * strafe), vz = (-cos * forward - sin * strafe);
    const len = Math.hypot(vx, vz) || 1;
    const speed = (keys['shift'] || sprintActive) ? 3.6 : 0.45;
    const dx = (vx / len) * speed, dz = (vz / len) * speed;
    myAvatarMesh.rotation.y = Math.atan2(dx, dz);
    if (!checkCollision(myAvatarMesh.position.x + dx, myAvatarMesh.position.z)) { myAvatarMesh.position.x += dx; if (orbitCtrl) camera.position.x += dx; }
    if (!checkCollision(myAvatarMesh.position.x, myAvatarMesh.position.z + dz)) { myAvatarMesh.position.z += dz; if (orbitCtrl) camera.position.z += dz; }
    if (myAvatarMesh.userData.walkAct && myAvatarMesh.userData.idleAct) { myAvatarMesh.userData.idleAct.stop(); myAvatarMesh.userData.walkAct.play(); }
    const swing = Math.sin(Date.now() * 0.013) * 0.58;
    myAvatarMesh.userData.legL.rotation.x = swing; myAvatarMesh.userData.legR.rotation.x = -swing;
    myAvatarMesh.userData.armL.rotation.x = -swing * 0.8; myAvatarMesh.userData.armR.rotation.x = swing * 0.8;
  } else {
    if (myAvatarMesh.userData.walkAct && myAvatarMesh.userData.idleAct) { myAvatarMesh.userData.walkAct.stop(); myAvatarMesh.userData.idleAct.play(); }
    myAvatarMesh.userData.legL.rotation.x = 0; myAvatarMesh.userData.legR.rotation.x = 0;
    myAvatarMesh.userData.armL.rotation.x = 0; myAvatarMesh.userData.armR.rotation.x = 0;
  }
  if (myPetMesh) {
    myPetMesh.position.x += (myAvatarMesh.position.x + 2.2 - myPetMesh.position.x) * 0.05;
    myPetMesh.position.z += (myAvatarMesh.position.z + 2.2 - myPetMesh.position.z) * 0.05;
  }
  const dist = camDist;
  if (!orbitCtrl) camera.position.set(myAvatarMesh.position.x + Math.sin(camAngle) * dist * Math.cos(camPitch), myAvatarMesh.position.y + 1.8 + Math.sin(camPitch) * dist, myAvatarMesh.position.z + Math.cos(camAngle) * dist * Math.cos(camPitch));
  if (orbitCtrl) { orbitCtrl.target.set(myAvatarMesh.position.x, myAvatarMesh.position.y + 1.8, myAvatarMesh.position.z); orbitCtrl.update(); camAngle = Math.atan2(camera.position.x - myAvatarMesh.position.x, camera.position.z - myAvatarMesh.position.z); } else { camera.lookAt(myAvatarMesh.position.x, myAvatarMesh.position.y + 1.8, myAvatarMesh.position.z); }

  if (isMoving && currentWorld && Date.now() - lastSync > 1500) {
    lastSync = Date.now();
    supabaseClient.from('avatars').upsert({ user_id: myPlayerId, world_id: currentWorld.id, pos_x: myAvatarMesh.position.x, pos_z: myAvatarMesh.position.z, visual_dna: myDNA, equipped_items: myEquipped });
  }
}

function teleportTo(x, z) { myAvatarMesh.position.set(x, 0, z); if (orbitCtrl) camera.position.set(x, 5.5, z + 9); }

async function interactNearby() {
  const near = interactiveEntities.find(it => Math.hypot(it.ent.pos_x - myAvatarMesh.position.x, it.ent.pos_z - myAvatarMesh.position.z) < 14);
  if (!near) { alert('Nessun NPC o creatura nel raggio di 14 metri. Avvicinati a un abitante o a un animale!'); return; }
  const e = near.ent;
  if (e.entity_type === 'fauna') {
    const tame = confirm(`Hai incontrato ${e.name}!\nOK = ADDOMESTICA come Pet (10 Argento) | ANNULLA = CACCIA (+15 Argento)`);
    if (tame) {
      if (myProfile.copper_balance < 1000) { alert('Servono almeno 10 Argento (1000 Rame) per l’esca!'); return; }
      myProfile.copper_balance -= 1000;
      myPet = { name: e.name, color: e.visual_params?.color || '#ffd700' };
      localStorage.setItem('ms_pet', JSON.stringify(myPet));
      spawnPetMesh();
      alert(`🐾 ${e.name} ora è il tuo Compagno fedele!`);
    } else {
      myProfile.copper_balance += 1500;
      alert(`🏹 Hai cacciato ${e.name} ottenendo ${e.metadata?.risorsa_drop || 'risorse rare'} (+15 Argento)!`);
    }
    updateHUDWallet();
    if (authUser) await supabaseClient.from('profiles').update({ copper_balance: myProfile.copper_balance }).eq('id', myPlayerId);
    scene.remove(near.mesh);
    interactiveEntities.splice(interactiveEntities.indexOf(near), 1);
  } else {
    alert(`💬 ${e.name} (${e.metadata?.razza || 'Popolo'}):\n"${e.metadata?.dialogo || 'Benvenuto nella nostra terra, viandante.'}"`);
  }
}

function drawMinimap() {
  const mm = document.getElementById('minimap');
  if (!mm || !myAvatarMesh) return;
  const ctx = mm.getContext('2d');
  ctx.clearRect(0, 0, 110, 110);
  const scale = 0.0065, cx = 55, cy = 55, z = myAvatarMesh.position.z;
  document.getElementById('gps-coords').innerText = `X: ${Math.round(myAvatarMesh.position.x)} | Z: ${Math.round(z)}`;
  document.getElementById('biome-label').innerText = z < -1500 ? '(Regno Luce)' : z > 1500 ? '(Impero Ombra)' : '(Crepuscolo)';
  ctx.fillStyle = '#1b6ca8'; ctx.fillRect(0, cy + (0 - z) * scale - 2, 110, 4);
  worldEntitiesList.forEach(e => {
    const dx = cx + (e.pos_x - myAvatarMesh.position.x) * scale, dy = cy + (e.pos_z - z) * scale;
    if (Math.hypot(dx - cx, dy - cy) < 52) {
      ctx.fillStyle = e.created_by === 'dark' ? '#9b30ff' : e.created_by === 'twilight' ? '#00e5ff' : '#ffd700';
      ctx.fillRect(dx - 2, dy - 2, 4, 4);
    }
  });
  ctx.fillStyle = '#00ffff'; ctx.beginPath(); ctx.arc(cx, cy, 3.5, 0, Math.PI * 2); ctx.fill();
}

function drawFullWorldMap() {
  const canvas = document.getElementById('world-map-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#252033'; ctx.fillRect(0, 0, W, H * 0.42);
  ctx.fillStyle = '#1c1829'; ctx.fillRect(0, H * 0.42, W, H * 0.16);
  ctx.fillStyle = '#191124'; ctx.fillRect(0, H * 0.58, W, H * 0.42);
  ctx.fillStyle = '#1565c0'; ctx.fillRect(0, H / 2 - 4, W, 8);
  [-3000, 0, 3000].forEach(bx => {
    const px = ((bx + 10000) / 20000) * W;
    ctx.fillStyle = '#ffd700'; ctx.fillRect(px - 5, H / 2 - 6, 10, 12);
  });
  worldEntitiesList.forEach(e => {
    const px = ((e.pos_x + 10000) / 20000) * W, py = ((e.pos_z + 10000) / 20000) * H;
    ctx.fillStyle = e.entity_type.includes('lago') ? '#00bfff' : e.created_by === 'dark' ? '#bb66ff' : e.created_by === 'twilight' ? '#00ffff' : '#ffd700';
    ctx.beginPath(); ctx.arc(px, py, e.visual_params?.is_city_hub ? 6 : 3.5, 0, Math.PI * 2); ctx.fill();
    if (e.visual_params?.is_city_hub || e.entity_type === 'portale') {
      ctx.fillStyle = '#ffffff'; ctx.font = '10px sans-serif'; ctx.fillText(e.name.slice(0, 18), px + 8, py + 3);
    }
  });
  const mx = ((myAvatarMesh.position.x + 10000) / 20000) * W, my = ((myAvatarMesh.position.z + 10000) / 20000) * H;
  ctx.fillStyle = '#00ff88'; ctx.beginPath(); ctx.arc(mx, my, 5.5, 0, Math.PI * 2); ctx.fill();
  canvas.onclick = ev => {
    const r = canvas.getBoundingClientRect();
    const sx = canvas.width / r.width;
    const sy = canvas.height / r.height;
    const cx = (ev.clientX - r.left) * sx;
    const cy = (ev.clientY - r.top) * sy;
    teleportTo(Math.round((cx / canvas.width) * 20000 - 10000), Math.round((cy / canvas.height) * 20000 - 10000));
    closeModals();
  };
}

async function initAuthAndProfile() {
  const { data: { session } } = await supabaseClient.auth.getSession();
  if (session?.user) {
    authUser = session.user; myPlayerId = authUser.id;
    const { data: prof } = await supabaseClient.from('profiles').select('*').eq('id', myPlayerId).single();
    if (prof) {
      myProfile = prof; myUsername = prof.username || myUsername;
      document.getElementById('player-name').innerText = myUsername;
      document.getElementById('auth-status').innerHTML = `✅ Connesso come <b>${authUser.email}</b> (${prof.role === 'demigod_creator' ? '👑 Semidio Creatore' : 'Eroe'})`;
      if (prof.role === 'demigod_creator') document.getElementById('btn-creator-panel').style.display = 'inline-block';
    }
    const { data: av } = await supabaseClient.from('avatars').select('*').eq('user_id', myPlayerId).single();
    if (av?.visual_dna) {
      myDNA = av.visual_dna; myEquipped = av.equipped_items || {};
      scene.remove(myAvatarMesh);
      animatedEntities = animatedEntities.filter(a => {
        if (a.customTick) return true;
        let node = a.mesh;
        while (node && node !== scene) node = node.parent;
        return node === scene;
      });
      myAvatarMesh = buildAvatarMesh(myDNA, myEquipped, myUsername);
      myAvatarMesh.position.set(av.pos_x || 0, 0, av.pos_z || 65);
      scene.add(myAvatarMesh);
    }
  }
  updateHUDWallet();
}

async function loginUser() {
  const { error } = await supabaseClient.auth.signInWithPassword({ email: document.getElementById('auth-email').value.trim(), password: document.getElementById('auth-pass').value });
  if (error) return alert('Errore login: ' + error.message);
  location.reload();
}

async function registerUser() {
  const { data, error } = await supabaseClient.auth.signUp({ email: document.getElementById('auth-email').value.trim(), password: document.getElementById('auth-pass').value });
  if (error) return alert('Errore registrazione: ' + error.message);
  if (data.user) {
    await supabaseClient.from('profiles').upsert({ id: data.user.id, username: myUsername, copper_balance: 2500 });
    alert('Account creato! Ora sei connesso in modo permanente.');
    location.reload();
  }
}

async function logoutUser() { await supabaseClient.auth.signOut(); location.reload(); }
function toggleP2P() {
  myProfile.p2p_bandwidth_active = !myProfile.p2p_bandwidth_active;
  document.getElementById('btn-p2p').innerText = myProfile.p2p_bandwidth_active ? '🟢 Condivisione Banda P2P: ATTIVA (+5 Rame/min)' : '🔌 Attiva Condivisione Banda P2P';
}
setInterval(() => { if (myProfile.p2p_bandwidth_active) { myProfile.copper_balance = (Number(myProfile.copper_balance) || 0) + 5; updateHUDWallet(); } }, 60000);

function renderDynamicRaceControls(raceName) {
  const info = window._raceCatalog[raceName];
  const vars = info?.variabili_razza || {
    occhi: ['dorati','azzurri','violetti','smeraldo','meccanici'],
    naso: ['dritto','aquilino','affilato','piatto','ottone'],
    mento: ['scolpito','affilato','squadrato','zanne','runico'],
    capelli: ['chioma_fluente','treccia_norrena','cresta_vapore','bobine_rame','rasati'],
    tatuaggi: ['nessuno','rune_solari','circuiti_vapore','cicatrici_abisso','tribali_crepuscolo'],
    extra: ['nessuno','ali_meccaniche','corna_ricurve','coda_eterea','aureola_ingranaggi']
  };
  document.getElementById('race-details-box').innerHTML = info
    ? `<b>${raceName}</b> (${info.silhouette || 'umana'}): ${info.descrizione || ''}<br>✨ <b>Abilità:</b> ${info.abilita_passiva || '-'} | ⚠️ <b>Debolezza:</b> ${info.debolezza || '-'}`
    : 'Seleziona una razza forgiata dalle IA per sbloccare le varianti anatomiche della specie.';
  document.getElementById('dynamic-race-fields').innerHTML = Object.entries(vars).map(([part, opts]) => `
    <div class="form-group"><label>${part.toUpperCase()} (Varianti di Razza)</label>
    <select id="var-${part}">${(Array.isArray(opts) ? opts : []).map(o => `<option value="${o}" ${myDNA[part] === o ? 'selected' : ''}>${o.replace(/_/g, ' ')}</option>`).join('')}</select></div>
  `).join('');
}

async function saveAvatarDNA() {
  const [raceName, isArt] = document.getElementById('race-select').value.split('|');
  const newNick = document.getElementById('nick-input').value.trim();
  if (newNick) { myUsername = newNick; localStorage.setItem('ms_username', myUsername); document.getElementById('player-name').innerText = myUsername; }
  const rMeta = window._raceCatalog[raceName] || {};
  myDNA = {
    race: raceName, silhouette: rMeta.silhouette || (isArt === 'true' ? 'automa' : 'umana'), isArtifact: isArt === 'true',
    altezza: Number(document.getElementById('height-slider').value), muscolosita: Number(document.getElementById('musc-slider').value),
    color: document.getElementById('color-select').value, colore_pelle: rMeta.palette_pelle?.[0] || null
  };
  ['occhi','naso','mento','capelli','tatuaggi','extra'].forEach(k => { const el = document.getElementById('var-' + k); if (el) myDNA[k] = el.value; });
  localStorage.setItem('ms_dna', JSON.stringify(myDNA));
  const oldPos = myAvatarMesh.position.clone();
  scene.remove(myAvatarMesh);
  animatedEntities = animatedEntities.filter(a => {
    if (a.customTick) return true;
    let node = a.mesh;
    while (node && node !== scene) node = node.parent;
    return node === scene;
  });
  myAvatarMesh = buildAvatarMesh(myDNA, myEquipped, myUsername);
  myAvatarMesh.position.copy(oldPos);
  scene.add(myAvatarMesh);
  if (currentWorld) {
    await supabaseClient.from('profiles').upsert({ id: myPlayerId, username: myUsername });
    await supabaseClient.from('avatars').upsert({ user_id: myPlayerId, world_id: currentWorld.id, race_name: raceName, is_artifact_race: myDNA.isArtifact, visual_dna: myDNA, equipped_items: myEquipped });
  }
  closeModals();
}

function equipItem(itemId) {
  const item = worldItemsCatalog.find(i => i.id === itemId);
  if (!item) return;
  if (myEquipped[item.slot]?.id === item.id) delete myEquipped[item.slot];
  else myEquipped[item.slot] = item;
  localStorage.setItem('ms_equipped', JSON.stringify(myEquipped));
  const oldPos = myAvatarMesh.position.clone();
  scene.remove(myAvatarMesh);
  animatedEntities = animatedEntities.filter(a => {
    let node = a.mesh;
    while (node && node !== scene) node = node.parent;
    return node === scene;
  });
  myAvatarMesh = buildAvatarMesh(myDNA, myEquipped, myUsername);
  myAvatarMesh.position.copy(oldPos);
  scene.add(myAvatarMesh);
  openModal('modal-gear');
}

function closeModals() { document.querySelectorAll('.modal').forEach(m => m.classList.remove('active')); }

async function openModal(id) {
  closeModals();
  document.getElementById(id).classList.add('active');
  if (id === 'modal-map') { drawFullWorldMap(); return; }
  if (id === 'modal-avatar') {
    document.getElementById('nick-input').value = myUsername;
    renderDynamicRaceControls(document.getElementById('race-select').value.split('|')[0]);
    return;
  }
  if (id === 'modal-sheet') {
    const cyc = getCelestialCycle();
    const gb = Object.values(myEquipped).reduce((acc, it) => ({ hp: acc.hp + (it.bonuses?.hp || 0), mana: acc.mana + (it.bonuses?.mana || 0), forza: acc.forza + (it.bonuses?.forza || 0) }), { hp: 0, mana: 0, forza: 0 });
    const rMeta = window._raceCatalog[myDNA.race] || {};
    document.getElementById('hero-sheet-body').innerHTML = `
      <div class="card-item"><b>${myUsername}</b> — Razza: <b>${myDNA.race}</b> (${myProfile.role === 'demigod_creator' ? '👑 Semidio Creatore' : 'Avventuriero'})<br>
      ❤️ HP Max: <b>${100 + (rMeta.bonus_hp || 0) + gb.hp}</b> | 💧 Mana Max: <b>${100 + (rMeta.bonus_mana || 0) + gb.mana}</b> | ⚔️ Forza Base: <b>${10 + gb.forza}</b><br>
      🐾 Pet: <b>${myPet ? myPet.name : 'Nessuno'}</b></div>
      <div class="card-item card-twi"><b>${cyc.phase}</b> — Regole di Forza Attive: <b>${cyc.bonusText}</b></div>`;
    return;
  }
  if (!currentWorld) return;

  if (id === 'modal-gear') {
    const slots = ['elmo','corazza','spallacci','guanti','schinieri','mantello'];
    document.getElementById('equipped-summary').innerHTML = '<b>Equipaggiamento Indossato:</b><br>' + slots.map(s => `${s.toUpperCase()}: <b>${myEquipped[s]?.name || 'Vuoto'}</b>`).join(' | ');
    const { data } = await supabaseClient.from('world_items').select('*').eq('world_id', currentWorld.id).order('created_at', { ascending: false });
    worldItemsCatalog = data || [];
    document.getElementById('items-catalog-list').innerHTML = worldItemsCatalog.length
      ? worldItemsCatalog.map(it => `<div class="card-item ${it.created_by === 'dark' ? 'card-dark' : ''}"><b>${it.name}</b> [${it.slot.toUpperCase()} — ${it.style} in ${it.material}]<br>${it.description || ''}<br>Bonus: +${it.bonuses?.hp||0} HP, +${it.bonuses?.mana||0} Mana, +${it.bonuses?.forza||0} Forza <button style="float:right;" onclick="equipItem('${it.id}')">${myEquipped[it.slot]?.id === it.id ? '✅ Rimuovi' : '🛡️ Indossa in 3D'}</button></div>`).join('')
      : '<div class="card-item">Nessuna armatura o vestito ancora forgiato.</div>';
  }
  if (id === 'modal-comics') {
    const { data } = await supabaseClient.from('divine_logs').select('*').eq('world_id', currentWorld.id).order('created_at', { ascending: false }).limit(24);
    document.getElementById('comics-list').innerHTML = data?.length
      ? data.reverse().map(l => `<div class="comic-bubble ${l.speaker === 'dark' ? 'comic-dark' : l.speaker === 'twilight' ? 'comic-twi' : 'comic-light'}"><div style="font-size:10px;opacity:0.8;margin-bottom:3px;">${l.speaker === 'dark' ? '🌑' : l.speaker === 'twilight' ? '⚖️' : '☀️'} Turno #${l.turn_number}</div>${l.message}</div>`).join('')
      : '<div class="card-item">Nessun dialogo registrato.</div>';
  }
  if (id === 'modal-pray') {
    const { data } = await supabaseClient.from('player_prayers').select('*').eq('world_id', currentWorld.id).order('created_at', { ascending: false }).limit(6);
    document.getElementById('prayers-history').innerHTML = '<div style="font-size:11px;color:#d4af37;margin-bottom:5px;">📜 Ultime Preghiere:</div>' +
      (data?.length ? data.map(p => `<div class="card-item"><b>${p.username}</b> (${p.processed ? '✅ Letta' : '⏳ In attesa'}): "${p.prayer_text}"</div>`).join('') : '<div class="card-item">Nessuna preghiera recente.</div>');
  }
  if (id === 'modal-laws') {
    const { data } = await supabaseClient.from('divine_primitives').select('*').eq('world_id', currentWorld.id).order('created_at', { ascending: false });
    const { data: rivs } = await supabaseClient.from('world_rivalries').select('*').eq('world_id', currentWorld.id).eq('active', true);
    document.getElementById('primitives-list').innerHTML =
      (rivs?.length ? '<h3 style="color:#ff8c00;font-size:13px;margin-bottom:6px;">⚔️ Rivalità Epiche Attive</h3>' + rivs.map(r => `<div class="card-item card-dark"><b>${r.faction_a.toUpperCase()} vs ${r.faction_b.toUpperCase()}</b> (${r.tension}%): ${r.subject}</div>`).join('') : '') +
      (data?.length ? data.map(p => `<div class="card-item ${p.creator === 'dark' ? 'card-dark' : ''}"><b>${p.name}</b> <i>(${p.category})</i><br>${p.rules?.descrizione || ''}</div>`).join('') : '');
  }
  if (id === 'modal-book') {
    const { data } = await supabaseClient.from('world_chapters').select('*').eq('world_id', currentWorld.id).order('chapter_number', { ascending: true });
    document.getElementById('chapters-list').innerHTML = data?.length
      ? data.map(c => `<div class="card-item"><h3 style="color:#ffd700;margin-bottom:5px;">${c.title}</h3><p>${c.content}</p></div>`).join('')
      : '<div class="card-item">Il Prologo e i Capitoli appariranno qui al prossimo ciclo.</div>';
  }
  if (id === 'modal-creator') {
    const { data } = await supabaseClient.from('creator_whispers').select('*').eq('world_id', currentWorld.id).order('created_at', { ascending: false }).limit(10);
    document.getElementById('creator-whispers-list').innerHTML = data?.length
      ? data.map(w => `<div class="card-item ${w.sender === 'creator' ? 'card-twi' : ''}"><b>${w.sender === 'creator' ? '👑 TU (Architetto)' : '🔮 Risposta IA (' + w.sender + ')'}:</b> ${w.message}</div>`).join('')
      : '<div class="card-item">Nessun ordine privato ancora inviato.</div>';
  }
}

async function sendPrayer() {
  const text = document.getElementById('prayer-text').value.trim();
  if (!text || !currentWorld) return;
  await supabaseClient.from('player_prayers').insert({ world_id: currentWorld.id, user_id: myPlayerId, username: myUsername, target_deity: document.getElementById('prayer-target').value, prayer_text: text });
  document.getElementById('prayer-text').value = ''; openModal('modal-pray');
}

async function sendCreatorWhisper() {
  const msg = document.getElementById('creator-msg').value.trim();
  if (!msg || !currentWorld) return;
  await supabaseClient.from('creator_whispers').insert({ world_id: currentWorld.id, sender: 'creator', message: msg });
  document.getElementById('creator-msg').value = ''; openModal('modal-creator');
}

async function triggerImmediateTurn(forceChapter) {
  alert('Invocazione della Triade in corso... Attendi qualche secondo.');
  const r = await fetch(forceChapter ? '/api/turn?force_chapter=true' : '/api/turn?force_all=true');
  const j = await r.json();
  alert('Turno #' + j.turnNumber + ' completato! Skill eseguite: ' + (j.executedSkills?.length || 0));
  location.reload();
}

async function initGame() {
  const sub = document.getElementById('deities-subtitle');
  if (sub) sub.innerText = '⏳ Connessione a Supabase in corso...';
  await initAuthAndProfile();
  let world = null;
  try {
    const res = await supabaseClient.from('worlds').select('*').eq('slug', 'steampunk-1').single();
    if (res.error && sub) sub.innerText = '⚠️ DB Err: ' + res.error.message;
    world = res.data;
  } catch (e) { if (sub) sub.innerText = '⚠️ Net Err: ' + e.message; } if (!world) { return; }
  if (!world) return;
  currentWorld = world;
  document.getElementById('world-title').innerText = `⚙️ ${world.official_name} (Era ${world.current_era})`;
  document.getElementById('deities-subtitle').innerText = `☀️ ${world.deity_light_name} vs 🌑 ${world.deity_dark_name} vs ⚖️ ${world.deity_twilight_name || 'Crepuscolo'}`;
  if (world.territory_balance) {
    document.getElementById('bal-light').style.width = (world.territory_balance.light || 34) + '%';
    document.getElementById('bal-twi').style.width = (world.territory_balance.twilight || 33) + '%';
    document.getElementById('bal-dark').style.width = (world.territory_balance.dark || 33) + '%';
  }
  const { data: ents } = await supabaseClient.from('world_entities').select('*').eq('world_id', world.id);
  if (ents) { ents.forEach(renderEntity3D); const sub = document.getElementById('deities-subtitle'); if (sub) sub.innerText += ' | 📦 ' + ents.length + ' luoghi/NPC'; }

  const { data: races } = await supabaseClient.from('divine_primitives').select('*').eq('world_id', world.id).eq('category', 'razza_giocabile');
  const sel = document.getElementById('race-select');
  const baseRaces = [
    { name: 'Umano', rules: { silhouette: 'umana', descrizione: 'Equilibrato e versatile.' } },
    { name: 'Elfo Silvano', rules: { silhouette: 'elfica', descrizione: 'Orecchie lunghe, grazia solare.' } },
    { name: 'Nano Ingegnere', rules: { silhouette: 'nanica', descrizione: 'Possente, barba intrecciata, maestro d’ottone.' } },
    { name: 'Orco delle Forge', rules: { silhouette: 'orchesca', descrizione: 'Massiccio con zanne possenti.' } },
    { name: 'Stirpe dell’Abisso', rules: { silhouette: 'demoniaca', descrizione: 'Corna, coda e affinità con l’ombra.' } },
    { name: 'Automa d’Ottone', rules: { silhouette: 'automa', is_artefatto: true, descrizione: 'Costrutto meccanico con ingranaggio dorsale.' } }
  ];
  [...baseRaces, ...(races || [])].forEach(r => {
    window._raceCatalog[r.name] = r.rules || {};
    const opt = document.createElement('option');
    opt.value = r.name + '|' + Boolean(r.rules?.is_artefatto);
    opt.text = (r.rules?.is_artefatto ? '⚙️ ' : '✨ ') + r.name;
    sel.appendChild(opt);
  });
  sel.onchange = () => renderDynamicRaceControls(sel.value.split('|')[0]);

  setInterval(async () => {
    if (!currentWorld) return;
    const { data: ents } = await supabaseClient.from('world_entities').select('*').eq('world_id', currentWorld.id);
    if (ents) ents.forEach(e => { if (!worldEntitiesList.some(old => old.id === e.id)) renderEntity3D(e); });
    if (document.getElementById('modal-comics')?.classList.contains('active')) openModal('modal-comics');
  }, 20000);
  supabaseClient.channel('world-v7')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'world_entities' }, p => {
      if (p.new.world_id === world.id && !worldEntitiesList.some(e => e.id === p.new.id)) renderEntity3D(p.new);
    })
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'divine_logs' }, p => {
      if (p.new.world_id === world.id && document.getElementById('modal-comics')?.classList.contains('active')) openModal('modal-comics');
    })
    .subscribe();
}

function animate() {
  requestAnimationFrame(animate);
  if (window.GLBSystem) GLBSystem.updateAll(0.016);
  updateMovement(); drawMinimap();
  if (!window._lastHud || Date.now() - window._lastHud > 1000) { window._lastHud = Date.now(); const cyc = getCelestialCycle(); const wTxt = document.getElementById('wallet-hud')?.innerText || '0 Oro 25 Arg 0 Ram'; document.getElementById('cycle-status').innerHTML = `${cyc.phase} | ❤️ <span id="hp-val">100</span> 💧 <span id="mana-val">100</span> | 💰 <span id="wallet-hud">${wTxt}</span>`; }
  animatedEntities.forEach(a => {
    if (a.rotX) a.mesh.rotation.x += a.rotX;
    if (a.rotY) a.mesh.rotation.y += a.rotY;
    if (a.rotZ) a.mesh.rotation.z += a.rotZ;
    if (a.patrolOriginX !== undefined) { const dPlayer = Math.hypot(a.patrolOriginX - myAvatarMesh.position.x, a.patrolOriginZ - myAvatarMesh.position.z); a.mesh.visible = dPlayer < 320; if (!a.mesh.visible) return;
      const t = Date.now() * 0.0006 + a.phase;
      a.mesh.position.x = a.patrolOriginX + Math.cos(t) * 6; a.mesh.position.z = a.patrolOriginZ + Math.sin(t) * 6; a.mesh.rotation.y = -t;
    }
    if (a.customTick) { try { a.customTick(Date.now() * 0.001); } catch (e) {} }
  });
  renderer.render(scene, camera);
}

window.addEventListener('resize', () => { camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); renderer.setSize(window.innerWidth, window.innerHeight); });
initGame(); animate();




window.openModal = openModal;
window.closeModals = closeModals;
window.saveAvatarDNA = saveAvatarDNA;
window.equipItem = equipItem;
window.sendPrayer = sendPrayer;
window.sendCreatorWhisper = sendCreatorWhisper;
window.triggerImmediateTurn = triggerImmediateTurn;
window.teleportTo = teleportTo;
window.toggleSprint = toggleSprint;
window.interactNearby = interactNearby;
window.toggleP2P = toggleP2P;

window.loginUser = async function() {
  const box = document.getElementById('auth-status');
  const email = (document.getElementById('auth-email')?.value || '').trim();
  const password = document.getElementById('auth-pass')?.value || '';
  if (!email || password.length < 6) { if (box) box.innerHTML = '⚠️ Inserisci email valida e password di almeno 6 caratteri.'; return; }
  if (box) box.innerHTML = '⏳ Accesso a Supabase in corso...';
  const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
  if (error) { if (box) box.innerHTML = '❌ ' + error.message; return; }
  if (box) box.innerHTML = '✅ Connesso! Ricarico...';
  setTimeout(() => location.reload(), 500);
};

window.registerUser = async function() {
  const box = document.getElementById('auth-status');
  const email = (document.getElementById('auth-email')?.value || '').trim();
  const password = document.getElementById('auth-pass')?.value || '';
  if (!email || password.length < 6) { if (box) box.innerHTML = '⚠️ Inserisci email valida e password di almeno 6 caratteri.'; return; }
  if (box) box.innerHTML = '⏳ Registrazione su Supabase in corso...';
  const { data, error } = await supabaseClient.auth.signUp({ email, password });
  if (error) { if (box) box.innerHTML = '❌ ' + error.message; return; }
  if (data?.user) {
    await supabaseClient.from('profiles').upsert({ id: data.user.id, username: myUsername, copper_balance: 2500 });
    if (data.session) { setTimeout(() => location.reload(), 500); }
    else if (box) box.innerHTML = '📩 Account creato! Conferma l email su Supabase SQL Editor e poi premi Accedi.';
  }
};

window.logoutUser = async function() { await supabaseClient.auth.signOut(); location.reload(); };
