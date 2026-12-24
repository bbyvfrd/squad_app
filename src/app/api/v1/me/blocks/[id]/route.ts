import { NextResponse } from "next/server";
import { mutationContext, routeId, toApiErrorResponse } from "@/lib/api/http";
import { assertBrowserMutation } from "@/lib/auth/csrf";
import { requireUser } from "@/lib/auth/session";
import { SafetyError } from "@/lib/safety/errors";
import { blockPlayer, unblockPlayer } from "@/lib/safety/writes";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

const noPlayer = () => new SafetyError("NOT_FOUND");

// `id` is the other player's. Both are safe to repeat.
export async function PUT(req: Request, { params }: Ctx) {
  try {
    const user = await requireUser(req);
    assertBrowserMutation(req, mutationContext(req));
    const id = await routeId(params, noPlayer);
    await blockPlayer(user.id, id);
    return NextResponse.json({ block: { id } });
  } catch (err) {
    return toApiErrorResponse(err, req);
  }
}

export async function DELETE(req: Request, { params }: Ctx) {
  try {
    const user = await requireUser(req);
    assertBrowserMutation(req, mutationContext(req));
    await unblockPlayer(user.id, await routeId(params, noPlayer));
    return new NextResponse(null, { status: 204 });
  } catch (err) {
    return toApiErrorResponse(err, req);
  }
}
