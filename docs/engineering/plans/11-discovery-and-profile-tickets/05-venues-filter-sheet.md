# 05: Venues filter sheet and order

**What to build:** A player narrows Venues by price and by upcoming games, and sorts it A to Z or by lowest price, in the same kind of sheet as Games.

**Blocked by:** 02

**Status:** done

**Detail:** Spec: Reading venues, Filters in the address. F6, F9, F10, S1, S2, S3, S5. Stories 20 to 26, 32. City, sport and search stay outside the sheet.

- [x] A player picks per hour or per visit, then a maximum from 5 to 150 ₼ in steps of 5. The top end means any price
- [x] Venues without a price are hidden only while the price filter is on
- [x] "Has upcoming games" needs an open game that hasn't started, in the chosen sport if there is one. Full games count
- [x] Lowest price lists hourly venues, then per visit, then those with no price
- [x] Paging shows every venue once in both orders, also when two venues with the same price fall on a page break
- [x] A cursor from one order is refused in the other
- [x] The sheet's button shows the live count, and the API has a count that takes the same filters as the list
- [x] The order doesn't count in the number on the filter button
- [x] Back on a venue returns to the list with its filters and order, and tapping the Venues tab clears them
- [x] The search box still keeps its text and focus while the list changes
