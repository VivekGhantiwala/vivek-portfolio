import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const mockRender = vi.fn();
const mockSetSize = vi.fn();
const mockSetPixelRatio = vi.fn();
const mockForceContextLoss = vi.fn();
const mockDispose = vi.fn();

vi.mock('three', () => {
  class WebGLRenderer {
    domElement = document.createElement('canvas');
    setPixelRatio = mockSetPixelRatio;
    setSize = mockSetSize;
    render = mockRender;
    forceContextLoss = mockForceContextLoss;
    dispose = mockDispose;
  }
  class Scene {
    add() {}
  }
  class PerspectiveCamera {
    aspect = 1;
    position = { z: 0 };
    updateProjectionMatrix() {}
  }
  class BufferGeometry {
    setAttribute() {}
    dispose() {}
  }
  class BufferAttribute {}
  class PointsMaterial {
    dispose() {}
  }
  class Points {
    rotation = { x: 0, y: 0, z: 0 };
  }
  return {
    WebGLRenderer,
    Scene,
    PerspectiveCamera,
    BufferGeometry,
    BufferAttribute,
    PointsMaterial,
    Points,
  };
});

import { mountHeroCloud } from '../src/scenes/hero-cloud';

describe('hero-cloud terminal error fallback', () => {
  let ioCallback!: (entries: Partial<IntersectionObserverEntry>[]) => void;
  let rafQueue = new Map<number, FrameRequestCallback>();
  let nextRafId = 1;

  beforeEach(() => {
    mockRender.mockReset();
    mockForceContextLoss.mockReset();
    mockDispose.mockReset();
    rafQueue.clear();
    nextRafId = 1;

    class MockIO {
      constructor(cb: typeof ioCallback) {
        ioCallback = cb;
      }
      observe() {}
      disconnect() {}
    }
    class MockRO {
      observe() {}
      disconnect() {}
    }
    vi.stubGlobal('IntersectionObserver', MockIO);
    vi.stubGlobal('ResizeObserver', MockRO);
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
    );
    vi.stubGlobal(
      'requestAnimationFrame',
      vi.fn((cb: FrameRequestCallback) => {
        const id = nextRafId++;
        rafQueue.set(id, cb);
        return id;
      })
    );
    vi.stubGlobal('cancelAnimationFrame', vi.fn((id: number) => rafQueue.delete(id)));
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
  });

  afterEach(() => {
    delete (document as unknown as Record<string, unknown>).hidden;
    vi.unstubAllGlobals();
  });

  function flushNextFrame(ts: number) {
    const entries = Array.from(rafQueue.entries());
    const [id, cb] = entries[0];
    rafQueue.delete(id);
    cb(ts);
  }

  it('restores poster, removes canvas, and stops rendering after 3 consecutive render throws', () => {
    const container = document.createElement('div');
    const fallback = document.createElement('div');
    fallback.setAttribute('data-webgl-fallback', '');
    container.appendChild(fallback);

    // Mount succeeds (1st render), subsequent frame renders throw
    let calls = 0;
    mockRender.mockImplementation(() => {
      calls++;
      if (calls > 1) throw new Error('Simulated GPU loss');
    });

    const handle = mountHeroCloud(container);
    expect(fallback.style.display).toBe('none');
    expect(container.querySelector('canvas')).not.toBeNull();

    ioCallback([{ isIntersecting: true }]);
    expect(() => flushNextFrame(1000)).toThrow('Simulated GPU loss'); // fail #1
    expect(() => flushNextFrame(1016)).toThrow('Simulated GPU loss'); // fail #2
    expect(() => flushNextFrame(1032)).not.toThrow(); // fail #3 -> onError -> destroy()

    expect(fallback.style.display).toBe('');
    expect(container.querySelector('canvas')).toBeNull();
    expect(rafQueue.size).toBe(0);
    expect(mockForceContextLoss).toHaveBeenCalledTimes(1);
    expect(mockDispose).toHaveBeenCalledTimes(1);

    // Assert behavior: zero additional render calls after terminal failure across re-entry/extra ticks
    const countAfterFailure = mockRender.mock.calls.length;
    ioCallback([{ isIntersecting: false }]);
    ioCallback([{ isIntersecting: true }]);
    expect(rafQueue.size).toBe(0);
    expect(mockRender.mock.calls.length).toBe(countAfterFailure);

    handle.destroy(); // Idempotent after onError teardown
    expect(mockDispose).toHaveBeenCalledTimes(1);
  });
});
