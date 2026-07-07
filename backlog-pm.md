# Backlog — PM

A running list of follow-up items and recommendations surfaced during build
sessions, captured here so we can pick them up in future sessions. Each item
notes the context, what's needed, and a rough priority.

> Status legend: **Open** = not started · **Blocked** = waiting on an input ·
> **Idea** = optional / needs a product decision.

---

## 1. English as a second language

**Status:** Open · **Priority:** High

The UI is currently German-only (`next-intl`, single `messages/de.json` locale).
Add English as a second language so the app can be used by non-German speakers.

What's needed:
- Add `messages/en.json` mirroring every key in `messages/de.json`.
- Wire locale selection (the rail already shows a static "DE" indicator — turn it
  into a real language switch, persisted per user).
- Audit for hardcoded German strings in components/pages (several screens still
  embed German copy directly, e.g. empty-state text, the violations demo banner,
  the §57b form labels) and move them into the message catalog.
- Decide default locale and fallback behaviour.

---

## 2. Supabase authentication (go-live)

**Status:** Blocked (needs Supabase project credentials) · **Priority:** High

Auth was intentionally deferred to the end. All scaffolding is in place: the
`/login` page + form, route-guard middleware, and the `isSupabaseConfigured()`
seam. Until real credentials are present the guard is inert and the app renders
as ADMIN / company 1 via the auth stub.

What's needed (once credentials are provided):
- Provide `DATABASE_URL`, `DIRECT_URL`, anon key, and service-role key.
- Point Prisma at Supabase, run the migration, seed company 1 + an admin user.
- Create the private `tacho-files` storage bucket.
- Create the admin auth user (email `admin@m-huhs.de`, password set in the
  Supabase dashboard) and link it to the seeded `User` row.
- Replace the `getSessionRole()` / `getSessionCompanyId()` stubs in
  `lib/auth/session.ts` with real session lookups.
- Verify the guard flips on and role-gated nav behaves (Admin vs Fleet Manager
  vs Dispatcher).

---

## 3. Real EU 561 violation engine

**Status:** Done (approximation engine; Path A) · **Priority:** Medium

The Violations screen showed **mocked** data behind a "Demo-Daten" banner. It now
runs a **real rule engine** that derives violations from the parsed driving
sessions. The mock path (`lib/violations/mock.ts`, `db:seed-violations`) is gone.

**Scope decision (recorded):** EU 561 is legally defined over the driver card's
minute-resolution *activity* records (DRIVING/OTHER_WORK/AVAILABILITY/REST), which
are **not decoded** (item 7 stopped at anchor extraction; the ASN.1 activity decode
was declined). Rather than block on that, we shipped **Path A — a speed-episode
approximation**: DRIVE = a speed episode, REST = the gap between episodes. The
engine is **decoupled behind a normalised interval abstraction** so that if the
activity decoder ever lands, only the *feeder* changes — `rules.ts` and its tests
do not. (Path B, decoding the VU Activities TREP first, was considered and deferred.)

**Shipped** (`lib/violations/engine/` — `feeder.ts`, `rules.ts`, `fines.ts`,
`types.ts`, `index.ts`; `lib/violations/recompute.ts`; `prisma/compute-violations.ts`
→ `pnpm db:compute-violations`):
- **Four rules** over the interval timeline: Art. 6(1) daily driving > 10h,
  Art. 7 continuous driving > 4.5h without a ≥45-min break, Art. 8(2) daily rest
  < 9h, Art. 6(3) weekly driving > 56h. **Real severity bands** (Reg (EU) 2016/403),
  not random. Only clear breaches flag (the 10h-twice/week and 9h-thrice/week
  extensions stay unflagged) to keep false positives low.
- **Real `Violation` rows** (`isMock=false`); `resetCompanyData` now wipes all
  (derived) violations, and the demo banner became an honest **methodology note**.
