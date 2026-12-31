import { state, supabaseClient } from './state.js';
import { scene, camera, orbitCtrl, getTerrainHeight } from './scene.js';
import { spawnPetMesh } from './avatars.js';
import { updateHUDWallet, openActivityModal } from './ui.js';

const keys = {};
let camAngle = 0, camPitch = 0.44, camDist = 10.5;
let isDragging = false, prevX = 0, prevY = 0, joyX = 0, joyY = 0;
let lastSync = 0;

export function initControls() {
  window.addEventListener('keydown', e => {
    if (!['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
      keys[e.key.toLowerCase()] = true;
    }
  });
  window.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });

  if (!orbitCtrl) {
    let prevMouseX = null, prevMouseY = null;
    window.addEventListener('mousedown', e => {
      if (e.target.closest('.panel, .modal, button, select, input, textarea, #joy-zone, #minimap')) return;
      isDragging = true; prevMouseX = e.clientX; prevMouseY = e.clientY;
    }, true);
    window.addEventListener('mouseup', () => { isDragging = false; prevMouseX = null; prevMouseY = null; }, true);
    window.addEventListener('mousemove', e => {
      if (!isDragging || prevMouseX === null) return;
      camAngle -= (e.clientX - prevMouseX) * 0.008;
      camPitch = Math.max(0.15, Math.min(1.15, camPitch + (e.clientY - prevMouseY) * 0.006));
      prevMouseX = e.clientX; prevMouseY = e.clientY;
    }, true);
    window.addEventListener('wheel', e => {
      if (e.target.closest('.modal')) return;
      camDist = Math.max(4, Math.min(38, camDist + e.deltaY * 0.012));
    }, { passive: true, capture: true });
    window.addEventListener('touchstart', e => {
      if (e.target.closest('.panel, .modal, #joy-zone')) return;
      isDragging = true; prevX = e.touches[0].clientX; prevY = e.touches[0].clientY;
    });
    window.addEventListener('touchend', () => { isDragging = false; });
    window.addEventListener('touchmove', e => {
      if (!isDragging) return;
      camAngle -= (e.touches[0].clientX - prevX) * 0.008;
      camPitch = Math.max(0.15, Math.min(1.1, camPitch + (e.touches[0].clientY - prevY) * 0.006));
      prevX = e.touches[0].clientX; prevY = e.touches[0].clientY;
    });
  }

  const joyZone = document.getElementById('joy-zone');
  const joyKnob = document.getElementById('joy-knob');
  if (joyZone && joyKnob) {
    joyZone.addEventListener('touchmove', e => {
      e.stopPropagation();
      const rect = joyZone.getBoundingClientRect();
      const dx = e.touches[0].clientX - (rect.left + 48);
      const dy = e.touches[0].clientY - (rect.top + 48);
      const dist = Math.min(32, Math.hypot(dx, dy));
      const ang = Math.atan2(dy, dx);
      joyX = (Math.cos(ang) * dist) / 32;
      joyY = -(Math.sin(ang) * dist) / 32;
      joyKnob.style.transform = `translate(${Math.cos(ang) * dist}px, ${Math.sin(ang) * dist}px)`;
    });
    joyZone.addEventListener('touchend', () => {
      joyX = 0; joyY = 0;
      joyKnob.style.transform = 'translate(0px,0px)';
    });
  }
}

export function toggleSprint() {
  state.sprintActive = !state.sprintActive;
  const btn = document.getElementById('btn-sprint');
  if (btn) btn.innerText = state.sprintActive ? '⚡ Corsa: ON' : '⚡ Corsa: OFF';
}

function checkCollision(nx, nz) {
  if (Math.abs(nx) > 9600 || Math.abs(nz) > 9600) return true;
  if (Math.abs(nz) < 13.5 && Math.abs(nx) > 7.5 && Math.abs(nx + 3000) > 7.5 && Math.abs(nx - 3000) > 7.5) return true;
  for (const c of state.colliders) {
    if (Math.hypot(nx - c.x, nz - c.z) < c.r + 0.5) return true;
  }
  return false;
}

