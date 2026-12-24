import { NextResponse } from "next/server";
import { mutationContext, readJson, routeId, toApiErrorResponse } from "@/lib/api/http";
import { assertBrowserMutation } from "@/lib/auth/csrf";
import { requireUser } from "@/lib/auth/session";
import { BookingError } from "@/lib/booking/errors";
import { actOnParticipation, markChangeSeen } from "@/lib/booking/participations";
import { participationActionSchema } from "@/lib/booking/schemas";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const user = await requireUser(req);
    assertBrowserMutation(req, mutationContext(req));
    const id = await routeId(params);
    const body = participationActionSchema.safeParse(await readJson(req));
    if (!body.success) throw new BookingError("INVALID_INPUT");
    const participation =
      body.data.action === "seen"
        ? await markChangeSeen(user.id, id, body.data.changedAt)
        : await actOnParticipation(user.id, id, body.data.action);
    return NextResponse.json({ participation });
  } catch (err) {
    return toApiErrorResponse(err, req);
  }
}
