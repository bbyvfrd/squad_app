import { NextResponse } from "next/server";
import {
  mutationContext,
  photoResponse,
  readFile,
  routeId,
  toApiErrorResponse,
} from "@/lib/api/http";
import { assertBrowserMutation } from "@/lib/auth/csrf";
import { requireUser } from "@/lib/auth/session";
import { VenueError } from "@/lib/venues/errors";
import { readVenuePhoto, removeVenuePhoto, setVenuePhoto } from "@/lib/venues/photos";
import { photoSizeSchema } from "@/lib/venues/schemas";
import { PHOTO_MAX_BYTES } from "@/lib/venues/types";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

const notFound = () => new VenueError("NOT_FOUND");

export async function GET(req: Request, { params }: Ctx) {
  try {
    await requireUser(req);
    const id = await routeId(params, notFound);
    const query = new URL(req.url).searchParams;
    const size = photoSizeSchema.safeParse(query.get("size") ?? undefined);
    if (!size.success) throw new VenueError("INVALID_INPUT");
    const { photoId, bytes } = await readVenuePhoto(id, size.data);
    return photoResponse(bytes, query.get("v") === photoId);
  } catch (err) {
    return toApiErrorResponse(err, req);
  }
}

// The body is the photo itself.
export async function PUT(req: Request, { params }: Ctx) {
  try {
    const user = await requireUser(req);
    assertBrowserMutation(req, mutationContext(req));
    const id = await routeId(params, notFound);
    const bytes = await readFile(req, PHOTO_MAX_BYTES);
    if (!bytes) throw new VenueError("PHOTO_TOO_LARGE");
    return NextResponse.json({ photo: await setVenuePhoto(user.id, id, bytes) });
  } catch (err) {
    return toApiErrorResponse(err, req);
  }
}

export async function DELETE(req: Request, { params }: Ctx) {
  try {
    const user = await requireUser(req);
    assertBrowserMutation(req, mutationContext(req));
    await removeVenuePhoto(user.id, await routeId(params, notFound));
    return new NextResponse(null, { status: 204 });
  } catch (err) {
    return toApiErrorResponse(err, req);
  }
}
