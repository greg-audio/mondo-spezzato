import { state } from './state.js';
import { initToneMapping, makePBRMaterial } from './graphics.js';
import { BRIDGE_X_POSITIONS } from '../data/landmarks.js';
import { makeWaterMaterial, updateWaterMaterials } from './water.js';
import {
  getTerrainHeight,
  getRiverCenterZ,
  getRiverWidth,
  isInRiver,
  WORLD_HALF
} from './terrain.js';

export { getTerrainHeight, getRiverCenterZ, getRiverWidth, isInRiver };

const container = document.getElementById('canvas-container');
export const scene = new THREE.Scene();
scene.background = new THREE.Color(0x161024);
scene.fog = new THREE.FogExp2(0x161024, 0.0008);

const sunOrb = new THREE.Mesh(new THREE.SphereGeometry(45, 16, 16), new THREE.MeshBasicMaterial({ color: 0xffd700 }));
const moonOrb = new THREE.Mesh(new THREE.SphereGeometry(38, 16, 16), new THREE.MeshBasicMaterial({ color: 0xb366ff }));
scene.add(sunOrb, moonOrb);

export const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 3600);
camera.position.set(0, 5.5, 74);

export const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
initToneMapping(renderer);
renderer.domElement.style.width = '100%';
renderer.domElement.style.height = '100%';
renderer.domElement.style.display = 'block';
container.appendChild(renderer.domElement);

export const orbitCtrl = THREE.OrbitControls ? new THREE.OrbitControls(camera, renderer.domElement) : null;
if (orbitCtrl) {
  orbitCtrl.enableDamping = true;
  orbitCtrl.dampingFactor = 0.08;
  orbitCtrl.maxPolarAngle = Math.PI * 0.48;
  orbitCtrl.minDistance = 4;
  orbitCtrl.maxDistance = 45;
}

const hemiLight = new THREE.HemisphereLight(0xfff2cc, 0x261a3d, 0.9);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff0d4, 1.15);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.left = -3500;
sunLight.shadow.camera.right = 3500;
sunLight.shadow.camera.top = 3500;
sunLight.shadow.camera.bottom = -3500;
sunLight.shadow.camera.near = 1;
sunLight.shadow.camera.far = 6000;
sunLight.shadow.bias = -0.0006;
sunLight.shadow.normalBias = 0.7;
scene.add(sunLight);

const skyDome = new THREE.Mesh(
  new THREE.SphereGeometry(3200, 32, 16),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color(0x0b1026) },
      uHorizon: { value: new THREE.Color(0x6b4a6b) },
      uBottom: { value: new THREE.Color(0x241830) }
    },
    vertexShader: `varying vec3 vPos; void main() { vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uBottom; varying vec3 vPos;
      void main() {
        float h = normalize(vPos).y;
        vec3 col = h > 0.0
          ? mix(uHorizon, uTop, pow(clamp(h, 0.0, 1.0), 0.62))
          : mix(uHorizon, uBottom, pow(clamp(-h, 0.0, 1.0), 0.72));
        gl_FragColor = vec4(col, 1.0);
      }`
  })
);
skyDome.frustumCulled = false;
skyDome.renderOrder = -10;
scene.add(skyDome);

const TERRAIN_SIZE = 20000;
const TERRAIN_SEGMENTS = 240;
const terrainGeo = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, TERRAIN_SEGMENTS, TERRAIN_SEGMENTS);
terrainGeo.rotateX(-Math.PI / 2);
const terrainPos = terrainGeo.attributes.position;
const terrainColors = new Float32Array(terrainPos.count * 3);
const terrainHeights = new Float32Array(terrainPos.count);
const sandColor = new THREE.Color(0xc9ad78);
const lightBiome = new THREE.Color(0x5d7f55);
const darkBiome = new THREE.Color(0x4b3b5c);
const twilightBiome = new THREE.Color(0x3f6f78);
const rockColor = new THREE.Color(0x5b5566);
const tmpColor = new THREE.Color();
for (let i = 0; i < terrainPos.count; i++) {
  const x = terrainPos.getX(i);
  const z = terrainPos.getZ(i);
  const y = getTerrainHeight(x, z);
  terrainPos.setY(i, y);
  terrainHeights[i] = y;
  if (isInRiver(x, z, 14)) {
    tmpColor.copy(sandColor).offsetHSL(0, 0, Math.sin(x * 0.11 + z * 0.07) * 0.018);
  } else {
    const base = z < -1500 ? lightBiome : z > 1500 ? darkBiome : twilightBiome;
    const t = Math.max(0, Math.min(1, (y + 260) / 620));
    tmpColor.copy(base).lerp(rockColor, t * 0.62);
    tmpColor.offsetHSL(0, 0, (y / 1300) * 0.045);
  }
  terrainColors[i * 3] = tmpColor.r;
  terrainColors[i * 3 + 1] = tmpColor.g;
  terrainColors[i * 3 + 2] = tmpColor.b;
}
terrainGeo.setAttribute('color', new THREE.BufferAttribute(terrainColors, 3));
terrainGeo.computeVertexNormals();
const terrain = new THREE.Mesh(
  terrainGeo,
  new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0.02 })
);
terrain.receiveShadow = true;
scene.add(terrain);

