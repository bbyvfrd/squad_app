import { NextResponse } from "next/server";
import { toApiErrorResponse } from "@/lib/api/http";
import { requireUser } from "@/lib/auth/session";
import { VenueError } from "@/lib/venues/errors";
import { listVenues } from "@/lib/venues/reads";
import { listVenuesQuerySchema } from "@/lib/venues/schemas";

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
