import { NextResponse } from "next/server";
import { toApiErrorResponse } from "@/lib/api/http";
import { requireUser } from "@/lib/auth/session";
import { VenueError } from "@/lib/venues/errors";
import { listVenuesOnMap } from "@/lib/venues/reads";
import { venueFiltersSchema } from "@/lib/venues/schemas";

export const dynamic = "force-dynamic";

// The venues whose spot is known. /venues/count has the total, with the others too.
export async function GET(req: Request) {
  try {
    await requireUser(req);
    const query = venueFiltersSchema.safeParse(Object.fromEntries(new URL(req.url).searchParams));
    if (!query.success) throw new VenueError("INVALID_INPUT");
    return NextResponse.json({ items: await listVenuesOnMap(query.data) });
  } catch (err) {
    return toApiErrorResponse(err, req);
  }
}
