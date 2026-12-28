import { NextResponse } from "next/server";
import { getAccountType } from "@/lib/auth/account";
import { assertBrowserMutation } from "@/lib/auth/csrf";
import { AuthError } from "@/lib/auth/errors";
import { toErrorResponse } from "@/lib/auth/http";
import { resetSchema } from "@/lib/auth/schemas";
import { resetPasswordWeb } from "@/lib/auth/web-session";
import { removeSubscriptions } from "@/lib/notifications/subscriptions";

export const dynamic = "force-dynamic";

// The new password, after ./code said yes to this browser. Like sign-in, it writes the session
// into httpOnly cookies and answers with the user; no token in the body.
export async function POST(req: Request) {
  try {
    assertBrowserMutation(req);
    const parsed = resetSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) throw new AuthError("INVALID_INPUT", 400);
    const user = await resetPasswordWeb(parsed.data.password);
    await removeSubscriptions(user.id); // the devices it signed out
    const accountType = await getAccountType(user.id);
    return NextResponse.json({ user: { ...user, accountType } }, { status: 200 });
  } catch (err) {
    return toErrorResponse(err, req);
  }
}
