import { NextResponse } from "next/server";
import { mutationContext, readJson, routeId, toApiErrorResponse } from "@/lib/api/http";
import { assertBrowserMutation } from "@/lib/auth/csrf";
import { requireUser } from "@/lib/auth/session";
import { VenueError } from "@/lib/venues/errors";
import { getVenue } from "@/lib/venues/reads";
import { venueSchema } from "@/lib/venues/schemas";
import { removeVenue, updateVenue } from "@/lib/venues/writes";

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

// Replaces the whole listing: a field left out is cleared, not kept.
export async function PUT(req: Request, { params }: Ctx) {
  try {
    const user = await requireUser(req);
    assertBrowserMutation(req, mutationContext(req));
    const id = await routeId(params, notFound);
    const body = venueSchema.safeParse(await readJson(req));
    if (!body.success) throw new VenueError("INVALID_INPUT");
    await updateVenue(user.id, id, body.data);
    return NextResponse.json({ venue: { id } });
  } catch (err) {
    return toApiErrorResponse(err, req);
  }
}

export async function DELETE(req: Request, { params }: Ctx) {
  try {
    const user = await requireUser(req);
    assertBrowserMutation(req, mutationContext(req));
    await removeVenue(user.id, await routeId(params, notFound));
    return new NextResponse(null, { status: 204 });
  } catch (err) {
    return toApiErrorResponse(err, req);
  }
}
