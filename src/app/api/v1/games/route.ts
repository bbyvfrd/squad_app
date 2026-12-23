import { NextResponse } from "next/server";
import { mutationContext, readJson, toApiErrorResponse } from "@/lib/api/http";
import { assertBrowserMutation } from "@/lib/auth/csrf";
import { requireUser } from "@/lib/auth/session";
import { BookingError } from "@/lib/booking/errors";
import { createGame } from "@/lib/booking/games";
import { listOpenGames } from "@/lib/booking/reads";
import { createGameSchema, idSchema, listGamesQuerySchema } from "@/lib/booking/schemas";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const user = await requireUser(req);
    const query = listGamesQuerySchema.safeParse(Object.fromEntries(new URL(req.url).searchParams));
    if (!query.success) throw new BookingError("INVALID_INPUT");
    return NextResponse.json(await listOpenGames(user.id, query.data));
  } catch (err) {
    return toApiErrorResponse(err, req);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser(req);
    assertBrowserMutation(req, mutationContext(req));
    const body = createGameSchema.safeParse(await readJson(req));
    if (!body.success) throw new BookingError("INVALID_INPUT");
    const key = req.headers.get("idempotency-key");
    if (key !== null && !idSchema.safeParse(key).success) throw new BookingError("INVALID_INPUT");
    const { id, existing } = await createGame(user.id, body.data, key ?? undefined);
    // 200 tells the caller this is a replay: the game was made by an earlier request
    return NextResponse.json({ game: { id } }, { status: existing ? 200 : 201 });
  } catch (err) {
    return toApiErrorResponse(err, req);
  }
}
