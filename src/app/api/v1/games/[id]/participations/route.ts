import { NextResponse } from "next/server";
import { mutationContext, routeId, toApiErrorResponse } from "@/lib/api/http";
import { assertBrowserMutation } from "@/lib/auth/csrf";
import { requireUser } from "@/lib/auth/session";
import { listRequestsForOrganizer, requestSpot } from "@/lib/booking/participations";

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
    return NextResponse.json({ participation: await requestSpot(user.id, id) }, { status: 201 });
  } catch (err) {
    return toApiErrorResponse(err, req);
  }
}
