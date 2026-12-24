---
paths:
  - "src/app/**/*.{tsx,css}"
  - "src/components/**/*"
  - "src/lib/ui/**/*"
  - "src/styles/**/*"
  - "scripts/sync-design-system.mjs"
---

# UI

The design source is `docs/design/system/colors_and_type.css`, summarized in `docs/design/design-system.md`.

## Styling

- Screens get canonical looks by importing from `src/components/ui/`. `sq-*` class strings appear only there and in `src/lib/ui/mappings.ts`. CI: `check:design`.
- Use token-mapped Tailwind utilities (`bg-surface`, `p-s2`, `rounded-card`) for layout and one-off surfaces.
- Use role tokens (`--bg-surface`, `--fg-primary`), never the raw `--terra-*`, `--steel-*` or `--linen-*` ramps, which don't follow the theme.
- Light is the default. Dark mode is `data-theme="dark"`.
- The product says `football` and the CSS says `soccer`. Only `mappings.ts` translates between them.
- Every page under `/app` and `/venue` has its own `loading.tsx`, built from the page's own classes with `Skeleton` and `SkeletonText` so that nothing moves when the page arrives. A layout must not wait for data: pass the promise down instead. A page that has pages under it goes in a group, such as `(home)`, `(list)` or `(detail)`, or its placeholder shows for them too.
- Links on those screens use `Link` from `src/components/ui/link.tsx`, which keeps the pressed look until the next screen shows.
- Fonts and icons are self-hosted. Don't add a CDN or Google Fonts link.

## Look

- Terracotta `#EE4721` is the one accent: one element per surface, never body text, never a status.
- Status colors mean status only: green success, ochre warning, red error, blue info. Sport tints and skill colors are identity, never status.
- Montserrat for display, labels, buttons and numbers; Karla for reading text. No italics, no mono font. Use `tabular-nums` for columns of digits.
- Surfaces are flat, with only the two named shadows.

## Copy

- Use: Create game, Request spot, Approve, Decline, Spots left, Pending requests, Confirmed, Cancelled, Venue details.
- Avoid: Book now, Checkout, Pay, Deposit, Wallet, Ticket, Reserve court, League, Tournament, Waitlist.
- Short present-tense verbs, one per button. Display text, labels and buttons are uppercase; titles and below are mixed case. No emoji, em dashes or exclamation marks.

## Generated files

- `src/styles/squad/` is generated, so don't edit it by hand. To upgrade: run `pnpm sync:design`, read `docs/design/system/CHANGELOG.md`, then run the theme e2e test.
- To add an icon: put its name in both `src/styles/squad/icon-inventory.txt` and `src/lib/ui/icon-names.ts`, then run `pnpm sync:design --icons`.
