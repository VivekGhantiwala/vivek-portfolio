export function mountXRayLoupe(box: HTMLElement, toggleBtn: HTMLButtonElement): () => void {
  let fullInspect = false;

  const onMove = (e: PointerEvent) => {
    if (fullInspect) return;
    const r = box.getBoundingClientRect();
    box.style.setProperty('--lx', `${e.clientX - r.left}px`);
    box.style.setProperty('--ly', `${e.clientY - r.top}px`);
    box.classList.add('loupe-open');
  };

  const onLeave = () => {
    if (!fullInspect) box.classList.remove('loupe-open');
  };

  const onToggle = () => {
    fullInspect = !fullInspect;
    toggleBtn.setAttribute('aria-pressed', String(fullInspect));
    toggleBtn.textContent = fullInspect ? 'X-Ray Locked: ON' : 'Toggle Full X-Ray';
    box.classList.toggle('xray-full', fullInspect);
    if (!fullInspect) box.classList.remove('loupe-open');
  };

  box.addEventListener('pointermove', onMove, { passive: true });
  box.addEventListener('pointerleave', onLeave);
  toggleBtn.addEventListener('click', onToggle);

  return () => {
    box.removeEventListener('pointermove', onMove);
    box.removeEventListener('pointerleave', onLeave);
    toggleBtn.removeEventListener('click', onToggle);
  };
}
