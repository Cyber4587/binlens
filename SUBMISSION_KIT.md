# BinLens — Arbiter Hacks V1 Submission Kit

## 1. Mandatory Theme Track Paragraph (Waste Problem & Measurable Impact)
> Over 25% of household recycling is rejected at Materials Recovery Facilities (MRFs) and sent to landfills because of "wishcycling" contamination—greasy cardboard spoiling paper pulp, carbon-black plastics invisible to near-infrared optical sorters, soft plastic bags tangling sorting machinery, and batteries causing compactor fires. BinLens targets household and campus point-of-disposal sorting across conflicting local municipal rules. We measure success using four quantifiable indicators per scan: **Diversion Rate (% of item weight diverted)**, **High-Risk Contamination Traps Prevented (count & estimated kg of clean recycling batch saved)**, **Lifecycle CO₂e Avoided (grams, based on EPA WARM material coefficients)**, and **Exportable Audit CSV logs** for campus or residential waste audits.

---

## 2. Ready-to-Paste Devpost Sections

- **Tagline (59 chars):** `Contamination-proof recycling vision & 6-city rules engine.`
- **Built With Tags:** `javascript`, `nodejs`, `html5`, `css3`, `gemini`, `computer-vision`, `vercel`, `sustainability`

### Inspiration
Most recycling apps give generic, one-size-fits-all guesses ("plastic = recycle") that actually *worsen* landfill rates when local Material Recovery Facilities reject contaminated loads. We wanted an instant, zero-friction web tool that spots hidden contamination *visually* and verifies every item against real municipal sorting rules—not guesswork.

### What it does
- **Spatial Multi-Item Vision:** Upload any photo, snap from a live webcam, or click one of 3 realistic Judge Mode scenes to frame every item with interactive bounding boxes, resin codes, and contamination severity.
- **Deterministic 6-City Municipal Rules Switcher:** Switch live between **San Francisco, New York City, Austin, Seattle, London, and Tokyo** to watch bin verdicts, split-item prep fixes (e.g., tearing off a clean pizza lid while composting/discarding the greasy base), and CO₂e metrics recalculate in `<1ms`.
- **Contamination Guard & Audit Export:** Flags MRF battery fire hazards, plastic-film tanglers, and NIR-invisible black plastics, and exports a clean CSV waste audit report in one click.

### How we built it
We engineered a **two-stage hybrid architecture** so AI handles perception while deterministic code enforces local law:
1. **Stage 1 (`/api/analyze` Vercel Serverless Function):** Calls **Gemini 3.1 Flash Lite** with native `responseSchema` structured JSON output to extract material categories, resin codes, visible grease/residue contamination, weight estimates, and normalized `[ymin, xmin, ymax, xmax]` spatial coordinates—with a 22-second timeout and graceful `DEMO_MODE` fallback.
2. **Stage 2 (`src/engine/municipal-rules.js`):** A pure, unit-tested (`node --test`) deterministic verifier covering 6 municipal authorities and EPA WARM CO₂e factors, paired with a zero-dependency ES Module web UI and an **"Under the Hood" ML Inspector Drawer**.

### Challenges we ran into
Preventing LLM hallucinations on hyper-local recycling rules was our biggest hurdle: asking an LLM directly "is this recyclable in Austin?" produces inconsistent advice on black plastic and poly-lined cups. Separating **multimodal perception** (Gemini Vision) from **deterministic policy verification** (our tested 6-city rule engine) solved accuracy *and* made city switching instantaneous (`<1ms`).

### Accomplishments that we're proud of
- **100% Detection Recall (13/13) and 100% Material Classification Accuracy (13/13)** in our reproducible `npm run eval` ML benchmark (`3.55s` mean Gemini 3.1 Flash Lite latency + `0.34ms` deterministic rules verification).
- Sub-millisecond 60fps municipal rule switching with live **`FLIPPED: LANDFILL → RECYCLE`** diff badges, a **`+ Custom City`** rule builder for any town/campus, and a live **Annual Scale Impact Projector**.
- Catching subtle real-world traps most humans miss: carbon-black NIR sorter failure, BPA thermal receipts, MRF film tanglers, battery compactor fire risks, and split-item pizza boxes.
- Full automated unit test suite (`11/11` passing) + zero-friction Vercel deployment.

