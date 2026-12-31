import { state, supabaseClient } from './state.js';
import { scene, getCelestialCycle } from './scene.js';
import { buildAvatarMesh } from './avatars.js';
import { teleportTo } from './controls.js';
import { DEFAULT_RACE_VARIANTS } from '../data/races.js';
import { ACTIVITY_TYPES, performActivity, recordPlayerActivity } from './activities.js';

export function updateHUDWallet() {
  const tot = Number(state.myProfile.copper_balance) || 0;
  const el = document.getElementById('wallet-hud');
  if (el) {
    el.innerText = `${Math.floor(tot / 10000)} Oro ${Math.floor((tot % 10000) / 100)} Arg ${tot % 100} Ram`;
  }
}

export function closeModals() {
  document.querySelectorAll('.modal').forEach(m => m.classList.remove('active'));
}

export function renderDynamicRaceControls(raceName) {
  const info = state.raceCatalog[raceName];
  const vars = info?.variabili_razza || DEFAULT_RACE_VARIANTS;

  const hSlider = document.getElementById('height-slider');
  if (hSlider && info) {
    hSlider.min = info.altezza_min || 0.8;
    hSlider.max = info.altezza_max || 1.25;
  }

  document.getElementById('race-details-box').innerHTML = info
    ? `<b>${raceName}</b> (${info.silhouette || 'umana'}): ${info.descrizione || ''}<br>✨ <b>Abilità:</b> ${info.abilita_passiva || '-'} | ⚠️ <b>Debolezza:</b> ${info.debolezza || '-'}`
    : 'Seleziona una razza forgiata dalle IA per sbloccare le varianti anatomiche della specie.';

  document.getElementById('dynamic-race-fields').innerHTML = Object.entries(vars).map(([part, opts]) => `
    <div class="form-group"><label>${part.toUpperCase()} (Varianti di Razza)</label>
    <select id="var-${part}">${(Array.isArray(opts) ? opts : []).map(o => `<option value="${o}" ${state.myDNA[part] === o ? 'selected' : ''}>${o.replace(/_/g, ' ')}</option>`).join('')}</select></div>
  `).join('');
}

export async function saveAvatarDNA() {
  const [raceName, isArt] = document.getElementById('race-select').value.split('|');
  const newNick = document.getElementById('nick-input').value.trim();
  if (newNick) {
    state.myUsername = newNick;
    localStorage.setItem('ms_username', state.myUsername);
    document.getElementById('player-name').innerText = state.myUsername;
  }
  const rMeta = state.raceCatalog[raceName] || {};
  state.myDNA = {
    race: raceName,
    silhouette: rMeta.silhouette || (isArt === 'true' ? 'automa' : 'umana'),
    isArtifact: isArt === 'true',
    altezza: Number(document.getElementById('height-slider').value),
    muscolosita: Number(document.getElementById('musc-slider').value),
    color: document.getElementById('color-select').value,
    colore_pelle: rMeta.palette_pelle?.[0] || null
  };
  ['occhi', 'naso', 'mento', 'capelli', 'tatuaggi', 'extra'].forEach(k => {
    const el = document.getElementById('var-' + k);
    if (el) state.myDNA[k] = el.value;
  });
  localStorage.setItem('ms_dna', JSON.stringify(state.myDNA));

  const oldPos = state.myAvatarMesh.position.clone();
  scene.remove(state.myAvatarMesh);
  state.animatedEntities = state.animatedEntities.filter(a => {
    if (a.customTick) return true;
    let node = a.mesh;
    while (node && node !== scene) node = node.parent;
    return node === scene;
  });
  state.myAvatarMesh = buildAvatarMesh(state.myDNA, state.myEquipped, state.myUsername);
  state.myAvatarMesh.position.copy(oldPos);
  scene.add(state.myAvatarMesh);

  if (state.currentWorld && state.authUser) {
    await supabaseClient.from('profiles').upsert({ id: state.myPlayerId, username: state.myUsername });
    await supabaseClient.from('avatars').upsert({
      user_id: state.myPlayerId,
      world_id: state.currentWorld.id,
      race_name: raceName,
      is_artifact_race: state.myDNA.isArtifact,
      visual_dna: state.myDNA,
      equipped_items: state.myEquipped
    });
  }
  closeModals();
}

