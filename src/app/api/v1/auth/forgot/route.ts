import { after, NextResponse } from "next/server";
import { getAuthProvider } from "@/lib/auth";
import { assertBrowserMutation } from "@/lib/auth/csrf";
import { AuthError, isAuthError, logAuthError } from "@/lib/auth/errors";
import { toErrorResponse } from "@/lib/auth/http";
import { takeAttempt } from "@/lib/auth/limits";
import { forgotSchema } from "@/lib/auth/schemas";

export const dynamic = "force-dynamic";

// Emails a password reset code. The answer never says whether the account exists, not even
// by how long it takes or by failing: the email is sent after the response, and a failure
// there is only logged.
export async function POST(req: Request) {
  try {
    assertBrowserMutation(req);
    const parsed = forgotSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) throw new AuthError("INVALID_INPUT", 400);
    const { email } = parsed.data;
    await takeAttempt("resetEmail", email);
    const requestId = req.headers.get("x-request-id") ?? undefined;
    after(async () => {
      try {
        await (await getAuthProvider()).sendPasswordReset(email);
      } catch (err) {
        logAuthError(`RESET_EMAIL_${isAuthError(err) ? err.code : "UNEXPECTED"}`, requestId);
      }
    });
    return NextResponse.json({ ok: true }, { status: 202 });
  } catch (err) {
    return toErrorResponse(err, req);
  }
}
