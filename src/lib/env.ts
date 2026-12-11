export function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export function createViewportObserver(
  el: Element,
  onVisibilityChange: (visible: boolean) => void
): () => void {
  const observer = new IntersectionObserver(
    (entries) => {
      const last = entries[entries.length - 1];
      if (last) onVisibilityChange(last.isIntersecting);
    },
    { rootMargin: '120px 0px' }
  );
  observer.observe(el);
  return () => observer.disconnect();
}
