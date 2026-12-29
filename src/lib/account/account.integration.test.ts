import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { and, eq } from "drizzle-orm";

vi.mock("server-only", () => ({}));
// The session cookies of one browser.
const jar = vi.hoisted(() => new Map<string, string>());
vi.mock("next/headers", () => ({
  cookies: async () => ({
    has: (name: string) => jar.has(name),
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)! } : undefined),
    getAll: () => [...jar].map(([name, value]) => ({ name, value })),
    set: (name: string, value: string, options?: { maxAge?: number }) =>
      options?.maxAge === 0 ? jar.delete(name) : jar.set(name, value),
    delete: (name: string) => jar.delete(name),
  }),
  headers: async () => new Headers({ "x-forwarded-for": "203.0.113.7" }),
}));

import { getAccountAdmin, getAuthProvider } from "@/lib/auth";
import { getAccountType } from "@/lib/auth/account";
import { ensureClientProfile } from "@/lib/auth/bootstrap";
import { getCurrentUser } from "@/lib/auth/session";
import { createServerSideClient } from "@/lib/auth/supabase";
import { checkResetCodeWeb, resetPasswordWeb, signInWeb } from "@/lib/auth/web-session";
import { createUser, gameInput, hoursFromNow } from "@/lib/booking/booking.fixtures";
import { createGame } from "@/lib/booking/games";
import { actOnParticipation, requestSpot } from "@/lib/booking/participations";
import { getGameDetail, getGameInvite } from "@/lib/booking/reads";
import { messageForReport, readChat } from "@/lib/chat/reads";
import { markRead, sendMessage } from "@/lib/chat/writes";
import { config } from "@/lib/config";
import { client, db } from "@/lib/db/client";
import { newId } from "@/lib/db/id";
import {
  blocks,
  clientProfiles,
  gameChatReads,
  games,
  notifications,
  participations,
  profiles,
  pushSubscriptions,
  reports,
  venues,
} from "@/lib/db/schema";
import { saveSubscription } from "@/lib/notifications/subscriptions";
import { reportPlayer } from "@/lib/safety/writes";
import { createVenue, createVenueProfile } from "@/lib/venues/writes";
import { venueInput } from "@/lib/venues/venues.fixtures";
import { canSignIn, codeFor, mailTo, PASSWORD, signUp, someEmail } from "./account.fixtures";
import { changePassword, finishEmailChange, startEmailChange } from "./changes";
import { deleteAccount } from "./delete";

beforeEach(() => jar.clear());
afterAll(async () => {
  await client.end();
});

const signIn = (email: string, password = PASSWORD) =>
  signInWeb({ email, password, remember: true });

