export type ParticleShape = 'sphere' | 'torus' | 'helix';

export function clampDelta(dtSeconds: number): number {
  if (dtSeconds <= 0 || !Number.isFinite(dtSeconds)) return 0;
  return Math.min(dtSeconds, 1 / 30);
}

export function dampAlpha(lambda: number, dtSeconds: number): number {
  const dt = clampDelta(dtSeconds);
  if (dt === 0) return 0;
  return 1 - Math.exp(-lambda * dt);
}

export function damp(current: number, target: number, lambda: number, dtSeconds: number): number {
  return current + (target - current) * dampAlpha(lambda, dtSeconds);
}

export function computeVelocitySkew(scrollDeltaPx: number, maxDeg = 6): number {
  return Math.max(-maxDeg, Math.min(maxDeg, scrollDeltaPx * 0.14));
}

export function shouldEnableHeavyWebGL(opts: {
  width: number;
  reducedMotion: boolean;
  cores: number;
  hasWebGL: boolean;
}): boolean {
  if (!opts.hasWebGL || opts.reducedMotion) return false;
  if (opts.width < 1024 || opts.cores <= 2) return false;
  return true;
}

/**
 * Generates deterministic 3D point clouds sorted by azimuth angle around Y
 * so shape morphs flow coherently around the core instead of collapsing inward.
 */
export function generateParticleShape(
  shape: ParticleShape,
  count: number,
  radius = 1.6
): Float32Array {
  const raw: Array<{ x: number; y: number; z: number; angle: number }> = [];
  for (let i = 0; i < count; i++) {
    const u = i / count;
    let x = 0;
    let y = 0;
    let z = 0;
    if (shape === 'sphere') {
      const phi = Math.acos(1 - 2 * ((i + 0.5) / count));
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      x = radius * Math.sin(phi) * Math.cos(theta);
      y = radius * Math.sin(phi) * Math.sin(theta);
      z = radius * Math.cos(phi);
    } else if (shape === 'torus') {
      const rings = 32;
      const segs = Math.max(1, Math.ceil(count / rings));
      const a = ((i % rings) / rings) * Math.PI * 2;
      const b = (Math.floor(i / rings) / segs) * Math.PI * 2;
      const major = radius * 0.82;
      const minor = radius * 0.34;
      x = (major + minor * Math.cos(a)) * Math.cos(b);
      y = minor * Math.sin(a);
      z = (major + minor * Math.cos(a)) * Math.sin(b);
    } else {
      const angle = u * Math.PI * 10;
      const strand = i % 2 === 0 ? 1 : -1;
      x = Math.cos(angle) * (radius * 0.58) * strand;
      y = (u - 0.5) * radius * 2.1;
      z = Math.sin(angle) * (radius * 0.58) * strand;
    }
    raw.push({ x, y, z, angle: Math.atan2(z, x) });
  }

  raw.sort((a, b) => a.angle - b.angle);

  const out = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    out[i * 3] = raw[i].x;
    out[i * 3 + 1] = raw[i].y;
    out[i * 3 + 2] = raw[i].z;
  }
  return out;
}
