import { NextResponse } from "next/server";
import { mutationContext, routeId, toApiErrorResponse } from "@/lib/api/http";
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
    // An address with an older `v` still gets today's photo, but must not keep it.
    const current = query.get("v") === photoId;
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        "content-type": "image/webp",
        "cache-control": current ? "private, max-age=31536000, immutable" : "private, no-cache",
        "x-content-type-options": "nosniff",
      },
    });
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
    return NextResponse.json({ photo: await setVenuePhoto(user.id, id, await readPhoto(req)) });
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

// Stops at the limit, whatever length the request claims.
async function readPhoto(req: Request): Promise<Uint8Array> {
  const chunks: Uint8Array[] = [];
  let total = 0;
  const reader = req.body?.getReader();
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > PHOTO_MAX_BYTES) {
      await reader.cancel();
      throw new VenueError("PHOTO_TOO_LARGE");
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}
