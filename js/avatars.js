import { state } from './state.js';
import { scene, getTerrainHeight } from './scene.js';
import { makePBRMaterial, makeLabel } from './graphics.js';

const gltfLoader = THREE.GLTFLoader ? new THREE.GLTFLoader() : null;
const glbMixers = [];
const DEFAULT_GLB_BASE = 'https://githubusercontent.com';
const glbCache = new Map();
const glbFailed = new Set();

function loadGlb(url, onLoad) {
  if (glbFailed.has(url)) { onLoad(null); return; }
  const cached = glbCache.get(url);
  if (cached) { onLoad(cached); return; }
  gltfLoader.load(url, gltf => { glbCache.set(url, gltf); onLoad(gltf); }, undefined, () => { glbFailed.add(url); onLoad(null); });
}

export function updateAvatarMixers(delta) {
  glbMixers.forEach(m => m.mixer.update(delta));
}

function makeSkinTexture(baseColorHex, tattooStyle) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseColorHex || '#dcb896';
  ctx.fillRect(0, 0, 256, 256);
  if (tattooStyle && tattooStyle !== 'nessuno') {
    ctx.strokeStyle = tattooStyle === 'cicatrici_abisso' ? '#9b30ff' : tattooStyle === 'tribali_crepuscolo' ? '#00e5ff' : '#ffd700';
    ctx.lineWidth = 4;
    for (let i = 24; i < 240; i += 36) {
      ctx.beginPath(); ctx.moveTo(i, 20); ctx.lineTo(i + 18, 128); ctx.lineTo(i, 236); ctx.stroke();
    }
  }
  return new THREE.CanvasTexture(c);
}

function attachGearSlot(targetGroup, slot, item, armL, armR, legL, legR) {
  if (!item) return;
  const mat = makePBRMaterial(item.material, item.visual_params?.color);

  if (item.visual_params?.glb_url && gltfLoader) {
    loadGlb(item.visual_params.glb_url, gltf => {
      if (!gltf) return;
      const m = gltf.scene.clone();
      const yOffsets = { elmo: 2.15, corazza: 1.35, spallacci: 1.72, guanti: 1.0, schinieri: 0.45, mantello: 1.2 };
      m.position.set(0, yOffsets[slot] || 1.2, slot === 'mantello' ? -0.35 : 0);
      targetGroup.add(m);
    });
    return;
  }

  const asymmetric = Boolean(item.visual_params?.asimmetria || item.visual_params?.asymmetric);

  if (slot === 'vestito') {
    const robe = new THREE.Mesh(new THREE.ConeGeometry(0.64, 1.62, 14, 1, true), mat);
    robe.position.set(0, 1.12, -0.04);
    robe.scale.set(0.92, 1, 0.82);
    targetGroup.add(robe);
    if (asymmetric) {
      const sash = new THREE.Mesh(new THREE.BoxGeometry(0.34, 1.15, 0.12), mat);
      sash.position.set(0.42, 1.18, 0.12);
      sash.rotation.z = -0.18;
      targetGroup.add(sash);
    }
    return;
  }

  if (slot === 'elmo') {
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), mat);
    helm.position.set(0, 2.11, 0); targetGroup.add(helm);
    if (asymmetric) {
      const crest = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.62, 0.42), mat);
      crest.position.set(0.24, 2.32, 0.08);
      crest.rotation.z = -0.16;
      targetGroup.add(crest);
    }
  } else if (slot === 'corazza') {
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.30, 0.88, 16), mat);
    plate.position.y = 1.32; targetGroup.add(plate);
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.40, 0.40, 0.16, 16), mat);
    belt.position.y = 0.98; targetGroup.add(belt);
    if (asymmetric) {
      const pauldron = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.52, 0.42), mat);
      pauldron.position.set(0.44, 1.5, 0.08);
      pauldron.rotation.z = -0.18;
      targetGroup.add(pauldron);
    }
  } else if (slot === 'spallacci') {
    const pL = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), mat);
    pL.position.set(-0.46, 1.72, 0);
    const pR = pL.clone(); pR.position.x = 0.46;
    targetGroup.add(pL, pR);
    if (asymmetric) {
      const extra = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), mat);
      extra.position.set(0.62, 1.84, 0.06);
      targetGroup.add(extra);
    }
  } else if (slot === 'guanti' && armL && armR) {
    const brL = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.34, 10), mat);
    brL.position.y = -0.55; armL.add(brL); armR.add(brL.clone());
    if (asymmetric) {
      const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.14, 0.10), mat);
      buckle.position.set(0.14, -0.62, 0.12);
      armR.add(buckle);
    }
  } else if (slot === 'schinieri' && legL && legR) {
    const grL = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.10, 0.42, 10), mat);
    grL.position.y = -0.58; legL.add(grL); legR.add(grL.clone());
    if (asymmetric) {
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, 0.22), mat);
      guard.position.set(0.10, -0.72, 0.10);
      legR.add(guard);
    }
  } else if (slot === 'mantello') {
    const cape = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.18, 0.06), mat);
    cape.position.set(0, 1.15, -0.34); cape.rotation.x = 0.14; targetGroup.add(cape);
    if (asymmetric) {
      const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.10), mat);
      clasp.position.set(0.30, 1.62, -0.26);
      targetGroup.add(clasp);
    }
  }
}

