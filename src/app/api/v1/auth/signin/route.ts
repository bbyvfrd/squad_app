import { NextResponse } from "next/server";
import { getAccountType } from "@/lib/auth/account";
import { assertBrowserMutation } from "@/lib/auth/csrf";
import { addressOf } from "@/lib/auth/connection";
import { AuthError } from "@/lib/auth/errors";
import { toErrorResponse } from "@/lib/auth/http";
import { forgetAttempts, takeAttempt } from "@/lib/auth/limits";
import { signinSchema } from "@/lib/auth/schemas";
import { signInWeb } from "@/lib/auth/web-session";

// Mutation endpoint: signInWeb writes the session into httpOnly cookies
// (persistent vs session per `remember`). No token in the body.
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    assertBrowserMutation(req);
    const parsed = signinSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) throw new AuthError("INVALID_INPUT", 400);
    // Per address first, so that someone guessing elsewhere doesn't soon lock out the owner.
    const { email } = parsed.data;
    const here = `${email} ${addressOf(req.headers) ?? ""}`;
    await takeAttempt("signIn", here);
    await takeAttempt("signInAnywhere", email);
    const user = await signInWeb(parsed.data);
    await forgetAttempts("signIn", here);
    const accountType = await getAccountType(user.id);
    return NextResponse.json({ user: { ...user, accountType } }, { status: 200 });
  } catch (err) {
    // Logs only { code, requestId } via toErrorResponse → logAuthError (§3); the
    // raw error/req/body is never logged.
    return toErrorResponse(err, req);
  }
}
