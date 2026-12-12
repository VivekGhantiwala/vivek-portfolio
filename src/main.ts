import '@fontsource-variable/bricolage-grotesque';
import '@fontsource/schibsted-grotesk/400.css';
import '@fontsource/schibsted-grotesk/500.css';
import '@fontsource/schibsted-grotesk/600.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';
import './styles/tokens.css';
import './styles/layout.css';

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { PROJECTS, type ProjectCaseStudy } from './data/projects';
import { prefersReducedMotion } from './lib/env';
import { shouldEnableHeavyWebGL, type ParticleShape } from './lib/motion-math';
import { initUnifiedScrollClock } from './lib/scroll-clock';
import { mountDataPilotWorkbench } from './interactions/datapilot-workbench';
import { mountAlphaSentryPlot } from './interactions/alphasentry-plot';
import { mountPretextBio } from './interactions/pretext-bio';
import { mountMicroKinetics } from './interactions/micro-kinetics';
import type { ManifoldWorldHandle } from './gl/manifold-world';

gsap.registerPlugin(ScrollTrigger);

const BIO_COPY =
  'Vivek Ghantiwala is a BCA graduate pursuing an M.Sc in Data Science and AI in Surat, focused on turning fragile AI prototypes into inspectable systems. His engineering spans DataPilot-AI for local-first AutoML and SHAP attribution, AlphaSentry for leakage-aware market research, and localhost LLM proxy gateways.';

interface UpstreamNode {
  name: string;
  model: string;
  alive: boolean;
}

const UPSTREAMS: UpstreamNode[] = [
  { name: 'puter-gateway', model: 'FastAPI · :8000', alive: true },
  { name: 'routix-proxy', model: 'LiteLLM · :4000', alive: true },
  { name: 'nim-proxy', model: '5-key · :8400', alive: true },
  { name: 'fallback-pool-01', model: 'edge · :8401', alive: false },
  { name: 'fallback-pool-02', model: 'edge · :8402', alive: false },
];

function mountArchiveAndDrawer() {
  const archiveIds = ['freshconnect', 'yumyumrank', 'owasp-oss'];
  const secondary = PROJECTS.filter((p) => archiveIds.includes(p.id));
  const ledger = document.getElementById('archive-ledger');

  if (ledger) {
    ledger.innerHTML = secondary
      .map(
        (p) => `
      <button type="button" class="archive-row" data-case-study="${p.id}" data-fp-id="${p.id}">
        <span class="archive-title">${p.title}</span>
        <span style="color:var(--ink-dark-muted);font-size:15px;">${p.subtitle}</span>
        <span class="mono" style="color:var(--signal-on-light);">${p.visibleBadge} -></span>
      </button>`
      )
      .join('');
  }

  const fp = document.getElementById('floating-preview');
  const fpBadge = document.getElementById('fp-badge');
  const fpTitle = document.getElementById('fp-title');
  const fpSub = document.getElementById('fp-sub');
  if (ledger && fp && fpBadge && fpTitle && fpSub) {
    const projectMap = new Map<string, ProjectCaseStudy>(PROJECTS.map((p) => [p.id, p]));
    ledger.addEventListener('pointermove', (e) => {
      if (prefersReducedMotion()) return;
      const row = (e.target as Element | null)?.closest<HTMLElement>('[data-fp-id]');
      if (!row) {
        fp.classList.remove('is-visible');
        return;
      }
      const p = projectMap.get(row.dataset.fpId || '');
      if (!p) return;
      fpBadge.textContent = p.visibleBadge;
      fpTitle.textContent = p.title;
      fpSub.textContent = p.implementedStatus;
      fp.style.transform = `translate3d(${e.clientX + 20}px, ${e.clientY - 36}px, 0)`;
      fp.classList.add('is-visible');
    });
    ledger.addEventListener('pointerleave', () => fp.classList.remove('is-visible'));
  }

  const backdrop = document.getElementById('case-drawer-backdrop') as HTMLDialogElement | null;
  const closeBtn = document.getElementById('drawer-close');
  const dBadge = document.getElementById('drawer-badge');
  const dTitle = document.getElementById('drawer-title');
  const dSub = document.getElementById('drawer-sub');
  const dProb = document.getElementById('drawer-problem');
  const dApp = document.getElementById('drawer-approach');
  const dScope = document.getElementById('drawer-scope');
  const dTrade = document.getElementById('drawer-tradeoff');
  const dStack = document.getElementById('drawer-stack');
  const dLink = document.getElementById('drawer-link') as HTMLAnchorElement | null;
  let lastOpener: HTMLElement | null = null;

  function closeDrawer() {
    if (!backdrop) return;
    backdrop.classList.remove('is-open');
    backdrop.close();
    document.body.style.overflow = '';
    lenis?.start();
    lastOpener?.focus();
    lastOpener = null;
  }

  function openDrawer(id: string, opener: HTMLElement | null) {
    const p = PROJECTS.find((item) => item.id === id);
    if (!p || !backdrop || !dBadge || !dTitle || !dSub || !dProb || !dApp || !dScope || !dTrade || !dStack || !dLink) {
      return;
    }
    lastOpener = opener;
    dBadge.textContent = p.visibleBadge;
    dTitle.textContent = p.title;
    dSub.textContent = p.subtitle;
    dProb.textContent = p.problem;
    dApp.textContent = p.approach;
    dScope.textContent = p.implementedStatus;
    dTrade.textContent = p.tradeoff;
    dStack.textContent = p.stack.join(' · ');
    if (p.repoUrl) {
      dLink.href = p.repoUrl;
      dLink.textContent = `${p.repoLabel} ->`;
      dLink.style.display = 'inline-flex';
    } else {
      dLink.style.display = 'none';
    }
    backdrop.showModal();
    backdrop.classList.add('is-open');
    document.body.style.overflow = 'hidden';
    lenis?.stop();
    closeBtn?.focus();
  }

  document.addEventListener('click', (e) => {
    const trigger = (e.target as Element | null)?.closest<HTMLElement>('[data-case-study]');
    if (trigger) openDrawer(trigger.dataset.caseStudy || '', trigger);
  });
  closeBtn?.addEventListener('click', closeDrawer);
  backdrop?.addEventListener('click', (e) => {
    if (e.target === backdrop) closeDrawer();
  });
  document.addEventListener('keydown', (e) => {
    if (!backdrop?.open) return;
    if (e.key === 'Escape') { e.preventDefault(); closeDrawer(); return; }
    if (e.key !== 'Tab') return;
    const controls = Array.from(backdrop.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], [tabindex="0"]')).filter((el) => el.offsetParent !== null);
    const first = controls[0];
    const last = controls[controls.length - 1];
    if (!first) return;
    if (!backdrop.contains(document.activeElement) || (e.shiftKey && document.activeElement === first)) {
      e.preventDefault(); (e.shiftKey ? last : first).focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault(); first.focus();
    }
  });

  const bioFallback = document.getElementById('bio-fallback-copy');
  if (bioFallback) bioFallback.textContent = BIO_COPY;
}

