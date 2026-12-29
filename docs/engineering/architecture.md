---
title: App Foundation Plan — Portable Seams (Approach A)
type: design-spec
status: draft-for-review
date: 2026-05-29
phase: Phase 1 implementation planning
scope: This repository
tags:
  - sport-app/output
  - sport-app/foundation
  - sport-app/devops
---

# App Foundation Plan — Portable Seams (Approach A)

## 1. Context & Goal

This is the foundation / DevOps design for this repository. Product decisions live in [decisions.md](../product/decisions.md), which wins if the two disagree.

- **Driver:** future-proof for scale/team. v1 ships on managed platforms, but the foundation must not require a rewrite when a team and real load arrive.
- **Constraints (locked earlier):** solo founder + AI-assisted; optimize for fast/cheap validation; responsive web; one Next.js app with two route groups (`/app` client, `/venue` venue owner); Supabase + Vercel proposed as the managed platforms.
- **Strategy:** _portable seams._ Build on managed infra now; place clean abstractions so a later move to containers/cloud-native is a migration measured in days, not a rewrite.

This design deliberately **right-sizes** the original enterprise-grade request (blue-green/canary, container orchestration, multi-env IaC, secrets management). Most of that is delivered through managed-platform features now, with a documented upgrade path to the heavy version later. See §9 for what is intentionally deferred.

## 2. Guiding Principle: The Seam Rule

**App code never imports a vendor SDK directly.** Each vendor touchpoint lives behind _one_ adapter module implementing _our_ interface. A vendor swap then touches one file, not the codebase.

Every concern is one of:

- **Abstracted** — load-bearing, hidden behind our interface (compute, database, auth, storage, config).
- **Commodity** — swappable by configuration (CI runner, provisioning provider).

Vendor-specific features (e.g., Supabase RLS, Vercel edge middleware) may be used, but must **never be load-bearing** — the app must remain correct without them.

## 3. Seam Map

| Concern                    | v1 (now)                                         | The seam                                                                                            | Swap to later                      |
| -------------------------- | ------------------------------------------------ | --------------------------------------------------------------------------------------------------- | ---------------------------------- |
| Compute / hosting          | Vercel                                           | `Dockerfile` + plain Next.js (no Vercel-only APIs in app code)                                      | Cloud Run, Fly, ECS, K8s           |
| Database                   | Supabase Postgres                                | Connection string + **Drizzle ORM** + SQL migrations                                                | RDS, Cloud SQL, self-hosted PG     |
| Auth                       | Supabase Auth                                    | `AuthProvider` interface + one adapter                                                              | Auth0, Cognito, Clerk, self-hosted |
| File storage               | Supabase Storage                                 | `FileStorage` interface (S3-shaped) in `src/lib/storage/` + one adapter. Used by venue and profile photos   | S3, R2, GCS                        |
| Maps                       | Google Maps with a key, or else MapLibre over OpenFreeMap | `MapHandle` interface in `src/lib/map/` + two adapters, chosen in `load.ts`                | Self-hosted tiles, MapTiler        |
| Place search               | Google Places API (New), asked by our server     | `src/lib/places/`, with Google in `google.ts` only                                                  | Another geocoder, or none          |
| Phone notifications        | Web Push, the browsers' own standard             | `PushSender` interface in `src/lib/push/` + one adapter; no account or key to set up                | APNs and FCM for native apps       |
| Scheduled jobs             | `pg_cron` in the database, every 10 minutes      | A plain `POST /api/jobs/reminders` and `/api/jobs/places`; GitHub Actions sends them too, as a spare | Any scheduler that sends a request |
| Secrets / config           | Vercel + Supabase + GitHub env                   | Typed `config` module — single read point                                                           | Doppler, Vault, cloud SM           |
| CI                         | GitHub Actions                                   | Portable stages; vendor only in the deploy job                                                      | Same pipeline, new deploy target   |
| Provisioning               | Terraform (Vercel + Supabase + GitHub providers) | Modular TF + per-env vars                                                                           | Add AWS/GCP modules                |

The two highest-leverage future-proofing moves: the **`lib/` adapter boundary** (app logic stays vendor-agnostic) and the **`Dockerfile` built in CI from day one** (the app is a portable container long before one is needed).

## 4. Target Repo Layout (separate app repo)