export function equipItem(itemId) {
  const item = state.worldItemsCatalog.find(i => i.id === itemId);
  if (!item) return;
  if (state.myEquipped[item.slot]?.id === item.id) delete state.myEquipped[item.slot];
  else state.myEquipped[item.slot] = item;
  localStorage.setItem('ms_equipped', JSON.stringify(state.myEquipped));

  const oldPos = state.myAvatarMesh.position.clone();
  scene.remove(state.myAvatarMesh);
  state.animatedEntities = state.animatedEntities.filter(a => {
    if (a.customTick) return true;
    let node = a.mesh;
    while (node && node !== scene) node = node.parent;
    return node === scene;
  });
  state.myAvatarMesh = buildAvatarMesh(state.myDNA, state.myEquipped, state.myUsername);
  state.myAvatarMesh.position.copy(oldPos);
  scene.add(state.myAvatarMesh);
  openModal('modal-gear');
}

export async function forgePlayerItem() {
  if (!state.currentWorld?.id) {
    alert('Mondo non ancora caricato: riprova tra poco.');
    return;
  }
  const payload = {
    world_id: state.currentWorld?.id,
    slot: document.getElementById('forge-slot')?.value || 'corazza',
    category: document.getElementById('forge-category')?.value || 'armatura',
    style: document.getElementById('forge-style')?.value || 'gotica',
    material: document.getElementById('forge-material')?.value || 'marmo_acciaio',
    name: document.getElementById('forge-name')?.value.trim() || 'Forgiato del Viaggiatore',
    description: document.getElementById('forge-desc')?.value.trim() || 'Forgiato con mani e materia prima.',
    color: document.getElementById('forge-color')?.value || '#ffd700',
    bonus_hp: Number(document.getElementById('forge-bonus-hp')?.value || 0),
    bonus_mana: Number(document.getElementById('forge-bonus-mana')?.value || 0),
    bonus_forza: Number(document.getElementById('forge-bonus-forza')?.value || 0),
    price_copper: Number(document.getElementById('forge-price')?.value || 800),
    asimmetria: Boolean(document.getElementById('forge-asym')?.checked)
  };
  try {
    const r = await fetch('/api/forge-item', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error || 'Forgia fallita');
    alert(`🛡️ ${j.name} aggiunto all'Armadietto!`);
    openModal('modal-gear');
  } catch (e) {
    alert('Forgia non riuscita: ' + e.message);
  }
}

const minimapEl = document.getElementById('minimap');
const gpsEl = document.getElementById('gps-coords');
const biomeEl = document.getElementById('biome-label');
let lastGpsText = '';
let lastBiomeText = '';
let lastMinimapDraw = 0;
const MINIMAP_INTERVAL = 100; // ~10 fps

export function openActivityModal() {
  const modal = document.getElementById('modal-activity');
  if (!modal) return;
  closeModals();
  modal.classList.add('active');
  const avatar = state.myAvatarMesh;
  const list = document.getElementById('activity-list');
  if (!avatar || !list) return;
  const nearby = state.interactiveEntities.filter(ie => {
    const e = ie.ent;
    const isActivity = e.visual_params?.is_activity || e.entity_type === 'attività' || String(e.entity_type || '').startsWith('attività_');
    if (!isActivity) return false;
    return Math.hypot((Number(e.pos_x) || 0) - avatar.position.x, (Number(e.pos_z) || 0) - avatar.position.z) < 24;
  });
  state._nearbyActivities = nearby;
  if (!nearby.length) {
    list.innerHTML = '<div class="card-item">Nessuna attività a meno di 24 metri. Avvicinati a una struttura dell’aria o del suolo.</div>';
    return;
  }
  list.innerHTML = nearby.map((ie, i) => {
    const e = ie.ent;
    const vp = e.visual_params || {};
    const type = vp.activity_type || 'duello_arena';
    const def = ACTIVITY_TYPES[type] || ACTIVITY_TYPES.duello_arena;
    return `<div class="card-item"><b>${def.nome}</b> <span class="sub-text">(${e.name || type})</span><br>${def.descrizione}<br><button onclick="participateActivity(${i})">🎯 Partecipa</button></div>`;
  }).join('');
}

export function participateActivity(index) {
  const ent = (state._nearbyActivities || [])[index]?.ent;
  if (!ent) return;
  const res = performActivity(ent, 'coraggioso');
  state.myProfile.copper_balance = (Number(state.myProfile.copper_balance) || 0) + res.reward;
  updateHUDWallet();
  recordPlayerActivity({
    worldId: state.currentWorld?.id,
    playerId: state.myPlayerId,
    activityId: ent.id,
    result: res.result,
    reward: res.reward,
    username: state.myUsername
  }).catch(() => {});
  alert(res.result);
  openActivityModal();
}

