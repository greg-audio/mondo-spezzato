// Deterministic terrain height shared by the ES module client and the CJS server.
// No Math.random / Date.now / timezone-dependent input: same (x, z) always returns the same height.

const WORLD_HALF = 10000;
const RIVER_WAVELENGTH_A = 0.0007;
const RIVER_WAVELENGTH_B = 0.00021;

function hash2(ix, iy) {
  const s = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function smooth(t) {
  return t * t * (3 - 2 * t);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function valueNoise(x, y) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = smooth(xf);
  const v = smooth(yf);
  const a = hash2(xi, yi);
  const b = hash2(xi + 1, yi);
  const c = hash2(xi, yi + 1);
  const d = hash2(xi + 1, yi + 1);
  return lerp(lerp(a, b, u), lerp(c, d, u), v);
}

function fbm(x, y, octaves = 4) {
  let sum = 0;
  let norm = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise(x * freq, y * freq);
    norm += amp;
    amp *= 0.5;
    freq *= 2.03;
  }
  return sum / norm;
}

function smoothstep(edge0, edge1, x) {
  if (edge0 === edge1) return x < edge0 ? 0 : 1;
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function riverCenterZ(x) {
  return Math.sin(x * RIVER_WAVELENGTH_A) * 120 + Math.sin(x * RIVER_WAVELENGTH_B) * 40;
}

function riverWidth(x) {
  return 48 + Math.sin(x * 0.0019 + 0.7) * 20 + Math.sin(x * 0.00043) * 12;
}

/**
 * Deterministic world height in metres for a world coordinate.
 * Features: rolling hills, a winding river valley on z≈0, and two large
 * basins/lakes at z=±7500. Bounded to [-420, 420].
 */
export function getTerrainHeight(x, z) {
  const nx = x * 0.0016;
  const nz = z * 0.0016;

  const hills = (fbm(nx, nz, 4) - 0.5) * 250;
  const detail = (fbm(nx * 2.7 + 11.3, nz * 2.7 + 4.7, 3) - 0.5) * 38;
  const edge = Math.min(1, Math.hypot(x / 7500, z / 7500));
  let h = hills + detail + edge * 105 + 110;

  // River valley: meanders around z=0, with flat-ish bed and sandy banks.
  const dz = z - riverCenterZ(x);
  const width = riverWidth(x);
  const insideRiver = 1 - smoothstep(width, width + 90, Math.abs(dz));
  h -= 70 * insideRiver;
  h -= insideRiver * 14 * Math.sin((x + z) * 0.006);

  // Two large basins / lakes at z = ±7500 ("spiazzi").
  for (const sz of [-7500, 7500]) {
    const dist = Math.hypot(x * 0.55, z - sz);
    const basin = Math.max(0, 1 - dist / 1650);
    const basin2 = Math.max(0, 1 - dist / 900);
    h -= 118 * basin * basin;
    h -= 42 * basin2 * basin2;
  }

  // Gentle coastal shelf near the world edge keeps the minimap readable.
  const edgeZ = Math.max(0, Math.abs(z) - 8200) / 1800;
  h += edgeZ * 45;

  return Math.max(-420, Math.min(420, h));
}

export function getRiverCenterZ(x) {
  return riverCenterZ(x);
}

export function getRiverWidth(x) {
  return riverWidth(x);
}

export function isInRiver(x, z, margin = 0) {
  return Math.abs(z - riverCenterZ(x)) < riverWidth(x) + margin;
}

export { WORLD_HALF };