### What's next for BinLens
- Expanding the deterministic municipal database via OpenData / Recycle Coach ZIP-code APIs to cover 500+ municipalities.
- Adding a live continuous-frame smartphone AR overlay for campus dining halls and smart-bin kiosks.

---

## 3. 2.5-Minute Winning Demo Video Script (Upload to YouTube)

- **0:00–0:20 — Hook:** *"Did you know one greasy pizza box or plastic grocery bag can force a recycling center to dump an entire truckload straight into a landfill? Over 25% of household recycling is destroyed by wishcycling contamination—because nobody knows which materials their exact city actually accepts."*
- **0:20–0:40 — Solution:** *"Meet BinLens: a contamination-proof recycling vision app that pairs Gemini Multimodal Vision with a deterministic 6-city municipal rules engine—right in any browser."*
- **0:40–1:55 — Live Golden Path Demo (Stay inside the live Vercel URL!):**
  1. Show **Pizza & Takeout Traps** loaded with crisp bounding boxes on every item. Click **#1 Greasy Pizza Box** → show the **Split-Item Fix** (*"Tear clean top lid → Recycle; Greasy base → Compost — saves 14.2 kg batch"*).
  2. **The 10-Second Jaw-Drop:** Click **New York City** → watch **#4 Black Plastic Container** flip live from **Landfill** to **Recycle**! Click **London** → watch the greasy pizza base flip from **Compost** to **Landfill**! Click **Seattle** on **Campus & Desk E-Waste** → watch the poly-lined coffee cup flip to **Recycle** while the AA batteries stay **CRITICAL FIRE RISK · DROP-OFF**!
  3. Click **Upload Photo** (or **Live Camera**) to analyze a real item live with Gemini Vision, then click **Export Audit CSV** to show real downloadable impact metrics.
  4. Press **`I`** to open **Under the Hood · ML Inspector** showing live latency (`<1ms` rules verifier) and structured JSON output.
- **1:55–2:20 — Technical Edge & Impact:** *"Instead of letting an LLM guess local rules, BinLens separates visual perception from a unit-tested deterministic policy engine—giving zero-hallucination local accuracy and measurable CO₂e & contamination-batch impact."*
- **2:20–2:35 — Close:** *"BinLens turns every smartphone camera into a contamination guard before waste ever hits the bin. Thanks for watching!"*

---

## 4. Red-Team Judge Q&A Prep (Top 4 Questions & 15-Second Answers)
1. **"How is this not just a ChatGPT wrapper?"** → *"Gemini only does structured spatial perception (material + visible grease + bounding boxes). Every bin decision, split-item fix, and CO₂e calculation runs through our deterministic, unit-tested 6-city municipal engine in under 1 millisecond—zero hallucinated local rules."*
2. **"How accurate are your CO₂e and batch-saved numbers?"** → *"Material CO₂e factors are grounded in EPA WARM lifecycle avoidance coefficients per gram, and batch-risk weights reflect real MRF contamination rejection heuristics (greasy fiber, NIR black plastic, LDPE tanglers, battery fire hazards)."*
3. **"What if a user uploads a blurry photo or the API is slow?"** → *"Our `/api/analyze` endpoint enforces a strict JSON Schema + 22-second AbortController timeout + confidence badges, and gracefully falls back cleanly rather than crashing the UI."*
4. **"How would you deploy this for real cities?"** → *"It's a zero-hardware web app already live on Vercel. Adding a new municipality is just one 12-line JSON profile in `src/data/cities.js`, making campus and city partnerships effortless."*
