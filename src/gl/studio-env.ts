import * as THREE from 'three';

/**
 * Generates a high-contrast procedural HDR lightformer studio PMREM cubemap
 * with zero network fetches, giving physical metals and optical glass
 * razor-sharp specular highlights.
 */
export function createStudioEnv(renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const studio = new THREE.Scene();
  studio.background = new THREE.Color(0x040507);

  const addLightformer = (
    colorHex: number,
    intensity: number,
    size: [number, number],
    pos: [number, number, number],
    lookAt: [number, number, number] = [0, 0, 0]
  ) => {
    const geo = new THREE.PlaneGeometry(size[0], size[1]);
    const color = new THREE.Color(colorHex).multiplyScalar(intensity);
    const mat = new THREE.MeshBasicMaterial({ color, toneMapped: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(...pos);
    mesh.lookAt(...lookAt);
    studio.add(mesh);
  };

  // Broad cool overhead softbox
  addLightformer(0xf0f4ff, 5.5, [9, 4.5], [0, 7.5, 2.5]);
  // Narrow razor reflection strip -> sharp studio highlights across curved glass/titanium
  addLightformer(0xffffff, 22.0, [0.48, 12], [-5.8, 2.6, -1.8]);
  // Warm molten vermilion/amber kicker
  addLightformer(0xff7744, 7.5, [3.0, 7.0], [6.2, 1.8, 2.0]);
  // Cool atmospheric rim
  addLightformer(0x6b90ff, 6.5, [10, 1.4], [0, 3.2, -7.5]);
  // Subtle deep-slate underbounce
  addLightformer(0x162033, 1.6, [14, 14], [0, -5.5, 0]);

  const envTarget = pmrem.fromScene(studio, 0.035);

  studio.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      (obj.material as THREE.Material).dispose();
    }
  });
  pmrem.dispose();
  return envTarget;
}

/**
 * Generates a deterministic 128x128 brushed-anisotropy roughness DataTexture.
 */
export function createBrushedMetalTexture(size = 128): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let y = 0; y < size; y++) {
    const rowStreak = 175 + Math.floor(rand() * 75);
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const v = Math.max(0, Math.min(255, Math.round(rowStreak + (rand() - 0.5) * 24)));
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Recursively frees GPU geometries, materials, and texture maps on scene teardown.
 */
export function disposeObject(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        for (const key of Object.keys(m)) {
          const val = (m as unknown as Record<string, unknown>)[key];
          if (val && typeof val === 'object' && 'isTexture' in val && (val as THREE.Texture).isTexture) {
            (val as THREE.Texture).dispose();
          }
        }
        m.dispose();
      }
    }
  });
}
