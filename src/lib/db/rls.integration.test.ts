import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { createUser } from "@/lib/booking/booking.fixtures";
import { client, db } from "./client";
import { newId } from "./id";
import {
  blocks,
  cities,
  clientProfiles,
  clientSports,
  games,
  participations,
  profiles,
  reports,
  sports,
} from "./schema";

// Run `fn` as the Supabase `authenticated` role with auth.uid() = userId, using
// transaction-local settings. Postgres enforces policies because `authenticated`
// is neither a superuser nor the table owner.
async function asUser<T>(userId: string, fn: (tx: typeof client) => Promise<T>): Promise<T> {
  // postgres.js `begin` has a return type of `UnwrapPromiseArray<T>` which doesn't
  // satisfy `Promise<T>` in TypeScript's variance checks — cast at the call site.
  return client.begin(async (tx) => {
    await tx`select set_config('request.jwt.claims', ${JSON.stringify({ sub: userId, role: "authenticated" })}, true)`;
    await tx`select set_config('role', 'authenticated', true)`;
    return fn(tx as unknown as typeof client);
  }) as unknown as Promise<T>;
}

// Migration 0007 revokes every direct write from the Data API roles, so a write policy
// is only reachable if someone grants writes again. To prove the policies still hold in
// that case, grant them inside this transaction and take them back before it commits:
// no other connection, and no later test, ever sees the grant.
async function asUserGrantedWrites<T>(
  userId: string,
  fn: (tx: typeof client) => Promise<T>,
): Promise<T> {
  return client.begin(async (tx) => {
    await tx`grant insert, update, delete on games, participations, client_sport_skills to authenticated`;
    await tx`select set_config('request.jwt.claims', ${JSON.stringify({ sub: userId, role: "authenticated" })}, true)`;
    await tx`select set_config('role', 'authenticated', true)`;
    const result = await fn(tx as unknown as typeof client);
    await tx`reset role`;
    await tx`revoke insert, update, delete on games, participations, client_sport_skills from authenticated`;
    return result;
  }) as unknown as Promise<T>;
}

async function footballId(): Promise<number> {
  const [row] = await db.select().from(sports).where(eq(sports.key, "football"));
  return row.id;
}

beforeAll(async () => {
  // The app reaches Postgres as `postgres` via Drizzle and never needs these grants.
  // The read tests run AS `authenticated`, which needs SELECT before RLS is even
  // evaluated, and Supabase stopped granting it on new tables (2026-05-30 for new
  // projects). Reads only: granting writes here would undo migration 0007. These tables by
  // name and not all of them: a grant on profiles would undo migration 0010.
  await client`grant usage on schema public to authenticated`;
  await client`
    grant select on blocks, client_profiles, client_sports, client_sport_skills, games, participations to authenticated`;
});

afterAll(async () => {
  await client.end();
});

describe("RLS is enabled on every public base table", () => {
  it("leaves no public table without row-level security", async () => {
    const rows = await client<{ relname: string }[]>`
      select c.relname
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity
    `;
    expect(rows.map((r) => r.relname)).toEqual([]);
  });
});

describe("Data API roles cannot write directly (migration 0007)", () => {
  // The booking rules (who may approve, capacity) live only in lib/booking, so any direct
  // write would skip them. The part_update policy alone lets a player edit their own row.
  it("stops a player approving their own request", async () => {
    const organizer = await createUser("Org");
    await db.insert(clientProfiles).values({ profileId: organizer });
    const player = await createUser("Player");
    await db.insert(clientProfiles).values({ profileId: player });
    const gameId = newId();
    await db.insert(games).values({
      id: gameId,
      organizerId: organizer,
      sportId: await footballId(),
      title: "No self approval",
      startsAt: new Date(Date.now() + 86_400_000),
      capacity: 10,
    });
    const participationId = newId();
    await db.insert(participations).values({ id: participationId, gameId, playerId: player });

    await expect(
      asUser(
        player,
        (tx) => tx`update participations set status = 'approved' where id = ${participationId}`,
      ),
    ).rejects.toThrow(/permission denied for table participations/i);

    const [row] = await db
      .select({ status: participations.status })
      .from(participations)
      .where(eq(participations.id, participationId));
    expect(row.status).toBe("requested");
  });

  it("leaves no write privilege on any public table", async () => {
    const rows = await client<{ held: string }[]>`
      select r.role || ' ' || p.privilege || ' ' || c.relname as held
      from pg_class c
      cross join (values ('anon'), ('authenticated')) as r(role)
      cross join (values ('INSERT'), ('UPDATE'), ('DELETE'), ('TRUNCATE')) as p(privilege)
      where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v')
        and has_table_privilege(r.role, c.oid, p.privilege)
      order by 1
    `;
    expect(rows.map((r) => r.held)).toEqual([]);
  });

  it("gives a table created by a later migration no write privilege", async () => {
    const rollback = new Error("rollback");
    let held: string[] | undefined;
    await client
      .begin(async (tx) => {
        await tx`create table public.zz_future_table (id int)`;
        const rows = await tx<{ held: string }[]>`
          select r.role || ' ' || p.privilege as held
          from (values ('anon'), ('authenticated')) as r(role)
          cross join (values ('INSERT'), ('UPDATE'), ('DELETE'), ('TRUNCATE')) as p(privilege)
          where has_table_privilege(r.role, 'public.zz_future_table', p.privilege)
          order by 1
        `;
        held = rows.map((r) => r.held);
        throw rollback;
      })
      .catch((e) => {
        if (e !== rollback) throw e;
      });
    expect(held).toEqual([]);
  });
});