export function drawMinimap() {
  const now = Date.now();
  if (now - lastMinimapDraw < MINIMAP_INTERVAL) return;
  lastMinimapDraw = now;
  if (!minimapEl || !state.myAvatarMesh) return;
  const ctx = minimapEl.getContext('2d');
  ctx.clearRect(0, 0, 110, 110);
  const scale = 0.0065, cx = 55, cy = 55;
  const x = state.myAvatarMesh.position.x;
  const z = state.myAvatarMesh.position.z;

  const gpsText = `X: ${Math.round(x)} | Z: ${Math.round(z)}`;
  if (gpsText !== lastGpsText) { lastGpsText = gpsText; gpsEl.textContent = gpsText; }
  const biomeText = z < -1500 ? '(Regno Luce)' : z > 1500 ? '(Impero Ombra)' : '(Crepuscolo)';
  if (biomeText !== lastBiomeText) { lastBiomeText = biomeText; biomeEl.textContent = biomeText; }
  ctx.fillStyle = '#1b6ca8';
  ctx.fillRect(0, cy + (0 - z) * scale - 2, 110, 4);

  state.worldEntitiesList.forEach(e => {
    const dx = cx + ((Number(e.pos_x) || 0) - x) * scale;
    const dy = cy + ((Number(e.pos_z) || 0) - z) * scale;
    if (Math.hypot(dx - cx, dy - cy) < 52) {
      ctx.fillStyle = e.created_by === 'dark' ? '#9b30ff' : e.created_by === 'twilight' ? '#00e5ff' : '#ffd700';
      ctx.fillRect(dx - 2, dy - 2, 4, 4);
    }
  });
  ctx.fillStyle = '#00ffff';
  ctx.beginPath(); ctx.arc(cx, cy, 3.5, 0, Math.PI * 2); ctx.fill();
}

export function drawFullWorldMap() {
  const canvas = document.getElementById('world-map-canvas');
  if (!canvas || !state.myAvatarMesh) return;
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

  state.worldEntitiesList.forEach(e => {
    const px = (((Number(e.pos_x) || 0) + 10000) / 20000) * W;
    const py = (((Number(e.pos_z) || 0) + 10000) / 20000) * H;
    const etype = e.entity_type || '';
    ctx.fillStyle = etype.includes('lago') || etype.includes('mare') ? '#00bfff' : e.created_by === 'dark' ? '#bb66ff' : e.created_by === 'twilight' ? '#00ffff' : '#ffd700';
    ctx.beginPath(); ctx.arc(px, py, e.visual_params?.is_city_hub ? 6 : 3.5, 0, Math.PI * 2); ctx.fill();
    if (e.visual_params?.is_city_hub || etype === 'portale') {
      ctx.fillStyle = '#ffffff'; ctx.font = '10px sans-serif'; ctx.fillText(String(e.name || '').slice(0, 18), px + 8, py + 3);
    }
  });

  const mx = ((state.myAvatarMesh.position.x + 10000) / 20000) * W;
  const my = ((state.myAvatarMesh.position.z + 10000) / 20000) * H;
  ctx.fillStyle = '#00ff88'; ctx.beginPath(); ctx.arc(mx, my, 5.5, 0, Math.PI * 2); ctx.fill();

  canvas.onclick = ev => {
    const r = canvas.getBoundingClientRect();
    const sx = canvas.width / r.width;
    const sy = canvas.height / r.height;
    const cx = (ev.clientX - r.left) * sx;
    const cy = (ev.clientY - r.top) * sy;
    teleportTo(
      Math.round((cx / canvas.width) * 20000 - 10000),
      Math.round((cy / canvas.height) * 20000 - 10000)
    );
    closeModals();
  };
}