describe("a forgotten password", () => {
  it("is replaced with the emailed code, signs in here and signs out elsewhere", async () => {
    const { id, email } = await signUp();
    await signIn(email);
    const elsewhere = new Map(jar);
    jar.clear();

    await (await getAuthProvider()).sendPasswordReset(email);
    const code = await codeFor(email);
    await checkResetCodeWeb({ email, code });
    expect(await getCurrentUser()).toBeNull(); // not before there is a new password
    await expect(resetPasswordWeb("weak")).rejects.toMatchObject({ code: "WEAK_PASSWORD" });
    const reset = new Map(jar);
    await expect(resetPasswordWeb("password2")).resolves.toEqual({ id, email });
    expect((await getCurrentUser())?.id).toBe(id);
    expect(await canSignIn(email, PASSWORD)).toBe(false);
    expect(await canSignIn(email, "password2")).toBe(true);

    const [session] = await client`
      select count(*)::int as n from auth.sessions where user_id = ${id}`;
    expect(elsewhere.size).toBeGreaterThan(0);
    expect(session!.n).toBeLessThanOrEqual(2); // this browser's, and canSignIn's
    // the code works once, and trying it again, as a second tap does, signs nobody out
    await expect(checkResetCodeWeb({ email, code })).rejects.toMatchObject({
      code: "INVALID_CODE",
    });
    await expect(resetPasswordWeb("password3")).rejects.toMatchObject({ code: "RESET_EXPIRED" });
    expect((await getCurrentUser())?.id).toBe(id);
    // a second tap on Save password, sent with the first
    jar.set("squad-reset", reset.get("squad-reset")!);
    await expect(resetPasswordWeb("password2")).resolves.toEqual({ id, email });
    expect((await getCurrentUser())?.id).toBe(id);
  });

  it("signs in over another account that was here", async () => {
    const { id, email } = await signUp();
    await signIn((await signUp()).email);
    await (await getAuthProvider()).sendPasswordReset(email);
    await checkResetCodeWeb({ email, code: await codeFor(email) });
    await resetPasswordWeb("password2");
    expect((await getCurrentUser())?.id).toBe(id);
  });

  it("may be the same password again", async () => {
    const { email } = await signUp();
    await (await getAuthProvider()).sendPasswordReset(email);
    await checkResetCodeWeb({ email, code: await codeFor(email) });
    await resetPasswordWeb(PASSWORD);
    expect(await getCurrentUser()).toMatchObject({ email });
  });

  it("stays as it is with a wrong code, and signs nobody in", async () => {
    const { email } = await signUp();
    await (await getAuthProvider()).sendPasswordReset(email);
    const code = (await codeFor(email)) === "000000" ? "000001" : "000000";
    await expect(checkResetCodeWeb({ email, code })).rejects.toMatchObject({
      code: "INVALID_CODE",
      status: 400,
    });
    await expect(resetPasswordWeb("password2")).rejects.toMatchObject({ code: "RESET_EXPIRED" });
    expect(await getCurrentUser()).toBeNull();
    expect(await canSignIn(email, PASSWORD)).toBe(true);
  });
});

describe("the session of someone who signed in with their password", () => {
  it("can't stand in for a code", async () => {
    const { email } = await signUp();
    const { data } = await createServerSideClient(config.supabaseUrl, {
      key: config.supabasePublishableKey,
      headers: {},
    }).auth.signInWithPassword({ email, password: PASSWORD });
    jar.set("squad-reset", data.session!.refresh_token);
    await expect(resetPasswordWeb("password2")).rejects.toMatchObject({ code: "RESET_EXPIRED" });
    expect(await canSignIn(email, PASSWORD)).toBe(true);
  });
});

describe("changing the password", () => {
  it("needs the current one, and keeps only this browser signed in", async () => {
    const user = await signUp();
    await signIn(user.email); // another device
    jar.clear();
    await signIn(user.email);
    const change = (currentPassword: string) =>
      changePassword(user, { currentPassword, newPassword: "password2" }, "web");

    await expect(change("not it")).rejects.toMatchObject({ code: "WRONG_PASSWORD", status: 403 });
    const devices = () =>
      db.select().from(pushSubscriptions).where(eq(pushSubscriptions.profileId, user.id));
    await saveSubscription(user.id, {
      endpoint: `https://push.example.com/${user.id}`,
      p256dh: "key",
      auth: "auth",
    });
    await expect(change("nor this")).rejects.toMatchObject({ code: "WRONG_PASSWORD" });
    expect(await devices()).toHaveLength(1);
    await change(PASSWORD);
    expect(await devices()).toEqual([]); // signed out, so no more notifications either
    expect(await getCurrentUser()).toMatchObject({ id: user.id });
    const [left] = await client`
      select count(*)::int as n from auth.sessions where user_id = ${user.id}`;
    expect(left!.n).toBe(1);
    expect(await canSignIn(user.email, "password2")).toBe(true);
    expect((await mailTo(user.email)).map((m) => m.subject)).toContain(
      "Your SQUAD password was changed",
    );
  });

  it("works for a native client, which has no cookies", async () => {
    const user = await signUp();
    const input = { currentPassword: PASSWORD, newPassword: "password2" };
    await changePassword(user, input, "native");
    expect(jar.size).toBe(0);
    expect(await canSignIn(user.email, "password2")).toBe(true);
  });

  it("stops someone who keeps guessing, even with the right one", async () => {
    const user = await signUp();
    const guess = (currentPassword: string) =>
      changePassword(user, { currentPassword, newPassword: "password2" }, "native");
    for (let i = 0; i < 10; i++) {
      await expect(guess("wrong guess")).rejects.toMatchObject({ code: "WRONG_PASSWORD" });
    }
    await expect(guess(PASSWORD)).rejects.toMatchObject({ code: "RATE_LIMITED", status: 429 });
  });
});