describe("Data API roles cannot read a city (migration 0010)", () => {
  it("hides it from another account, and leaves an organizer the name of who asks", async () => {
    const organizer = await createUser("Org");
    const player = await createUser("Player");
    const [baku] = await db.select().from(cities).where(eq(cities.key, "baku"));
    await db.update(profiles).set({ cityId: baku.id }).where(eq(profiles.id, player));

    await expect(
      asUser(organizer, (tx) => tx`select city_id from profiles where id = ${player}`),
    ).rejects.toThrow(/permission denied for table profiles/i);
    // not by asking about it either
    await expect(
      asUser(organizer, (tx) => tx`select id from profiles where city_id = ${baku.id}`),
    ).rejects.toThrow(/permission denied for table profiles/i);

    const seen = await asUser(
      organizer,
      (tx) => tx`select full_name, display_name, avatar_url from profiles where id = ${player}`,
    );
    expect(seen).toEqual([{ full_name: "Player", display_name: "Player", avatar_url: null }]);
  });

  // A column added to profiles later fails here: grant it by name in its migration if every
  // account may read it, or add it to this list.
  it("hides no other column of profiles", async () => {
    const rows = await client<{ hidden: string }[]>`
      select r.role || ' ' || a.attname as hidden
      from pg_attribute a
      cross join (values ('anon'), ('authenticated')) as r(role)
      where a.attrelid = 'public.profiles'::regclass and a.attnum > 0 and not a.attisdropped
        and not has_column_privilege(r.role, a.attrelid, a.attnum, 'SELECT')
      order by 1
    `;
    expect(rows.map((r) => r.hidden)).toEqual([
      "anon avatar",
      "anon city_id",
      "anon deleted_at",
      "anon photo_id",
      "authenticated avatar",
      "authenticated city_id",
      "authenticated deleted_at",
      "authenticated photo_id",
    ]);
  });
});

describe("participations RLS: read isolation", () => {
  it("hides a participation from an unrelated player", async () => {
    const organizer = await createUser("Org");
    await db.insert(clientProfiles).values({ profileId: organizer });
    const playerA = await createUser("A");
    await db.insert(clientProfiles).values({ profileId: playerA });
    const playerB = await createUser("B");
    await db.insert(clientProfiles).values({ profileId: playerB });

    const gameId = newId();
    await db.insert(games).values({
      id: gameId,
      organizerId: organizer,
      sportId: await footballId(),
      title: "RLS game",
      startsAt: new Date(Date.now() + 86_400_000),
      capacity: 10,
    });
    await db.insert(participations).values({ id: newId(), gameId, playerId: playerA });

    const seenByA = await asUser(
      playerA,
      (tx) => tx`select id from participations where game_id = ${gameId}`,
    );
    expect(seenByA.length).toBeGreaterThanOrEqual(1);

    const seenByB = await asUser(
      playerB,
      (tx) => tx`select id from participations where game_id = ${gameId}`,
    );
    expect(seenByB).toHaveLength(0);
  });
});

