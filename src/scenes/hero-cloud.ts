import * as THREE from 'three';
import { dampAlpha, generateParticleShape, type ParticleShape } from '../lib/motion-math';
import { createViewportLoop } from '../lib/viewport-loop';

export function mountHeroCloud(container: HTMLElement) {
  const fallback = container.querySelector<HTMLElement>('[data-webgl-fallback]');
  const count = 900;
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: 'default',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(Math.max(1, container.clientWidth), Math.max(1, container.clientHeight), false);
  renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;';

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(
    42,
    Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
    0.1,
    50
  );
  camera.position.z = 5.8;

  const currentPos = generateParticleShape('sphere', count, 1.75);
  let targetPos: Float32Array<ArrayBufferLike> = currentPos.slice();
  let converged = true;
  let destroyed = false;

  const geometry = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(currentPos, 3);
  geometry.setAttribute('position', posAttr);

  const material = new THREE.PointsMaterial({
    color: 0xee4a32,
    size: 0.036,
    transparent: true,
    opacity: 0.9,
  });
  const points = new THREE.Points(geometry, material);
  scene.add(points);

  // Render first frame BEFORE hiding poster fallback so there is never a blank flash
  container.appendChild(renderer.domElement);
  renderer.render(scene, camera);
  if (fallback) fallback.style.display = 'none';

  let px = 0;
  let py = 0;
  let rx = 0;
  let ry = 0;

  const onPointerMove = (e: PointerEvent) => {
    const r = container.getBoundingClientRect();
    px = ((e.clientX - r.left) / Math.max(1, r.width) - 0.5) * 0.45;
    py = ((e.clientY - r.top) / Math.max(1, r.height) - 0.5) * 0.35;
  };
  const onPointerLeave = () => {
    px = 0;
    py = 0;
  };
  container.addEventListener('pointermove', onPointerMove, { passive: true });
  container.addEventListener('pointerleave', onPointerLeave);

  const loop = createViewportLoop({
    target: container,
    onFrame: (dt) => {
      if (!converged) {
        const blend = dampAlpha(5.5, dt);
        let maxDiff = 0;
        for (let i = 0; i < currentPos.length; i++) {
          const diff = targetPos[i] - currentPos[i];
          currentPos[i] += diff * blend;
          const abs = diff < 0 ? -diff : diff;
          if (abs > maxDiff) maxDiff = abs;
        }
        posAttr.needsUpdate = true;
        if (maxDiff < 1e-4) converged = true;
      }

      const rotAlpha = dampAlpha(6, dt);
      rx += (py - rx) * rotAlpha;
      ry += (px - ry) * rotAlpha;
      points.rotation.x = rx;
      points.rotation.y += 0.18 * dt;
      points.rotation.z = ry * 0.35;
      renderer.render(scene, camera);
    },
    onStaticRender: () => {
      renderer.render(scene, camera);
    },
    onError: () => {
      destroy(); // Swap cleanly back to static poster fallback after terminal render failures
    },
  });

  const ro = new ResizeObserver(() => {
    if (destroyed) return;
    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    loop.triggerStaticRender();
  });
  ro.observe(container);

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    loop.destroy();
    ro.disconnect();
    renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
    container.removeEventListener('pointermove', onPointerMove);
    container.removeEventListener('pointerleave', onPointerLeave);
    geometry.dispose();
    material.dispose();
    renderer.forceContextLoss();
    renderer.dispose();
    renderer.domElement.remove();
    if (fallback) fallback.style.display = '';
  }

  function onContextLost(e: Event) {
    e.preventDefault();
    destroy();
  }
  renderer.domElement.addEventListener('webglcontextlost', onContextLost);

  return {
    setShape(shape: ParticleShape) {
      if (destroyed) return;
      targetPos = generateParticleShape(shape, count, 1.75);
      if (loop.isReducedMotion()) {
        currentPos.set(targetPos);
        posAttr.needsUpdate = true;
        converged = true;
        loop.triggerStaticRender(true);
      } else {
        converged = false;
      }
    },
    destroy,
  };
}