```
src/
  app/(client)/…      # player + organizer surface
  app/(public)/…      # the invite page and its poster, no account needed
  app/(venue)/…       # venue-owner surface  (one Next.js app, two route groups)
  lib/
    config/           # typed env — the ONLY place env vars are read
    db/               # Drizzle schema + client (only module that knows it's Supabase)
    auth/             # AuthProvider interface + supabase adapter
    booking/          # games and participations, the core loop
    venues/           # venue listings, their filters and the owner's side
    profile/          # a player's own details and stats
    account/          # changing one's email or password, deleting the account
    safety/           # reporting and blocking other players
    search/           # text search shared by games and venues
    storage/          # FileStorage interface + Supabase adapter (venue and profile photos)
    map/              # MapHandle interface + Google and MapLibre adapters, our map styles, spots and distance
    places/           # place and address search, and how long Google's spots are kept
    notifications/    # what people are told, reminders included; notify() is the one way in
    push/             # PushSender interface + web push adapter
migrations/           # SQL migrations = source of truth for schema
infra/terraform/
  modules/
    app/              # Vercel project + env vars + domain
    data/             # Supabase project settings (SSL enforce, network, RLS posture)
    repo/             # GitHub branch protection, required checks, environments + approval gate
    compute/          # SEAM: placeholder module + ADR for the future container-host path
  envs/
    dev/  staging/  prod/   # each calls the modules with its own vars
Dockerfile            # built in CI from day one, even while deploying to Vercel
.github/workflows/
  ci.yml              # secret scan · lint+typecheck · test · security scan · build+containerize · e2e
  deploy.yml          # staging → approval → prod (vendor-specific; the only vendor-aware workflow)
  rollback.yml        # manual dispatch + auto-triggered by failed health gate
  reminders.yml       # the spare for the database's own schedule of the jobs
```

## 5. CI/CD Pipeline

`ci.yml` is 100% portable (carries to any platform unchanged); only `deploy.yml` knows about Vercel.

### `ci.yml` — every PR and push

| Stage                   | Tooling (free, CI-agnostic)                                                                                            | Gate                          |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| 1. Secret scan          | `gitleaks` + GitHub push-protection                                                                                    | Block on any committed secret |
| 2. Lint + typecheck     | ESLint + Prettier + `tsc`                                                                                              | Block on error                |
| 3. Test                 | Vitest unit/integration against an **ephemeral Postgres service container** (also runs migrations → proves they apply) | Block on failure              |
| 4. Security scan        | `Semgrep OSS` (SAST) · `Trivy` (deps + IaC) · Dependabot (ongoing dep PRs)                                             | Block on high/critical        |
| 5. Build + containerize | Build Next.js → build Docker image → Trivy-scan image → push to **GHCR**, tagged by commit SHA                         | Block on image vuln           |
| 6. E2E smoke            | Playwright on the **core loop** (signup → create game → request → approve) against the PR preview URL                  | Block on failure              |

_Why build the container even though Vercel builds its own:_ it keeps the portability seam honest and tested — the day you leave Vercel, you already have a working, scanned image.

### `deploy.yml` — promotion flow

```
merge to main → [ci.yml gates pass]
  → deploy to STAGING (Vercel staging project + Supabase staging)
  → smoke test staging
  → stop here unless the repo variable PRODUCTION_DEPLOYS is "on"   [off during development]
  → ⏸ manual approval  (GitHub Environments protection)   [kept; relax to auto for solo speed if desired]
  → deploy to PRODUCTION  (atomic alias swap)
  → post-deploy health gate (/api/health + 1 core-loop check)
       └─ on failure → auto-trigger rollback.yml
```

### Deployment strategy & rollback

- **Region:** `vercel.json` runs the server code in Frankfurt (`fra1`), next to the database (`supabase_region = "eu-central-1"`). Vercel's default is Washington, which makes every query cross the ocean. Move both together.
- **The person's address:** login limits count by it, and the app reads it from `x-forwarded-for`. Vercel overwrites whatever the browser sends there. Any other host needs a proxy in front that does the same, or a browser could pick its own address.
- **Blue-green is native:** Vercel deploys atomically (new build goes live by instant alias swap; old build stays warm). No infra needed.
- **Canary (% traffic shifting) is deferred** to the container-host phase (Argo Rollouts / Flagger). Premature before there is traffic to split.
- **Automated rollback:** every prior deployment is retained. `rollback.yml` (manual dispatch **and** auto-triggered by the failed health gate) re-promotes the last-known-good deployment. The pattern — _health-check → promote-previous-on-failure_ — is platform-agnostic and carries to the container-host phase unchanged.

## 6. Infrastructure as Code

Terraform, structured so **parity is guaranteed by construction**: all three environments instantiate the _same module_ with different variables.

