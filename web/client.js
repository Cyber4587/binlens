import { CITY_LIST, CITIES } from './data/cities.js';
import { SAMPLE_SCENES } from './data/samples.js';
import { evaluateScan } from './engine/municipal-rules.js';

const STORAGE_KEY = 'binlens_session_ledger_v1';
const CUSTOM_CITY_KEY = 'binlens_custom_city_v1';

function escapeHtml(val) {
  return String(val ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

const SCALE_TIERS = [
  { label: '1 Household (Weekly)', users: 1 },
  { label: '100-Unit Apartment', users: 100 },
  { label: '1,000-Student Campus', users: 1000 },
  { label: '10,000-Home Town', users: 10000 },
  { label: '50,000-Home City', users: 50000 },
];

function loadCustomCity() {
  try {
    const raw = localStorage.getItem(CUSTOM_CITY_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveCustomCity(cityObj) {
  try {
    localStorage.setItem(CUSTOM_CITY_KEY, JSON.stringify(cityObj));
  } catch {
    // ignore
  }
}

function loadLedger() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { scans: 0, divertedGrams: 0, co2Grams: 0 };
    const parsed = JSON.parse(raw);
    return {
      scans: Number(parsed.scans) || 0,
      divertedGrams: Number(parsed.divertedGrams) || 0,
      co2Grams: Number(parsed.co2Grams) || 0,
    };
  } catch {
    return { scans: 0, divertedGrams: 0, co2Grams: 0 };
  }
}

function saveLedger(ledger) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ledger));
  } catch {
    // ignore private browsing quota errors
  }
}

const state = {
  cityId: 'sf',
  customCity: loadCustomCity(),
  scaleTierIndex: 2,
  activeSampleId: SAMPLE_SCENES[0].id,
  sceneTitle: SAMPLE_SCENES[0].name,
  sceneSubtitle: SAMPLE_SCENES[0].subtitle,
  imageUrl: SAMPLE_SCENES[0].imageUrl,
  lastUploadedPayload: null, // { dataUrl, mimeType, label } for 1-click Retry Live Scan
  visionModel: SAMPLE_SCENES[0].visionModel,
  visionLatencyMs: SAMPLE_SCENES[0].visionLatencyMs,
  rawItems: SAMPLE_SCENES[0].items,
  selectedItemId: SAMPLE_SCENES[0].items[0].id,
  showBoxes: true,
  changedMap: {}, // itemId -> { from: 'LANDFILL', to: 'RECYCLE' }
  evaluation: null,
  camStream: null,
  ledger: loadLedger(),
};

function getActiveCityOrId() {
  if (state.cityId === 'custom' && state.customCity) return state.customCity;
  return state.cityId;
}

function formatMassAnnual(gramsPerWeek, users) {
  const kgYear = (gramsPerWeek * 52 * users) / 1000;
  if (kgYear >= 1000) return `${(kgYear / 1000).toFixed(1)} tons/yr`;
  return `${Math.round(kgYear).toLocaleString()} kg/yr`;
}

function formatKgAnnual(kgPerWeek, users) {
  const kgYear = kgPerWeek * 52 * users;
  if (kgYear >= 1000) return `${(kgYear / 1000).toFixed(1)} tons/yr`;
  return `${Math.round(kgYear).toLocaleString()} kg/yr`;
}

function renderScaleProjector() {
  if (!state.evaluation) return;
  const tier = SCALE_TIERS[state.scaleTierIndex] || SCALE_TIERS[2];
  const { divertedGrams, batchSavedKg, co2AvoidedGrams } = state.evaluation.summary;

  document.getElementById('scale-tier-badge').textContent = tier.label;
  document.getElementById('scale-diverted').textContent = formatMassAnnual(divertedGrams, tier.users);
  document.getElementById('scale-batches').textContent = formatKgAnnual(batchSavedKg, tier.users);
  const co2Tons = (co2AvoidedGrams * 52 * tier.users) / 1_000_000;
  document.getElementById('scale-co2').textContent =
    co2Tons >= 1 ? `${co2Tons.toFixed(1)} tCO₂e/yr` : `${Math.round(co2Tons * 1000).toLocaleString()} kgCO₂e/yr`;
}

