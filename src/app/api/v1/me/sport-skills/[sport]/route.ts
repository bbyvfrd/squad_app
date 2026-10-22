import { NextResponse } from "next/server";
import { mutationContext, readJson, toApiErrorResponse } from "@/lib/api/http";
import { assertBrowserMutation } from "@/lib/auth/csrf";
import { requireUser } from "@/lib/auth/session";
import { BookingError } from "@/lib/booking/errors";
import { sportParamSchema, sportSkillSchema } from "@/lib/booking/schemas";
import { setSportSkill } from "@/lib/booking/skills";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ sport: string }> };

export async function PUT(req: Request, { params }: Ctx) {
  try {
    const user = await requireUser(req);
    assertBrowserMutation(req, mutationContext(req));
    const sport = sportParamSchema.safeParse((await params).sport);
    const body = sportSkillSchema.safeParse(await readJson(req));
    if (!sport.success || !body.success) throw new BookingError("INVALID_INPUT");
    return NextResponse.json({ skill: await setSportSkill(user.id, sport.data, body.data.level) });
  } catch (err) {
    return toApiErrorResponse(err, req);
  }
}
