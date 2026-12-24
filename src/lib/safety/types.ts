// src/lib/safety/types.ts
// Reporting and blocking (account safety spec). Pure: safe in server and browser code.
import type { Person } from "@/lib/booking/types";

// In the order the sheet shows them, mirroring the report_reason enum (schema.ts).
export const REPORT_REASONS = ["harassment", "unsafe", "fake", "spam", "other"] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export const REASON_LABELS: Record<ReportReason, string> = {
  harassment: "Rude or threatening",
  unsafe: "Unsafe behavior at a game",
  fake: "Not who they say they are",
  spam: "Spam or advertising",
  other: "Something else",
};

export const DETAILS_MAX = 1000;

export type BlockedPerson = Person & { blockedAt: string }; // ISO 8601 UTC
