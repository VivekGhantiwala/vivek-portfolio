import { prepareWithSegments, layoutNextLine, type LayoutCursor } from '@chenglou/pretext';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { dampAlpha } from '../lib/motion-math';
import { createViewportLoop } from '../lib/viewport-loop';

export function computeBioNeededHeight(
  prepared: ReturnType<typeof prepareWithSegments>,
  w: number,
  cxFrac: number,
  cyFrac: number,
  lineHeight = 27,
  padX = 16
): { height: number; leftover: string | null } {
  const orbR = Math.min(62, w * 0.13);
  let estH = 300;
  let leftover: string | null = null;

  for (let pass = 0; pass < 2; pass++) {
    const cx = cxFrac * w;
    const cy = cyFrac * estH;
    let cursor: LayoutCursor | undefined = undefined;
    let y = 16;
    for (let guard = 0; guard < 120; guard++) {
      const dy = y + lineHeight * 0.5 - cy;
      let maxW = w - padX * 2;
      if (Math.abs(dy) < orbR + 14) {
        const halfChord = Math.sqrt(Math.max(0, (orbR + 14) ** 2 - dy ** 2));
        const leftSpace = cx - halfChord - padX;
        const rightSpace = w - padX - (cx + halfChord);
        if (leftSpace >= rightSpace && leftSpace > 90) maxW = leftSpace;
        else if (rightSpace > 90) maxW = rightSpace;
        else {
          y += lineHeight;
          continue;
        }
      }
      const line = layoutNextLine(prepared, maxW, cursor);
      if (!line) break;
      cursor = line.end;
      y += lineHeight;
    }
    estH = Math.max(240, Math.ceil(y + 24), Math.ceil(orbR * 2 + 64));
    const rem = cursor ? layoutNextLine(prepared, w - padX * 2, cursor) : null;
    leftover = rem ? rem.text : null;
  }
  return { height: estH, leftover };
}