describe("changing the email", () => {
  it("happens with the code sent to the new address, and tells the old one", async () => {
    const user = await signUp();
    const email = someEmail();
    await signIn(user.email);
    await startEmailChange(user, { email, password: PASSWORD });
    expect(await canSignIn(user.email, PASSWORD)).toBe(true); // nothing changed yet

    const code = await codeFor(email);
    await finishEmailChange(user, { email, code }, "web");
    expect(await getCurrentUser()).toEqual({ id: user.id, email });
    expect(await canSignIn(email, PASSWORD)).toBe(true);
    expect(await canSignIn(user.email, PASSWORD)).toBe(false);
    expect((await mailTo(user.email)).map((m) => m.subject)).toEqual([
      "Your SQUAD email was changed",
    ]);
  });

  it("refuses a wrong password, a taken address and the same one", async () => {
    const user = await signUp();
    const other = await signUp();
    const start = (email: string, password = PASSWORD) =>
      startEmailChange(user, { email, password });
    await expect(start(someEmail(), "not it")).rejects.toMatchObject({ code: "WRONG_PASSWORD" });
    await expect(start(other.email)).rejects.toMatchObject({ code: "EMAIL_TAKEN" });
    await expect(start(user.email.toUpperCase())).rejects.toMatchObject({ code: "SAME_EMAIL" });
  });
});

