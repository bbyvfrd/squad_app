// src/app/api/v1/me/account.test.ts
// The handlers of the account page: password, email, deletion, blocks, and reports. What
// they change is tested against the database in lib/account and lib/safety.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthError } from "@/lib/auth/errors";
import { SafetyError } from "@/lib/safety/errors";

vi.mock("@/lib/auth/session", () => ({ requireUser: vi.fn() }));
vi.mock("@/lib/auth/web-session", () => ({ clearSessionCookies: vi.fn() }));
vi.mock("@/lib/account/http", () => ({ transportOf: () => ({ web: true }) }));
vi.mock("@/lib/account/changes", () => ({
  changePassword: vi.fn(),
  startEmailChange: vi.fn(),
  finishEmailChange: vi.fn(),
}));
vi.mock("@/lib/account/delete", () => ({ deleteAccount: vi.fn() }));
vi.mock("@/lib/chat/reads", () => ({ messageForReport: vi.fn() }));
vi.mock("@/lib/safety/writes", () => ({
  blockPlayer: vi.fn(),
  unblockPlayer: vi.fn(),
  listBlocked: vi.fn(),
  reportPlayer: vi.fn(),
}));

import { changePassword, finishEmailChange, startEmailChange } from "@/lib/account/changes";
import { deleteAccount } from "@/lib/account/delete";
import { requireUser } from "@/lib/auth/session";
import { clearSessionCookies } from "@/lib/auth/web-session";
import { blockPlayer, listBlocked, reportPlayer, unblockPlayer } from "@/lib/safety/writes";
import { POST as REPORT } from "../reports/route";
import { DELETE as UNBLOCK, PUT as BLOCK } from "./blocks/[id]/route";
import { GET as BLOCKED } from "./blocks/route";
import { POST as DELETION } from "./deletion/route";
import { POST as EMAIL_START, PUT as EMAIL_FINISH } from "./email/route";
import { PUT as PASSWORD } from "./password/route";

const ME = { id: "u1", email: "leyla@example.com" };
const OTHER = "0198f1b2-7c3a-7d4e-8f00-123456789abc";
const req = (body: unknown = {}, csrf = "1") =>
  new Request("http://localhost/api/v1/me", {
    method: "POST",
    headers: { origin: "http://localhost", host: "localhost", "x-squad-csrf": csrf },
    body: JSON.stringify(body),
  });
const at = (id: string) => ({ params: Promise.resolve({ id }) });
const code = async (res: Response) => (await res.json()).error.code;

const PASSWORDS = { currentPassword: "password1", newPassword: "password2" };
const ADDRESS = { email: "new@example.com", password: "password1" };
const CONFIRM = { email: "new@example.com", code: "123456" };
const REPORTED = { playerId: OTHER, reason: "spam" };

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(requireUser).mockResolvedValue(ME);
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

const writes: [string, (r: Request) => Promise<Response>, unknown, () => unknown][] = [
  ["password", PASSWORD, PASSWORDS, () => changePassword],
  ["email, step one", EMAIL_START, ADDRESS, () => startEmailChange],
  ["email, step two", EMAIL_FINISH, CONFIRM, () => finishEmailChange],
  ["deletion", DELETION, { password: "password1" }, () => deleteAccount],
  ["block", (r) => BLOCK(r, at(OTHER)), {}, () => blockPlayer],
  ["unblock", (r) => UNBLOCK(r, at(OTHER)), {}, () => unblockPlayer],
  ["report", REPORT, REPORTED, () => reportPlayer],
];

describe.each(writes)("%s", (_, handler, body, write) => {
  it("does nothing without a session", async () => {
    vi.mocked(requireUser).mockRejectedValue(new AuthError("UNAUTHORIZED", 401));
    expect((await handler(req(body))).status).toBe(401);
    expect(write()).not.toHaveBeenCalled();
  });
  it("does nothing for a request from another site", async () => {
    expect((await handler(req(body, ""))).status).toBe(403);
    expect(write()).not.toHaveBeenCalled();
  });
});

