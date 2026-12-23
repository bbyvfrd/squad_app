import { NextResponse } from "next/server";
import { toApiErrorResponse } from "@/lib/api/http";
import { requireUser } from "@/lib/auth/session";
import { getProfile } from "@/lib/profile/reads";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const user = await requireUser(req);
    return NextResponse.json({ profile: await getProfile(user) });
  } catch (err) {
    return toApiErrorResponse(err, req);
  }
}
