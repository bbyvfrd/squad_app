# product - what we are building

One job: hold the current scope and every product decision.

| File | What it holds |
| --- | --- |
| [scope.md](scope.md) | users, core loop, screens, what is in and out of v1 |
| [decisions.md](decisions.md) | locked decisions, what is deferred, open questions |
| [glossary.md](glossary.md) | the words we use and what they mean |

## Inputs

- Reference (every run): `decisions.md`
- Working (this run): `../ideas/`

## Process

1. Only the founder locks or reverses a decision. If one is needed, ask.
2. Record it in `decisions.md` with the date, using [the decision template](../_templates/decision.md). Replace the line it overrides.
3. Update `scope.md` if the scope changed.

If a document disagrees with the built app, the app wins. Fix the document.

## Outputs

- `decisions.md` and `scope.md`, which specs in `../engineering/specs/` build on

## Check

The founder reads the changed lines and confirms them.
