import { state, supabaseClient } from './state.js';
import { scene, getTerrainHeight } from './scene.js';
import { makePBRMaterial, makeLabel } from './graphics.js';

export const ACTIVITY_TYPES = {
  duello_arena: {
    nome: "Duello all'Arma",
    descrizione: 'Un duello rituale davanti al pubblico. Vinci con precisione e coraggio.',
    reward: 28,
    color: '#ffd700'
  },
  dadi_vapore: {
    nome: 'Dadi di Vapore',
    descrizione: 'Lancia i dadi nella piattaforma vapore: fortuna e coraggio decidono.',
    reward: 18,
    color: '#00e5ff'
  },
  enigma_runico: {
    nome: 'Enigma Runico',
    descrizione: 'Sfida le rune del Tavoliere per scoprire un segreto antico.',
    reward: 38,
    color: '#b366ff'
  },
  forgia_alchemica: {
    nome: 'Forgia Alchemica',
    descrizione: 'Combina ingredienti nel calderone e forgi un piccolo tesoro.',
    reward: 24,
    color: '#ff8c00'
  },
  caccia_reliquia: {
    nome: 'Caccia alla Reliquia',
    descrizione: 'Segui le tracce fino alla reliquia nascosta nei territori vicini.',
    reward: 45,
    color: '#8fe6ff'
  }
};

const glowMat = () => makePBRMaterial('cristallo_crepuscolo', '#7fe7ff');
const woodMat = () => makePBRMaterial('legno_cuoio', '#4a3122');
const stoneMat = () => makePBRMaterial('marmo_acciaio', '#6d6478');
const goldMat = () => makePBRMaterial('ottone', '#d4af37');

function addMesh(geo, mat, x, y, z, cast = true, parent = scene) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function buildArena(parent, y0, color) {
  const floor = addMesh(new THREE.CylinderGeometry(7, 7, 0.4, 32), stoneMat(), 0, y0 + 0.2, 0, true, parent);
  floor.receiveShadow = true;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const r = 7.8;
    const post = addMesh(new THREE.CylinderGeometry(0.18, 0.24, 4.2, 8), woodMat(), Math.cos(a) * r, y0 + 2.1, Math.sin(a) * r, false, parent);
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 8), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.4, roughness: 0.4 }));
    flame.position.set(Math.cos(a) * r, y0 + 4.4, Math.sin(a) * r);
    parent.add(flame);
  }
  for (let i = 0; i < 4; i++) {
    addMesh(new THREE.BoxGeometry(1.2, 3.2, 0.5), goldMat(), -6 + i * 4, y0 + 1.6, 6.4, true, parent);
  }
}

function buildDiceTable(parent, y0, color) {
  addMesh(new THREE.CylinderGeometry(3.2, 3.6, 1.0, 20), woodMat(), 0, y0 + 0.5, 0, true, parent);
  addMesh(new THREE.CylinderGeometry(3.4, 3.4, 0.25, 20), stoneMat(), 0, y0 + 1.05, 0, true, parent);
  const colors = [0xff5b5b, 0x5bd1ff, 0xffd700, 0xb366ff, 0x8aff8a];
  for (let i = 0; i < 5; i++) {
    const die = addMesh(new THREE.BoxGeometry(1.1, 1.1, 1.1), new THREE.MeshStandardMaterial({ color: colors[i], roughness: 0.35, metalness: 0.2 }), -2.4 + i * 1.2, y0 + 1.85, 0.4 + (i % 2) * 0.8, true, parent);
    die.rotation.set(0.4, i * 0.9, 0.2);
  }
  const steam = new THREE.PointLight(0x9be8ff, 8, 22, 2);
  steam.position.set(0, y0 + 3.0, 0);
  parent.add(steam);
}

function buildRunicPillar(parent, y0, color) {
  addMesh(new THREE.CylinderGeometry(1.2, 1.8, 9, 12), stoneMat(), 0, y0 + 4.5, 0, true, parent);
  const glow = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.9, 0.5, 16), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.8, roughness: 0.25 }));
  glow.position.set(0, y0 + 8.2, 0);
  parent.add(glow);
  for (let i = 0; i < 4; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.6 + i * 0.35, 0.12, 8, 24), glowMat());
    ring.position.set(0, y0 + 2.4 + i * 1.6, 0);
    ring.rotation.x = Math.PI / 2;
    parent.add(ring);
    state.animatedEntities.push({ mesh: ring, rotY: 0.02 });
  }
  for (let i = 0; i < 5; i++) {
    const crystal = addMesh(new THREE.OctahedronGeometry(0.7 + (i % 2) * 0.5, 0), glowMat(), -3.5 + i * 1.75, y0 + 1.2, 2.2, true, parent);
    crystal.rotation.set(i, i * 1.7, i * 0.6);
  }
  const light = new THREE.PointLight(new THREE.Color(color), 22, 38, 2);
  light.position.set(0, y0 + 6.0, 0);
  parent.add(light);
}

function buildForge(parent, y0, color) {
  addMesh(new THREE.BoxGeometry(3.6, 1.2, 2.4), stoneMat(), 0, y0 + 0.6, 0, true, parent);
  addMesh(new THREE.BoxGeometry(2.2, 0.8, 1.6), woodMat(), 0, y0 + 1.7, 0, true, parent);
  const cauldron = addMesh(new THREE.CylinderGeometry(1.8, 1.4, 2.2, 18), makePBRMaterial('lamiera', '#5b6470'), 0, y0 + 2.9, 0, true, parent);
  const fluid = new THREE.Mesh(new THREE.CircleGeometry(1.55, 24), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.6, roughness: 0.25 }));
  fluid.rotation.x = -Math.PI / 2;
  fluid.position.set(0, y0 + 3.95, 0);
  parent.add(fluid);
  state.animatedEntities.push({ mesh: fluid, rotY: 0.05 });
  const fire = new THREE.PointLight(0xff8c00, 30, 45, 2);
  fire.position.set(0, y0 + 3.4, 0);
  parent.add(fire);
  addMesh(new THREE.BoxGeometry(1.0, 1.6, 1.0), goldMat(), -2.8, y0 + 1.4, 0, true, parent);
}

