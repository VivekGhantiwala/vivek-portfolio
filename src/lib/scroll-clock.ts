import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { prefersReducedMotion } from './env';

gsap.registerPlugin(ScrollTrigger);

export function initUnifiedScrollClock(): { lenis: Lenis | null; destroy: () => void } {
  if (prefersReducedMotion()) {
    return { lenis: null, destroy: () => {} };
  }

  const lenis = new Lenis({
    autoRaf: false, // GSAP owns the sole rAF loop
    lerp: 0.09,
    smoothWheel: true,
    syncTouch: false,
  });

  const onLenisScroll = () => ScrollTrigger.update();
  lenis.on('scroll', onLenisScroll);

  const tick = (timeSeconds: number) => {
    lenis.raf(timeSeconds * 1000);
  };
  gsap.ticker.add(tick);
  gsap.ticker.lagSmoothing(0);

  const mq =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)')
      : null;

  const destroy = () => {
    lenis.off('scroll', onLenisScroll);
    gsap.ticker.remove(tick);
    mq?.removeEventListener('change', onMotionChange);
    lenis.destroy();
  };

  const onMotionChange = (e: MediaQueryListEvent) => {
    if (e.matches) destroy();
  };
  mq?.addEventListener('change', onMotionChange);

  if (document.fonts?.ready) {
    document.fonts.ready.then(() => ScrollTrigger.refresh());
  }

  return { lenis, destroy };
}
