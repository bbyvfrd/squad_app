# SQUAD

Recreational sports coordination for Azerbaijan. An organizer creates a game, a player requests a spot, the organizer approves or declines, and approval confirms the spot. There is no payment and no second confirmation. Venue info is read-only context.

@AGENTS.md

## Commands

```bash
pnpm install
supabase start                                               # needed for integration tests, migrations and e2e
pnpm dev
pnpm exec prettier --check src e2e scripts && pnpm exec eslint src e2e scripts && pnpm typecheck
pnpm check:design && pnpm check:csrf && pnpm check:auth-logging && pnpm check:require-user
pnpm test                                                    # unit; one file: pnpm test src/lib/booking/rules.test.ts
pnpm dotenv -e .env.local -- pnpm test:integration
pnpm dotenv -e .env.local -- pnpm exec drizzle-kit migrate
NODE_ENV=production pnpm build && pnpm test:e2e              # e2e runs against the build
```

`.env.local` sets `NODE_ENV=development`, which breaks `next build` unless you override it as above.

The Prettier and ESLint commands are scoped because `pnpm format:check` and `pnpm lint`, which CI runs, also scan local folders such as `.superpowers/` and `.claude/worktrees/` and fail on them.

Before calling a change done, run the format, lint, typecheck and `check:*` gates plus the tests it touches. Changes to the core loop also need the e2e run (sign up, create game, request, approve).

## Where decisions live

`docs/` is the source of truth for product, research, brand and design. The old brainstorm vault is an archive, so don't read decisions from it or sync with it. If something is unclear or missing, ask.

| Read this                                          | For                                                |
| -------------------------------------------------- | -------------------------------------------------- |
| `docs/product/scope.md`                            | scope, personas, screens                           |
| `docs/product/decisions.md`                        | locked decisions, what is deferred, open questions |
| `docs/engineering/architecture.md`                 | seams, CI/CD, infrastructure                       |
| `docs/engineering/db-schema-and-backend-design.md` | any schema, authorization or API work              |
| `docs/design/design-system.md`                     | any UI work                                        |
| `docs/engineering/specs/`                          | specs for the auth backend and core loop           |

Save new specs in `docs/engineering/specs/` and new plans in `docs/engineering/plans/`, not in `docs/superpowers/`.

## Product rules

- Organizer and player are roles within a game, not account types. Any client user can do both.
- Participation status is `requested`, `approved`, `declined` or `cancelled`. Every view renders that one model.
- Skill levels are advisory. The app may ask for one but never blocks a request because of it.
- There are eight fixed sports. Don't hard-code a geographic restriction. The UI is in English.
- `/app` is the client surface. `/venue` is for venue owners, who manage listings only.

Out of scope for v1: payments, venue booking or availability, maps, chat, ratings, waitlists, replacements, penalties, admin panel, analytics, venue-owner game creation, tournaments, leagues, teams. The design system includes components for some of these; that doesn't put them in scope.

Raise the open questions in `docs/product/decisions.md` with the user rather than answering them.

## Architecture rules

- A native app will use the same backend, so anything a screen needs must be reachable through `/api/v1` or a `src/lib/` function that a route exposes. Server components and server actions stay a thin layer over that.
- Vendor SDKs are imported only inside their adapter in `src/lib/`. The app must stay correct without vendor-specific features such as Supabase RLS.
- `process.env` is read only in `src/lib/config/`. A new variable also goes in `.env.example` and `infra/terraform/env-contract.json`; CI checks that they match.
- SQL files in `migrations/` own the schema, not Terraform or the Supabase dashboard.
- Only `deploy.yml` and `rollback.yml` may know about Vercel. `ci.yml` stays portable and keeps building the `Dockerfile`.

## Working here

- Look up library and CLI APIs with the Context7 MCP before writing code against them.
- Names for features, packages and public strings use English in Latin script, with no Turkic words. Check them for unintended meanings in Azerbaijani.
- Hosted Supabase projects pause after about a week idle. A deploy then fails at the migration step with no useful error, so check `/api/health` first.

More rules load from `.claude/rules/` when you open matching files: `api-and-auth.md`, `data-and-booking.md`, `ui.md`.