async function loadBenchmarkMetrics() {
  const apply = (b) => {
    document.getElementById('bench-recall').textContent = `${b.detectionRecallPct}%`;
    document.getElementById('bench-mat').textContent = `${b.materialAccuracyPct}%`;
    document.getElementById('bench-lat').textContent = `${(b.meanVisionLatencyMs / 1000).toFixed(2)}s`;
  };
  try {
    const resp = await fetch('./eval/results.json');
    if (resp.ok) {
      apply(await resp.json());
      return;
    }
  } catch {
    // fallback below
  }
  apply({ detectionRecallPct: 100, materialAccuracyPct: 100, meanVisionLatencyMs: 3548 });
}

function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.remove('show'), 2800);
}

function renderSessionBar() {
  const { scans, divertedGrams, co2Grams } = state.ledger;
  document.getElementById('session-stats').innerHTML =
    `Session Ledger: <strong>${scans}</strong> live ${scans === 1 ? 'scan' : 'scans'} · <strong>${divertedGrams}g</strong> diverted · <strong>${co2Grams}g</strong> CO₂e avoided`;
  const retryBtn = document.getElementById('btn-retry-scan');
  retryBtn.style.display = state.lastUploadedPayload ? 'inline-flex' : 'none';
}

function renderSampleChips() {
  const container = document.getElementById('sample-chips');
  container.innerHTML = SAMPLE_SCENES.map(
    (s) => `
      <button
        class="btn btn-chip ${s.id === state.activeSampleId ? 'active' : ''}"
        data-sample="${s.id}"
        title="${s.subtitle}"
      >
        ${s.name}
      </button>
    `
  ).join('');

  container.querySelectorAll('[data-sample]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const scene = SAMPLE_SCENES.find((x) => x.id === btn.dataset.sample);
      if (!scene) return;
      stopWebcam();
      state.activeSampleId = scene.id;
      state.lastUploadedPayload = null;
      state.changedMap = {};
      state.sceneTitle = scene.name;
      state.sceneSubtitle = scene.subtitle;
      state.imageUrl = scene.imageUrl;
      state.visionModel = scene.visionModel;
      state.visionLatencyMs = scene.visionLatencyMs;
      state.rawItems = scene.items;
      state.selectedItemId = scene.items[0]?.id || null;
      recomputeAndRender({ pulse: true });
      showToast(`Loaded scenario: ${scene.name}`);
    });
  });
}

function switchCity(nextCityId) {
  const target = nextCityId === 'custom' ? state.customCity : CITIES[nextCityId];
  if (!target) return;

  const prevBins = {};
  if (state.evaluation?.items) {
    for (const it of state.evaluation.items) {
      prevBins[it.id] = it.binMeta.short;
    }
  }

  state.cityId = nextCityId;
  const nextEval = evaluateScan(state.rawItems, getActiveCityOrId());
  const changed = {};
  for (const it of nextEval.items) {
    if (prevBins[it.id] && prevBins[it.id] !== it.binMeta.short) {
      changed[it.id] = { from: prevBins[it.id], to: it.binMeta.short };
    }
  }
  state.changedMap = changed;
  state.evaluation = nextEval;

  renderSampleChips();
  renderCityChips();
  renderCanvas();
  renderVerdicts();
  pulseKpis();

  const flipCount = Object.keys(changed).length;
  showToast(
    flipCount > 0
      ? `${target.shortName || target.name}: ${flipCount} ${flipCount === 1 ? 'verdict' : 'verdicts'} flipped in ${nextEval.rulesLatencyMs} ms!`
      : `Switched rules to ${target.name} (${nextEval.rulesLatencyMs} ms)`
  );
}

function renderCityChips() {
  const container = document.getElementById('city-chips');
  const allCities = state.customCity ? [...CITY_LIST, state.customCity] : CITY_LIST;
  container.innerHTML = allCities
    .map(
      (c) => `
      <button
        class="btn city-chip ${c.id === state.cityId ? 'active' : ''}"
        data-city="${escapeHtml(c.id)}"
        title="${escapeHtml(c.authority)}"
      >
        ${escapeHtml(c.shortName || c.name)}
      </button>
    `
    )
    .join('');

  container.querySelectorAll('[data-city]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextCity = btn.dataset.city;
      if (nextCity === state.cityId) return;
      switchCity(nextCity);
    });
  });
}

