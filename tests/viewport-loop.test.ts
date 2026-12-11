import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createViewportLoop } from '../src/lib/viewport-loop';

describe('createViewportLoop', () => {
  let ioCallback!: (entries: Partial<IntersectionObserverEntry>[]) => void;
  let ioDisconnected = false;
  let mqListeners: Array<(e: MediaQueryListEvent) => void> = [];
  let reduced = false;
  let docHidden = false;
  let nextRafId = 1;
  let nowMs = 1000;
  let rafQueue = new Map<number, FrameRequestCallback>();

  beforeEach(() => {
    reduced = false;
    docHidden = false;
    ioDisconnected = false;
    nextRafId = 1;
    nowMs = 1000;
    rafQueue.clear();
    mqListeners = [];

    class MockIntersectionObserver {
      constructor(cb: (entries: Partial<IntersectionObserverEntry>[]) => void) {
        ioCallback = cb;
      }
      observe() {}
      unobserve() {}
      takeRecords() {
        return [];
      }
      disconnect() {
        ioDisconnected = true;
      }
    }
    vi.stubGlobal('IntersectionObserver', MockIntersectionObserver);

    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({
        get matches() {
          return reduced;
        },
        addEventListener: (_: string, fn: (e: MediaQueryListEvent) => void) => mqListeners.push(fn),
        removeEventListener: (_: string, fn: (e: MediaQueryListEvent) => void) => {
          mqListeners = mqListeners.filter((f) => f !== fn);
        },
      }))
    );

    vi.stubGlobal(
      'requestAnimationFrame',
      vi.fn((cb: FrameRequestCallback) => {
        const id = nextRafId++;
        rafQueue.set(id, cb);
        return id;
      })
    );
    vi.stubGlobal(
      'cancelAnimationFrame',
      vi.fn((id: number) => {
        rafQueue.delete(id);
      })
    );
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => docHidden });
  });

  afterEach(() => {
    delete (document as unknown as Record<string, unknown>).hidden;
    vi.unstubAllGlobals();
  });

  function flushNextFrame(timestampMs: number) {
    const entries = Array.from(rafQueue.entries());
    if (!entries.length) throw new Error('No pending rAF');
    const [id, cb] = entries[0];
    rafQueue.delete(id);
    cb(timestampMs);
  }

  it('starts paused (inView=false) and never schedules duplicate rAFs across rapid triggers', () => {
    const onFrame = vi.fn();
    const el = document.createElement('div');
    const loop = createViewportLoop({ target: el, onFrame });

    expect(loop.isRunning()).toBe(false);
    expect(rafQueue.size).toBe(0);

    ioCallback([{ isIntersecting: true }]);
    ioCallback([{ isIntersecting: true }]);
    document.dispatchEvent(new Event('visibilitychange'));

    expect(loop.isRunning()).toBe(true);
    expect(rafQueue.size).toBe(1);

    // First tick seeds lastTime from rAF timestamp (dt = 0), second tick yields clamped dt
    flushNextFrame(nowMs);
    expect(onFrame).toHaveBeenLastCalledWith(0);
    flushNextFrame(nowMs + 16);
    expect(onFrame).toHaveBeenLastCalledWith(0.016);

    loop.destroy();
    expect(loop.isRunning()).toBe(false);
    expect(rafQueue.size).toBe(0);
  });

  it('pauses when tab is hidden and resumes when visible again', () => {
    const onFrame = vi.fn();
    const el = document.createElement('div');
    const loop = createViewportLoop({ target: el, onFrame });

    ioCallback([{ isIntersecting: true }]);
    expect(loop.isRunning()).toBe(true);
    expect(rafQueue.size).toBe(1);

    docHidden = true;
    document.dispatchEvent(new Event('visibilitychange'));
    expect(loop.isRunning()).toBe(false);
    expect(rafQueue.size).toBe(0);

    docHidden = false;
    document.dispatchEvent(new Event('visibilitychange'));
    expect(loop.isRunning()).toBe(true);
    expect(rafQueue.size).toBe(1);

    loop.destroy();
  });

  it('keeps loop restartable after transient throws, stops after 3 consecutive errors, and skips static render while running', () => {
    let shouldThrow = true;
    const onFrame = vi.fn(() => {
      if (shouldThrow) throw new Error('WebGL hiccup');
    });
    const onStaticRender = vi.fn();
    const onError = vi.fn();
    const el = document.createElement('div');
    const loop = createViewportLoop({ target: el, onFrame, onStaticRender, onError });

    ioCallback([{ isIntersecting: true }]);
    // triggerStaticRender(true) is a no-op while loop is actively running
    loop.triggerStaticRender(true);
    expect(onStaticRender).not.toHaveBeenCalled();

    // 1st transient error throws and still reschedules
    expect(() => flushNextFrame(1000)).toThrow('WebGL hiccup');
    expect(loop.isRunning()).toBe(true);
    expect(rafQueue.size).toBe(1);

    // Succeeding frame resets consecutive error counter
    shouldThrow = false;
    flushNextFrame(1016);
    expect(onFrame).toHaveBeenCalledTimes(2);
    expect(onError).not.toHaveBeenCalled();

    // 3 consecutive errors stop loop permanently and invoke onError instead of spinning at 60Hz
    shouldThrow = true;
    expect(() => flushNextFrame(1032)).toThrow('WebGL hiccup');
    expect(() => flushNextFrame(1048)).toThrow('WebGL hiccup');
    expect(() => flushNextFrame(1064)).not.toThrow(); // 3rd failure routed to onError cleanly
    expect(onError).toHaveBeenCalledTimes(1);
    expect(loop.isRunning()).toBe(false);
    expect(rafQueue.size).toBe(0);

    // Terminal failure: leaving & re-entering viewport does not restart loop
    ioCallback([{ isIntersecting: false }]);
    ioCallback([{ isIntersecting: true }]);
    expect(loop.isRunning()).toBe(false);
    expect(rafQueue.size).toBe(0);

    // Idempotent destroy
    loop.destroy();
    loop.destroy();
  });

  it('logs 3rd consecutive failure via console.error when no onError handler is supplied', () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const onFrame = vi.fn(() => {
      throw new Error('Unhandled scene error');
    });
    const el = document.createElement('div');
    const loop = createViewportLoop({ target: el, onFrame });

    ioCallback([{ isIntersecting: true }]);
    expect(() => flushNextFrame(1000)).toThrow('Unhandled scene error');
    expect(() => flushNextFrame(1016)).toThrow('Unhandled scene error');
    expect(() => flushNextFrame(1032)).not.toThrow();
    expect(errSpy).toHaveBeenCalledTimes(1);
    expect(loop.isRunning()).toBe(false);
    expect(rafQueue.size).toBe(0);

    errSpy.mockRestore();
    loop.destroy();
  });

  it('respectReducedMotion: false ignores OS reduced-motion setting', () => {
    reduced = true;
    const onFrame = vi.fn();
    const el = document.createElement('div');
    const loop = createViewportLoop({ target: el, onFrame, respectReducedMotion: false });

    expect(loop.isReducedMotion()).toBe(false);
    ioCallback([{ isIntersecting: true }]);
    expect(loop.isRunning()).toBe(true);
    expect(rafQueue.size).toBe(1);
    loop.destroy();
  });

  it('clamps dt to 1/30 after a long gap and returns 0 for negative delta', () => {
    const dts: number[] = [];
    const el = document.createElement('div');
    const loop = createViewportLoop({ target: el, onFrame: (dt) => dts.push(dt) });

    ioCallback([{ isIntersecting: true }]);
    flushNextFrame(1000);       // seeds lastTime = 1000 -> dt = 0
    flushNextFrame(990);        // negative delta -> dt = 0
    flushNextFrame(5000);       // huge jump -> clamped 1/30

    expect(dts[0]).toBe(0);
    expect(dts[1]).toBe(0);
    expect(dts[2]).toBeCloseTo(1 / 30, 5);
    loop.destroy();
  });

  it('starts in reduced-motion with onStaticRender once, toggles back on when reduced-motion turns off, and removes listeners on destroy', () => {
    reduced = true;
    const onFrame = vi.fn();
    const onStaticRender = vi.fn();
    const el = document.createElement('div');
    const loop = createViewportLoop({ target: el, onFrame, onStaticRender });

    ioCallback([{ isIntersecting: true }]);
    expect(loop.isRunning()).toBe(false);
    expect(rafQueue.size).toBe(0);
    expect(onStaticRender).toHaveBeenCalledTimes(1);

    // Toggle reduced motion OFF -> resumes live loop
    reduced = false;
    mqListeners.forEach((fn) => fn({ matches: false } as MediaQueryListEvent));
    expect(loop.isRunning()).toBe(true);
    expect(rafQueue.size).toBe(1);

    // Toggle reduced motion ON -> stops live loop, calls onStaticRender
    reduced = true;
    mqListeners.forEach((fn) => fn({ matches: true } as MediaQueryListEvent));
    expect(loop.isRunning()).toBe(false);
    expect(rafQueue.size).toBe(0);
    expect(onStaticRender).toHaveBeenCalledTimes(2);

    // Offscreen triggerStaticRender(false) is a no-op; triggerStaticRender(true) forces render
    ioCallback([{ isIntersecting: false }]);
    loop.triggerStaticRender();
    expect(onStaticRender).toHaveBeenCalledTimes(2);
    loop.triggerStaticRender(true);
    expect(onStaticRender).toHaveBeenCalledTimes(3);

    loop.destroy();
    expect(ioDisconnected).toBe(true);
    expect(mqListeners.length).toBe(0);
    // Later observer firing is a no-op
    ioCallback([{ isIntersecting: true }]);
    expect(loop.isRunning()).toBe(false);
    expect(rafQueue.size).toBe(0);
  });
});