| Deliverable (original ask)                  | v1 reality on Approach A                                                                                                                                                                                                                                                                                 |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Environment provisioning (dev/staging/prod) | Terraform via Vercel + Supabase + GitHub providers. Three envs = same module, different vars → parity by construction. **DB schema is not in TF** — it is owned by `migrations/` (TF = infra, migrations = schema).                                                                                      |
| Container orchestration setup               | **Intentionally deferred** (the point of Approach A). Ship the `Dockerfile` + `modules/compute/` placeholder + an ADR documenting the Cloud Run / ECS / K8s path. Nothing stood up until serverless is outgrown.                                                                                         |
| Network & security config                   | Codified, not deferred: branch protection + required checks + prod approval gate (GitHub provider); Supabase SSL enforcement, allowed origins/CORS, RLS posture; security headers in `next.config`; **least-privilege scoped CI tokens** (deploy tokens as GitHub Actions secrets, not personal tokens). |

**State management:** remote state with locking from day one (team-ready) via **HCP Terraform free tier** — no backend infra to run. Alternative: S3-compatible bucket backend (e.g., Cloudflare R2).

## 7. Environment Configuration

### `lib/config/` — single source of truth

Every env var is declared in one **Zod schema** and validated at boot. App code imports `config.<x>`, never `process.env`. The app **refuses to start** if a required var is missing or malformed (fail-fast). Moving to Doppler/Vault later changes only this module's loader.

### Config in three tiers, by sensitivity

| Tier                | Examples                            | Where it lives                                                                                                          |
| ------------------- | ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Public / build-time | `NEXT_PUBLIC_*`, feature flags      | Committed per-env defaults + `.env.example`                                                                             |
| Secrets / runtime   | DB URL, service keys, deploy tokens | Local: `.env.local` (gitignored) · CI: GitHub Actions secrets (scoped) · staging/prod: Vercel + Supabase per-env stores |
| The seam            | —                                   | Documented path to a dedicated secrets manager (Doppler/Vault/cloud SM) for when the team grows                         |

### Secrets management

- **`.env.example` is the contract** — every var documented (purpose, secret?, which envs); the Zod schema mirrors it one-to-one.
- Per-env values are set **through Terraform** (`modules/app`) → env vars are versioned IaC, not dashboard-clicked.
- **Least-privilege everywhere:** CI uses deploy-scoped tokens, never owner PATs. Service-role keys never reach the client (only anon / `NEXT_PUBLIC_` client-side).
- **The database connection is encrypted:** the driver does that only when the address asks for it, so `withTls` (`src/lib/config/database-url.mjs`) adds `sslmode=require` to every address that isn't on this machine and names no `sslmode`. A database without TLS on another host needs `sslmode=disable` in its address.
- **Security headers** are in `next.config.ts`. They keep other sites from framing the app and the API's answers out of caches. A list of allowed scripts (a full Content Security Policy) is still to do: the map and Next's inline scripts need exceptions first.
- `gitleaks` + push protection stop secrets at commit time. A short **rotation runbook** documents how to rotate each credential.
- **Secrets manager stays a documented seam** in v1 (YAGNI); wiring Doppler/Vault is the team-growth upgrade.

### Multi-environment parity — enforced, not hoped-for

- **Infra parity:** same Terraform module across dev/staging/prod.
- **Config-shape parity:** same Zod schema in every env; a CI **parity-check job** diffs declared env keys across environments and fails if they diverge.
- **Data isolation:** a **separate Supabase project per environment** — no shared data across dev/staging/prod.
- **Local dev database:** **local Supabase via the Supabase CLI/Docker** — true prod-parity, works offline. (Falls back to a cloud dev project if local setup is impractical.)

## 8. Deliverables → Where They Land

Mapping the original three-part request to this design:

1. **CI/CD Pipeline** → §5. Security scanning (gitleaks, Semgrep, Trivy), automated testing (Vitest + Playwright), build/containerization (Docker → GHCR), deployment (Vercel atomic blue-green via `deploy.yml`), automated rollback (`rollback.yml` + health gate). Canary deferred (§9).
2. **Infrastructure as Code** → §6. Environment provisioning (Terraform, 3 envs, parity by construction), container orchestration (scaffolded seam, deferred), network/security config (codified).
3. **Environment Configuration** → §7. Secrets management (3 tiers + scoped tokens + rotation runbook), env-var management (typed Zod config + TF-managed values), multi-environment parity (same module + schema + CI parity check + per-env Supabase).

