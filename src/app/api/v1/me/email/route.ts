import { NextResponse } from "next/server";
import { mutationContext, readJson, toApiErrorResponse } from "@/lib/api/http";
import { finishEmailChange, startEmailChange } from "@/lib/account/changes";
import { transportOf } from "@/lib/account/http";
import { assertBrowserMutation } from "@/lib/auth/csrf";
import { AuthError } from "@/lib/auth/errors";
import { emailChangeSchema, emailConfirmSchema } from "@/lib/auth/schemas";
import { requireUser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

// Step one: the password and the new address, which gets a code. Nothing changes yet.
export async function POST(req: Request) {
  try {
    const user = await requireUser(req);
    assertBrowserMutation(req, mutationContext(req));
    const body = emailChangeSchema.safeParse(await readJson(req));
    if (!body.success) throw new AuthError("INVALID_INPUT", 400);
    await startEmailChange(user, body.data);
    return NextResponse.json({ account: user }, { status: 202 });
  } catch (err) {
    return toApiErrorResponse(err, req);
  }
}

// Step two: the code. From here on the account signs in with the new address.
export async function PUT(req: Request) {
  try {
    const user = await requireUser(req);
    assertBrowserMutation(req, mutationContext(req));
    const body = emailConfirmSchema.safeParse(await readJson(req));
    if (!body.success) throw new AuthError("INVALID_INPUT", 400);
    return NextResponse.json({
      account: await finishEmailChange(user, body.data, transportOf(req)),
    });
  } catch (err) {
    return toApiErrorResponse(err, req);
  }
}