function buildRiverWater() {
  const segments = 220;
  const positions = new Float32Array((segments + 1) * 2 * 3);
  const uvs = new Float32Array((segments + 1) * 2 * 2);
  const indices = [];
  for (let i = 0; i <= segments; i++) {
    const x = -WORLD_HALF + (i / segments) * WORLD_HALF * 2;
    const cz = getRiverCenterZ(x);
    const width = getRiverWidth(x);
    const y = getTerrainHeight(x, cz) + 7;
    const left = i * 2;
    positions[left * 3] = x - width;
    positions[left * 3 + 1] = y;
    positions[left * 3 + 2] = cz;
    positions[(left + 1) * 3] = x + width;
    positions[(left + 1) * 3 + 1] = y;
    positions[(left + 1) * 3 + 2] = cz;
    uvs[left * 2] = i / segments;
    uvs[left * 2 + 1] = 0;
    uvs[(left + 1) * 2] = i / segments;
    uvs[(left + 1) * 2 + 1] = 1;
    if (i < segments) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  const mat = makeWaterMaterial(0x0b3b5c, 0x2e8fa8, 0.9);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 2;
  scene.add(mesh);
  return mesh;
}
buildRiverWater();

function makeParticleField(count, color, size, yMin, yMax, seed) {
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const h1 = Math.abs(Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453);
    const h2 = Math.abs(Math.sin(i * 78.233 + seed * 39.421) * 24634.6345);
    const h3 = Math.abs(Math.sin(i * 39.421 + seed * 17.17) * 32719.0);
    const x = (h1 - 0.5) * WORLD_HALF * 2;
    const z = (h2 - 0.5) * WORLD_HALF * 2;
    positions[i * 3] = x;
    positions[i * 3 + 1] = getTerrainHeight(x, z) + yMin + h3 * (yMax - yMin);
    positions[i * 3 + 2] = z;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  return new THREE.Points(geo, new THREE.PointsMaterial({
    color, size, transparent: true, opacity: 0.55, depthWrite: false,
    blending: THREE.AdditiveBlending
  }));
}

const embers = makeParticleField(700, 0xffb45e, 1.6, 2, 150, 3.1);
const mist = makeParticleField(900, 0x8fd6ff, 2.4, 0.5, 55, 8.7);
scene.add(embers, mist);

const bridgeMat = makePBRMaterial('ottone', '#b8860b');
BRIDGE_X_POSITIONS.forEach(bx => {
  let bridgeY = 0;
  for (let i = 0; i <= 40; i++) {
    bridgeY = Math.max(bridgeY, getTerrainHeight(bx, -18 + i * 0.9));
  }
  const b = new THREE.Mesh(new THREE.BoxGeometry(16, 0.7, 34), bridgeMat);
  b.position.set(bx, bridgeY + 0.35, 0);
  b.castShadow = true;
  b.receiveShadow = true;
  scene.add(b);
});

export function getCelestialCycle() {
  const now = Date.now();
  updateWaterMaterials(now * 0.001);

  // Stato celeste irregolare: si aggiorna di tanto in tanto per rompere la prevedibilità
  if (!getCelestialCycle._nextReroll || now > getCelestialCycle._nextReroll) {
    getCelestialCycle._nextReroll = now + rollCelestial(20000, 90000);
    getCelestialCycle._jitter = (Math.random() - 0.5) * 0.4;
    getCelestialCycle._speed = 0.6 + Math.random() * 0.9;
    getCelestialCycle._eclipseUntil = Math.random() < 0.08 ? now + rollCelestial(5000, 30000) : 0;
  }

  const base = now * 0.00008 * getCelestialCycle._speed;
  const angle = (base + getCelestialCycle._jitter) % (Math.PI * 2);
  const sunY = Math.sin(angle);
  const eclipse = now < getCelestialCycle._eclipseUntil;
  const px = state.myAvatarMesh ? state.myAvatarMesh.position.x : 0;
  const pz = state.myAvatarMesh ? state.myAvatarMesh.position.z : 65;

  sunOrb.position.set(px + Math.cos(angle) * 900, sunY * 900, pz - 400);
  moonOrb.position.set(px - Math.cos(angle) * 900, -sunY * 900, pz + 400);
  sunLight.position.copy(sunOrb.position);

  let phase;
  if (eclipse) {
    phase = '🌘 Eclissi';
  } else if (sunY > 0.25) {
    phase = '☀️ Giorno';
  } else if (sunY < -0.25) {
    phase = '🌑 Notte';
  } else {
    phase = '🌆 Crepuscolo';
  }

  if (!getCelestialCycle._lastPhase || getCelestialCycle._lastPhase !== phase) {
    getCelestialCycle._lastPhase = phase;
    if (phase === '☀️ Giorno') {
      scene.background.setHex(0x282138); hemiLight.intensity = 1.1; sunLight.intensity = 1.25;
      return { phase, bonusText: '+20% Forza Luce | -15% Ombra' };
    }
    if (phase === '🌑 Notte') {
      scene.background.setHex(0x1f2942); hemiLight.intensity = 1.25; sunLight.intensity = 1.1;
      return { phase, bonusText: '+20% Forza & Mana Ombra | -15% Luce' };
    }
    if (phase === '🌘 Eclissi') {
      scene.background.setHex(0x0a0814); hemiLight.intensity = 0.6; sunLight.intensity = 0.3;
      return { phase, bonusText: '-30% Tutti i Poteri | Magia Oscura Potenziata' };
    }
    scene.background.setHex(0x2d2442); hemiLight.intensity = 1.35; sunLight.intensity = 1.2;
    return { phase, bonusText: '+30% Potere Crepuscolo & Traditori' };
  }

  const bonusText = phase === '☀️ Giorno' ? '+20% Forza Luce | -15% Ombra'
    : phase === '🌑 Notte' ? '+20% Forza & Mana Ombra | -15% Luce'
    : phase === '🌘 Eclissi' ? '-30% Tutti i Poteri | Magia Oscura Potenziata'
    : '+30% Potere Crepuscolo & Traditori';
  return { phase, bonusText };
}

function rollCelestial(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
