import * as THREE from 'three';
import gsap from 'gsap';
import { clampDelta, dampAlpha, type ParticleShape } from '../lib/motion-math';
import { createBrushedMetalTexture, createStudioEnv, disposeObject } from './studio-env';

export interface ManifoldWorldHandle {
  setProgress: (u: number) => void;
  setPaused: (paused: boolean) => void;
  setHeroMode: (mode: ParticleShape) => void;
  setShapValues: (values: number[]) => void;
  setAlphaRegime: (regime: 'trend' | 'revert' | 'shock') => void;
  setRouterNodeAlive: (idx: number, alive: boolean) => void;
  destroy: () => void;
}

export async function mountManifoldWorld(
  container: HTMLElement,
  opts: {
    getScrollProgress: () => number;
    reducedMotion: boolean;
    onReady?: () => void;
    onFallback?: () => void;
  }
): Promise<ManifoldWorldHandle> {
  const poster = document.querySelector<HTMLElement>('[data-webgl-fallback]');
  const isCompact = window.innerWidth < 1024;

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: 'default',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isCompact ? 1.5 : 2));
  renderer.setSize(Math.max(1, container.clientWidth), Math.max(1, container.clientHeight), false);
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.transmissionResolutionScale = 0.5;
  renderer.setClearColor(0x07080b, 1);
  renderer.domElement.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;display:block;';

  const scene = new THREE.Scene();
  // Isolate each 3D station cleanly across Z without neighbor bleed
  scene.fog = new THREE.FogExp2(0x07080b, 0.056);

  const camera = new THREE.PerspectiveCamera(
    36,
    Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
    0.1,
    140
  );

  // Studio HDR lightformers + brushed metal anisotropy
  const envTarget = createStudioEnv(renderer);
  scene.environment = envTarget.texture;
  scene.environmentIntensity = 1.45;

  const brushedTex = createBrushedMetalTexture(128);
  const titaniumMat = new THREE.MeshPhysicalMaterial({
    color: 0x7e889b,
    metalness: 0.88,
    roughness: 0.26,
    roughnessMap: brushedTex,
    anisotropy: 0.9,
    anisotropyRotation: Math.PI * 0.25,
    clearcoat: 0.75,
    clearcoatRoughness: 0.1,
  });

  const copperMetalMat = new THREE.MeshPhysicalMaterial({
    color: 0xd46a44,
    metalness: 0.9,
    roughness: 0.22,
    roughnessMap: brushedTex,
    clearcoat: 0.75,
    clearcoatRoughness: 0.1,
  });

  // Crisp flat-faceted iridescent optical glass (transparent so inner molten core shines through!)
  const prismGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xe8f0ff,
    metalness: 0.1,
    roughness: 0.08,
    transparent: true,
    opacity: 0.34,
    flatShading: true,
    iridescence: 1.0,
    iridescenceIOR: 1.42,
    iridescenceThicknessRange: [140, 560],
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    side: THREE.DoubleSide,
  });

  const crystalEdgeMat = new THREE.LineBasicMaterial({
    color: 0xffb396,
    transparent: true,
    opacity: 0.52,
  });

  const slabGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xcbd8f0,
    metalness: 0.22,
    roughness: 0.16,
    transparent: true,
    opacity: 0.36,
    iridescence: 0.85,
    clearcoat: 0.9,
  });

  // Saturated vermilion under AgX (avoids AgX pastel-peach desaturation)
  const signalEmissiveMat = new THREE.MeshStandardMaterial({
    color: 0xff2b12,
    emissive: 0xe6240a,
    emissiveIntensity: 1.18,
    roughness: 0.28,
  });

  const liveEmissiveMat = new THREE.MeshStandardMaterial({
    color: 0x1fd485,
    emissive: 0x16b872,
    emissiveIntensity: 1.15,
    roughness: 0.28,
  });

  const deadNodeMat = new THREE.MeshStandardMaterial({
    color: 0x5c6373,
    roughness: 0.55,
    metalness: 0.3,
  });

  const keyLight = new THREE.DirectionalLight(0xfff1eb, 2.6);
  keyLight.position.set(5, 7, 6);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x7aa4ff, 1.5);
  rimLight.position.set(-6, 3, -4);
  scene.add(rimLight);

  const warmFill = new THREE.PointLight(0xff6b3d, 6.0, 26);
  warmFill.position.set(2.5, -0.5, 1.5);
  scene.add(warmFill);

  // =========================================================================
  // STATION 0 (z = 0): HERO — Framed cleanly in upper-right with zero clipping
  // =========================================================================
  const heroGroup = new THREE.Group();
  heroGroup.position.set(2.25, 0.9, 0);
  heroGroup.scale.setScalar(0.86);
  scene.add(heroGroup);

  const innerCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), signalEmissiveMat);
  heroGroup.add(innerCore);

  const heroCrystalGeo = new THREE.IcosahedronGeometry(0.88, 1);
  const heroCrystal = new THREE.Mesh(heroCrystalGeo, prismGlassMat);
  heroCrystal.add(new THREE.LineSegments(new THREE.EdgesGeometry(heroCrystalGeo), crystalEdgeMat));
  heroGroup.add(heroCrystal);

  const gimbalGeo1 = new THREE.TorusGeometry(1.26, 0.038, 24, 96);
  gimbalGeo1.computeTangents();
  const gimbal1 = new THREE.Mesh(gimbalGeo1, titaniumMat);
  gimbal1.rotation.x = Math.PI * 0.34;
  heroGroup.add(gimbal1);

  const gimbalGeo2 = new THREE.TorusGeometry(1.48, 0.026, 20, 96);
  gimbalGeo2.computeTangents();
  const gimbal2 = new THREE.Mesh(gimbalGeo2, copperMetalMat);
  gimbal2.rotation.y = Math.PI * 0.28;
  heroGroup.add(gimbal2);

  // GPU-animated InstancedMesh field
  const shardCount = 2400;
  const shardGeo = new THREE.OctahedronGeometry(0.028, 0);
  const shardUniforms = { uTime: { value: 0 }, uSpread: { value: 0 } };
  const shardMat = new THREE.MeshStandardMaterial({
    color: 0xff8f66,
    metalness: 0.8,
    roughness: 0.22,
  });
  shardMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = shardUniforms.uTime;
    shader.uniforms.uSpread = shardUniforms.uSpread;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         attribute float aPhase;
         attribute float aSpeed;
         uniform float uTime;
         uniform float uSpread;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         float wave = sin(uTime * aSpeed + aPhase);
         transformed.y += wave * (0.1 + uSpread * 0.24);
         transformed.x += cos(uTime * aSpeed * 0.7 + aPhase) * (0.05 + uSpread * 0.16);`
      );
  };
  shardMat.customProgramCacheKey = () => 'gpu-shard-field-v2';

  const shardMesh = new THREE.InstancedMesh(shardGeo, shardMat, shardCount);
  const dummy = new THREE.Object3D();
  const phases = new Float32Array(shardCount);
  const speeds = new Float32Array(shardCount);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < shardCount; i++) {
    const angle = i * 2.3999632;
    const r = 2.4 + Math.sqrt(i) * 0.2;
    const zBand = -((i / shardCount) * 116) + 2;
    dummy.position.set(Math.cos(angle) * r, Math.sin(angle) * r * 0.65 + 0.3, zBand);
    dummy.rotation.set((i % 7) * 0.4, (i % 11) * 0.3, 0);
    dummy.scale.setScalar(0.5 + (i % 4) * 0.2);
    dummy.updateMatrix();
    shardMesh.setMatrixAt(i, dummy.matrix);

    tmpColor.setHSL(i % 5 === 0 ? 0.03 : 0.07, 0.85, i % 4 === 0 ? 0.62 : 0.38);
    shardMesh.setColorAt(i, tmpColor);
    phases[i] = (i % 628) * 0.01;
    speeds[i] = 0.6 + (i % 9) * 0.15;
  }
  shardMesh.instanceMatrix.needsUpdate = true;
  if (shardMesh.instanceColor) shardMesh.instanceColor.needsUpdate = true;
  shardMesh.frustumCulled = false;
  shardGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phases, 1));
  shardGeo.setAttribute('aSpeed', new THREE.InstancedBufferAttribute(speeds, 1));
  scene.add(shardMesh);

  // =========================================================================
  // STATION 1 (z = -28): DataPilot-AI — Centered cleanly on right half, zero ring/beam collision
  // =========================================================================
  const datapilotGroup = new THREE.Group();
  datapilotGroup.position.set(2.2, 0.04, -28);
  scene.add(datapilotGroup);

  const dpLight = new THREE.PointLight(0xff5436, 6.5, 14);
  dpLight.position.set(2.2, 0.44, -25.8);
  scene.add(dpLight);

  const dpInner = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), signalEmissiveMat);
  dpInner.position.set(-0.75, 0, 0);
  datapilotGroup.add(dpInner);

  const dpPrismGeo = new THREE.OctahedronGeometry(0.68, 0);
  const dpPrism = new THREE.Mesh(dpPrismGeo, prismGlassMat);
  dpPrism.add(new THREE.LineSegments(new THREE.EdgesGeometry(dpPrismGeo), crystalEdgeMat));
  dpPrism.position.set(-0.75, 0, 0);
  datapilotGroup.add(dpPrism);

  const dpRingGeo = new THREE.TorusGeometry(0.98, 0.032, 20, 72);
  dpRingGeo.computeTangents();
  const dpRing = new THREE.Mesh(dpRingGeo, titaniumMat);
  dpRing.position.set(-0.75, 0, 0);
  dpRing.rotation.set(Math.PI * 0.42, 0.35, 0);
  datapilotGroup.add(dpRing);

  const shapBars: THREE.Mesh[] = [];
  const shapBarGeo = new THREE.BoxGeometry(1, 0.12, 0.12);
  shapBarGeo.translate(0.5, 0, 0);

  const beamYs = [0.64, 0.21, -0.21, -0.64];
  for (let i = 0; i < 4; i++) {
    const isNegative = i >= 2;
    const bar = new THREE.Mesh(shapBarGeo, isNegative ? liveEmissiveMat : signalEmissiveMat);
    bar.position.set(0.38, beamYs[i], 0.12);
    bar.scale.x = 1.35 - i * 0.22;
    datapilotGroup.add(bar);
    shapBars.push(bar);

    const rail = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.022, 0.022), titaniumMat);
    rail.position.set(1.33, beamYs[i], 0.02);
    datapilotGroup.add(rail);
  }

  // =========================================================================
  // STATION 2 (z = -56): AlphaSentry — Expanding Purged Walk-Forward Vault Slabs
  // =========================================================================
  const alphaGroup = new THREE.Group();
  alphaGroup.position.set(-1.55, 0.05, -56);
  alphaGroup.rotation.y = 0.42;
  scene.add(alphaGroup);

  const alphaLight = new THREE.PointLight(0x88a8ff, 7.0, 15);
  alphaLight.position.set(-0.05, 1.85, -53.5);
  scene.add(alphaLight);

  const alphaSlabs: THREE.Mesh[] = [];
  const baseHeights = [0.85, 1.08, 1.32, 1.56, 1.86, 2.15];
  for (let i = 0; i < 6; i++) {
    const isOOS = i >= 4;
    const slabGeo = new THREE.BoxGeometry(1.75, baseHeights[i], 0.14);
    const slab = new THREE.Mesh(slabGeo, isOOS ? titaniumMat : slabGlassMat);
    const zOffset = (i - 2.5) * 0.56 + (isOOS ? 0.34 : 0);
    slab.position.set((i - 2.5) * 0.22, -0.4 + baseHeights[i] * 0.25, zOffset);
    alphaGroup.add(slab);
    alphaSlabs.push(slab);

    const edgeMat = new THREE.LineBasicMaterial({
      color: isOOS ? 0xff704d : 0xaac4ff,
      transparent: true,
      opacity: 0.72,
    });
    slab.add(new THREE.LineSegments(new THREE.EdgesGeometry(slabGeo), edgeMat));

    if (i === 4) {
      const purgeGeo = new THREE.BoxGeometry(1.78, 1.66, 0.06);
      const purgeMat = new THREE.MeshBasicMaterial({
        color: 0xff2b12,
        transparent: true,
        opacity: 0.38,
      });
      const purgePlane = new THREE.Mesh(purgeGeo, purgeMat);
      purgePlane.add(
        new THREE.LineSegments(
          new THREE.EdgesGeometry(purgeGeo),
          new THREE.LineBasicMaterial({ color: 0xff3b1f })
        )
      );
      purgePlane.position.set(0.22, 0.02, zOffset - 0.36);
      alphaGroup.add(purgePlane);
    }
  }

  // =========================================================================
  // STATION 3 (z = -84): Local Inference Gateway Switchboard (5 Glowing Conduits)
  // =========================================================================
  const routerGroup = new THREE.Group();
  routerGroup.position.set(1.65, 0.08, -84);
  scene.add(routerGroup);

  const routerLight = new THREE.PointLight(0x2fd18a, 7.0, 14);
  routerLight.position.set(1.65, 1.08, -81.5);
  scene.add(routerLight);

  const hubMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.46, 1), signalEmissiveMat);
  routerGroup.add(hubMesh);

  const hubShell = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.036, 16, 72), titaniumMat);
  hubShell.rotation.x = Math.PI * 0.35;
  routerGroup.add(hubShell);

  const hubShell2 = new THREE.Mesh(new THREE.TorusGeometry(1.88, 0.022, 16, 72), copperMetalMat);
  hubShell2.rotation.y = Math.PI * 0.3;
  routerGroup.add(hubShell2);

  const nodeGeo = new THREE.SphereGeometry(0.14, 18, 18);
  const nodePositions = [
    new THREE.Vector3(1.38, 0.85, 0.35),
    new THREE.Vector3(-1.32, 0.72, 0.62),
    new THREE.Vector3(0.95, -1.05, 0.58),
    new THREE.Vector3(-1.12, -0.82, -0.45),
    new THREE.Vector3(0.42, 0.92, -1.05),
  ];
  const nodeAlive = [true, true, true, false, false];
  const nodeMeshes: THREE.Mesh[] = [];
  const conduitMats: THREE.MeshStandardMaterial[] = [];

  for (let i = 0; i < nodePositions.length; i++) {
    const pos = nodePositions[i];
    const m = new THREE.Mesh(nodeGeo, nodeAlive[i] ? liveEmissiveMat : deadNodeMat);
    m.position.copy(pos);
    routerGroup.add(m);
    nodeMeshes.push(m);

    const mid = pos.clone().multiplyScalar(0.55);
    mid.y += 0.48;
    const curve = new THREE.QuadraticBezierCurve3(pos, mid, new THREE.Vector3(0, 0, 0));
    const tubeGeo = new THREE.TubeGeometry(curve, 24, 0.022, 8, false);
    const tubeMat = new THREE.MeshStandardMaterial({
      color: nodeAlive[i] ? 0x2fd18a : 0x3b404c,
      emissive: nodeAlive[i] ? 0x2fd18a : 0x000000,
      emissiveIntensity: nodeAlive[i] ? 1.4 : 0,
      transparent: true,
      opacity: nodeAlive[i] ? 0.95 : 0.25,
    });
    conduitMats.push(tubeMat);
    routerGroup.add(new THREE.Mesh(tubeGeo, tubeMat));
  }

  // =========================================================================
  // STATION 4 (z = -112): Closing Horizon Monoliths
  // =========================================================================
  const horizonGroup = new THREE.Group();
  horizonGroup.position.set(0, -0.3, -112);
  scene.add(horizonGroup);
  const monoGeo = new THREE.BoxGeometry(0.95, 2.2, 0.24);
  monoGeo.computeTangents();
  for (let i = 0; i < 4; i++) {
    const monolith = new THREE.Mesh(monoGeo, i % 2 === 0 ? titaniumMat : prismGlassMat);
    monolith.position.set((i - 1.5) * 1.45, Math.sin(i * 1.2) * 0.25, -Math.abs(i - 1.5) * 0.45);
    monolith.rotation.y = (i - 1.5) * 0.14;
    horizonGroup.add(monolith);
  }

  // =========================================================================
  // CENTRIPETAL CAMERA SPLINE FLIGHT (Clean 1:1 chapter framing!)
  // =========================================================================
  const camCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(-0.65, 0.18, 7.6),   // 0.00 Hero (clean upper-right framing)
      new THREE.Vector3(-0.35, 0.2, -20.2),  // 0.25 DataPilot-AI (pulled slightly back for margin)
      new THREE.Vector3(0.45, 0.2, -49.2),   // 0.50 AlphaSentry
      new THREE.Vector3(-0.35, 0.22, -77.2), // 0.75 Local Gateway
      new THREE.Vector3(0.0, 0.85, -104.5),  // 1.00 Horizon
    ],
    false,
    'centripetal',
    0.5
  );

  const lookCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(0.75, 0.1, 0),
      new THREE.Vector3(1.15, 0.04, -28),
      new THREE.Vector3(-1.25, 0.05, -56),
      new THREE.Vector3(1.2, 0.05, -84),
      new THREE.Vector3(0, -0.1, -112),
    ],
    false,
    'centripetal',
    0.5
  );

  const targetPos = new THREE.Vector3();
  const targetLook = new THREE.Vector3();
  const currentLook = new THREE.Vector3(0.75, 0.1, 0);
  camera.position.copy(camCurve.getPoint(0));
  camera.lookAt(currentLook);

  try {
    await renderer.compileAsync(scene, camera);
    renderer.render(scene, camera);
    container.appendChild(renderer.domElement);
  } catch (error) {
    disposeObject(scene);
    envTarget.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    renderer.domElement.remove();
    throw error;
  }
  if (poster) poster.style.display = 'none';
  opts.onReady?.();

  let destroyed = false;
  let contextLost = false;
  let failed = false;
  let paused = false;
  let elapsed = 0;
  let flightVisible = true;
  const track = document.getElementById('flight-track');
  const visibilityObserver = new IntersectionObserver(([entry]) => {
    flightVisible = entry.isIntersecting;
  });
  if (track) visibilityObserver.observe(track);
  // Station visibility never changes the light count: changing shader defines on
  // first scroll recompiles physical-material variants and causes multi-second hitches.
  let consecutiveErrors = 0;
  let pointerX = 0;
  let pointerY = 0;
  let smoothPX = 0;
  let smoothPY = 0;
  let targetScroll = opts.getScrollProgress();
  let smoothScroll = targetScroll;
  let targetSpread = 0;
  let shapTargets = [1.45, 1.05, 0.8, 0.6];

  const onPointerMove = (e: PointerEvent) => {
    pointerX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 0.55;
    pointerY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 0.35;
  };
  const onPointerLeave = () => {
    pointerX = 0;
    pointerY = 0;
  };
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerleave', onPointerLeave);

  const ro = new ResizeObserver(() => {
    if (destroyed) return;
    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    if (opts.reducedMotion) renderer.render(scene, camera);
  });
  ro.observe(container);

  const stations = [heroGroup, datapilotGroup, alphaGroup, routerGroup, horizonGroup];
  const onTick = (_timeSeconds: number, deltaMs: number) => {
    if (destroyed || failed || document.hidden || !flightVisible) return;
    const dt = clampDelta(deltaMs * 0.001);
    const alpha = opts.reducedMotion ? 1 : dampAlpha(8.0, dt);

    targetScroll = THREE.MathUtils.clamp(opts.getScrollProgress(), 0, 1);
    smoothScroll += (targetScroll - smoothScroll) * alpha;

    smoothPX += (pointerX - smoothPX) * alpha;
    smoothPY += (pointerY - smoothPY) * alpha;

    camCurve.getPoint(smoothScroll, targetPos);
    lookCurve.getPoint(smoothScroll, targetLook);
    targetPos.x += smoothPX * 0.45;
    targetPos.y -= smoothPY * 0.28;

    camera.position.copy(targetPos);
    currentLook.copy(targetLook);
    camera.lookAt(currentLook);

    for (const group of stations) group.visible = Math.abs(camera.position.z - group.position.z) < 22;

    if (!opts.reducedMotion && !paused) {
      elapsed += dt;
      shardUniforms.uTime.value = elapsed;
      shardUniforms.uSpread.value += (targetSpread - shardUniforms.uSpread.value) * dampAlpha(5, dt);

      heroCrystal.rotation.y += 0.25 * dt;
      heroCrystal.rotation.x = Math.sin(elapsed * 0.35) * 0.16;
      innerCore.rotation.y -= 0.45 * dt;
      gimbal1.rotation.z += 0.22 * dt;
      gimbal2.rotation.x -= 0.16 * dt;

      dpPrism.rotation.y -= 0.34 * dt;
      dpInner.rotation.y += 0.5 * dt;
      dpRing.rotation.z += 0.25 * dt;
      for (let i = 0; i < shapBars.length; i++) {
        shapBars[i].scale.x += (shapTargets[i] - shapBars[i].scale.x) * dampAlpha(8, dt);
      }

      alphaGroup.rotation.y = 0.42 + Math.sin(elapsed * 0.45) * 0.14 + smoothPX * 0.2;
      routerGroup.rotation.y += 0.22 * dt;
      horizonGroup.rotation.y = smoothPX * 0.18;
    }

    try {
      renderer.render(scene, camera);
      consecutiveErrors = 0;
    } catch (err) {
      consecutiveErrors++;
      if (consecutiveErrors >= 3) {
        failed = true;
        console.error('[manifold-world] Terminal WebGL error; restoring fallback:', err);
        destroy();
        opts.onFallback?.();
      }
    }
  };

  gsap.ticker.add(onTick);

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    gsap.ticker.remove(onTick);
    ro.disconnect();
    visibilityObserver.disconnect();
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerleave', onPointerLeave);
    renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
    disposeObject(scene);
    envTarget.dispose();
    if (!contextLost) renderer.forceContextLoss();
    renderer.dispose();
    renderer.domElement.remove();
    if (poster) poster.style.display = '';
  }

  function onContextLost(e: Event) {
    e.preventDefault();
    contextLost = true;
    destroy();
    opts.onFallback?.();
  }
  renderer.domElement.addEventListener('webglcontextlost', onContextLost);

  return {
    setPaused(value: boolean) { paused = value; pointerX = 0; pointerY = 0; },
    setProgress(u: number) {
      targetScroll = THREE.MathUtils.clamp(u, 0, 1);
      if (opts.reducedMotion && !destroyed) {
        camCurve.getPoint(targetScroll, camera.position);
        lookCurve.getPoint(targetScroll, currentLook);
        camera.lookAt(currentLook);
        renderer.render(scene, camera);
      }
    },
    setHeroMode(mode: ParticleShape) {
      targetSpread = mode === 'sphere' ? 0 : mode === 'torus' ? 0.55 : 1.1;
      if (opts.reducedMotion && !destroyed) {
        shardUniforms.uSpread.value = targetSpread;
        renderer.render(scene, camera);
      }
    },
    setShapValues(values: number[]) {
      shapTargets = values.slice(0, 4).map((v) => Math.max(0.45, Math.min(1.9, 0.45 + Math.abs(v) * 2.1)));
      shapBars.forEach((bar, i) => { bar.material = values[i] < 0 ? liveEmissiveMat : signalEmissiveMat; });
      if (opts.reducedMotion && !destroyed) {
        for (let i = 0; i < shapBars.length; i++) {
          shapBars[i].scale.x = shapTargets[i] ?? 0.6;
        }
        renderer.render(scene, camera);
      }
    },
    setAlphaRegime(regime: 'trend' | 'revert' | 'shock') {
      const scales =
        regime === 'trend'
          ? [0.76, 0.84, 0.92, 1.0, 1.08, 1.18]
          : regime === 'revert'
            ? [0.95, 0.84, 0.96, 0.88, 0.94, 1.04]
            : [0.85, 0.9, 0.96, 1.02, 0.94, 1.12];
      alphaSlabs.forEach((s, i) => {
        s.scale.y = scales[i] ?? 1;
      });
      if (opts.reducedMotion && !destroyed) renderer.render(scene, camera);
    },
    setRouterNodeAlive(idx: number, alive: boolean) {
      if (destroyed || !nodeMeshes[idx] || !conduitMats[idx]) return;
      nodeMeshes[idx].material = alive ? liveEmissiveMat : deadNodeMat;
      conduitMats[idx].color.setHex(alive ? 0x2fd18a : 0x3b404c);
      conduitMats[idx].emissive.setHex(alive ? 0x2fd18a : 0x000000);
      conduitMats[idx].emissiveIntensity = alive ? 1.4 : 0;
      conduitMats[idx].opacity = alive ? 0.95 : 0.25;
      if (opts.reducedMotion) renderer.render(scene, camera);
    },
    destroy,
  };
}
