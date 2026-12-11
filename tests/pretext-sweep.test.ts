import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { prepareWithSegments } from '@chenglou/pretext';
import { computeBioNeededHeight } from '../src/interactions/pretext-bio';

const BIO_COPY =
  'Vivek Ghantiwala is a BCA graduate pursuing an M.Sc in Data Science and AI in Surat, focused on turning fragile AI prototypes into inspectable systems. His recent engineering spans DataPilot-AI for local-first AutoML and SHAP attribution, AlphaSentry for quantitative market research, and a unified local LLM router with automated health probing.';

describe('pretext bio 320px 3x3 orb sweep', () => {
  beforeEach(() => {
    // Deterministic Canvas 2D measureText stub for jsdom so @chenglou/pretext segments real lines
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
      () =>
        ({
          font: '',
          measureText: (txt: string) => ({ width: txt.length * 9.2 }),
        }) as unknown as CanvasRenderingContext2D
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('consumes 100% of bio text across a dense 25x25 orb sweep at 320px, 480px, and 768px and wraps tighter at 320px than 768px', () => {
    const prepared = prepareWithSegments(BIO_COPY, "400 17px 'Schibsted Grotesk', sans-serif");
    const maxHeights: Record<number, number> = {};

    for (const width of [320, 480, 768]) {
      let maxH = 0;
      for (let ix = 0; ix < 25; ix++) {
        const xf = 0.15 + (ix / 24) * 0.7;
        for (let iy = 0; iy < 25; iy++) {
          const yf = 0.18 + (iy / 24) * 0.64;
          const { height, leftover } = computeBioNeededHeight(prepared, width, xf, yf);
          maxH = Math.max(maxH, height);
          expect(leftover).toBeNull();
        }
      }
      maxHeights[width] = maxH;
    }

    // Proves real wrapping occurred (not vacuous zero-width measurement)
    expect(maxHeights[320]).toBeGreaterThan(maxHeights[768]);
    expect(maxHeights[480]).toBeGreaterThan(maxHeights[768]);
  });
});
