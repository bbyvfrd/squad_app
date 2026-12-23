// src/lib/venues/format.ts
// How a venue's details read on screen (venues spec, V5). Pure.
import type { City, Price } from "./types";

export function formatPrice(p: Price): string {
  return `From ${p.amount} ₼ / ${p.unit}`;
}

// "+994 00 555 01 01". Any other number is shown as it was saved.
export function formatPhone(p: string): string {
  return p.replace(/^\+994(\d{2})(\d{3})(\d{2})(\d{2})$/, "+994 $1 $2 $3 $4");
}

// A game's place text for a listed venue. Also saved on the game, for when the listing
// is removed.
export function savedPlace(v: { name: string; address: string }): string {
  return `${v.name}, ${v.address}`;
}

export function venuePlace(v: { address: string; city: City }): string {
  return `${v.address}, ${v.city.name}`;
}
