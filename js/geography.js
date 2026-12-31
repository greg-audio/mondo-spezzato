import { state } from './state.js';
import { scene, getTerrainHeight } from './scene.js';
import { makePBRMaterial, makeLabel } from './graphics.js';
import { makeWaterMaterial } from './water.js';

const stoneMat = () => makePBRMaterial('marmo_acciaio', '#6d6478');
const darkStoneMat = () => makePBRMaterial('ossidiana', '#2b2036');
const sandMat = () => makePBRMaterial('marmo_acciaio', '#c9ad78');

const groundY = (x, z) => getTerrainHeight(x, z);

function addMesh(geo, mat, x, y, z, cast = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = true;
  scene.add(m);
  return m;
}

function hash1(n, seed = 0) {
  const v = Math.abs(Math.sin(n * 127.1 + seed * 311.7) * 43758.5453);
  return v - Math.floor(v);
}

function buildMountain(px, pz, vp, col, rad, alt) {
  const geo = new THREE.ConeGeometry(rad, alt, 9, 3, false);
  const baseMat = makePBRMaterial('marmo_acciaio', col);
  const capMat = makePBRMaterial('cristallo_crepuscolo', '#e9f6ff');
  const m = new THREE.Mesh(geo, [baseMat, capMat, baseMat]);
  m.position.set(px, groundY(px, pz) + alt / 2, pz);
  m.castShadow = true;
  m.receiveShadow = true;
  scene.add(m);
  state.colliders.push({ x: px, z: pz, r: rad * 0.82 });
}

function buildCratere(px, pz, vp, col, rad, alt) {
  const y = groundY(px, pz);
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(rad, Math.max(4, alt * 0.22), 8, 28),
    makePBRMaterial('ossidiana', col)
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.set(px, y + 1.5, pz);
  rim.castShadow = true;
  scene.add(rim);
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(rad * 0.92, 28),
    makePBRMaterial('ossidiana', '#171020')
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(px, y - 1.0, pz);
  scene.add(floor);
}

function buildLakeOrSea(px, pz, vp, col, rad, isSea) {
  const y = groundY(px, pz);
  const radius = isSea ? Math.max(rad, 180) : rad;
  const beach = new THREE.Mesh(
    new THREE.RingGeometry(radius * 0.9, radius * 1.22, 48),
    sandMat()
  );
  beach.rotation.x = -Math.PI / 2;
  beach.position.set(px, y + 0.08, pz);
  beach.receiveShadow = true;
  scene.add(beach);

  const water = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 48),
    makeWaterMaterial(0x0b3b5c, isSea ? 0x1b6f9e : 0x2e8fa8, 0.92)
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(px, y + 0.22, pz);
  scene.add(water);

  if (isSea) {
    const deep = new THREE.Mesh(
      new THREE.CircleGeometry(radius * 0.62, 32),
      makeWaterMaterial(0x07283d, 0x145b7d, 0.95)
    );
    deep.rotation.x = -Math.PI / 2;
    deep.position.set(px, y + 0.24, pz);
    scene.add(deep);
  }
}

function buildRoad(px, pz, vp) {
  const x2 = Number(vp.x2) || px;
  const z2 = Number(vp.z2) || pz;
  const dx = x2 - px;
  const dz = z2 - pz;
  const length = Math.max(12, Math.hypot(dx, dz));
  const midY = (groundY(px, pz) + groundY(x2, z2)) / 2;
  const rd = new THREE.Mesh(
    new THREE.BoxGeometry(12, 0.35, length),
    makePBRMaterial('marmo_acciaio', '#524a5e')
  );
  rd.position.set((px + x2) / 2, midY + 0.1, (pz + z2) / 2);
  rd.rotation.y = Math.atan2(dx, dz);
  rd.receiveShadow = true;
  scene.add(rd);
}

function buildForest(px, pz, vp, col, rad) {
  const count = Math.max(8, Math.min(34, Math.floor(rad / 2.5)));
  const trunkMat = makePBRMaterial('legno_cuoio', '#4a3122');
  const leafMat = makePBRMaterial('marmo_acciaio', col || '#2f6b45');
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + hash1(i, 2) * 0.8;
    const dist = Math.sqrt((i + 0.5) / count) * rad * 0.92;
    const tx = px + Math.cos(angle) * dist;
    const tz = pz + Math.sin(angle) * dist;
    const h = 4.5 + hash1(i, 5) * 5.5;
    const trunkH = Math.max(0.8, h * (0.42 + hash1(i, 7) * 0.18));
    const trunk = addMesh(
      new THREE.CylinderGeometry(0.22, 0.42, trunkH, 7),
      trunkMat,
      tx,
      groundY(tx, tz) + trunkH / 2,
      tz,
      false
    );
    const canopyY = groundY(tx, tz) + trunkH + h * 0.38;
    const canopyR = h * (0.34 + hash1(i, 9) * 0.16);
    addMesh(new THREE.IcosahedronGeometry(canopyR, 1), leafMat, tx, canopyY, tz, false);
    addMesh(
      new THREE.IcosahedronGeometry(canopyR * 0.72, 1),
      leafMat,
      tx + Math.cos(angle + 1.7) * canopyR * 0.45,
      canopyY - canopyR * 0.35,
      tz + Math.sin(angle + 1.7) * canopyR * 0.45,
      false
    );
    if (trunk) trunk.userData.isTree = true;
  }
}

