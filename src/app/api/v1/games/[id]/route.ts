import { NextResponse } from "next/server";
import { mutationContext, readJson, routeId, toApiErrorResponse } from "@/lib/api/http";
import { assertBrowserMutation } from "@/lib/auth/csrf";
import { requireUser } from "@/lib/auth/session";
import { BookingError } from "@/lib/booking/errors";
import { cancelGame, updateGame } from "@/lib/booking/games";
import { getGameDetail } from "@/lib/booking/reads";
import { gameActionSchema } from "@/lib/booking/schemas";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: Request, { params }: Ctx) {
  try {
    const user = await requireUser(req);
    const id = await routeId(params);
    return NextResponse.json({ game: await getGameDetail(user.id, id) });
  } catch (err) {
    return toApiErrorResponse(err, req);
  }
}

export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const user = await requireUser(req);
    assertBrowserMutation(req, mutationContext(req));
    const id = await routeId(params);
    const body = gameActionSchema.safeParse(await readJson(req));
    if (!body.success) throw new BookingError("INVALID_INPUT");
    const { action, ...changes } = body.data;
    if (action === "edit") {
      await updateGame(user.id, id, changes);
      return NextResponse.json({ game: { id } });
    }
    await cancelGame(user.id, id);
    return NextResponse.json({ game: { id, status: "cancelled" } });
  } catch (err) {
    return toApiErrorResponse(err, req);
  }
}