export async function openModal(id) {
  closeModals();
  const modal = document.getElementById(id);
  if (!modal) return;
  modal.classList.add('active');

  if (id === 'modal-map') { drawFullWorldMap(); return; }
  if (id === 'modal-avatar') {
    document.getElementById('nick-input').value = state.myUsername;
    const rSel = document.getElementById('race-select');
    if (rSel && rSel.value) renderDynamicRaceControls(rSel.value.split('|')[0]);
    return;
  }
  if (id === 'modal-sheet') {
    const cyc = getCelestialCycle();
    const gb = Object.values(state.myEquipped).reduce((acc, it) => ({
      hp: acc.hp + (it.bonuses?.hp || 0),
      mana: acc.mana + (it.bonuses?.mana || 0),
      forza: acc.forza + (it.bonuses?.forza || 0)
    }), { hp: 0, mana: 0, forza: 0 });
    const rMeta = state.raceCatalog[state.myDNA.race] || {};
    document.getElementById('hero-sheet-body').innerHTML = `
      <div class="card-item"><b>${state.myUsername}</b> — Razza: <b>${state.myDNA.race}</b> (${state.myProfile.role === 'demigod_creator' ? '👑 Semidio Creatore' : 'Avventuriero'})<br>
      ❤️ HP Max: <b>${100 + (rMeta.bonus_hp || 0) + gb.hp}</b> | 💧 Mana Max: <b>${100 + (rMeta.bonus_mana || 0) + gb.mana}</b> | ⚔️ Forza Base: <b>${10 + gb.forza}</b><br>
      🐾 Pet: <b>${state.myPet ? state.myPet.name : 'Nessuno'}</b></div>
      <div class="card-item"><b>Tratti di Razza:</b> ✨ ${rMeta.abilita_passiva || 'Nessuna abilità passiva speciale'} | ⚠️ ${rMeta.debolezza || 'Nessuna debolezza nota'}</div>
      <div class="card-item card-twi"><b>${cyc.phase}</b> — Regole di Forza Attive: <b>${cyc.bonusText}</b></div>`;
    return;
  }
  if (!state.currentWorld) return;

  if (id === 'modal-gear') {
    const slots = ['elmo', 'corazza', 'spallacci', 'guanti', 'schinieri', 'mantello', 'vestito'];
    document.getElementById('equipped-summary').innerHTML = '<b>Equipaggiamento Indossato:</b><br>' + slots.map(s => `${s.toUpperCase()}: <b>${state.myEquipped[s]?.name || 'Vuoto'}</b>`).join(' | ');
    const { data } = await supabaseClient.from('world_items').select('*').eq('world_id', state.currentWorld.id).order('created_at', { ascending: false });
    state.worldItemsCatalog = data || [];
    document.getElementById('items-catalog-list').innerHTML = state.worldItemsCatalog.length
      ? state.worldItemsCatalog.map(it => `<div class="card-item ${it.created_by === 'dark' ? 'card-dark' : ''}"><b>${it.name}</b> [${it.slot.toUpperCase()} — ${it.style} in ${it.material}]<br>${it.description || ''}<br>Bonus: +${it.bonuses?.hp || 0} HP, +${it.bonuses?.mana || 0} Mana, +${it.bonuses?.forza || 0} Forza <button style="float:right;" onclick="equipItem('${it.id}')">${state.myEquipped[it.slot]?.id === it.id ? '✅ Rimuovi' : '🛡️ Indossa in 3D'}</button></div>`).join('')
      : '<div class="card-item">Nessuna armatura o vestito ancora forgiato.</div>';
  }
  if (id === 'modal-comics') {
    const { data } = await supabaseClient.from('divine_logs').select('*').eq('world_id', state.currentWorld.id).order('created_at', { ascending: false }).limit(24);
    document.getElementById('comics-list').innerHTML = data?.length
      ? data.reverse().map(l => `<div class="comic-bubble ${l.speaker === 'dark' ? 'comic-dark' : l.speaker === 'twilight' ? 'comic-twi' : 'comic-light'}"><div style="font-size:10px;opacity:0.8;margin-bottom:3px;">${l.speaker === 'dark' ? '🌑' : l.speaker === 'twilight' ? '⚖️' : '☀️'} Turno #${l.turn_number}</div>${l.message}</div>`).join('')
      : '<div class="card-item">Nessun dialogo registrato.</div>';
  }
  if (id === 'modal-pray') {
    const { data } = await supabaseClient.from('player_prayers').select('*').eq('world_id', state.currentWorld.id).order('created_at', { ascending: false }).limit(6);
    document.getElementById('prayers-history').innerHTML = '<div style="font-size:11px;color:#d4af37;margin-bottom:5px;">📜 Ultime Preghiere:</div>' +
      (data?.length ? data.map(p => `<div class="card-item"><b>${p.username}</b> (${p.processed ? '✅ Letta' : '⏳ In attesa'}): "${p.prayer_text}"</div>`).join('') : '<div class="card-item">Nessuna preghiera recente.</div>');
  }
  if (id === 'modal-laws') {
    const { data } = await supabaseClient.from('divine_primitives').select('*').eq('world_id', state.currentWorld.id).order('created_at', { ascending: false });
    const { data: rivs } = await supabaseClient.from('world_rivalries').select('*').eq('world_id', state.currentWorld.id).eq('active', true);
    const { data: events } = await supabaseClient.from('world_events').select('*').eq('world_id', state.currentWorld.id).order('created_at', { ascending: false }).limit(10);
    document.getElementById('primitives-list').innerHTML =
      (rivs?.length ? '<h3 style="color:#ff8c00;font-size:13px;margin-bottom:6px;">⚔️ Rivalità Epiche Attive</h3>' + rivs.map(r => `<div class="card-item card-dark"><b>${r.faction_a.toUpperCase()} vs ${r.faction_b.toUpperCase()}</b> (${r.tension}%): ${r.subject}</div>`).join('') : '') +
      (data?.length ? data.map(p => `<div class="card-item ${p.creator === 'dark' ? 'card-dark' : ''}"><b>${p.name}</b> <i>(${p.category})</i><br>${p.rules?.descrizione || ''}</div>`).join('') : '');
    document.getElementById('world-events-list').innerHTML = events?.length
      ? '<h3 style="color:#00ffff;font-size:13px;margin:10px 0 6px;">📡 Ultimi Eventi del Mondo</h3>' + events.map(e => `<div class="card-item"><b>${e.title || e.event_type}</b> <span class="sub-text">${new Date(e.created_at).toLocaleString('it-IT')}</span><br>${e.description || ''}</div>`).join('')
      : '<div class="card-item">Nessun evento recente.</div>';
  }
  if (id === 'modal-book') {
    const { data } = await supabaseClient.from('world_chapters').select('*').eq('world_id', state.currentWorld.id).order('chapter_number', { ascending: true });
    document.getElementById('chapters-list').innerHTML = data?.length
      ? data.map(c => `<div class="card-item"><h3 style="color:#ffd700;margin-bottom:5px;">${c.title}</h3><p>${c.content}</p></div>`).join('')
      : '<div class="card-item">Il Prologo e i Capitoli appariranno qui al prossimo ciclo.</div>';
  }
  if (id === 'modal-creator') {
    const { data } = await supabaseClient.from('creator_whispers').select('*').eq('world_id', state.currentWorld.id).order('created_at', { ascending: false }).limit(10);
    document.getElementById('creator-whispers-list').innerHTML = data?.length
      ? data.map(w => `<div class="card-item ${w.sender === 'creator' ? 'card-twi' : ''}"><b>${w.sender === 'creator' ? '👑 TU (Architetto)' : '🔮 Risposta IA (' + w.sender + ')'}:</b> ${w.message}</div>`).join('')
      : '<div class="card-item">Nessun ordine privato ancora inviato.</div>';
  }
}

