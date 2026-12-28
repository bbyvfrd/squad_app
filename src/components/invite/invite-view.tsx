import { Banner } from "@/components/booking/banner";
import { ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Link } from "@/components/ui/link";
import { SkillTag } from "@/components/ui/skill-tag";
import { SportGlyph, SportTint } from "@/components/ui/sport-chip";
import { Spots } from "@/components/ui/spots";
import { StatusBadge } from "@/components/ui/status-badge";
import { withNext } from "@/lib/auth/routing";
import { inviteState, type InviteState } from "@/lib/booking/invite";
import { formatDayLong, formatTimeRange } from "@/lib/booking/time";
import type { GameInvite } from "@/lib/booking/types";
import { startedTitle } from "@/lib/booking/view";
import { cn } from "@/lib/ui/cn";
import { sportLabel } from "@/lib/ui/mappings";
import { venuePlace } from "@/lib/venues/format";

export type InviteViewer = "visitor" | "undecided" | "venue"; // a player never gets here

const CLOSED: Record<Exclude<InviteState, "open">, React.ComponentProps<typeof Banner>> = {
  full: {
    tone: "neutral",
    icon: "groups",
    title: "This game is full",
    msg: "Join the waitlist. When a spot opens, the organizer decides who gets it.",
  },
  cancelled: {
    tone: "error",
    icon: "event_busy",
    title: "This game was cancelled",
    msg: "There are other games to join.",
  },
  started: {
    tone: "neutral",
    icon: "schedule",
    title: "This game has started",
    msg: "Requests are closed.",
  },
};

export function InviteBrand() {
  return (
    <Link href="/" className="iv-brand">
      <span className="iv-mark" aria-hidden />
      SQUAD
    </Link>
  );
}

// The game detail screen for someone who can't open it yet: the same parts in the same
// order, with only what GameInvite has.
export function InviteView({
  game,
  viewer,
  now,
}: {
  game: GameInvite;
  viewer: InviteViewer;
  now: string; // the server's render time, ISO 8601
}) {
  const state = inviteState(game);
  const { venue, locationText, city } = game;
  // Never straight to a page in /app: the router would fetch it ahead of time, signed out, and
  // keep its "sign in first" answer for after the sign-up.
  const join = viewer === "undecided" ? "/intent" : "/signup";
  const detail = `/app/games/${game.id}`;
  return (
    <>
      <SportTint sport={game.sport} className={cn("v1-hero", state === "cancelled" && "is-muted")}>
        <div className="v1-hero-top">
          <InviteBrand />
          <StatusBadge kind="game" status={game.status} started={game.started} />
        </div>
        <div className="v1-hero-bottom">
          <SportGlyph sport={game.sport} className="v1-hero-glyph" />
          <span className="v1-hero-kicker">{sportLabel(game.sport)}</span>
        </div>
      </SportTint>

      <div className="v1-titleblock">
        <p className="iv-invited">Game by {game.organizerFirstName}</p>
        <h1 className="v1-title">{game.title}</h1>
        <SkillTag level={game.skillLevel} />
      </div>

      <div className="v1-info">
        <div className="v1-infocard">
          <span className="v1-info-ic">
            <Icon name="event" size={24} />
          </span>
          <div className="v1-info-body">
            <div className="v1-info-title">{formatDayLong(game.startsAt, now)}</div>
            <div className="v1-info-sub">{formatTimeRange(game.startsAt, game.endsAt)}</div>
          </div>
        </div>
        <div className="v1-infocard">
          <span className="v1-info-ic">
            <Icon name={venue ? "stadium" : "location_on"} size={24} />
          </span>
          <div className="v1-info-body">
            <div className={cn("v1-info-title", !locationText && "is-unset")}>
              {venue?.name ?? locationText ?? "Location not set"}
            </div>
            {venue ? (
              <div className="v1-info-sub">{venuePlace(venue)}</div>
            ) : (
              locationText && city && <div className="v1-info-sub">{city.name}</div>
            )}
          </div>
        </div>
      </div>

      <div className="iv-spots">
        <Spots
          taken={game.confirmedCount}
          capacity={game.capacity}
          cancelled={state === "cancelled"}
          past={game.started}
        />
      </div>

      <div className="v1-action iv-action">
        {state !== "open" && (
          <Banner
            {...CLOSED[state]}
            title={state === "started" ? startedTitle(game, now) : CLOSED[state].title}
          />
        )}
        {viewer === "venue" ? (
          <p className="v1-note">You are signed in as a venue. Games are for player accounts.</p>
        ) : state === "cancelled" || state === "started" ? (
          <ButtonLink href={withNext(join, "/app/games")}>Find another game</ButtonLink>
        ) : (
          <>
            <ButtonLink href={withNext(join, detail)}>
              {state === "full" ? "Join the waitlist" : "Request a spot"}
            </ButtonLink>
            {viewer === "visitor" && (
              <>
                <ButtonLink href={withNext("/signin", detail)} variant="outline">
                  I have an account
                </ButtonLink>
                <p className="v1-note">Create a free account and you come back to this game.</p>
              </>
            )}
          </>
        )}
      </div>
    </>
  );
}
