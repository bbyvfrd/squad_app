import { NextResponse } from "next/server";
import { mutationContext, readJson, toApiErrorResponse } from "@/lib/api/http";
import { assertBrowserMutation } from "@/lib/auth/csrf";
import { requireUser } from "@/lib/auth/session";
import { VenueError } from "@/lib/venues/errors";
import { getVenueProfile } from "@/lib/venues/reads";
import { venueProfileSchema } from "@/lib/venues/schemas";
import { createVenueProfile } from "@/lib/venues/writes";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const user = await requireUser(req);
    assertBrowserMutation(req, mutationContext(req));
    const body = venueProfileSchema.safeParse(await readJson(req));
    if (!body.success) throw new VenueError("INVALID_INPUT");
    const { existing } = await createVenueProfile(user.id, body.data);
    // Read back: a repeated setup keeps the first details, not the ones just sent.
    const venueProfile = await getVenueProfile(user.id);
    return NextResponse.json({ venueProfile }, { status: existing ? 200 : 201 });
  } catch (err) {
    return toApiErrorResponse(err, req);
  }
}
