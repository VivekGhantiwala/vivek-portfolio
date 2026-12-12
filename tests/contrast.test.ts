import { describe, it, expect } from 'vitest';
import { contrastRatio } from '../src/lib/contrast';

describe('WCAG AA palette contrast', () => {
  it('warm alabaster band tokens pass WCAG AA (>= 4.5:1)', () => {
    expect(contrastRatio('#0E1013', '#F2EFE9')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#464952', '#F2EFE9')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#B8250E', '#F2EFE9')).toBeGreaterThanOrEqual(4.5);
  });

  it('obsidian dark band tokens pass WCAG AA (>= 4.5:1)', () => {
    expect(contrastRatio('#F2EFE9', '#08090B')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#B4B8C4', '#08090B')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#8C93A3', '#08090B')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#FF5436', '#08090B')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#FF5436', '#101216')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#2FD18A', '#101216')).toBeGreaterThanOrEqual(4.5);
  });
});
