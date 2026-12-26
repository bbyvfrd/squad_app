// src/lib/account/account.fixtures.ts
// Integration test helpers. Not a test file (no .test suffix) and never imported by app code.
import { afterEach } from "vitest";
import { getAuthProvider } from "@/lib/auth";
import type { AuthUser } from "@/lib/auth/types";
import { client } from "@/lib/db/client";
import { newId } from "@/lib/db/id";

const made: string[] = [];

afterEach(async () => {
  if (made.length === 0) return;
  await client`delete from auth.users where id in ${client(made.splice(0))}`;
});

export const PASSWORD = "password1";
export const someEmail = () => `account-${newId()}@example.com`;

// An account that can really sign in, unlike booking.fixtures' createUser.
export async function signUp(fullName = "Account Test", email = someEmail()): Promise<AuthUser> {
  const user = await (await getAuthProvider()).signUp(email, PASSWORD, { fullName });
  made.push(user.id);
  return user;
}

export const canSignIn = (email: string, password: string): Promise<boolean> =>
  getAuthProvider()
    .then((auth) => auth.signIn(email, password))
    .then(
      () => true,
      () => false,
    );

type Mail = { ID: string; Subject: string };

// What the local mail catcher of `supabase start` (Mailpit) got for an address, newest first.
export async function mailTo(email: string): Promise<{ subject: string; code?: string }[]> {
  const api = `${process.env.MAILPIT_URL ?? "http://127.0.0.1:54324"}/api/v1`;
  const found = await fetch(`${api}/search?query=${encodeURIComponent(`to:"${email}"`)}`);
  const { messages } = (await found.json()) as { messages: Mail[] };
  return Promise.all(
    messages.map(async ({ ID, Subject }) => {
      const message = (await (await fetch(`${api}/message/${ID}`)).json()) as { Text: string };
      return { subject: Subject, code: message.Text.match(/\b\d{6}\b/)?.[0] };
    }),
  );
}

export async function codeFor(email: string): Promise<string> {
  for (let tries = 0; tries < 50; tries++) {
    const [latest] = (await mailTo(email)).filter((m) => m.code);
    if (latest) return latest.code!;
    await new Promise((done) => setTimeout(done, 100));
  }
  throw new Error(`No code arrived for ${email}`);
}
