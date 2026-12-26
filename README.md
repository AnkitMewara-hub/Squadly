# QuadCode

> A collaborative, pattern-based Data Structures & Algorithms (DSA) practice platform where **4 students at a similar level** learn together instead of grinding alone.

Built and maintained by [**AnkitMewara-hub**](https://github.com/AnkitMewara-hub).

---

## Table of Contents

1. [Project Overview & Pod Workflow](#1-project-overview--pod-workflow)
2. [Complete Tech Stack Breakdown](#2-complete-tech-stack-breakdown)
3. [Local Setup & Run Instructions](#3-local-setup--run-instructions)
4. [Deployment Guide (Render + Vercel)](#4-deployment-guide-render--vercel)

---

## 1. Project Overview & Pod Workflow

QuadCode turns solo interview prep into structured peer learning. Instead of dumping students into thousands of unorganized problems, everything follows a clear **Topic → Pattern → Level** progression (e.g., *Arrays → Two Pointers → Level 1, 2, 3*) alongside company-specific prep and realistic assessments.

### How a 4-Person DSA Pod Works

1. **Gather or Auto-Pair (Up to 4 Students):**
   Create a room and share an invite code/link (with host approval for join requests), or use **weighted cosine similarity matchmaking** to automatically pair into a Duo (2) or Squad/Pod (4) with peers at a similar skill level and preferred language.
2. **Solo Attempt & Blind Approach Lock:**
   Before seeing any teammate's reasoning, every member submits their own approach, thought process, and stuck point independently. Approaches stay hidden until unlocked so nobody anchors on the first answer posted.
3. **15-Minute Explanation & Peer Review Session:**
   Once locked in, the pod moves into a live coding console to compare approaches, challenge edge cases, debate time/space complexity, and explain *why* a solution works. Pods have built-in **voice calling**, a **shared whiteboard**, and **anti-bullying AI warnings** to keep discussions respectful and constructive.
4. **Individual & Group Streaks:**
   Solving problems builds your personal daily streak and skill level while keeping group accountability alive across the pod.

### Key Features

- **Pattern-Organized Problem Bank:** Structured *Topic → Pattern → Level* roadmap with hints, constraints, starter code, sample cases, and hidden test evaluation.
- **Interactive Coding Workspace:** Split-pane editor with `Run` (sample + custom test cases) and `Submit` (hidden test cases + submission history).
- **4-Person Study Rooms (`/squad`):** Host start-key lobby, approval popups, blind approach lock, real-time presence, voice calling, shared whiteboard, and guided discussion prompts.
- **Weighted Cosine Similarity Matchmaking:** Automatically pairs solo learners into Duo or Quad groups based on language and pattern-progress vectors.
- **Timed Squad Contests (`/contest`):** Fixed server-synced countdown timer, real-time WebSocket leaderboard, and post-contest peer approach review.
- **Full Mock Test Mode (`/mock-test`):** Placement-style timed assessments with auto-submit on expiry and a detailed scorecard covering accuracy, time per problem, and weak patterns.
- **TCS NQT Prep Flow (`/companies/tcs-nqt`):** Chapter-by-chapter track spanning Ninja, Digital, and Prime roles (I/O drills, math, arrays, strings, matrices, classic story PYQs, advanced DSA, SQL/OOP/CS interview flashcards, and timed mock sets).
- **Anti-Bullying AI Moderation:** Automated warnings to keep peer chat focused and respectful.
- **Optional AI DSA Mentor (Feature-Flagged Off by Default):** Step-by-step Socratic hints (levels 1–3, never full solutions) with client-side Pyodide test verification in a Web Worker, strict daily quota (`20/day`), and zero PII sent to the model.
- **Authentication & Verification:** Password registration with email verification link, JWT-protected routes, password reset, profile customization/avatar uploads, and Google OAuth sign-in.

---

## 2. Complete Tech Stack Breakdown

### Backend (`backend/`)

| Technology | Role |
| --- | --- |
| **Python 3 + FastAPI** | Async REST API framework powering auth, DSA problem bank, code judge, squad rooms, contests, mock tests, company tracks, and optional AI Mentor routes. |
| **Uvicorn** | ASGI server running the FastAPI application locally and on Render. |
| **SQLAlchemy** | ORM modeling users, topics/patterns/problems, submissions, squad rooms, join requests, matchmaking queue, contests, mock tests, company tracks, and mentor telemetry. |
| **SQLite** | Zero-config local development database (`quadcode.db`, ignored by Git). Schema is structured to migrate cleanly to PostgreSQL via `DATABASE_URL`. |
| **Pydantic / `pydantic-settings`** | Request/response validation and environment-driven configuration (`app/config.py`). |
| **JWT (`python-jose`) + `bcrypt`/`passlib`** | Password hashing and stateless bearer-token authentication for protected API routes. |
| **Google Auth (`google-auth`) + SMTP (`smtplib`)** | Server-side verification of Google OAuth ID tokens and email verification link delivery (with local terminal link fallback when SMTP is unset). |
| **NumPy / Scikit-learn** | Weighted cosine similarity calculations for pairing learners into balanced Duo/Quad pods. |
| **`httpx`** | Async HTTP client for external code execution providers and Gemini REST API calls (when `MENTOR_ENABLED=true`). |
| **Code Execution Service** | Abstracted runner supporting Judge0 / OnlineCompiler.io with a local mock/Python runner fallback. |
| **`pytest` + `pytest-asyncio`** | Automated backend test suite using isolated temporary SQLite databases. |

### Frontend (`frontend/`)

| Technology | Role |
| --- | --- |
| **React 18** | Component-driven UI for the workspace, pod rooms, contests, mock tests, and roadmap views. |
| **Vite 6** | Fast dev server, production bundler, lazy route chunk splitting, and local dev proxy (`/auth`, `/dsa`, `/judge`, `/squad`, `/contest`, `/mock-test`, `/company-tracks`, `/api`, `/ws`) to `http://127.0.0.1:8000`. |
| **Tailwind CSS 3** | Utility-first styling powered by semantic design tokens supporting both dark and light themes. |
| **TypeScript / JSX** | Type-checked modules alongside existing JSX pages (`tsc --noEmit`). |
| **Axios** | HTTP client with JWT interceptor and centralized error handling. |
| **`lucide-react` & `framer-motion`** | Consistent outline iconography and restrained UI transitions. |
| **Pyodide Web Worker** | Optional browser-side Python test execution for the AI DSA Mentor with a 5-second post-load timeout. |
| **Vitest & ESLint** | Frontend unit testing and linting. |

### Real-Time & Collaboration

| Technology | Role |
| --- | --- |
| **FastAPI WebSockets** | Live bidirectional sync for pod room presence, join approvals, blind approach unlocks, chat/moderation warnings, shared whiteboard updates, and contest leaderboards. |
| **WebRTC / Browser Media APIs** | Peer audio controls and speaking indicators inside interactive pod rooms. |

---

## 3. Local Setup & Run Instructions

### Prerequisites

- **Python 3.11+**
- **Node.js 18+** and **npm**

> **Windows tip:** Prefix Python CLI commands with `python -m` (e.g., `python -m pip`, `python -m uvicorn`, `python -m pytest`) to avoid executable shim blocks.

### Step 1: Clone the Repository

```bash
git clone https://github.com/AnkitMewara-hub/quadcode.git
cd quadcode
```

### Step 2: Configure & Start the Backend

```bash
cd backend
python -m venv .venv
```

Activate the virtual environment:

- **Windows (PowerShell):**
  ```powershell
  .\.venv\Scripts\Activate.ps1
  ```
- **macOS / Linux:**
  ```bash
  source .venv/bin/activate
  ```

Install dependencies and create your local `.env`:

```bash
python -m pip install -r requirements.txt
cp .env.example .env
```

> On Windows PowerShell, use `Copy-Item .env.example .env`.

Edit `backend/.env` with your local values (never commit `.env`):

```env
DATABASE_URL=sqlite:///./quadcode.db
SECRET_KEY=replace-with-a-strong-random-secret
JUDGE_PROVIDER=auto
FRONTEND_URL=http://127.0.0.1:5173

# Optional: Gmail SMTP (if empty, verification links print in the backend terminal)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=
SMTP_PASSWORD=

# Optional: Google OAuth (must match VITE_GOOGLE_CLIENT_ID in frontend/.env)
GOOGLE_CLIENT_ID=

# Optional: AI DSA Mentor (disabled by default)
MENTOR_ENABLED=false
GEMINI_API_KEY=
GEMINI_MODEL=gemini-2.5-flash
MENTOR_DAILY_LIMIT=20
MENTOR_TIMEOUT_SECONDS=20.0
```

Seed the database (idempotent — safe to re-run):

```bash
python -m app.seed_dsa
python -m app.seed_tcs_nqt
```

Start the FastAPI server with Uvicorn:

```bash
python -m uvicorn app.main:app --reload
```

- API base URL: `http://127.0.0.1:8000`
- Interactive OpenAPI docs: `http://127.0.0.1:8000/docs`
- Health check: `http://127.0.0.1:8000/health`

### Step 3: Configure & Start the Frontend

Open a second terminal:

```bash
cd frontend
npm install
cp .env.example .env
```

Edit `frontend/.env`:

```env
VITE_GOOGLE_CLIENT_ID=
VITE_MENTOR_ENABLED=false
```

Start the Vite dev server:

```bash
npm run dev
```

- Open `http://127.0.0.1:5173` (or `http://localhost:5173`).
- Vite proxies API and WebSocket requests directly to `http://127.0.0.1:8000`, so you avoid CORS issues during local development.

### Useful Test & Check Commands

```bash
# Backend tests (from backend/)
python -m pytest -v

# Frontend checks (from frontend/)
npm run lint
npm run typecheck
npm test
npm run build
```

---

## 4. Deployment Guide (Render + Vercel)

This setup hosts the **FastAPI backend on Render (free tier)** and the **React/Vite frontend on Vercel (free tier)**.

### Part A: Deploy Backend on Render (Free Tier)

1. Push your repository to GitHub (confirm `.env`, `*.db`, `.venv/`, and `node_modules/` are **not** committed).
2. Sign in to [Render](https://render.com) → **New +** → **Web Service** → connect your `quadcode` repo.
3. Configure the service:
   - **Root Directory:** `backend`
   - **Runtime:** `Python 3`
   - **Build Command:**
     ```bash
     pip install -r requirements.txt
     ```
   - **Start Command:**
     ```bash
     uvicorn app.main:app --host 0.0.0.0 --port $PORT
     ```
   - **Instance Type:** `Free`
4. Add **Environment Variables** in Render:

   | Variable | Value / Notes |
   | --- | --- |
   | `SECRET_KEY` | Strong random string (generate one; never reuse dev secrets) |
   | `DATABASE_URL` | `sqlite:///./quadcode.db` for quick testing, or a hosted PostgreSQL URL for persistent storage (Render free tier has an ephemeral filesystem — SQLite resets on redeploy/spin-down) |
   | `FRONTEND_URL` | Your Vercel production URL, e.g. `https://quadcode.vercel.app` (used for CORS and email verification links) |
   | `JUDGE_PROVIDER` | `mock` or your configured external judge provider (`judge0` / `onlinecompiler`) + matching API keys |
   | `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASSWORD` | Your SMTP settings for real verification emails |
   | `GOOGLE_CLIENT_ID` | Your Google OAuth Web Client ID (if using Google Sign-In) |
   | `MENTOR_ENABLED` | `false` (default) or `true` with `GEMINI_API_KEY` and `GEMINI_MODEL` |

5. Deploy and note your live backend URL, e.g.:
   - HTTPS API URL: `https://quadcode-api.onrender.com`
   - WebSocket URL: `wss://quadcode-api.onrender.com`
6. Verify `https://<your-render-service>.onrender.com/health` returns `{"status": "ok"}`.

> **Render free tier notes:** Free services sleep after inactivity (the first request may take ~30–60s to wake up). If you need data to survive restarts/redeploys, connect a managed PostgreSQL database via `DATABASE_URL` instead of local SQLite.

### Part B: Deploy Frontend on Vercel (Free Tier)

1. Sign in to [Vercel](https://vercel.com) → **Add New…** → **Project** → import your `quadcode` repo.
2. Configure the project:
   - **Framework Preset:** `Vite`
   - **Root Directory:** `frontend`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Add **Environment Variables** in Vercel:

   | Variable | Example Value | Role |
   | --- | --- | --- |
   | `VITE_API_URL` | `https://quadcode-api.onrender.com` | Backend REST API base URL for deployed builds (ensure your Axios client reads it or configure `vercel.json` rewrites) |
   | `VITE_WS_URL` | `wss://quadcode-api.onrender.com` | Backend WebSocket base URL (`wss://` for HTTPS origins) for live pod rooms, whiteboard sync, and contest leaderboards |
   | `VITE_GOOGLE_CLIENT_ID` | `<your-client-id>.apps.googleusercontent.com` | Must match `GOOGLE_CLIENT_ID` on Render |
   | `VITE_MENTOR_ENABLED` | `false` | Leave `false` unless `MENTOR_ENABLED=true` on Render |

   > **Important:** Vite's `vite.config.js` dev proxy only runs locally during `npm run dev`. In production on Vercel, make sure your API/WebSocket client reads `VITE_API_URL` / `VITE_WS_URL` (or add `frontend/vercel.json` rewrites for REST endpoints; WebSockets must still connect directly to `wss://<your-render-service>.onrender.com`).

4. Click **Deploy** and note your Vercel URL (e.g., `https://quadcode.vercel.app`).
5. Go back to **Render** and set `FRONTEND_URL` to your exact Vercel URL (no trailing slash), then redeploy/restart the backend so CORS and verification links point to production.

### Part C: Post-Deployment Checklist (Google OAuth & Verification)

If Google Sign-In is enabled, open **Google Cloud Console → APIs & Services → Credentials → your OAuth 2.0 Web Client ID** and add these under **Authorized JavaScript origins**:

- `http://localhost:5173`
- `http://127.0.0.1:5173`
- `https://<your-vercel-app>.vercel.app`

(Google rejects private LAN IPs like `10.x.x.x` or `192.168.x.x` with `Error 400: origin_mismatch`.)

---

## Security Notes

- Never commit `.env`, API keys, OAuth secrets, `*.db` files, or `node_modules/`.
- Always use `wss://` (not `ws://`) for WebSockets on HTTPS deployments.
- Keep `MENTOR_ENABLED=false` and `VITE_MENTOR_ENABLED=false` until your `GEMINI_API_KEY` is configured on the server (never expose model API keys in `frontend/`).
