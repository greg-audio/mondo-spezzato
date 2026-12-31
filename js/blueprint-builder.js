import { state } from './state.js';
import { scene, getTerrainHeight } from './scene.js';
import { makePBRMaterial, makeLabel } from './graphics.js';

export function buildBlueprintEntity(ent) {
  const vp = ent.visual_params || {};
  const px = Number(ent.pos_x) || 0;
  const pz = Number(ent.pos_z) || 0;
  const g = new THREE.Group();
  const parts = Array.isArray(vp.parti) ? vp.parti : [];

  parts.forEach(pt => {
    let geo;
    if (pt.geo === 'sfera') geo = new THREE.SphereGeometry(0.5, 14, 12);
    else if (pt.geo === 'cono') geo = new THREE.ConeGeometry(0.5, 1, 12);
    else if (pt.geo === 'toro') geo = new THREE.TorusGeometry(0.5, 0.14, 8, 20);
    else if (pt.geo === 'cristallo') geo = new THREE.OctahedronGeometry(0.6, 0);
    else if (pt.geo === 'cubo') geo = new THREE.BoxGeometry(1, 1, 1);
    else geo = new THREE.CylinderGeometry(0.5, 0.5, 1, 12);

    const mat = pt.luce
      ? makePBRMaterial('cristallo_crepuscolo', pt.color)
      : makePBRMaterial(pt.metallo ? 'ottone' : 'marmo_acciaio', pt.color);

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pt.px || 0, pt.py || 1, pt.pz || 0);
    mesh.rotation.set(pt.rx || 0, pt.ry || 0, pt.rz || 0);
    mesh.scale.set(pt.sx || 1, pt.sy || 1, pt.sz || 1);
    g.add(mesh);

    if (pt.ruotaY) state.animatedEntities.push({ mesh, rotY: pt.ruotaY });
  });

  const sc = Number(vp.scala) || 1;
  g.scale.set(sc, sc, sc);
  const lbl = makeLabel(ent.name, parts[0]?.color || '#ffd700');
  lbl.position.y = 7;
  g.add(lbl);
  g.position.set(px, getTerrainHeight(px, pz), pz);
  scene.add(g);
}

export function runProceduralSandbox(ent) {
  const vp = ent.visual_params || {};
  const g = new THREE.Group();
  try {
    const factory = new Function('THREE', 'group', 'window', 'document', 'fetch', 'localStorage', vp.procedural_script);
    const tickFn = factory(THREE, g, undefined, undefined, undefined, undefined);
    if (typeof tickFn === 'function') state.animatedEntities.push({ customTick: tickFn });
  } catch (e) {
    console.warn('Errore script procedurale AI su ' + ent.name + ':', e.message);
  }
  g.position.set(Number(ent.pos_x) || 0, getTerrainHeight(Number(ent.pos_x) || 0, Number(ent.pos_z) || 0), Number(ent.pos_z) || 0);
  scene.add(g);
}
