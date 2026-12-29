// THE single product↔design reconciliation point. Product code speaks DB keys;
// design classes are derived here and nowhere else.
import type { SkillLevel, SportKey } from "@/lib/booking/types";
import type { ViewerBadgeKey } from "@/lib/booking/view";
import type { AmenityKey } from "@/lib/venues/types";
import type { IconName } from "./icon-names";

// DB seed keys (migrations/0001_signup_trigger_and_sports_seed.sql) and the
// skill_level enum, owned by the booking vocabulary and re-exported for the UI.
export type { SkillLevel, SportKey };

export const SPORT_UI: Record<SportKey, { className: string; icon: IconName; label: string }> = {
  football: { className: "sq-sport-soccer", icon: "sports_soccer", label: "Football" }, // DB football ↔ CSS soccer
  basketball: { className: "sq-sport-basketball", icon: "sports_basketball", label: "Basketball" },
  tennis: { className: "sq-sport-tennis", icon: "sports_tennis", label: "Tennis" },
  volleyball: { className: "sq-sport-volleyball", icon: "sports_volleyball", label: "Volleyball" },
  padel: { className: "sq-sport-padel", icon: "sports_tennis", label: "Padel" }, // closest Material glyph; swap if a padel glyph ships
  running: { className: "sq-sport-running", icon: "directions_run", label: "Running" },
  gym: { className: "sq-sport-gym", icon: "fitness_center", label: "Gym / Fitness" },
  swimming: { className: "sq-sport-swimming", icon: "pool", label: "Swimming" },
};

// The sport's display name for screen text, so screens never reach into SPORT_UI
// (its classes are consumed only by src/components/ui/).
export const sportLabel = (sport: SportKey): string => SPORT_UI[sport].label;
// The name in Home's narrow tiles, where "Gym / Fitness" takes two lines.
export const sportShortLabel = (sport: SportKey): string =>
  sport === "gym" ? "Gym" : sportLabel(sport);
// The name as it reads inside a sentence: "gym", not "gym / fitness".
export const sportInSentence = (sport: SportKey): string =>
  sport === "gym" ? "gym" : sportLabel(sport).toLowerCase();
export const sportIcon = (sport: SportKey): IconName => SPORT_UI[sport].icon;

// What a venue has, as its owner's form and its page name it.
export const AMENITY_UI: Record<AmenityKey, { icon: IconName; label: string }> = {
  parking: { icon: "local_parking", label: "Parking" },
  changing_rooms: { icon: "checkroom", label: "Changing rooms" },
  showers: { icon: "shower", label: "Showers" },
  toilets: { icon: "wc", label: "Toilets" },
  lights: { icon: "lightbulb", label: "Lights" },
  indoor: { icon: "roofing", label: "Indoor or covered" },
  gear_rental: { icon: "apparel", label: "Gear rental" },
  cafe: { icon: "local_cafe", label: "Cafe" },
};

// skill_level enum (schema.ts) → .sq-skill tier class.
export const SKILL_UI: Record<SkillLevel, string> = {
  beginner: "lv-1",
  intermediate: "lv-2",
  amateur: "lv-3",
  advanced: "lv-4",
  professional: "lv-5",
};

export const SKILL_LABEL: Record<SkillLevel, string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  amateur: "Amateur",
  advanced: "Advanced",
  professional: "Professional",
};

type BadgeSpec = { className: string; label: string };

// participation_status → .sq-badge variant. Copy per docs/design/design-system.md:
// A request in a full game is on its waitlist, which only VIEWER_BADGE says: the status
// alone doesn't know that the game is full.
export type ParticipationStatus = "requested" | "approved" | "declined" | "cancelled";
export const PARTICIPATION_BADGE: Record<ParticipationStatus, BadgeSpec> = {
  requested: { className: "is-waiting", label: "Pending" },
  approved: { className: "is-open", label: "Confirmed" },
  declined: { className: "is-full", label: "Declined" }, // jet/neutral treatment — clear, not aggressive
  cancelled: { className: "is-cancelled", label: "Cancelled" },
};

export type GameStatus = "open" | "full" | "cancelled";
export const GAME_BADGE: Record<GameStatus, BadgeSpec> = {
  open: { className: "is-open", label: "Open" },
  full: { className: "is-full", label: "Full" },
  cancelled: { className: "is-cancelled", label: "Cancelled" },
};

// The viewer's relationship to a game (detail, cards, rows). Canonical .sq-badge
// variants only; the design's is-pending/is-confirmed/is-declined are visually
// equivalent and go upstream later (design/screens/core-loop/README.md).
export const VIEWER_BADGE: Record<ViewerBadgeKey, BadgeSpec> = {
  hosting: { className: "is-host", label: "Hosting" },
  pending: { className: "is-waiting", label: "Pending" },
  waitlisted: { className: "is-waiting", label: "Waitlist" },
  confirmed: { className: "is-open", label: "Confirmed" },
  declined: { className: "is-full", label: "Declined" },
  cancelled: { className: "is-cancelled", label: "Cancelled" },
  removed: { className: "is-full", label: "Removed" },
};

// The time or place of a game changed, and its player hasn't seen it yet.
export const CHANGED_BADGE: BadgeSpec = { className: "is-info", label: "Changed" };
