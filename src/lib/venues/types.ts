// src/lib/venues/types.ts
// Venue vocabulary (venues spec §6). Pure: safe in server and browser code.
import type { SportKey } from "@/lib/booking/types";
import type { Point } from "@/lib/map/point";
import type { GooglePlace } from "@/lib/places/types";

export const NAME_MAX = 80;
export const ADDRESS_MAX = 160;
export const DESCRIPTION_MAX = 1000;
export const BUSINESS_MAX = 80;
export const CITY_KEY_MAX = 40;
export const VENUE_CAP = 10; // live listings per owner
export const PRICE_MAX = 10000; // whole manat; the database checks it too

export const PRICE_UNITS = ["hour", "visit"] as const;
export type PriceUnit = (typeof PRICE_UNITS)[number];

// The price filter's slider, in manat (discovery spec, S5). Its top end means any price.
export const MAX_PRICE = { from: 5, to: 150, step: 5 };

export const VENUE_ORDERS = ["name", "price"] as const; // A to Z when none is asked for
export type VenueOrder = (typeof VENUE_ORDERS)[number];

// What a venue can say it has, in the order the app shows it (amenities spec, A1). Keys are
// saved on venues: don't rename one.
export const AMENITY_KEYS = [
  "parking",
  "changing_rooms",
  "showers",
  "toilets",
  "lights",
  "indoor",
  "gear_rental",
  "cafe",
] as const;
export type AmenityKey = (typeof AMENITY_KEYS)[number];

// Hosting takes no request over 4.5 MB, so the browser sends a smaller copy of a photo; a
// native app must too.
export const PHOTO_MAX_BYTES = 4 * 1024 * 1024;
export const PHOTO_CAP = 8; // per venue
// A small cover, the big one of a card in the list, and the venue's page.
export const PHOTO_SIZES = ["card", "wide", "page"] as const;
export type PhotoSize = (typeof PHOTO_SIZES)[number];
export type VenuePhoto = { id: string } & Record<PhotoSize, string>; // the address of each size

export type City = { key: string; name: string };
// As the list of cities has it. The centre is where a map of it starts, null when not known.
export type CityOnMap = City & { center: Point | null };
export type Price = { amount: number; unit: PriceUnit };

export type VenueSummary = {
  id: string;
  name: string;
  sports: SportKey[]; // in SPORT_KEYS order, never empty
  city: City;
  address: string;
  price: Price | null;
  photos: VenuePhoto[]; // the first is the cover. Often none
  point: Point | null; // the exact spot, null until the owner sets it
};

export type VenueDetail = VenueSummary & {
  googlePlace: GooglePlace | null;
  phone: string;
  amenities: AmenityKey[]; // in AMENITY_KEYS order
  description: string | null;
  updatedAt: string; // ISO 8601 UTC
};
