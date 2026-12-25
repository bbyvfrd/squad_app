import { NextResponse } from "next/server";
import { renewSpots } from "@/lib/places/renew";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Called with the reminders by the database (scripts/schedule-jobs.mjs). Public for the same
// reasons: it takes no input, tells nothing, and only does what is due.
export async function POST() {
  try {
    await renewSpots();
    return NextResponse.json({ status: "ok" });
  } catch {
    console.warn(JSON.stringify({ event: "job_error", job: "places" }));
    return NextResponse.json({ status: "failed" }, { status: 500 });
  }
}
