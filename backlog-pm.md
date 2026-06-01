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

## Notes

- This is a living document — add new items as they come up and move completed
  ones to a changelog or remove them.
- Items 1–3 are the substantive product gaps; item 4 is an optional UX variation;
  items 5–6 are table-view enhancements (item 6 has a Figma reference to follow).
