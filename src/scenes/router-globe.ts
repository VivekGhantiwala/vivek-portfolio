import * as THREE from 'three';
import { dampAlpha } from '../lib/motion-math';
import { createViewportLoop } from '../lib/viewport-loop';

export function mountRouterGlobe(container: HTMLElement) {
  const fallback = container.querySelector<HTMLElement>('[data-webgl-fallback]');
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: 'default',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(Math.max(1, container.clientWidth), Math.max(1, container.clientHeight), false);
  renderer.domElement.style.cssText =
    'position:absolute;inset:0;width:100%;height:100%;display:block;cursor:grab;touch-action:pan-y;';

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(
    40,
    Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
    0.1,
    50
  );
  camera.position.z = 4.6;

  const group = new THREE.Group();
  scene.add(group);

  const count = 650;
  const R = 1.45;
  const pts = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const phi = Math.acos(1 - 2 * ((i + 0.5) / count));
    const theta = Math.PI * (1 + Math.sqrt(5)) * i;
    pts[i * 3] = R * Math.sin(phi) * Math.cos(theta);
    pts[i * 3 + 1] = R * Math.sin(phi) * Math.sin(theta);
    pts[i * 3 + 2] = R * Math.cos(phi);
  }
  const sphereGeo = new THREE.BufferGeometry();
  sphereGeo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
  const sphereMat = new THREE.PointsMaterial({
    color: 0x8c93a3,
    size: 0.025,
    transparent: true,
    opacity: 0.65,
  });
  group.add(new THREE.Points(sphereGeo, sphereMat));

  const nodeGeo = new THREE.SphereGeometry(0.048, 12, 12);
  const aliveMat = new THREE.MeshBasicMaterial({ color: 0xee4a32 });
  const deadMat = new THREE.MeshBasicMaterial({ color: 0x8c93a3 });
  const hubVec = new THREE.Vector3(0, 0.35, R).normalize().multiplyScalar(R);
  const providers = [
    { pos: new THREE.Vector3(1.0, 0.5, 0.7), alive: true },
    { pos: new THREE.Vector3(-1.1, 0.2, 0.7), alive: true },
    { pos: new THREE.Vector3(0.4, -0.9, 0.8), alive: true },
    { pos: new THREE.Vector3(-0.6, -0.7, 0.9), alive: false },
    { pos: new THREE.Vector3(0.7, -0.4, -0.9), alive: false },
  ];
  const arcGeos: THREE.BufferGeometry[] = [];
  const arcMats: THREE.LineBasicMaterial[] = [];

  for (const p of providers) {
    const v = p.pos.clone().normalize().multiplyScalar(R);
    const mesh = new THREE.Mesh(nodeGeo, p.alive ? aliveMat : deadMat);
    mesh.position.copy(v);
    group.add(mesh);
    if (p.alive) {
      const mid = v.clone().add(hubVec).multiplyScalar(0.5).normalize().multiplyScalar(R * 1.28);
      const curve = new THREE.QuadraticBezierCurve3(v, mid, hubVec);
      const lineGeo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(28));
      const lineMat = new THREE.LineBasicMaterial({
        color: 0xee4a32,
        transparent: true,
        opacity: 0.85,
      });
      arcGeos.push(lineGeo);
      arcMats.push(lineMat);
      group.add(new THREE.Line(lineGeo, lineMat));
    }
  }

  container.appendChild(renderer.domElement);
  renderer.render(scene, camera);
  if (fallback) fallback.style.display = 'none';

  let destroyed = false;
  let contextLost = false;
  let dragging = false;
  let lastX = 0;
  let lastMoveT = 0;
  let releaseVel = 0;
  let vel = 0.22;
  const ambientVel = 0.22;
  let pendingDragRender = false;
  let dragRaf = 0;

  const loop = createViewportLoop({
    target: container,
    onFrame: (dt) => {
      if (!dragging) {
        const alpha = dampAlpha(5.5, dt);
        vel += (ambientVel - vel) * alpha;
        group.rotation.y += vel * dt;
      }
      renderer.render(scene, camera);
    },
    onStaticRender: () => {
      renderer.render(scene, camera);
    },
    onError: () => {
      destroy(); // Swap cleanly back to static schematic fallback after terminal render failures
    },
  });

  function scheduleCoalescedRender() {
    if (pendingDragRender || destroyed) return;
    pendingDragRender = true;
    dragRaf = requestAnimationFrame(() => {
      pendingDragRender = false;
      dragRaf = 0;
      if (!destroyed && !loop.isRunning()) loop.triggerStaticRender(true);
    });
  }

  const onDown = (e: PointerEvent) => {
    dragging = true;
    lastX = e.clientX;
    lastMoveT = performance.now();
    releaseVel = 0;
    vel = 0;
    renderer.domElement.style.cursor = 'grabbing';
  };
  const onMove = (e: PointerEvent) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    lastX = e.clientX;
    const now = performance.now();
    const dtMs = Math.max(4, now - lastMoveT);
    lastMoveT = now;

    // Direct manipulation in both normal and reduced-motion modes
    group.rotation.y += dx * 0.006;
    releaseVel = (dx * 0.006) / (dtMs / 1000);

    if (loop.isReducedMotion() || !loop.isRunning()) {
      scheduleCoalescedRender();
    }
  };
  const onUp = () => {
    if (!dragging) return;
    dragging = false;
    const stale = performance.now() - lastMoveT > 90;
    vel = loop.isReducedMotion() || stale ? 0 : Math.max(-6, Math.min(6, releaseVel));
    renderer.domElement.style.cursor = 'grab';
  };

  container.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);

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
    if (dragRaf) cancelAnimationFrame(dragRaf);
    loop.destroy();
    ro.disconnect();
    renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
    container.removeEventListener('pointerdown', onDown);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onUp);
    sphereGeo.dispose();
    sphereMat.dispose();
    nodeGeo.dispose();
    aliveMat.dispose();
    deadMat.dispose();
    arcGeos.forEach((g) => g.dispose());
    arcMats.forEach((m) => m.dispose());
    if (!contextLost) renderer.forceContextLoss();
    renderer.dispose();
    renderer.domElement.remove();
    if (fallback) fallback.style.display = '';
  }

  function onContextLost(e: Event) {
    e.preventDefault();
    contextLost = true;
    destroy();
  }
  renderer.domElement.addEventListener('webglcontextlost', onContextLost);

  return { destroy };
}
