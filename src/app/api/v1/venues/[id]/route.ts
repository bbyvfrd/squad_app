import { NextResponse } from "next/server";
import { routeId, toApiErrorResponse } from "@/lib/api/http";
import { requireUser } from "@/lib/auth/session";
import { VenueError } from "@/lib/venues/errors";
import { getVenue } from "@/lib/venues/reads";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

const notFound = () => new VenueError("NOT_FOUND");

export async function GET(req: Request, { params }: Ctx) {
  try {
    await requireUser(req);
    const id = await routeId(params, notFound);
    return NextResponse.json({ venue: await getVenue(id) });
  } catch (err) {
    return toApiErrorResponse(err, req);
  }
}
