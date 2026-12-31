import { state, supabaseClient } from './state.js';
import { scene, getTerrainHeight } from './scene.js';
import { makePBRMaterial, makeLabel } from './graphics.js';
import { buildAvatarMesh } from './avatars.js';
import { buildArchitecturalEntity } from './architecture.js';
import { buildGeographicEntity } from './geography.js';
import { buildBlueprintEntity, runProceduralSandbox } from './blueprint-builder.js';
import { buildActivityEntity } from './activities.js';

// Traccia i root 3D delle entità renderizzate per poterli rimuovere alla purga
const entityRoots = new Map();
const groundY = (x, z) => getTerrainHeight(x, z);

function enableShadows(root) {
  root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return root;
}

function syncEntityPosition(ent) {
  const root = entityRoots.get(ent.id);
  if (!root) return;
  const x = Number(ent.pos_x) || 0;
  const z = Number(ent.pos_z) || 0;
  root.position.x = x;
  root.position.z = z;
  if (ent.visual_params?.is_npc || ent.entity_type === 'fauna' || ent.entity_type === 'flora') {
    root.position.y = getTerrainHeight(x, z);
  }
  const ie = state.interactiveEntities.find(i => i.ent.id === ent.id);
  if (ie) ie.ent = ent;
  const anim = state.animatedEntities.find(a => a.mesh === root);
  if (anim && (ent.visual_params?.is_npc || String(ent.entity_type || '').startsWith('npc'))) {
    applyPatrolParams(anim, ent, x, z);
  }
}

function applyPatrolParams(anim, ent, x, z) {
  if (!anim) return;
  const isPatrol = ent.metadata?.routine === 'pattuglia'
    || ent.patrol_origin_x != null
    || ent.patrol_origin_z != null;
  anim.patrolOriginX = Number(ent.patrol_origin_x ?? x) || 0;
  anim.patrolOriginZ = Number(ent.patrol_origin_z ?? z) || 0;
  anim.patrolRadius = Number(ent.patrol_radius ?? 20) || 20;
  anim.patrolSpeed = Number(ent.patrol_speed ?? 2) || 2;
  anim.patrolPhase = Number(ent.patrol_phase ?? anim.phase ?? 0);
  anim.isPatrol = isPatrol;
}

export function renderEntity3D(ent) {
  if (!ent) return;
  if (ent.id && state.worldEntitiesList.some(old => old.id === ent.id)) return;
  state.worldEntitiesList.push(ent);
  const vp = ent.visual_params || {};
  const px = Number(ent.pos_x) || 0;
  const pz = Number(ent.pos_z) || 0;
  const col = vp.color || '#d4af37';

  if (vp.is_npc) {
    const npc = buildAvatarMesh({ color: col, ...vp }, {}, ent.name);
    npc.position.set(px, groundY(px, pz), pz);
    scene.add(npc);
    entityRoots.set(ent.id, npc);
    const anim = { mesh: npc, patrolOriginX: px, patrolOriginZ: pz, phase: Math.random() * 6, isPatrol: false };
    applyPatrolParams(anim, ent, px, pz);
    state.animatedEntities.push(anim);
    state.interactiveEntities.push({ ent, mesh: npc });
    return;
  }

  if (vp.is_geo) {
    buildGeographicEntity(ent);
    return;
  }

  if (ent.entity_type === 'fauna' || ent.entity_type === 'flora') {
    const g = new THREE.Group();
    const m = new THREE.Mesh(
      ent.entity_type === 'fauna' ? new THREE.SphereGeometry(0.75, 12, 12) : new THREE.OctahedronGeometry(1.1, 0),
      makePBRMaterial('cristallo_crepuscolo', col)
    );
    m.position.y = 1.1;
    const lbl = makeLabel((ent.entity_type === 'fauna' ? '🦌 ' : '🌿 ') + ent.name, col);
    lbl.position.y = 2.6; lbl.scale.set(3.2, 0.6, 1);
    g.add(m, lbl);
    g.position.set(px, groundY(px, pz), pz);
    enableShadows(g);
    scene.add(g);
    entityRoots.set(ent.id, g);
    state.interactiveEntities.push({ ent, mesh: g });
    return;
  }

  if (vp.is_activity || ent.entity_type === 'attività' || String(ent.entity_type || '').startsWith('attività_')) {
    const g = buildActivityEntity(ent);
    enableShadows(g);
    entityRoots.set(ent.id, g);
    state.interactiveEntities.push({ ent, mesh: g });
    return;
  }

  if (vp.glb_url && THREE.GLTFLoader) {
    const placeholder = new THREE.Group();
    const sph = new THREE.Mesh(new THREE.SphereGeometry(1.2, 16, 16), makePBRMaterial('cristallo_crepuscolo', col));
    sph.position.y = 1.2;
    const lbl = makeLabel(ent.name, col);
    lbl.position.y = 3.2; lbl.scale.set(3.2,0.6,1);
    placeholder.add(sph, lbl);
    placeholder.position.set(px, groundY(px, pz), pz);
    scene.add(placeholder);
    entityRoots.set(ent.id, placeholder);
    const loader = new THREE.GLTFLoader();
    loader.load(vp.glb_url, gltf => {
      scene.remove(placeholder);
      const m = gltf.scene;
      const sc = Number(vp.scala) || 1.5;
      m.scale.set(sc, sc, sc);
      m.position.set(px, groundY(px, pz), pz);
      const l2 = makeLabel(ent.name, col);
      l2.position.y = 8;
      m.add(l2);
      scene.add(m);
      entityRoots.set(ent.id, m);
    }, undefined, () => {});
    return;
  }

  if (vp.custom_blueprint) {
    buildBlueprintEntity(ent);
    return;
  }

  if (vp.procedural_script) {
    runProceduralSandbox(ent);
    return;
  }

  const root = buildArchitecturalEntity(ent);
  if (root) {
    entityRoots.set(ent.id, root);
    enableShadows(root);
  }
}