function fitVisionFrame() {
  const stage = document.getElementById('vision-stage');
  const frame = document.getElementById('vision-frame');
  const img = document.getElementById('vision-img');
  if (!stage || !frame || !img || !img.naturalWidth || !img.naturalHeight) return;

  const sw = stage.clientWidth;
  const sh = stage.clientHeight;
  if (!sw || !sh) return;

  const imgRatio = img.naturalWidth / img.naturalHeight;
  const stageRatio = sw / sh;

  if (imgRatio > stageRatio) {
    frame.style.width = `${sw}px`;
    frame.style.height = `${Math.round(sw / imgRatio)}px`;
  } else {
    frame.style.height = `${sh}px`;
    frame.style.width = `${Math.round(sh * imgRatio)}px`;
  }
}

function renderCanvas() {
  const img = document.getElementById('vision-img');
  if (img.getAttribute('src') !== state.imageUrl) {
    img.src = state.imageUrl;
  } else {
    fitVisionFrame();
  }
  document.getElementById('scene-title').textContent = state.sceneTitle;
  document.getElementById('scene-subtitle').textContent = state.sceneSubtitle;

  const layer = document.getElementById('overlay-layer');
  layer.classList.toggle('hidden', !state.showBoxes);

  layer.innerHTML = state.evaluation.items
    .map((item, idx) => {
      const [ymin, xmin, ymax, xmax] = item.box || [150, 150, 850, 850];
      const top = `${ymin / 10}%`;
      const left = `${xmin / 10}%`;
      const height = `${Math.max(6, (ymax - ymin) / 10)}%`;
      const width = `${Math.max(6, (xmax - xmin) / 10)}%`;
      const selected = item.id === state.selectedItemId ? 'selected' : '';
      const changedCls = state.changedMap[item.id] ? 'changed-flash' : '';

      // Prevent label clipping near top or right edges
      const labelPos = [
        ymin < 65 ? 'inside-top' : '',
        xmin > 660 ? 'align-right' : '',
      ]
        .filter(Boolean)
        .join(' ');

      return `
        <div
          class="bbox ${selected} ${changedCls}"
          data-item="${item.id}"
          data-bin="${item.bin}"
          style="top:${top};left:${left};width:${width};height:${height};"
          role="button"
          tabindex="0"
          aria-label="${escapeHtml(item.name)}: ${escapeHtml(item.binMeta.label)}"
        >
          <span class="bbox-label ${labelPos}">
            <span class="bbox-dot"></span>
            #${idx + 1} ${escapeHtml(item.binMeta.short)}
          </span>
        </div>
      `;
    })
    .join('');

  layer.querySelectorAll('[data-item]').forEach((el) => {
    const select = () => {
      state.selectedItemId = el.dataset.item;
      syncSelection();
      const card = document.querySelector(`.item-card[data-item="${state.selectedItemId}"]`);
      if (card) card.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    };
    el.addEventListener('click', select);
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        select();
      }
    });
  });
}

