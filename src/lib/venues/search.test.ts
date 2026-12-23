// src/lib/venues/search.test.ts
import { expect, it } from "vitest";
import { foldSearch, likePattern } from "./search";

it.each([
  ["İDMAN Zalı", "idman zali"],
  ["GƏNCLİK", "genclik"],
  ["Çöl Üzgüçülük Şağ", "col uzguculuk sag"],
])("folds %s to %s", (typed, folded) => {
  expect(foldSearch(typed)).toBe(folded);
});

it("matches anywhere in the text, with wildcards taken as plain characters", () => {
  expect(likePattern("Gənc")).toBe("%genc%");
  expect(likePattern("100%_\\")).toBe("%100\\%\\_\\\\%");
});
