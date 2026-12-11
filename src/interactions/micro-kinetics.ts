import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';
import type Lenis from 'lenis';
import { computeVelocitySkew } from '../lib/motion-math';
import { prefersReducedMotion } from '../lib/env';

gsap.registerPlugin(SplitText);

export function mountMicroKinetics(lenis: Lenis | null): () => void {
  const cleanups: Array<() => void> = [];
  if (prefersReducedMotion()) return () => {};

  const heroTitle = document.querySelector<HTMLElement>('.hero-title');
  const disp = document.querySelector<SVGFEDisplacementMapElement>('#kinetic-warp feDisplacementMap');

  if (heroTitle) {
    const split = SplitText.create(heroTitle, { type: 'lines', mask: 'lines' });
    gsap.from(split.lines, {
      yPercent: 105,
      opacity: 0,
      duration: 0.78,
      stagger: 0.08,
      ease: 'power3.out',
      clearProps: 'transform,opacity',
    });
    cleanups.push(() => split.revert());

    // Pointer-velocity feDisplacementMap with automatic 3-frame >20ms budget kill-switch
    if (disp && window.innerWidth >= 768) {
      let lastX = 0;
      let lastTs = performance.now();
      let slowFrames = 0;
      let killed = false;
      let timer = 0;

      const onMove = (e: PointerEvent) => {
        if (killed) return;
        const now = performance.now();
        const frameGap = now - lastTs;
        if (frameGap > 20 && frameGap < 150) {
          slowFrames++;
          if (slowFrames >= 3) {
            killed = true;
            disp.scale.baseVal = 0;
            heroTitle.classList.remove('warp-active');
            return;
          }
        } else {
          slowFrames = 0;
        }
        const vx = Math.abs(e.clientX - lastX);
        lastX = e.clientX;
        lastTs = now;
        const nextScale = Math.min(24, vx * 0.45);
        if (nextScale > 1.5) {
          heroTitle.classList.add('warp-active');
          disp.scale.baseVal = nextScale;
          clearTimeout(timer);
          timer = window.setTimeout(() => {
            disp.scale.baseVal = 0;
            heroTitle.classList.remove('warp-active');
          }, 120);
        }
      };

      window.addEventListener('pointermove', onMove, { passive: true });
      cleanups.push(() => {
        clearTimeout(timer);
        window.removeEventListener('pointermove', onMove);
        heroTitle.classList.remove('warp-active');
      });
    }
  }

  // Magnetic CTA buttons
  for (const btn of Array.from(document.querySelectorAll<HTMLElement>('[data-magnetic]'))) {
    const onMove = (e: PointerEvent) => {
      const r = btn.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width / 2)) * 0.24;
      const dy = (e.clientY - (r.top + r.height / 2)) * 0.24;
      btn.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
    };
    const onLeave = () => {
      btn.style.transform = 'translate3d(0,0,0)';
    };
    btn.addEventListener('pointermove', onMove, { passive: true });
    btn.addEventListener('pointerleave', onLeave);
    cleanups.push(() => {
      btn.removeEventListener('pointermove', onMove);
      btn.removeEventListener('pointerleave', onLeave);
    });
  }

  // Jelly-scroll velocity skew on archive rows driven by Lenis scroll delta
  const jellyRows = Array.from(document.querySelectorAll<HTMLElement>('.jelly-row'));
  if (lenis && jellyRows.length > 0) {
    let settleTimer = 0;
    const onScroll = (e: { velocity?: number }) => {
      const skew = computeVelocitySkew((e.velocity ?? 0) * 6, 4.5);
      for (const row of jellyRows) {
        row.style.transform = `skewY(${skew.toFixed(2)}deg)`;
      }
      clearTimeout(settleTimer);
      settleTimer = window.setTimeout(() => {
        for (const row of jellyRows) {
          row.style.transform = 'skewY(0deg)';
        }
      }, 95);
    };
    lenis.on('scroll', onScroll);
    cleanups.push(() => {
      clearTimeout(settleTimer);
      lenis.off('scroll', onScroll);
    });
  }

  return () => {
    for (const fn of cleanups) fn();
  };
}
