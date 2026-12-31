// Shared animated water material and registry.
// Uses the global THREE loaded by index.html so it works in both the client bundle and browser ESM.

const waterMaterials = [];

export function makeWaterMaterial(deep = 0x0b3b5c, shallow = 0x2e8fa8, opacity = 0.9) {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    opacity,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uDeep: { value: new THREE.Color(deep) },
      uShallow: { value: new THREE.Color(shallow) },
      opacity: { value: opacity }
    },
    vertexShader: `
      varying vec3 vWorld;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uDeep;
      uniform vec3 uShallow;
      uniform float opacity;
      varying vec3 vWorld;
      void main() {
        float r = sin(vWorld.x * 0.07 + uTime * 1.3) * cos(vWorld.z * 0.09 - uTime * 0.8);
        float f = sin(vWorld.x * 0.21 - uTime * 2.1 + vWorld.z * 0.13) * 0.5 + 0.5;
        float ripples = sin(vWorld.x * 0.6 + uTime * 3.0) * sin(vWorld.z * 0.53 - uTime * 2.2) * 0.5 + 0.5;
        vec3 col = mix(uDeep, uShallow, clamp(f * 0.62 + r * 0.22 + ripples * 0.16, 0.0, 1.0));
        gl_FragColor = vec4(col, opacity);
      }
    `
  });
  waterMaterials.push(mat);
  return mat;
}

export function updateWaterMaterials(elapsed) {
  for (const mat of waterMaterials) {
    if (mat.uniforms?.uTime) mat.uniforms.uTime.value = elapsed;
  }
}