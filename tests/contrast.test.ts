import { describe, it, expect } from 'vitest';
import { contrastRatio } from '../src/lib/contrast';

describe('WCAG AA palette contrast', () => {
  it('light titanium band tokens pass WCAG AA (>= 4.5:1)', () => {
    expect(contrastRatio('#0E1013', '#ECEEF1')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#454A54', '#ECEEF1')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#BA2612', '#ECEEF1')).toBeGreaterThanOrEqual(4.5);
  });

  it('dark obsidian band tokens pass WCAG AA (>= 4.5:1)', () => {
    expect(contrastRatio('#EEF0F3', '#0D0E10')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#A6ACB8', '#0D0E10')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#EE4A32', '#0D0E10')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#8C93A3', '#0D0E10')).toBeGreaterThanOrEqual(4.5);
  });
});
