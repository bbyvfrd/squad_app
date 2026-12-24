import { NextResponse } from "next/server";
import { toApiErrorResponse } from "@/lib/api/http";
import { requireUser } from "@/lib/auth/session";
import { listBlocked } from "@/lib/safety/writes";

export const dynamic = "force-dynamic";

// The people the signed-in player blocked. Never who blocked them.
export async function GET(req: Request) {
  try {
    const user = await requireUser(req);
    return NextResponse.json({ items: await listBlocked(user.id) });
  } catch (err) {
    return toApiErrorResponse(err, req);
  }
}
