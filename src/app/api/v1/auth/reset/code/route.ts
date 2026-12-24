import { NextResponse } from "next/server";
import { assertBrowserMutation } from "@/lib/auth/csrf";
import { AuthError } from "@/lib/auth/errors";
import { toErrorResponse } from "@/lib/auth/http";
import { forgetAttempts, takeAttempt } from "@/lib/auth/limits";
import { resetCodeSchema } from "@/lib/auth/schemas";
import { checkResetCodeWeb } from "@/lib/auth/web-session";

export const dynamic = "force-dynamic";

// The emailed code of a forgotten password. The right one lets this browser choose a new
// password, and nothing else: it doesn't sign in.
export async function POST(req: Request) {
  try {
    assertBrowserMutation(req);
    const parsed = resetCodeSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) throw new AuthError("INVALID_INPUT", 400);
    await takeAttempt("resetCode", parsed.data.email);
    await checkResetCodeWeb(parsed.data);
    await forgetAttempts("resetCode", parsed.data.email);
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (err) {
    return toErrorResponse(err, req);
  }
}
