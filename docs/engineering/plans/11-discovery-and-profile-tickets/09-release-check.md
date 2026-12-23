# 09: Full check and docs

**What to build:** All parts are proven together and ready to release.

**Blocked by:** 02, 03, 04, 05, 06, 07, 08

**Status:** done, except asking the founder before a push

**Detail:** Spec: Testing Decisions, Schema.

- [x] A city saved on Profile is the one Create game starts with
- [x] In a browser: filter, open a game, go back and clear; create a game with a city and find it; search; change a profile
- [x] Every new or changed screen passes the accessibility check in light and dark at 390px, faded days included
- [x] Every edge listed in the spec has a test
- [x] Query plans for the new filters are checked on seeded data, and an index is added only if they show a need
- [x] The browser tests sign up no more accounts than before
- [x] All unit, integration and e2e tests pass
- [x] `docs/product/` and `docs/engineering/` describe what was built
- [ ] The founder is asked before anything is pushed
