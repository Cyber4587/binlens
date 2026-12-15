// Reproducible Live ML Evaluation Benchmark for BinLens (run via `npm run eval`)
// Evaluates live Gemini Vision structured output against 3 labeled ground-truth scenes (13 items)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import handler from '../api/analyze.js';
import { SAMPLE_SCENES } from '../web/data/samples.js';
import { evaluateScan } from '../web/engine/municipal-rules.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

// Load .env.local or .env
for (const envFile of ['.env.local', '.env']) {
  const p = path.join(rootDir, envFile);
  if (fs.existsSync(p)) {
    for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
      const t = line.trim();
      if (!t || t.startsWith('#')) continue;
      const eq = t.indexOf('=');
      if (eq > 0 && !process.env[t.slice(0, eq).trim()]) {
        process.env[t.slice(0, eq).trim()] = t.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
      }
    }
  }
}

function boxIoU(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== 4 || b.length !== 4) return 0;
  const y1 = Math.max(a[0], b[0]);
  const x1 = Math.max(a[1], b[1]);
  const y2 = Math.min(a[2], b[2]);
  const x2 = Math.min(a[3], b[3]);
  const inter = Math.max(0, y2 - y1) * Math.max(0, x2 - x1);
  const areaA = Math.max(1, (a[2] - a[0]) * (a[3] - a[1]));
  const areaB = Math.max(1, (b[2] - b[0]) * (b[3] - b[1]));
  return inter / (areaA + areaB - inter);
}

function boxCenterDist(a, b) {
  const cyA = (a[0] + a[2]) / 2;
  const cxA = (a[1] + a[3]) / 2;
  const cyB = (b[0] + b[2]) / 2;
  const cxB = (b[1] + b[3]) / 2;
  return Math.hypot(cyA - cyB, cxA - cxB);
}

async function runScene(scene) {
  const imgPath = path.join(rootDir, scene.imageUrl.replace(/^\.\//, ''));
  const b64 = fs.readFileSync(imgPath).toString('base64');

  let statusCode = 200;
  let result = null;
  const mockRes = {
    status(c) {
      statusCode = c;
      return this;
    },
    json(obj) {
      result = obj;
    },
  };

  await handler({ method: 'POST', body: { imageBase64: b64, mimeType: 'image/jpeg' } }, mockRes);
  if (statusCode !== 200 || !result) {
    throw new Error(`Scene ${scene.id} failed (${statusCode}): ${result?.error || 'no response'}`);
  }

  const preds = result.items || [];
  const used = new Set();
  let matchedCount = 0;
  let materialCorrect = 0;
  let contaminationExpected = 0;
  let contaminationMatched = 0;

  for (const gt of scene.items) {
    if (gt.contamination !== 'none') contaminationExpected += 1;

    // Match predicted item by best IoU or closest center/material match
    let bestIdx = -1;
    let bestScore = -1;
    preds.forEach((p, idx) => {
      if (used.has(idx)) return;
      const iou = boxIoU(gt.box, p.box);
      const dist = boxCenterDist(gt.box, p.box);
      const matBonus = p.materialCategory === gt.materialCategory ? 0.35 : 0;
      const score = iou + (dist < 220 ? 0.3 : 0) + matBonus;
      if (score > bestScore && (iou > 0.12 || dist < 240)) {
        bestScore = score;
        bestIdx = idx;
      }
    });

    if (bestIdx >= 0) {
      used.add(bestIdx);
      matchedCount += 1;
      const pred = preds[bestIdx];
      if (pred.materialCategory === gt.materialCategory) materialCorrect += 1;
      if (gt.contamination !== 'none' && pred.contamination !== 'none') {
        contaminationMatched += 1;
      }
    }
  }

  const evalReport = evaluateScan(preds, 'sf');

  return {
    sceneId: scene.id,
    sceneName: scene.name,
    mode: result.mode,
    model: result.model,
    visionLatencyMs: result.visionLatencyMs,
    rulesLatencyMs: evalReport.rulesLatencyMs,
    groundTruthCount: scene.items.length,
    predictedCount: preds.length,
    matchedCount,
    materialCorrect,
    contaminationExpected,
    contaminationMatched,
  };
}

async function main() {
  console.log('Running BinLens Live ML Evaluation Benchmark across 3 ground-truth scenes (13 items)...\n');
  const results = [];
  for (const scene of SAMPLE_SCENES) {
    const r = await runScene(scene);
    results.push(r);
    console.log(
      `[OK] ${r.sceneName}: matched ${r.matchedCount}/${r.groundTruthCount} items | material ${r.materialCorrect}/${r.matchedCount} | vision ${r.visionLatencyMs}ms | rules ${r.rulesLatencyMs}ms (${r.model})`
    );
  }

  const totals = results.reduce(
    (acc, r) => ({
      gt: acc.gt + r.groundTruthCount,
      matched: acc.matched + r.matchedCount,
      matCorrect: acc.matCorrect + r.materialCorrect,
      contamExp: acc.contamExp + r.contaminationExpected,
      contamHit: acc.contamHit + r.contaminationMatched,
      visionMs: acc.visionMs + r.visionLatencyMs,
      rulesMs: acc.rulesMs + r.rulesLatencyMs,
    }),
    { gt: 0, matched: 0, matCorrect: 0, contamExp: 0, contamHit: 0, visionMs: 0, rulesMs: 0 }
  );

  const summary = {
    evaluatedAt: new Date().toISOString(),
    model: results[0]?.model || 'unknown',
    mode: results[0]?.mode || 'unknown',
    scenesCount: results.length,
    groundTruthItems: totals.gt,
    detectionRecallPct: Math.round((totals.matched / totals.gt) * 100),
    materialAccuracyPct: totals.matched > 0 ? Math.round((totals.matCorrect / totals.matched) * 100) : 0,
    contaminationRecallPct: totals.contamExp > 0 ? Math.round((totals.contamHit / totals.contamExp) * 100) : 100,
    meanVisionLatencyMs: Math.round(totals.visionMs / results.length),
    meanRulesLatencyMs: Number((totals.rulesMs / results.length).toFixed(2)),
    scenes: results,
  };

  fs.writeFileSync(path.join(__dirname, 'results.json'), JSON.stringify(summary, null, 2));
  console.log('\n=== BENCHMARK SUMMARY ===');
  console.log(JSON.stringify(summary, null, 2));
}

main().catch((err) => {
  console.error('Benchmark failed:', err.message);
  process.exit(1);
});
