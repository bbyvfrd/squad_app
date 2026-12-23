# 07: Change my profile

**What to build:** A player changes their name, city and level in each sport from Profile.

**Blocked by:** 06

**Status:** ready-for-agent

**Detail:** Spec: Profile, API. F13, S10. Stories 54 to 57, 63.

- [ ] The name follows the sign-up rules, and the new one is what other people see, also when the account has a display name
- [ ] The city can be set, changed and cleared
- [ ] A level can be set before the first request and changed later, but not removed
- [ ] A level set here is not asked for again when requesting a spot in that sport
- [ ] When a change isn't saved, the message says so and nothing has to be typed again
- [ ] The API refuses an empty change, a bad name and a city that doesn't exist, and the change passes the CSRF gate
- [ ] A venue account can't use it