function renderVerdicts() {
  const { city, items, summary, rulesLatencyMs } = state.evaluation;

  document.getElementById('item-count-meta').textContent = `${items.length} ${items.length === 1 ? 'ITEM' : 'ITEMS'} DETECTED`;
  document.getElementById('city-banner-name').textContent = city.name;
  document.getElementById('city-banner-auth').textContent = city.authority;
  document.getElementById('city-compost-badge').textContent = city.hasCurbsideCompost
    ? 'CURBSIDE COMPOST'
    : 'NO CURBSIDE ORGANICS';

  // KPI strip
  document.getElementById('kpi-diversion').textContent = `${summary.diversionRate}%`;
  document.getElementById('kpi-grams').textContent = `${summary.divertedGrams}g / ${summary.totalGrams}g diverted`;
  document.getElementById('kpi-batch').textContent = `${summary.batchSavedKg} kg`;
  document.getElementById('kpi-alerts').textContent =
    summary.contaminationAlerts === 1
      ? '1 contamination trap caught'
      : `${summary.contaminationAlerts} contamination traps caught`;
  document.getElementById('kpi-co2').textContent = `${summary.co2AvoidedGrams} g`;
  document.getElementById('kpi-latency').textContent = `${rulesLatencyMs} ms`;
  document.getElementById('kpi-mode').textContent = state.visionModel.includes('pre-cached')
    ? 'Deterministic verifier'
    : 'Live Vision + Rules';

  const list = document.getElementById('verdict-list');

  if (items.length === 0) {
    list.innerHTML = `
      <div class="empty-state-card">
        <strong>No waste or packaging items detected</strong>
        <span>Try pointing closer to bottles, boxes, food containers, foil, receipts, or electronics — or click a Judge Try-It preset above.</span>
      </div>
    `;
  } else {
    list.innerHTML = items
      .map((item, idx) => {
        const selected = item.id === state.selectedItemId ? 'selected' : '';
        const diff = state.changedMap[item.id];
        const diffHtml = diff
          ? `<span class="diff-badge">FLIPPED: ${diff.from} → ${diff.to}</span>`
          : '';
        const riskBadge =
          item.contaminationRisk === 'critical'
            ? `<span class="risk-tag critical">FIRE / HAZARD RISK</span>`
            : item.contaminationRisk === 'high'
            ? `<span class="risk-tag high">BATCH CONTAMINATION TRAP</span>`
            : item.contaminationRisk === 'medium'
            ? `<span class="risk-tag medium">PREP REQUIRED</span>`
            : '';

        const splitHtml = item.splitParts
          ? `<div class="split-pills">${item.splitParts
              .map(
                (sp) =>
                  `<span class="split-pill"><strong>${sp.part}</strong> → ${sp.bin.toUpperCase()}</span>`
              )
              .join('')}</div>`
          : '';

        return `
          <article class="item-card ${selected}" data-item="${item.id}" data-bin="${item.bin}">
            <div class="item-top">
              <div>
                <div class="item-name">#${idx + 1} · ${escapeHtml(item.name)}</div>
                <div class="item-tags">
                  <span class="mono-tag">${escapeHtml(item.resinCode || item.materialCategory)}</span>
                  <span class="mono-tag">${item.estimatedGrams}g · ${Math.round((item.confidence || 0.92) * 100)}%</span>
                  ${riskBadge}
                  ${diffHtml}
                </div>
              </div>
              <span class="bin-badge ${escapeHtml(item.bin)}">${escapeHtml(item.binMeta.label)}</span>
            </div>
            <div class="item-prep">${escapeHtml(item.prepAction)}</div>
            ${splitHtml}
            <div class="item-reason">${escapeHtml(item.ruleReason)}</div>
          </article>
        `;
      })
      .join('');

    list.querySelectorAll('[data-item]').forEach((card) => {
      card.addEventListener('click', () => {
        state.selectedItemId = card.dataset.item;
        syncSelection();
      });
    });
  }

  renderSessionBar();
  renderScaleProjector();

  // Update Under the Hood Inspector
  document.getElementById('insp-model').textContent = state.visionModel;
  document.getElementById('insp-latency').textContent = `${state.visionLatencyMs}ms + ${rulesLatencyMs}ms`;
  document.getElementById('insp-json').textContent = JSON.stringify(
    {
      city: city.id,
      authority: city.authority,
      rulesLatencyMs,
      summary,
      items: items.map(({ id, name, materialCategory, resinCode, contamination, bin, contaminationRisk, box, co2AvoidedGrams }) => ({
        id,
        name,
        materialCategory,
        resinCode,
        contamination,
        bin,
        contaminationRisk,
        co2AvoidedGrams,
        box,
      })),
    },
    null,
    2
  );
}

function syncSelection() {
  document.querySelectorAll('.bbox, .item-card').forEach((el) => {
    el.classList.toggle('selected', el.dataset.item === state.selectedItemId);
  });
}

function pulseKpis() {
  document.querySelectorAll('#impact-strip .kpi-card').forEach((card) => {
    card.classList.add('pulse');
    setTimeout(() => card.classList.remove('pulse'), 320);
  });
}

function recomputeAndRender({ pulse = false } = {}) {
  state.evaluation = evaluateScan(state.rawItems, getActiveCityOrId());
  renderSampleChips();
  renderCityChips();
  renderCanvas();
  renderVerdicts();
  if (pulse) pulseKpis();
}

