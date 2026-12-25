import { NextResponse } from "next/server";
import { toApiErrorResponse } from "@/lib/api/http";
import { requireUser } from "@/lib/auth/session";
import { PlaceError } from "@/lib/places/errors";
import { searchPlaces } from "@/lib/places/places";
import { searchPlacesSchema } from "@/lib/places/schemas";

export const dynamic = "force-dynamic";

// Places and addresses on Google Maps that fit what is typed so far. SQUAD's own venues are at
// /venues.
export async function GET(req: Request) {
  try {
    const user = await requireUser(req);
    const query = searchPlacesSchema.safeParse(Object.fromEntries(new URL(req.url).searchParams));
    if (!query.success) throw new PlaceError("INVALID_INPUT");
    return NextResponse.json({ items: await searchPlaces(user.id, query.data) });
  } catch (err) {
    return toApiErrorResponse(err, req);
  }
}
