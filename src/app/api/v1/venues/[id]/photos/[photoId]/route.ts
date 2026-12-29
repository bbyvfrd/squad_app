import { photoResponse, toApiErrorResponse } from "@/lib/api/http";
import { requireUser } from "@/lib/auth/session";
import { idSchema } from "@/lib/booking/schemas";
import { VenueError } from "@/lib/venues/errors";
import { readVenuePhoto } from "@/lib/venues/photos";
import { photoSizeSchema } from "@/lib/venues/schemas";

export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string; photoId: string }> },
) {
  try {
    await requireUser(req);
    const { id, photoId } = await params;
    if (![id, photoId].every((v) => idSchema.safeParse(v).success)) {
      throw new VenueError("NOT_FOUND");
    }
    const size = photoSizeSchema.safeParse(new URL(req.url).searchParams.get("size") ?? undefined);
    if (!size.success) throw new VenueError("INVALID_INPUT");
    return photoResponse(await readVenuePhoto(id, photoId, size.data), true);
  } catch (err) {
    return toApiErrorResponse(err, req);
  }
}
