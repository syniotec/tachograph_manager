# SAM Tachograph Manager — Claude Code Build Plan

> Hand this file to Claude Code. It is the single source of build truth.
> Companion inputs to upload alongside it: `tachograph_manager_feature_set_v2.md` (functional reference),
> the Session Handover doc (locked decisions), the 9 SAM screenshots (design source),
> and the two `.ddd` fixtures (`tacho_file_20260528_0732.ddd`, `tacho_file_20260528_0817.ddd`).

---

## 0. Orientation for Claude Code (read first, then start Phase 0)

**What you are building:** a file-first tachograph compliance manager for small/mid German
transport firms. The hook is *per-trip speed visualisation*. It must look like a native module
of **SAM** (syniotec's construction-management product) — not like Webfleet.

**Design source of truth (in priority order):**
1. **Figma MCP** is connected. The design library file is `uNTCaDLpRs00HJFMOWXxP6`
   ("Design system library (Copy)"). Pull **live tokens** from it — do not hardcode hex from
   the screenshots. Node references provided by the user:
   - Colors: `node-id=8-2`
   - Typography: `4286-491`, `4240-258`, `4134-6037`, `4134-5789`
   - Components (Buttons `1059-547`/`4468-33140`/`1011-47598`, Inputs `490-652`…, Dropdown `1005-46540`…,
     Tabs `314-1743`/`314-1695`, Filter button `378-88`/`378-80`, Data Sheet `858-7914`/`858-8119`,
     Upload `1127-2337`…, Toast/Tooltip/Switch/Slider/Accordion/Date+Time pickers — full list in the
     user's Figma reference doc).
   Use `Figma:get_variable_defs` on the colors node and `Figma:get_design_context` /
   `Figma:get_code_connect_*` on component nodes to generate faithful component code.
2. **The 9 SAM screenshots** — use for layout, composition, and any token the Figma file doesn't expose.
3. **UI/UX Pro Max skill** — invoke it for every screen's design execution. It governs aesthetic quality.

**Design language summary (confirmed from screenshots, verify against Figma):**
- Shell = thin ~64px near-black left icon rail; active item = solid **red rounded square**.
  Bottom-pinned `DE` + gear. Header: page title left; `⊕ Create` + bell + menu + `M.M.` avatar right;
  faint "SAM" wordmark ghosted center.
- Aesthetic = precise neutral utility. White/light surfaces, hairline borders, near-black ink,
  one hot construction-red accent. Pills for all controls/chips/tags. Dense, data-first, Linear-like.
  No gradients, no glassmorphism.
- Status spine = colored dot + label everywhere (grey-hollow / amber / green / red).
- Tables = grouped super-headers, per-column funnel filter + drag handle, thumbnail col, pill cells,
  archived rows at ~40% opacity, footer `Count N` + export.
- Drawers = full-height right slide-over over dimmed canvas; `✕` top-right; primary action bottom-right.
- Numbers everywhere use **tabular-nums** (odometer, days, time, km/h).

**Locked product decisions (do not re-open — from handover):**
- Differentiator = per-trip second-by-second speed chart, auto episode detection, red overspeed
  highlighting, one-line summary ("3 episodes · 4h 22m · 2 overspeed events").
- Deadline clock basis = `last_activity_at` parsed *inside* the .ddd (NOT upload date).
- Duplicate uploads allowed in v1; persistent amber warning banner. Hash dedup → v1.1.
- Unlinked card reads → auto-create driver stub; clock starts immediately; inline quick-assign;
  amber flag.
- `company_id` non-nullable on every table from migration 1. Pilot = tenant ID 1.
- §57b calibration = manual input per vehicle; amber if blank; 2-year countdown from entry date.
- Remaining driving time = computed from uploaded files only; caveat banner showing exact date range.
- `DrivingSession` is the central data spine.
- Violations screen = MOCKED (realistic data + "coming soon" banner). Detection engine is v1.1.
- Auth = email+password; roles Admin / Fleet Manager / Dispatcher. German UI in v1. i18n architecture
  present (next-intl), DE only. CSV export of deadline tables only.

**v1 screens:** Dashboard · Deadlines (vehicles+drivers) · Upload+Parse · Speed&Activity (the
differentiator) · Violations (mock). Plus Drivers & Vehicles master tables that the deadline
screens depend on.

**Stack (locked):** Next.js 14+ App Router · TypeScript · Tailwind · shadcn/ui · Prisma ·
Supabase (Postgres, auth, storage) · TanStack Query (server state) · Zustand (client state) ·
Recharts (donuts/bars) + **custom SVG/Canvas for the speed chart** · next-intl · Vercel.

**Working rules for Claude Code:**
- Atomic commits: one component / one endpoint / one migration per task.
- TypeScript strict. No `any`. Zod-validate every API boundary and every parsed .ddd field.
- Build tokens & primitives before screens; data model before everything.
- Write a test alongside the parser and the deadline engine (the two correctness-critical pieces).
- Don't build a Kanban board — it's in SAM but not in this product's v1 scope.

---

## .ddd FORMAT — VALIDATED SPEC (Phase 1 implements exactly this)

Confirmed by parsing the two real fixtures this session. Treat as ground truth.

- File size of fixtures: 110,766 bytes each. The 0817 file is a re-download of the same VU 45 min
  later → the **duplicate scenario** for testing the warning banner.
- **Speed data:** a **ring buffer of separate driving episodes** built from **64-byte minute blocks**,
  each: `[4-byte big-endian Unix timestamp][60 × 1-byte km/h]` (1 Hz).
  - **Corrected from empirical parsing (supersedes the earlier "1,440 contiguous block" claim):**
    the data is **~44 episodes**, NOT one contiguous run. An episode is a maximal run of consecutive
    `+64`-byte / `+60s` blocks. Totals: **0732 = 1,261 blocks**, **0817 = 1,255 blocks**, scattered
    across byte offsets **16,221 → ~107,000**. Offset 16,221 is only the *first* episode (0732: 59
    blocks, 0817: 15 blocks). Bytes `[0, 16,221)` are identity/header only; there is **no separate
    ~30KB section**. Episode sample counts range **10–152 blocks**.
  - Detect episodes by the cadence, never by hardcoded offsets: walk candidate offsets and keep maximal
    runs where each `+64` step yields a valid in-window (2025–2027) BE timestamp exactly `+60s` after the
    previous; runs `≥ 10` blocks are real (`MIN_EPISODE_BLOCKS`).
  - Speed bytes are km/h; the observed domain is small (file max **91** km/h in both fixtures), not 0–250.
- **Identity fields (regex on latin-1 decode), all confirmed present in fixtures:**
  - Driver card number `[A-Z]{2}[0-9]{14}` → fixture has `DF00031982670001`.
  - VU serials `DU…` / `DW…` 16-char → `DU00000920439300`, `DW00000778885003`.
  - VIN `[A-HJ-NPR-Z0-9]{17}` (must contain both letters and digits) → `WMA80JZZ5TM974079`.
  - Registration preceded by bytes `56 45 52 20` (`VER `) → `VER MH 54` at offset 451.
  - Driver name: latin-1, space-padded, preceded by `0x01` separator → "Gerd Walter".
  - Company name + address separated by `0x01` → "M. Huhs Lohn-& Fuhrunternehmen GmbH" +
    "Grasdorfer Str. 8, 28870 Ottersberg" (note: file has no space after `Lohn-`).
  - Manufacturer = the digit-free brand that repeats once per vehicle record → "MAN Truck & Bus SE".
    (The single-occurrence "Continental Automotive Technologies" is the tachograph/VU device maker,
    not the vehicle OEM — pick by frequency, not by longest run.)
- **Deadline clock basis:** `last_activity_at` = the latest valid block timestamp found in the file
  (the MAX block ts, NOT `uploaded_at`). It is **fixture-specific** — the earlier blanket assertion was
  wrong: 0732 → `2026-05-28 07:28:00Z`, 0817 → `2026-05-28 08:06:00Z`. (`coverage_start` = MIN block ts:
  0732 → `2026-05-21 07:56:00Z`, 0817 → `2026-05-21 08:40:00Z`.) Genuine ring buffer: 0732 retains
  day-1 08:00 but not day-7 08:06; 0817 is the reverse — the later download overwrote the oldest minutes.

Parser acceptance test: feed both fixtures, assert the IDs above, assert **≥40 episodes** with total
blocks in range (0732 ∈ [1240, 1280], 0817 ∈ [1235, 1275]), assert per-fixture `last_activity_at`
(0732 = `2026-05-28T07:28:00Z`, 0817 = `2026-05-28T08:06:00Z`, and `0817 > 0732`), and assert the
second upload flagged as a probable duplicate of the first.

---

## Phase 0 — Project Setup (Day 1)

- **0.1** `create-next-app` (App Router, TS, Tailwind, ESLint). Enable strict mode in `tsconfig`.
- **0.2** Install: `@prisma/client prisma`, `@tanstack/react-query`, `zustand`, `zod`,
  `recharts`, `next-intl`, `@supabase/supabase-js @supabase/ssr`, `date-fns`, shadcn/ui init.
- **0.3** Supabase project + `.env` (`DATABASE_URL`, `DIRECT_URL`, anon/service keys). Storage bucket
  `tacho-files` (private).
- **0.4** Folder structure: `app/(auth)`, `app/(app)/{dashboard,deadlines,upload,sessions,violations,drivers,vehicles}`,
  `components/{shell,ui,charts,domain}`, `lib/{ddd,deadlines,db,i18n}`, `messages/de.json`, `prisma/`.
- **0.5** TanStack Query provider + Zustand store skeleton in `app/(app)/layout.tsx`.
- **0.6** Commit baseline.

## Phase 1 — Data Model & .ddd Parser (Days 1–3)

- **1.1** Prisma schema — all tables with `company_id` non-nullable FK. Entities exactly per handover:
  `Company, User, Driver, Vehicle, TachoFile, DrivingSession, DeadlineTracker, Violation`.
  Use the field lists from the handover verbatim. `raw_speed_data` as `Json`/`Bytes`.
- **1.2** Migration 1 + seed: Company id=1 (M. Huhs Lohn- & Fuhrunternehmen GmbH), one Admin user.
- **1.3** `lib/ddd/types.ts` — Zod schemas for ParsedTachoFile (identity + sessions + last_activity_at).
- **1.4** `lib/ddd/sections.ts` — the cadence-based speed-section detector (validated spec above).
- **1.5** `lib/ddd/identity.ts` — regex extractors for card#, VU serial, VIN, registration, names, company.
- **1.6** `lib/ddd/parse.ts` — top-level `parseDdd(buffer): ParsedTachoFile`. Returns episodes
  (maximal `+60s`/`+64-byte` runs ≥ `MIN_EPISODE_BLOCKS`), per-episode speed arrays, and `last_activity_at`.
- **1.7** **Parser test** (`lib/ddd/parse.test.ts`) using both fixtures — assertions per acceptance test above.
- **1.8** Duplicate heuristic: same VU serial + overlapping activity window → `isProbableDuplicate`.

## Phase 2 — Core UI Shell & Auth (Days 2–4)

- **2.1** Pull color + type tokens via **Figma MCP** (`get_variable_defs` on `node-id=8-2`; typography nodes).
  Write them into `globals.css` as CSS vars + `tailwind.config` theme extension.
  **Resolve the amber rule here:** read the Figma status/semantic tokens; if Figma defines distinct
  tokens for "warning/incomplete" vs "pending/in-progress", map compliance-amber to the
  incomplete/warning token and use grey-hollow for upcoming-neutral. Document the chosen mapping in
  `components/domain/StatusChip.tsx` as a comment. (User delegated this decision to live tokens.)
- **2.2** `components/shell/AppRail.tsx` — icon rail, red active square, bottom DE+gear. Routes wired.
- **2.3** `components/shell/AppHeader.tsx` — title slot, Create, bell, menu, avatar, ghost SAM wordmark.
- **2.4** `Breadcrumb` in title slot ("Section / Sub-section / View").
- **2.5** Auth: Supabase email+password. `(auth)/login`, middleware route-guard, role on `User`.
  Roles gate nav visibility (Dispatcher sees driving-time views; Admin sees all).
- **2.6** shadcn/ui primitives themed to SAM, generated from Figma component nodes: Button (primary-red,
  dark-pill, ghost, outline-pill, danger), FilterPill/Dropdown, inputs, Date/DateTime pickers,
  SegmentedToggle, Tabs, Switch, Slider, Tooltip, Toast, Accordion, Tag/TagChevron, Avatar.
  Invoke the **UI/UX Pro Max skill** for fidelity.

## Phase 3 — Deadline Engine (Days 4–7)

- **3.1** `lib/deadlines/compute.ts` — pure function: given last_completed_at + interval_days → next_due_at
  + status (ok/warning/overdue) + relative label ("seit X Tagen" / "noch X Tage"). Unit-tested.
- **3.2** Recompute on file ingest: update DeadlineTracker rows from each parsed file's last_activity_at.
  Driver-card = 28-day (56 for Gen 2 — architecture-ready). Vehicle mass-storage = 90-day.
  §57b = 2-year from manual `calibration_date_57b`; amber if null.
- **3.3** `components/domain/DataTable.tsx` — generic: super-header groups, per-column funnel filter +
  drag handle, sortable, sticky header, thumbnail cell, pill cell, archived-row dimming, footer
  count+export. (Built from Figma "Data Sheet" nodes.)
- **3.4** `components/domain/DeadlineTable.tsx` — specializes DataTable: tabs with `(overdue/total)`
  counts, RelativeDeadlineCell, traffic-light StatusChip, inline quick-assign for stub drivers.
- **3.5** `/deadlines/vehicles` + `/deadlines/drivers` pages. CSV export (deadline tables only).
- **3.6** `/drivers` + `/vehicles` master DataTables (stub flags; §57b manual input modal).

## Phase 4 — Dashboard & KPI Cards (Days 5–8)

- **4.1** `KPICard` shell (title, Details drill-link, chart slot, pencil/editable affordance).
- **4.2** Charts (Recharts, SAM-themed, tabular-nums, no shadows/3D):
  `DonutChart` (total in center hole), `GroupedBarChart`, `StackedBarChart`, `GaugeBar`, `BigNumberStat`.
- **4.3** `/dashboard` with the 5 cards: overdue downloads (vehicles vs drivers bar), next card expiry
  (big number + name), deadline completion donut (done/upcoming/overdue), fine trend (mock until v1.1),
  avg daily driving hours. Each card links to its full view.
- **4.4** Empty/loading/error states (skeleton loaders, line-illustration empty state à la img 5).

## Phase 5 — Speed & Activity Visualisation (Days 6–10) — THE DIFFERENTIATOR

- **5.1** `lib/ddd/episodes.ts` — episode auto-detection (contiguous driving runs; overspeed flag when
  km/h > limit). One-line summary generator.
- **5.2** `lib/viz/downsample.ts` — LTTB downsampling so 86,400 pts/day render smoothly.
- **5.3** `components/charts/SpeedChart.tsx` — custom SVG/Canvas: line, red overspeed fill bands,
  episode markers, pointer crosshair tooltip (exact km/h + timestamp), brush mini-map, zoom/pan,
  responsive (mobile → summary + tap-to-expand). Prioritise performance; this is the product.
- **5.4** `components/charts/EpisodeStrip.tsx` — "N episodes · Hh Mm · K overspeed events".
- **5.5** `components/charts/ActivityTimeline.tsx` — Gantt bands (driving/work/avail/rest) on a 24h
  axis, multi-day stack, hover detail, time-axis aligned to SpeedChart.
- **5.6** `/sessions/[id]` page assembling the above + remaining-driving-time with DataRangeCaveatBanner.

## Phase 6 — Violations Mock Screen (Days 9–11)

- **6.1** Seed realistic mock violations (real EU 561 types, MI/SI/VSI/MSI, real driver names/dates).
- **6.2** `/violations` — violation severity distribution + list, styled identically to real screens,
  with a clear "coming soon" banner. Must look real enough to sell the roadmap.

## Phase 7 — CSV Export & Polish (Days 10–12)

- **7.1** CSV export util for deadline tables (vehicles + drivers).
- **7.2** `DuplicateWarningBanner` (persistent) + `DataRangeCaveatBanner` wired everywhere relevant.
- **7.3** Toaster wiring; full empty/loading/error pass; mobile responsive sweep (375px).
- **7.4** Accessibility pass: contrast, 44px tap targets, focus rings, ARIA on icon buttons, tabular-nums.
- **7.5** German strings audit in `messages/de.json`; i18n architecture verified (no hardcoded UI text).

---

## The 3 Hardest Technical Problems + Recommended Approaches

1. **Rendering 86,400 speed points/day without jank.** Recharts cannot. Use a custom SVG/Canvas
   chart with LTTB downsampling to ~1–2k visible points, re-sampling on zoom. Canvas for the line
   layer, SVG overlay for crosshair/markers. Budget the most time here — it's the differentiator.
2. **Robust .ddd section detection across files.** Offsets and header skips vary; day-boundary
   markers interleave. Don't hardcode offset 16,221 — use the cadence detector (validated above) and
   keep the fixtures as regression tests. Guard against malformed/truncated files (parse_status=error).
3. **Deadline correctness from irregular uploads.** The clock is `last_activity_at` inside the file,
   and files arrive irregularly, so "remaining time" is always partial. Make the caveat banner
   first-class (exact covered range), and make `lib/deadlines/compute.ts` a pure, unit-tested function
   so the legal math is auditable.

## The Single Most Important Architectural Decision Before Writing Code

**Make `DrivingSession` the immutable spine and treat parsing as a pure, versioned transform.**
Every screen (deadlines, speed chart, timeline, remaining-time, future violations) reads from
`DrivingSession` + `DeadlineTracker`, never from raw files at render time. Parse once on ingest,
store sessions + computed deadlines, keep `raw_speed_data` for the chart. This keeps the differentiator
fast, makes the deadline math testable, and lets the v1.1 violation engine bolt on by reading sessions —
no re-architecture. Decide the `DrivingSession` shape (esp. how speed arrays are stored/queried) before
Phase 1.

## Recommended First Message to Claude Code

> This is a Next.js 14 App Router + TypeScript + Tailwind + shadcn/ui + Prisma + Supabase project.
> Read BUILD_PLAN.md fully. Use the connected Figma MCP (file `uNTCaDLpRs00HJFMOWXxP6`) to pull live
> color/type tokens and component definitions, and invoke the UI/UX Pro Max skill for all design work.
> Start with Phase 0 (project setup) and Phase 1 (data model + .ddd parser). For Phase 1, implement the
> validated .ddd spec in BUILD_PLAN.md and use the two uploaded .ddd files as parser test fixtures —
> the parser test must assert the documented IDs, the ring-buffer episode structure (~44 episodes, NOT a
> 1,440-block run), and per-fixture last_activity_at (0732 = 2026-05-28T07:28:00Z, 0817 =
> 2026-05-28T08:06:00Z). Do not start UI screens until the data model and parser pass their tests.
> Work in atomic commits, one task per commit. Show me the Prisma schema and the DrivingSession shape
> for approval before running the first migration.
