# docs - everything about SQUAD that isn't code

Work moves in one direction:

`sources` → `research` → `ideas` → founder decides → `product` → `engineering` → code in `src/`

`brand` and `design` shape what people see. `growth` brings people in and sends what we learn back to `research`.

| Folder | Question it answers |
| --- | --- |
| [product](product/CONTEXT.md) | What are we building? |
| [research](research/CONTEXT.md) | What do we know? |
| [ideas](ideas/CONTEXT.md) | What could we build? |
| [brand](brand/CONTEXT.md) | Who are we? |
| [design](design/CONTEXT.md) | What does it look like? |
| [growth](growth/CONTEXT.md) | How do we get players? |
| [engineering](engineering/CONTEXT.md) | How is it built? |
| [sources](sources/CONTEXT.md) | Where did it come from? |

`_templates/` holds blank files to copy. `_tools/` holds the scripts:

```bash
python3 -I docs/_tools/index.py docs/ideas docs/research   # rebuild the lists
python3 -I docs/_tools/links.py docs --skip evidence --skip notes --skip system   # check links
```

Each fact lives in one file. Everything else links to it. This repository is public, but `research/`, `ideas/`, `growth/`, `brand/` and `sources/` are git-ignored and exist only on the founder's machine. Private material goes only there.
