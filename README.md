# SAM Tachograph Manager

A compliance dashboard for a German haulage company: it ingests raw tachograph
`.ddd` downloads, surfaces driving sessions with speed/activity detail, flags
overspeed events and EU 561 violations, and tracks the recurring legal deadlines
(driver-card download, vehicle mass-storage download, §57b calibration).

The UI is bilingual (German + English, German default) with an in-app language
switcher. Authentication is provided by Supabase; when Supabase env vars are left
at their placeholder values the auth guard goes inert and the app renders as an
`ADMIN` of the pilot tenant — which is what makes local and Docker runs work
without any Supabase project.

## Pages

| Route | What it's for |
| --- | --- |
| `/dashboard` | Fleet overview widgets — upcoming deadlines, by-entity and read-out summaries |
| `/upload` | Upload a `.ddd` file and trigger ingest |
| `/sessions` | Dense grouped table of driving sessions (per driver/vehicle), with speed/activity detail |
| `/drivers`, `/vehicles` | List + detail profiles; inline-editable master data; manual "New driver/vehicle" create flow |
| `/violations` | EU 561 violations derived by the rule engine — fines, liable party, category |
| `/deadlines` | Recurring legal deadlines (driver-card download, vehicle mass-storage download, §57b calibration) |
| `/settings` | Locale switcher, tenant info |

Every page/chart carries a developer-facing `InfoTooltip` explaining what the
view shows, how the data/computation works, and why it exists — read those
first when getting oriented.

## Architecture at a glance

- `app/(app)/*` — routes (Next.js App Router), one folder per page above; `app/(auth)/login` is the Supabase login screen.
- `lib/*` — domain logic, one folder per bounded concern (`ddd` = tachograph file parsing, `violations/engine` = the EU 561 rule engine, `deadlines`, `dashboard`, `sessions`, `drivers`, `vehicles`, `ingest`, `auth`, `notifications`, `store`).
- `components/domain` — shared domain widgets (status chips, empty states, tooltips); `components/charts` — recharts wrappers; `components/shell` — app frame (header, nav, locale switcher); `components/ui` — shadcn/Base UI primitives.
- `prisma/` — schema, migrations, and the seed/ingest/violation-computation scripts listed below.
- `messages/{de,en}.json` — the full i18n catalog (next-intl); German is the default locale.
- Auth is Supabase-based but **inert with placeholder env vars** — the app then renders as the pilot tenant's `ADMIN`, which is what makes local/Docker dev work without a real Supabase project.

For deeper context on the most recent work session, see [HANDOVER.md](HANDOVER.md); the working backlog lives in [backlog-pm.md](backlog-pm.md).

## Tech stack

- **Next.js 16** (App Router) + **React 19**, TypeScript (strict)
- **Prisma** + **PostgreSQL**
- **Tailwind CSS v4**, **Base UI**, **lucide-react**, **recharts**
- **next-intl** (German + English), **Vitest**
- **pnpm** (pinned via `packageManager`)

## Prerequisites

- **Node.js 20.9+** (the Docker image uses Node 24)
- **pnpm 10** — `corepack enable` will activate the pinned version automatically
- A **PostgreSQL** database — either your own, or the one in `docker-compose.yml`

---

## Quick start — Docker (recommended)

This brings up Postgres and the app together; no local Postgres needed.

```bash
cp .env.example .env          # compose references env_file: .env, so it must exist
docker compose up -d          # starts Postgres (host port 55432) + the app on :3000

# The container does NOT auto-migrate/seed — run these once:
docker compose exec app pnpm db:migrate           # apply migrations (auto-seeds company + admin)
docker compose exec app pnpm db:ingest-fixtures   # load the two real .ddd downloads
docker compose exec app pnpm db:seed-mock-fleet   # OPTIONAL: add a demo fleet so every screen is populated
docker compose exec app pnpm db:compute-violations  # derive EU 561 violations (run LAST — needs sessions)
```

Then open <http://localhost:3000>. The Supabase keys in `.env` can stay as
placeholders — compose overrides `DATABASE_URL` to reach the bundled Postgres,
and the inert auth guard logs you in as the pilot tenant's admin.

## Quick start — Local (your own Postgres)

```bash
pnpm install
cp .env.example .env          # set DATABASE_URL / DIRECT_URL to your Postgres
                              # Supabase keys may stay as placeholders for local dev

pnpm db:generate              # generate the Prisma client
pnpm db:migrate               # apply migrations (auto-seeds company + admin)
pnpm db:ingest-fixtures       # load the two real .ddd downloads
pnpm db:seed-mock-fleet       # OPTIONAL: add a demo fleet so every screen is populated
pnpm db:compute-violations    # derive EU 561 violations (run LAST — needs sessions)

pnpm dev                      # http://localhost:3000
```

If you want a throwaway Postgres without installing one, start just the DB from
compose and point `DATABASE_URL`/`DIRECT_URL` at it:

```bash
docker compose up -d db       # Postgres on localhost:55432
# DATABASE_URL="postgresql://sam:sam@localhost:55432/tacho"
# DIRECT_URL="postgresql://sam:sam@localhost:55432/tacho"
```

---

## Environment variables

See `.env.example` for the full list. The two that matter for local/Docker runs:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Pooled connection used by Prisma Client at runtime |
| `DIRECT_URL` | Direct connection used by Prisma Migrate |

The `NEXT_PUBLIC_SUPABASE_*` and `SUPABASE_*` keys are only needed once real
Supabase auth/storage is wired up; placeholders are fine for local development.

## Database scripts

All seed scripts target the pilot tenant (company `1`) and are idempotent.

| Script | What it does |
| --- | --- |
| `pnpm db:generate` | Generate the Prisma client |
| `pnpm db:migrate` | Apply migrations (`prisma migrate dev`, auto-runs `db:seed`) |
| `pnpm db:seed` | Seed the company + admin user |
| `pnpm db:ingest-fixtures` | Ingest the two committed `.ddd` downloads → sessions, vehicles, drivers, deadlines (the later file flags as a probable duplicate) |
| `pnpm db:seed-mock-fleet` | Optional: add a synthetic demo fleet (extra vehicles, drivers, sessions, deadlines) so every screen is well populated |
| `pnpm db:compute-violations` | Derive real EU 561 violations from driving sessions via the rule engine (run **last**, after all sessions exist) |

## Common scripts

| Script | What it does |
| --- | --- |
| `pnpm dev` | Start the dev server on :3000 |
| `pnpm build` | Production build |
| `pnpm start` | Run the production build |
| `pnpm lint` | ESLint |
| `pnpm test` | Run the Vitest suite once |
