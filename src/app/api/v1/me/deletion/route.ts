import { NextResponse } from "next/server";
import { mutationContext, readJson, toApiErrorResponse } from "@/lib/api/http";
import { deleteAccount } from "@/lib/account/delete";
import { assertBrowserMutation } from "@/lib/auth/csrf";
import { AuthError } from "@/lib/auth/errors";
import { accountDeletionSchema } from "@/lib/auth/schemas";
import { requireUser } from "@/lib/auth/session";
import { clearSessionCookies } from "@/lib/auth/web-session";

export const dynamic = "force-dynamic";

// Deletes the signed-in account, for good. A POST and not DELETE /me, because it carries the
// password, and a DELETE's body can be dropped on the way.
export async function POST(req: Request) {
  try {
    const user = await requireUser(req);
    assertBrowserMutation(req, mutationContext(req));
    const body = accountDeletionSchema.safeParse(await readJson(req));
    if (!body.success) throw new AuthError("INVALID_INPUT", 400);
    await deleteAccount(user, body.data.password);
    await clearSessionCookies();
    return NextResponse.json({ account: { id: user.id } });
  } catch (err) {
    return toApiErrorResponse(err, req);
  }
}
