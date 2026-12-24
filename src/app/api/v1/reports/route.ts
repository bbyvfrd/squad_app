import { NextResponse } from "next/server";
import { mutationContext, readJson, toApiErrorResponse } from "@/lib/api/http";
import { assertBrowserMutation } from "@/lib/auth/csrf";
import { requireUser } from "@/lib/auth/session";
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
    // There are no messages yet. Game chat reads the message here, as the reporter may see
    // it, and passes it to reportPlayer, which keeps its text.
    if (body.data.messageId) throw new SafetyError("INVALID_INPUT");
    const report = await reportPlayer(user.id, body.data);
    return NextResponse.json({ report }, { status: 201 });
  } catch (err) {
    return toApiErrorResponse(err, req);
  }
}
