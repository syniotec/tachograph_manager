# Handover — 2026-07-06 session

Context for whoever (human or Claude) picks this up next. Read this before
touching `backlog-pm.md` items 7–13 or the new `/vehicles/[id]` /
`/drivers/[id]` pages — it explains *why* things landed the way they did.

## What this session was

The user pasted 5 screenshots of a competitor tachograph/fleet-compliance tool
("Termine" dashboard, driver/vehicle deadline tables, driver/vehicle
master-data forms) plus a Webfleet weekly violations PDF report, and asked to:

1. Review them against this app and add backlog items for gaps
2. Add mock data as if 50 drivers / 30 vehicles had uploaded cards
3. Later, design/build the missing pages using the `ui-ux-pro-max` skill and
   a Figma design-system library the user pointed at

All three are now substantially done. Details below.

## 1. Backlog review (`backlog-pm.md`)

Added items **7–13**, extended item **3**. Read the full text there, but the
short version:

- **Item 7** (Open, High, foundational): the `.ddd` parser
  (`lib/ddd/identity.ts`) only regex-scans printable text. Real files have
  structured *binary* records for card-expiry date, driver birth date, vehicle
  odometer, the authorizing company-card number, and VU software version —
  none of that is decoded today. This blocks item 8 and the card-expiry parts
  of 9/10. **This is the biggest remaining lift** — a real binary/TLV decoder
  for the EU tachograph Common Data Dictionary, not a quick field add.
- **Item 8** (Blocked on 7): new `DRIVER_CARD_EXPIRY` deadline type.
- **Items 9, 10, 11: DONE this session** (see §3 below).
- **Item 12** (Idea, Low): small dashboard widget polish, not started.
- **Item 13** (Open, depends on item 3): weekly violation PDF report, not
  started — needs item 3's fine/party/category fields first.
- **Item 3** (existing item, extended, still **not implemented**): the
  violations engine is still 100% mock data (`lib/violations/mock.ts`,
  `isMock: true`). The extension adds fine-amount (EUR), liable-party
  (driver/company/§21a ArbZG working-time bucket), and a human violation-type
  category — needed before item 13 can do anything real.

**Explicit scoping decisions** (documented in the Notes section at the bottom
of `backlog-pm.md` — re-read before re-litigating):
- Financing/leasing/insurance/HR-payroll/salary fields from the competitor's
  master-data forms are **excluded** — this stays a compliance tool, not a
  fleet-accounting/HR system.
- "Führerscheinkontrolle" (driving license check) as a deadline type is
  **excluded** — no ddd data source for it at all.

## 2. Mock data (`prisma/seed-mock-fleet.ts`)

Run with `pnpm db:seed-mock-fleet`. Generates 50 drivers + 30 vehicles with
synthetic download history (driver-card ~28d cadence, vehicle mass-storage
~90d cadence, deliberately spread across OK/WARNING/OVERDUE/INCOMPLETE
buckets) and ~900 driving sessions with real speed-sample data.

- **Idempotent by design**: mock rows are tagged (card numbers start `ZZ`,
  VU serials start `DU99`/`DW99`). Re-running wipes and regenerates only that
  subset — the real fixture-ingested driver/vehicle (from
  `pnpm db:ingest-fixtures`) is untouched.
- **Bug fixed during this session**: the first pass of the speed-sample
  generator was an unbounded random walk, so long trips drifted up to the
  clamp ceiling and ~92% of trips falsely showed "overspeed". Fixed by hard-
  capping non-forced sessions well under `OVERSPEED_KMH` (see
  `buildSpeedSamples` in the script) — only the intentional ~18% "forced
  overspeed" sessions trigger it now (verified: ~16% actual rate).
- Typechecks clean against `Prisma.TachoFileCreateManyInput` /
  `Prisma.DrivingSessionCreateManyInput` (don't hand-rewrite the row types —
  a bare `Buffer` field annotation breaks under this TS/lib version, see the
  git history on that file if curious).

**Local DB state right now**: Docker Postgres running via
`docker compose up -d db` (port 55432), migrated, seeded with company/admin,
the 2 real fixture files ingested, mock violations seeded, and the mock fleet
seeded. If you're resuming and the container isn't running, see the README's
"Quick start — Local" section.

