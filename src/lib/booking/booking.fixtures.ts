// src/lib/booking/booking.fixtures.ts
// Integration test helpers. Not a test file (no .test suffix) and never imported by app code.
import { client } from "@/lib/db/client";
import { newId } from "@/lib/db/id";
import type { CreateGameInput } from "./schemas";

// Mirrors db.integration.test.ts: insert into auth.users; the handle_new_user trigger
// creates the profiles row.
export async function createUser(fullName: string): Promise<string> {
  const id = newId();
  await client`
    insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, created_at, updated_at)
    values ('00000000-0000-0000-0000-000000000000', ${id}, 'authenticated', 'authenticated',
            ${`booking-${id}@example.com`},
            ${JSON.stringify({ full_name: fullName, display_name: fullName })}::jsonb, now(), now())
  `;
  return id;
}

export function hoursFromNow(hours: number): string {
  return new Date(Date.now() + hours * 3_600_000).toISOString();
}

export function gameInput(over: Partial<CreateGameInput> = {}): CreateGameInput {
  return {
    sport: "football",
    title: "Test Pickup",
    startsAt: hoursFromNow(48),
    endsAt: null,
    capacity: 4,
    locationText: "Sahil Park",
    city: null,
    venueId: null,
    skillLevel: null,
    notes: null,
    ...over,
  };
}
