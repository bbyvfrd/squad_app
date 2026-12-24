// src/lib/booking/client.test.ts
import { afterEach, describe, expect, it, vi } from "vitest";
import { attemptWrite, BookingClientError, bookingClient, newIdempotencyKey } from "./client";

function mockFetch(status: number, body: unknown) {
  const fn = vi.fn().mockResolvedValue(
    new Response(JSON.stringify(body), {
      status,
      headers: { "content-type": "application/json" },
    }),
  );
  vi.stubGlobal("fetch", fn);
  return fn;
}

afterEach(() => vi.unstubAllGlobals());

describe("bookingClient", () => {
  it("posts a new game with the CSRF header and returns its id", async () => {
    const fetch = mockFetch(201, { game: { id: "g1" } });
    await expect(
      bookingClient.createGame({
        sport: "football",
        title: "T",
        startsAt: "2026-06-02T15:30:00.000Z",
        capacity: 4,
      }),
    ).resolves.toEqual({ id: "g1", replayed: false });
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe("/api/v1/games");
    expect(init).toMatchObject({
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json", "x-squad-csrf": "1" },
    });
  });
  const NEW_GAME = {
    sport: "football" as const,
    title: "T",
    startsAt: "2026-06-02T15:30:00.000Z",
    capacity: 4,
  };
  it("sends the idempotency key and reports a replay", async () => {
    const fetch = mockFetch(200, { game: { id: "g1" } });
    await expect(bookingClient.createGame(NEW_GAME, "key-1")).resolves.toEqual({
      id: "g1",
      replayed: true,
    });
    expect(fetch.mock.calls[0][1].headers).toMatchObject({ "idempotency-key": "key-1" });
  });
  it("sends no idempotency header without a key", async () => {
    const fetch = mockFetch(201, { game: { id: "g1" } });
    await bookingClient.createGame(NEW_GAME);
    expect(fetch.mock.calls[0][1].headers).not.toHaveProperty("idempotency-key");
  });
  it("makes UUIDv7 keys without crypto.randomUUID, which plain http lacks", () => {
    vi.stubGlobal("crypto", { getRandomValues: crypto.getRandomValues.bind(crypto) });
    const key = newIdempotencyKey();
    expect(key).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(newIdempotencyKey()).not.toBe(key);
  });
  it("uses the right verb and path for each action", async () => {
    const fetch = mockFetch(200, {
      participation: { id: "p1", status: "approved", cancelledBy: null },
    });
    await bookingClient.act("p1", "approve");
    expect(fetch.mock.calls[0][0]).toBe("/api/v1/participations/p1");
    expect(fetch.mock.calls[0][1]).toMatchObject({
      method: "PATCH",
      body: JSON.stringify({ action: "approve" }),
    });
  });
  it("sends a note only when there is one", async () => {
    const bodyFor = async (note: string) => {
      const fetch = mockFetch(201, { participation: { id: "p1", status: "requested" } });
      await bookingClient.requestSpot("g1", note);
      return (fetch.mock.calls[0][1] as RequestInit).body;
    };
    expect(await bodyFor("I play in goal")).toBe(JSON.stringify({ note: "I play in goal" }));
    expect(await bodyFor("  ")).toBe("{}");
  });
  it("throws the server's code and message", async () => {
    mockFetch(409, { error: { code: "GAME_FULL", message: "This game is full." } });
    await expect(bookingClient.requestSpot("g1")).rejects.toMatchObject({
      code: "GAME_FULL",
      status: 409,
      message: "This game is full.",
    });
  });
  it("falls back to UNEXPECTED when the body is not JSON", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("oops", { status: 502 })));
    const err = await bookingClient.cancelGame("g1").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(BookingClientError);
    expect((err as BookingClientError).code).toBe("UNEXPECTED");
    expect((err as BookingClientError).message).toBe("Something went wrong. Try again.");
  });
});

// Refreshing a page while offline turns into a hard navigation, so only an answer
// from the server (success or an error envelope) asks for one.
describe("attemptWrite", () => {
  it("asks for a refresh after a successful write", async () => {
    await expect(attemptWrite(async () => {})).resolves.toEqual({ error: null, refresh: true });
  });
  it("asks for a refresh when the server refused", async () => {
    const write = () => Promise.reject(new BookingClientError("GAME_FULL", 409, "Full."));
    await expect(attemptWrite(write)).resolves.toEqual({ error: "Full.", refresh: true });
  });
  it("does not ask for one when the server never answered", async () => {
    const write = () => Promise.reject(new TypeError("Failed to fetch"));
    await expect(attemptWrite(write)).resolves.toEqual({
      error: "Something went wrong. Try again.",
      refresh: false,
    });
  });
});

// A captive portal answers 200 with its own page: that is not our server.
describe("a success status without our JSON body", () => {
  const writes: [string, () => Promise<unknown>][] = [
    [
      "createGame",
      () =>
        bookingClient.createGame({
          sport: "football",
          title: "T",
          startsAt: "2026-06-02T15:30:00.000Z",
          capacity: 4,
        }),
    ],
    ["cancelGame", () => bookingClient.cancelGame("g1")],
    ["requestSpot", () => bookingClient.requestSpot("g1")],
    ["act", () => bookingClient.act("p1", "approve")],
    ["setSportSkill", () => bookingClient.setSportSkill("football", "amateur")],
  ];
  const bodies = ["<html>Sign in to Wi-Fi</html>", "{}", "null", '{"ok":true}'];

  it.each(writes)("%s fails as if the server never answered", async (_, write) => {
    for (const body of bodies) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(body, { status: 200 })));
      await expect(attemptWrite(write), body).resolves.toEqual({
        error: "Something went wrong. Try again.",
        refresh: false,
      });
    }
  });
  it.each([
    ["cancelGame", { game: { id: "g1", status: "cancelled" } }, writes[1][1]],
    ["setSportSkill", { skill: { sport: "football", level: "amateur" } }, writes[4][1]],
  ])("%s accepts what its route returns", async (_, body, write) => {
    mockFetch(200, body);
    await expect(attemptWrite(write)).resolves.toEqual({ error: null, refresh: true });
  });
});
