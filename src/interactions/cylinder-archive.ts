import { dampAlpha } from '../lib/motion-math';
import { createViewportLoop } from '../lib/viewport-loop';

export function mountCylinderArchive(
  viewport: HTMLElement,
  ring: HTMLElement,
  prevBtn: HTMLButtonElement,
  nextBtn: HTMLButtonElement
): () => void {
  const faces = Array.from(ring.querySelectorAll<HTMLElement>('.cylinder-face'));
  const stepDeg = 360 / Math.max(1, faces.length);
  const radius = Math.round(215 / Math.tan(Math.PI / Math.max(3, faces.length)));

  faces.forEach((face, idx) => {
    face.style.transform = `rotateY(${idx * stepDeg}deg) translateZ(${radius}px)`;
  });

  let angle = 0;
  let targetAngle = 0;
  let dragging = false;
  let lastX = 0;

  const applyTransform = () => {
    ring.style.transform = `translateZ(-${radius}px) rotateY(${angle.toFixed(2)}deg)`;
    faces.forEach((face, idx) => {
      const rel = (((idx * stepDeg + angle) % 360) + 540) % 360 - 180;
      const cos = Math.cos((rel * Math.PI) / 180);
      face.style.opacity = cos > 0.72 ? '1' : '0.42';
    });
  };

  const loop = createViewportLoop({
    target: viewport,
    onFrame: (dt) => {
      if (!dragging) {
        targetAngle -= 6 * dt;
      }
      const alpha = dampAlpha(8, dt);
      angle += (targetAngle - angle) * alpha;
      applyTransform();
    },
    onStaticRender: () => {
      angle = targetAngle;
      applyTransform();
    },
  });

  const onDown = (e: PointerEvent) => {
    dragging = true;
    lastX = e.clientX;
    viewport.style.cursor = 'grabbing';
  };
  const onMove = (e: PointerEvent) => {
    if (!dragging) return;
    targetAngle += (e.clientX - lastX) * 0.42;
    lastX = e.clientX;
    if (loop.isReducedMotion()) {
      angle = targetAngle;
      applyTransform();
    }
  };
  const onUp = () => {
    dragging = false;
    viewport.style.cursor = 'grab';
  };

  const onPrev = () => {
    targetAngle += stepDeg;
    if (loop.isReducedMotion()) loop.triggerStaticRender(true);
  };
  const onNext = () => {
    targetAngle -= stepDeg;
    if (loop.isReducedMotion()) loop.triggerStaticRender(true);
  };

  viewport.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
  prevBtn.addEventListener('click', onPrev);
  nextBtn.addEventListener('click', onNext);

  applyTransform();

  return () => {
    loop.destroy();
    viewport.removeEventListener('pointerdown', onDown);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onUp);
    prevBtn.removeEventListener('click', onPrev);
    nextBtn.removeEventListener('click', onNext);
  };
}
