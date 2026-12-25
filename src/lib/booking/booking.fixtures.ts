// src/lib/booking/booking.fixtures.ts
// Integration test helpers. Not a test file (no .test suffix) and never imported by app code.
import { afterEach } from "vitest";
import { client } from "@/lib/db/client";
import { newId } from "@/lib/db/id";
import type { CreateGameInput } from "./schemas";

const created: string[] = [];

// The database is shared with the browser tests and with every later run, so a test takes
// its accounts away with it. Their games, requests and venues go too, by cascade.
afterEach(async () => {
  if (created.length === 0) return;
  await client`delete from auth.users where id in ${client(created.splice(0))}`;
});

// Inserts into auth.users, which the tests' `postgres` role may do. The handle_new_user
// trigger creates the profiles row.
export async function createUser(fullName: string): Promise<string> {
  const id = newId();
  created.push(id);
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
    point: null,
    googlePlace: null,
    venueId: null,
    skillLevel: null,
    notes: null,
    ...over,
  };
}
