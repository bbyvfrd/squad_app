import { NextResponse } from "next/server";
import { mutationContext, readJson, toApiErrorResponse } from "@/lib/api/http";
import { assertBrowserMutation } from "@/lib/auth/csrf";
import { requireUser } from "@/lib/auth/session";
import { messageForReport } from "@/lib/chat/reads";
import { SafetyError } from "@/lib/safety/errors";
import { reportSchema } from "@/lib/safety/schemas";
import { reportPlayer } from "@/lib/safety/writes";

export const dynamic = "force-dynamic";

// Reports a player, and with messageId one of their messages.
export async function POST(req: Request) {
  try {
    const user = await requireUser(req);
    assertBrowserMutation(req, mutationContext(req));
    const body = reportSchema.safeParse(await readJson(req));
    if (!body.success) throw new SafetyError("INVALID_INPUT");
    const { messageId } = body.data;
    const message = messageId ? await messageForReport(user.id, messageId) : undefined;
    const report = await reportPlayer(user.id, body.data, message);
    return NextResponse.json({ report }, { status: 201 });
  } catch (err) {
    return toApiErrorResponse(err, req);
  }
}
