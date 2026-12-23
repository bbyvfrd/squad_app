import { expect, it } from "vitest";
import { sportsNamed } from "./sports";

it.each([
  ["padel", ["padel"]],
  ["  Football ", ["football"]],
  ["foot", ["football"]],
  ["ba", ["basketball"]],
  ["GYM", ["gym"]],
  ["fitness", ["gym"]],
  ["gym / fitness", ["gym"]],
  ["t", []], // one letter is not a name yet
  ["ball", []],
  ["padel tonight", []],
  ["genclik", []],
])("offers for %j: %j", (typed, sports) => {
  expect(sportsNamed(typed)).toEqual(sports);
});
