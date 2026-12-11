import { describe, it, expect, vi, afterEach } from 'vitest';
import { PROJECTS } from '../src/data/projects';
import { prefersReducedMotion, createViewportObserver } from '../src/lib/env';

describe('projects & env helpers', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('leads with primary AI/ML projects and frames OWASP/llm-router honestly', () => {
    expect(PROJECTS[0].id).toBe('datapilot-ai');
    expect(PROJECTS[1].id).toBe('alphasentry');
    expect(PROJECTS[2].id).toBe('llm-router');
    expect(PROJECTS[2].visibleBadge).toContain('LOCAL');

    const owasp = PROJECTS.find((p) => p.id === 'owasp-oss');
    expect(owasp).toBeDefined();
    expect(owasp!.approach.toLowerCase()).toContain('fork');

    for (const p of PROJECTS) {
      expect(p.problem.length).toBeGreaterThan(15);
      expect(p.approach.length).toBeGreaterThan(15);
      expect(p.tradeoff.length).toBeGreaterThan(15);
      expect(p.implementedStatus.length).toBeGreaterThan(5);
      expect(p.stack.length).toBeGreaterThan(0);
    }
  });

  it('prefersReducedMotion reads matchMedia safely', () => {
    vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: true })));
    expect(prefersReducedMotion()).toBe(true);
    vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: false })));
    expect(prefersReducedMotion()).toBe(false);
  });

  it('createViewportObserver passes only the last entry per batch', () => {
    const cb = vi.fn();
    let trigger!: (entries: Partial<IntersectionObserverEntry>[]) => void;
    class MockIO {
      constructor(fn: typeof trigger) {
        trigger = fn;
      }
      observe() {}
      disconnect() {}
    }
    vi.stubGlobal('IntersectionObserver', MockIO);
    const el = document.createElement('div');
    const dispose = createViewportObserver(el, cb);
    trigger([{ isIntersecting: false }, { isIntersecting: true }]);
    expect(cb).toHaveBeenCalledTimes(1);
    expect(cb).toHaveBeenCalledWith(true);
    dispose();
  });
});