describe("deleting an account", () => {
  it("changes nothing with a wrong password", async () => {
    const user = await signUp("Stays Here");
    await expect(deleteAccount(user, "not it")).rejects.toMatchObject({ code: "WRONG_PASSWORD" });
    expect(await getAccountType(user.id)).toBeNull();
    expect(await canSignIn(user.email, PASSWORD)).toBe(true);
  });

  it("cancels what the player hosts, frees their spots and keeps past games without a name", async () => {
    const user = await signUp("Going Away");
    const friend = await createUser("Friend");
    const hosted = await createGame(user.id, gameInput({ notes: "Call me: 050 123 45 67" }));
    const spot = await requestSpot(friend, hosted.id);
    await actOnParticipation(user.id, spot.id, "approve");

    const theirs = await createGame(friend, gameInput());
    const mine = await requestSpot(user.id, theirs.id, undefined, "Call me: 050 123 45 67");
    await actOnParticipation(friend, mine.id, "approve");

    const earlier = new Date(Date.now() - 72 * 3_600_000);
    const past = await createGame(
      user.id,
      gameInput({ startsAt: hoursFromNow(-48) }),
      undefined,
      earlier,
    );
    await db.insert(blocks).values({ blockerId: user.id, blockedId: friend });

    await deleteAccount(user, PASSWORD);

    expect(await getGameDetail(friend, hosted.id)).toMatchObject({
      status: "cancelled",
      notes: null,
      organizer: { name: "Deleted account" },
      viewer: { status: "approved" },
    });
    const [left] = await db.select().from(participations).where(eq(participations.id, mine.id));
    expect(left).toMatchObject({ status: "cancelled", note: null });
    const after = await getGameDetail(friend, theirs.id);
    expect(after.roster.map((p) => p.name)).toEqual(["Friend"]);
    expect(await getGameInvite(past.id)).toMatchObject({
      status: "open",
      organizerFirstName: "Deleted account",
    });
    const [gone] = await db.select().from(profiles).where(eq(profiles.id, user.id));
    expect(gone).toMatchObject({ fullName: "Deleted account", displayName: null, cityId: null });
    expect(gone!.deletedAt).not.toBeNull();
    expect(
      await db.select().from(clientProfiles).where(eq(clientProfiles.profileId, user.id)),
    ).toEqual([]);
    expect(await db.select().from(blocks).where(eq(blocks.blockerId, user.id))).toEqual([]);
  });

  it("takes their messages, notifications and phone with it, and keeps what was reported", async () => {
    const user = await signUp("Going Away");
    const friend = await createUser("Friend");
    const { id: gameId } = await createGame(friend, gameInput());
    const spot = await requestSpot(user.id, gameId);
    await actOnParticipation(friend, spot.id, "approve");
    await saveSubscription(user.id, {
      endpoint: `https://push.example.com/${user.id}`,
      p256dh: "key",
      auth: "auth",
    });
    const { message } = await sendMessage(user.id, gameId, "My number is 050 123 45 67");
    await sendMessage(friend, gameId, "Thanks");
    await markRead(user.id, gameId, message.seq);
    const reported = await messageForReport(friend, message.id);
    const report = await reportPlayer(
      friend,
      { playerId: user.id, reason: "spam", details: null },
      reported,
    );

    await deleteAccount(user, PASSWORD);

    expect((await readChat(friend, gameId)).messages.map((m) => m.body)).toEqual(["Thanks"]);
    const left = await Promise.all(
      [gameChatReads, notifications, pushSubscriptions].map((t) =>
        db.select({ id: t.profileId }).from(t).where(eq(t.profileId, user.id)),
      ),
    );
    expect(left.flat()).toEqual([]);
    const [kept] = await db.select().from(reports).where(eq(reports.id, report.id));
    expect(kept.messageText).toBe("My number is 050 123 45 67");
  });

  it("leaves no way in and nothing personal behind, and frees the email", async () => {
    const user = await signUp("Going Away");
    const { token } = await (await getAuthProvider()).signIn(user.email, PASSWORD);
    await deleteAccount(user, PASSWORD);

    expect(await canSignIn(user.email, PASSWORD)).toBe(false);
    // a token made before it still verifies, but opens nothing
    expect(await (await getAuthProvider()).verify(token)).toMatchObject({ id: user.id });
    const over = { code: "UNAUTHORIZED", status: 401 };
    await expect(ensureClientProfile(user.id)).rejects.toMatchObject(over);
    await expect(createGame(user.id, gameInput())).rejects.toMatchObject(over);
    await expect(sendMessage(user.id, newId(), "Still here")).rejects.toMatchObject(over);

    const [row] = await client`
      select to_jsonb(u) as account,
             (select jsonb_agg(i) from auth.identities i where i.user_id = u.id) as identities
      from auth.users u where id = ${user.id}`;
    const kept = JSON.stringify(row);
    expect(kept).not.toContain(user.email);
    expect(kept).not.toContain("Going Away");

    const again = await signUp("Back Again", user.email);
    expect(again.id).not.toBe(user.id);
  });

  it("takes a venue account's listings down with its phone numbers", async () => {
    const user = await signUp("Owner");
    await createVenueProfile(user.id, { businessName: "Arena", contactPhone: "+994501234567" });
    const { id } = await createVenue(user.id, venueInput());
    await deleteAccount(user, PASSWORD);
    const [venue] = await db.select().from(venues).where(eq(venues.id, id));
    expect(venue).toMatchObject({ phone: "", description: null });
    expect(venue!.deletedAt).not.toBeNull();
  });

  it("can be tried again when closing the sign-in fails, with the name still there", async () => {
    const user = await signUp("Not Yet");
    const { id } = await createGame(user.id, gameInput());
    const admin = getAccountAdmin();
    const close = vi
      .spyOn(Object.getPrototypeOf(admin) as typeof admin, "closeAccount")
      .mockRejectedValueOnce(new Error("Supabase is down"));
    await expect(deleteAccount(user, PASSWORD)).rejects.toThrow("Supabase is down");
    const [still] = await db.select().from(profiles).where(eq(profiles.id, user.id));
    expect(still).toMatchObject({ fullName: "Not Yet", deletedAt: null });

    await deleteAccount(user, PASSWORD);
    close.mockRestore();
    expect(await canSignIn(user.email, PASSWORD)).toBe(false);
    const [game] = await db.select().from(games).where(eq(games.id, id));
    expect(game!.status).toBe("cancelled");
    const own = and(eq(participations.gameId, id), eq(participations.playerId, user.id));
    expect(await db.$count(participations, own)).toBe(1);
  });
});
