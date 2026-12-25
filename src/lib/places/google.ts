// src/lib/places/google.ts
// The only module that talks to Google's Places API (New). Plain requests: it needs no SDK.
import "server-only";
import { z } from "zod";
import { config } from "@/lib/config";
import { pointSchema, type Point } from "@/lib/map/point";
import type { AddressPart } from "./city";
import { PlaceError } from "./errors";
import type { PlaceSearch } from "./schemas";
import type { PlaceHit } from "./types";

const API = "https://places.googleapis.com/v1";
const TIMEOUT_MS = 5_000;
const LANGUAGE = "en"; // the app's

// What comes first when nobody said where they are: Azerbaijan. Places elsewhere are found too.
const HOME = {
  rectangle: {
    low: { latitude: 38.3, longitude: 44.7 },
    high: { latitude: 41.95, longitude: 50.7 },
  },
};
const AROUND = 50_000; // metres, the most that Google takes

// A whole city or country is not a place to play at: its pin would be on some square.
const TOO_WIDE = /^(country|locality|postal_code|administrative_area_level_\d)$/;

const answers = z.object({
  suggestions: z
    .array(
      z.object({
        placePrediction: z
          .object({
            placeId: z.string(),
            structuredFormat: z.object({
              mainText: z.object({ text: z.string() }),
              secondaryText: z.object({ text: z.string() }).optional(),
            }),
            types: z.array(z.string()).default([]),
          })
          .optional(),
      }),
    )
    .default([]), // nothing found leaves it out
});

const place = z.object({
  id: z.string(),
  formattedAddress: z.string().default(""),
  shortFormattedAddress: z.string().optional(),
  location: z.object({ latitude: z.number(), longitude: z.number() }),
  addressComponents: z
    .array(z.object({ longText: z.string().default(""), types: z.array(z.string()).default([]) }))
    .default([]),
});
// These fields and no others: each one asked for can make the request dearer.
const PLACE_FIELDS = Object.keys(place.shape).join(",");
const ANSWER_FIELDS = ["placeId", "structuredFormat", "types"]
  .map((f) => `suggestions.placePrediction.${f}`)
  .join(",");

export async function autocomplete({ q, near, session }: PlaceSearch): Promise<PlaceHit[]> {
  const { suggestions } = await ask(answers, "places:autocomplete", ANSWER_FIELDS, {
    input: q,
    languageCode: LANGUAGE,
    sessionToken: session,
    locationBias: near
      ? { circle: { center: { latitude: near.lat, longitude: near.lng }, radius: AROUND } }
      : HOME,
  });
  return suggestions.flatMap(({ placePrediction: p }) =>
    p && !p.types.some((t) => TOO_WIDE.test(t))
      ? {
          id: p.placeId,
          name: p.structuredFormat.mainText.text,
          area: p.structuredFormat.secondaryText?.text ?? null,
        }
      : [],
  );
}

export async function details(
  id: string,
  session?: string,
): Promise<{ id: string; address: string; parts: AddressPart[]; point: Point }> {
  const query = new URLSearchParams({ languageCode: LANGUAGE });
  if (session) query.set("sessionToken", session);
  const found = await ask(place, `places/${encodeURIComponent(id)}?${query}`, PLACE_FIELDS);
  return {
    id: found.id,
    address: found.shortFormattedAddress ?? found.formattedAddress,
    parts: found.addressComponents.map((c) => ({ text: c.longText, types: c.types })),
    point: pointSchema.parse({ lat: found.location.latitude, lng: found.location.longitude }),
  };
}

// Sends `body` if there is one.
async function ask<T>(shape: z.ZodType<T>, path: string, fields: string, body?: unknown) {
  const key = config.googlePlacesKey;
  if (!key) throw new PlaceError("PLACES_OFF");
  let status = 0;
  let answer: unknown;
  try {
    const res = await fetch(`${API}/${path}`, {
      method: body ? "POST" : "GET",
      headers: {
        "content-type": "application/json",
        "x-goog-api-key": key,
        "x-goog-fieldmask": fields,
      },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store", // Google doesn't allow keeping its answers
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    status = res.status;
    answer = await res.json();
  } catch {
    answer = null; // no answer, or not JSON
  }
  const parsed = status === 200 ? shape.safeParse(answer) : null;
  if (parsed?.success) return parsed.data;
  if (status === 404) throw new PlaceError("NOT_FOUND");
  // A wrong key and a used up allowance look the same in the app. Google's word for it only.
  console.warn(JSON.stringify({ event: "places_error", status, reason: reasonOf(answer) }));
  throw new PlaceError("PLACES_OFF");
}

const word = z.string().regex(/^[A-Z_]{1,60}$/);
const failure = z.object({
  error: z.object({
    status: word,
    details: z.array(z.object({ reason: word.optional() })).default([]),
  }),
});
function reasonOf(answer: unknown): string | undefined {
  const error = failure.safeParse(answer).data?.error;
  return error?.details.find((d) => d.reason)?.reason ?? error?.status;
}
