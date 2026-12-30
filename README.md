# CivicLens – AI-Powered Civic Issue Reporting (Hyderabad / GHMC)

> **See a hazard. Snap a photo. Let AI prioritize it. Track it until it's actually fixed.**

CivicLens is a full-stack **MERN** web application powered by **Google Gemini Flash / Vision**, **Leaflet Interactive Maps & Heatmaps**, **Smart SLA Auto-Escalation**, and a **Civic Blind Spot Detector** — localized for **Hyderabad (GHMC)**.

---

## Quick Start

```bash
# 1. Install dependencies
npm run install:all

# 2. Configure server/.env (add your GEMINI_API_KEY for live Gemini Vision & Chat)
#    PORT=5000
#    MONGO_URI=mongodb://127.0.0.1:27017/civiclens
#    JWT_SECRET=...
#    GEMINI_API_KEY=...
#    GHMC_ADMIN_CODE=GHMC-HYD-2026

# 3. Seed MongoDB (5 Indian users + GHMC Official + 8 Hyderabad issues + 2 auto-escalated)
npm run seed

# 4. Run Backend (http://localhost:5000) & Frontend (http://localhost:5173)
npm run start:server
npm run dev:client
```

### Demo & Official Credentials
| Account | Email | Password | Access |
| :--- | :--- | :--- | :--- |
| **Citizen #1 (Demo Switcher)** | `arjun@civiclens.in` | `password123` | Report, upvote, verify, leaderboard |
| **GHMC Demo Admin** | `admin@civiclens.gov.in` | `password123` | Admin Command, proof upload, simulate overdue |
| **GHMC Official (Dedicated Portal)** | `officer@ghmc.gov.in` | `ghmc@2026` | Sign in via `/auth` → **GHMC Official** tab |
| **Other Seeded Citizens** | `ananya@civiclens.in`, `karthik@civiclens.in`, `divya@civiclens.in` | `password123` | Active leaderboard champions |

*(New GHMC officials can also register at `/auth` → **GHMC Official** using passcode `GHMC-HYD-2026`.)*

---

## Key Features
- **AI Photo Scanner (`/report`):** Upload any street photo — **Gemini Vision** detects category, severity, title, and description automatically.
- **100m Duplicate Guard:** Prevents 50 duplicate tickets for the same pothole and lets citizens boost priority with **"I'm Affected Too (+Impact)"**.
- **Interactive Map, Heatmap & Blind Spot Radar (`/`):** Free OpenStreetMap tiles with 3 live toggles — **Standard Pins** (pulsing red ring for escalated issues), dark **Civic Heatmap**, and **Blind Spots** equity radar.
- **Smart Escalation Engine:** Automatically flags `Open` or `In Progress` issues past SLA (24h Critical / 48h High / 72h Medium-Low), bumps severity, and logs history. Includes a 1-click **Simulate Overdue (72h Time-Jump)** button in `/admin`.
- **Before & After AI Resolution Audit (`/issues/:id` & `/admin`):** Officials upload proof-of-fix photos and **Gemini Vision** verifies whether the hazard was genuinely repaired.
- **Civic Blind Spot Detector (`/blind-spots`):** Flags underserved Hyderabad neighborhoods (like **Old City / Charminar** and **Kukatpally**) with near-zero reports despite high visible infrastructure stress and reporting barriers.
- **Civic Leaderboard (`/leaderboard`):** Gamifies civic participation (`+15` report, `+10` verify, `+30` resolved bonus, badges).
- **Ask CivicLens AI Chatbot (Global Bottom-Right):** Live **Gemini Flash** assistant grounded in MongoDB records, with multi-turn context and a polite off-topic guardrail.

---

# 🎤 Presentation Script (Citizen POV · 4–5 Minutes)

> **Delivery Tip:** Don't sound like you're reading a technical brochure. Speak like a Hyderabad commuter talking to friends. Pause for 1–2 seconds after every rhetorical question — let judges *feel* the moment.

---

### 1. The Hook — "Someone Else Will Report It" *(0:00 – 0:45)*

> *"Good morning everyone. I want to start with a tiny confession.*
>
> *Every morning, when I ride past Cyber Towers signal in Madhapur, there's a pothole waiting right near the left turn. When it rains, it hides under muddy water. Bikes wobble. Autos brake hard. Everyone shakes their head, mutters something under their breath… and keeps driving.*
>
> *And just like everyone else, I've always had the exact same thought:*
> **'Somebody else will report it. Maybe the guy behind me. Maybe someone who lives on that street.'**
>
> *[Pause]*
>
> *And that's the silent tragedy of our cities. Not that we don't care — **we all care.** We just don't have the time to fill out a five-page government form at a red signal. We don't know if someone already complained. And deep down, we wonder: **even if I report it today… will anyone ever actually fix it, or will it just disappear into a black hole?***
>
> *That question is why we built **CivicLens**."*

