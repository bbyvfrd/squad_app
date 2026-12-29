import { NextResponse } from "next/server";
import { mutationContext, readFile, readJson, routeId, toApiErrorResponse } from "@/lib/api/http";
import { assertBrowserMutation } from "@/lib/auth/csrf";
import { requireUser } from "@/lib/auth/session";
import { idSchema } from "@/lib/booking/schemas";
import { VenueError } from "@/lib/venues/errors";
import { addVenuePhoto, arrangeVenuePhotos } from "@/lib/venues/photos";
import { photoOrderSchema } from "@/lib/venues/schemas";
import { PHOTO_MAX_BYTES } from "@/lib/venues/types";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

const notFound = () => new VenueError("NOT_FOUND");

// The body is the photo itself.
export async function POST(req: Request, { params }: Ctx) {
  try {
    const user = await requireUser(req);
    assertBrowserMutation(req, mutationContext(req));
    const id = await routeId(params, notFound);
    const key = req.headers.get("idempotency-key");
    if (key !== null && !idSchema.safeParse(key).success) throw new VenueError("INVALID_INPUT");
    const bytes = await readFile(req, PHOTO_MAX_BYTES);
    if (!bytes) throw new VenueError("PHOTO_TOO_LARGE");
    const { photo, existing } = await addVenuePhoto(user.id, id, bytes, key ?? undefined);
    // 200 tells the caller this is a replay: an earlier request added it
    return NextResponse.json({ photo }, { status: existing ? 200 : 201 });
  } catch (err) {
    return toApiErrorResponse(err, req);
  }
}

// The photos to keep, in their new order: one left out is deleted.
export async function PUT(req: Request, { params }: Ctx) {
  try {
    const user = await requireUser(req);
    assertBrowserMutation(req, mutationContext(req));
    const id = await routeId(params, notFound);
    const body = photoOrderSchema.safeParse(await readJson(req));
    if (!body.success) throw new VenueError("INVALID_INPUT");
    return NextResponse.json({ photos: await arrangeVenuePhotos(user.id, id, body.data.ids) });
  } catch (err) {
    return toApiErrorResponse(err, req);
  }
}