describe("client-role RLS: any client user can create and join games", () => {
  it("lets a client user (no role flags) create a game", async () => {
    const fid = await footballId();
    const host = await createUser("Host");
    await db.insert(clientProfiles).values({ profileId: host });

    const created = await asUserGrantedWrites(
      host,
      (tx) => tx`
      insert into games (id, organizer_id, sport_id, title, starts_at, capacity)
      values (${newId()}, ${host}, ${fid}, 'Hosted', now() + interval '1 day', 8)
      returning id
    `,
    );
    expect(created).toHaveLength(1);
  });

  it("lets a client user request a spot in an open game", async () => {
    const fid = await footballId();
    const host = await createUser("Host2");
    await db.insert(clientProfiles).values({ profileId: host });
    const gameId = newId();
    await db.insert(games).values({
      id: gameId,
      organizerId: host,
      sportId: fid,
      title: "Joinable",
      startsAt: new Date(Date.now() + 86_400_000),
      capacity: 8,
    });

    const joiner = await createUser("Joiner");
    await db.insert(clientProfiles).values({ profileId: joiner });
    const joined = await asUserGrantedWrites(
      joiner,
      (tx) => tx`
      insert into participations (id, game_id, player_id)
      values (${newId()}, ${gameId}, ${joiner})
      returning id
    `,
    );
    expect(joined).toHaveLength(1);
  });

  it("blocks a user without a client profile from creating a game", async () => {
    const fid = await footballId();
    const outsider = await createUser("Outsider");
    await expect(
      asUserGrantedWrites(
        outsider,
        (tx) => tx`
        insert into games (id, organizer_id, sport_id, title, starts_at, capacity)
        values (${newId()}, ${outsider}, ${fid}, 'Nope', now() + interval '1 day', 8)
      `,
      ),
    ).rejects.toThrow(/row-level security/i);
  });
});

describe("client_sport_skills RLS: self-write, broad read", () => {
  it("lets a user write only their own skills but read others'", async () => {
    const sport = await footballId();
    const a = await createUser("A");
    await db.insert(clientProfiles).values({ profileId: a });
    const b = await createUser("B");
    await db.insert(clientProfiles).values({ profileId: b });

    // A can insert their own skill.
    await asUserGrantedWrites(
      a,
      (tx) => tx`
      insert into client_sport_skills (profile_id, sport_id, skill_level)
      values (${a}, ${sport}, 'amateur')
    `,
    );

    // A cannot insert a skill row for B.
    await expect(
      asUserGrantedWrites(
        a,
        (tx) => tx`
        insert into client_sport_skills (profile_id, sport_id, skill_level)
        values (${b}, ${sport}, 'advanced')
      `,
      ),
    ).rejects.toThrow(/row-level security/i);

    // B can read A's skill (broad read).
    const seen = await asUser(
      b,
      (tx) => tx`
      select skill_level from client_sport_skills where profile_id = ${a} and sport_id = ${sport}
    `,
    );
    expect(seen).toHaveLength(1);
  });
});

describe("client_sports RLS: private to its owner", () => {
  it("lets a user read only their own sports", async () => {
    const sportId = await footballId();
    const a = await createUser("A");
    const b = await createUser("B");
    await db.insert(clientProfiles).values([{ profileId: a }, { profileId: b }]);
    await db.insert(clientSports).values([
      { profileId: a, sportId },
      { profileId: b, sportId },
    ]);
    const seen = await asUser(b, (tx) => tx`select profile_id from client_sports`);
    expect(seen.map((r) => r.profile_id)).toEqual([b]);
  });
});

describe("participations RLS: a note is between two people", () => {
  it("shows it to the player and the organizer, and to nobody else", async () => {
    const [organizer, player, other] = await Promise.all(
      ["Org", "Player", "Other"].map(createUser),
    );
    const gameId = newId();
    await db.insert(games).values({
      id: gameId,
      organizerId: organizer,
      sportId: await footballId(),
      title: "Private note",
      startsAt: new Date(Date.now() + 86_400_000),
      capacity: 10,
    });
    await db.insert(clientProfiles).values({ profileId: player });
    await db
      .insert(participations)
      .values({ id: newId(), gameId, playerId: player, note: "I play in goal" });
    const read = (as: string) =>
      asUser(as, (tx) => tx`select note from participations where game_id = ${gameId}`);
    expect(await read(player)).toHaveLength(1);
    expect(await read(organizer)).toHaveLength(1);
    expect(await read(other)).toHaveLength(0);
  });
});

describe("safety RLS (migration 0018)", () => {
  it("shows a block only to the one who made it", async () => {
    const a = await createUser("A");
    const b = await createUser("B");
    await db.insert(blocks).values({ blockerId: a, blockedId: b });
    expect(await asUser(a, (tx) => tx`select blocked_id from blocks`)).toHaveLength(1);
    expect(await asUser(b, (tx) => tx`select blocked_id from blocks`)).toHaveLength(0);
  });

  it("shows a report to nobody, not even to the one who made it", async () => {
    const a = await createUser("A");
    const b = await createUser("B");
    const report = { id: newId(), reporterId: a, reportedId: b, reason: "spam" } as const;
    await db.insert(reports).values(report);
    await expect(asUser(a, (tx) => tx`select id from reports`)).rejects.toThrow(
      /permission denied for table reports/i,
    );
    await expect(asUser(a, (tx) => tx`select key from attempt_limits`)).rejects.toThrow(
      /permission denied for table attempt_limits/i,
    );
  });
});
