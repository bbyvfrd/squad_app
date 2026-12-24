import { NextResponse } from "next/server";
import { mutationContext, readJson, toApiErrorResponse } from "@/lib/api/http";
import { changePassword } from "@/lib/account/changes";
import { transportOf } from "@/lib/account/http";
import { assertBrowserMutation } from "@/lib/auth/csrf";
import { AuthError } from "@/lib/auth/errors";
import { passwordChangeSchema } from "@/lib/auth/schemas";
import { requireUser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function PUT(req: Request) {
  try {
    const user = await requireUser(req);
    assertBrowserMutation(req, mutationContext(req));
    const body = passwordChangeSchema.safeParse(await readJson(req));
    if (!body.success) throw new AuthError("INVALID_INPUT", 400);
    await changePassword(user, body.data, transportOf(req));
    return NextResponse.json({ account: { id: user.id } });
  } catch (err) {
    return toApiErrorResponse(err, req);
  }
}
