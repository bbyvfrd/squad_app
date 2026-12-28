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
  gte,
  inArray,
  isNotNull,
  isNull,
  lt,
  lte,
  ne,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import { DELETED_NAME } from "@/lib/account/types";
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
import { toPoint } from "@/lib/map/point";
import { toGooglePlace } from "@/lib/places/columns";
import { pictureOf, type PictureRow } from "@/lib/profile/avatars";
import { isBlockedBetween, notBlockedFrom } from "@/lib/safety/blocked";
import { hasText } from "@/lib/search/sql";
import { savedPlace } from "@/lib/venues/format";
import type { City } from "@/lib/venues/types";
import { decodeCursor, encodeCursor } from "./cursor";
import { BookingError } from "./errors";
import { pendingInOrder, type Tx } from "./facts";
import { displayStatus, hasStarted, isIn, spotsLeft } from "./rules";
import type { GameFilters } from "./schemas";
import { APP_TIME_ZONE, bakuDayBounds, bakuDays, TIME_HOURS } from "./time";
import {
  MAP_MAX,
  PAGE_SIZE,
  type GameCounts,
  type GameDetail,
  type GameInvite,
  type GameSummary,
  type GameTerms,
  type GameVenue,
  type Page,
  type ParticipationStatus,
  type Person,
  type SportKey,
  type Viewer,
} from "./types";
import { placeLine } from "./view";

export const nameOf = (r: { fullName: string; displayName: string | null }): string =>
  r.displayName?.trim() || r.fullName;

// What toPerson needs of a profile, for any select that joins `profiles`.
export const personColumns = {
  fullName: profiles.fullName,
  displayName: profiles.displayName,
  avatar: profiles.avatar,
  photoId: profiles.photoId,
};
type PersonRow = { fullName: string; displayName: string | null } & PictureRow;

export const toPerson = (id: string, r: PersonRow): Person => ({
  id,
  name: nameOf(r),
  picture: pictureOf(id, r),
});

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
  organizer: personColumns,
  lat: games.lat,
  lng: games.lng,
  googlePlaceId: games.googlePlaceId,
  googleSpotAt: games.googleSpotAt,
  venue: {
    id: venues.id,
    name: venues.name,
    address: venues.address,
    lat: venues.lat,
    lng: venues.lng,
    googlePlaceId: venues.googlePlaceId,
    googleSpotAt: venues.googleSpotAt,
  },
  city: { key: cities.key, name: cities.name },
};

const liveVenue = and(eq(venues.id, games.venueId), isNull(venues.deletedAt));

// A game's city: the venue's current one, or the saved one without a listing. Needs
// liveVenue joined.
const gameCityId = sql`coalesce(${venues.cityId}, ${games.cityId})`;

type PlaceRow = {
  venue: { id: string; name: string; address: string } | null;
  city: City | null;
  locationText: string | null;
};

// Where a game is, as the app sees it: a live venue as it is now, or else the saved text.
function placeOf({ venue: v, city, locationText }: PlaceRow) {
  const venue: GameVenue = v && city ? { id: v.id, name: v.name, address: v.address, city } : null;
  return { venue, city, locationText: venue ? savedPlace(venue) : locationText };
}

function selectGames(where: SQL | undefined) {
  return (
    db
      .select(gameColumns)
      .from(games)
      .innerJoin(sports, eq(sports.id, games.sportId))
      .innerJoin(profiles, eq(profiles.id, games.organizerId))
      // live venues only: a removed listing leaves the game its saved place text
      .leftJoin(venues, liveVenue)
      .leftJoin(cities, eq(cities.id, gameCityId))
      .where(where)
  );
}

