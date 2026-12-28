import { state } from './state.js';
import { scene } from './scene.js';
import { makePBRMaterial, buildGothicArch, makeLabel } from './graphics.js';
import { buildAvatarMesh } from './avatars.js';

export function buildArchitecturalEntity(ent) {
  const vp = ent.visual_params || {};
  const px = Number(ent.pos_x) || 0;
  const pz = Number(ent.pos_z) || 0;
  const col = vp.color || (ent.created_by === 'dark' ? '#9b30ff' : ent.created_by === 'twilight' ? '#00e5ff' : '#ffd700');
  const forma = vp.forma || (vp.stile === 'romano' ? 'tempio_romano' : 'cattedrale_gotica');
  const g = new THREE.Group();

  if (ent.name?.includes('Altare') || ent.name?.includes('Santuario') || ent.entity_type === 'citta_centro') {
    const deityStat = buildAvatarMesh({
      silhouette: ent.created_by === 'dark' ? 'demoniaca' : 'umana',
      isArtifact: true, color: col, extra: ent.created_by === 'light' ? 'ali_meccaniche' : 'corna_ricurve'
    }, {}, '');
    deityStat.scale.set(2.4, 2.4, 2.4);
    deityStat.position.set(0, 0.5, -4);
    g.add(deityStat);
  }

  if (forma === 'tempio_romano') {
    const mMat = makePBRMaterial('marmo_acciaio', '#f3efe6');
    const gMat = makePBRMaterial('ottone', col);
    const floor = new THREE.Mesh(new THREE.BoxGeometry(14, 0.6, 18), mMat); floor.position.y = 0.3;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(10.5, 4.2, 4), gMat); roof.position.set(0, 9.2, 0); roof.rotation.y = Math.PI / 4;
    const step2 = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.5, 16.6), mMat); step2.position.y = 0.85;
    const pediment = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 7.6, 3.2, 3), gMat);
    pediment.rotation.z = Math.PI / 2; pediment.rotation.y = Math.PI / 2; pediment.position.set(0, 8.6, 8.6);
    const altarFire = new THREE.PointLight(new THREE.Color(col), 2.2, 38); altarFire.position.set(0, 4.2, 2);
    g.add(floor, step2, roof, pediment, altarFire);
    [-5.5, 5.5].forEach(cx => {
      for (let cz = -7; cz <= 7; cz += 3.5) {
        const colMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.52, 6.8, 12), mMat);
        colMesh.position.set(cx, 3.8, cz); g.add(colMesh);
        state.colliders.push({ x: px + cx, z: pz + cz, r: 0.6 });
      }
    });
  } else if (forma === 'casa_legno' || forma === 'casa_lamiera' || forma === 'casa_pietra') {
    const matKey = forma === 'casa_legno' ? 'legno_cuoio' : forma === 'casa_lamiera' ? 'lamiera' : 'marmo_acciaio';
    const roofKey = forma === 'casa_legno' ? 'legno_cuoio' : forma === 'casa_lamiera' ? 'ossidiana' : 'cristallo_crepuscolo';
    const wallMat = makePBRMaterial(matKey, col);
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(7, 4.2, 0.4), wallMat); backWall.position.set(0, 2.1, -3.5);
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4.2, 7), wallMat); leftWall.position.set(-3.5, 2.1, 0);
    const rightWall = leftWall.clone(); rightWall.position.x = 3.5;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(5.6, 2.6, 4), makePBRMaterial(roofKey, col));
    roof.position.set(0, 5.4, 0); roof.rotation.y = Math.PI / 4;
    const table = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.9, 10), makePBRMaterial('legno_cuoio')); table.position.set(0, 0.45, -1);
    g.add(backWall, leftWall, rightWall, roof, table);
    state.colliders.push({ x: px - 3.5, z: pz, r: 1.2 }, { x: px + 3.5, z: pz, r: 1.2 }, { x: px, z: pz - 3.5, r: 1.5 });
  } else {
    const stMat = makePBRMaterial('marmo_acciaio', '#363042');
    const brMat = makePBRMaterial('ottone', col);
    const naveFloor = new THREE.Mesh(new THREE.BoxGeometry(16, 0.6, 22), stMat); naveFloor.position.y = 0.3;
    const spireL = new THREE.Mesh(new THREE.ConeGeometry(1.8, 16, 6), brMat); spireL.position.set(-6.5, 8.5, 8);
    const spireR = spireL.clone(); spireR.position.x = 6.5;
    const roseWindow = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.25, 8, 18), makePBRMaterial('cristallo_crepuscolo', col));
    roseWindow.position.set(0, 7.5, 10.5);
    g.add(naveFloor, spireL, spireR, roseWindow);
    for (let az = -8; az <= 8; az += 4) {
      const arch = buildGothicArch(13.5, 9.2, 0.7, stMat);
      arch.position.set(0, 0.6, az);
      g.add(arch);
    }
    const brazierLight = new THREE.PointLight(new THREE.Color(col), 2.2, 38);
    brazierLight.position.set(0, 4.5, 4);
    g.add(brazierLight);
    state.animatedEntities.push({ mesh: roseWindow, rotZ: 0.015 });
    [-6.5, 6.5].forEach(bx => {
      for (let bz = -8; bz <= 8; bz += 4) {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 9.5, 1.1), stMat);
        pillar.position.set(bx, 5.0, bz); g.add(pillar);
        state.colliders.push({ x: px + bx, z: pz + bz, r: 0.8 });
      }
    });
  }

  if (vp.is_city_hub || vp.is_portal || ent.entity_type === 'portale') {
    const pRing = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.28, 10, 24), makePBRMaterial('cristallo_crepuscolo', '#00ffff'));
    pRing.position.set(0, 3.2, 12); g.add(pRing);
    state.animatedEntities.push({ mesh: pRing, rotZ: 0.03 });
    const ps = document.getElementById('portal-select');
    if (ps && !Array.from(ps.options).some(o => o.text.includes(ent.name))) {
      const opt = document.createElement('option');
      opt.value = `${px},${pz + 18}`;
      opt.text = `🌀 ${ent.name} (${Math.round(px)}, ${Math.round(pz)})`;
      ps.appendChild(opt);
    }
  }

  const lbl = makeLabel(ent.name, col);
  lbl.position.y = 12.5;
  g.add(lbl);
  g.position.set(px, 0, pz);
  scene.add(g);
}
