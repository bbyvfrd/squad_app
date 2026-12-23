# design - what SQUAD looks like

One job: hold the current design system and the latest screens.

| Where | What it holds |
| --- | --- |
| [design-system.md](design-system.md) | the short version: start here |
| [system/](system/README.md) | the design system files, v1.5.0 |
| [screens/](screens/README.md) | designed screens: onboarding, auth, core loop |

## Inputs

- Reference (every run): `design-system.md`
- Working (this run): `screens/`

Do NOT load: all of `system/`. The CSS alone is over 50 KB.

## Process

1. Read `design-system.md`, then the screen you are building.
2. Don't edit `system/` or `screens/` by hand. They are exports from the design tool, and a new export replaces them.
3. After a new design system version, run `pnpm sync:design`, read `system/CHANGELOG.md`, and check the [brand](../brand/CONTEXT.md) files.
4. A designed component is not permission to build the feature. Check `../product/scope.md`.

## Outputs

- Screens built in `src/`, following the rules in `.claude/rules/ui.md`

## Check

`pnpm check:design` passes, and the built screen matches the design in light and dark.
