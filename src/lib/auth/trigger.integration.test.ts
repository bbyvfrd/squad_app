import { afterAll, describe, expect, it } from "vitest";
import { createUser } from "@/lib/booking/booking.fixtures";
import { client } from "@/lib/db/client";

afterAll(async () => {
  await client.end();
});

describe("private.handle_new_user is idempotent on re-fire", () => {
  it("a re-fire WITHOUT on-conflict would 500 (the conflict is real)", async () => {
    const id = await createUser("Conflict Proof");

    // Replay the trigger body's insert verbatim but WITHOUT ON CONFLICT — this is
    // exactly what the pre-0005 function did on a re-fire. It must raise a
    // duplicate-key error, proving the idempotency clause is load-bearing.
    await expect(
      client`
        insert into public.profiles (id, full_name, display_name)
        select u.id,
               coalesce(u.raw_user_meta_data ->> 'full_name', ''),
               nullif(u.raw_user_meta_data ->> 'display_name', '')
        from auth.users u
        where u.id = ${id}
      `,
    ).rejects.toThrow();
  });

  it("a re-fire WITH on-conflict leaves exactly one profile, name preserved", async () => {
    const id = await createUser("Trigger Tester");

    // Replay the EXACT statement the 0005 function body runs (ON CONFLICT (id) DO
    // NOTHING) for the same row — the identity-link re-fire path (§13). It must be a
    // no-op that preserves the original profile.
    await client`
      insert into public.profiles (id, full_name, display_name)
      select u.id,
             coalesce(u.raw_user_meta_data ->> 'full_name', ''),
             nullif(u.raw_user_meta_data ->> 'display_name', '')
      from auth.users u
      where u.id = ${id}
      on conflict (id) do nothing
    `;

    const rows = await client<{ id: string; full_name: string }[]>`
      select id, full_name from public.profiles where id = ${id}
    `;
    expect(rows).toHaveLength(1);
    expect(rows[0].full_name).toBe("Trigger Tester");
  });
});
