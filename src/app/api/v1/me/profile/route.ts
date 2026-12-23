import { NextResponse } from "next/server";
import { mutationContext, readJson, toApiErrorResponse } from "@/lib/api/http";
import { assertBrowserMutation } from "@/lib/auth/csrf";
import { requireUser } from "@/lib/auth/session";
import { BookingError } from "@/lib/booking/errors";
import { getProfile } from "@/lib/profile/reads";
import { profileChangeSchema } from "@/lib/profile/schemas";
import { updateProfile } from "@/lib/profile/writes";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const user = await requireUser(req);
    return NextResponse.json({ profile: await getProfile(user) });
  } catch (err) {
    return toApiErrorResponse(err, req);
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireUser(req);
    assertBrowserMutation(req, mutationContext(req));
    const body = profileChangeSchema.safeParse(await readJson(req));
    if (!body.success) throw new BookingError("INVALID_INPUT");
    await updateProfile(user.id, body.data);
    return NextResponse.json({ profile: await getProfile(user) });
  } catch (err) {
    return toApiErrorResponse(err, req);
  }
}
