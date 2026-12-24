import { NextResponse } from "next/server";
import { mutationContext, readJson, routeId, toApiErrorResponse } from "@/lib/api/http";
import { assertBrowserMutation } from "@/lib/auth/csrf";
import { requireUser } from "@/lib/auth/session";
import { BookingError } from "@/lib/booking/errors";
import { listRequestsForOrganizer, requestSpot } from "@/lib/booking/participations";
import { requestSpotSchema } from "@/lib/booking/schemas";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: Request, { params }: Ctx) {
  try {
    const user = await requireUser(req);
    const id = await routeId(params);
    return NextResponse.json({ requests: await listRequestsForOrganizer(user.id, id) });
  } catch (err) {
    return toApiErrorResponse(err, req);
  }
}

export async function POST(req: Request, { params }: Ctx) {
  try {
    const user = await requireUser(req);
    assertBrowserMutation(req, mutationContext(req));
    const id = await routeId(params);
    // The note is optional, and so is the body: a client may send none.
    const body = requestSpotSchema.safeParse((await readJson(req)) ?? {});
    if (!body.success) throw new BookingError("INVALID_INPUT");
    const participation = await requestSpot(user.id, id, undefined, body.data.note);
    return NextResponse.json({ participation }, { status: 201 });
  } catch (err) {
    return toApiErrorResponse(err, req);
  }
}