## 9. Explicitly Deferred (YAGNI now, seam ready)

Each is deferred because it would contradict validate-fast/cheap, **and** has a ready seam so adoption later is additive, not a rewrite:

- **Canary / progressive delivery** — seam: blue-green + health-gated rollback today; add Argo Rollouts/Flagger on a container host.
- **Container orchestration (K8s)** — seam: Dockerfile + `modules/compute/` placeholder + ADR.
- **Dedicated secrets manager** — seam: the `lib/config/` loader is the only swap point.
- **Multi-cloud / cloud provider IaC** — seam: modular Terraform; add provider modules.
- **Contended venue-slot booking (real-time, paid)** — v1 participation is approval-based, not slot-contention; seam: keep booking logic in one module (§11) so a Redis lock + `SELECT ... FOR UPDATE` and live propagation drop in locally. This is where the market blueprint's concurrency/geo/real-time machinery plugs in.
- **Admin / control-panel surface (3rd surface)** — v1 ships client + venue only; seam: the same route-group + shared-backend pattern adds a third surface without re-architecting.

## 10. Decisions Locked in This Design

- Approach A (portable seams) over B (container-first) and C (cloud-native now).
- ORM: **Drizzle**. Schema source of truth: **SQL migrations** (not Terraform, not dashboard).
- CI: **GitHub Actions**, portable stages + isolated deploy job.
- Security tooling: gitleaks, Semgrep OSS, Trivy, Dependabot.
- Testing: Vitest (unit/integration, PG service container) + Playwright (core-loop E2E, blocking in PR gate).
- Deployment: Vercel atomic blue-green; manual approval gate before prod (kept); health-gated automated rollback.
- IaC: Terraform (Vercel + Supabase + GitHub providers); state on HCP Terraform free tier.
- Config: typed Zod module, fail-fast; secrets in platform stores; per-env values via Terraform.
- Environments: dev / staging / prod with a separate Supabase project each; local dev via Supabase CLI/Docker.
- Container orchestration and dedicated secrets manager: scaffolded seams, not stood up.

## 11. Refinements from Market-Pattern Review (2026-05-29)

Added after comparing this design against ingested market patterns (Booking Platform Architecture; full comparison in Foundation Plans vs Market Architecture). The review confirmed the design is well-aligned and correctly right-sized — these are cheap, design-time refinements, not corrections.

1. **Idempotent core-loop writes.** Enforce idempotency on the core-loop mutations (create game, request-to-join, approve) with DB unique constraints — e.g., a unique `(game_id, player_id)` membership and a natural-key guard on bookings. Kills double-tap / retry duplicates at any scale, without the blueprint's Redis idempotency gateway. Lives in `migrations/`.
2. **One booking/participation service module.** Keep all participation/booking write logic behind a single domain module (e.g., `lib/booking/`), mirroring the vendor-seam discipline for the domain hot path. If contended venue-slot booking (with payments) ever enters scope, the concurrency upgrade (Redis lock + `SELECT ... FOR UPDATE`) is a localized change, not a refactor. See Double-Booking Prevention.
3. **Two deferrals named** (added to §9): the admin/control-panel surface and contended venue-slot booking — the exact points where the blueprint's concurrency, geospatial (Geospatial Discovery), and real-time pieces would later plug in.

Explicitly **not** adopted now: Redis, Kafka, PostGIS/H3, Go services, microservices, native mobile, payments — the blueprint itself defers these until traffic demands them, consistent with validate-fast/cheap.

## Related

- Database Schema & Backend Design (`docs/engineering/db-schema-and-backend-design.md`) — the data-layer design (schema, indexing, RLS, API) that sits on this foundation
- Phase 1 MVP Build Spec
- Decision Log
- Non-Decisions
- Foundation Plans vs Market Architecture

## The design-system seam (Plan 06)

The SQUAD design system (v1.5, `docs/design/system/`) enters the app through one
seam: `scripts/sync-design-system.mjs` vendors the canonical CSS into
`src/styles/squad/` (fonts re-wired through `next/font/local`; Material Symbols
subsetted to `icon-inventory.txt`), `src/app/globals.css` maps role tokens into
Tailwind v4 (`@theme inline`, stock palette removed, dark variant on
`[data-theme="dark"]`), and `src/components/ui/` is the only place `sq-*` class
strings exist. Product↔design vocabulary (DB `football` ↔ CSS `soccer`, skill
tiers, status badges) reconciles in `src/lib/ui/mappings.ts` and nowhere else.

## Auth screens (Plan 07)

