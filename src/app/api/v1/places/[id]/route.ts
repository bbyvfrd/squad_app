import { NextResponse } from "next/server";
import { toApiErrorResponse } from "@/lib/api/http";
import { requireUser } from "@/lib/auth/session";
import { PlaceError } from "@/lib/places/errors";
import { getPlace } from "@/lib/places/places";
import { placeIdSchema, placeQuerySchema } from "@/lib/places/schemas";

export const dynamic = "force-dynamic";

// One place on Google Maps, by Google's id: its street, its spot and which of our cities it is in.
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser(req);
    const id = placeIdSchema.safeParse((await params).id);
    if (!id.success) throw new PlaceError("NOT_FOUND");
    const query = placeQuerySchema.safeParse(Object.fromEntries(new URL(req.url).searchParams));
    if (!query.success) throw new PlaceError("INVALID_INPUT");
    return NextResponse.json({ place: await getPlace(user.id, id.data, query.data.session) });
  } catch (err) {
    return toApiErrorResponse(err, req);
  }
}
