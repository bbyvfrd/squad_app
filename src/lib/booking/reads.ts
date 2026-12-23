// src/lib/booking/reads.ts
// Read models for pages and GET endpoints (spec §5, §9). Every query is scoped by the
// caller-supplied viewer id, which must come from the verified session.
import "server-only";
import {
  and,
  asc,
  count,
  desc,
  eq,
  gt,
  inArray,
  isNull,
  lte,
  ne,
  sql,
  type SQL,
} from "drizzle-orm";
import { db } from "@/lib/db/client";
import {
  cities,
  clientSportSkills,
  games,
  participations,
  profiles,
  sports,
  venues,
} from "@/lib/db/schema";
import { savedPlace } from "@/lib/venues/format";
import { decodeCursor, encodeCursor } from "./cursor";
import { BookingError } from "./errors";
import { displayStatus, hasStarted, spotsLeft } from "./rules";
import {
  PAGE_SIZE,
  type GameDetail,
  type GameSummary,
  type Page,
  type Person,
  type SportKey,
  type Viewer,
} from "./types";

export const nameOf = (r: { fullName: string; displayName: string | null }): string =>
  r.displayName?.trim() || r.fullName;

const gameColumns = {
  id: games.id,
  organizerId: games.organizerId,
  sportId: games.sportId,
  sport: sports.key,
  title: games.title,
  startsAt: games.startsAt,
  endsAt: games.endsAt,
  locationText: games.locationText,
  skillLevel: games.skillLevel,
  capacity: games.capacity,
  status: games.status,
  notes: games.notes,
  organizerFullName: profiles.fullName,
  organizerDisplayName: profiles.displayName,
  venue: { id: venues.id, name: venues.name, address: venues.address },
  venueCity: { key: cities.key, name: cities.name },
};

function selectGames(where: SQL | undefined) {
  return (
    db
      .select(gameColumns)
      .from(games)
      .innerJoin(sports, eq(sports.id, games.sportId))
      .innerJoin(profiles, eq(profiles.id, games.organizerId))
      // live venues only: a removed listing leaves the game its saved place text
      .leftJoin(venues, and(eq(venues.id, games.venueId), isNull(venues.deletedAt)))
      .leftJoin(cities, eq(cities.id, venues.cityId))
      .where(where)
  );
}
type GameRow = Awaited<ReturnType<typeof selectGames>>[number];

async function buildSummaries(
  viewerId: string,
  rows: GameRow[],
  now: Date,
): Promise<{ summaries: GameSummary[]; rosters: Map<string, Person[]> }> {
  const rosters = new Map<string, Person[]>(rows.map((r) => [r.id, []]));
  if (rows.length === 0) return { summaries: [], rosters };
  const ids = rows.map((r) => r.id);

  const hostedIds = rows.filter((r) => r.organizerId === viewerId).map((r) => r.id);
  const [approved, mine, pending] = await Promise.all([
    db
      .select({
        gameId: participations.gameId,
        playerId: participations.playerId,
        fullName: profiles.fullName,
        displayName: profiles.displayName,
      })
      .from(participations)
      .innerJoin(profiles, eq(profiles.id, participations.playerId))
      .where(and(inArray(participations.gameId, ids), eq(participations.status, "approved")))
      .orderBy(asc(participations.decidedAt), asc(participations.id)),
    db
      .select({
        gameId: participations.gameId,
        id: participations.id,
        status: participations.status,
        cancelledBy: participations.cancelledBy,
      })
      .from(participations)
      .where(and(inArray(participations.gameId, ids), eq(participations.playerId, viewerId))),
    hostedIds.length
      ? db
          .select({ gameId: participations.gameId, n: count() })
          .from(participations)
          .where(
            and(inArray(participations.gameId, hostedIds), eq(participations.status, "requested")),
          )
          .groupBy(participations.gameId)
      : [],
  ]);

  for (const a of approved) rosters.get(a.gameId)?.push({ id: a.playerId, name: nameOf(a) });
  for (const r of rows) {
    const list = rosters.get(r.id)!;
    const i = list.findIndex((p) => p.id === r.organizerId);
    if (i > 0) list.unshift(...list.splice(i, 1)); // organizer first
  }
  const mineBy = new Map(mine.map((m) => [m.gameId, m]));
  const pendingBy = new Map(pending.map((p) => [p.gameId, Number(p.n)]));

  const summaries = rows.map((r): GameSummary => {
    const roster = rosters.get(r.id)!;
    const confirmedCount = roster.length;
    const own = mineBy.get(r.id);
    const isOrganizer = r.organizerId === viewerId;
    const viewer: Viewer = {
      role: isOrganizer ? "organizer" : "player",
      participationId: own?.id ?? null,
      status: own?.status ?? null,
      cancelledBy: own?.cancelledBy ?? null,
    };
    const venue = r.venue && r.venueCity ? { ...r.venue, city: r.venueCity } : null;
    return {
      id: r.id,
      sport: r.sport as SportKey,
      title: r.title,
      startsAt: r.startsAt.toISOString(),
      endsAt: r.endsAt?.toISOString() ?? null,
      locationText: venue ? savedPlace(venue) : r.locationText,
      venue,
      skillLevel: r.skillLevel,
      capacity: r.capacity,
      confirmedCount,
      spotsLeft: spotsLeft({ capacity: r.capacity, confirmedCount }),
      status: displayStatus({ status: r.status, capacity: r.capacity, confirmedCount }),
      started: hasStarted(r.startsAt, now),
      organizer: {
        id: r.organizerId,
        name: nameOf({ fullName: r.organizerFullName, displayName: r.organizerDisplayName }),
      },
      going: roster.slice(0, 3),
      viewer,
      pendingCount: isOrganizer ? (pendingBy.get(r.id) ?? 0) : null,
    };
  });
  return { summaries, rosters };
}