- **All three extra fields** (item 13's data dependency — now satisfied):
  - **`fineEur`** — from the bundeseinheitlicher Bußgeldkatalog (2026): driving
    overrun 30→60 €/½h (operator 3×, tiered at 2h), break 30 €/15 min, rest
    30→60 €/h. `lib/violations/engine/fines.ts`.
  - **`liableParty`** (`LiableParty` enum DRIVER/COMPANY/WORKING_TIME) — single-
    attribution simplification along a defensible line: driving-TIME overruns
    (daily/weekly) → operator (Halterverantwortung), break/rest → driver.
    WORKING_TIME (§21a ArbZG) is reserved (needs other-work data we don't decode).
  - **`category`** (stable key, localised) — DAILY_DRIVING/BREAK/DAILY_REST/
    WEEKLY_DRIVING; drives the by-type chart, distinct from the article `code`.
- **Dashboard** gained a total-fines KPI, a category-grouped by-type chart, and a
  **fines-by-liable-party** chart. Table/cards show the fine + party + the measured
  magnitude ("10:47 h / max 10:00 h"). DE + EN, desktop + mobile — verified.
- **36 new Vitest** cases (feeder overlap/gap/coverage-edge, each rule at its
  boundaries, the fine table). `pnpm test` = 66/66.

**Honest approximation caveats** (surfaced in the in-app methodology banner):
speed-0 inside an episode can't be split driving-vs-other-work; a gap can be a real
rest OR a card-pull / switch to an un-downloaded vehicle / the coverage edge (so
edge gaps aren't treated as rests); attribution is per-VU (driving in un-downloaded
vehicles is invisible — the engine under-counts rather than inventing driving); the
15+30 split break isn't reconstructed. On the mock fleet, overlapping synthetic
sessions merge into long continuous runs, so BREAK dominates — a data artifact, not
an engine flaw. **Follow-up (Path B):** decode the VU Activities TREP and swap the
feeder for a regulation-exact result; the rule engine stays unchanged.

---

## 4. Mobile navigation: bottom tab bar (alternative)

**Status:** Idea · **Priority:** Low

The mobile nav is currently a hamburger-triggered full-height side drawer. A
bottom tab bar is an alternative pattern some users prefer for thumb reach on
phones. Revisit if mobile usage data or user feedback suggests it.

---

## 5. Upload history as a simple table

**Status:** Open · **Priority:** Medium

The upload flow currently shows per-file processing outcomes inline on the
upload form, but there is no persistent history view. Surface previously
uploaded `.ddd` files in a simple table so an operator can see what has been
ingested over time.

What's needed:
- A table of `TachoFile` rows for the company (original name, size, uploaded at,
  parse status, coverage range, duplicate flag, episode/sample counts).
- Sensible defaults: most-recent first; clear status badges (OK / partial /
  error / duplicate).
- Fully translated (DE/EN), consistent with the rest of the app.

---

## 6. Speed & activity ("Velocity and activities") as a table view

**Status:** Done · **Priority:** Medium

Reframed the Sessions / Speed & activity screen as a **dense, lossless table**
modelled on the Figma "equipment database" design
(https://www.figma.com/design/xheZRWGN3yzxb9oQ7kdEIC/SAM?node-id=15-6690&m=dev),
pulled via the Figma MCP.

**Shipped** (`app/(app)/sessions/SessionsView.tsx`, `lib/sessions/queries.ts`):
- **Two-tier grouped column headers** (the design's signature): category bands —
  **Fahrt / Fahrzeug / Fahrer / Geschwindigkeit / Status / Quelle / Aktion** —
  over 15 individual sub-columns, with vertical group dividers. Built as a
  semantic `<table>` (native column alignment; grouped `colSpan` bands) driven by
  a single column model so the two header tiers and the body never drift.
- **Lossless:** every stored session scalar gets its own column — date, period,
  duration, vehicle registration, **manufacturer, VIN, device (VU serial)**,
  driver, **card number**, Ø / max speed, **sample count**, overspeed + overlap
  status chips (colored-dot pills), and **source file**. The three bolded groups
  were previously only on the detail page (or not surfaced at all).
- `listSessions` / `SessionListItem` extended with `vehicle.vin`,
  `vehicle.manufacturer`, `driver.cardNumber`, and `sourceName` (all cheap — no
  speed blob). `SessionDetail` simplified to reuse the enriched base.
- **Responsive:** desktop gets the dense table (full-width container, horizontal
  scroll keeps every column present); < lg keeps stacked cards, now enriched with
  a labelled secondary grid so nothing is lost on mobile either. Rows navigate to
  the detail (click + keyboard; a real `<Link>` chevron for new-tab/mid-click).
- **Search broadened** to span every text column (vehicle, driver, manufacturer,
  VIN, device, card number, source file); existing status/vehicle/date filters
  and the summary count preserved. Fully translated DE + EN.
- Verified: `tsc` clean, `lint` clean, `test` 66/66; browser walkthrough in DE +
  EN, desktop + mobile, no console errors.

The speed **chart** and per-run **overspeed breakdown** stay on the detail page —
they need the decoded 1-Hz blob and are time-series, not tabular columns, so they
aren't "lost," just not list columns.

---

## 7. Structured binary `.ddd` decoding (foundational parser upgrade)

**Status:** Done (pragmatic scope) · **Priority:** High

Surfaced while reviewing a competitor tool's vehicle/driver master-data screens.
The current parser only regex-scanned **printable text** fragments (card number,
VU serial, VIN, registration, driver name, manufacturer, company name/address).

**Key finding during implementation:** the two fixtures are **Gen2 (Smart
Tachograph, TREP v2) _Vehicle-Unit_ downloads**, not driver-card downloads — the
1-Hz speed blocks are genuine `VuDetailedSpeedBlock` records and the header is a
real BER-TLV ECC certificate chain. That distinction changes what's obtainable:
a VU download carries the card's **expiry** (in its card insertion/withdrawal
records) but **not** the card holder's date of birth (DOB lives only on a
driver-card download's `EF_Identification`, which we don't have). So the chosen
scope was **pragmatic anchor-based extraction** (matching the existing
`identity.ts` philosophy), not a full ASN.1 VU decoder.

**Shipped** (`lib/ddd/identity.ts` + `types.ts`, cross-fixture Vitest coverage):
- **Driver card expiry** — decoded from the 4-byte TimeReal in the card record,
  anchored on the same `\x01\x0D<cardNumber>` marker the name extractor uses
  (`+19` bytes → past the 16-char number + 1 generation byte). Fixtures decode to
  `2029-08-28T23:59:59`. Persisted to `Driver.cardExpiryDate`. **Unblocked item 8.**
- **Workshop/company card** (`D[WC]` prefix, e.g. `DW00000778885003`) recorded on
  the VU. Persisted to `TachoFile.workshopCardNumber`, surfaced per-download on
  `/vehicles/[id]`.
- **Operator name/address** (previously parsed then dropped) — now persisted to
  `TachoFile.operatorName`/`operatorAddress`, surfaced once on `/vehicles/[id]`.

**Deliberately NOT done** (documented so the next session doesn't chase them):
- **Driver DOB** — not present in a VU download. Would need actual driver-card
  (`.ddd`) downloads. No fixture for it.
- **Vehicle odometer** — a frequency probe only hit false positives inside the
  speed-block region, and the card-IW-record odometer offset decoded to garbage.
  Not cleanly anchorable without a real ASN.1 VU-record decoder (the "Full ASN.1
  VU decoder" option was considered and declined for scope). Still deferred.
- **VU software version** — no stable anchor found; deferred with odometer.

**Known quirk left as-is (low risk):** the loose `VU_SERIAL_RE = /D[UW].../`
means the workshop card `DW...` is *also* collected into `identity.vuSerials`
(and asserted there in `parse.test.ts`). Vehicle identity still resolves
correctly because ingest picks the alphabetically-first serial (`DU...`, the real
VU serial). Tightening this would be more correct but touches the duplicate
heuristic and an existing test — not worth the risk now.

---

## 8. New deadline type: driver card expiry

**Status:** Done · **Priority:** Medium

The reference tool tracks "Ablauf Fahrerkarte" — the driver's physical smart
card's own expiry date — as a deadline distinct from the existing 28-day
`DRIVER_CARD_DOWNLOAD` re-download interval.

**Shipped:** new `DeadlineType.DRIVER_CARD_EXPIRY`, sourced from
`Driver.cardExpiryDate` (item 7). Modelled in the existing interval engine as a
**fixed due date** — `INTERVAL_DAYS = 0` so `nextDueAt == the expiry date`, with a
generous 60-day `WARNING_DAYS` lead (card renewal takes weeks). `recompute.ts`
creates a row only for drivers with a known expiry (no manual-entry path exists,
so an INCOMPLETE row would be a dead end, unlike §57b). Surfaced with a
calendar-clock icon in `/deadlines` (all 3 scopes), the dashboard's
"Handlungsbedarf", the notification feed, and `/drivers/[id]`. The `/deadlines`
drivers scope gained a Type column + scope-aware type filter (it now holds two
types). Mock-fleet drivers get synthetic expiry dates spread across
OK/WARNING/OVERDUE so it's demoable.

---

## 9. Per-vehicle detail page

**Status:** Done · **Priority:** Medium

`/vehicles` is list-only today (registration, manufacturer, VU serial, §57b
date, trip count) — there is no `/vehicles/[id]` route. The reference tool has
a rich single-vehicle view.

**Shipped:** `/vehicles/[id]` — identity fields (registration, VIN, VU serial,
manufacturer), stats (trips, overspeed count, last activity), a Fristen
section reusing the existing inline §57b editor, a recent-trips list, and a
linked mass-storage-downloads list. List rows on `/vehicles` now link here.
Simplified vs. the original ask: one stacked-sections layout (matching the
existing `/sessions/[id]` convention) instead of Übersicht/Termine/Dokumente
tabs — no new Tabs primitive introduced. Still **excludes** financing/leasing/
insurance/cost-calculation fields, per the scoping note below.

---

## 10. Per-driver detail page

**Status:** Done · **Priority:** Medium

Same gap as item 9, for drivers: `/drivers` is list-only, no `/drivers/[id]`
route.

**Shipped:** `/drivers/[id]` — card number, name (+ stub badge), stats,
deadline history, recent trips, linked card-download history. Same
stacked-sections layout as item 9 (no tabs). List rows on `/drivers` now link
here. Card expiry now landed (item 7): shown as an identity Stat plus a
DRIVER_CARD_EXPIRY deadline (item 8). Still **excludes** HR/payroll fields, per
the scoping note below.

---

## 11. Split `/deadlines` into driver-scoped and vehicle-scoped table views

**Status:** Done · **Priority:** Medium

`/deadlines` is currently one flat, filterable list across all types and
entities. The reference tool splits this into two dedicated table pages
("Termine / Mitarbeiter", "Termine / Fahrzeuge") with entity-appropriate
columns and per-type tabs showing counts (e.g. "Ablauf Fahrerkarte (5/41)").

**Shipped:** an "Alle / Fahrer / Fahrzeuge" scope selector at the top of the
existing `/deadlines` page (a toggle within one route, not two separate
pages/nav entries) with live counts per scope. Each scope swaps in its own
desktop table:
- **Fahrer:** status, driver (linked to `/drivers/[id]`), card number, basis,
  due date. The type filter dropdown is hidden here since only one type
  (driver-card download) exists in this scope.
- **Fahrzeuge:** type, plate (linked to `/vehicles/[id]`), basis, due date,
  status, §57b editor toggle — unchanged from the original table otherwise.
- **Alle:** unchanged, original unified table.

Simplified vs. the original ask: one combined name column (reusing the
existing `driverLabel()` convention used everywhere else in the app) instead
of separate last-name/first-name columns; no notification-sent column (no
notification-dispatch system exists yet, see the note in the original item);
kilometer columns still deferred to item 7. Mobile card view stays unified
across all three scopes (just filtered), rather than growing three mobile
layouts too.
- Keep the existing CSV export and search/filter behavior.
- Note: the reference tool's "Benachrichtigung gesetzt" (notification sent)
  column implies an actual reminder/notification-dispatch system, which doesn't
  exist yet in this app (only a UI notification-bell icon). That's a separate,
  undersized idea for now — worth its own backlog item if/when reminders become
  a priority.

---

## 12. Dashboard: overdue-by-entity-type & upcoming-readouts widgets

**Status:** Done · **Priority:** Low

Small presentational additions on top of what already exists (`DeadlineDonut`,
`WeekdayBars`, `NextCardDeadline`, "Handlungsbedarf").

**Shipped** (`app/(app)/dashboard/DashboardCharts.tsx`, `dashboard/page.tsx`):
- **`OverdueByEntity`** ("Handlungsbedarf nach Typ") — two horizontal stacked
  bars (Fahrzeuge / Fahrer), each an overdue (red) + due-soon (amber) segment
  scaled to the larger total so they're directly comparable, with a legend and
  an "N überfällig" caption. Re-buckets the existing `listDeadlines` rows by the
  entity a row hangs off (`driverId ? driver : vehicle`) — no new query.
- **`UpcomingReadouts`** ("Nächste Auslesungen") — the next 5 download
  obligations across the fleet (`DRIVER_CARD_DOWNLOAD` + `VEHICLE_MASS_STORAGE`),
  soonest-due first (overdue rows surface at the top via their countdown chip),
  showing subject · type · due date. Generalises `NextCardDeadline` (single card)
  to both read-out types. Both filtered/sorted in `page.tsx` from the already-
  fetched deadlines, with `daysRemaining` computed against the single request
  clock. New row between the charts row and the attention/recent grid.
- Both are server components (no chart lib), have `InfoTooltip`s, and are
  translated DE + EN (`dashboard.charts.byEntity*` / `.upcomingReadouts*`).
  Verified in the browser (DE, desktop) on the seeded fleet.

---

## 13. Weekly violation summary report (PDF export)

**Status:** Open (item 3's fine/party/category fields now exist — data dependency satisfied) · **Priority:** Low–Medium

A competitor "Mitarbeiterreport" PDF we reviewed aggregates violations per ISO
week: headcount + driving-hours trend, a fines-over-time line chart split by
liable party, a stacked bar of fine totals by severity per week, and a bar
breakdown by violation type.

What's needed:
- A report page and PDF export aggregating `Violation` rows (once item 3's
  fine/party/category fields exist) by week.
- Charts: weekly headcount + driving-hours trend, fines-by-party line chart,
  fines-by-severity stacked bar per week, violation-type breakdown bar.
- No PDF-generation library is in the stack yet — evaluate options (e.g.
  `@react-pdf/renderer`, a print-stylesheet + headless-browser render) before
  committing to an approach.

---

## 14. Editable driver & vehicle master data (profile pages)

**Status:** Done · **Priority:** Medium

The `/drivers/[id]` and `/vehicles/[id]` identity cards are now editable inline
(pencil → form → Save, mirroring the §57b editor's `useActionState` pattern).

**Shipped:**
- **Driver** (`app/(app)/drivers/actions.ts` `updateDriver`, `DriverProfileCard`):
  first name, last name, card number, card expiry. Saving clears `isStub` (a
  human has curated the record).
- **Vehicle** (`app/(app)/vehicles/actions.ts` `updateVehicle`,
  `VehicleProfileCard`): registration, VIN, manufacturer, and the **device
  identifier** (VU serial). (The user asked specifically for the device
  identifier; the other master-data fields were included for a complete form.)
- **Identity-key cascade:** the card number and VU serial are the unique keys
  that link download history and drive the deadline clocks. Correcting one (old
  and new both present) relinks the denormalized `TachoFile.cardNumber` /
  `TachoFile.vuSerial` in the same transaction and re-runs `recomputeDeadlines`,
  so deadlines never go stale or orphan their files. Collision-guarded (P2002 +
  pre-check) and tenant-guarded. Both cascades verified end-to-end in the browser.
- Card number / VU serial are format-validated (`CARD_NUMBER_RE` /
  `VU_SERIAL_RE`); other fields are freeform. Both actions `revalidatePath("/",
  "layout")` since names/identifiers surface across many screens.

Possible follow-ups (not done): an audit trail of manual edits; a "merge two
drivers/vehicles" flow (distinct from rename); making the VU-serial format
validation configurable if real non-`D[UW]` serials appear.

---

## 15. Explanation icons on every page, feature & graph

**Status:** Open · **Priority:** Medium

Every page, feature, and graph should carry an explanation icon (info tooltip)
whose hover text explains what the page/feature is and how it is supposed to
work — so a developer (or new team member) can understand what has been built
and its intended behaviour without reading the code.

What's needed:
- Audit all routes (`/dashboard`, `/deadlines`, `/upload`, `/sessions`,
  `/violations`, `/drivers`, `/drivers/[id]`, `/vehicles`, `/vehicles/[id]`,
  `/settings`) and every chart/widget, and ensure each has an `InfoTooltip`
  (the primitive already exists at `components/ui/info-tooltip.tsx` and is used
  on a few headers/charts today) with a clear developer-facing explanation.
- Standardise placement (page header vs. section/chart header) and keep the copy
  in the message catalog (DE + EN) like the existing tooltips.
- Consider a slightly richer tooltip variant for the longer "how it should work"
  explanations if the current one-line tooltip is too small.
- This is deliberately developer/maintainer-facing documentation surfaced in the
  UI, distinct from end-user help text — write it so someone can understand the
  intended behaviour of each screen.

---

## 16. Rewrite the app to a provided system architecture

**Status:** Open (waiting on architecture spec) · **Priority:** High

Once all other backlog work is done, the app is to be **rewritten according to a
system architecture the user will provide**. This is a planned, deliberate
re-platforming — not incremental refactoring.

What's needed:
- Wait for the user to provide the target system architecture (structure,
  layering, data flow, tech choices, module boundaries).
- Treat it as the authoritative spec and migrate/rewrite the app to match it,
  carrying over the domain logic proven out here (the `.ddd` parser and its
  binary field decoding, the deadline engine, the ingest pipeline, the violation
  visualisations, and the seed/mock data).
- Do this **last** — everything else in this backlog should be settled first so
  the rewrite starts from a complete, well-understood feature set.

---

## Notes

- This is a living document — add new items as they come up and move completed
  ones to a changelog or remove them.
- **Manual create flow** (not a numbered item) is now complete: per-list-page
  "Neuer Fahrer"/"Neues Fahrzeug" dialogs (prior session) plus the global
  **"+ Erstellen"** header menu wiring them together (New driver / New vehicle /
  Upload) — the previously no-op header button is now live
  (`components/shell/CreateMenu.tsx`; the two dialogs gained a controlled,
  triggerless mode). This was the handover's suggested next step #1.
- Items 1–3 are the substantive product gaps; item 4 is an optional UX variation;
  items 5–6 are table-view enhancements — item 6 (the dense Sessions table from
  the Figma "equipment database" design) is now **done**; item 5 (upload history)
  remains open.
- Items 7–13 came out of reviewing a competitor tool's screenshots (dashboard,
  driver/vehicle master data, deadline tables) and one of its weekly PDF reports.
  Item 7 (pragmatic scope) and item 8 are now **done** — card expiry is decoded
  and drives a new deadline type. What item 7 could NOT recover from these
  VU-download fixtures (driver DOB, vehicle odometer, VU software version) is
  documented in item 7; odometer/software would need either a full ASN.1 VU
  decoder or a real driver-card download, and remain deferred. Items 9, 10, 11
  shipped.
- **Scoping decisions made during that review** (revisit only if priorities
  change):
  - Financing, leasing, cost-calculation, insurance, and HR/payroll/salary
    fields from the competitor's vehicle/employee master-data forms are
    **excluded** — this stays a tachograph compliance tool, not a
    fleet-accounting or HR system.
  - "Führerscheinkontrolle" (driving license check) as a deadline type is
    **excluded** — tachograph files carry no driving-license data, so it would
    be pure manual entry with no ddd basis, unlike §57b (which is manual but
    still an interval computed from ddd-adjacent vehicle data).
