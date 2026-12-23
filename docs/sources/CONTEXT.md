# sources - the originals behind our findings

One job: keep original material exactly as it arrived.

Git ignores everything here except this file, because it holds names, phone numbers and copied articles, and the repository is public. A fresh clone or another worktree won't have these files, and nothing here is backed up by GitHub.

| Folder | What it holds |
| --- | --- |
| `evidence/` | interviews, research reports, Facebook data, saved articles, old brand files |
| `notes/` | notes written from that evidence before this structure existed |

Both were copied from the old brainstorm vault on 2026-12-23. Their links use the old names: `raw/` is now `evidence/`, and `wiki/` is now `notes/`.

## Inputs

- Working (this run): a new interview, article or dataset

## Process

1. Save the original in `evidence/`. Don't edit it afterwards.
2. Write what it shows in `../research/`.

These files are history. When they disagree with `../product/decisions.md`, the decisions win.

## Outputs

- Untouched originals, which `../research/` points to

## Check

`git status` shows nothing from this folder except this file.
