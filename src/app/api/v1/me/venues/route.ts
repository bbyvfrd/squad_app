import { NextResponse } from "next/server";
import { toApiErrorResponse } from "@/lib/api/http";
import { requireUser } from "@/lib/auth/session";
import { listMyVenues } from "@/lib/venues/reads";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const user = await requireUser(req);
    return NextResponse.json({ items: await listMyVenues(user.id) });
  } catch (err) {
    return toApiErrorResponse(err, req);
  }
}