function mountRouterNodes(onToggle?: (idx: number, alive: boolean) => void) {
  const container = document.getElementById('router-nodes');
  const countEl = document.getElementById('router-live-count');
  if (!container) return;

  const render = () => {
    const liveCount = UPSTREAMS.filter((u) => u.alive).length;
    if (countEl) {
      countEl.textContent = `${liveCount} ALIVE · ${UPSTREAMS.length - liveCount} BYPASSED`;
      countEl.style.color = liveCount > 0 ? 'var(--live)' : 'var(--signal)';
    }

    container.innerHTML = UPSTREAMS.map(
      (u, idx) => `
      <button type="button" class="node-btn" data-node-idx="${idx}" data-alive="${u.alive}" aria-pressed="${u.alive}" aria-label="${u.name}: ${u.alive ? 'active' : 'bypassed'}, toggle simulated availability">
        <span>
          <span class="node-dot" style="background:${u.alive ? 'var(--live)' : 'var(--ink-light-subtle)'};"></span>
          <strong style="font-family:var(--font-display);">${u.name}</strong>
          <span class="mono" style="color:var(--ink-light-subtle);margin-left:10px;">${u.model}</span>
        </span>
        <span class="mono" style="color:${u.alive ? 'var(--live)' : 'var(--signal)'};">
          ${u.alive ? '200 OK · ACTIVE' : 'COOLDOWN · BYPASSED'}
        </span>
      </button>`
    ).join('');
  };

  container.addEventListener('click', (e) => {
    const btn = (e.target as Element | null)?.closest<HTMLElement>('[data-node-idx]');
    if (!btn) return;
    const idx = Number(btn.dataset.nodeIdx);
    if (!Number.isInteger(idx) || !UPSTREAMS[idx]) return;
    UPSTREAMS[idx].alive = !UPSTREAMS[idx].alive;
    render();
    container.querySelector<HTMLButtonElement>(`[data-node-idx="${idx}"]`)?.focus({ preventScroll: true });
    onToggle?.(idx, UPSTREAMS[idx].alive);
  });

  render();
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

let worldApi: ManifoldWorldHandle | null = null;
const flightState = { progress: 0 };

mountArchiveAndDrawer();
let currentShap: number[] = [];
let currentRegime: 'trend' | 'revert' | 'shock' = 'trend';
mountDataPilotWorkbench((vals) => { currentShap = vals; worldApi?.setShapValues(vals); });

const alphaCanvas = document.getElementById('alphasentry-canvas') as HTMLCanvasElement | null;
const alphaReadout = document.getElementById('alpha-readout');
if (alphaCanvas && alphaReadout) {
  mountAlphaSentryPlot(alphaCanvas, alphaReadout, (regime) => { currentRegime = regime; worldApi?.setAlphaRegime(regime); });
}

const clockEl = document.getElementById('surat-clock');
if (clockEl) {
  const fmt = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  clockEl.textContent = `SURAT, IN · ${fmt.format(new Date())} IST`;
}

mountRouterNodes((idx, alive) => {
  worldApi?.setRouterNodeAlive(idx, alive);
});

const { lenis } = initUnifiedScrollClock();

const flightTrack = document.getElementById('flight-track');
if (flightTrack) {
  // Compute exact scroll-progress anchors per chapter so each 3D station centers cleanly when scrolled into view
  const chapters = Array.from(flightTrack.querySelectorAll<HTMLElement>('.flight-chapter'));
  const targets = [0, 0.25, 0.5, 0.75];
  let centers: number[] = [];
  const measureCenters = () => {
    const trackTop = flightTrack.getBoundingClientRect().top + window.scrollY;
    centers = chapters.map((ch) => trackTop + ch.offsetTop + ch.offsetHeight * 0.5);
  };
  measureCenters();
  ScrollTrigger.create({
    onRefresh: measureCenters,
    trigger: flightTrack,
    start: 'top top',
    end: 'bottom bottom',
    scrub: true,
    onUpdate: () => {
      const midY = window.scrollY + window.innerHeight * 0.5;
      let progress = 0;
      if (chapters.length >= 2) {

        if (midY <= centers[0]) {
          progress = 0;
        } else if (midY >= centers[centers.length - 1]) {
          progress = targets[centers.length - 1] ?? 0.75;
        } else {
          for (let i = 0; i < centers.length - 1; i++) {
            if (midY >= centers[i] && midY <= centers[i + 1]) {
              const span = Math.max(1, centers[i + 1] - centers[i]);
              const t = (midY - centers[i]) / span;
              progress = targets[i] + t * (targets[i + 1] - targets[i]);
              break;
            }
          }
        }
      }
      flightState.progress = progress;
      worldApi?.setProgress(progress);
    },
  });
}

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

const disposeMicroKinetics = mountMicroKinetics(lenis);
const motionQuery = matchMedia('(prefers-reduced-motion: reduce)');
motionQuery.addEventListener('change', () => {
  if (motionQuery.matches) {
    disposeMicroKinetics();
    worldApi?.destroy();
    worldApi = null;
    lenis?.destroy();
    document.querySelector<HTMLElement>('[data-mode-controls]')?.setAttribute('hidden', '');
    document.querySelector<HTMLElement>('[data-motion-toggle]')?.setAttribute('hidden', '');
    if (tierLabel) tierLabel.textContent = 'STATIC SCHEMATIC';
  }
});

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

const enableWebGL = shouldEnableHeavyWebGL({
  width: window.innerWidth,
  reducedMotion: prefersReducedMotion(),
  cores: navigator.hardwareConcurrency || 4,
  hasWebGL: detectWebGLSupport(),
});

const tierLabel = document.getElementById('stage-tier-label');
const shapeButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-shape]'));

