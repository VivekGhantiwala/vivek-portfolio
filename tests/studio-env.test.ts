import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { createBrushedMetalTexture, disposeObject } from '../src/gl/studio-env';

describe('studio-env procedural helpers', () => {
  it('generates a deterministic brushed-anisotropy DataTexture', () => {
    const a = createBrushedMetalTexture(32);
    const b = createBrushedMetalTexture(32);
    expect(a.image.width).toBe(32);
    expect(a.image.height).toBe(32);
    expect(Array.from(a.image.data as Uint8Array)).toEqual(
      Array.from(b.image.data as Uint8Array)
    );
    a.dispose();
    b.dispose();
  });

  it('recursively disposes geometries, materials, and attached textures', () => {
    const group = new THREE.Group();
    const tex = createBrushedMetalTexture(16);
    const texSpy = vi.spyOn(tex, 'dispose');
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const geoSpy = vi.spyOn(geo, 'dispose');
    const mat = new THREE.MeshStandardMaterial({ roughnessMap: tex });
    const matSpy = vi.spyOn(mat, 'dispose');

    group.add(new THREE.Mesh(geo, mat));
    disposeObject(group);

    expect(geoSpy).toHaveBeenCalledTimes(1);
    expect(matSpy).toHaveBeenCalledTimes(1);
    expect(texSpy).toHaveBeenCalledTimes(1);
  });
});
