import { describe, expect, it } from "vitest";
import type { Viewer } from "@/lib/booking/types";
import { inChat, isClosed } from "./rules";
import { readChatQuerySchema, sendMessageSchema } from "./schemas";
import { MESSAGE_MAX } from "./types";

it("lets in the organizer and confirmed players", () => {
  const viewer = (role: Viewer["role"], status: Viewer["status"]) => ({
    viewer: { role, status, participationId: null, cancelledBy: null, change: null },
  });
  expect(inChat(viewer("organizer", "approved"))).toBe(true);
  expect(inChat(viewer("player", "approved"))).toBe(true);
  for (const status of [null, "requested", "declined", "cancelled"] as const) {
    expect(inChat(viewer("player", status))).toBe(false);
  }
});

it("closes a day after the end, or after the start without one", () => {
  const startsAt = new Date("2026-06-02T15:00:00Z");
  const endsAt = new Date("2026-06-02T17:00:00Z");
  expect(isClosed({ startsAt, endsAt }, new Date("2026-06-03T16:59:59Z"))).toBe(false);
  expect(isClosed({ startsAt, endsAt }, new Date("2026-06-03T17:00:00Z"))).toBe(true);
  expect(isClosed({ startsAt, endsAt: null }, new Date("2026-06-03T15:00:00Z"))).toBe(true);
});

describe("what the API takes", () => {
  const body = (text: unknown) => sendMessageSchema.safeParse({ body: text });
  it("is a message with words in it, up to the limit", () => {
    expect(body("  Hi \n there ").data).toEqual({ body: "Hi \n there" });
    expect(body("a".repeat(MESSAGE_MAX)).success).toBe(true);
    for (const bad of ["", " \n ", "a".repeat(MESSAGE_MAX + 1), "a\u0000b", 5, null]) {
      expect(body(bad).success, JSON.stringify(bad)?.slice(0, 20)).toBe(false);
    }
  });
  it("is one place to read from, as a number Postgres can hold", () => {
    const query = (q: object) => readChatQuerySchema.safeParse(q);
    expect(query({}).data).toEqual({});
    expect(query({ since: "0" }).data).toEqual({ since: 0 });
    expect(query({ before: "12" }).data).toEqual({ before: 12 });
    for (const bad of [{ since: "-1" }, { since: "x" }, { before: "9999999999" }, { since: "" }]) {
      expect(query(bad).success, JSON.stringify(bad)).toBe(false);
    }
    expect(query({ since: "1", before: "2" }).success).toBe(false);
  });
});
