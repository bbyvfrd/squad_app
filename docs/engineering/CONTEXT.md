# engineering - how SQUAD is built

One job: hold the technical design and the plans behind the code.

| Where | What it holds |
| --- | --- |
| [architecture.md](architecture.md) | adapters, deployment, infrastructure |
| [db-schema-and-backend-design.md](db-schema-and-backend-design.md) | data model, authorization, API |
| [specs/](specs/) | what a feature must do, agreed before building |
| [plans/](plans/) | step-by-step build plans, numbered in build order |
| [adr/](adr/) | single technical decisions and their reasons |

## Inputs

- Reference (every run): `../product/decisions.md`
- Working (this run): `specs/`

Do NOT load: finished plans, unless you need the history. They are long, and the code has moved on.

## Process

1. A decided idea becomes a spec in `specs/`, named `YYYY-MM-DD-topic-design.md`.
2. The founder approves the spec. It then becomes the next numbered plan in `plans/`.
3. Build it, following `CLAUDE.md` and `.claude/rules/`.

Skills that save to `docs/superpowers/` by default should save to `specs/` and `plans/` here.

## Outputs

- Specs, plans, and the code in `src/`

## Check

The gates listed in `CLAUDE.md` pass.
