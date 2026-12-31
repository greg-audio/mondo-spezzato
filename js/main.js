import { state, supabaseClient } from './state.js';
import { scene, camera, renderer, getCelestialCycle, getTerrainHeight } from './scene.js';
import { buildAvatarMesh, spawnPetMesh, updateAvatarMixers } from './avatars.js';
import { renderEntity3D, startRealtimeSync } from './world-sync.js';
import { initControls, updateMovement, teleportTo, toggleSprint, interactNearby } from './controls.js';
import { openModal, closeModals, saveAvatarDNA, equipItem, sendPrayer, sendCreatorWhisper, triggerImmediateTurn, drawMinimap, renderDynamicRaceControls, forgePlayerItem, openActivityModal, participateActivity } from './ui.js';
import { initAuthAndProfile, loginUser, registerUser, logoutUser, toggleP2P } from './auth.js';
import { INITIAL_LANDMARKS } from '../data/landmarks.js';
import { BASE_RACES } from '../data/races.js';

window.onerror = (m, s, l) => {
  const el = document.getElementById('deities-subtitle');
  if (el) el.innerText = '⚠️ JS Err L' + l + ': ' + m;
};

// Espone le azioni richiamate dai pulsanti onclick in index.html
Object.assign(window, {
  openModal, closeModals, saveAvatarDNA, equipItem,
  sendPrayer, sendCreatorWhisper, triggerImmediateTurn,
  teleportTo, toggleSprint, interactNearby,
  loginUser, registerUser, logoutUser, toggleP2P,
  forgePlayerItem, openActivityModal, participateActivity
});

window.__mondoDebug = { state, scene, camera, renderer };

state.myAvatarMesh = buildAvatarMesh(state.myDNA, state.myEquipped, state.myUsername);
state.myAvatarMesh.position.set(0, getTerrainHeight(0, 65), 65);
scene.add(state.myAvatarMesh);
spawnPetMesh();

INITIAL_LANDMARKS.forEach(renderEntity3D);
initControls();

async function initGame() {
  const sub = document.getElementById('deities-subtitle');
  if (sub) sub.innerText = '⏳ Connessione a Supabase in corso...';
  await initAuthAndProfile();

  let world = null;
  try {
    const res = await supabaseClient.from('worlds').select('*').eq('slug', 'steampunk-1').single();
    if (res.error && sub) sub.innerText = '⚠️ DB Err: ' + res.error.message;
    world = res.data;
  } catch (e) {
    if (sub) sub.innerText = '⚠️ Net Err: ' + e.message;
  }
  if (!world) return;

  state.currentWorld = world;
  document.getElementById('world-title').innerText = `⚙️ ${world.official_name} (Era ${world.current_era})`;
  document.getElementById('deities-subtitle').innerText = `☀️ ${world.deity_light_name} vs 🌑 ${world.deity_dark_name} vs ⚖️ ${world.deity_twilight_name || 'Crepuscolo'}`;

  if (world.territory_balance) {
    document.getElementById('bal-light').style.width = (world.territory_balance.light || 34) + '%';
    document.getElementById('bal-twi').style.width = (world.territory_balance.twilight || 33) + '%';
    document.getElementById('bal-dark').style.width = (world.territory_balance.dark || 33) + '%';
  }

  const { data: ents } = await supabaseClient.from('world_entities').select('*').eq('world_id', world.id);
  if (ents) {
    ents.forEach(renderEntity3D);
    if (sub) sub.innerText += ' | 📦 ' + ents.length + ' luoghi/NPC';
  }

  const { data: races } = await supabaseClient.from('divine_primitives').select('*').eq('world_id', world.id).eq('category', 'razza_giocabile');
  const sel = document.getElementById('race-select');
  [...BASE_RACES, ...(races || [])].forEach(r => {
    state.raceCatalog[r.name] = r.rules || {};
    const opt = document.createElement('option');
    opt.value = r.name + '|' + Boolean(r.rules?.is_artefatto);
    opt.text = (r.rules?.is_artefatto ? '⚙️ ' : '✨ ') + r.name;
    sel.appendChild(opt);
  });
  sel.onchange = () => renderDynamicRaceControls(sel.value.split('|')[0]);

  startRealtimeSync(world.id, () => {
    if (document.getElementById('modal-comics')?.classList.contains('active')) {
      openModal('modal-comics');
    } else {
      const b = document.getElementById('comics-badge');
      if (b) { const n = (parseInt(b.textContent||'0',10)||0)+1; b.textContent = n; b.style.display='inline'; }
    }
  });
}

let lastHudUpdate = 0;
let lastCyclePhase = '';
const cyclePhaseEl = document.getElementById('cycle-phase');
function animate() {
  requestAnimationFrame(animate);
  const now = Date.now();
  const frameTime = now * 0.001;
  updateAvatarMixers(0.016);
  updateMovement();
  drawMinimap();

  if (now - lastHudUpdate > 1000) {
    lastHudUpdate = now;
    const cyc = getCelestialCycle();
    if (cyclePhaseEl && cyc.phase !== lastCyclePhase) {
      lastCyclePhase = cyc.phase;
      cyclePhaseEl.textContent = cyc.phase;
    }
  }

  state.animatedEntities.forEach(a => {
    if (a.rotX) a.mesh.rotation.x += a.rotX;
    if (a.rotY) a.mesh.rotation.y += a.rotY;
    if (a.rotZ) a.mesh.rotation.z += a.rotZ;
    if (a.isPatrol && a.patrolOriginX !== undefined && state.myAvatarMesh) {
      const dPlayer = Math.hypot(a.patrolOriginX - state.myAvatarMesh.position.x, a.patrolOriginZ - state.myAvatarMesh.position.z);
      a.mesh.visible = dPlayer < 320;
      if (!a.mesh.visible) return;
      const t = frameTime * (a.patrolSpeed ?? 2) + (a.patrolPhase ?? a.phase ?? 0);
      const radius = a.patrolRadius ?? 20;
      a.mesh.position.x = a.patrolOriginX + Math.cos(t) * radius;
      a.mesh.position.z = a.patrolOriginZ + Math.sin(t) * radius;
      a.mesh.rotation.y = -t;
    }
    if (a.customTick) {
      try { a.customTick(frameTime); } catch (e) {}
    }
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