function buildHunt(parent, y0, color) {
  addMesh(new THREE.CylinderGeometry(0.5, 0.8, 7, 8), woodMat(), 0, y0 + 3.5, 0, true, parent);
  const relic = addMesh(new THREE.OctahedronGeometry(1.5, 0), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.7, roughness: 0.2 }), 0, y0 + 7.2, 0, true, parent);
  state.animatedEntities.push({ mesh: relic, rotY: 0.05 });
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7;
    addMesh(new THREE.BoxGeometry(0.5, 3.5, 0.5), woodMat(), Math.cos(a) * 6, y0 + 1.75, Math.sin(a) * 6, true, parent);
  }
  const marker = addMesh(new THREE.ConeGeometry(1.2, 3.0, 6), goldMat(), 4.5, y0 + 3.0, -4.5, true, parent);
  marker.rotation.z = 0.4;
}

export function buildActivityEntity(ent) {
  const vp = ent.visual_params || {};
  const px = Number(ent.pos_x) || 0;
  const pz = Number(ent.pos_z) || 0;
  const y0 = getTerrainHeight(px, pz);
  const type = vp.activity_type || ent.entity_type.replace('geografia_', '').replace('attività_', '') || 'duello_arena';
  const def = ACTIVITY_TYPES[type] || ACTIVITY_TYPES.duello_arena;
  const g = new THREE.Group();
  g.position.set(px, y0, pz);
  scene.add(g);

  if (type === 'dadi_vapore') buildDiceTable(g, 0, def.color);
  else if (type === 'enigma_runico') buildRunicPillar(g, 0, def.color);
  else if (type === 'forgia_alchemica') buildForge(g, 0, def.color);
  else if (type === 'caccia_reliquia') buildHunt(g, 0, def.color);
  else buildArena(g, 0, def.color);

  const lbl = makeLabel(`${def.nome} — ${ent.name || ''}`, def.color);
  lbl.position.set(0, 11, 0);
  g.add(lbl);

  return g;
}

export function performActivity(ent, choice = 'coraggioso') {
  const vp = ent.visual_params || {};
  const type = vp.activity_type || 'duello_arena';
  const def = ACTIVITY_TYPES[type] || ACTIVITY_TYPES.duello_arena;
  const roll = Math.random();
  const skillBonus = choice === 'estratto' ? 0.18 : choice === 'prudente' ? -0.08 : 0;
  const success = roll + skillBonus > 0.32;
  const reward = Math.round(def.reward * (success ? (0.85 + roll * 0.7) : (0.35 + roll * 0.35)));
  const result = success
    ? `${def.nome}: riuscisti nel tuo tentativo (scelta: ${choice}). Recosi ${reward} rame.`
    : `${def.nome}: il tentativo fallisce, ma il mondo ti lascia una piccola ricompensa di ${Math.round(reward * 0.4)} rame.`;
  return { ok: true, type, success, reward: success ? reward : Math.round(reward * 0.4), result, activityId: ent.id };
}

export async function recordPlayerActivity({ worldId, playerId, activityId, result, reward, username }) {
  const row = {
    world_id: worldId,
    player_id: playerId,
    activity_id: activityId,
    result: String(result || '').slice(0, 1000),
    reward: Number(reward) || 0,
    created_at: new Date().toISOString()
  };
  let fallback = false;
  try {
    const { error } = await supabaseClient.from('player_activity_events').insert(row);
    fallback = Boolean(error);
    if (error) {
      await supabaseClient.from('divine_logs').insert({
        world_id: worldId,
        turn_number: 0,
        speaker: 'player',
        message: `[player_activity] ${username || 'Viandante'} ha completato ${activityId}: ${result} (premio ${reward} rame)`
      });
    }
  } catch (e) {
    fallback = true;
    try {
      await supabaseClient.from('divine_logs').insert({
        world_id: worldId,
        turn_number: 0,
        speaker: 'player',
        message: `[player_activity] ${username || 'Viandante'} ha completato ${activityId}: ${result} (premio ${reward} rame)`
      });
    } catch (e2) { /* best effort */ }
  }

  try {
    await supabaseClient.from('world_events').insert({
      world_id: worldId,
      created_by: 'player',
      event_type: 'attività',
      title: 'Attività giocatore',
      description: `${username || 'Viandante'} ha svolto ${activityId}: ${result} (premio ${reward} rame). Tensione delle fazioni: +4.`,
      reward_gold: Number(reward) || 0
    });
  } catch (e) { /* best effort */ }

  try {
    const { data: rivalries } = await supabaseClient.from('world_rivalries').select('*').eq('world_id', worldId).eq('active', true).limit(1);
    if (rivalries && rivalries[0]) {
      const nextTension = Math.max(0, Math.min(100, Number(rivalries[0].tension || 50) + 4));
      await supabaseClient.from('world_rivalries').update({ tension: nextTension }).eq('id', rivalries[0].id);
    }
  } catch (e) { /* best effort */ }

  return { ok: true, fallback };
}