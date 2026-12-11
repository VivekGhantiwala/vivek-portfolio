import { clampDelta } from './motion-math';
import { createViewportObserver, prefersReducedMotion } from './env';

export interface ViewportLoopOptions {
  target: Element;
  onFrame: (dtSeconds: number) => void;
  onStaticRender?: () => void;
  onError?: (err: unknown) => void;
  respectReducedMotion?: boolean;
}

export interface ViewportLoopHandle {
  isRunning: () => boolean;
  isReducedMotion: () => boolean;
  triggerStaticRender: (force?: boolean) => void;
  destroy: () => void;
}

export function createViewportLoop(opts: ViewportLoopOptions): ViewportLoopHandle {
  const respectRM = opts.respectReducedMotion ?? true;
  const mq =
    respectRM && typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)')
      : null;

  let inView = false;
  let raf = 0;
  let disposed = false;
  let failed = false; // Terminal by design after MAX_CONSECUTIVE_ERRORS; scenes swap to fallback via onError
  let consecutiveErrors = 0;
  let lastTime = 0;

  const MAX_CONSECUTIVE_ERRORS = 3;
  const isReduced = () => respectRM && (mq ? mq.matches : prefersReducedMotion());
  const shouldRun = () => !disposed && !failed && inView && !document.hidden && !isReduced();

  function tick(now: number) {
    raf = 0; // Cleared before running onFrame so thrown errors leave the loop restartable
    if (!shouldRun()) return;
    const dt = lastTime === 0 ? 0 : clampDelta((now - lastTime) / 1000);
    lastTime = now;
    try {
      opts.onFrame(dt);
      consecutiveErrors = 0;
    } catch (err) {
      consecutiveErrors++;
      if (consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) {
        failed = true;
        if (opts.onError) opts.onError(err);
        else console.error(err);
      } else {
        throw err;
      }
    } finally {
      if (shouldRun()) {
        raf = requestAnimationFrame(tick);
      }
    }
  }

  function start() {
    if (raf || !shouldRun()) return;
    lastTime = 0; // Seed from first rAF timestamp to avoid negative dt
    raf = requestAnimationFrame(tick);
  }

  function stop() {
    if (!raf) return;
    cancelAnimationFrame(raf);
    raf = 0;
  }

  function syncLoopState() {
    if (disposed) return;
    if (shouldRun()) {
      start();
    } else {
      stop();
      if (inView && !document.hidden && isReduced()) {
        opts.onStaticRender?.();
      }
    }
  }

  const disposeObserver = createViewportObserver(opts.target, (visible) => {
    inView = visible;
    syncLoopState();
  });

  document.addEventListener('visibilitychange', syncLoopState);
  mq?.addEventListener('change', syncLoopState);

  return {
    isRunning: () => raf !== 0,
    isReducedMotion: () => isReduced(),
    triggerStaticRender: (force = false) => {
      if (raf !== 0 || disposed || failed || document.hidden) return;
      if (force || inView) {
        opts.onStaticRender?.();
      }
    },
    destroy: () => {
      if (disposed) return;
      disposed = true;
      stop();
      disposeObserver();
      document.removeEventListener('visibilitychange', syncLoopState);
      mq?.removeEventListener('change', syncLoopState);
    },
  };
}
