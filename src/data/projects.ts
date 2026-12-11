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
    subtitle: 'Local-First Tabular AutoML & SHAP Explainability',
    roleType: 'primary-ai',
    visibleBadge: 'PUBLIC REPO · AI / ML',
    stack: ['Python', 'scikit-learn', 'SHAP', 'AutoML', 'CLI + Web UI'],
    problem:
      'Exploratory ML projects often stop at an opaque accuracy score without checking whether a simple baseline beats the model or explaining which features actually drive predictions.',
    approach:
      'Built a unified Python library, CLI, and web UI that profiles CSV datasets, applies cleaning steps, benchmarks candidate estimators against a naive baseline, attaches SHAP attribution, and exports reproducible Python pipeline code.',
    implementedStatus:
      'Implemented: automated profiling, cleaning, naive-baseline comparison, SHAP explanations, and exported pipeline generation in public GitHub repository.',
    tradeoff:
      'Chose scikit-learn + SHAP locally over heavy cloud AutoML orchestration so sensitive datasets never leave the machine; next iteration would add stratified time-series split presets.',
    repoUrl: 'https://github.com/VivekGhantiwala/DataPilot-AI',
    repoLabel: 'GitHub · DataPilot-AI',
  },
  {
    id: 'alphasentry',
    index: '02',
    title: 'AlphaSentry',
    subtitle: 'Quantitative Market Research & Forecast Evaluation',
    roleType: 'primary-ai',
    visibleBadge: 'PUBLIC REPO · QUANT ML',
    stack: ['Python', 'Time-Series', 'NSE Cash Study', 'Forecast Eval'],
    problem:
      'Market forecast experiments frequently leak future bars or present raw backtest equity curves without structured synthetic evaluation across market regimes.',
    approach:
      'Structured a market research workspace pairing daily market charts with synthetic forecast evaluation harnesses and a dedicated local NSE cash study pipeline.',
    implementedStatus:
      'Implemented: daily chart tooling, synthetic forecast evaluation framework, and local NSE cash study scripts on GitHub.',
    tradeoff:
      'Prioritized fast local cash-market research scripts over real-time tick ingestion; adding walk-forward slippage modeling would tighten execution realism.',
    repoUrl: 'https://github.com/VivekGhantiwala/AlphaSentry',
    repoLabel: 'GitHub · AlphaSentry',
  },
  {
    id: 'llm-router',
    index: '03',
    title: 'llm-router',
    subtitle: 'Unified Multi-Provider Localhost LLM Gateway',
    roleType: 'primary-ai',
    visibleBadge: 'LOCAL · UNRELEASED',
    stack: ['Node / TypeScript', 'HTTP Proxy', 'Health Probing', 'OpenAI-Compat'],
    problem:
      'Free and tiered LLM API providers drop silently or rate-limit mid-session, forcing manual endpoint and API-key swaps across coding and agent workflows.',
    approach:
      'Designed a unified localhost OpenAI-compatible router that runs periodic health probes across configured providers, tracks live/dead model availability, and routes requests strictly to healthy upstreams.',
    implementedStatus:
      'In-progress local system: core provider dashboard, health probing, and alive-only routing; circuit-breaker backoff tuning and public release are planned.',
    tradeoff:
      'Keeping routing state in-memory minimizes local proxy latency (<1ms overhead) at the cost of resetting provider health history on process restart.',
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
