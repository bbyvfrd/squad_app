import { NextResponse } from "next/server";
import { toApiErrorResponse } from "@/lib/api/http";
import { requireUser } from "@/lib/auth/session";
import { getStartingCity } from "@/lib/booking/reads";

export const dynamic = "force-dynamic";

// The city Create game starts with when a place is typed, or null.
export async function GET(req: Request) {
  try {
    const user = await requireUser(req);
    return NextResponse.json({ city: await getStartingCity(user.id) });
  } catch (err) {
    return toApiErrorResponse(err, req);
  }
}
