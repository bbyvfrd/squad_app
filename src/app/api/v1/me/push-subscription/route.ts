import { NextResponse } from "next/server";
import { mutationContext, readJson, toApiErrorResponse } from "@/lib/api/http";
import { assertBrowserMutation } from "@/lib/auth/csrf";
import { requireUser } from "@/lib/auth/session";
import { BookingError } from "@/lib/booking/errors";
import { subscriptionSchema } from "@/lib/notifications/schemas";
import { saveSubscription } from "@/lib/notifications/subscriptions";

export const dynamic = "force-dynamic";

// There is no DELETE: a browser that unsubscribes tells its push service, which answers the
// next send with "gone", and the row goes then.
export async function PUT(req: Request) {
  try {
    const user = await requireUser(req);
    assertBrowserMutation(req, mutationContext(req));
    const body = subscriptionSchema.safeParse(await readJson(req));
    if (!body.success) throw new BookingError("INVALID_INPUT");
    await saveSubscription(user.id, body.data);
    return NextResponse.json({ push: { saved: true } });
  } catch (err) {
    return toApiErrorResponse(err, req);
  }
}