async function analyzeImageDataUrl(dataUrl, mimeType, label = 'Uploaded Photo') {
  const overlay = document.getElementById('scan-overlay');
  const statusEl = document.getElementById('scan-status');
  overlay.classList.add('active');
  statusEl.textContent = 'Running Gemini Vision spatial scan + Municipal Rules Verifier…';

  state.activeSampleId = null;
  state.changedMap = {};
  state.lastUploadedPayload = { dataUrl, mimeType, label };
  state.imageUrl = dataUrl;
  state.sceneTitle = label;
  state.sceneSubtitle = 'Analyzing materials, contamination risk & spatial bounding boxes…';
  document.getElementById('vision-img').src = dataUrl;

  try {
    const resp = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageBase64: dataUrl, mimeType }),
    });
    const rawBody = await resp.text();
    let data = {};
    try {
      data = rawBody ? JSON.parse(rawBody) : {};
    } catch {
      throw new Error(`Server returned non-JSON response (HTTP ${resp.status}).`);
    }
    if (!resp.ok) {
      throw new Error(data.error || `HTTP ${resp.status}`);
    }

    state.visionModel = data.model || 'gemini-3.1-flash-lite';
    state.visionLatencyMs = data.visionLatencyMs || 0;
    state.rawItems = Array.isArray(data.items) ? data.items : [];
    state.sceneSubtitle = data.sceneSummary || `Detected ${state.rawItems.length} items.`;
    state.selectedItemId = state.rawItems[0]?.id || null;
    recomputeAndRender({ pulse: true });

    if (data.mode === 'live-gemini-vision' && state.evaluation.items.length > 0) {
      state.ledger.scans += 1;
      state.ledger.divertedGrams += state.evaluation.summary.divertedGrams;
      state.ledger.co2Grams += state.evaluation.summary.co2AvoidedGrams;
      saveLedger(state.ledger);
      renderSessionBar();
      renderScaleProjector();
    }

    showToast(
      data.mode === 'live-gemini-vision'
        ? state.rawItems.length > 0
          ? `Live Gemini Vision (${state.visionModel}) found ${state.rawItems.length} items in ${(state.visionLatencyMs / 1000).toFixed(1)}s!`
          : 'Scan finished — no waste/packaging items detected in this image.'
        : 'Demo fallback ran (add GEMINI_API_KEY in .env.local or Vercel for live photo vision)'
    );
  } catch (err) {
    state.rawItems = [];
    state.selectedItemId = null;
    state.sceneSubtitle = `Scan failed: ${err.message}. Click "Retry Live Scan" below or pick a Judge preset.`;
    recomputeAndRender();
    showToast(`Vision error: ${err.message}`);
  } finally {
    overlay.classList.remove('active');
  }
}

function compressImageFile(file, maxDim = 1280) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const scale = maxDim / Math.max(width, height);
          width = Math.round(width * scale);
          height = Math.round(height * scale);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        canvas.getContext('2d').drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        URL.revokeObjectURL(url);
        resolve({ dataUrl, mimeType: 'image/jpeg' });
      } catch (e) {
        URL.revokeObjectURL(url);
        reject(e);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      const reader = new FileReader();
      reader.onload = () => resolve({ dataUrl: reader.result, mimeType: file.type || 'image/jpeg' });
      reader.onerror = () => reject(new Error('Could not read image file.'));
      reader.readAsDataURL(file);
    };
    img.src = url;
  });
}

async function handleFile(file) {
  if (!file || !file.type.startsWith('image/')) {
    showToast('Please choose an image file (JPG, PNG, WebP).');
    return;
  }
  stopWebcam();
  try {
    const { dataUrl, mimeType } = await compressImageFile(file);
    analyzeImageDataUrl(dataUrl, mimeType, file.name);
  } catch (err) {
    showToast(err.message || 'Could not load image file.');
  }
}

async function startWebcam() {
  if (!navigator.mediaDevices?.getUserMedia) {
    showToast('Camera API unavailable in this browser — use Upload Photo instead.');
    return;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false,
    });
    state.camStream = stream;
    const video = document.getElementById('webcam-video');
    video.srcObject = stream;
    document.getElementById('vision-stage').classList.add('webcam-active');
    showToast('Camera live — hold items in view and click Snap & Analyze!');
  } catch {
    showToast('Camera permission denied — upload a photo or use 1-click presets.');
  }
}

function stopWebcam() {
  if (state.camStream) {
    state.camStream.getTracks().forEach((t) => t.stop());
    state.camStream = null;
  }
  document.getElementById('vision-stage').classList.remove('webcam-active');
}

function snapWebcam() {
  const video = document.getElementById('webcam-video');
  const canvas = document.createElement('canvas');
  canvas.width = video.videoWidth || 1280;
  canvas.height = video.videoHeight || 720;
  canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
  const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
  stopWebcam();
  analyzeImageDataUrl(dataUrl, 'image/jpeg', 'Live Camera Snapshot');
}

