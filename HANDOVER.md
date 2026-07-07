# Handover — 2026-07-07 session (EU 561 engine)

Context for whoever (human or Claude) picks this up next. Read this before
touching the Violations page or the new violation engine (`lib/violations/`) — it
explains *why* things landed the way they did. The prior handover (also
2026-07-07, now superseded) covered items 7, 8, 14 and the Violations *visualisation*
on top of mock data; **this** session replaced that mock data with a real rule
engine (backlog item 3).

## What this session was

One thread, done end-to-end: **item 3 — the real EU 561 violation engine.** The
Violations screen *looked* real last session but was 100% demo data behind a
"Demo-Daten" banner. It now runs a genuine rule engine that derives violations
from the parsed driving sessions, with the three extra `Violation` fields (fine /
liable party / category) item 3 called for.

Everything was committed to `main` and pushed to GitHub.

## The two scope decisions (both the user's call)

**1. Path A — approximation, not exact.** EU 561 is legally defined over the
driver card's minute-resolution *activity* records (DRIVING / OTHER_WORK /
AVAILABILITY / REST). Those are **not decoded** — item 7 deliberately stopped at
anchor-based extraction and the ASN.1 activity decoder was declined. Rather than
block item 3 on that parser lift, the user chose **Path A**: derive violations
from the speed episodes we already have — **DRIVE = a speed episode, REST = the
gap between episodes.** (Path B — decode the VU *Activities* TREP first for a
regulation-exact result — was laid out and explicitly deferred.)

**2. "All three now"** — include `fineEur` + `liableParty` + `category` in this
pass (not just the engine), even though `fineEur` meant sourcing Bußgeldkatalog
values. This unblocks item 13's data dependency.

## The architecture — decoupled so Path B is a *feeder swap*, not a rewrite

This is the important design decision. `lib/violations/engine/`:

- **`types.ts`** — the seam: `ActivityInterval { start, end, kind: DRIVE|REST }`.
  The rules read this normalised timeline and **never touch raw speed**.
- **`feeder.ts`** — `sessionsToIntervals()`: the ONLY thing that knows about speed
  episodes. Sorts a driver's episodes, emits a DRIVE per (merged) episode and a
  REST per gap. **Merges overlapping episodes** (dedups re-imports + handles a
  driver logged in two vehicles). **Never emits a rest before the first or after
  the last episode** — a coverage-edge gap tells us nothing about a real rest.
- **`rules.ts`** — the four EU 561 rules + Reg (EU) 2016/403 severity bands.
- **`fines.ts`** — the Bußgeldkatalog table.
- **`index.ts`** — `computeViolations(oneDriversSessions)` orchestrates feeder → rules.

**If the activity decoder ever lands, you rewrite `feeder.ts` to emit true
activity intervals and change nothing else** — `rules.ts`, `fines.ts` and all 36
engine tests stay as-is. That was the whole point of the abstraction.

Persistence: **`lib/violations/recompute.ts`** `recomputeViolations(companyId)`
(mirrors `deadlines/recompute.ts`) loads sessions grouped by driver, runs the
engine, resolves each violation's vehicle from its anchoring episode, and
replaces the whole `Violation` set atomically. Driven by
**`prisma/compute-violations.ts`** → `pnpm db:compute-violations`.

## The four rules (approximation thresholds)

Only **clear** breaches flag; the regulation's "N times per week" extensions stay
unflagged to keep false positives low.

| Rule | Category | Flags when | Liable party |
|---|---|---|---|
| Art. 6(1) | `DAILY_DRIVING` | daily driving **> 10h** (9–10h extension not flagged) | COMPANY |
| Art. 7 | `BREAK` | continuous driving **> 4.5h** without a ≥45-min break | DRIVER |
| Art. 8(2) | `DAILY_REST` | a daily rest (a boundary gap ≥7h) **< 9h** | DRIVER |
| Art. 6(3) | `WEEKLY_DRIVING` | ISO-week driving **> 56h** | COMPANY |

- **Days** are split by a REST ≥7h (`DAY_BOUNDARY_REST`); a shorter gap is a
  break/wait, not a failed overnight rest — a conservative heuristic.
- **Continuous-driving runs** only reset on a single ≥45-min gap. The 15+30 split
  break isn't reconstructed (documented limitation → possible false positive).
- **Severity bands** are real (Reg 2016/403), keyed on how far over/under the
  limit — not random. All four MI/SI/VSI/MSI appear in the seeded data.

## The three new fields

- **`fineEur`** (`fines.ts`) — bundeseinheitlicher Bußgeldkatalog **2026**, rates
  confirmed via live web search: driving overrun **30→60 €/½h** (tiered at 2h),
  break **30 €/15 min**, rest **30→60 €/h** (tiered). Operator pays **3×** the
  driver (`OPERATOR_MULTIPLIER`). Published base rates — real notices add fees;
  reported as a **Richtwert**.