// When and where a game is now, for an edit that has to know what it changes.
export async function readTerms(q: Pick<Tx, "select">, gameId: string): Promise<GameTerms> {
  const [r] = await q
    .select({
      startsAt: games.startsAt,
      endsAt: games.endsAt,
      locationText: games.locationText,
      venue: gameColumns.venue,
      city: gameColumns.city,
    })
    .from(games)
    .leftJoin(venues, liveVenue)
    .leftJoin(cities, eq(cities.id, gameCityId))
    .where(eq(games.id, gameId));
  if (!r) throw new BookingError("NOT_FOUND");
  return {
    startsAt: r.startsAt.toISOString(),
    endsAt: r.endsAt?.toISOString() ?? null,
    place: placeLine(placeOf(r)),
  };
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
        ...personColumns,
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
        changedFrom: participations.changedFrom,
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

  for (const a of approved) rosters.get(a.gameId)?.push(toPerson(a.playerId, a));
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
      change: own?.changedFrom ?? null,
    };
    return {
      id: r.id,
      sport: r.sport as SportKey,
      title: r.title,
      startsAt: r.startsAt.toISOString(),
      endsAt: r.endsAt?.toISOString() ?? null,
      ...placeOf(r),
      point: toPoint(r.venue ?? r), // a live venue without a spot: the game has none either
      skillLevel: r.skillLevel,
      capacity: r.capacity,
      confirmedCount,
      spotsLeft: spotsLeft({ capacity: r.capacity, confirmedCount }),
      status: displayStatus({ status: r.status, capacity: r.capacity, confirmedCount }),
      started: hasStarted(r.startsAt, now),
      organizer: toPerson(r.organizerId, r.organizer),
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
  const [game] = summaries;
  // Kept apart from the organizer, it is not there, unless they still have a spot or a request
  // of their own to leave.
  if (!isIn(game.viewer.status) && (await isBlockedBetween(db, viewerId, row.organizerId))) {
    throw new BookingError("NOT_FOUND");
  }
  const [[skill], waiting] = await Promise.all([
    db
      .select({ level: clientSportSkills.skillLevel })
      .from(clientSportSkills)
      .where(
        and(eq(clientSportSkills.profileId, viewerId), eq(clientSportSkills.sportId, row.sportId)),
      ),
    game.status === "full" ? pendingInOrder(db, gameId) : null,
  ]);
  const place =
    waiting && game.viewer.participationId ? waiting.indexOf(game.viewer.participationId) : -1;
  return {
    ...game,
    googlePlace: toGooglePlace(row.venue ?? row),
    notes: row.notes,
    roster: rosters.get(row.id) ?? [],
    viewerLevel: skill?.level ?? null,
    waitlist: waiting && { count: waiting.length, position: place < 0 ? null : place + 1 },
  };
}

// The game behind an invite link (invite link spec). PUBLIC: anyone with the link reads it,
// signed in or not. So every field is named here one by one, and none may be added without
// deciding that a stranger can see it: no players, no notes, no ids of people, and of the
// organizer only the first name.
export async function getGameInvite(gameId: string, now: Date = new Date()): Promise<GameInvite> {
  const [row] = await selectGames(and(eq(games.id, gameId), isNull(games.deletedAt)));
  if (!row) throw new BookingError("NOT_FOUND");
  const [{ n: confirmedCount }] = await db
    .select({ n: count() })
    .from(participations)
    .where(and(eq(participations.gameId, gameId), eq(participations.status, "approved")));
  const organizer = nameOf(row.organizer);
  return {
    id: row.id,
    sport: row.sport as SportKey,
    title: row.title,
    startsAt: row.startsAt.toISOString(),
    endsAt: row.endsAt?.toISOString() ?? null,
    ...placeOf(row),
    skillLevel: row.skillLevel,
    capacity: row.capacity,
    confirmedCount,
    spotsLeft: spotsLeft({ capacity: row.capacity, confirmedCount }),
    status: displayStatus({ status: row.status, capacity: row.capacity, confirmedCount }),
    started: hasStarted(row.startsAt, now),
    organizerFirstName: organizer === DELETED_NAME ? organizer : organizer.trim().split(/\s+/)[0],
  };
}

