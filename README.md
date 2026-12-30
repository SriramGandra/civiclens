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