The ten Direction-B "Warm Linen" auth/onboarding artboards are implemented as six
routes under `app/(auth)/` (`/boot /welcome /signup /verify /intent /signin`),
sourced from the Claude Design handoff (`docs/design/screens/auth-screens/`).

Key architectural points:

- **Handoff-sourced (Claude Design).** Layout, copy, and `auth.css` styling are ported
  verbatim from the handoff bundle; the rendered spec is the source of truth.
- **Light-only via `.auth-root` token re-assertion.** There is no `[data-theme="light"]`
  selector in the SQUAD system — raw ramps don't flip, but role-token aliases do. The
  `(auth)` layout re-asserts `--bg-page`, `--bg-card`, and `--bg-surface` to their linen
  values plus `color-scheme: light` on the `.auth-root` wrapper, keeping screens light
  even when the app's `data-theme="dark"` is active.
- **No phone-frame chrome.** The screens are real mobile-width pages (max 480 px, centered
  on desktop); the real device is the phone. `.ph-*` frame elements from the handoff are
  dropped entirely.
- **Material-icon ligatures, never SVG.** All icons render through the Plan 06 `Icon`
  component (font ligatures). The only SVGs are the Google and Apple brand marks
  (`GoogleMark`/`AppleMark` inline components) — logos, not icons.
- **Real client interactions.** Method toggle, password reveal, the introduction on `/welcome`, OTP
  entry/auto-advance, chip multi-select, remember toggle, and screen-to-screen navigation
  are all real `useState` interactions; form submits call `router.push(...)` per the route
  map.
- **The introduction (`/welcome`)** is no longer from the handoff: see the
  [onboarding spec](specs/2026-12-28-onboarding-design.md).
- **Deferred auth wiring.** Supabase auth is not wired in this plan — email/phone/social
  submits advance the UI flow only. Real auth (`lib/auth` adapter, phone OTP, OAuth) is a
  deliberate follow-up plan.

## Emails

Supabase Auth sends the app's emails: the codes for a forgotten password and a new email
address, and a notice when either has changed. Their texts are in `supabase/templates/`.
Locally `supabase/config.toml` names them, and Mailpit (http://127.0.0.1:54324) catches what
is sent. A hosted project gets them from `infra/terraform/modules/data`, together with an
SMTP service: Supabase's own sender only writes to the project's team. See the
[Terraform README](../../infra/terraform/README.md#email).

## Demo venues (Plan 10)

`scripts/seed-demo-venues.mjs` puts 12 made-up venues and their two owner accounts on
local or staging. It has no production option, and it stops unless `DATABASE_URL` and
`NEXT_PUBLIC_SUPABASE_URL` both belong to the target named. Without `--yes` it only prints
what it would do. Running it again resets the venues to how they were. Every deploy to staging
runs it, so staging always has them.

```bash
DEMO_VENUE_PASSWORD=... pnpm dotenv -e .env.local -- node scripts/seed-demo-venues.mjs --target local --yes
```

`DEMO_VENUE_PASSWORD` is used only when an account is created. The integration tests run
this script too, so on a machine where they ran first, the local password is the one in
`src/lib/venues/scripts.integration.test.ts`.

The venues and their fixed ids are in `scripts/lib/demo-venues.mjs`. Sahil Park is
`/app/venues/019b4a00-0000-7000-8000-000000000001`.

## Founder scripts (Plan 10)

Things the app has no screen for. They use the database in `DATABASE_URL` and print its
host. The first two print what they would change, and write only with `--yes`. Unlike the demo venues they
work on production, so read the host before adding `--yes`.

```bash
# take a listing down; the id is the end of its address, /app/venues/<id>
pnpm dotenv -e .env.local -- node scripts/remove-venue.mjs <id>

# switch an account's type
pnpm dotenv -e .env.local -- node scripts/set-account-type.mjs <email> player
pnpm dotenv -e .env.local -- node scripts/set-account-type.mjs <email> venue --business-name "Sahil Sports" --phone "+994 ..."

# read the newest reports about players; it changes nothing
pnpm dotenv -e .env.local -- node scripts/list-reports.mjs
```

`-e .env.local` is the local database. For a hosted one, put its `DATABASE_URL` in a file git
ignores, such as `.env.production.local`, and name that file instead.

A removed listing can't be put back from the app. Games planned there keep the place.
`set-account-type` refuses an account that has a game or a request, cancelled ones included,
or a live listing. Switching to `venue` deletes the player profile and skill levels, and
switching to `player` deletes the business name and phone.