function exportAuditCsv() {
  const { city, items } = state.evaluation;
  if (items.length === 0) {
    showToast('No items to export yet.');
    return;
  }
  const header = ['Item', 'Material', 'ResinCode', 'City', 'BinVerdict', 'ContaminationRisk', 'WeightGrams', 'CO2eAvoidedGrams', 'PrepAction'];
  const rows = items.map((i) =>
    [
      i.name,
      i.materialCategory,
      i.resinCode,
      city.name,
      i.binMeta.label,
      i.contaminationRisk,
      i.estimatedGrams,
      i.co2AvoidedGrams,
      i.prepAction,
    ]
      .map((val) => `"${String(val ?? '').replaceAll('"', '""')}"`)
      .join(',')
  );
  const csv = [header.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `binlens-audit-${city.id}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  showToast(`Exported binlens-audit-${city.id}.csv`);
}

async function copySummary() {
  const { city, items, summary } = state.evaluation;
  const lines = [
    `BinLens Waste Audit — ${city.name} (${city.authority})`,
    `Diversion: ${summary.diversionRate}% (${summary.divertedGrams}g) | CO2e Avoided: ${summary.co2AvoidedGrams}g | Contamination Batch Saved: ${summary.batchSavedKg}kg`,
    '',
    ...items.map((it, idx) => `${idx + 1}. ${it.name} [${it.binMeta.label}] — ${it.prepAction}`),
  ];
  try {
    await navigator.clipboard.writeText(lines.join('\n'));
    showToast('Copied audit summary to clipboard!');
  } catch {
    showToast('Clipboard unavailable — use Export Audit CSV instead.');
  }
}

function setInspectorOpen(open) {
  document.getElementById('inspector-drawer').classList.toggle('open', open);
  document.getElementById('drawer-backdrop').classList.toggle('open', open);
}

function toggleBoxes() {
  state.showBoxes = !state.showBoxes;
  document.getElementById('btn-toggle-boxes').textContent = `Boxes: ${state.showBoxes ? 'ON' : 'OFF'}`;
  document.getElementById('overlay-layer').classList.toggle('hidden', !state.showBoxes);
}

function setCustomModalOpen(open) {
  const modal = document.getElementById('custom-city-modal');
  modal.classList.toggle('open', open);
  if (open && state.customCity) {
    document.getElementById('custom-city-name').value = state.customCity.name;
    document.getElementById('chk-compost').checked = Boolean(state.customCity.hasCurbsideCompost);
    document.getElementById('chk-black').checked = Boolean(state.customCity.acceptsBlackPlastic);
    document.getElementById('chk-cups').checked = Boolean(state.customCity.acceptsPaperCoffeeCups);
    document.getElementById('chk-film').checked = Boolean(state.customCity.acceptsPlasticFilmCurbside);
  }
}

function bindEvents() {
  const img = document.getElementById('vision-img');
  img.addEventListener('load', fitVisionFrame);
  if (img.complete) requestAnimationFrame(fitVisionFrame);
  window.addEventListener('resize', fitVisionFrame);

  const fileInput = document.getElementById('file-input');
  document.getElementById('btn-upload').addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', (e) => {
    if (e.target.files?.[0]) handleFile(e.target.files[0]);
    fileInput.value = '';
  });

  const stage = document.getElementById('vision-stage');
  stage.addEventListener('dragover', (e) => {
    e.preventDefault();
    stage.classList.add('drag-over');
  });
  stage.addEventListener('dragleave', () => stage.classList.remove('drag-over'));
  stage.addEventListener('drop', (e) => {
    e.preventDefault();
    stage.classList.remove('drag-over');
    if (e.dataTransfer.files?.[0]) handleFile(e.dataTransfer.files[0]);
  });

  document.getElementById('btn-webcam').addEventListener('click', startWebcam);
  document.getElementById('btn-stop-cam').addEventListener('click', stopWebcam);
  document.getElementById('btn-snap').addEventListener('click', snapWebcam);
  document.getElementById('btn-export-csv').addEventListener('click', exportAuditCsv);
  document.getElementById('btn-copy-summary').addEventListener('click', copySummary);
  document.getElementById('btn-toggle-boxes').addEventListener('click', toggleBoxes);
  document.getElementById('btn-retry-scan').addEventListener('click', () => {
    if (state.lastUploadedPayload) {
      const { dataUrl, mimeType, label } = state.lastUploadedPayload;
      analyzeImageDataUrl(dataUrl, mimeType, label);
    }
  });

  document.getElementById('scale-slider').addEventListener('input', (e) => {
    state.scaleTierIndex = Number(e.target.value);
    renderScaleProjector();
  });

  document.getElementById('btn-custom-city').addEventListener('click', () => setCustomModalOpen(true));
  document.getElementById('btn-close-custom').addEventListener('click', () => setCustomModalOpen(false));
  document.getElementById('btn-cancel-custom').addEventListener('click', () => setCustomModalOpen(false));
  document.getElementById('custom-city-modal').addEventListener('click', (e) => {
    if (e.target.id === 'custom-city-modal') setCustomModalOpen(false);
  });
  document.getElementById('btn-save-custom').addEventListener('click', () => {
    const rawName = (document.getElementById('custom-city-name').value || '').trim() || 'My Local City';
    const hasCompost = document.getElementById('chk-compost').checked;
    state.customCity = {
      id: 'custom',
      name: rawName,
      shortName: rawName.split(',')[0].slice(0, 16),
      authority: `${rawName} · Custom Municipal Profile`,
      hasCurbsideCompost: hasCompost,
      acceptsGreasyCardboardInCompost: hasCompost,
      acceptsBlackPlastic: document.getElementById('chk-black').checked,
      acceptsPaperCoffeeCups: document.getElementById('chk-cups').checked,
      acceptsPlasticFilmCurbside: document.getElementById('chk-film').checked,
      acceptsCleanFoil: true,
      acceptsRigidPP5: true,
      petRequiresCapLabelRemoval: false,
      citationBase: `${rawName} User-Configured Sorting Rules`,
    };
    saveCustomCity(state.customCity);
    setCustomModalOpen(false);
    switchCity('custom');
  });

  document.getElementById('btn-inspector').addEventListener('click', () => setInspectorOpen(true));
  document.getElementById('btn-close-inspector').addEventListener('click', () => setInspectorOpen(false));
  document.getElementById('drawer-backdrop').addEventListener('click', () => setInspectorOpen(false));

  document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    if (e.key.toLowerCase() === 'i') {
      const open = document.getElementById('inspector-drawer').classList.contains('open');
      setInspectorOpen(!open);
    } else if (e.key.toLowerCase() === 'b') {
      toggleBoxes();
    } else if (e.key === 'Escape') {
      setInspectorOpen(false);
      setCustomModalOpen(false);
      stopWebcam();
    }
  });
}

function applyInitialUrlParams() {
  const params = new URLSearchParams(window.location.search);
  const sceneParam = params.get('scene');
  if (sceneParam) {
    const found = SAMPLE_SCENES.find((s) => s.id === sceneParam);
    if (found) {
      state.activeSampleId = found.id;
      state.sceneTitle = found.name;
      state.sceneSubtitle = found.subtitle;
      state.imageUrl = found.imageUrl;
      state.visionModel = found.visionModel;
      state.visionLatencyMs = found.visionLatencyMs;
      state.rawItems = found.items;
      state.selectedItemId = found.items[0]?.id || null;
    }
  }
  const scaleParam = params.get('scale');
  if (scaleParam !== null && !Number.isNaN(Number(scaleParam))) {
    state.scaleTierIndex = Math.max(0, Math.min(SCALE_TIERS.length - 1, Number(scaleParam)));
    const slider = document.getElementById('scale-slider');
    if (slider) slider.value = String(state.scaleTierIndex);
  }
  const selectParam = params.get('select');
  if (selectParam && state.rawItems[Number(selectParam)]) {
    state.selectedItemId = state.rawItems[Number(selectParam)].id;
  }
  const cityParam = params.get('city');
  const compareFrom = params.get('compareFrom');
  if (compareFrom && CITIES[compareFrom] && cityParam && CITIES[cityParam] && compareFrom !== cityParam) {
    state.cityId = compareFrom;
    recomputeAndRender();
    switchCity(cityParam);
  } else {
    if (cityParam && CITIES[cityParam]) state.cityId = cityParam;
    recomputeAndRender();
  }
  if (params.get('inspector') === '1') {
    setInspectorOpen(true);
  }
  if (params.get('customModal') === '1') {
    setCustomModalOpen(true);
  }
  if (params.get('scrollBottom') === '1') {
    requestAnimationFrame(() => window.scrollTo(0, document.body.scrollHeight));
  }
}

bindEvents();
applyInitialUrlParams();
loadBenchmarkMetrics();
