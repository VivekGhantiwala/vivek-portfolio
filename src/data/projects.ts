export interface ProjectCaseStudy {
  id: string;
  index: string;
  title: string;
  subtitle: string;
  roleType: 'primary-ai' | 'systems' | 'exploration';
  visibleBadge: string;
  stack: string[];
  problem: string;
  approach: string;
  implementedStatus: string;
  tradeoff: string;
  repoUrl: string | null;
  repoLabel: string;
}

export const PROJECTS: ProjectCaseStudy[] = [
  {
    id: 'datapilot-ai',
    index: '01',
    title: 'DataPilot-AI',
    subtitle: 'Local-First Python AutoML, Baseline Auditing & SHAP',
    roleType: 'primary-ai',
    visibleBadge: 'PUBLIC REPO · AI / ML',
    stack: ['Python ≥3.11', 'scikit-learn', 'XGBoost', 'SHAP', 'LIME', 'CLI + Studio'],
    problem:
      'Exploratory ML projects often stop at an opaque accuracy score without checking whether a DummyClassifier/Regressor naive baseline beats the model or explaining which features actually drive predictions.',
    approach:
      'Built a loopback-only (127.0.0.1) Python engine, CLI, and Studio UI that profiles CSV datasets, enforces row/cell-accounted preprocessing, benchmarks estimators against a naive baseline, attaches SHAP/LIME attributions, and exports standalone .py/.ipynb pipelines with zero datapilot imports.',
    implementedStatus:
      'Implemented: deterministic profiler, naive-baseline benchmarking, SHAP/LIME attribution, statsmodels time-series tools, and standalone pipeline export on GitHub.',
    tradeoff:
      'Capped interactive Studio AutoML runs at 10k rows locally over heavy cloud orchestration so sensitive datasets never leave the machine; next iteration adds stratified time-series split presets.',
    repoUrl: 'https://github.com/VivekGhantiwala/DataPilot-AI',
    repoLabel: 'GitHub · DataPilot-AI',
  },
  {
    id: 'alphasentry',
    index: '02',
    title: 'AlphaSentry',
    subtitle: 'Leakage-Aware Quantitative Research & Signal Room',
    roleType: 'primary-ai',
    visibleBadge: 'PUBLIC REPO · QUANT ML',
    stack: ['Python ≥3.11', 'FastAPI', 'React 19', 'lightweight-charts', 'pytest (832)'],
    problem:
      'Market forecast experiments frequently leak future bars or present raw backtest equity curves without purging validation gaps or testing honestly against prior-return baselines.',
    approach:
      'Architected Signal Room separating deterministic synthetic fixtures, frozen Prediction records, and bounded live data using expanding-window purged walk-forward folds (1-session purge gap), European options Greeks, and TradingView charts.',
    implementedStatus:
      'Implemented: FastAPI + React 19 workspace, purged walk-forward evaluation (honestly scoring 0.00pp over baseline on synthetic random walks), and 832 Python + 113 frontend tests on GitHub.',
    tradeoff:
      'Prioritized fast local cash-market research scripts and strict anti-leakage hygiene over real-time tick ingestion; adding walk-forward slippage modeling would tighten execution realism.',
    repoUrl: 'https://github.com/VivekGhantiwala/AlphaSentry',
    repoLabel: 'GitHub · AlphaSentry',
  },
  {
    id: 'llm-router',
    index: '03',
    title: 'Local Inference Gateway Stack',
    subtitle: 'puter-gateway · routix-proxy · nim-proxy Local Routers',
    roleType: 'primary-ai',
    visibleBadge: 'LOCAL · IN PROGRESS',
    stack: ['FastAPI', 'httpx', 'LiteLLM', 'SSE Streaming', '429 Key Cooldowns'],
    problem:
      'Free and tiered LLM API providers drop silently, return non-streaming JSON, inject incompatible schema keys (reasoning_content), or hit 429 rate limits mid-workflow.',
    approach:
      'Built local OpenAI-compatible loopback proxies (puter-gateway SSE synthesis, routix-proxy payload normalization, nim-proxy thread-safe 5-key rotation with 429 cooldowns) and am unifying them under a single health-probing gateway.',
    implementedStatus:
      'Implemented locally as standalone Python/FastAPI & LiteLLM proxies; unified health-probe router dashboard is in active local development.',
    tradeoff:
      'Keeping routing and cooldown state in-memory minimizes localhost overhead (<1ms) at the cost of resetting provider health history on restart.',
    repoUrl: null,
    repoLabel: 'Local System (In Progress)',
  },
  {
    id: 'freshconnect',
    index: '04',
    title: 'FreshConnect',
    subtitle: 'MERN Real-Time Food Marketplace (BCA Major Project)',
    roleType: 'systems',
    visibleBadge: 'PUBLIC REPO · FULL-STACK',
    stack: ['MongoDB', 'Express', 'React', 'Node.js'],
    problem:
      'Perishable inventory goes unsold when local vendors lack a lightweight mechanism to list urgent discounted stock and track live order fulfillment.',
    approach:
      'Implemented a full-stack MERN marketplace featuring real-time inventory updates, urgent clearance listings, order state tracking, and an administrative console.',
    implementedStatus:
      'Implemented: end-to-end vendor, customer, and admin workflows in public GitHub repository.',
    tradeoff:
      'Used REST polling for order status simplicity during initial build; migrating inventory locks to atomic MongoDB transactions + WebSockets would scale high-concurrency drops.',
    repoUrl: 'https://github.com/VivekGhantiwala/FreshConnect',
    repoLabel: 'GitHub · FreshConnect',
  },
  {
    id: 'yumyumrank',
    index: '05',
    title: 'YumYumRank',
    subtitle: 'Nutritional Scoring & Healthier Alternative Engine',
    roleType: 'systems',
    visibleBadge: 'PUBLIC REPO · FULL-STACK',
    stack: ['JavaScript', 'Nutrition Scoring', 'REST API'],
    problem:
      'Packaged food labels obscure sugar, sodium, and additive tradeoffs behind inconsistent serving sizes.',
    approach:
      'Built a full-stack food rating application computing per-100g nutritional profiles and surfacing lower-impact alternatives.',
    implementedStatus:
      'Implemented: nutritional breakdown interface and alternative recommendations on GitHub.',
    tradeoff:
      'Rule-based scoring gives transparent explanations over opaque ML ratings; integrating barcode OCR would eliminate manual item lookup.',
    repoUrl: 'https://github.com/VivekGhantiwala/YumYumRank',
    repoLabel: 'GitHub · YumYumRank',
  },
  {
    id: 'owasp-oss',
    index: '06',
    title: 'OWASP Architecture Studies',
    subtitle: 'Nest · Nettacker · OpenCRE Local Codebase Explorations',
    roleType: 'exploration',
    visibleBadge: 'FORKED & STUDIED · NO UPSTREAM PRS',
    stack: ['Python', 'Security Tooling', 'Open-Source Reading'],
    problem:
      'Understanding production security automation and vulnerability knowledge graphs requires inspecting real multi-module open-source repositories locally.',
    approach:
      'Forked and ran OWASP Nest, Nettacker, and OpenCRE locally to study scanner orchestration, plugin schemas, and contributor workflows (no merged upstream PRs yet).',
    implementedStatus:
      'Local study forks only — read, built, and traced upstream architecture; not authored code.',
    tradeoff:
      'Focused on tracing data models and scanner hooks before attempting upstream patches; targeting self-contained test-coverage PRs next.',
    repoUrl: 'https://github.com/VivekGhantiwala?tab=repositories',
    repoLabel: 'GitHub · Public Forks',
  },
];
