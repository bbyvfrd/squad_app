# 07: Change my profile

**What to build:** A player changes their name, city and level in each sport from Profile.

**Blocked by:** 06

**Status:** done

**Detail:** Spec: Profile, API. F13, S10. Stories 54 to 57, 63.

- [x] The name follows the sign-up rules, and the new one is what other people see, also when the account has a display name
- [x] The city can be set, changed and cleared
- [x] A level can be set before the first request and changed later, but not removed
- [x] A level set here is not asked for again when requesting a spot in that sport
- [x] When a change isn't saved, the message says so and nothing has to be typed again
- [x] The API refuses an empty change, a bad name and a city that doesn't exist, and the change passes the CSRF gate
- [x] A venue account can't use it
