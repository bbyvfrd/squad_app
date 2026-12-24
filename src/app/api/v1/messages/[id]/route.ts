import { mutationContext, routeId, toApiErrorResponse } from "@/lib/api/http";
import { assertBrowserMutation } from "@/lib/auth/csrf";
import { requireUser } from "@/lib/auth/session";
import { ChatError } from "@/lib/chat/errors";
import { removeMessage } from "@/lib/chat/writes";

export const dynamic = "force-dynamic";

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser(req);
    assertBrowserMutation(req, mutationContext(req));
    await removeMessage(user.id, await routeId(params, () => new ChatError("NOT_FOUND")));
    return new Response(null, { status: 204 });
  } catch (err) {
    return toApiErrorResponse(err, req);
  }
}