## 3. Figma design-system review + new pages

Figma file `uNTCaDLpRs00HJFMOWXxP6` ("Design system library (Copy)") was
reviewed via the Figma MCP tools. Finding: **the app's tokens already match
it almost exactly** — `app/globals.css` says as much in its own header
comment ("pulled live from the Figma design-system library... colors node
8-2; type node 4240-258") from a prior session. Verified colors (`--sam-red
#ff1900`, `--sam-amber #fe7d00`, `--sam-ink #151515`, `--sam-jet #343434`,
`--sam-silver #a7b0b3`, `--sam-cultured #f1f1f1`, `--sam-smoke #fbfbfb`) all
hex-match the Figma variables. One gap noted, not acted on: the Figma
typography page defines a second display font, "ABC Favorit Expanded", used
for some Title styles — the app only loads Montserrat
(`next/font/google` in `app/layout.tsx`). Not clear if that's an intentional
simplification or a gap; flag to the user if it matters before adding more
heading styles.

The library itself is lean — fonts, colors, buttons, nav, tooltips. No
card/table/avatar components in it (confirmed via `search_design_system`
scoped to that library key), so the new pages below are built from raw
tokens + existing app conventions, not pulled Figma components.

**New pages built** (items 9 & 10, both **Done**):
- `app/(app)/vehicles/[id]/page.tsx` — identity fields, stats, Fristen
  section (reuses the existing inline `Calibration57bEditor`), recent trips,
  linked mass-storage-download history. `/vehicles` list rows now link here.
- `app/(app)/drivers/[id]/page.tsx` — card number, name (+ stub badge),
  stats, deadline history, recent trips, linked card-download history.
  `/drivers` list rows now link here.
- Both use one stacked-sections layout (matching the existing
  `/sessions/[id]` convention) rather than the reference tool's
  Übersicht/Termine/Dokumente tabs — no new Tabs primitive was introduced.
  Card-expiry field is stubbed pending item 7.
- New shared components: `components/domain/DeadlineList.tsx`,
  `components/domain/SectionHeader.tsx`.
- Query helpers added to `lib/drivers/queries.ts`, `lib/vehicles/queries.ts`,
  `lib/sessions/queries.ts` for the per-entity detail fetches.

**Deadlines table split** (item 11, **Done**):
- `app/(app)/deadlines/DeadlinesView.tsx` got an "Alle / Fahrer / Fahrzeuge"
  scope selector (a toggle within the existing route, not two separate pages
  — kept the nav rail unchanged). Each scope has its own column set; driver/
  vehicle names link to the new detail pages above. Type-filter dropdown
  auto-hides in the drivers scope (only one type exists there).
- Simplified vs. the original ask: one combined name column (not split
  first/last — matches the `driverLabel()` convention used everywhere else),
  no notification-sent column (no notification-dispatch system exists),
  kilometer columns deferred to item 7. Mobile card view stays unified across
  scopes.
- `lib/deadlines/queries.ts`'s `DeadlineRow.driver` now also selects
  `cardNumber` (needed for the new driver-scope column) — if you see a
  type error on that shape elsewhere, this is why.

## Verification done this session

- `npx tsc --noEmit -p tsconfig.json` — clean
- `pnpm lint` — clean
- `pnpm test` — 27/27 passing (`vitest run`)
- Manual browser walkthrough: dashboard, `/deadlines` (all 3 scopes),
  `/vehicles`, `/vehicles/[id]`, `/drivers`, `/drivers/[id]`, and the
  cross-links between the deadlines table and both detail pages — all
  confirmed working, no console errors.

## Suggested next steps (pick one)

1. **Item 3** (real violation engine) — biggest product-correctness gap left;
   currently 100% mock. Needed before item 13 can do anything.
2. **Item 7** (binary `.ddd` decoder) — biggest engineering lift; unblocks 8
   and the deferred parts of 9–11.
3. **Item 12** (dashboard polish widgets) — smallest, lowest-risk next pick
   if you want a quick win instead.

Nothing in items 3, 7, 8, 12, 13 has been started — pick based on priority
vs. effort tradeoff, or ask the user.
