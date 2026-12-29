import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  doublePrecision,
  foreignKey,
  index,
  integer,
  jsonb,
  pgEnum,
  pgPolicy,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { authenticatedRole, authUsers } from "drizzle-orm/supabase";
import type { GameChange } from "@/lib/booking/types";

// ── Enums ────────────────────────────────────────────────────────────────────
export const participationStatus = pgEnum("participation_status", [
  "requested",
  "approved",
  "declined",
  "cancelled",
]);

// Who ended a cancelled participation (spec D4/D5): the player (may request again) or
// the organizer (a removal, final). Null unless status = 'cancelled' (CHECK below).
export const participationActor = pgEnum("participation_actor", ["player", "organizer"]);

// 'completed' is deferred (spec §3).
export const gameStatus = pgEnum("game_status", ["open", "cancelled"]);

// Ordered low→high so app code can compute "below required" (advisory only).
export const skillLevel = pgEnum("skill_level", [
  "beginner",
  "intermediate",
  "amateur",
  "advanced",
  "professional",
]);

// Player or venue owner, never both. Claimed once, in lib/auth/account.ts.
export const accountType = pgEnum("account_type", ["player", "venue"]);

export const priceUnit = pgEnum("price_unit", ["hour", "visit"]);

// Who took a chat message down.
export const messageRemover = pgEnum("message_remover", ["author", "organizer"]);

// Why someone reports a person. The labels are in lib/safety/types.ts.
export const reportReason = pgEnum("report_reason", [
  "harassment",
  "unsafe",
  "fake",
  "spam",
  "other",
]);

// ── A place on the map: both numbers or neither, in degrees (lib/map/point.ts) ──
const pointColumns = () => ({ lat: doublePrecision("lat"), lng: doublePrecision("lng") });
const pointCheck = (name: string) =>
  check(
    name,
    sql`(lat is null) = (lng is null) and (lat is null or (lat between -90 and 90 and lng between -180 and 180))`,
  );

// The place on Google Maps that a venue or a typed place was picked as (place search spec, P3).
// Google lets us keep the id for good, but a spot it gave us only for 30 days. `googleSpotAt`
// is when it gave that spot, and null when a person set the spot. See lib/places/renew.ts.
const googleColumns = () => ({
  googlePlaceId: text("google_place_id"),
  googleSpotAt: timestamp("google_spot_at", { withTimezone: true }),
});
const googleCheck = (name: string) =>
  check(name, sql`google_spot_at is null or (google_place_id is not null and lat is not null)`);

// ── Identity: shared account + split surface profiles ─────────────────────────
// profiles.id === auth.users.id. Row is created by the handle_new_user trigger
// (Task 3), so there is NO INSERT policy here.
export const profiles = pgTable(
  "profiles",
  {
    id: uuid("id").primaryKey().notNull(),
    fullName: text("full_name").notNull(),
    displayName: text("display_name"),
    avatarUrl: text("avatar_url"), // unused: a picture is one of the next two
    avatar: text("avatar"), // a key of lib/profile/avatars.ts; null = never chosen
    photoId: uuid("photo_id"), // names the files in the bucket; null = no photo
    accountType: accountType("account_type"), // null while undecided
    cityId: smallint("city_id").references(() => cities.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    // A deleted account keeps its row, without a name, so that other people's games keep
    // their organizer and players (lib/account/delete.ts).
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (t) => [
    foreignKey({
      columns: [t.id],
      foreignColumns: [authUsers.id],
      name: "profiles_id_auth_users_fk",
    }).onDelete("cascade"),
    // Out of reach like every policy here: the Data API has no privileges (migration 0021).
    pgPolicy("profiles_select", { for: "select", to: authenticatedRole, using: sql`true` }),
    pgPolicy("profiles_update", {
      for: "update",
      to: authenticatedRole,
      using: sql`(select auth.uid()) = id`,
      withCheck: sql`(select auth.uid()) = id`,
    }),
  ],
);

// One client identity per profile. Player vs organizer is a per-GAME role
// (games.organizer_id / participations.player_id), NOT a per-user type: any
// client user can both create and join games. This row only marks "this profile
// uses the client app" — it gates client writes (see the games/participations
// insert policies) and keeps the client surface distinct from venue owners.
export const clientProfiles = pgTable(
  "client_profiles",
  {
    profileId: uuid("profile_id")
      .primaryKey()
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  () => [
    // Self-only. A SELECT path is required for UPDATE to work, hence FOR ALL.
    pgPolicy("client_self", {
      for: "all",
      to: authenticatedRole,
      using: sql`(select auth.uid()) = profile_id`,
      withCheck: sql`(select auth.uid()) = profile_id`,
    }),
  ],
);

// The sports a player wants to see first. Private to the player: it only orders their own
// screens, and nobody else is shown it.
export const clientSports = pgTable(
  "client_sports",
  {
    profileId: uuid("profile_id")
      .notNull()
      .references(() => clientProfiles.profileId, { onDelete: "cascade" }),
    sportId: smallint("sport_id")
      .notNull()
      .references(() => sports.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.profileId, t.sportId] }),
    index("client_sports_sport_idx").on(t.sportId),
    pgPolicy("cs_select", {
      for: "select",
      to: authenticatedRole,
      using: sql`(select auth.uid()) = profile_id`,
    }),
  ],
).enableRLS();

// A client's declared level per sport. Advisory: nothing here gates joining a
// game — the value drives the organizer's "below required" indicator only.
export const clientSportSkills = pgTable(
  "client_sport_skills",
  {
    profileId: uuid("profile_id")
      .notNull()
      .references(() => clientProfiles.profileId, { onDelete: "cascade" }),
    sportId: smallint("sport_id")
      .notNull()
      .references(() => sports.id, { onDelete: "restrict" }),
    skillLevel: skillLevel("skill_level").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.profileId, t.sportId] }),
    index("client_sport_skills_sport_idx").on(t.sportId),
    pgPolicy("csk_select", { for: "select", to: authenticatedRole, using: sql`true` }),
    pgPolicy("csk_write", {
      for: "all",
      to: authenticatedRole,
      using: sql`(select auth.uid()) = profile_id`,
      withCheck: sql`(select auth.uid()) = profile_id`,
    }),
  ],
);

