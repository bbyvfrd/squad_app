import { NextResponse } from "next/server";
import { toApiErrorResponse } from "@/lib/api/http";
import { requireUser } from "@/lib/auth/session";
import { BookingError } from "@/lib/booking/errors";
import { listMyGames } from "@/lib/booking/reads";
import { myGamesQuerySchema } from "@/lib/booking/schemas";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const user = await requireUser(req);
    const query = myGamesQuerySchema.safeParse(Object.fromEntries(new URL(req.url).searchParams));
    if (!query.success) throw new BookingError("INVALID_INPUT");
    return NextResponse.json({ items: await listMyGames(user.id, query.data) });
  } catch (err) {
    return toApiErrorResponse(err, req);
  }
}