export async function sendPrayer() {
  const text = document.getElementById('prayer-text').value.trim();
  if (!text || !state.currentWorld) return;
  await supabaseClient.from('player_prayers').insert({
    world_id: state.currentWorld.id,
    user_id: state.myPlayerId,
    username: state.myUsername,
    target_deity: document.getElementById('prayer-target').value,
    prayer_text: text
  });
  document.getElementById('prayer-text').value = '';
  openModal('modal-pray');
}

export async function sendCreatorWhisper() {
  const msg = document.getElementById('creator-msg').value.trim();
  if (!msg || !state.currentWorld) return;
  await supabaseClient.from('creator_whispers').insert({
    world_id: state.currentWorld.id,
    sender: 'creator',
    message: msg
  });
  document.getElementById('creator-msg').value = '';
  openModal('modal-creator');
}

export async function triggerImmediateTurn(forceChapter) {
  alert('Invocazione della Triade in corso... Attendi qualche secondo.');
  const r = await fetch(forceChapter ? '/api/turn?force_chapter=true' : '/api/turn?force_all=true');
  const j = await r.json();
  alert('Turno #' + j.turnNumber + ' completato! Skill eseguite: ' + (j.executedSkills?.length || 0));
  location.reload();
}

window.resetComicsBadge = () => { const b=document.getElementById("comics-badge"); if(b){ b.textContent="0"; b.style.display="none"; } };
