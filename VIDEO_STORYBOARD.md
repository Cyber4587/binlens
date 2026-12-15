# BinLens — 2:15 Winning Demo Video Storyboard (`viral-demo-director`)

> Target length: **2 minutes 15 seconds** (well under Arbiter Hacks V1's 2–3 minute cap).

## 1. Pre-Recording Studio Setup (2 Minutes Before Recording)
- Open your **live Vercel URL** (`https://binlens-....vercel.app`) in a clean **Incognito** window.
- Hide browser bookmarks bar (`Ctrl + Shift + B`), close all other tabs, confirm the emerald **BinLens** tab icon is visible, and set browser zoom to **`110%`**.
- Turn on Windows **Do Not Disturb** so zero pop-ups appear.
- Put **1 real waste photo** from your phone/desk right on your Desktop so uploading takes `<2 seconds` on camera.
- Record with **Loom**, **OBS**, or Windows **Snipping Tool** (`Win + Shift + S` → Video + Microphone ON).

---

## 2. Second-by-Second Shot List & Script

| Time | On Screen | Exact Mouse Action | What You Say |
| :--- | :--- | :--- | :--- |
| **0:00–0:18** | **Live BinLens App** (*Pizza & Takeout Traps* already open — NO slide deck!) | Hover smoothly over `#1 Greasy Pizza Box` and `#4 Black Plastic`. | *"One greasy pizza box or wrong plastic container can force a recycling center to dump an entire truckload straight into a landfill. Over 25% of household recycling is ruined by wishcycling contamination—because local city rules contradict each other."* |
| **0:18–0:35** | Click `#1 Greasy Cardboard Pizza Box` card on right. | Pause 1.5s on the **Split Required** pills (`Clean top lid → RECYCLE`, `Greasy bottom → COMPOST`). | *"Meet BinLens: a contamination-proof recycling vision app pairing Gemini 3.1 Flash Lite with a deterministic 6-city municipal rules engine. Instead of generic guesswork, it spots grease contamination visually and gives exact split-item prep fixes."* |
| **0:35–1:05** | **THE 10-SECOND JAW-DROP:** Click **New York City**, then **London**, then switch scene to **Campus & Desk E-Waste** and click **Seattle**. | Pause 1.5s after each city click so judges clearly see the amber **`FLIPPED: LANDFILL → RECYCLE`** and **`FLIPPED: SPLIT → RECYCLE`** badges flash! | *"Watch what happens when we switch cities live—zero LLM re-calls, under 1 millisecond. In New York City, that black takeout tray flips live from Landfill to Recycle. In London, the greasy pizza base flips from Compost to Landfill. On Campus E-Waste, Seattle flips poly-lined coffee cups to Recycle—while AA batteries stay flagged as a critical MRF fire hazard."* |
| **1:05–1:25** | Click **`+ Custom City`**, type a town/campus name, toggle 1 checkbox, click **Apply Local Rules Live**. | Show the new custom city chip appear and recalculate instantly. | *"Not in our 6 preset cities? Any resident or campus can configure their exact local sorting rules in ten seconds with Custom City."* |
| **1:25–1:45** | Click **Upload Photo** → pick the real photo on your Desktop → let live Gemini Vision scan & draw bounding boxes! | Wait cleanly 3–4s while the emerald scan beam sweeps, then point to the detected items. | *"Now let's scan a real photo live. Our client-side compressor shrinks phone photos automatically, sends them to Gemini 3.1 Flash Lite with a strict JSON schema, and maps every detected item to local rules."* |
| **1:45–2:05** | Press **`I`** to open **Under the Hood · ML Inspector**, then close and drag the **Annual Impact Projector** slider to `1,000-Student Campus` / `10,000-Home Town`. | Point to **`100% Detection Recall`**, **`100% Material Accuracy`**, and **`tCO₂e/yr`**. | *"Open Under the Hood and you can inspect live pipeline latency, raw structured JSON, and our reproducible `npm run eval` ML benchmark—100% detection recall and 100% material accuracy across 13 labeled items. Drag the scale projector to see annualized tons diverted and EPA WARM CO₂e avoided—plus 1-click Audit CSV export."* |
| **2:05–2:18** | Hold cleanly on the polished workspace. | Stop moving the cursor. | *"BinLens stops recycling contamination before it ever hits the bin—working live in any browser today. Thank you!"* |

---

## 3. Capture These 3 Crisp Screenshots for Devpost Gallery
1. **`01-hero-pizza-traps.png`** — Main view on *Pizza & Takeout Traps* (San Francisco) with `#1 Greasy Pizza Box` selected.
2. **`02-city-flip-diff.png`** — Right after clicking **New York City**, showing the amber **`FLIPPED: LANDFILL → RECYCLE`** badge + Scale Impact Projector.
3. **`03-ml-inspector.png`** — Pressing **`I`** to show the **Under the Hood** drawer with the `100% / 100% / 3.55s` ML benchmark + raw JSON.
