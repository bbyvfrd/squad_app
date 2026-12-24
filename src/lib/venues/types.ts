// src/lib/venues/types.ts
// Venue vocabulary (venues spec §6). Pure: safe in server and browser code.
import type { SportKey } from "@/lib/booking/types";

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

// The cover photo (one per venue). Hosting takes no request over 4.5 MB, so the browser sends a
// smaller copy; a native app must too.
export const PHOTO_MAX_BYTES = 4 * 1024 * 1024;
export const PHOTO_SIZES = ["card", "page"] as const;
export type PhotoSize = (typeof PHOTO_SIZES)[number];
export type VenuePhoto = Record<PhotoSize, string>; // the address of each size

export type City = { key: string; name: string };
export type Price = { amount: number; unit: PriceUnit };

export type VenueSummary = {
  id: string;
  name: string;
  sports: SportKey[]; // in SPORT_KEYS order, never empty
  city: City;
  address: string;
  price: Price | null;
  photo: VenuePhoto | null;
};

export type VenueDetail = VenueSummary & {
  phone: string;
  description: string | null;
  updatedAt: string; // ISO 8601 UTC
};