function buildGrotta(px, pz, vp, col) {
  const radius = Math.max(5, Number(vp.raggio) || 12);
  const depth = Math.max(10, Number(vp.profondita) || 26);
  const y0 = groundY(px, pz);
  const stone = makePBRMaterial('marmo_acciaio', col || '#6d6478');
  const dark = darkStoneMat();

  const floor = new THREE.Mesh(new THREE.CircleGeometry(radius * 1.5, 28), stone);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(px, y0 + 0.12, pz);
  floor.receiveShadow = true;
  scene.add(floor);

  const tunnelFloor = new THREE.Mesh(new THREE.BoxGeometry(radius * 2.3, 0.55, depth + 1), stone);
  tunnelFloor.position.set(px, y0 - 0.18, pz - depth / 2);
  tunnelFloor.receiveShadow = true;
  scene.add(tunnelFloor);

  const tunnelGeo = new THREE.CylinderGeometry(radius, radius, depth, 20, 1, true);
  tunnelGeo.rotateX(Math.PI / 2);
  const tunnel = new THREE.Mesh(tunnelGeo, stone);
  tunnel.position.set(px, y0 + radius * 0.55, pz - depth / 2);
  tunnel.castShadow = true;
  tunnel.receiveShadow = true;
  scene.add(tunnel);

  const shellGeo = new THREE.CylinderGeometry(radius + 1.8, radius + 1.8, depth + 1, 28, 1, true);
  shellGeo.rotateX(Math.PI / 2);
  const shellMat = makePBRMaterial('marmo_acciaio', col || '#6d6478');
  shellMat.side = THREE.DoubleSide;
  const shell = new THREE.Mesh(shellGeo, shellMat);
  shell.position.set(px, y0 + radius * 0.55, pz - depth / 2);
  shell.castShadow = true;
  shell.receiveShadow = true;
  scene.add(shell);

  const backShell = new THREE.Mesh(new THREE.CircleGeometry(radius + 1.8, 28), dark);
  backShell.position.set(px, y0 + radius * 0.55, pz - depth - 0.4);
  backShell.castShadow = true;
  scene.add(backShell);

  const back = new THREE.Mesh(new THREE.CircleGeometry(radius, 24), dark);
  back.position.set(px, y0 + radius * 0.55, pz - depth + 0.4);
  back.castShadow = true;
  scene.add(back);

  const frameMat = makePBRMaterial('ottone', col || '#d4af37');
  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.4, radius * 1.7, 1.4), frameMat);
    pillar.position.set(px + side * radius, y0 + radius * 0.85, pz + 1.2);
    pillar.castShadow = true;
    scene.add(pillar);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(radius * 2 + 2.8, 1.8, 1.4), frameMat);
  lintel.position.set(px, y0 + radius * 1.75, pz + 1.2);
  lintel.castShadow = true;
  scene.add(lintel);

  const entranceGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(radius * 1.15, radius * 1.1),
    new THREE.MeshBasicMaterial({ color: 0x8fe6ff, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
  );
  entranceGlow.position.set(px, y0 + radius * 0.75, pz + 2.0);
  scene.add(entranceGlow);

  const stalactites = 7 + Math.floor(hash1(px, 3) * 5);
  for (let i = 0; i < stalactites; i++) {
    const a = (i / stalactites) * Math.PI * 2 + hash1(i, 11) * 0.7;
    const dist = radius * (0.35 + hash1(i, 13) * 0.5);
    const sx = px + Math.cos(a) * dist;
    const sz = pz - depth * 0.35 + Math.sin(a) * dist * 0.45;
    const sh = 1.5 + hash1(i, 17) * 4.2;
    const sr = 0.35 + hash1(i, 19) * 0.8;
    const stala = new THREE.Mesh(new THREE.ConeGeometry(sr, sh, 7), dark);
    stala.position.set(sx, y0 + radius * 1.18 - sh / 2, sz);
    stala.rotation.x = Math.PI;
    stala.castShadow = true;
    scene.add(stala);
  }

  const crystalMat = makePBRMaterial('cristallo_crepuscolo', '#7fe7ff');
  const crystals = 6;
  for (let i = 0; i < crystals; i++) {
    const a = (i / crystals) * Math.PI * 2 + hash1(i, 23) * 1.3;
    const cx = px + Math.cos(a) * radius * (0.55 + hash1(i, 29) * 0.5);
    const cz = pz - depth * 0.2 + Math.sin(a) * radius * 0.5;
    const h = 0.8 + hash1(i, 31) * 2.4;
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.45 + hash1(i, 37) * 0.8, 0), crystalMat);
    crystal.position.set(cx, y0 + h / 2, cz);
    crystal.rotation.set(hash1(i, 41) * 3, hash1(i, 43) * 3, hash1(i, 47) * 3);
    crystal.castShadow = true;
    scene.add(crystal);
    state.animatedEntities.push({ mesh: crystal, rotY: 0.03 + hash1(i, 53) * 0.04 });
  }

  const light = new THREE.PointLight(new THREE.Color(col || '#7fe7ff'), 28, 55, 2);
  light.position.set(px, y0 + radius * 0.8, pz - depth * 0.35);
  scene.add(light);

  // Only walls and the back wall block movement; the floor and tunnel volume stay walkable.
  state.colliders.push(
    { x: px - radius * 0.92, z: pz - depth * 0.35, r: 1.1 },
    { x: px + radius * 0.92, z: pz - depth * 0.35, r: 1.1 },
    { x: px, z: pz - depth + 1.5, r: radius * 0.72 }
  );

  const lbl = makeLabel('Grotta', col || '#7fe7ff');
  lbl.position.set(px, y0 + radius + 3.2, pz + 3);
  scene.add(lbl);
}