- **`liableParty`** (new `LiableParty` enum DRIVER / COMPANY / WORKING_TIME) —
  single-attribution *simplification* along a defensible line: **driving-TIME
  overruns (daily/weekly) → operator** (Halterverantwortung / scheduling),
  **break + rest → driver** (personal duty). Both parties are technically
  co-liable; this split is what makes the fines-by-party chart non-trivial.
  **`WORKING_TIME` (§21a ArbZG) is a reserved, currently-unused enum value** — it
  needs other-work data we don't decode.
  ⚠️ *Originally only WEEKLY→COMPANY, which left COMPANY empty (weekly rarely
  trips in the thin mock data). Moving DAILY_DRIVING→COMPANY too is what gives the
  two-party split. If you re-tune, keep at least one common category on COMPANY.*
- **`category`** (`String?` stable key, localised in `labels.ts`
  `violationCategory()`) — DAILY_DRIVING/BREAK/DAILY_REST/WEEKLY_DRIVING. Drives
  the by-type chart; distinct from the article `code` (the legal citation, still
  stored + shown). Kept a String (not enum) for flexibility ahead of item 16.

Schema: migration `20260707090728_add_violation_fine_fields` added the three
fields (all **nullable** — avoids the interactive data-loss prompt; the engine
always sets them) and the `LiableParty` enum.

## What changed around the engine

- **Mock path retired:** `lib/violations/mock.ts` + `prisma/seed-mock-violations.ts`
  deleted; `db:seed-violations` → **`db:compute-violations`** (README updated).
- **`isMock` kept but vestigial** — the engine always writes `false`; the field
  stays for a possible future manual-entry path. The banner no longer keys on it.
- **Reset semantics changed:** violations are now fully derived, so
  `resetCompanyData` deletes **all** company violations (was: only `isMock=false`,
  preserving demo rows). Settings copy (DE+EN) updated — no more "Demo-Verstöße
  bleiben erhalten".
- **UI** (`app/(app)/violations/page.tsx`, `SeverityCharts.tsx`): "Demo-Daten"
  banner → **methodology note** (`Info` icon, always on); a **total-fines KPI**;
  the by-type chart now groups by **category**; a new **fines-by-liable-party**
  chart (`FinesByParty`); fine + party + measured magnitude ("10:47 h / max
  10:00 h") in the table/cards. `formatEur` added to `lib/format.ts`.
- **The "—" vehicle fix (subtle, don't undo):** aggregate day/week violations —
  and break violations anchored on a *merged* episode — have `sessionId=null` →
  `vehicleId=null`. `summarize()` in `page.tsx` **excludes null-vehicle rows from
  the "By vehicle" ranking and the affected-vehicle count**, else a blank "—"
  bucket (99 rows) tops the offenders chart. Per-row the "—" still shows in the
  table (honest: that violation has no single vehicle).

## Local state right now

- Docker Postgres running (port 55432), migrated (incl. the new fields).
- Seed chain: company/admin → `db:ingest-fixtures` → `db:seed-mock-fleet` →
  **`db:compute-violations`** (run last — needs sessions to exist).
- Current data (company 1): **411 violations / 51 drivers / €96,570 total**;
  party split Driver €77,940 / Operator €18,630; all four severities present.
  BREAK dominates (353) — see the artifact note below.

## Verification done this session

- `npx tsc --noEmit` clean · `pnpm lint` clean · `pnpm test` **66/66** (30 prior +
  36 new: feeder overlap/gap/coverage-edge, each rule at its boundaries, the fine
  table, end-to-end).
- Browser walkthrough on real seeded data in **DE + EN, desktop + mobile**:
  methodology banner, 5 KPIs, trend, severity donut, by-category, top offenders,
  fines-by-party, and the table (fine column + party sub-label). No console errors.

## Known quirk / honest caveat (left as-is)

On the **mock fleet**, a driver's synthetic sessions (own card stream + partner
vehicle streams) can overlap in time, so the feeder merges them into long
continuous runs → **BREAK violations dominate**, including implausible 12h+
continuous runs. This is a **mock-data artifact**, not an engine flaw (real card
data is one-vehicle-at-a-time, so episodes wouldn't overlap like this). The
methodology banner covers it. Reshaping the mock generator for realistic driving
patterns was out of scope. If a demo needs a cleaner distribution, that's the
lever — not the engine.

## Suggested next steps

1. **Item 15 — explanation `InfoTooltip`s** on every page/feature/graph. Low-risk,
   spreads everywhere, good groundwork before the rewrite (item 16). The Violations
   charts already model the pattern (each has an `InfoTooltip`).
2. **Item 13 — weekly violation PDF report.** Its data dependency (fine / party /
   category) is now **satisfied**; only the report page + a PDF-render approach
   remain to be chosen.
3. **Item 12 — dashboard polish widgets.** Small quick win.
4. **Path B (engine follow-up), when appetite exists:** decode the VU *Activities*
   TREP → real per-driver activity, and **swap `feeder.ts`** to emit those
   intervals. The rule engine and its tests do not change. First verify the
   fixtures actually carry a clean Activities TREP (unconfirmed).

Item 16 (rewrite to a provided architecture) is still explicitly **last** — carry
this engine's domain logic and the interval abstraction over.
