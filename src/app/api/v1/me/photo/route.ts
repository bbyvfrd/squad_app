import { NextResponse } from "next/server";
import { mutationContext, readFile, toApiErrorResponse } from "@/lib/api/http";
import { assertBrowserMutation } from "@/lib/auth/csrf";
import { requireUser } from "@/lib/auth/session";
import { PHOTO_MAX_BYTES } from "@/lib/profile/avatars";
import { ProfileError } from "@/lib/profile/errors";
import { removePhoto, setPhoto } from "@/lib/profile/photos";
import { getProfile } from "@/lib/profile/reads";

export const dynamic = "force-dynamic";

// The body is the photo itself.
export async function PUT(req: Request) {
  try {
    const user = await requireUser(req);
    assertBrowserMutation(req, mutationContext(req));
    const bytes = await readFile(req, PHOTO_MAX_BYTES);
    if (!bytes) throw new ProfileError("PHOTO_TOO_LARGE");
    await setPhoto(user.id, bytes);
    return NextResponse.json({ profile: await getProfile(user) });
  } catch (err) {
    return toApiErrorResponse(err, req);
  }
}

export async function DELETE(req: Request) {
  try {
    const user = await requireUser(req);
    assertBrowserMutation(req, mutationContext(req));
    await removePhoto(user.id);
    return new NextResponse(null, { status: 204 });
  } catch (err) {
    return toApiErrorResponse(err, req);
  }
}
