import { state, supabaseClient } from './state.js';
import { scene } from './scene.js';
import { makePBRMaterial, makeLabel } from './graphics.js';
import { buildAvatarMesh } from './avatars.js';
import { buildArchitecturalEntity } from './architecture.js';
import { buildGeographicEntity } from './geography.js';
import { buildBlueprintEntity, runProceduralSandbox } from './blueprint-builder.js';

// Traccia i root 3D delle entità renderizzate per poterli rimuovere alla purga
const entityRoots = new Map();

export function renderEntity3D(ent) {
  if (!ent) return;
  state.worldEntitiesList.push(ent);
  const vp = ent.visual_params || {};
  const px = Number(ent.pos_x) || 0;
  const pz = Number(ent.pos_z) || 0;
  const col = vp.color || '#d4af37';

  if (vp.is_npc) {
    const npc = buildAvatarMesh({ color: col, ...vp }, {}, ent.name);
    npc.position.set(px, 0, pz);
    scene.add(npc);
    entityRoots.set(ent.id, npc);
    state.animatedEntities.push({ mesh: npc, patrolOriginX: px, patrolOriginZ: pz, phase: Math.random() * 6 });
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
    g.position.set(px, 0, pz);
    scene.add(g);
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
    placeholder.position.set(px, 0, pz);
    scene.add(placeholder);
    entityRoots.set(ent.id, placeholder);
    const loader = new THREE.GLTFLoader();
    loader.load(vp.glb_url, gltf => {
      scene.remove(placeholder);
      const m = gltf.scene;
      const sc = Number(vp.scala) || 1.5;
      m.scale.set(sc, sc, sc);
      m.position.set(px, 0, pz);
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

  buildArchitecturalEntity(ent);
}

export function startRealtimeSync(worldId, onNewLogCallback) {
  setInterval(async () => {
    if (!state.currentWorld) return;
    const { data: ents } = await supabaseClient.from('world_entities').select('*').eq('world_id', state.currentWorld.id);
    if (ents) {
      const dbIds = new Set(ents.map(e => e.id));
      ents.forEach(e => {
        if (!state.worldEntitiesList.some(old => old.id === e.id)) renderEntity3D(e);
      });
      // Purga entità non più presenti nel DB
      state.worldEntitiesList.forEach(old => {
        if (!dbIds.has(old.id)) {
          const root = entityRoots.get(old.id);
          if (root) scene.remove(root);
          entityRoots.delete(old.id);
        }
      });
      state.worldEntitiesList = state.worldEntitiesList.filter(old => dbIds.has(old.id));
      state.interactiveEntities = state.interactiveEntities.filter(ie => dbIds.has(ie.ent.id));
    }
    if (onNewLogCallback) onNewLogCallback();
  }, 20000);

  supabaseClient.channel('world-v7-modular')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'world_entities' }, p => {
      if (p.new.world_id === worldId && !state.worldEntitiesList.some(e => e.id === p.new.id)) {
        renderEntity3D(p.new);
      }
    })
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'divine_logs' }, p => {
      if (p.new.world_id === worldId && onNewLogCallback) {
        onNewLogCallback();
      }
    })
    .subscribe();
}
