import { NextResponse } from "next/server";
import { toApiErrorResponse } from "@/lib/api/http";
import { getAccountType } from "@/lib/auth/account";
import { requireUser } from "@/lib/auth/session";
import { getVenueProfile } from "@/lib/venues/reads";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const user = await requireUser(req);
    const accountType = await getAccountType(user.id);
    const venueProfile = accountType === "venue" ? await getVenueProfile(user.id) : null;
    return NextResponse.json({ user, accountType, venueProfile });
  } catch (err) {
    return toApiErrorResponse(err, req);
  }
}
