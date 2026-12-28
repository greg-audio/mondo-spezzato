import { state } from './state.js';
import { initToneMapping, makePBRMaterial } from './graphics.js';
import { BRIDGE_X_POSITIONS } from '../data/landmarks.js';

const container = document.getElementById('canvas-container');
export const scene = new THREE.Scene();
scene.background = new THREE.Color(0x161024);
scene.fog = new THREE.FogExp2(0x161024, 0.0008);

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
scene.add(sunLight);

const sunOrb = new THREE.Mesh(new THREE.SphereGeometry(45, 16, 16), new THREE.MeshBasicMaterial({ color: 0xffd700 }));
const moonOrb = new THREE.Mesh(new THREE.SphereGeometry(38, 16, 16), new THREE.MeshBasicMaterial({ color: 0xb366ff }));
scene.add(sunOrb, moonOrb);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(20000, 20000),
  new THREE.MeshStandardMaterial({ color: 0x241e2e, roughness: 0.9 })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

const river = new THREE.Mesh(
  new THREE.PlaneGeometry(20000, 28),
  new THREE.MeshStandardMaterial({ color: 0x1565c0, emissive: 0x06213e, roughness: 0.15, metalness: 0.5 })
);
river.rotation.x = -Math.PI / 2;
river.position.y = 0.03;
scene.add(river);

BRIDGE_X_POSITIONS.forEach(bx => {
  const b = new THREE.Mesh(new THREE.BoxGeometry(16, 0.7, 34), makePBRMaterial('ottone', '#b8860b'));
  b.position.set(bx, 0.35, 0);
  scene.add(b);
});

export function getCelestialCycle() {
  const angle = (Date.now() * 0.00008) % (Math.PI * 2);
  const sunY = Math.sin(angle);
  const px = state.myAvatarMesh ? state.myAvatarMesh.position.x : 0;
  const pz = state.myAvatarMesh ? state.myAvatarMesh.position.z : 65;

  sunOrb.position.set(px + Math.cos(angle) * 900, sunY * 900, pz - 400);
  moonOrb.position.set(px - Math.cos(angle) * 900, -sunY * 900, pz + 400);
  sunLight.position.copy(sunOrb.position);

  if (sunY > 0.25) {
    scene.background.setHex(0x282138); hemiLight.intensity = 1.1; sunLight.intensity = 1.25;
    return { phase: '☀️ Giorno', bonusText: '+20% Forza Luce | -15% Ombra' };
  }
  if (sunY < -0.25) {
    scene.background.setHex(0x1f2942); hemiLight.intensity = 1.25; sunLight.intensity = 1.1;
    return { phase: '🌑 Notte', bonusText: '+20% Forza & Mana Ombra | -15% Luce' };
  }
  scene.background.setHex(0x2d2442); hemiLight.intensity = 1.35; sunLight.intensity = 1.2;
  return { phase: '🌆 Crepuscolo', bonusText: '+30% Potere Crepuscolo & Traditori' };
}