describe("password and email", () => {
  it("changes the password", async () => {
    const res = await PASSWORD(req(PASSWORDS));
    expect(res.status).toBe(200);
    expect(await res.text()).not.toMatch(/password/);
    expect(changePassword).toHaveBeenCalledWith(ME, PASSWORDS, { web: true });
  });
  it("says that the password is wrong", async () => {
    vi.mocked(changePassword).mockRejectedValue(new AuthError("WRONG_PASSWORD", 403));
    const res = await PASSWORD(req(PASSWORDS));
    expect(res.status).toBe(403);
    await expect(res.json()).resolves.toEqual({
      error: { code: "WRONG_PASSWORD", message: "That password is not right." },
    });
  });
  it("sends the code, then changes the email", async () => {
    expect((await EMAIL_START(req(ADDRESS))).status).toBe(202);
    expect(startEmailChange).toHaveBeenCalledWith(ME, ADDRESS);
    vi.mocked(finishEmailChange).mockResolvedValue({ ...ME, email: CONFIRM.email });
    const res = await EMAIL_FINISH(req(CONFIRM));
    await expect(res.json()).resolves.toEqual({ account: { id: "u1", email: CONFIRM.email } });
  });
  it.each<[(r: Request) => Promise<Response>, unknown]>([
    [PASSWORD, { ...PASSWORDS, newPassword: "short" }],
    [PASSWORD, null],
    [EMAIL_START, { ...ADDRESS, email: "new" }],
    [EMAIL_FINISH, { ...CONFIRM, code: "12" }],
    [DELETION, {}],
  ])("refuses a bad body (%#)", async (handler, body) => {
    const res = await handler(req(body));
    expect(res.status).toBe(400);
    expect(await code(res)).toBe("INVALID_INPUT");
  });
});

describe("deletion", () => {
  it("deletes the account and ends the session", async () => {
    expect((await DELETION(req({ password: "password1" }))).status).toBe(200);
    expect(deleteAccount).toHaveBeenCalledWith(ME, "password1");
    expect(clearSessionCookies).toHaveBeenCalledTimes(1);
  });
  it("keeps the session when it failed", async () => {
    vi.mocked(deleteAccount).mockRejectedValue(new AuthError("WRONG_PASSWORD", 403));
    expect((await DELETION(req({ password: "nope" }))).status).toBe(403);
    expect(clearSessionCookies).not.toHaveBeenCalled();
  });
});

describe("blocks and reports", () => {
  it("lists, blocks and unblocks", async () => {
    const items = [
      {
        id: OTHER,
        name: "Farid",
        picture: "/avatars/any-1.svg",
        blockedAt: "2026-12-24T10:00:00.000Z",
      },
    ];
    vi.mocked(listBlocked).mockResolvedValue(items);
    await expect((await BLOCKED(req())).json()).resolves.toEqual({ items });
    expect((await BLOCK(req(), at(OTHER))).status).toBe(200);
    expect(blockPlayer).toHaveBeenCalledWith("u1", OTHER);
    expect((await UNBLOCK(req(), at(OTHER))).status).toBe(204);
    expect(unblockPlayer).toHaveBeenCalledWith("u1", OTHER);
  });
  it("knows nobody under a malformed id", async () => {
    const res = await BLOCK(req(), at("nope"));
    expect(res.status).toBe(404);
    expect(blockPlayer).not.toHaveBeenCalled();
  });
  it("passes on what the write refused", async () => {
    vi.mocked(blockPlayer).mockRejectedValue(new SafetyError("NOT_FOUND"));
    expect(await code(await BLOCK(req(), at(OTHER)))).toBe("NOT_FOUND");
  });
  it("takes a report, and none without a reason or, for something else, without details", async () => {
    vi.mocked(reportPlayer).mockResolvedValue({ id: "r1" });
    const res = await REPORT(req(REPORTED));
    expect(res.status).toBe(201);
    await expect(res.json()).resolves.toEqual({ report: { id: "r1" } });
    for (const over of [{ reason: "rude" }, { reason: "other" }, { reason: "other", details: " " }])
      expect((await REPORT(req({ ...REPORTED, ...over }))).status).toBe(400);
    expect(reportPlayer).toHaveBeenCalledTimes(1);
  });
});