if (enableWebGL) {
  const schedule = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 80));
  schedule(async () => {
    const glWorld = document.getElementById('gl-world');
    if (!glWorld) return;
    try {
      const { mountManifoldWorld } = await import('./gl/manifold-world');
      worldApi = await mountManifoldWorld(glWorld, {
        getScrollProgress: () => flightState.progress,
        reducedMotion: prefersReducedMotion(),
        onReady: () => {
          if (tierLabel) tierLabel.textContent = 'MANIFOLD LIVE';
        },
        onFallback: () => {
          worldApi = null;
          if (tierLabel) tierLabel.textContent = 'STATIC SCHEMATIC';
        },
      });
      worldApi.setShapValues(currentShap);
      worldApi.setAlphaRegime(currentRegime);
      UPSTREAMS.forEach((node, i) => worldApi?.setRouterNodeAlive(i, node.alive));
      const pauseButton = document.querySelector<HTMLButtonElement>('[data-motion-toggle]');
      if (pauseButton) {
        pauseButton.hidden = false;
        pauseButton.addEventListener('click', () => {
          const paused = pauseButton.getAttribute('aria-pressed') !== 'true';
          pauseButton.setAttribute('aria-pressed', String(paused));
          pauseButton.textContent = paused ? 'Resume 3D' : 'Pause 3D';
          worldApi?.setPaused(paused);
        });
      }
    } catch {
      worldApi = null;
      if (tierLabel) tierLabel.textContent = 'STATIC SCHEMATIC';
    }

    shapeButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const shape = (btn.dataset.shape as ParticleShape) || 'sphere';
        worldApi?.setHeroMode(shape);
        shapeButtons.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      });
    });

    if (!worldApi) document.querySelector<HTMLElement>('[data-mode-controls]')?.setAttribute('hidden', '');
    requestAnimationFrame(() => ScrollTrigger.refresh());
  });
} else {
  document.querySelector<HTMLElement>('[data-mode-controls]')?.setAttribute('hidden', '');
  if (tierLabel) tierLabel.textContent = 'STATIC SCHEMATIC';
  shapeButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      shapeButtons.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    });
  });
}
