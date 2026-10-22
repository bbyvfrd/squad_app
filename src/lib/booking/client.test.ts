// src/lib/booking/client.test.ts
import { afterEach, describe, expect, it, vi } from "vitest";
import { BookingClientError, bookingClient } from "./client";

function mockFetch(status: number, body: unknown) {
  const fn = vi
    .fn()
    .mockResolvedValue(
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
    ).resolves.toEqual({ id: "g1" });
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe("/api/v1/games");
    expect(init).toMatchObject({
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json", "x-squad-csrf": "1" },
    });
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