export const venueOwnerProfiles = pgTable(
  "venue_owner_profiles",
  {
    profileId: uuid("profile_id")
      .primaryKey()
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    businessName: text("business_name").notNull(),
    contactPhone: text("contact_phone").notNull(),
    contactEmail: text("contact_email"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    pgPolicy("venue_owner_self", {
      for: "all",
      to: authenticatedRole,
      using: sql`(select auth.uid()) = profile_id`,
      withCheck: sql`(select auth.uid()) = profile_id`,
    }),
  ],
);

// ── Reference: cities lookup (lookup table, not an enum, so it can grow) ───────
export const cities = pgTable(
  "cities",
  {
    id: smallint("id").primaryKey().generatedAlwaysAsIdentity(),
    key: text("key").notNull().unique(),
    name: text("name").notNull(),
    displayOrder: smallint("display_order").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    ...pointColumns(), // the centre, where a map of the city starts
  },
  () => [
    pointCheck("cities_point_check"),
    // Public reference; writes are service-role only (no write policy → denied).
    pgPolicy("cities_read", { for: "select", to: authenticatedRole, using: sql`true` }),
  ],
);

// ── Reference: sports lookup (lookup table, not an enum, so it can grow) ───────
export const sports = pgTable(
  "sports",
  {
    id: smallint("id").primaryKey().generatedAlwaysAsIdentity(),
    key: text("key").notNull().unique(),
    name: text("name").notNull(),
    displayOrder: smallint("display_order").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
  },
  () => [
    // Public reference; writes are service-role only (no write policy → denied).
    pgPolicy("sports_read", { for: "select", to: authenticatedRole, using: sql`true` }),
  ],
);

// ── Venues (defined before games: games.venue_id references it) ───────────────
export const venues = pgTable(
  "venues",
  {
    id: uuid("id").primaryKey().notNull(), // app-supplied UUIDv7 (newId)
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    cityId: smallint("city_id")
      .notNull()
      .references(() => cities.id, { onDelete: "restrict" }),
    address: text("address").notNull(),
    phone: text("phone").notNull(), // public: players call it
    priceAmount: integer("price_amount"), // whole manat, the lowest price
    priceUnit: priceUnit("price_unit"),
    description: text("description"),
    amenities: text("amenities").array().default([]).notNull(), // AMENITY_KEYS in lib/venues/types.ts
    photoId: uuid("photo_id"), // unused: a venue has several now, in the next one
    // Names the files in storage (lib/venues/photo-files.ts). In order: the first is the cover.
    photoIds: uuid("photo_ids").array().default([]).notNull(),
    ...pointColumns(), // the exact spot
    ...googleColumns(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (t) => [
    index("venues_owner_active_idx")
      .on(t.ownerId)
      .where(sql`deleted_at is null`),
    // The list's order (lib/venues/reads.ts): A to Z the way Azerbaijani sorts.
    index("venues_live_name_idx")
      .on(sql`${t.name} collate "az-x-icu"`, t.id)
      .where(sql`deleted_at is null`),
    index("venues_live_city_idx")
      .on(t.cityId)
      .where(sql`deleted_at is null`),
    check(
      "venues_price_check",
      sql`(price_amount is null) = (price_unit is null) and (price_amount is null or price_amount between 1 and 10000)`,
    ),
    pointCheck("venues_point_check"),
    googleCheck("venues_google_spot_check"),
    pgPolicy("venues_select", {
      for: "select",
      to: authenticatedRole,
      using: sql`deleted_at is null or owner_id = (select auth.uid())`,
    }),
    pgPolicy("venues_write", {
      for: "all",
      to: authenticatedRole,
      using: sql`owner_id = (select auth.uid())`,
      withCheck: sql`owner_id = (select auth.uid()) and exists (select 1 from venue_owner_profiles v where v.profile_id = (select auth.uid()))`,
    }),
  ],
);

// ── Core coordination loop ────────────────────────────────────────────────────
export const games = pgTable(
  "games",
  {
    // app-supplied: newId (UUIDv7), or the client's Idempotency-Key, any UUID
    id: uuid("id").primaryKey().notNull(),
    organizerId: uuid("organizer_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    sportId: smallint("sport_id")
      .notNull()
      .references(() => sports.id, { onDelete: "restrict" }),
    venueId: uuid("venue_id").references(() => venues.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    skillLevel: skillLevel("skill_level"), // null = all levels
    endsAt: timestamp("ends_at", { withTimezone: true }),
    cityId: smallint("city_id").references(() => cities.id, { onDelete: "set null" }),
    capacity: smallint("capacity").notNull(),
    locationText: text("location_text"), // nullable in v1 (validation later)
    ...pointColumns(), // a typed place's exact spot, or a copy of the listed venue's
    ...googleColumns(), // from the same place as the spot
    notes: text("notes"),
    status: gameStatus("status").notNull().default("open"),
    shareToken: text("share_token"), // invite/share seam
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }), // soft delete
  },
  (t) => [
    check("chk_games_capacity", sql`capacity > 0`),
    check("chk_games_ends_after_starts", sql`ends_at is null or ends_at > starts_at`),
    pointCheck("games_point_check"),
    googleCheck("games_google_spot_check"),
    index("games_sport_starts_idx").on(t.sportId, t.startsAt),
    index("games_city_starts_idx")
      .on(t.cityId, t.startsAt)
      .where(sql`deleted_at is null`),
    index("games_open_upcoming_idx")
      .on(t.startsAt)
      .where(sql`status = 'open' and deleted_at is null`),
    index("games_organizer_idx")
      .on(t.organizerId)
      .where(sql`deleted_at is null`),
    index("games_venue_idx")
      .on(t.venueId)
      .where(sql`venue_id is not null`),
    uniqueIndex("games_share_token_uq")
      .on(t.shareToken)
      .where(sql`share_token is not null`),
    pgPolicy("games_select", {
      for: "select",
      to: authenticatedRole,
      using: sql`deleted_at is null or organizer_id = (select auth.uid())`,
    }),
    pgPolicy("games_insert", {
      for: "insert",
      to: authenticatedRole,
      withCheck: sql`organizer_id = (select auth.uid()) and exists (select 1 from client_profiles c where c.profile_id = (select auth.uid()))`,
    }),
    pgPolicy("games_update", {
      for: "update",
      to: authenticatedRole,
      using: sql`organizer_id = (select auth.uid())`,
      withCheck: sql`organizer_id = (select auth.uid())`,
    }),
  ],
);

export const participations = pgTable(
  "participations",
  {
    id: uuid("id").primaryKey().notNull(), // app-supplied UUIDv7 (newId)
    gameId: uuid("game_id")
      .notNull()
      .references(() => games.id, { onDelete: "cascade" }),
    playerId: uuid("player_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    status: participationStatus("status").notNull().default("requested"),
    requestedAt: timestamp("requested_at", { withTimezone: true }).defaultNow().notNull(),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    cancelledBy: participationActor("cancelled_by"),
    note: text("note"), // the player to the organizer, sent with the request
    // the time and place this player last knew; null when they know the current ones
    changedFrom: jsonb("changed_from").$type<GameChange>(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique("uq_participation").on(t.gameId, t.playerId), // one request per player
    check(
      "chk_participations_cancelled_by",
      sql`(status = 'cancelled') = (cancelled_by is not null)`,
    ),
    check("chk_participations_note", sql`char_length(note) between 1 and 200`),
    index("participations_game_status_idx").on(t.gameId, t.status),
    index("participations_player_idx").on(t.playerId),
    pgPolicy("part_select", {
      for: "select",
      to: authenticatedRole,
      using: sql`player_id = (select auth.uid()) or exists (select 1 from games g where g.id = game_id and g.organizer_id = (select auth.uid()))`,
    }),
    pgPolicy("part_insert", {
      for: "insert",
      to: authenticatedRole,
      withCheck: sql`player_id = (select auth.uid()) and exists (select 1 from client_profiles c where c.profile_id = (select auth.uid())) and exists (select 1 from games g where g.id = game_id and g.status = 'open' and g.deleted_at is null)`,
    }),
    pgPolicy("part_update", {
      for: "update",
      to: authenticatedRole,
      using: sql`player_id = (select auth.uid()) or exists (select 1 from games g where g.id = game_id and g.organizer_id = (select auth.uid()))`,
      withCheck: sql`player_id = (select auth.uid()) or exists (select 1 from games g where g.id = game_id and g.organizer_id = (select auth.uid()))`,
    }),
  ],
);

export const venueSports = pgTable(
  "venue_sports",
  {
    venueId: uuid("venue_id")
      .notNull()
      .references(() => venues.id, { onDelete: "cascade" }),
    sportId: smallint("sport_id")
      .notNull()
      .references(() => sports.id, { onDelete: "restrict" }),
  },
  (t) => [
    primaryKey({ columns: [t.venueId, t.sportId] }),
    index("venue_sports_sport_idx").on(t.sportId),
    pgPolicy("vsports_read", { for: "select", to: authenticatedRole, using: sql`true` }),
    pgPolicy("vsports_write", {
      for: "all",
      to: authenticatedRole,
      using: sql`exists (select 1 from venues v where v.id = venue_id and v.owner_id = (select auth.uid()))`,
      withCheck: sql`exists (select 1 from venues v where v.id = venue_id and v.owner_id = (select auth.uid()))`,
    }),
  ],
);

// ── Game chat (chat design, 2026-12-24) ──────────────────────────────────────
// The three tables have RLS on and no policy, and migration 0016 revokes every grant: the
// Data API sees nothing of a chat. Only lib/chat decides who may read it.

// One row per chat. Raising last_change locks the row, so the changes of one chat commit in
// the order of their numbers, and "everything after number N" never misses one.
export const gameChats = pgTable("game_chats", {
  gameId: uuid("game_id")
    .primaryKey()
    .references(() => games.id, { onDelete: "cascade" }),
  lastChange: integer("last_change").notNull(),
}).enableRLS();

export const gameMessages = pgTable(
  "game_messages",
  {
    id: uuid("id").primaryKey().notNull(), // the sender's Idempotency-Key, or newId
    gameId: uuid("game_id")
      .notNull()
      .references(() => games.id, { onDelete: "cascade" }),
    authorId: uuid("author_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    body: text("body").notNull(), // kept after a removal, for reports; never served again
    seq: integer("seq").notNull(), // its place in the chat: the change that added it
    change: integer("change").notNull(), // the last change to it: added or removed
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    removedAt: timestamp("removed_at", { withTimezone: true }),
    removedBy: messageRemover("removed_by"),
  },
  (t) => [
    check("game_messages_body_check", sql`char_length(body) between 1 and 1000`),
    check("game_messages_removed_check", sql`(removed_at is null) = (removed_by is null)`),
    uniqueIndex("game_messages_seq_uq").on(t.gameId, t.seq),
    uniqueIndex("game_messages_change_uq").on(t.gameId, t.change),
    index("game_messages_author_idx").on(t.authorId),
  ],
).enableRLS();

// How far each person has read, for the unread count.
export const gameChatReads = pgTable(
  "game_chat_reads",
  {
    gameId: uuid("game_id")
      .notNull()
      .references(() => games.id, { onDelete: "cascade" }),
    profileId: uuid("profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    lastSeq: integer("last_seq").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.gameId, t.profileId] }),
    index("game_chat_reads_profile_idx").on(t.profileId),
  ],
).enableRLS();

// ── Notifications ─────────────────────────────────────────────────────────────
// One line in a player's list about something that happened in a game. Written only by
// lib/notifications. The words are not stored: they are made from `kind` and the game as it
// is now. No policy: the Data API gets nothing, the app reads as the owner.
export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().notNull(),
    profileId: uuid("profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(), // NOTIFICATION_KINDS in lib/notifications/types.ts
    gameId: uuid("game_id")
      .notNull()
      .references(() => games.id, { onDelete: "cascade" }),
    // who did it, null when nobody did (a reminder) or the account is gone
    actorId: uuid("actor_id").references(() => profiles.id, { onDelete: "set null" }),
    key: text("key").notNull(), // what it is about: the same thing again refreshes the row
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    readAt: timestamp("read_at", { withTimezone: true }),
    pushedAt: timestamp("pushed_at", { withTimezone: true }), // handed to the phones, or none to hand to
  },
  (t) => [
    unique("uq_notification").on(t.profileId, t.key),
    index("notifications_list_idx").on(t.profileId, t.createdAt),
    index("notifications_unread_idx")
      .on(t.profileId)
      .where(sql`read_at is null`),
    index("notifications_unpushed_idx")
      .on(t.createdAt)
      .where(sql`pushed_at is null`),
    index("notifications_game_idx").on(t.gameId),
    index("notifications_actor_idx")
      .on(t.actorId)
      .where(sql`actor_id is not null`),
  ],
).enableRLS();

// A browser that asked for notifications on the phone. The endpoint is a secret address:
// whoever has it and the server's key can send to that phone.
export const pushSubscriptions = pgTable(
  "push_subscriptions",
  {
    endpoint: text("endpoint").primaryKey().notNull(),
    profileId: uuid("profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    p256dh: text("p256dh").notNull(),
    auth: text("auth").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("push_subscriptions_profile_idx").on(t.profileId, t.createdAt)],
).enableRLS();

// The key pair this server signs its pushes with (VAPID). It makes its own on first use, so
// no environment needs one set up. One row.
export const pushKeys = pgTable(
  "push_keys",
  {
    id: smallint("id").primaryKey().notNull().default(1),
    publicKey: text("public_key").notNull(),
    privateKey: text("private_key").notNull(),
    subject: text("subject").notNull(), // the app's own address, which push services ask for
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  () => [check("chk_push_keys_one_row", sql`id = 1`)],
).enableRLS();

// ── Safety ────────────────────────────────────────────────────────────────────
// Who blocked whom. It works in both directions (lib/safety/blocked.ts), but only the one
// who blocked can see or undo it.
export const blocks = pgTable(
  "blocks",
  {
    blockerId: uuid("blocker_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    blockedId: uuid("blocked_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.blockerId, t.blockedId] }),
    check("chk_blocks_not_self", sql`blocker_id <> blocked_id`),
    index("blocks_blocked_idx").on(t.blockedId),
    pgPolicy("blocks_select", {
      for: "select",
      to: authenticatedRole,
      using: sql`(select auth.uid()) = blocker_id`,
    }),
  ],
).enableRLS();

// Reports about a person, for SQUAD to read in the database. No policy: no app user can
// read any, not even their own.
export const reports = pgTable(
  "reports",
  {
    id: uuid("id").primaryKey().notNull(), // app-supplied UUIDv7 (newId)
    reporterId: uuid("reporter_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    reportedId: uuid("reported_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    // where it happened, if it was in a game
    gameId: uuid("game_id").references(() => games.id, { onDelete: "set null" }),
    // a reported message, and its text as it was: the message itself can be removed
    messageId: uuid("message_id"),
    messageText: text("message_text"),
    reason: reportReason("reason").notNull(),
    details: text("details"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    check("chk_reports_not_self", sql`reporter_id <> reported_id`),
    check("chk_reports_message", sql`(message_id is null) = (message_text is null)`),
    index("reports_reported_idx").on(t.reportedId, t.createdAt),
    index("reports_reporter_idx").on(t.reporterId),
    index("reports_game_idx")
      .on(t.gameId)
      .where(sql`game_id is not null`),
  ],
).enableRLS();

// How often something was tried (lib/auth/limits.ts). The key is a hash, never an email.
// Server only: no policy.
export const attemptLimits = pgTable(
  "attempt_limits",
  {
    key: text("key").primaryKey().notNull(),
    tries: integer("tries").notNull(),
    resetsAt: timestamp("resets_at", { withTimezone: true }).notNull(),
  },
  (t) => [index("attempt_limits_resets_idx").on(t.resetsAt)],
).enableRLS();
