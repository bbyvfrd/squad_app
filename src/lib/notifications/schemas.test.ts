import { describe, expect, it } from "vitest";
import { seenSchema, subscriptionSchema } from "./schemas";

const keys = { p256dh: "B".repeat(87), auth: "a".repeat(22) };
const accepts = (endpoint: string) => subscriptionSchema.safeParse({ endpoint, keys }).success;

describe("a push subscription", () => {
  it.each([
    "https://fcm.googleapis.com/fcm/send/abc:def",
    "https://updates.push.services.mozilla.com/wpush/v2/abc",
    "https://web.push.apple.com/abc",
    "https://wns2-by3p.notify.windows.com/w/?token=abc",
  ])("is taken from a browser's push service: %s", (endpoint) => {
    expect(accepts(endpoint)).toBe(true);
  });

  // The server sends to it, so it must not be made to call anything else.
  it.each([
    "http://fcm.googleapis.com/fcm/send/abc",
    "https://fcm.googleapis.com:8443/fcm/send/abc",
    "https://fcm.googleapis.com.example.com/abc",
    "https://user@fcm.googleapis.com/abc",
    "https://evil-push.apple.com.example.com/abc",
    "https://push.apple.com@example.com/abc",
    "https://169.254.169.254/latest/meta-data",
    "https://localhost/abc",
    "file:///etc/passwd",
    "not a url",
    `https://fcm.googleapis.com/${"a".repeat(1000)}`,
  ])("is refused from anywhere else: %s", (endpoint) => {
    expect(accepts(endpoint)).toBe(false);
  });

  it("keeps the two keys and drops the rest", () => {
    const endpoint = "https://web.push.apple.com/abc";
    const sent = { endpoint, expirationTime: null, keys: { ...keys, other: "x" }, id: "u2" };
    expect(subscriptionSchema.parse(sent)).toEqual({ endpoint, ...keys });
    for (const bad of [{}, { ...keys, auth: "no spaces here" }, { p256dh: keys.p256dh }]) {
      expect(subscriptionSchema.safeParse({ endpoint, keys: bad }).success).toBe(false);
    }
  });
});

describe("what was seen", () => {
  const id = "0197a000-0000-7000-8000-000000000001";
  it("is one notification or the list up to a moment, and not both", () => {
    expect(seenSchema.parse({ id })).toEqual({ id });
    const upTo = "2026-12-24T12:00:00.123Z";
    expect(seenSchema.parse({ upTo })).toEqual({ upTo: new Date(upTo) });
    for (const bad of [{}, { id, upTo }, { id: "1" }, { upTo: "today" }, null]) {
      expect(seenSchema.safeParse(bad).success).toBe(false);
    }
  });
});
