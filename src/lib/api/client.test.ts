// src/lib/api/client.test.ts
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiClientError, apiErrorMessage, attemptWrite, send, sendDelete } from "./client";

function answer(res: Response) {
  const fn = vi.fn().mockResolvedValue(res);
  vi.stubGlobal("fetch", fn);
  return fn;
}
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });

afterEach(() => vi.unstubAllGlobals());

describe("send", () => {
  it("returns the object under its key, and the status", async () => {
    answer(json(201, { venue: { id: "v1" } }));
    await expect(send("POST", "/api/v1/venues", {}, "venue")).resolves.toEqual({
      result: { id: "v1" },
      status: 201,
    });
  });
  it("throws our error envelope", async () => {
    answer(json(409, { error: { code: "VENUE_LIMIT", message: "You can list up to 10 venues." } }));
    const err = await send("POST", "/api/v1/venues", {}, "venue").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiClientError);
    expect(err).toMatchObject({ code: "VENUE_LIMIT", status: 409 });
    expect(apiErrorMessage(err)).toBe("You can list up to 10 venues.");
  });
  it("fails like no answer when a 2xx is not ours", async () => {
    answer(new Response("<html>Sign in to the wifi</html>", { status: 200 }));
    await expect(attemptWrite(() => send("POST", "/api/v1/venues", {}, "venue"))).resolves.toEqual({
      error: "Something went wrong. Try again.",
      refresh: false,
    });
  });
});

describe("sendDelete", () => {
  it("sends the CSRF header and succeeds on 204", async () => {
    const fetch = answer(new Response(null, { status: 204 }));
    await expect(sendDelete("/api/v1/venues/v1")).resolves.toBeUndefined();
    expect(fetch).toHaveBeenCalledWith("/api/v1/venues/v1", {
      method: "DELETE",
      credentials: "same-origin",
      headers: { "x-squad-csrf": "1" },
    });
  });
  it("throws our error envelope", async () => {
    answer(json(404, { error: { code: "NOT_FOUND", message: "This venue is not available." } }));
    await expect(sendDelete("/api/v1/venues/v1")).rejects.toMatchObject({
      name: "ApiClientError",
      code: "NOT_FOUND",
      status: 404,
      message: "This venue is not available.",
    });
  });
  it("fails like no answer on a 200 page from a captive portal", async () => {
    answer(new Response("<html>Sign in to the wifi</html>", { status: 200 }));
    const err = await sendDelete("/api/v1/venues/v1").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(Error);
    expect(err).not.toBeInstanceOf(ApiClientError);
  });
});
