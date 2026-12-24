import { NextResponse } from "next/server";
import { mutationContext, readJson, toApiErrorResponse } from "@/lib/api/http";
import { assertBrowserMutation } from "@/lib/auth/csrf";
import { requireUser } from "@/lib/auth/session";
import { BookingError } from "@/lib/booking/errors";
import { markSeen } from "@/lib/notifications/notify";
import { countUnread, listNotifications } from "@/lib/notifications/reads";
import { seenSchema } from "@/lib/notifications/schemas";

export const dynamic = "force-dynamic";

const unreadOf = async (id: string) => (await countUnread([id])).get(id) ?? 0;

export async function GET(req: Request) {
  try {
    const user = await requireUser(req);
    const [items, unread] = await Promise.all([listNotifications(user.id), unreadOf(user.id)]);
    return NextResponse.json({ items, unread });
  } catch (err) {
    return toApiErrorResponse(err, req);
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireUser(req);
    assertBrowserMutation(req, mutationContext(req));
    const body = seenSchema.safeParse(await readJson(req));
    if (!body.success) throw new BookingError("INVALID_INPUT");
    await markSeen(user.id, body.data);
    return NextResponse.json({ notifications: { unread: await unreadOf(user.id) } });
  } catch (err) {
    return toApiErrorResponse(err, req);
  }
}
