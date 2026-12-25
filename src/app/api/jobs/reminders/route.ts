import { NextResponse } from "next/server";
import { sendDueReminders } from "@/lib/notifications/reminders";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Called every ten minutes by the database (scripts/schedule-reminders.mjs). Public, like
// /api/health: it takes no input, tells nothing, and only does what is due, once, whoever
// calls and however often. So there is no secret to set up in every environment.
export async function POST() {
  try {
    await sendDueReminders();
    return NextResponse.json({ status: "ok" });
  } catch {
    console.warn(JSON.stringify({ event: "job_error", job: "reminders" }));
    return NextResponse.json({ status: "failed" }, { status: 500 });
  }
}