// When a game starts, as the clock in Baku shows it. The zone is written into the SQL: as a
// parameter it would make two uses in one query two different expressions.
const startInBaku = sql`${games.startsAt} at time zone ${sql.raw(`'${APP_TIME_ZONE}'`)}`;

// The open games that haven't started, narrowed by the filters that are on. The list and
// the counts share it, so they can't disagree. Both also leave out the games of people the
// viewer is kept apart from. Needs sports joined, and liveVenue too for a
// city or a text.
function openGames(q: GameFilters & { sports?: SportKey[] }, now: Date): SQL[] {
  const conds: SQL[] = [eq(games.status, "open"), isNull(games.deletedAt), gt(games.startsAt, now)];
  if (q.sport) conds.push(eq(sports.key, q.sport));
  if (q.sports) conds.push(inArray(sports.key, q.sports));
  if (q.venue) conds.push(eq(games.venueId, q.venue));
  if (q.city) {
    const city = db.select({ id: cities.id }).from(cities).where(eq(cities.key, q.city));
    conds.push(sql`${gameCityId} = (${city})`);
  }
  if (q.day) {
    const { from, to } = bakuDayBounds(q.day);
    conds.push(gte(games.startsAt, from), lt(games.startsAt, to));
  }
  if (q.q) {
    // the place on the card: a listed venue's current one, or the saved text without a listing
    const saved = and(isNull(venues.id), hasText(q.q, games.locationText));
    conds.push(or(hasText(q.q, games.title, venues.name, venues.address), saved)!);
  }
  if (q.time) {
    const hour = sql`extract(hour from ${startInBaku})`;
    const parts = q.time.map((time) => {
      const { from, to } = TIME_HOURS[time];
      return from < to ? and(gte(hour, from), lt(hour, to)) : or(gte(hour, from), lt(hour, to));
    });
    conds.push(or(...parts)!);
  }
  // a game without a level is for all of them
  if (q.level) conds.push(or(isNull(games.skillLevel), inArray(games.skillLevel, q.level))!);
  if (q.spots) {
    const confirmed = db
      .select({ n: count() })
      .from(participations)
      .where(and(eq(participations.gameId, games.id), eq(participations.status, "approved")));
    conds.push(sql`${games.capacity} > (${confirmed})`);
  }
  return conds;
}

// The listed venues with at least one open game, in `sport` if there is one. For the Venues
// list, so that both lists mean the same by an open game.
export const venuesWithOpenGames = (sport: SportKey | undefined, now: Date) =>
  db
    .select({ id: games.venueId })
    .from(games)
    .innerJoin(sports, eq(sports.id, games.sportId))
    .where(and(isNotNull(games.venueId), ...openGames({ sport }, now)));

