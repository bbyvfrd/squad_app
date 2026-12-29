import { describe, expect, it } from "vitest";
import type { CityOnMap } from "@/lib/venues/types";
import { cityOf, cityOfPin, streetOf, type AddressPart } from "./city";

const BAKU: CityOnMap = { key: "baku", name: "Baku", center: { lat: 40.4093, lng: 49.8671 } };
const KHIRDALAN: CityOnMap = {
  key: "khirdalan",
  name: "Khirdalan",
  center: { lat: 40.4492, lng: 49.7553 },
};
const SHAKI: CityOnMap = { key: "shaki", name: "Shaki", center: null };
const CITIES = [BAKU, KHIRDALAN, SHAKI];

const part = (text: string, ...types: string[]): AddressPart => ({ text, types });
const COUNTRY = part("Azerbaijan", "country", "political");
const NEAR_KHIRDALAN = { lat: 40.44, lng: 49.78 };
const NOWHERE = { lat: 39.5, lng: 46.5 };

describe("cityOf", () => {
  it("goes by the address before the distance", () => {
    const inBaku = [part("Bakı", "locality"), part("Baku", "administrative_area_level_1"), COUNTRY];
    expect(cityOf(inBaku, NEAR_KHIRDALAN, CITIES)).toEqual({ key: "baku", name: "Baku" });
    expect(cityOf([part("Şəki", "locality")], NOWHERE, [{ ...SHAKI, name: "Şəki" }])?.key).toBe(
      "shaki",
    );
  });
  it("takes the closest city when the address names none of ours", () => {
    const village = [part("Mehdiabad", "locality"), COUNTRY];
    expect(cityOf(village, NEAR_KHIRDALAN, CITIES)?.key).toBe("khirdalan");
  });
  it("is Baku as far as its last villages", () => {
    const zira = { lat: 40.359, lng: 50.2931 };
    const center = { lat: 40.3797, lng: 49.8486 }; // as in the database
    expect(cityOf([COUNTRY], zira, [{ ...BAKU, center }, KHIRDALAN])?.key).toBe("baku");
  });
  it("is none far from all of them", () => {
    expect(cityOf([COUNTRY], NOWHERE, CITIES)).toBeNull();
  });
});

describe("cityOfPin", () => {
  it("is the closest city, but keeps the one it had while the pin is near that", () => {
    expect(cityOfPin(NEAR_KHIRDALAN, null, CITIES)).toBe("khirdalan");
    expect(cityOfPin(NEAR_KHIRDALAN, "baku", CITIES)).toBe("baku");
    expect(cityOfPin(NEAR_KHIRDALAN, "shaki", CITIES)).toBe("khirdalan");
    expect(cityOfPin(NOWHERE, "baku", CITIES)).toBeNull();
  });
});

describe("streetOf", () => {
  const parts = [
    part("15", "street_number"),
    part("28 May Street", "route"),
    part("Baku", "locality", "political"),
    part("1000", "postal_code"),
    COUNTRY,
  ];
  it.each([
    ["28 May St 15, Baku 1000, Azerbaijan", "28 May St 15"],
    ["28 May St 15, Baku AZ1000", "28 May St 15"],
    ["Sahil Park, 28 May St 15, Baku", "Sahil Park, 28 May St 15"],
    ["28 May St 15", "28 May St 15"],
    // a street can have the city's name
    ["Baku Street 4, Baku", "Baku Street 4"],
    ["Baku, Azerbaijan", null],
    ["", null],
    // Google's code for a spot isn't an address
    ["975V+J69", null],
    ["975V+J69 Baku, Azerbaijan", null],
    ["JM2F+FP9, Samad Vurghun", "Samad Vurghun"],
    ["P946+FR6 City Stadium, Baku", "City Stadium"],
  ])("%s is %s", (address, street) => expect(streetOf(address, parts, null)).toBe(street));

  it("leaves out our city also when Google's parts spell it differently", () => {
    const spelled = [part("Bakı şəhəri", "locality"), COUNTRY];
    const address = "10 Fatali Khan Khoyski, Baku";
    expect(streetOf(address, spelled, BAKU)).toBe("10 Fatali Khan Khoyski");
  });
});
