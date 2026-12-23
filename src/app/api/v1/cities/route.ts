import { NextResponse } from "next/server";
import { toApiErrorResponse } from "@/lib/api/http";
import { requireUser } from "@/lib/auth/session";
import { listCities } from "@/lib/venues/reads";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    await requireUser(req);
    return NextResponse.json({ items: await listCities() });
  } catch (err) {
    return toApiErrorResponse(err, req);
  }
}
