type RegimeKey = 'trend' | 'revert' | 'shock';

const SERIES_BY_REGIME: Record<RegimeKey, number[]> = {
  trend: [100, 102, 101, 104, 107, 109, 108, 112, 116, 118, 121, 125, 124, 129, 134, 137, 142, 146],
  revert: [110, 115, 119, 114, 108, 104, 107, 113, 117, 112, 107, 105, 109, 114, 111, 108, 110, 112],
  shock: [120, 121, 122, 118, 102, 95, 99, 103, 98, 106, 112, 115, 111, 117, 120, 118, 123, 126],
};

export function mountAlphaSentryPlot(
  canvas: HTMLCanvasElement,
  readoutEl: HTMLElement,
  onRegimeChange?: (regime: RegimeKey) => void
): () => void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};

  let activeRegime: RegimeKey = 'trend';
  let hoverIdx = -1;

  function draw() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(200, canvas.clientWidth);
    const h = Math.max(180, canvas.clientHeight);
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx!.clearRect(0, 0, w, h);

    const data = SERIES_BY_REGIME[activeRegime];
    const minVal = Math.min(...data) - 10;
    const maxVal = Math.max(...data) + 12;
    const padX = 20;
    const padY = 22;
    const plotW = w - padX * 2;
    const plotH = h - padY * 2;

    const toX = (i: number) => padX + (i / (data.length - 1)) * plotW;
    const toY = (v: number) => padY + (1 - (v - minVal) / (maxVal - minVal)) * plotH;

    // Subtle grid lines
    ctx!.strokeStyle = 'rgba(242, 239, 233, 0.08)';
    ctx!.lineWidth = 1;
    for (let g = 0; g <= 3; g++) {
      const gy = padY + (g / 3) * plotH;
      ctx!.beginPath();
      ctx!.moveTo(padX, gy);
      ctx!.lineTo(w - padX, gy);
      ctx!.stroke();
    }

    // Synthetic forecast band on final 5 bars
    const split = data.length - 6;
    ctx!.beginPath();
    for (let i = split; i < data.length; i++) {
      const spread = (i - split) * 2.1;
      const x = toX(i);
      const y = toY(data[i] + spread);
      if (i === split) ctx!.moveTo(x, y);
      else ctx!.lineTo(x, y);
    }
    for (let i = data.length - 1; i >= split; i--) {
      const spread = (i - split) * 2.1;
      ctx!.lineTo(toX(i), toY(data[i] - spread));
    }
    ctx!.closePath();
    ctx!.fillStyle = 'rgba(255, 84, 54, 0.18)';
    ctx!.fill();

    // Actual + forecast line
    ctx!.beginPath();
    data.forEach((v, i) => {
      const x = toX(i);
      const y = toY(v);
      if (i === 0) ctx!.moveTo(x, y);
      else ctx!.lineTo(x, y);
    });
    ctx!.strokeStyle = '#F2EFE9';
    ctx!.lineWidth = 2;
    ctx!.stroke();

    // Forecast threshold vertical line
    const splitX = toX(split);
    ctx!.strokeStyle = 'rgba(255, 84, 54, 0.55)';
    ctx!.setLineDash([4, 4]);
    ctx!.beginPath();
    ctx!.moveTo(splitX, padY);
    ctx!.lineTo(splitX, h - padY);
    ctx!.stroke();
    ctx!.setLineDash([]);

    // Active crosshair
    const idx = hoverIdx >= 0 ? hoverIdx : data.length - 1;
    const cx = toX(idx);
    const cy = toY(data[idx]);
    ctx!.strokeStyle = 'rgba(242, 239, 233, 0.32)';
    ctx!.beginPath();
    ctx!.moveTo(cx, padY);
    ctx!.lineTo(cx, h - padY);
    ctx!.stroke();

    ctx!.beginPath();
    ctx!.arc(cx, cy, 4.5, 0, Math.PI * 2);
    ctx!.fillStyle = idx >= split ? '#FF5436' : '#2FD18A';
    ctx!.fill();

    const kind = idx >= split ? 'SYNTHETIC BAND' : 'HISTORICAL BAR';
    readoutEl.textContent = `BAR ${String(idx + 1).padStart(2, '0')} · ${kind} · IDX ${data[idx].toFixed(1)}`;
  }

  const onMove = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    const frac = Math.max(0, Math.min(1, (e.clientX - r.left - 20) / Math.max(1, r.width - 40)));
    hoverIdx = Math.round(frac * (SERIES_BY_REGIME[activeRegime].length - 1));
    draw();
  };
  const onLeave = () => {
    hoverIdx = -1;
    draw();
  };

  const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-regime]'));
  const listeners: Array<() => void> = [];
  buttons.forEach((btn) => {
    const onClick = () => {
      activeRegime = (btn.dataset.regime as RegimeKey) || 'trend';
      buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      onRegimeChange?.(activeRegime);
      draw();
    };
    btn.addEventListener('click', onClick);
    listeners.push(() => btn.removeEventListener('click', onClick));
  });

  const ro = new ResizeObserver(draw);
  ro.observe(canvas);
  canvas.addEventListener('pointermove', onMove, { passive: true });
  canvas.addEventListener('pointerleave', onLeave);
  draw();

  return () => {
    ro.disconnect();
    canvas.removeEventListener('pointermove', onMove);
    canvas.removeEventListener('pointerleave', onLeave);
    listeners.forEach((fn) => fn());
  };
}