export function updateMovement() {
  const avatar = state.myAvatarMesh;
  if (!avatar) return;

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
    const vx = (-sin * forward + cos * strafe);
    const vz = (-cos * forward - sin * strafe);
    const len = Math.hypot(vx, vz) || 1;
    const speed = (keys['shift'] || state.sprintActive) ? 3.6 : 0.45;
    const dx = (vx / len) * speed, dz = (vz / len) * speed;

    avatar.rotation.y = Math.atan2(dx, dz);
    if (!checkCollision(avatar.position.x + dx, avatar.position.z)) {
      avatar.position.x += dx;
      avatar.position.y = getTerrainHeight(avatar.position.x, avatar.position.z);
      if (orbitCtrl) camera.position.x += dx;
    }
    if (!checkCollision(avatar.position.x, avatar.position.z + dz)) {
      avatar.position.z += dz;
      avatar.position.y = getTerrainHeight(avatar.position.x, avatar.position.z);
      if (orbitCtrl) camera.position.z += dz;
    }

    if (avatar.userData.walkAct && avatar.userData.idleAct) {
      avatar.userData.idleAct.stop();
      avatar.userData.walkAct.play();
    }
    const swing = Math.sin(Date.now() * 0.013) * 0.58;
    avatar.userData.legL.rotation.x = swing;
    avatar.userData.legR.rotation.x = -swing;
    avatar.userData.armL.rotation.x = -swing * 0.8;
    avatar.userData.armR.rotation.x = swing * 0.8;
  } else {
    if (avatar.userData.walkAct && avatar.userData.idleAct) {
      avatar.userData.walkAct.stop();
      avatar.userData.idleAct.play();
    }
    avatar.userData.legL.rotation.x = 0;
    avatar.userData.legR.rotation.x = 0;
    avatar.userData.armL.rotation.x = 0;
    avatar.userData.armR.rotation.x = 0;
  }

  if (state.myPetMesh) {
    state.myPetMesh.position.x += (avatar.position.x + 2.2 - state.myPetMesh.position.x) * 0.05;
    state.myPetMesh.position.z += (avatar.position.z + 2.2 - state.myPetMesh.position.z) * 0.05;
    state.myPetMesh.position.y += (avatar.position.y - state.myPetMesh.position.y) * 0.05;
  }

  if (orbitCtrl) {
    orbitCtrl.target.set(avatar.position.x, avatar.position.y + 1.8, avatar.position.z);
    orbitCtrl.update();
    camAngle = Math.atan2(camera.position.x - avatar.position.x, camera.position.z - avatar.position.z);
  } else {
    camera.position.set(
      avatar.position.x + Math.sin(camAngle) * camDist * Math.cos(camPitch),
      avatar.position.y + 1.8 + Math.sin(camPitch) * camDist,
      avatar.position.z + Math.cos(camAngle) * camDist * Math.cos(camPitch)
    );
    camera.lookAt(avatar.position.x, avatar.position.y + 1.8, avatar.position.z);
  }

  if (isMoving && state.currentWorld && Date.now() - lastSync > 1500) {
    lastSync = Date.now();
    supabaseClient.from('avatars').upsert({
      user_id: state.myPlayerId,
      world_id: state.currentWorld.id,
      pos_x: avatar.position.x,
      pos_z: avatar.position.z,
      visual_dna: state.myDNA,
      equipped_items: state.myEquipped
    });
  }
}

export function teleportTo(x, z) {
  if (!state.myAvatarMesh) return;
  state.myAvatarMesh.position.set(x, getTerrainHeight(x, z), z);
  if (orbitCtrl) camera.position.set(x, 5.5, z + 9);
}

export async function interactNearby() {
  const avatar = state.myAvatarMesh;
  if (!avatar) return;
  const idx = state.interactiveEntities.findIndex(
    it => Math.hypot((Number(it.ent.pos_x) || 0) - avatar.position.x, (Number(it.ent.pos_z) || 0) - avatar.position.z) < 14
  );
  if (idx === -1) {
    alert('Nessun NPC o creatura nel raggio di 14 metri. Avvicinati a un abitante o a un animale!');
    return;
  }
  const near = state.interactiveEntities[idx];
  const e = near.ent;
  const isActivity = e.visual_params?.is_activity || e.entity_type === 'attività' || String(e.entity_type || '').startsWith('attività_');
  if (isActivity) {
    openActivityModal();
    return;
  }

  if (e.entity_type === 'fauna') {
    const tame = confirm(`Hai incontrato ${e.name}!\nOK = ADDOMESTICA come Pet (10 Argento) | ANNULLA = CACCIA (+15 Argento)`);
    if (tame) {
      if (state.myProfile.copper_balance < 1000) {
        alert('Servono almeno 10 Argento (1000 Rame) per l’esca!');
        return;
      }
      state.myProfile.copper_balance -= 1000;
      state.myPet = { name: e.name, color: e.visual_params?.color || '#ffd700' };
      localStorage.setItem('ms_pet', JSON.stringify(state.myPet));
      spawnPetMesh();
      alert(`🐾 ${e.name} ora è il tuo Compagno fedele!`);
    } else {
      state.myProfile.copper_balance += 1500;
      alert(`🏹 Hai cacciato ${e.name} ottenendo ${e.metadata?.risorsa_drop || 'risorse rare'} (+15 Argento)!`);
    }
    scene.remove(near.mesh);
    state.interactiveEntities.splice(idx, 1);
    updateHUDWallet();
    if (state.authUser) {
      await supabaseClient.from('profiles').update({ copper_balance: state.myProfile.copper_balance }).eq('id', state.myPlayerId);
    }
  } else {
    alert(`💬 ${e.name} (${e.metadata?.razza || 'Popolo'}):\n"${e.metadata?.dialogo || 'Benvenuto nella nostra terra, viandante.'}"`);
  }
}
