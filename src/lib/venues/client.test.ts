// src/lib/venues/client.test.ts
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiClientError } from "@/lib/api/client";
import { venuesClient } from "./client";

function answer(res: Response) {
  const fn = vi.fn().mockResolvedValue(res);
  vi.stubGlobal("fetch", fn);
  return fn;
}
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });

afterEach(() => vi.unstubAllGlobals());

describe("venuesClient.list", () => {
  it("asks for the venues of a sport and a search, with the session cookie", async () => {
    const page = { items: [], nextCursor: null };
    const fetch = answer(json(200, page));
    const signal = new AbortController().signal;
    await expect(venuesClient.list({ sport: "football", q: "sah" }, signal)).resolves.toEqual(page);
    expect(fetch).toHaveBeenCalledWith("/api/v1/venues?sport=football&q=sah", {
      credentials: "same-origin",
      signal,
    });
  });
  it("leaves out what is not set", async () => {
    const fetch = answer(json(200, { items: [], nextCursor: null }));
    await venuesClient.list({ q: "" });
    expect(fetch.mock.calls[0]![0]).toBe("/api/v1/venues");
  });
  it("throws our error envelope", async () => {
    answer(json(400, { error: { code: "INVALID_INPUT", message: "Check your details." } }));
    const err = await venuesClient.list({}).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiClientError);
    expect(err).toMatchObject({ code: "INVALID_INPUT", status: 400 });
  });
  it("rejects when items is not a list", async () => {
    answer(new Response("<html>Sign in to the wifi</html>", { status: 200 }));
    await expect(venuesClient.list({})).rejects.toThrow("Unexpected response");
    answer(json(200, { items: {} }));
    await expect(venuesClient.list({})).rejects.toThrow("Unexpected response");
  });
});

describe("venuesClient.createProfile", () => {
  const body = { businessName: "Sahil Sports", contactPhone: "+994005550101" };
  it.each([201, 200])("posts the details and accepts %i", async (status) => {
    const fetch = answer(json(status, { venueProfile: body }));
    await expect(venuesClient.createProfile(body)).resolves.toBeUndefined();
    const [path, init] = fetch.mock.calls[0]!;
    expect(path).toBe("/api/v1/me/venue-profile");
    expect(init).toMatchObject({ method: "POST", headers: { "x-squad-csrf": "1" } });
    expect(JSON.parse(init.body)).toEqual(body);
  });
  it("throws our error envelope", async () => {
    answer(json(403, { error: { code: "WRONG_ACCOUNT_TYPE", message: "No." } }));
    await expect(venuesClient.createProfile(body)).rejects.toMatchObject({
      code: "WRONG_ACCOUNT_TYPE",
      status: 403,
    });
  });
});

const LISTING = {
  name: "Sahil Park",
  sports: ["football" as const],
  city: "baku",
  address: "12 Shore Street, Sabail",
  phone: "+994005550101",
  description: null,
  price: null,
};

describe("venuesClient.create", () => {
  it.each([
    [201, false],
    [200, true],
  ])("sends the key, and on %i reports replayed: %s", async (status, replayed) => {
    const fetch = answer(json(status, { venue: { id: "v1" } }));
    await expect(venuesClient.create(LISTING, "key-1")).resolves.toEqual({ id: "v1", replayed });
    const [path, init] = fetch.mock.calls[0]!;
    expect(path).toBe("/api/v1/venues");
    expect(init).toMatchObject({
      method: "POST",
      headers: { "x-squad-csrf": "1", "idempotency-key": "key-1" },
    });
    expect(JSON.parse(init.body)).toEqual(LISTING);
  });
});

describe("venuesClient.update", () => {
  it("puts the whole listing", async () => {
    const fetch = answer(json(200, { venue: { id: "v1" } }));
    await expect(venuesClient.update("v1", LISTING)).resolves.toBeUndefined();
    const [path, init] = fetch.mock.calls[0]!;
    expect(path).toBe("/api/v1/venues/v1");
    expect(init).toMatchObject({ method: "PUT", headers: { "x-squad-csrf": "1" } });
    expect(JSON.parse(init.body)).toEqual(LISTING);
  });
});

describe("venuesClient.remove", () => {
  it("resolves on 204", async () => {
    const fetch = answer(new Response(null, { status: 204 }));
    await expect(venuesClient.remove("v1")).resolves.toBeUndefined();
    expect(fetch).toHaveBeenCalledWith(
      "/api/v1/venues/v1",
      expect.objectContaining({ method: "DELETE" }),
    );
  });
  it("fails on a 200 page from a captive portal", async () => {
    answer(new Response("<html>Sign in to the wifi</html>", { status: 200 }));
    await expect(venuesClient.remove("v1")).rejects.toThrow("Unexpected response");
  });
});

describe("venuesClient photos", () => {
  const photo = new Blob(["pixels"], { type: "image/jpeg" });
  it("sends the file itself, with its type, its key and the CSRF header", async () => {
    const fetch = answer(json(201, { photo: { id: "p1" } }));
    await expect(venuesClient.addPhoto("v1", photo, "p1")).resolves.toBeUndefined();
    expect(fetch).toHaveBeenCalledWith("/api/v1/venues/v1/photos", {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "image/jpeg", "x-squad-csrf": "1", "idempotency-key": "p1" },
      body: photo,
    });
  });
  it("throws our error envelope", async () => {
    answer(json(413, { error: { code: "PHOTO_TOO_LARGE", message: "Too large." } }));
    await expect(venuesClient.addPhoto("v1", photo, "p1")).rejects.toMatchObject({
      code: "PHOTO_TOO_LARGE",
      status: 413,
    });
  });
  it("puts the ones to keep in order, also when none is left", async () => {
    const fetch = answer(json(200, { photos: [] }));
    await expect(venuesClient.arrangePhotos("v1", ["p2", "p1"])).resolves.toBeUndefined();
    const [path, init] = fetch.mock.calls[0]!;
    expect(path).toBe("/api/v1/venues/v1/photos");
    expect(init).toMatchObject({ method: "PUT", headers: { "x-squad-csrf": "1" } });
    expect(JSON.parse(init.body)).toEqual({ ids: ["p2", "p1"] });
  });
});
