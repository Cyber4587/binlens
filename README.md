# BinLens — Contamination-Proof Recycling Vision & Municipal Rules Engine

> **Arbiter Hacks V1 · Theme Track: Rethinking Waste**
> Stop *"wishcycling"* contamination before it hits the bin — pairing **Gemini 3.1 Flash Lite Multimodal Vision** (spatial bounding boxes + contamination detection) with a **6-City Deterministic Municipal Rules Verifier** that recalculates bin verdicts, split-item prep fixes, and EPA WARM CO₂e impact in `<1ms`.

## The Waste Problem & Measurable Impact
Over **25% of residential recycling** is rejected at Materials Recovery Facilities (MRFs) and landfilled due to *"wishcycling"* contamination: greasy pizza boxes ruining paper bales, black plastic trays invisible to near-infrared (NIR) optical sorters, grocery bags tangling mechanical star-screens, and hidden AA/lithium batteries sparking facility fires. Worse, municipal rules conflict sharply across cities—a poly-coated coffee cup is recyclable in Seattle, rejected in NYC, and black plastic is accepted in NYC/Tokyo but rejected in San Francisco, Austin, and London. **BinLens** prevents contamination at the moment of disposal and measures success via four concrete metrics per scan: **Diversion Rate (%)**, **Contamination Batch Weight Saved (kg)**, **Lifecycle CO₂e Avoided (g, EPA WARM factors)**, and exportable **Municipal Audit CSV** logs.

## Architecture

```mermaid
flowchart LR
  A["Multimodal Input\n(Photo Upload / Live Camera / 1-Click Presets)"] --> B["/api/analyze\nGemini 3.1 Flash Lite Vision\n(Structured JSON Schema + Spatial Boxes)"]
  B --> C["Deterministic Municipal Rules Verifier\n(src/engine/municipal-rules.js · 6 Cities)"]
  C --> D["Annotated 16:9 Canvas\n(Interactive Bounding Boxes + Split Fixes)"]
  C --> E["Impact & Audit Engine\n(CO2e Avoided + Batch Risk + CSV Export)"]
  C --> F["Under the Hood ML Inspector\n(Live Latency + Raw JSON Telemetry)"]
```

## Key Features
- **Spatial Multi-Item Detection**: Frames every visible item on a 16:9 photo with clickable bounding boxes (`[ymin, xmin, ymax, xmax]`), resin codes (`#1 PET`, `#2 HDPE`, `#5 PP`, `ALU 41`), and confidence scores.
- **Live 60fps 6-City Switcher**: Toggle between **San Francisco, New York City, Austin, Seattle, London, and Tokyo** and watch verdicts, prep fixes, and diversion math recalculate deterministically in `<1ms` with zero LLM re-calls.
- **Split-Item Contamination Fixes**: Instead of naive one-word labels, surfaces actionable fixes (*"Tear off clean pizza lid → Recycle; Greasy base → Compost — prevents 14.2 kg batch rejection"*).
- **Zero-Friction Judge Mode & Live Tech Inspector**: 3 photorealistic 1-click scenarios + live **"Under the Hood"** drawer (`I` key) showing Vision vs. Rules latency and exact structured JSON output.
- **Demo-Proof Reliability**: Includes graceful `DEMO_MODE` fallback when `GEMINI_API_KEY` is unset, plus automated unit tests covering cross-city edge cases.

## Quick Start (Zero Dependency Install Wait)

```bash
# 1. Clone and enter repo
git clone <your-repo-url>
cd binlens

# 2. (Optional) Add your free Google AI Studio key for live arbitrary photo uploads
cp .env.example .env.local
# Edit .env.local and set GEMINI_API_KEY=your_key_here

# 3. Run unit tests (Node 20+)
npm test

# 4. Launch locally (serves UI + /api/analyze)
npm run dev
# Open http://localhost:3000
```

## One-Click Deploy to Vercel
1. Push this repo to GitHub.
2. Import it in **Vercel** (zero build command needed — static root + `/api/analyze.js` Serverless Function).
3. Add `GEMINI_API_KEY` in **Vercel → Project Settings → Environment Variables** and redeploy.