export function mountPretextBio(canvas: HTMLCanvasElement, text: string): () => void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};

  const lineHeight = 27;
  const padX = 16;
  const styles = getComputedStyle(document.documentElement);
  const bodyFamily =
    styles.getPropertyValue('--font-body').trim() || "'Schibsted Grotesk', system-ui, sans-serif";
  const font = `400 17px ${bodyFamily}`;
  const inkColor = styles.getPropertyValue('--ink-dark').trim() || '#0E1013';
  const orbFill = styles.getPropertyValue('--obsidian').trim() || '#08090B';
  const orbStroke = styles.getPropertyValue('--signal-on-light').trim() || '#B8250E';

  let disposed = false;
  let prepared: ReturnType<typeof prepareWithSegments> | null = null;
  let loopHandle: ReturnType<typeof createViewportLoop> | null = null;
  let ro: ResizeObserver | null = null;
  let refreshRaf = 0;
  let moveRaf = 0;
  let pendingMove = false;

  let orbX = 0.72;
  let orbY = 0.45;
  let targetX = 0.72;
  let targetY = 0.45;
  let renderCount = 0;

  function applyCanvasHeight(w: number) {
    if (!prepared) return;
    // Dense 9x9 orb sweep so worst-case edge split never overflows live rendering
    let needed = 240;
    for (let ix = 0; ix < 9; ix++) {
      const xf = 0.15 + (ix / 8) * 0.7;
      for (let iy = 0; iy < 9; iy++) {
        const yf = 0.18 + (iy / 8) * 0.64;
        const res = computeBioNeededHeight(prepared, w, xf, yf, lineHeight, padX);
        needed = Math.max(needed, res.height);
      }
    }
    const prev = parseFloat(canvas.style.height || '0');
    if (Math.abs(needed - prev) > 4) {
      canvas.style.height = `${needed}px`;
      if (!refreshRaf) {
        refreshRaf = requestAnimationFrame(() => {
          refreshRaf = 0;
          if (!disposed) ScrollTrigger.refresh();
        });
      }
    }
  }

  function renderFrame(dt: number) {
    if (disposed || !prepared) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, canvas.clientWidth);
    const h = Math.max(1, canvas.clientHeight);
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx!.clearRect(0, 0, w, h);

    if (loopHandle?.isReducedMotion()) {
      orbX = targetX;
      orbY = targetY;
    } else {
      const alpha = dampAlpha(8, dt);
      orbX += (targetX - orbX) * alpha;
      orbY += (targetY - orbY) * alpha;
    }

    const cx = orbX * w;
    const cy = orbY * h;
    const orbR = Math.min(62, w * 0.13);

    ctx!.beginPath();
    ctx!.arc(cx, cy, orbR, 0, Math.PI * 2);
    ctx!.fillStyle = orbFill;
    ctx!.fill();
    ctx!.strokeStyle = orbStroke;
    ctx!.lineWidth = 2;
    ctx!.stroke();

    ctx!.font = font;
    ctx!.fillStyle = inkColor;
    ctx!.textBaseline = 'top';
    let cursor: LayoutCursor | undefined = undefined;
    let y = 16;

    while (y + lineHeight < h - 4) {
      const dy = y + lineHeight * 0.5 - cy;
      let xStart = padX;
      let maxW = w - padX * 2;
      if (Math.abs(dy) < orbR + 14) {
        const halfChord = Math.sqrt(Math.max(0, (orbR + 14) ** 2 - dy ** 2));
        const leftSpace = cx - halfChord - padX;
        const rightSpace = w - padX - (cx + halfChord);
        if (leftSpace >= rightSpace && leftSpace > 90) {
          maxW = leftSpace;
        } else if (rightSpace > 90) {
          xStart = cx + halfChord;
          maxW = rightSpace;
        } else {
          y += lineHeight;
          continue;
        }
      }
      const line = layoutNextLine(prepared, maxW, cursor);
      if (!line) break;
      ctx!.fillText(line.text, xStart, y);
      cursor = line.end;
      y += lineHeight;
    }

    if (cursor) {
      const remaining = layoutNextLine(prepared, w - padX * 2, cursor);
      canvas.dataset.overflow = remaining ? '1' : '0';
      if (import.meta.env.DEV && remaining) {
        console.warn('[pretext-bio] Bio text exceeded canvas height:', remaining.text);
      }
    } else {
      canvas.dataset.overflow = '0';
    }
    canvas.dataset.renderCount = String(++renderCount);
  }

  const onMove = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    targetX = Math.max(0.15, Math.min(0.85, (e.clientX - r.left) / Math.max(1, r.width)));
    targetY = Math.max(0.18, Math.min(0.82, (e.clientY - r.top) / Math.max(1, r.height)));
    if (loopHandle && !loopHandle.isRunning() && !pendingMove) {
      pendingMove = true;
      moveRaf = requestAnimationFrame(() => {
        pendingMove = false;
        moveRaf = 0;
        if (!disposed) loopHandle?.triggerStaticRender(true);
      });
    }
  };
  const onLeave = () => {
    targetX = 0.72;
    targetY = 0.45;
    if (loopHandle && !loopHandle.isRunning()) loopHandle.triggerStaticRender(true);
  };

  (async () => {
    try {
      await document.fonts.load(font, text);
      await document.fonts.ready;
      if (disposed) return;

      prepared = prepareWithSegments(text, font);
      applyCanvasHeight(Math.max(1, canvas.clientWidth));

      canvas.addEventListener('pointermove', onMove, { passive: true });
      canvas.addEventListener('pointerleave', onLeave);

      loopHandle = createViewportLoop({
        target: canvas,
        onFrame: (dt) => renderFrame(dt),
        onStaticRender: () => renderFrame(0),
        onError: () => {
          canvas.style.display = 'none';
          const fallback = document.getElementById('bio-fallback-copy');
          if (fallback) fallback.classList.remove('sr-desktop-only');
        },
      });

      ro = new ResizeObserver(() => {
        if (disposed || !loopHandle) return;
        applyCanvasHeight(Math.max(1, canvas.clientWidth));
        loopHandle.triggerStaticRender();
      });
      ro.observe(canvas);
      renderFrame(0);
    } catch {
      canvas.style.display = 'none';
      const fallback = document.getElementById('bio-fallback-copy');
      if (fallback) fallback.classList.remove('sr-desktop-only');
    }
  })();

  return () => {
    disposed = true;
    if (refreshRaf) cancelAnimationFrame(refreshRaf);
    if (moveRaf) cancelAnimationFrame(moveRaf);
    loopHandle?.destroy();
    ro?.disconnect();
    canvas.removeEventListener('pointermove', onMove);
    canvas.removeEventListener('pointerleave', onLeave);
  };
}