export async function listOpenGames(
  viewerId: string,
  // `sports`: any of several, for Home. The Games screen filters by one.
  q: GameFilters & { sports?: SportKey[]; cursor?: string; limit?: number },
  now: Date = new Date(),
): Promise<Page<GameSummary>> {
  const limit = q.limit ?? PAGE_SIZE;
  const conds = [...openGames(q, now), notBlockedFrom(viewerId, games.organizerId)];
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

// Every open game the filters leave whose spot is known, for the map (maps spec). Soonest
// first, and cut at MAP_MAX.
export async function listOpenGamesOnMap(
  viewerId: string,
  q: GameFilters,
  now: Date = new Date(),
): Promise<GameSummary[]> {
  // as GameSummary.point has it: a live venue's own spot, or else the one saved with the game
  const spot = or(isNotNull(venues.lat), and(isNull(venues.id), isNotNull(games.lat)));
  const seen = notBlockedFrom(viewerId, games.organizerId);
  const rows = await selectGames(and(spot, seen, ...openGames(q, now)))
    .orderBy(asc(games.startsAt), asc(games.id))
    .limit(MAP_MAX);
  return (await buildSummaries(viewerId, rows, now)).summaries;
}

// How many games the filters leave: in all (on the chosen day, if there is one), and on each
// day of the slider. The day numbers leave the chosen day out, so the slider keeps its shape.
export async function countOpenGames(
  viewerId: string,
  { day, ...q }: GameFilters,
  now: Date = new Date(),
): Promise<GameCounts> {
  const startDay = sql<string>`to_char(${startInBaku}, 'YYYY-MM-DD')`;
  const rows = await db
    .select({ date: startDay, n: count() })
    .from(games)
    .innerJoin(sports, eq(sports.id, games.sportId))
    .leftJoin(venues, liveVenue)
    .where(and(...openGames(q, now), notBlockedFrom(viewerId, games.organizerId)))
    .groupBy(startDay);
  const on = new Map(rows.map((r) => [r.date, r.n]));
  return {
    total: day ? (on.get(day) ?? 0) : rows.reduce((sum, r) => sum + r.n, 0),
    days: bakuDays(now).map((date) => ({ date, count: on.get(date) ?? 0 })),
  };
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
  const mine = (statuses?: ParticipationStatus[]) =>
    inArray(
      games.id,
      db
        .select({ id: participations.gameId })
        .from(participations)
        .where(
          and(
            eq(participations.playerId, viewerId),
            statuses && inArray(participations.status, statuses),
          ),
        ),
    );
  const active = mine(["requested", "approved"]);
  const whose =
    q.role === "hosting"
      ? eq(games.organizerId, viewerId)
      : and(
          ne(games.organizerId, viewerId), // the organizer's own spot is not "playing"
          // what they are no longer in goes by the same rule as getGameDetail
          q.activeOnly
            ? active
            : or(active, and(mine(), notBlockedFrom(viewerId, games.organizerId))),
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

// The soonest game the viewer has a spot in, hosting or playing. An organizer holds an
// approved participation too, so one condition covers both.
export async function getNextGame(
  viewerId: string,
  now: Date = new Date(),
): Promise<GameSummary | null> {
  const confirmed = db
    .select({ id: participations.gameId })
    .from(participations)
    .where(and(eq(participations.playerId, viewerId), eq(participations.status, "approved")));
  const rows = await selectGames(
    and(
      inArray(games.id, confirmed),
      eq(games.status, "open"),
      isNull(games.deletedAt),
      gt(games.startsAt, now),
    ),
  )
    .orderBy(asc(games.startsAt), asc(games.id))
    .limit(1);
  return (await buildSummaries(viewerId, rows, now)).summaries[0] ?? null;
}

// Where Create game starts for a typed place: the profile's city, or else the city of the
// organizer's last created game that had one.
export async function getStartingCity(profileId: string): Promise<City | null> {
  const city = { key: cities.key, name: cities.name };
  const [own] = await db
    .select(city)
    .from(profiles)
    .innerJoin(cities, eq(cities.id, profiles.cityId))
    .where(eq(profiles.id, profileId));
  if (own) return own;
  const [last] = await db
    .select(city)
    .from(games)
    .leftJoin(venues, liveVenue)
    .innerJoin(cities, eq(cities.id, gameCityId))
    .where(and(eq(games.organizerId, profileId), isNull(games.deletedAt)))
    .orderBy(desc(games.createdAt), desc(games.id))
    .limit(1);
  return last ?? null;
}

// Someone as the others see them.
export async function getPerson(profileId: string): Promise<Person> {
  const [p] = await db.select(personColumns).from(profiles).where(eq(profiles.id, profileId));
  if (!p) throw new BookingError("NOT_FOUND");
  return toPerson(profileId, p);
}

export async function getDisplayName(profileId: string): Promise<string> {
  const [p] = await db
    .select({ fullName: profiles.fullName, displayName: profiles.displayName })
    .from(profiles)
    .where(eq(profiles.id, profileId));
  return p ? nameOf(p) : "";
}
