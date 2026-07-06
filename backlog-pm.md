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

**Status:** Open · **Priority:** Medium

The Violations screen currently shows **mocked** data (see `lib/violations/mock.ts`),
flagged in-app by a "Demo-Daten" banner. Replace it with a real driving- and
rest-time analysis engine that derives violations from parsed `.ddd` activity.

What's needed:
- Implement the EU 561 rule set (daily/weekly driving limits, break and rest
  requirements) over the parsed session/activity data.
- Persist real `Violation` rows (drop the `isMock` path) and remove the demo banner.
- Add Vitest coverage against the fixtures, mirroring the parser/deadline test gate.
- Extend the `Violation` model with three fields surfaced by a competitor tool we
  reviewed (see item 13 for the report that consumes them):
  - **Fine amount in EUR**, looked up from the public, bundeseinheitlicher
    Bußgeldkatalog for driving/rest-time and working-time infringements. This is
    regulatory reference data (fixed by law), not company bookkeeping, so it's
    still in-scope for a compliance tool.
  - **Liable party**: driver personally / company (Halter) / a separate
    working-time bucket (§21a ArbZG covers "Arbeitszeit von über 6 Stunden ohne
    gültige Pause" style violations, distinct from EU 561 driving-time rules).
  - **Human violation-type category**, distinct from the raw EU 561 article code
    (e.g. "Lenkzeit überschritten ohne gültige Pause") — the code stays as the
    legal citation, the category is what drives grouped charts.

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

**Status:** Open · **Priority:** Medium

Reframe the Sessions / Speed & activity screen as a dense table view modelled on
the Figma "equipment database" design:
https://www.figma.com/design/xheZRWGN3yzxb9oQ7kdEIC/SAM?node-id=15-6690&m=dev

Key requirement: **no information should be lost.** Every piece of primary and
secondary information currently available for a session should get its own
column (e.g. date, vehicle, driver, period, duration, avg speed, max speed,
overspeed status, sample count, source file, etc.).

What's needed:
- Pull the Figma node via the Figma MCP and translate the layout faithfully
  (columns, density, header treatment, status chips).
- Map each existing session field to a dedicated column; add secondary fields
  that are currently only shown on the detail page.
- Keep it responsive and translated (DE/EN); preserve the existing filters and
  search.

---

## 7. Structured binary `.ddd` decoding (foundational parser upgrade)

**Status:** Open · **Priority:** High

Surfaced while reviewing a competitor tool's vehicle/driver master-data screens.
The current parser (`lib/ddd/identity.ts`) only regex-scans **printable text**
fragments in the raw file (card number, VU serial, VIN, registration, driver
name, manufacturer — company name/address are extracted too but currently
discarded, not persisted). Real Gen1/Gen2 `.ddd` downloads also contain
**structured binary records** (per the EU regulation's Common Data Dictionary)
that this parser never touches:

- Driver card expiry date (`CardExpiryDate` in `EF_Identification`)
- Driver date of birth (`CardHolderBirthDate`)
- Vehicle odometer readings (`VuOdometerValueMidnight` / trip begin–end)
- The company card number that authorized a download
- Control-device (VU) manufacturer + software version

These are genuinely present in ddd data, just not decoded today. This item
unblocks items 8–10 below and vehicle odometer tracking generally.

What's needed:
- Implement binary decoding for the relevant Gen1 TREP blocks and Gen2
  (`trepGen2`) equivalents — at minimum `EF_Identification` (driver card) and
  the vehicle-unit technical/odometer records.
- Extend `TachoIdentity` with the new fields; persist to `Driver`
  (`cardExpiryDate`, `dateOfBirth`), `Vehicle` (odometer, VU manufacturer/software
  version), `TachoFile` (authorizing company-card number).
- Decide whether to also start persisting `companyName`/`companyAddress`
  (currently parsed then dropped in `identity.ts`).
- Add Vitest fixtures/coverage against known-good sample files, mirroring the
  existing parser test gate.

---

## 8. New deadline type: driver card expiry

**Status:** Blocked (needs item 7) · **Priority:** Medium

The reference tool tracks "Ablauf Fahrerkarte" — the driver's physical smart
card's own expiry date — as a deadline distinct from the existing 28-day
`DRIVER_CARD_DOWNLOAD` re-download interval. Needs `Driver.cardExpiryDate` from
item 7.

What's needed:
- New `DeadlineType.DRIVER_CARD_EXPIRY`, sourced from `Driver.cardExpiryDate` —
  a fixed due date (no recurring interval) until the card is renewed and a new
  card number appears on a later download.
- Surface it in `/deadlines` and the dashboard alongside the existing three types.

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
here. Card expiry is still pending item 7. Still **excludes** HR/payroll
fields, per the scoping note below.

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

**Status:** Idea · **Priority:** Low

Small presentational additions on top of what already exists (`DeadlineDonut`,
`WeekdayBars`, `NextCardDeadline`, "Handlungsbedarf"): a bar chart splitting
overdue deadlines into vehicles vs. drivers, and a compact "next N readouts
due" list (date + subject) alongside the single next-deadline card. Mostly
reuses already-computed deadline data — low effort, optional polish once items
7–11 land.

---

## 13. Weekly violation summary report (PDF export)

**Status:** Open (depends on item 3's fine/party/category fields) · **Priority:** Low–Medium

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

## Notes

- This is a living document — add new items as they come up and move completed
  ones to a changelog or remove them.
- Items 1–3 are the substantive product gaps; item 4 is an optional UX variation;
  items 5–6 are table-view enhancements (item 6 has a Figma reference to follow).
- Items 7–13 came out of reviewing a competitor tool's screenshots (dashboard,
  driver/vehicle master data, deadline tables) and one of its weekly PDF reports.
  Item 7 is foundational — item 8 and the card-expiry/odometer parts of 9–11
  still depend on it. Items 9, 10, and 11 shipped otherwise (see each item).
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