---

### 2. Reporting in 10 Seconds — Built for Busy Citizens *(0:45 – 1:45)*

> *[Click → **Report Issue** (`/report`)]*
>
> *"Imagine I finally stop my bike for ten seconds outside Durgam Cheruvu Metro because the garbage bin has spilled right across the footpath again.*
>
> *On CivicLens, I don't pick dropdown menus or write an essay. I just **snap a photo and upload it.***
>
> *[Upload a street photo — let the animated AI scan run]*
>
> *Watch what happens. **Gemini Vision** scans my photo right in front of me. It already knows what's wrong, how severe it is, writes the title, drafts the description, locks my GPS address automatically, and calculates a realistic resolution deadline.*
>
> *[Point to the **"Similar Issue Nearby!"** yellow card if triggered]*
>
> *And look at that yellow alert — **our 100-meter Duplicate Guard**. Because let's be honest: fifty commuters passing the same pothole don't need fifty separate tickets cluttering an officer's inbox. Instead, CivicLens taps me on the shoulder and says: **'Hey, your neighbor already reported this — just click I'm Affected Too.'** One tap. Stronger voice. Zero noise.*
>
> *And the moment I hit submit, I get a real tracking ID — and **+15 civic points** — because caring about your street should actually feel rewarding."*

---

### 3. Accountability That Doesn't Forget *(1:45 – 2:45)*

> *[Click → **Issue Detail Page** (`CL-2026-1001`)]*
>
> *"Now put yourself in my shoes two days later. Normally, you file a complaint and then… silence.*
>
> *On CivicLens, every issue gets a **live Community Impact Score**. Right now, this crater at Cyber Towers isn't just '1 complaint' — our system estimates **~188 residents affected**, combining severity, every neighbor who hit 'I'm Affected Too', and every citizen who walked past and clicked **'Verify This Issue.'***
>
> *[Point to the red **Escalated Overdue Alert Banner**]*
>
> *And here's my favorite part — **CivicLens remembers even when people forget.** Every severity level has an SLA clock: 24 hours for Critical, 48 for High, 72 for Medium and Low. If nobody resolves it in time, our **Smart Escalation Engine** doesn't wait for an angry tweet. It automatically flags the issue overdue, bumps its priority to **Critical**, paints a **pulsing red ring** on the map, and pushes it straight to the top of the GHMC queue.*
>
> *[Click → **Admin Command** (`/admin`) → point to **Simulate Overdue** button]*
>
> *Judges, we even built a **72-hour Time-Jump button** right here so you can watch automatic escalation happen live in one click."*

---

### 4. Proof, Not Promises *(2:45 – 3:15)*

> *[Click back to a resolved issue — `CL-2026-1007` (Gachibowli) or `CL-2026-1008` (Necklace Road)]*
>
> *"As a citizen, we've all seen tickets magically marked **'Resolved'** when the pothole is still sitting there laughing at us.*
>
> *On CivicLens, closing a ticket requires **visual proof**. When a GHMC officer marks an issue fixed, they upload an **After** photo — and **Gemini Vision compares the Before and After images side by side** to verify the repair actually happened. Here you can see **94% AI Verified Fix** — and neighbors can still verify it on the ground for another **+10 points**, while the original reporter earns **+30 bonus points** when their street actually gets fixed."*

---

### 5. Listening to the Quietest Streets — Heatmap & Blind Spot Detector *(3:15 – 4:10)*

> *[Click → **Explore Map** (`/`) → toggle **Civic Heatmap**]*
>
> *"Zoom out with me for a second. When you switch to our **Civic Heatmap**, you immediately see where Hyderabad hurts the most right now — that glowing hotspot around Madhapur and HITEC City.*
>
> *[Pause — then click → **Blind Spots** (`/blind-spots`)]*
>
> *Then we stopped and asked ourselves a really uncomfortable question:*
> **'Just because a neighborhood has zero reports… does that mean it has zero problems?'**
>
> *[Pause]*
>
> *Of course not. Think about a shopkeeper in Old City near Charminar, or a shift worker in Kukatpally, or a senior citizen in Tarnaka. Maybe they don't know this app exists. Maybe an English-only portal feels intimidating. Maybe they've tried complaining before and stopped believing it works.*
>
> *That's why we built the **Civic Blind Spot Detector**. It compares **actual citizen reports** against **visible infrastructure stress and reporting barriers** across Hyderabad. On the radar map, those dashed purple circles scream out: **'Old City and Kukatpally aren't silent because they're fixed — they're silent because citizens there face barriers to reporting.'** Our live Gemini AI brief literally tells GHMC where to send proactive mobile inspection vans and multilingual outreach *before* citizens have to beg for it."*

