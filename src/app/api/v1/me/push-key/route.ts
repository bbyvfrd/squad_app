import { NextResponse } from "next/server";
import { mutationContext, toApiErrorResponse } from "@/lib/api/http";
import { assertBrowserMutation } from "@/lib/auth/csrf";
import { requireUser } from "@/lib/auth/session";
import { ensurePublicKey } from "@/lib/notifications/subscriptions";

export const dynamic = "force-dynamic";

// PUT and not GET: the first call ever makes the key.
export async function PUT(req: Request) {
  try {
    await requireUser(req);
    assertBrowserMutation(req, mutationContext(req));
    // behind a proxy req.url has the inner address; a browser's Origin, just checked, the real one
    const { origin } = new URL(req.headers.get("origin") ?? req.url);
    return NextResponse.json({ push: { publicKey: await ensurePublicKey(origin) } });
  } catch (err) {
    return toApiErrorResponse(err, req);
  }
}
