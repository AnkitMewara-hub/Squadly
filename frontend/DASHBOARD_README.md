# QuadCode Dashboard — Design & Architecture Notes

A Linear / Vercel / NeetCode-inspired redesign of the **QuadCode** dashboard, built on React, TypeScript (`.ts`/`.tsx` components via Vite), Tailwind CSS, `lucide-react`, Framer Motion, Recharts, and `canvas-confetti`.

> Note: The landing/auth route (`/` & `/auth` in `src/pages/AuthPage.jsx`) was intentionally preserved untouched.

## Design System Tokens (`tailwind.config.js` & `src/index.css`)
- **Dark theme default:** `#0B0D12` app canvas (`qc-bg`), `#11141B` surface cards (`qc-surface`), `#171B24` elevated hover/menu surfaces (`qc-elevated`), `rgba(255,255,255,0.06)` hairline borders.
- **Light theme:** Clean `#F8FAFC` canvas, `#FFFFFF` cards, `#F1F5F9` elevated elements, crisp slate contrast.
- **Primary accent:** Electric blue → violet gradient (`#3B82F6` → `#8B5CF6`) used strictly on primary CTAs, active nav indicator, progress rings, and the hero border glow.
- **Semantic colors:** Success `#22C55E`, warning `#F59E0B`, danger `#EF4444`, streak orange `#FB923C`.
- **Typography:** `Inter` for UI/headings (tight `-0.02em` tracking, `1.5` body line height) and `JetBrains Mono` strictly for code, room codes, timers, and numeric metrics.
- **Depth & motion:** Soft shadows, subtle 1px borders, glassmorphism **only** on the Hero Continue Card, `150–200ms` transitions, animated count-ups and progress rings, full `prefers-reduced-motion` support, and visible focus rings (`#3B82F6`).

## Component Architecture
- **Shell:**
  - `src/components/Sidebar.tsx` — Collapsible `240px` (`68px` collapsed) left navigation with grouped sections (`LEARN`, `COLLABORATE`, `COMPETE & TEST`, `ACCOUNT`), animated `layoutId` active indicator, bottom Level/XP card, and avatar level badge.
  - `src/components/Topbar.tsx` — Breadcrumb, `⌘K` Command Palette modal (problems, tracks, 6-char room codes), **Language selector dropdown** (`PATCH /auth/profile`, moved out of KPI cards), streak chip, XP chip, theme toggle, notification bell with unread dot, and account menu.
  - `src/components/Layout.jsx` — Orchestrates desktop sidebar, mobile drawer, route fade transitions, and **5-tab mobile bottom bar** (`Home`, `Tracks`, `Rooms`, `Contest`, `Profile`).
- **Main Column (8/12):**
  - `HeroContinueCard.tsx` — Gradient-bordered glassmorphic resume card with circular progress ring.
  - `StatCard.tsx` — 4 equal-height KPI cards with Recharts mini sparklines and count-up animation (Problems Solved, Current Streak with 7-day flame strip, Mastery % ring, XP/Level bar).
  - `ActivityHeatmap.tsx` — 12-week (`12 × 7`) activity grid with day hover tooltips, current/longest streak summary, and weekly goal bar.
  - `RecommendedList.tsx` — 3 curated problems with reasons, time estimates, XP reward, `Solve`, and persistent `Save` bookmarks.
  - `PatternCard.tsx` — Topic icon in tinted rounded square, 1-line truncated description, proper pluralization (`1 pattern` / `N patterns`), Easy/Medium/Hard dots, progress bar visible at `0%`, state badges (`In progress`, `Recommended`, `Locked`, `Completed`), plus **Grid / Path Timeline** toggle.
  - `OnboardingChecklist.tsx` — Auto-hides once all 3 steps are done (or manually dismissed).
- **Right Rail (4/12):**
  - `DailyChallenge.tsx` — Live midnight countdown, XP badge, and `Solve now`.
  - `ProgressRing.tsx` — Reusable animated SVG ring (used in Hero, Mastery stat, and Weekly Goal).
  - `SkillRadar.tsx` — Recharts `RadarChart` / horizontal bars toggle highlighting the weakest area (`Practice →`).
  - `SquadRoomsWidget.tsx` — Live count badge, room code join input, 3 rooms with stacked avatar initials, copy-to-clipboard feedback, empty state, create & auto-pair links.
  - `ContestCard.tsx` — Live countdown, participant count, and `Register` action.

## Typed Data Layer
- `src/types/dashboard.ts` defines TypeScript interfaces: `User`, `Pattern`, `Problem`, `SquadRoom`, `Contest`, `ActivityDay`, `SkillMetric`, `DashboardBundle`.
- `src/data/dashboardMock.ts` merges live FastAPI endpoints (`/auth/me`, `/dsa/topics`, `/dsa/problems`, `/squad/rooms`, `/judge/submissions`, `/contest/list`, `/mock-test/history`) with deterministic fallbacks for derived fields (XP, 12-week heatmap fallback, supplemental roadmap previews, daily challenge rotation) so the dashboard renders cleanly whether populated or brand new.
