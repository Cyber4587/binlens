# BinLens — Arbiter Hacks V1 ("Rethinking Waste" Track)

## One-Liner Pitch
> **BinLens** stops recycling contamination before it hits the bin — pairing **Gemini Multimodal Vision** (spatial item & contamination detection) with a **Deterministic 6-City Municipal Rules Engine** that shows exact bin verdicts, split-item prep fixes, and real CO₂e diversion metrics in under 3 seconds.

## Target Track & Rubric Alignment (100 Points)
- **Track:** Theme Track — *Rethinking Waste* ($2,100 1st / $1,550 2nd + credits + *Best ML Usage* + *Best Pitch*)
- **Impact on Waste (35 pts):** Targets *"wishcycling" contamination* (25%+ of household recycling rejected to landfills). Quantifies exact grams diverted, batch-contamination weight prevented, and CO₂e avoided per scan, plus exportable Audit CSV.
- **Technical Execution (25 pts):** Gemini 2.5 Flash Vision with native `responseSchema` structured JSON & `[ymin, xmin, ymax, xmax]` spatial coordinates + Deterministic Municipal Rules Engine (`src/engine/municipal-rules.js`) + automated Node test suite (`node --test`).
- **Feasibility (20 pts):** Zero custom hardware — runs on any smartphone or desktop browser, deploys cleanly on Vercel (`/api/analyze`), works offline/fallback in `DEMO_MODE`.
- **Presentation & Demo Clarity (20 pts):** 10-second jaw-drop annotated vision overlay + live 60fps city-rules switcher (*SF / NYC / Austin / Seattle / London / Tokyo*) + 1-click Judge Mode + Under the Hood ML Inspector.

## Anti-Wrapper Moats (`judge-mind-hack`)
1. **Multimodal Live Input:** Drag-and-drop photo upload, live browser webcam snapshot, and 3 photorealistic 1-click Judge Mode scenes.
2. **Interactive Spatial Artifact:** Clickable/hoverable bounding boxes overlaid directly onto the photo, synchronized with item verdict cards and split-item instructions (*"Tear off clean lid → Recycle; Greasy base → Compost"*).
3. **Closed-Loop Deterministic Verifier:** Pure deterministic municipal rules engine (6 cities × resin/material/contamination matrix) that dynamically re-evaluates EVERY item at 60fps when switching cities — zero LLM re-call latency or hallucination!
4. **Visible Proof & Telemetry:** Under the Hood Inspector Drawer displays Vision API vs. Rules Engine latency in ms, exact structured JSON payload, rule citations, and confidence scores.
