# 01: Player and venue accounts

**What to build:** Every account is a player, a venue or undecided, and opens on its own side. Existing accounts are players. The "Own or run a venue?" button stays on `/intent` and leads to the venue side, which is a plain page for now.

**Blocked by:** None (can start immediately)

**Status:** done

**Detail:** [10-venues.md](../10-venues.md). Tasks 1, 2 and 3, whole. Both migrations land here, so later tickets don't touch the schema. `/venue` and `/venue/setup` show only a heading until tickets 06 and 05.

- [x] Two devices choosing at once can never make an account both types
- [x] A venue account can't create a game, request a spot or set a skill level
- [x] An account that already plays can't become a venue
- [x] After signing in, players land on `/app`, venues on `/venue`, undecided accounts on `/intent`
- [x] A signed-out visitor to `/venue` is asked to sign in, and a `next` address on another site is ignored
- [x] The existing core loop e2e tests stay green
- [x] Every test the plan lists for these parts passes, and so do its gates
