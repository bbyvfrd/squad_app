import { NextResponse } from "next/server";
import { mutationContext, readJson, toApiErrorResponse } from "@/lib/api/http";
import { assertBrowserMutation } from "@/lib/auth/csrf";
import { requireUser } from "@/lib/auth/session";
import { idSchema } from "@/lib/booking/schemas";
import { VenueError } from "@/lib/venues/errors";
import { listVenues } from "@/lib/venues/reads";
import { listVenuesQuerySchema, venueSchema } from "@/lib/venues/schemas";
import { createVenue } from "@/lib/venues/writes";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    await requireUser(req);
    const query = listVenuesQuerySchema.safeParse(
      Object.fromEntries(new URL(req.url).searchParams),
    );
    if (!query.success) throw new VenueError("INVALID_INPUT");
    return NextResponse.json(await listVenues(query.data));
  } catch (err) {
    return toApiErrorResponse(err, req);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser(req);
    assertBrowserMutation(req, mutationContext(req));
    const body = venueSchema.safeParse(await readJson(req));
    if (!body.success) throw new VenueError("INVALID_INPUT");
    const key = req.headers.get("idempotency-key");
    if (key !== null && !idSchema.safeParse(key).success) throw new VenueError("INVALID_INPUT");
    const { id, existing } = await createVenue(user.id, body.data, key ?? undefined);
    // 200 tells the caller this is a replay: the venue was made by an earlier request
    return NextResponse.json({ venue: { id } }, { status: existing ? 200 : 201 });
  } catch (err) {
    return toApiErrorResponse(err, req);
  }
}
