import { state } from './state.js';
import { scene, getTerrainHeight } from './scene.js';
import { makePBRMaterial, buildGothicArch, makeLabel } from './graphics.js';
import { buildAvatarMesh } from './avatars.js';

const sandMat = () => makePBRMaterial('marmo_acciaio', '#c9ad78');

export function buildArchitecturalEntity(ent) {
  const vp = ent.visual_params || {};
  const px = Number(ent.pos_x) || 0;
  const pz = Number(ent.pos_z) || 0;
  const col = vp.color || (ent.created_by === 'dark' ? '#9b30ff' : ent.created_by === 'twilight' ? '#00e5ff' : '#ffd700');
  const forma = vp.forma || (vp.stile === 'romano' ? 'tempio_romano' : 'cattedrale_gotica');
  const y0 = getTerrainHeight(px, pz);
  const g = new THREE.Group();
  const glowMat = makePBRMaterial('cristallo_crepuscolo', col);
  const beamMat = makePBRMaterial('legno_cuoio', '#4a3122');
  const darkMat = makePBRMaterial('ossidiana', '#1b1424');

  const addWindow = (x, y, z, rx, ry, rz, w = 1.1, h = 1.5) => {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glowMat);
    win.position.set(x, y, z);
    win.rotation.set(rx, ry, rz);
    g.add(win);
  };

  const addLamppost = (x, y, z, scale = 1) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12 * scale, 0.18 * scale, 3.4 * scale, 8), beamMat);
    pole.position.set(x, y + 1.7 * scale, z);
    g.add(pole);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.34 * scale, 10, 8), glowMat);
    lamp.position.set(x, y + 3.5 * scale, z);
    g.add(lamp);
  };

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
    const templeBase = new THREE.Mesh(new THREE.BoxGeometry(22, 1.0, 26), mMat);
    templeBase.position.y = 0.5;
    templeBase.receiveShadow = true;
    const plaza = new THREE.Mesh(new THREE.RingGeometry(7.5, 11.5, 36), sandMat());
    plaza.rotation.x = -Math.PI / 2;
    plaza.position.y = 1.05;
    g.add(templeBase, plaza);
    addLamppost(-9.5, 1.0, -10.5, 1.15);
    addLamppost(9.5, 1.0, -10.5, 1.15);
    addLamppost(-9.5, 1.0, 10.5, 1.15);
    addLamppost(9.5, 1.0, 10.5, 1.15);
    addWindow(-4, 6.8, -9.95, 0, 0, 0, 2.2, 1.2);
    addWindow(4, 6.8, -9.95, 0, 0, 0, 2.2, 1.2);
  } else if (forma === 'casa_legno' || forma === 'casa_lamiera' || forma === 'casa_pietra') {
    const matKey = forma === 'casa_legno' ? 'legno_cuoio' : forma === 'casa_lamiera' ? 'lamiera' : 'marmo_acciaio';
    const roofKey = forma === 'casa_legno' ? 'legno_cuoio' : forma === 'casa_lamiera' ? 'ossidiana' : 'cristallo_crepuscolo';
    const wallMat = makePBRMaterial(matKey, col);
    const foundation = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.8, 9.2), makePBRMaterial('marmo_acciaio', '#4b4356'));
    foundation.position.set(0, 0.4, 0);
    foundation.receiveShadow = true;
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(7, 4.2, 0.4), wallMat); backWall.position.set(0, 2.1, -3.5);
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4.2, 7), wallMat); leftWall.position.set(-3.5, 2.1, 0);
    const rightWall = leftWall.clone(); rightWall.position.x = 3.5;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(5.6, 2.6, 4), makePBRMaterial(roofKey, col));
    roof.position.set(0, 5.4, 0); roof.rotation.y = Math.PI / 4;
    const table = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.9, 10), makePBRMaterial('legno_cuoio')); table.position.set(0, 0.45, -1);
    const doorFrameL = new THREE.Mesh(new THREE.BoxGeometry(0.35, 2.9, 0.35), beamMat); doorFrameL.position.set(-1.15, 1.45, 3.55);
    const doorFrameR = doorFrameL.clone(); doorFrameR.position.x = 1.15;
    const doorLintel = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.45, 0.35), beamMat); doorLintel.position.set(0, 2.95, 3.55);
    const door = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 2.65), darkMat);
    door.position.set(0, 1.38, 3.72);
    const beamGeo = new THREE.BoxGeometry(0.34, 4.7, 0.34);
    const cornerPosts = [];
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const post = new THREE.Mesh(beamGeo, beamMat);
        post.position.set(sx * 3.5, 2.35, sz * 3.5);
        cornerPosts.push(post);
      }
    }
    const roofRing = new THREE.Mesh(new THREE.CylinderGeometry(4.7, 4.7, 0.3, 6), beamMat);
    roofRing.rotation.y = Math.PI / 4;
    roofRing.position.set(0, 5.15, 0);
    addWindow(-2, 2.25, -3.31, 0, 0, 0, 1.2, 1.6);
    addWindow(2, 2.25, -3.31, 0, 0, 0, 1.2, 1.6);
    addWindow(-3.31, 2.25, 1.4, 0, Math.PI / 2, 0, 1.2, 1.6);
    addWindow(3.31, 2.25, -1.4, 0, -Math.PI / 2, 0, 1.2, 1.6);
    g.add(foundation, backWall, leftWall, rightWall, roof, table, doorFrameL, doorFrameR, doorLintel, door, roofRing, ...cornerPosts);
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
    const cathedralBase = new THREE.Mesh(new THREE.BoxGeometry(26, 1.1, 34), stMat);
    cathedralBase.position.y = 0.55;
    cathedralBase.receiveShadow = true;
    const cathedralPlaza = new THREE.Mesh(new THREE.RingGeometry(10, 15, 40), sandMat());
    cathedralPlaza.rotation.x = -Math.PI / 2;
    cathedralPlaza.position.y = 1.15;
    const gate = buildGothicArch(10, 9.5, 1.0, stMat);
    gate.position.set(0, 0.6, 17);
    const gateLintel = new THREE.Mesh(new THREE.BoxGeometry(11, 1.4, 1.4), brMat);
    gateLintel.position.set(0, 9.6, 17);
    addWindow(-9, 8.2, -11.95, 0, 0, 0, 3.2, 2.2);
    addWindow(9, 8.2, -11.95, 0, 0, 0, 3.2, 2.2);
    addWindow(0, 5.0, 11.02, 0, 0, 0, 2.4, 1.8);
    addLamppost(-13, 1.1, -14, 1.25);
    addLamppost(13, 1.1, -14, 1.25);
    addLamppost(-13, 1.1, 14, 1.25);
    addLamppost(13, 1.1, 14, 1.25);
    const roofBeamGeo = new THREE.BoxGeometry(22, 0.45, 0.45);
    for (const bz of [-10, 0, 10]) {
      const beam = new THREE.Mesh(roofBeamGeo, beamMat);
      beam.position.set(0, 9.6, bz);
      g.add(beam);
    }
    g.add(cathedralBase, cathedralPlaza, gate, gateLintel);
  }

  if (vp.is_city_hub) {
    const cityWallMat = makePBRMaterial('marmo_acciaio', '#4b4356');
    const cityWallGeo = new THREE.BoxGeometry(0.9, 5.2, 0.9);
    const cityWallDefs = [
      { geo: cityWallGeo, x: -14, y: 2.6, z: 0 },
      { geo: cityWallGeo, x: 14, y: 2.6, z: 0 },
      { geo: new THREE.BoxGeometry(28, 5.2, 0.9), x: 0, y: 2.6, z: -16 },
      { geo: new THREE.BoxGeometry(5.4, 5.2, 0.9), x: -7, y: 2.6, z: 16 },
      { geo: new THREE.BoxGeometry(5.4, 5.2, 0.9), x: 7, y: 2.6, z: 16 }
    ];
    cityWallDefs.forEach(w => {
      const wall = new THREE.Mesh(w.geo, cityWallMat);
      wall.position.set(w.x, w.y, w.z);
      wall.castShadow = true;
      wall.receiveShadow = true;
      g.add(wall);
      const wx = w.geo.parameters?.width || 0.9;
      const wz = w.geo.parameters?.depth || 0.9;
      const alongX = wx >= wz;
      const length = Math.max(wx, wz);
      const segments = Math.max(1, Math.ceil(length / 4));
      for (let i = 0; i < segments; i++) {
        const t = segments === 1 ? 0 : (i / (segments - 1) - 0.5);
        const cx = w.x + (alongX ? t * wx : 0);
        const cz = w.z + (alongX ? 0 : t * wz);
        state.colliders.push({ x: px + cx, z: pz + cz, r: 1.2 });
      }
    });
    const cityGate = buildGothicArch(7, 7.5, 1.0, makePBRMaterial('ottone', col));
    cityGate.position.set(0, 0.6, 17.5);
    g.add(cityGate);
  }

  g.position.set(px, y0, pz);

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
  scene.add(g);
  return g;
}
