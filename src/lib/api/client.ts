// src/lib/api/client.ts
// Browser fetch plumbing for OUR /api/v1, shared by the clients in lib/booking,
// lib/venues and lib/profile. Sends x-squad-csrf and same-origin credentials (the httpOnly
// session cookie rides along). Never imports lib/db.
import { uuidv7 } from "uuidv7";

const FALLBACK = "Something went wrong. Try again.";

export class ApiClientError extends Error {
  constructor(
    public readonly code: string,
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiClientError";
  }
}

// The toast or alert copy for a failed write. Anything that is not our envelope (an
// offline fetch rejects with a TypeError) gets the generic line.
export const apiErrorMessage = (err: unknown): string =>
  err instanceof ApiClientError ? err.message : FALLBACK;

// Runs a write and says what the screen should do next: the error line to show, if any,
// and whether to router.refresh(). Refresh only when the server answered (success, or
// an error envelope, so the page may be stale). With the network down a refresh turns
// into a hard navigation, which loses the message and the app.
export async function attemptWrite(
  write: () => Promise<unknown>,
): Promise<{ error: string | null; refresh: boolean }> {
  try {
    await write();
    return { error: null, refresh: true };
  } catch (err) {
    return { error: apiErrorMessage(err), refresh: err instanceof ApiClientError };
  }
}

// The Idempotency-Key for one create, kept across its retries. uuidv7 needs only
// crypto.getRandomValues; crypto.randomUUID is missing over plain http.
export const newIdempotencyKey = (): string => uuidv7();

// The JSON body, or null when there is none. Throws the error envelope of a failure.
async function readBody(res: Response): Promise<Record<string, unknown> | null> {
  const data = (await res.json().catch(() => null)) as
    | ({ error?: { code?: string; message?: string } } & Record<string, unknown>)
    | null;
  if (!res.ok) {
    throw new ApiClientError(
      data?.error?.code ?? "UNEXPECTED",
      res.status,
      data?.error?.message ?? FALLBACK,
    );
  }
  return data;
}

// Every route answers with one object under one key. A 2xx without it did not come from
// our server (a captive portal's page, say), so it fails like no answer at all: a plain
// Error, which gets the generic line and no refresh.
export async function send<T>(
  method: "POST" | "PATCH" | "PUT",
  path: string,
  body: unknown,
  key: string,
  headers?: Record<string, string>,
): Promise<{ result: T; status: number }> {
  const res = await fetch(path, {
    method,
    credentials: "same-origin",
    headers: { "content-type": "application/json", "x-squad-csrf": "1", ...headers },
    body: JSON.stringify(body),
  });
  return readResult(res, key);
}

// The same with a file as the body.
export async function sendFile<T>(
  method: "POST" | "PUT",
  path: string,
  file: Blob,
  key: string,
  headers?: Record<string, string>,
): Promise<{ result: T; status: number }> {
  const res = await fetch(path, {
    method,
    credentials: "same-origin",
    headers: { "content-type": file.type, "x-squad-csrf": "1", ...headers },
    body: file,
  });
  return readResult(res, key);
}

async function readResult<T>(res: Response, key: string): Promise<{ result: T; status: number }> {
  const data = await readBody(res);
  const result = data?.[key];
  if (typeof result !== "object" || result === null) throw new Error("Unexpected response");
  return { result: result as T, status: res.status };
}

// A read, with no CSRF header as it changes nothing. The caller checks the shape.
export async function get(
  path: string,
  signal?: AbortSignal,
): Promise<Record<string, unknown> | null> {
  return readBody(await fetch(path, { credentials: "same-origin", signal }));
}

// A delete answers 204 with no body. Any other 2xx did not come from our server.
export async function sendDelete(path: string): Promise<void> {
  const res = await fetch(path, {
    method: "DELETE",
    credentials: "same-origin",
    headers: { "x-squad-csrf": "1" },
  });
  await readBody(res);
  if (res.status !== 204) throw new Error("Unexpected response");
}
