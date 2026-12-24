import { photoResponse, routeId, toApiErrorResponse } from "@/lib/api/http";
import { requireUser } from "@/lib/auth/session";
import { ProfileError } from "@/lib/profile/errors";
import { readPhoto } from "@/lib/profile/photos";
import { photoSizeSchema } from "@/lib/profile/schemas";

export const dynamic = "force-dynamic";

// Anyone signed in sees it, as they see the name next to it.
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireUser(req);
    const id = await routeId(params, () => new ProfileError("NOT_FOUND"));
    const query = new URL(req.url).searchParams;
    const size = photoSizeSchema.safeParse(query.get("size") ?? undefined);
    if (!size.success) throw new ProfileError("INVALID_INPUT");
    const { photoId, bytes } = await readPhoto(id, size.data);
    return photoResponse(bytes, query.get("v") === photoId);
  } catch (err) {
    return toApiErrorResponse(err, req);
  }
}
