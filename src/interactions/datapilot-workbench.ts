export type DataPilotPresetKey = 'churn' | 'credit' | 'sensor';

interface PresetData {
  baselineLabel: string;
  modelLabel: string;
  winner: string;
  shap: Array<{ feature: string; value: number }>;
  code: string;
}

const PRESETS: Record<DataPilotPresetKey, PresetData> = {
  churn: {
    baselineLabel: 'Naive Mode',
    modelLabel: 'HistGBDT + SHAP',
    winner: 'Exported CLI',
    shap: [
      { feature: 'Tenure (mo)', value: -0.44 },
      { feature: 'Monthly Fee', value: 0.36 },
      { feature: 'Support Calls', value: 0.29 },
      { feature: 'Contract Type', value: -0.21 },
    ],
    code: `pipe = Pipeline([
  ("clean", SimpleImputer(strategy="median")),
  ("model", HistGradientBoostingClassifier(max_depth=5))
])
explainer = shap.TreeExplainer(pipe["model"])`,
  },
  credit: {
    baselineLabel: 'Stratified',
    modelLabel: 'Calib. RF',
    winner: 'Web + CLI',
    shap: [
      { feature: 'Debt Ratio', value: 0.51 },
      { feature: 'Utilization', value: 0.38 },
      { feature: 'Account Age', value: -0.27 },
      { feature: 'On-Time Streak', value: -0.19 },
    ],
    code: `pipe = Pipeline([
  ("scale", RobustScaler()),
  ("model", RandomForestClassifier(n_estimators=200))
])
# Audit against DummyClassifier on a held-out split`,
  },
  sensor: {
    baselineLabel: 'Persistence',
    modelLabel: 'Ridge + Lags',
    winner: 'Python Lib',
    shap: [
      { feature: 'Temp Drift', value: 0.48 },
      { feature: 'RMS Vib (t-1)', value: 0.34 },
      { feature: 'Duty Cycle', value: 0.22 },
      { feature: 'Ambient Sync', value: -0.16 },
    ],
    code: `pipe = Pipeline([
  ("scale", StandardScaler()),
  ("model", RidgeClassifier(alpha=1.2))
])
# Illustrative pipeline; lag features prepared beforehand`,
  },
};

export function mountDataPilotWorkbench(onPresetValues?: (values: number[]) => void): () => void {
  const shapList = document.getElementById('dp-shap-list');
  const metricsEl = document.getElementById('dp-metrics');
  const codeEl = document.getElementById('dp-code');
  const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-dp-preset]'));
  if (!shapList || !metricsEl || !codeEl || buttons.length === 0) return () => {};

  const renderPreset = (key: DataPilotPresetKey) => {
    const p = PRESETS[key];
    onPresetValues?.(p.shap.map((s) => s.value));
    if (!shapList.children.length) {
      shapList.innerHTML = p.shap.map(() => `<div class="shap-row">
        <span class="mono" style="color:var(--ink-light-muted);font-size:10.5px;"></span>
        <div class="shap-track"><div class="shap-fill"></div></div>
        <span class="mono" style="text-align:right;"></span></div>`).join('');
    }
    p.shap.forEach((item, i) => {
      const row = shapList.children[i] as HTMLElement;
      const fill = row.querySelector<HTMLElement>('.shap-fill')!;
      row.children[0].textContent = item.feature;
      row.children[2].textContent = item.value >= 0 ? `+${item.value.toFixed(2)}` : item.value.toFixed(2);
      (row.children[2] as HTMLElement).style.color = item.value < 0 ? 'var(--live)' : 'var(--signal)';
      fill.classList.toggle('is-neg', item.value < 0);
      fill.style.transform = `scaleX(${Math.min(1, Math.abs(item.value) / 0.6)})`;
      fill.style.transformOrigin = item.value < 0 ? 'right center' : 'left center';
      fill.style.left = item.value < 0 ? '0' : '50%';
    });

    metricsEl.innerHTML = `
      <div class="metric-cell">
        <span class="mono" style="color:var(--ink-light-subtle);">BASELINE</span>
        <strong>${p.baselineLabel}</strong>
      </div>
      <div class="metric-cell">
        <span class="mono" style="color:var(--ink-light-subtle);">EVALUATOR</span>
        <strong>${p.modelLabel}</strong>
      </div>
      <div class="metric-cell">
        <span class="mono" style="color:var(--ink-light-subtle);">SURFACE</span>
        <strong style="color:var(--signal);">${p.winner}</strong>
      </div>`;

    codeEl.textContent = p.code;
  };

  const listeners: Array<() => void> = [];
  buttons.forEach((btn) => {
    const onClick = () => {
      const key = (btn.dataset.dpPreset as DataPilotPresetKey) || 'churn';
      renderPreset(key);
      buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    };
    btn.addEventListener('click', onClick);
    listeners.push(() => btn.removeEventListener('click', onClick));
  });

  renderPreset('churn');
  return () => listeners.forEach((fn) => fn());
}