function buildFiume(px, pz, vp, col) {
  const x1 = Number(vp.x1 ?? px) || px;
  const z1 = Number(vp.z1 ?? pz) || pz;
  const x2 = Number(vp.x2) || px;
  const z2 = Number(vp.z2) || pz;
  const width = Math.max(24, Number(vp.raggio) || 120);
  const steps = 90;
  const dx = x2 - x1;
  const dz = z2 - z1;
  const len = Math.max(1, Math.hypot(dx, dz));
  const nx = -dz / len;
  const nz = dx / len;
  const phase = hash1(x1 + z1, 4) * Math.PI * 2;

  const buildRibbon = (offset, yOffset, mat, wScale) => {
    const positions = new Float32Array((steps + 1) * 2 * 3);
    const uvs = new Float32Array((steps + 1) * 2 * 2);
    const indices = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const cx = x1 + dx * t + Math.sin(t * Math.PI * 2 + phase) * width * 0.75 * nx;
      const cz = z1 + dz * t + Math.sin(t * Math.PI * 2 + phase) * width * 0.75 * nz;
      const w = width * wScale * (0.78 + 0.22 * Math.sin(t * Math.PI * 3 + phase));
      const y = getTerrainHeight(cx + nx * offset, cz + nz * offset) + yOffset;
      const l = i * 2;
      positions[l * 3] = cx - nx * w;
      positions[l * 3 + 1] = y;
      positions[l * 3 + 2] = cz - nz * w;
      positions[(l + 1) * 3] = cx + nx * w;
      positions[(l + 1) * 3 + 1] = y;
      positions[(l + 1) * 3 + 2] = cz + nz * w;
      uvs[l * 2] = t;
      uvs[l * 2 + 1] = 0;
      uvs[(l + 1) * 2] = t;
      uvs[(l + 1) * 2 + 1] = 1;
      if (i < steps) {
        const a = i * 2;
        indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  };

  buildRibbon(width * 2.1, -0.45, sandMat(), 1.0);
  buildRibbon(width * 0.95, 0.55, makeWaterMaterial(0x0b3b5c, col || '#2e8fa8', 0.92), 1.0);

  const mx = (x1 + x2) / 2 + Math.sin(phase) * width * 0.75 * nx;
  const mz = (z1 + z2) / 2 + Math.cos(phase) * width * 0.75 * nz;
  const lbl = makeLabel('Fiume', col || '#6cc7ff');
  lbl.position.set(mx, groundY(mx, mz) + 4, mz);
  scene.add(lbl);
}

export function buildGeographicEntity(ent) {
  const vp = ent.visual_params || {};
  const px = Number(ent.pos_x) || 0;
  const pz = Number(ent.pos_z) || 0;
  const col = vp.color || '#d4af37';
  const gt = vp.geo_type;
  const rad = Math.max(8, Number(vp.raggio) || 35);
  const alt = Math.max(4, Number(vp.altezza) || 45);

  if (gt === 'montagna') {
    buildMountain(px, pz, vp, col, rad, alt);
  } else if (gt === 'cratere') {
    buildCratere(px, pz, vp, col, rad, alt);
  } else if (gt === 'lago' || gt === 'mare') {
    buildLakeOrSea(px, pz, vp, col, rad, gt === 'mare');
  } else if (gt === 'strada' || gt === 'ponte') {
    buildRoad(px, pz, vp);
  } else if (gt === 'foresta') {
    buildForest(px, pz, vp, col, rad);
  } else if (gt === 'grotta') {
    buildGrotta(px, pz, vp, col);
  } else if (gt === 'fiume') {
    buildFiume(px, pz, vp, col);
  }
}