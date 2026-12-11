import { prefersReducedMotion } from '../lib/env';

export function mountIoTMesh(gridEl: HTMLElement, readoutEl: HTMLElement): () => void {
  const cols = 12;
  const rows = 5;
  const dots: HTMLElement[] = [];

  for (let i = 0; i < cols * rows; i++) {
    const dot = document.createElement('span');
    dot.className = 'iot-dot';
    gridEl.appendChild(dot);
    dots.push(dot);
  }

  const onMove = (e: PointerEvent) => {
    if (prefersReducedMotion()) return;
    const rect = gridEl.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const normDist = Math.round((px / Math.max(1, rect.width)) * 220 + 18);
    readoutEl.textContent = `TRIG:D9 ECHO:D10 · ${String(normDist).padStart(3, '0')} CM`;

    for (let i = 0; i < dots.length; i++) {
      const c = i % cols;
      const r = Math.floor(i / cols);
      const dx = ((c + 0.5) / cols) * rect.width - px;
      const dy = ((r + 0.5) / rows) * rect.height - py;
      const dist = Math.hypot(dx, dy);
      if (dist < 72 && dist > 1) {
        const push = (1 - dist / 72) * 14;
        dots[i].style.transform = `translate3d(${((dx / dist) * push).toFixed(1)}px, ${((dy / dist) * push).toFixed(1)}px, 0)`;
        dots[i].style.backgroundColor = '#EE4A32';
      } else {
        dots[i].style.transform = 'translate3d(0,0,0)';
        dots[i].style.backgroundColor = '';
      }
    }
  };

  const onLeave = () => {
    readoutEl.textContent = 'TRIG:D9 ECHO:D10 · 042 CM';
    for (const d of dots) {
      d.style.transform = 'translate3d(0,0,0)';
      d.style.backgroundColor = '';
    }
  };

  gridEl.addEventListener('pointermove', onMove, { passive: true });
  gridEl.addEventListener('pointerleave', onLeave);

  return () => {
    gridEl.removeEventListener('pointermove', onMove);
    gridEl.removeEventListener('pointerleave', onLeave);
  };
}
