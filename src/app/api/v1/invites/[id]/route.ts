import { NextResponse } from "next/server";
import { routeId, toApiErrorResponse } from "@/lib/api/http";
import { getGameInvite } from "@/lib/booking/reads";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

// Public: the game behind an invite link, as a stranger may see it. The web page at /g/[id]
// reads the same function.
export async function GET(req: Request, { params }: Ctx) {
  try {
    const id = await routeId(params);
    return NextResponse.json({ invite: await getGameInvite(id) });
  } catch (err) {
    return toApiErrorResponse(err, req);
  }
}