export async function getGameDetail(
  viewerId: string,
  gameId: string,
  now: Date = new Date(),
): Promise<GameDetail> {
  const [row] = await selectGames(and(eq(games.id, gameId), isNull(games.deletedAt)));
  if (!row) throw new BookingError("NOT_FOUND");
  const { summaries, rosters } = await buildSummaries(viewerId, [row], now);
  const [skill] = await db
    .select({ level: clientSportSkills.skillLevel })
    .from(clientSportSkills)
    .where(
      and(eq(clientSportSkills.profileId, viewerId), eq(clientSportSkills.sportId, row.sportId)),
    );
  return {
    ...summaries[0],
    notes: row.notes,
    roster: rosters.get(row.id) ?? [],
    viewerLevel: skill?.level ?? null,
  };
}

export async function listOpenGames(
  viewerId: string,
  q: { sport?: SportKey; cursor?: string; limit?: number; venue?: string },
  now: Date = new Date(),
): Promise<Page<GameSummary>> {
  const limit = q.limit ?? PAGE_SIZE;
  const conds: SQL[] = [eq(games.status, "open"), isNull(games.deletedAt), gt(games.startsAt, now)];
  if (q.sport) conds.push(eq(sports.key, q.sport));
  if (q.venue) conds.push(eq(games.venueId, q.venue));
  if (q.cursor) {
    const c = decodeCursor(q.cursor);
    if (!c) throw new BookingError("INVALID_INPUT");
    conds.push(sql`(${games.startsAt}, ${games.id}) > (${c.startsAt}::timestamptz, ${c.id}::uuid)`);
  }
  const rows = await selectGames(and(...conds))
    .orderBy(asc(games.startsAt), asc(games.id))
    .limit(limit + 1);
  const page = rows.slice(0, limit);
  const last = page.at(-1);
  const nextCursor =
    rows.length > limit && last
      ? encodeCursor({ startsAt: last.startsAt.toISOString(), id: last.id })
      : null;
  return { items: (await buildSummaries(viewerId, page, now)).summaries, nextCursor };
}

export async function listMyGames(
  viewerId: string,
  q: {
    role: "hosting" | "playing";
    when: "upcoming" | "past";
    limit?: number;
    activeOnly?: boolean; // playing: only requested and approved, not left or declined
  },
  now: Date = new Date(),
): Promise<GameSummary[]> {
  const timing = q.when === "upcoming" ? gt(games.startsAt, now) : lte(games.startsAt, now);
  const whose =
    q.role === "hosting"
      ? eq(games.organizerId, viewerId)
      : and(
          ne(games.organizerId, viewerId), // the organizer's own spot is not "playing"
          inArray(
            games.id,
            db
              .select({ id: participations.gameId })
              .from(participations)
              .where(
                and(
                  eq(participations.playerId, viewerId),
                  q.activeOnly
                    ? inArray(participations.status, ["requested", "approved"])
                    : undefined,
                ),
              ),
          ),
        );
  const order =
    q.when === "upcoming"
      ? [asc(games.startsAt), asc(games.id)]
      : [desc(games.startsAt), desc(games.id)];
  const rows = await selectGames(and(whose, timing, isNull(games.deletedAt)))
    .orderBy(...order)
    .limit(q.limit ?? 50);
  return (await buildSummaries(viewerId, rows, now)).summaries;
}

export async function getDisplayName(profileId: string): Promise<string> {
  const [p] = await db
    .select({ fullName: profiles.fullName, displayName: profiles.displayName })
    .from(profiles)
    .where(eq(profiles.id, profileId));
  return p ? nameOf(p) : "";
}
