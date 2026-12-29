// src/lib/places/city.ts
// Reading Google's address parts: which of our cities a place is in, and its street. Pure.
import { distanceKm, type Point } from "@/lib/map/point";
import { foldSearch } from "@/lib/search/fold";
import type { City, CityOnMap } from "@/lib/venues/types";

// One part of an address: "Baku", with what it is ("locality").
export type AddressPart = { text: string; types: string[] };

const NEAR_CITY = 40; // km around its centre: Baku reaches as far as Zira

// Google's code for a spot without an address: "975V+J69". Nobody finds a pitch by it.
const PLUS_CODE = /(^|\s)[2-9CFGHJMPQRVWX]{4,8}\+[2-9CFGHJMPQRVWX]{2,3}(?=[\s,]|$)/g;

const CITY_PARTS = ["locality", "administrative_area_level_1"];
const OUTER_PARTS = [...CITY_PARTS, "administrative_area_level_2", "country", "postal_code"];

const named = (parts: AddressPart[], types: string[]) =>
  parts.filter((p) => p.types.some((t) => types.includes(t))).map((p) => foldSearch(p.text));

// By name first: a corner of Baku can be closer to the centre of Khirdalan than to its own.
export function cityOf(parts: AddressPart[], point: Point, cities: CityOnMap[]): City | null {
  const names = named(parts, CITY_PARTS);
  const city =
    cities.find((c) => names.includes(foldSearch(c.name))) ?? citiesNear(point, cities)[0];
  return city ? { key: city.key, name: city.name } : null;
}

// Closest first.
function citiesNear(point: Point, cities: CityOnMap[]): CityOnMap[] {
  return cities
    .flatMap((city) => (city.center ? { city, km: distanceKm(city.center, point) } : []))
    .filter(({ km }) => km <= NEAR_CITY)
    .sort((a, b) => a.km - b.km)
    .map(({ city }) => city);
}

// The key of the city of a pin that someone put or moved. The city it had stays as long as the
// pin is near it.
export function cityOfPin(point: Point, had: string | null, cities: CityOnMap[]): string | null {
  const near = citiesNear(point, cities);
  return (near.find((c) => c.key === had) ?? near[0])?.key ?? null;
}

// "28 May St 15, Baku 1000, Azerbaijan" is "28 May St 15": the app shows `city` beside it, and
// Google's parts can spell that one differently.
export function streetOf(address: string, parts: AddressPart[], city: City | null): string | null {
  const outer = named(parts, OUTER_PARTS);
  if (city) outer.push(foldSearch(city.name));
  const words = address
    .replace(PLUS_CODE, "")
    .split(",")
    .map((w) => w.trim())
    .filter(Boolean);
  while (words.length > 0) {
    const last = foldSearch(words.at(-1)!)
      .replace(/\b(az ?)?\d{4}\b/, "")
      .trim();
    if (last && !outer.includes(last)) break;
    words.pop();
  }
  return words.join(", ") || null;
}
