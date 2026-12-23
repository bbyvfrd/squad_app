// src/lib/venues/format.test.ts
import { expect, it } from "vitest";
import { formatPhone, formatPrice, venuePlace } from "./format";

it("formats a price", () => {
  expect(formatPrice({ amount: 80, unit: "hour" })).toBe("From 80 ₼ / hour");
  expect(formatPrice({ amount: 12, unit: "visit" })).toBe("From 12 ₼ / visit");
});

it("groups an Azerbaijani number and leaves any other as it is", () => {
  expect(formatPhone("+994005550101")).toBe("+994 00 555 01 01");
  expect(formatPhone("1234")).toBe("1234");
  expect(formatPhone("+442071234567")).toBe("+442071234567");
});

it("puts the city after the address", () => {
  const city = { key: "baku", name: "Baku" };
  expect(venuePlace({ address: "12 Shore Street, Sabail", city })).toBe(
    "12 Shore Street, Sabail, Baku",
  );
});
