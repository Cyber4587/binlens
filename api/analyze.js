// Vercel Serverless Function (and local Node handler) for Gemini 3.1 Flash Lite Vision
// Uses native Structured JSON Output (responseSchema) + spatial [ymin, xmin, ymax, xmax] boxes

const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite';

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    sceneSummary: { type: 'STRING' },
    items: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          name: { type: 'STRING' },
          materialCategory: {
            type: 'STRING',
            enum: [
              'aluminum',
              'cardboard',
              'paper',
              'plastic_pet',
              'plastic_hdpe',
              'plastic_black',
              'plastic_film',
              'glass',
              'organics',
              'ewaste',
              'composite',
            ],
          },
          resinCode: { type: 'STRING' },
          contamination: {
            type: 'STRING',
            enum: ['none', 'light_residue', 'heavy_grease', 'mixed_composite'],
          },
          hasStraw: { type: 'BOOLEAN' },
          isThermalReceipt: { type: 'BOOLEAN' },
          estimatedGrams: { type: 'NUMBER' },
          confidence: { type: 'NUMBER' },
          box: {
            type: 'ARRAY',
            items: { type: 'NUMBER' },
            description: 'Normalized bounding box [ymin, xmin, ymax, xmax] scaled 0 to 1000',
          },
        },
        required: [
          'name',
          'materialCategory',
          'resinCode',
          'contamination',
          'estimatedGrams',
          'confidence',
          'box',
        ],
      },
    },
  },
  required: ['sceneSummary', 'items'],
};

const SYSTEM_PROMPT = `You are BinLens Vision, a precision Materials Recovery Facility (MRF) waste-sorting computer vision model.
Inspect the user's photo and detect every visible discardable or recyclable item (up to 8 main objects).
For each object:
- Identify the exact materialCategory from the allowed enum (use "plastic_black" for black plastic containers, "composite" for poly-lined paper coffee cups, "plastic_film" for grocery bags/bubble wrap, "ewaste" for batteries/cables/electronics).
- Detect visible food grease or sauce residue accurately ("heavy_grease" for grease-stained pizza boxes, "light_residue" for unrinsed jars/foil, "mixed_composite" if a lid/straw/sleeve needs separation).
- Provide an accurate normalized bounding box [ymin, xmin, ymax, xmax] on a 0-1000 coordinate scale tightly framing each item.
- Estimate realistic weight in grams and model confidence (0.60 - 0.99).
Return strictly valid JSON matching the schema.`;

function clampBox(box) {
  if (!Array.isArray(box) || box.length !== 4) return [150, 150, 850, 850];
  const [y1, x1, y2, x2] = box.map((n) => Math.max(0, Math.min(1000, Math.round(Number(n) || 0))));
  return [Math.min(y1, y2), Math.min(x1, x2), Math.max(y1, y2), Math.max(x1, x2)];
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed. Use POST.' });
    return;
  }

  const t0 = Date.now();
  const apiKey = (process.env.GEMINI_API_KEY || '').trim().replace(/^["']|["']$/g, '');
  const demoMode = process.env.DEMO_MODE === 'true';

  let body = {};
  try {
    body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  } catch {
    res.status(400).json({ error: 'Invalid JSON request body.' });
    return;
  }
  const { imageBase64, mimeType = 'image/jpeg' } = body;

  if (!imageBase64 || typeof imageBase64 !== 'string') {
    res.status(400).json({ error: 'Missing imageBase64 payload.' });
    return;
  }

  // Graceful Demo Fallback when no API key is configured yet
  if (!apiKey || demoMode) {
    res.status(200).json({
      mode: 'demo-fallback',
      model: 'binlens-demo-fallback (set GEMINI_API_KEY for live vision)',
      visionLatencyMs: Date.now() - t0 + 380,
      sceneSummary:
        'Demo fallback active — add GEMINI_API_KEY in .env.local or Vercel Environment Variables to analyze arbitrary uploaded photos live.',
      items: [
        {
          id: 'fb-1',
          name: 'Detected Mixed Packaging Item',
          materialCategory: 'plastic_pet',
          resinCode: '#1 PET',
          contamination: 'light_residue',
          hasStraw: false,
          isThermalReceipt: false,
          estimatedGrams: 35,
          confidence: 0.88,
          box: [160, 140, 820, 520],
        },
        {
          id: 'fb-2',
          name: 'Detected Secondary Container',
          materialCategory: 'cardboard',
          resinCode: 'PAP 20',
          contamination: 'heavy_grease',
          hasStraw: false,
          isThermalReceipt: false,
          estimatedGrams: 180,
          confidence: 0.85,
          box: [180, 540, 840, 890],
        },
      ],
    });
    return;
  }

  const cleanBase64 = imageBase64.replace(/^data:[^;]+;base64,/, '');
  const candidateModels = [
    ...new Set([
      GEMINI_MODEL,
      'gemini-3.1-flash-lite',
      'gemini-3.5-flash-lite',
      'gemini-3.5-flash',
    ]),
  ];
  let lastError = 'Vision analysis failed.';

  for (const modelName of candidateModels) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 16000);
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
          contents: [
            {
              role: 'user',
              parts: [
                { text: 'Analyze every waste/packaging item in this image and return bounding boxes and contamination metadata.' },
                {
                  inlineData: {
                    mimeType,
                    data: cleanBase64,
                  },
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.15,
            responseMimeType: 'application/json',
            responseSchema: RESPONSE_SCHEMA,
          },
        }),
      });

      clearTimeout(timeout);

      if (!response.ok) {
        const errText = await response.text();
        lastError = `Gemini Vision API error (${response.status} on ${modelName}): ${errText.slice(0, 220)}`;
        if ([404, 429, 500, 503].includes(response.status)) continue;
        res.status(502).json({ error: lastError });
        return;
      }

      const payload = await response.json();
      const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) {
        lastError = `Empty structured response from ${modelName}.`;
        continue;
      }

      const parsed = JSON.parse(rawText);
      const items = (parsed.items || []).slice(0, 8).map((item, idx) => ({
        id: `live-${idx + 1}`,
        name: String(item.name || 'Detected Item'),
        materialCategory: String(item.materialCategory || 'composite'),
        resinCode: String(item.resinCode || 'Unmarked'),
        contamination: String(item.contamination || 'none'),
        hasStraw: Boolean(item.hasStraw),
        isThermalReceipt: Boolean(item.isThermalReceipt),
        estimatedGrams: Math.max(5, Math.round(Number(item.estimatedGrams) || 40)),
        confidence: Math.max(0.5, Math.min(0.99, Number(item.confidence) || 0.9)),
        box: clampBox(item.box),
      }));

      res.status(200).json({
        mode: 'live-gemini-vision',
        model: modelName,
        visionLatencyMs: Date.now() - t0,
        sceneSummary: parsed.sceneSummary || `Detected ${items.length} items via ${modelName}.`,
        items,
      });
      return;
    } catch (err) {
      clearTimeout(timeout);
      const isTimeout = err?.name === 'AbortError';
      lastError = isTimeout
        ? `Vision model ${modelName} timed out — trying fallback...`
        : `Vision analysis failed on ${modelName}: ${err?.message || 'Unknown error'}`;
      continue;
    }
  }

  res.status(502).json({ error: lastError });
}
