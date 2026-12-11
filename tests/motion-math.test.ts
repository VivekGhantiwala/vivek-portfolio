import { describe, it, expect } from 'vitest';
import {
  damp,
  dampAlpha,
  clampDelta,
  computeVelocitySkew,
  shouldEnableHeavyWebGL,
  generateParticleShape,
} from '../src/lib/motion-math';

describe('motion-math', () => {
  it('damp converges toward target frame-rate independently', () => {
    const oneStep = damp(0, 100, 8, 1 / 30);
    const half1 = damp(0, 100, 8, 1 / 60);
    const twoSteps = damp(half1, 100, 8, 1 / 60);
    expect(Math.abs(oneStep - twoSteps)).toBeLessThan(0.001);
    expect(oneStep).toBeGreaterThan(0);
    expect(oneStep).toBeLessThan(100);
  });

  it('dampAlpha computes single-frame blend factor cleanly for 0 and negative dt', () => {
    expect(dampAlpha(8, 0)).toBe(0);
    expect(dampAlpha(8, -0.5)).toBe(0);
    expect(dampAlpha(8, 1 / 60)).toBeGreaterThan(0);
    expect(dampAlpha(8, 1 / 60)).toBeLessThan(1);
  });

  it('clampDelta caps resumed-tab spikes and clamps negative values to 0', () => {
    expect(clampDelta(2.5)).toBeCloseTo(1 / 30, 5);
    expect(clampDelta(0.008)).toBeCloseTo(0.008, 5);
    expect(clampDelta(0)).toBe(0);
    expect(clampDelta(-0.25)).toBe(0);
  });

  it('generateParticleShape returns finite Float32Array coordinates for sphere, torus, helix', () => {
    for (const shape of ['sphere', 'torus', 'helix'] as const) {
      const buf = generateParticleShape(shape, 120, 1.5);
      expect(buf).toBeInstanceOf(Float32Array);
      expect(buf.length).toBe(360);
      expect(buf.every((n) => Number.isFinite(n))).toBe(true);
    }
  });

  it('computeVelocitySkew clamps skewY to [-6, 6] deg', () => {
    expect(computeVelocitySkew(500)).toBe(6);
    expect(computeVelocitySkew(-500)).toBe(-6);
    expect(computeVelocitySkew(0)).toBe(0);
  });

  it('shouldEnableHeavyWebGL disables WebGL on mobile, low-core, reduced-motion, or missing WebGL', () => {
    expect(shouldEnableHeavyWebGL({ width: 1440, reducedMotion: false, cores: 8, hasWebGL: true })).toBe(true);
    expect(shouldEnableHeavyWebGL({ width: 390, reducedMotion: false, cores: 8, hasWebGL: true })).toBe(false);
    expect(shouldEnableHeavyWebGL({ width: 1440, reducedMotion: true, cores: 8, hasWebGL: true })).toBe(false);
    expect(shouldEnableHeavyWebGL({ width: 1440, reducedMotion: false, cores: 2, hasWebGL: true })).toBe(false);
    expect(shouldEnableHeavyWebGL({ width: 1440, reducedMotion: false, cores: 8, hasWebGL: false })).toBe(false);
  });
});
