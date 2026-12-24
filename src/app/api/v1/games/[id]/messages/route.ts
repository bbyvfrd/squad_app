import { NextResponse } from "next/server";
import { mutationContext, readJson, routeId, toApiErrorResponse } from "@/lib/api/http";
import { assertBrowserMutation } from "@/lib/auth/csrf";
import { requireUser } from "@/lib/auth/session";
import { idSchema } from "@/lib/booking/schemas";
import { ChatError } from "@/lib/chat/errors";
import { readChat } from "@/lib/chat/reads";
import { readChatQuerySchema, sendMessageSchema } from "@/lib/chat/schemas";
import { sendMessage } from "@/lib/chat/writes";

export const dynamic = "force-dynamic";
export const maxDuration = 30; // the phones are told after a short wait (QUIET_WAIT_MS)
type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: Request, { params }: Ctx) {
  try {
    const user = await requireUser(req);
    const id = await routeId(params, () => new ChatError("NOT_FOUND"));
    const query = readChatQuerySchema.safeParse(Object.fromEntries(new URL(req.url).searchParams));
    if (!query.success) throw new ChatError("INVALID_INPUT");
    return NextResponse.json(await readChat(user.id, id, query.data));
  } catch (err) {
    return toApiErrorResponse(err, req);
  }
}

export async function POST(req: Request, { params }: Ctx) {
  try {
    const user = await requireUser(req);
    assertBrowserMutation(req, mutationContext(req));
    const id = await routeId(params, () => new ChatError("NOT_FOUND"));
    const body = sendMessageSchema.safeParse(await readJson(req));
    if (!body.success) throw new ChatError("INVALID_INPUT");
    const key = req.headers.get("idempotency-key");
    if (key !== null && !idSchema.safeParse(key).success) throw new ChatError("INVALID_INPUT");
    const { message, existing } = await sendMessage(user.id, id, body.data.body, key ?? undefined);
    // 200 tells the caller this is a replay: an earlier request had sent it
    return NextResponse.json({ message }, { status: existing ? 200 : 201 });
  } catch (err) {
    return toApiErrorResponse(err, req);
  }
}