async function pollWorldState() {
  if (!state.currentWorld) return;
  try {
    const { data: worlds } = await supabaseClient.from('worlds').select('*').eq('id', state.currentWorld.id).limit(1);
    if (worlds?.[0]) {
      state.currentWorld = worlds[0];
      const bal = worlds[0].territory_balance || {};
      const setBar = (id, value) => {
        const el = document.getElementById(id);
        if (el && value != null) el.style.width = `${value}%`;
      };
      setBar('bal-light', bal.light);
      setBar('bal-twi', bal.twilight);
      setBar('bal-dark', bal.dark);
    }
  } catch (e) { /* tabelle opzionali */ }
  try {
    const { data: events } = await supabaseClient.from('world_events')
      .select('*').eq('world_id', state.currentWorld.id)
      .order('created_at', { ascending: false }).limit(20);
    if (events) state.worldEvents = events;
  } catch (e) { /* world_events opzionale */ }
}

export function startRealtimeSync(worldId, onNewLogCallback) {
  setInterval(pollWorldState, 60000);
  setInterval(async () => {
    if (!state.currentWorld) return;
    const { data: ents } = await supabaseClient.from('world_entities').select('*').eq('world_id', state.currentWorld.id);
    if (ents) {
      const dbIds = new Set(ents.map(e => e.id));
      ents.forEach(e => {
        const known = state.worldEntitiesList.find(old => old.id === e.id);
        if (!known) renderEntity3D(e);
        else {
          known.pos_x = e.pos_x;
          known.pos_z = e.pos_z;
          syncEntityPosition(e);
        }
      });
      // Purga entità non più presenti nel DB
      const deadRoots = new Set();
      state.worldEntitiesList.forEach(old => {
        if (!dbIds.has(old.id)) {
          const root = entityRoots.get(old.id);
          if (root) { scene.remove(root); deadRoots.add(root); }
          entityRoots.delete(old.id);
        }
      });
      state.worldEntitiesList = state.worldEntitiesList.filter(old => dbIds.has(old.id));
      state.interactiveEntities = state.interactiveEntities.filter(ie => dbIds.has(ie.ent.id));
      state.animatedEntities = state.animatedEntities.filter(a => !deadRoots.has(a.mesh));
    }
  }, 60000);

  supabaseClient.channel('world-v7-modular')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'world_entities' }, p => {
      if (p.new.world_id === worldId && !state.worldEntitiesList.some(e => e.id === p.new.id)) {
        renderEntity3D(p.new);
      }
    })
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'world_entities' }, p => {
      if (!p.new || p.new.world_id !== worldId) return;
      const known = state.worldEntitiesList.find(e => e.id === p.new.id);
      if (known) Object.assign(known, p.new);
      if (known) syncEntityPosition(p.new);
      else renderEntity3D(p.new);
    })
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'divine_logs' }, p => {
      if (p.new.world_id === worldId && onNewLogCallback) {
        onNewLogCallback();
      }
    })
    .subscribe();
}
