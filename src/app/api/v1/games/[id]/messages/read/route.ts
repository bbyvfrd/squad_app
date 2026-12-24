import { NextResponse } from "next/server";
import { mutationContext, readJson, routeId, toApiErrorResponse } from "@/lib/api/http";
import { assertBrowserMutation } from "@/lib/auth/csrf";
import { requireUser } from "@/lib/auth/session";
import { ChatError } from "@/lib/chat/errors";
import { markReadSchema } from "@/lib/chat/schemas";
import { markRead } from "@/lib/chat/writes";

export const dynamic = "force-dynamic";

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser(req);
    assertBrowserMutation(req, mutationContext(req));
    const id = await routeId(params, () => new ChatError("NOT_FOUND"));
    const body = markReadSchema.safeParse(await readJson(req));
    if (!body.success) throw new ChatError("INVALID_INPUT");
    return NextResponse.json({ read: { seq: await markRead(user.id, id, body.data.seq) } });
  } catch (err) {
    return toApiErrorResponse(err, req);
  }
}
