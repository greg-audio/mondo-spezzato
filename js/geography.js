import { state } from './state.js';
import { scene } from './scene.js';
import { makePBRMaterial } from './graphics.js';

export function buildGeographicEntity(ent) {
  const vp = ent.visual_params || {};
  const px = Number(ent.pos_x) || 0;
  const pz = Number(ent.pos_z) || 0;
  const col = vp.color || '#d4af37';
  const gt = vp.geo_type;
  const rad = vp.raggio || 35;
  const alt = vp.altezza || 45;

  if (gt === 'montagna') {
    const m = new THREE.Mesh(new THREE.ConeGeometry(rad, alt, 7), makePBRMaterial('marmo_acciaio', col));
    m.position.set(px, alt / 2, pz); scene.add(m);
    state.colliders.push({ x: px, z: pz, r: rad * 0.8 });
  } else if (gt === 'cratere') {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(rad, Math.max(4, alt * 0.2), 8, 24), makePBRMaterial('ossidiana', col));
    rim.rotation.x = Math.PI / 2; rim.position.set(px, 1.5, pz); scene.add(rim);
  } else if (gt === 'lago' || gt === 'mare') {
    const lk = new THREE.Mesh(
      new THREE.CircleGeometry(gt === 'mare' ? Math.max(rad, 180) : rad, 32),
      new THREE.MeshStandardMaterial({ color: 0x1565c0, emissive: 0x06213e, roughness: 0.15, metalness: 0.5 })
    );
    lk.rotation.x = -Math.PI / 2; lk.position.set(px, 0.06, pz); scene.add(lk);
  } else if (gt === 'strada' || gt === 'ponte') {
    const dx = (vp.x2 || 0) - px, dz = (vp.z2 || 0) - pz;
    const rd = new THREE.Mesh(new THREE.BoxGeometry(12, 0.25, Math.max(12, Math.hypot(dx, dz))), makePBRMaterial('marmo_acciaio', '#524a5e'));
    rd.position.set((px + (vp.x2 || 0)) / 2, 0.12, (pz + (vp.z2 || 0)) / 2);
    rd.rotation.y = Math.atan2(dx, dz); scene.add(rd);
  } else if (gt === 'foresta') {
    for (let i = 0; i < 16; i++) {
      const tx = px + Math.cos(i * 2.4) * (rad * (i / 16));
      const tz = pz + Math.sin(i * 2.4) * (rad * (i / 16));
      const tr = new THREE.Mesh(new THREE.ConeGeometry(2.6, 8.5, 7), new THREE.MeshStandardMaterial({ color: col }));
      tr.position.set(tx, 4.2, tz); scene.add(tr);
    }
  }
}
