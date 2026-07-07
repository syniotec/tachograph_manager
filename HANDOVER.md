# Handover — 2026-07-07 session

Context for whoever (human or Claude) picks this up next. Read this before
touching the `.ddd` parser (`lib/ddd/`), the deadline engine
(`lib/deadlines/`), the new profile-edit forms, or the Violations page — it
explains *why* things landed the way they did. The prior handover
(2026-07-06, now superseded) covered items 9–11 and the mock fleet.

## What this session was

Four threads, all done:

1. **Item 7 — structured binary `.ddd` decoding** (was the "biggest lift").
2. **Item 8 — the `DRIVER_CARD_EXPIRY` deadline type** (unblocked by item 7).
3. **Editable driver & vehicle master data** (new backlog item 14).
4. **Bringing the Violations page alive** — rich mock data + a real chart
   dashboard, then a modern colour palette for the graphs.

Plus: two new backlog items (15, 16) were requested, and everything was
committed to `main` and pushed to GitHub.

## 1. Item 7 — binary `.ddd` decoding (DONE, pragmatic scope)

**The key discovery:** the two fixtures (`tacho_file_20260528_*.ddd`) are
**Gen2 Smart-Tachograph _Vehicle-Unit_ downloads**, not driver-card downloads.
The 1-Hz speed blocks are genuine `VuDetailedSpeedBlock` records and the header
is a real BER-TLV ECC certificate chain (`76 31` = SID `0x76` + TREP `0x31`,
"VU Overview Gen2 v2"). This changed the whole scope: a VU download carries the
card's **expiry** (in its card insertion/withdrawal records) but **not** the
holder's date of birth (DOB lives only on an actual driver-card download's
`EF_Identification`, which we don't have a fixture for).

So the approach was **pragmatic anchor-based extraction** (matching the existing
`identity.ts` regex/marker philosophy), *not* a full ASN.1 VU decoder. The user
explicitly chose this over the heavier "full decoder" option.

**Shipped** (`lib/ddd/identity.ts` + `types.ts`, cross-fixture Vitest in
`parse.test.ts`):
- **Driver card expiry** — the 4-byte TimeReal in the card record, anchored on
  the same `\x01\x0D<cardNumber>` marker the name extractor uses (`+19` bytes,
  past the 16-char number + 1 generation byte). Both fixtures decode to
  `2029-08-28T23:59:59`. → `Driver.cardExpiryDate`.
- **Workshop/company card** (`D[WC]` prefix, `DW00000778885003`) recorded on the
  VU → `TachoFile.workshopCardNumber`.
- **Operator name/address** (was parsed then dropped) → `TachoFile.operatorName`
  / `operatorAddress`.

**Deliberately NOT done** (documented in `backlog-pm.md` item 7 so nobody
re-chases them):
- **Driver DOB** — not present in a VU download at all.
- **Vehicle odometer** and **VU software version** — not cleanly anchorable
  without a real ASN.1 VU-record decoder (the odometer frequency-probe only hit
  false positives inside the speed-block region). Still deferred.

**Known quirk left as-is (low risk):** `VU_SERIAL_RE = /D[UW].../` still slurps
the `DW` workshop *card* into `identity.vuSerials` (and `parse.test.ts` asserts
it there). Harmless — ingest picks the alphabetically-first serial (`DU…`, the
real VU serial) for vehicle identity. Tightening it touches the duplicate
heuristic + a test, so it was left. Noted in the backlog.

Schema: migration `20260707072050_add_card_expiry_workshop_operator_fields`
added `Driver.cardExpiryDate`, `TachoFile.{workshopCardNumber,operatorName,
operatorAddress}`, and the `DeadlineType.DRIVER_CARD_EXPIRY` enum value.

## 2. Item 8 — `DRIVER_CARD_EXPIRY` deadline (DONE)

Modelled in the existing interval engine as a **fixed due date**:
`INTERVAL_DAYS.DRIVER_CARD_EXPIRY = 0` so `nextDueAt == the expiry date`, with a
generous **60-day** `WARNING_DAYS` lead (card renewal takes weeks). `recompute.ts`
creates a row **only** for drivers with a known `cardExpiryDate` (no manual-entry
path exists, so an INCOMPLETE row would be a dead end — unlike §57b). Surfaced
with a `CalendarClock` icon in `/deadlines` (all scopes), the dashboard's
Handlungsbedarf, the notification feed, and `/drivers/[id]`. The `/deadlines`
drivers scope gained a **Type column + scope-aware type filter** (it holds two
types now — the old "hide the filter in drivers scope" rule was replaced by a
`typeOptions.length > 1` check). Mock-fleet drivers get synthetic expiry dates
spread across OK/WARNING/OVERDUE (`expiryForStatus` in `seed-mock-fleet.ts`).

## 3. Editable driver & vehicle master data (item 14, DONE)

`/drivers/[id]` and `/vehicles/[id]` identity cards are now editable inline
(pencil → form → Save), mirroring the §57b editor's `useActionState` pattern.
- **Driver** (`app/(app)/drivers/actions.ts` `updateDriver`, `DriverProfileCard`):
  first/last name, card number, card expiry. Save clears `isStub`.