---

### 6. The AI Assistant & Everyday Civic Champions *(4:10 – 4:40)*

> *[Open **Ask CivicLens AI** bubble (bottom-right) → click **"Which areas are civic blind spots?"** or type a custom question]*
>
> *"And if any citizen just wants a quick answer — 'Are there escalated complaints near me?', 'What happened to CL-2026-1001?', or 'Who's leading the leaderboard?' — our **Gemini Flash AI Assistant** reads the live MongoDB database and answers naturally, with clickable issue links. And if someone asks something totally off-topic, like a biryani recipe, it politely smiles and brings the conversation right back to Hyderabad's civic issues.*
>
> *[Click briefly → **Leaderboard** (`/leaderboard`)]*
>
> *And look at our **Leaderboard** — Arjun, Ananya, Karthik, Divya. Normal people who stopped thinking **'someone else will report it'**… and became the reason their neighborhood got better."*

---

### 7. Closing Punchline *(4:40 – 5:00)*

> *[Briefly hover `/auth` → **GHMC Official** tab]*
>
> *"Behind the scenes, real GHMC officials have their own secure portal — separate from citizen sign-in — powered by a passcode-protected onboarding flow, MongoDB, Express, React, Node.js, Leaflet, and live Google Gemini AI.*
>
> *Next time you're stuck at a red light and spot a pothole, a dark crosswalk, or a flooded drain — you won't have to wonder **'Who will report this?'** anymore.*
>
> ***With CivicLens… it takes one photo, ten seconds, and one city looking out for each other.***
>
> *Thank you — we'd love to take your questions!"*

---

## ⚡ 60-Second Elevator Pitch (Backup Version)

> *"Every morning we ride past the same pothole, the same dark streetlight, the same overflowing bin — and think, 'Someone else will report it.' Even when we try, forms are slow, duplicate reports bury the real hazards, tickets get marked 'fixed' with zero proof, and underserved neighborhoods stay completely invisible.*
>
> ***CivicLens** fixes all four from a citizen's point of view. Snap one photo and **Gemini Vision** auto-fills the report in seconds while our **100m Duplicate Guard** merges neighboring voices into one **Community Impact Score**. If a repair misses its SLA, our **Smart Escalation Engine** flags it overdue and lights up our **Civic Heatmap** automatically. When it's fixed, **Before/After AI Vision** audits the proof photo. And our **Civic Blind Spot Detector** finds the Hyderabad neighborhoods that are too silent to be ignored — like Old City and Kukatpally — where barriers stop citizens from reporting.*
>
> *One photo. Ten seconds. Real accountability for every street in Hyderabad."*

---

## 💡 Quick Judge Q&A Cheat Sheet

- **Q: How is this different from a regular complaint form?**
  *A: Regular forms create passive ticket piles. CivicLens automates intake with Gemini Vision, prevents duplicates within 100m, escalates overdue SLAs automatically, verifies fixes visually, rewards citizen verifiers, and detects silent underserved neighborhoods via the Blind Spot Detector.*
- **Q: What happens if a real GHMC officer wants to log in (not the demo button)?**
  *A: They use the dedicated **GHMC Official** portal on `/auth` (`officer@ghmc.gov.in`) or register a new officer account using the server-side `GHMC_ADMIN_CODE`. Regular citizen signups can never self-promote to admin.*
- **Q: What if the AI API is down or hits rate limits during real use?**
  *A: Every AI workflow uses a fast Gemini Flash fallback chain (`gemini-3.5-flash-lite` → `gemini-3-flash-preview` → `gemini-3.1-flash-lite` → `gemini-flash-lite-latest`) plus a deterministic database/heuristic fallback so the platform never breaks.*
- **Q: Why does a city need a Blind Spot Detector?**
  *A: Because complaint portals naturally favor digitally active areas (like HITEC City/Madhapur). Without equity detection, Old City, Kukatpally, and suburban wards get overlooked simply because residents face language, awareness, or trust barriers.*