export function buildAvatarMesh(dna, equipped = {}, labelText = '') {
  const group = new THREE.Group();
  const sil = dna.silhouette || (dna.isArtifact ? 'automa' : 'umana');
  const isArt = Boolean(dna.isArtifact || sil === 'automa' || sil === 'golem');
  const skinHex = dna.colore_pelle || (sil === 'automa' ? '#c59b27' : sil === 'golem' ? '#4a4554' : sil === 'orchesca' ? '#5c7c4e' : sil === 'demoniaca' ? '#7a283b' : '#dcb896');
  const accentCol = new THREE.Color(dna.color || '#00ffff');

  const skinMat = new THREE.MeshStandardMaterial({ map: makeSkinTexture(skinHex, dna.tatuaggi), metalness: isArt ? 0.85 : 0.08, roughness: isArt ? 0.25 : 0.62 });
  const clothMat = new THREE.MeshStandardMaterial({ color: isArt ? 0x3b2f1c : 0x261f38, roughness: 0.55, metalness: isArt ? 0.7 : 0.15 });
  const glowMat = new THREE.MeshStandardMaterial({ color: accentCol, emissive: accentCol, emissiveIntensity: 0.9 });

  const bodyRoot = new THREE.Group();
  const torsoPts = [new THREE.Vector2(0.01, 0.82), new THREE.Vector2(0.26, 0.84), new THREE.Vector2(0.24, 1.12), new THREE.Vector2(0.36, 1.48), new THREE.Vector2(0.32, 1.72), new THREE.Vector2(0.01, 1.75)];
  bodyRoot.add(new THREE.Mesh(new THREE.LatheGeometry(torsoPts, 18), clothMat));

  const core = new THREE.Mesh(new THREE.OctahedronGeometry(isArt ? 0.13 : 0.07, 1), glowMat);
  core.position.set(0, 1.44, 0.34); bodyRoot.add(core);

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
  bodyRoot.add(armL, armR, legL, legR);

  if (sil === 'nanica') {
    const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 10), clothMat);
    shoulders.position.set(0, 1.74, 0);
    shoulders.scale.set(1.45, 0.62, 0.85);
    bodyRoot.add(shoulders);
    const hips = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), clothMat);
    hips.position.set(0, 0.9, 0);
    hips.scale.set(1.3, 0.7, 0.9);
    bodyRoot.add(hips);
  } else if (sil === 'orchesca') {
    const hump = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 10), clothMat);
    hump.position.set(0, 1.98, -0.2);
    hump.scale.set(1.15, 0.85, 0.95);
    bodyRoot.add(hump);
  }

  group.userData = { legL, legR, armL, armR };

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.12, 0.18, 12), skinMat); neck.position.y = 1.80;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 18), skinMat);
  head.scale.set(sil === 'elfica' ? 0.88 : 0.96, sil === 'nanica' ? 0.95 : 1.08, 0.98); head.position.y = 2.08;
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 10), glowMat); eyeL.position.set(-0.095, 2.11, 0.25);
  const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 10), glowMat); eyeR.position.set(0.095, 2.11, 0.25);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.10, 8), skinMat); nose.rotation.x = Math.PI / 2.2; nose.position.set(0, 2.06, 0.28);
  const chin = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), skinMat); chin.position.set(0, 1.94, 0.22);
  bodyRoot.add(neck, head, eyeL, eyeR, nose, chin);

  if (sil === 'elfica') {
    const earGeo = new THREE.ConeGeometry(0.04, 0.26, 6);
    const eL = new THREE.Mesh(earGeo, skinMat); eL.position.set(-0.31, 2.10, -0.02); eL.rotation.z = 1.15;
    const eR = new THREE.Mesh(earGeo, skinMat); eR.position.set(0.31, 2.10, -0.02); eR.rotation.z = -1.15;
    bodyRoot.add(eL, eR);
  } else if (sil === 'nanica') {
    const beard = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.58, 12), new THREE.MeshStandardMaterial({ color: 0xb8860b }));
    beard.rotation.x = Math.PI; beard.position.set(0, 1.72, 0.20); bodyRoot.add(beard);
  } else if (sil === 'orchesca') {
    const tuskGeo = new THREE.ConeGeometry(0.025, 0.12, 6); const tMat = new THREE.MeshStandardMaterial({ color: 0xf5f5dc });
    const tL = new THREE.Mesh(tuskGeo, tMat); tL.position.set(-0.09, 1.98, 0.27);
    const tR = new THREE.Mesh(tuskGeo, tMat); tR.position.set(0.09, 1.98, 0.27); bodyRoot.add(tL, tR);
  } else if (sil === 'automa') {
    const gearBack = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.04, 6, 12), makePBRMaterial('ottone'));
    gearBack.position.set(0, 1.45, -0.32); bodyRoot.add(gearBack);
    state.animatedEntities.push({ mesh: gearBack, rotZ: 0.04 });
  }

  const hairMat = new THREE.MeshStandardMaterial({ color: accentCol, roughness: 0.45 });
  if (dna.capelli && dna.capelli !== 'rasati') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.30, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
    cap.position.set(0, 2.10, -0.02); bodyRoot.add(cap);
  }
  group.add(bodyRoot);

  // Tratti extra ed equipaggiamento restano agganciati al gruppo principale anche se arriva un GLB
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

  ['elmo', 'corazza', 'spallacci', 'guanti', 'schinieri', 'mantello', 'vestito'].forEach(slot => {
    attachGearSlot(group, slot, equipped[slot], armL, armR, legL, legR);
  });

  const hScale = sil === 'nanica' ? 0.82 : (Number(dna.altezza) || 1.0);
  const mScale = sil === 'nanica' || sil === 'orchesca' || sil === 'golem' ? 1.24 : (Number(dna.muscolosita) || 1.0);
  group.scale.set(mScale, hScale, mScale);

  if (labelText) {
    const lbl = makeLabel(labelText, dna.color || '#ffd700');
    lbl.position.y = 2.95; lbl.scale.set(3.4, 0.65, 1); group.add(lbl);
  }

  if (gltfLoader) {
    const glbSrc = dna.glb_url || (DEFAULT_GLB_BASE + ((sil === 'automa' || sil === 'golem') ? 'RobotExpressive/RobotExpressive.glb' : (sil === 'elfica' ? 'Xbot.glb' : 'Soldier.glb')));
    const scaleFix = (!dna.glb_url && (sil === 'automa' || sil === 'golem')) ? 0.55 : 1.45;
    const applyGlb = gltf => {
      if (!gltf) return;
      group.remove(bodyRoot);
      const model = gltf.scene.clone();
      model.scale.set(scaleFix, scaleFix, scaleFix);
      if (!dna.glb_url && sil !== 'automa' && sil !== 'golem' && sil !== 'elfica') model.rotation.y = Math.PI;
      model.traverse(node => {
        if (node.isMesh && node.material) {
          node.material = node.material.clone();
          node.material.emissive = accentCol;
          node.material.emissiveIntensity = 0.14;
        }
      });
      group.add(model);
      if (gltf.animations?.length) {
        const mixer = new THREE.AnimationMixer(model);
        const idleClip = gltf.animations.find(a => /idle/i.test(a.name)) || gltf.animations[0];
        const walkClip = gltf.animations.find(a => /walk|run/i.test(a.name)) || gltf.animations[1] || idleClip;
        const idleAct = mixer.clipAction(idleClip);
        const walkAct = mixer.clipAction(walkClip);
        idleAct.play();
        group.userData.idleAct = idleAct;
        group.userData.walkAct = walkAct;
        glbMixers.push({ mixer, group });
      }
    };
    const cached = glbCache.get(glbSrc);
    if (cached) { applyGlb(cached); }
    else loadGlb(glbSrc, applyGlb);
  }
  return group;
}

export function spawnPetMesh() {
  if (state.myPetMesh) scene.remove(state.myPetMesh);
  if (!state.myPet) return;
  const petGroup = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 12), makePBRMaterial('ottone', state.myPet.color || '#ffd700'));
  body.position.y = 0.7;
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.65, 8), makePBRMaterial('cristallo_crepuscolo'));
  head.rotation.x = Math.PI / 2; head.position.set(0, 1.05, 0.55);
  const lbl = makeLabel('🐾 ' + state.myPet.name, '#00ffff'); lbl.position.y = 1.8; lbl.scale.set(2.8, 0.55, 1);
  petGroup.add(body, head, lbl);
  const ax = state.myAvatarMesh ? state.myAvatarMesh.position.x : 0;
  const az = state.myAvatarMesh ? state.myAvatarMesh.position.z : 65;
  const ay = state.myAvatarMesh ? state.myAvatarMesh.position.y : getTerrainHeight(ax + 2, az + 2);
  petGroup.position.set(ax + 2, ay, az + 2);
  scene.add(petGroup);
  state.myPetMesh = petGroup;
}
