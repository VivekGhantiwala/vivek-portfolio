import '@fontsource-variable/bricolage-grotesque';
import '@fontsource/schibsted-grotesk/400.css';
import '@fontsource/schibsted-grotesk/500.css';
import '@fontsource/schibsted-grotesk/600.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';
import './styles/tokens.css';
import './styles/layout.css';

import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { PROJECTS } from './data/projects';
import { prefersReducedMotion } from './lib/env';
import { shouldEnableHeavyWebGL, type ParticleShape } from './lib/motion-math';
import { initUnifiedScrollClock } from './lib/scroll-clock';
import { mountXRayLoupe } from './interactions/xray-loupe';
import { mountIoTMesh } from './interactions/iot-mesh';
import { mountCylinderArchive } from './interactions/cylinder-archive';
import { mountPretextBio } from './interactions/pretext-bio';
import { mountMicroKinetics } from './interactions/micro-kinetics';

const BIO_COPY =
  'Vivek Ghantiwala is a BCA graduate pursuing an M.Sc in Data Science and AI in Surat, focused on turning fragile AI prototypes into inspectable systems. His recent engineering spans DataPilot-AI for local-first AutoML and SHAP attribution, AlphaSentry for quantitative market research, and a unified local LLM router with automated health probing.';

function renderProjects() {
  const list = document.getElementById('case-list');
  if (list) {
    list.innerHTML = PROJECTS.map(
      (p) => `
      <article class="case-card">
        <div class="case-top">
          <div>
            <span class="mono" style="color:var(--ink-muted);">${p.index} // ${p.roleType.toUpperCase()}</span>
            <h3 class="case-title">${p.title}</h3>
            <p style="margin:0;color:var(--ink-muted);">${p.subtitle}</p>
          </div>
          <span class="status-badge">${p.visibleBadge}</span>
        </div>
        <div class="case-columns">
          <div class="case-col">
            <h4>Problem</h4>
            <p>${p.problem}</p>
          </div>
          <div class="case-col">
            <h4>Approach</h4>
            <p>${p.approach}</p>
          </div>
          <div class="case-col">
            <h4>Tradeoffs &amp; Scope</h4>
            <p>${p.implementedStatus} ${p.tradeoff}</p>
          </div>
        </div>
        <div class="case-foot">
          <span class="stack-line">${p.stack.join(' · ')}</span>
          ${
            p.repoUrl
              ? `<a class="btn-outline" href="${p.repoUrl}" target="_blank" rel="noopener noreferrer">${p.repoLabel} -></a>`
              : `<span class="mono" style="color:var(--accent-light);">${p.repoLabel}</span>`
          }
        </div>
      </article>`
    ).join('');
  }

  const ring = document.getElementById('cyl-ring');
  if (ring) {
    ring.innerHTML = PROJECTS.map(
      (p) => `
      <div class="cylinder-face">
        <span class="mono" style="color:var(--accent-dark);">${p.index} // ${p.visibleBadge}</span>
        <strong style="font-family:var(--font-display);font-size:1.15rem;">${p.title}</strong>
        <span class="mono" style="color:var(--on-dark-muted);">${p.stack.slice(0, 3).join(' · ')}</span>
      </div>`
    ).join('');
  }

  const jelly = document.getElementById('jelly-list');
  if (jelly) {
    jelly.innerHTML = PROJECTS.map(
      (p) => `
      <div class="jelly-row">
        <div>
          <span class="mono" style="color:var(--accent-dark);margin-right:12px;">${p.index}</span>
          <strong style="font-family:var(--font-display);font-size:1.1rem;">${p.title}</strong>
        </div>
        <span class="mono" style="color:var(--on-dark-muted);">${p.visibleBadge}</span>
      </div>`
    ).join('');
  }

  const bioFallback = document.getElementById('bio-fallback-copy');
  if (bioFallback) bioFallback.textContent = BIO_COPY;
}

function detectWebGLSupport(): boolean {
  if (window.location.search.includes('nowebgl=1')) return false;
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

renderProjects();

const { lenis } = initUnifiedScrollClock();

// Route anchor clicks cleanly through Lenis when active (skip-link still works when Lenis is null)
document.addEventListener('click', (e) => {
  const anchor = (e.target as Element | null)?.closest<HTMLAnchorElement>('a[href^="#"]');
  if (!anchor) return;
  const href = anchor.getAttribute('href');
  if (!href || href.length < 2) return;
  const targetEl = document.querySelector<HTMLElement>(href);
  if (!targetEl) return;
  if (lenis) {
    e.preventDefault();
    lenis.scrollTo(targetEl);
  }
});

mountMicroKinetics(lenis);

const xrayBox = document.getElementById('xray-box');
const xrayToggle = document.getElementById('xray-toggle') as HTMLButtonElement | null;
if (xrayBox && xrayToggle) mountXRayLoupe(xrayBox, xrayToggle);

const iotGrid = document.getElementById('iot-grid');
const iotReadout = document.getElementById('iot-readout');
if (iotGrid && iotReadout) mountIoTMesh(iotGrid, iotReadout);

const cylViewport = document.getElementById('cyl-viewport');
const cylRing = document.getElementById('cyl-ring');
const cylPrev = document.getElementById('cyl-prev') as HTMLButtonElement | null;
const cylNext = document.getElementById('cyl-next') as HTMLButtonElement | null;
if (cylViewport && cylRing && cylPrev && cylNext) {
  mountCylinderArchive(cylViewport, cylRing, cylPrev, cylNext);
}

const bioCanvas = document.getElementById('pretext-bio-canvas') as HTMLCanvasElement | null;
if (bioCanvas) {
  let disposeBio: (() => void) | null = null;
  const desktopMq = window.matchMedia('(min-width: 768px)');
  const syncBio = () => {
    if (desktopMq.matches && !disposeBio) {
      disposeBio = mountPretextBio(bioCanvas, BIO_COPY);
    } else if (!desktopMq.matches && disposeBio) {
      disposeBio();
      disposeBio = null;
    }
  };
  syncBio();
  desktopMq.addEventListener('change', syncBio);
}

// Lazy-load Three.js only after first paint and only when device tier permits
const enableWebGL = shouldEnableHeavyWebGL({
  width: window.innerWidth,
  reducedMotion: prefersReducedMotion(),
  cores: navigator.hardwareConcurrency || 4,
  hasWebGL: detectWebGLSupport(),
});

const tierLabel = document.getElementById('stage-tier-label');
const shapeButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-shape]'));

if (enableWebGL) {
  const schedule = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 120));
  schedule(async () => {
    const heroStage = document.getElementById('hero-canvas-slot');
    const globeStage = document.getElementById('globe-canvas-slot');
    const [{ mountHeroCloud }, { mountRouterGlobe }] = await Promise.all([
      import('./scenes/hero-cloud'),
      import('./scenes/router-globe'),
    ]);

    if (heroStage) {
      const cloud = mountHeroCloud(heroStage);
      if (tierLabel) tierLabel.textContent = 'WEBGL ACTIVE';
      shapeButtons.forEach((btn) => {
        btn.addEventListener('click', () => {
          const shape = (btn.dataset.shape as ParticleShape) || 'sphere';
          cloud.setShape(shape);
          shapeButtons.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
        });
      });
    }
    if (globeStage) {
      mountRouterGlobe(globeStage);
    }
    ScrollTrigger.refresh();
  });
} else {
  if (tierLabel) tierLabel.textContent = 'STATIC SCHEMATIC';
  shapeButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      shapeButtons.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    });
  });
}
