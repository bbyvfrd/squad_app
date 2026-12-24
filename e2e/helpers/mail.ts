// e2e/helpers/mail.ts
import { expect } from "@playwright/test";

// The local stack keeps the emails it sends in Mailpit (`supabase start`). A deployment sends
// real ones, which a test can't read.
const MAILPIT = "http://127.0.0.1:54324/api/v1";
export const canReadMail = !process.env.PLAYWRIGHT_BASE_URL;

type Found = { messages: { ID: string; Subject: string }[] };

// The six digits in the newest email to `address` with that subject.
export async function emailedCode(address: string, subject: RegExp): Promise<string> {
  let code = "";
  await expect(async () => {
    const query = encodeURIComponent(`to:"${address}"`);
    const found = (await (await fetch(`${MAILPIT}/search?query=${query}`)).json()) as Found;
    const mail = found.messages.find((m) => subject.test(m.Subject));
    expect(mail, `an email to ${address}`).toBeDefined();
    const { Text } = await (await fetch(`${MAILPIT}/message/${mail!.ID}`)).json();
    // an address can have six digits of its own
    code = /\b\d{6}\b/.exec(Text.replace(/\S+@\S+/g, ""))?.[0] ?? "";
    expect(code).not.toBe("");
  }).toPass({ timeout: 15_000 });
  return code;
}