- **Vehicle** (`app/(app)/vehicles/actions.ts` `updateVehicle`,
  `VehicleProfileCard`): registration, VIN, manufacturer, and the **device
  identifier** (VU serial) — the user asked specifically for the device id; the
  rest was added for a complete form.
- **Identity-key cascade (important):** card number and VU serial are the unique
  keys that link download history and drive the deadline clocks. Correcting one
  (old and new both non-null) relinks the denormalized `TachoFile.cardNumber` /
  `vuSerial` in the same transaction and re-runs `recomputeDeadlines`, so
  deadlines never go stale or orphan their files. Collision-guarded (P2002 +
  pre-check), tenant-guarded, `revalidatePath("/", "layout")`. Both cascades were
  verified end-to-end in the browser and reverted.
- **Gotcha:** the Base UI `Input` is an uncontrolled `FieldControl` that warns
  when its `defaultValue` prop changes after a save revalidates. Fixed by keying
  the `<form>` to the persisted values so it remounts fresh (`formKey`). If you
  add more inputs, keep them under that key or the warning returns.

## 4. Violations page — brought to life (part of item 3's presentation)

Was 4 mock violations on one driver. Now:
- **Rich mock data** (`lib/violations/mock.ts` `seedMockViolations`, run by
  `pnpm db:seed-violations`): ~150 violations across the whole mock fleet,
  power-law repeat offenders (roster **shuffled** first so the real "Gerd Walter"
  isn't always the top offender), recency-biased dates over 12 weeks, and
  code→severity correlation. Idempotent wipe-and-regenerate. Still `isMock`
  behind the "Demo-Daten" banner.
- **Chart dashboard** (`app/(app)/violations/SeverityCharts.tsx` + `page.tsx`),
  all server-rendered SVG/CSS: KPI tiles, a weekly **violations-over-time**
  stacked-severity trend (hero), a **severity donut**, a **by-violation-type**
  breakdown, and **top-offender** rankings for drivers + vehicles (one generic
  `SeverityBars` component reused three times).
- **Graph colours modernised** (user feedback: black/red/yellow looked dated).
  `SEVERITY_FILL` is now a modern cool→warm ramp — `#7dd3fc` sky → `#818cf8`
  indigo → `#a855f7` violet → `#db2777` magenta. This is hardcoded hex in
  `SeverityCharts.tsx` (not a Figma token) — deliberately, to keep it localized
  and easy to tweak. The dashboard's status donut (green/amber/red) was left
  alone: that's semantic compliance status, not "outdated".

**This is still demo data.** The real EU-561 rule engine (backlog item 3) is what
makes the numbers real; the banner stays honest about that.

## 5. New backlog items requested this session

- **Item 15** (Open, Medium): every page/feature/graph should get an explanation
  `InfoTooltip` with developer-facing hover text describing what it is and how it
  should work.
- **Item 16** (Open, High, waiting on spec): the app is to be **rewritten to a
  system architecture the user will provide, after all other backlog work is
  done**. Treat that spec as authoritative and carry over the domain logic proven
  here. Do this **last**.

## Local state right now

- Docker Postgres running (`docker compose up -d db`, port 55432), migrated.
- Seed chain (all re-run this session): company/admin → `db:ingest-fixtures`
  (2 real files) → `db:seed-mock-fleet` (50 drivers, 30 vehicles) →
  `db:seed-violations` (~150 violations). Real driver Gerd Walter has
  `cardExpiryDate` 2029-08-28; the real vehicle MH 54 has `workshopCardNumber`
  + operator persisted.
- To rebuild from scratch: reset tacho data (Settings → Datenreset, or the
  `resetCompanyData` logic), then the seed chain above.

## Verification done this session

- `npx tsc --noEmit -p tsconfig.json` — clean
- `pnpm lint` — clean
- `pnpm test` — **30/30 passing** (added parser card-expiry/workshop-card tests
  and a `DRIVER_CARD_EXPIRY` fixed-due-date compute test)
- Browser walkthrough: `/drivers/[id]` + `/vehicles/[id]` edit flows (card-expiry
  edit → deadline recompute; VU-serial edit → TachoFile relink, both reverted),
  `/deadlines` drivers scope (new Type column + filter), and the Violations
  dashboard (trend, donut, by-type, offenders) in DE and EN, desktop + mobile.
  No current console errors (stale HMR/base-ui warnings in the buffer are from
  mid-edit states, not the final code).

## Suggested next steps

1. **Item 3 — real EU 561 violation engine.** Biggest product-correctness gap.
   The Violations page *looks* real now but is 100% demo data. Note: a
   regulation-exact engine needs driver **activity** records (driving/rest/work),
   which — like the deferred odometer — aren't decoded yet; a speed-episode
   *approximation* is possible on today's data. Decide which.
2. **Item 15 — explanation icons.** Low-risk, spreads across every screen; good
   groundwork before the rewrite (item 16) so intent is documented.
3. **Item 12 — dashboard polish widgets.** Small quick win.

Item 16 (rewrite) is explicitly meant to come **after** everything else.
