"use client";

import { useId, useRef, useState, useTransition } from "react";
import { ChatRow } from "@/components/chat/chat-row";
import { Link } from "@/components/ui/link";
import { useRouter } from "next/navigation";
import { InviteRow, ShareButton } from "@/components/invite/share-game";
import { PlaceMap } from "@/components/map/place-map";
import { PersonSheet } from "@/components/safety/person-sheet";
import { Avatar } from "@/components/ui/avatar";
import { Button, ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { IconButton } from "@/components/ui/icon-button";
import { SkillTag } from "@/components/ui/skill-tag";
import { SportGlyph, SportTint } from "@/components/ui/sport-chip";
import { Spots } from "@/components/ui/spots";
import { StatusBadge } from "@/components/ui/status-badge";
import { toast } from "@/components/ui/toast";
import { DELETED_NAME } from "@/lib/account/types";
import { attemptWrite, bookingClient } from "@/lib/booking/client";
import { isIn } from "@/lib/booking/rules";
import { formatDayLong, formatTimeRange } from "@/lib/booking/time";
import type { GameDetail, Person } from "@/lib/booking/types";
import {
  detailState,
  type DetailState,
  nothingPending,
  placeLine,
  startedTitle,
} from "@/lib/booking/view";
import { cn } from "@/lib/ui/cn";
import { venuePlace } from "@/lib/venues/format";
import { sportLabel } from "@/lib/ui/mappings";
import { Banner } from "./banner";
import { ConfirmSheet, type ConfirmKind } from "./confirm-sheet";
import { GameChangeNotice } from "./game-change";
import { BackToList, ReturnHere } from "./list-return";
import { PlayAgainLink } from "./play-again";
import { RequestFlow } from "./request-flow";
import { useFocusAfterWrite } from "./use-focus-after-write";

// The destructive action each state offers, and the toast once it is done.
const CONFIRM_FOR: Partial<Record<DetailState, keyof typeof DONE>> = {
  pending: "cancelRequest",
  waitlisted: "leaveWaitlist",
  confirmed: "leave",
  orgActive: "cancelGame",
};
const DONE = {
  cancelRequest: { message: "Request cancelled", variant: "warning" },
  leaveWaitlist: { message: "You left the waitlist", variant: "warning" },
  leave: { message: "You left the game", variant: "warning" },
  cancelGame: { message: "Game cancelled", variant: "error" },
} as const;

// Port of GameDetail (design/screens/core-loop/screens-detail.jsx). The hero band and
// glyph take the sport hue through the ui SportTint and SportGlyph.
export function DetailView({
  game,
  pendingNames,
  unread,
  now,
  viewerId,
}: {
  game: GameDetail;
  pendingNames?: string[]; // organizer only: who is waiting for an answer
  unread?: number; // messages in the chat, for those who are in it
  now: string; // the server's render time, ISO 8601
  viewerId?: string; // without it nobody can be reported or blocked from here
}) {
  const router = useRouter();
  const [person, setPerson] = useState<Person | null>(null); // whose options are open
  // Not oneself, and not an account that is gone.
  const canOpen = (p: Person) => !!viewerId && p.id !== viewerId && p.name !== DELETED_NAME;
  const [requesting, setRequesting] = useState(false);
  const [confirming, setConfirming] = useState<ConfirmKind | null>(null);
  const state = detailState(game);
  const organizing = game.viewer.role === "organizer";
  const organizer = game.organizer.name;
  const inviting = game.status === "open" && !game.started; // there is a spot to ask for
  const confirmKind = CONFIRM_FOR[state];
  // The old action stays on screen until the refreshed data lands, so hold it.
  const [refreshing, startRefresh] = useTransition();
  // the action area holds the new status, so a finished write lands there
  const actionRef = useRef<HTMLDivElement>(null);
  const statusId = useId();
  // the two states with only a button have no status text to be named by
  const hasStatus = state !== "request" && state !== "orgActive";
  const focusAfterWrite = useFocusAfterWrite(refreshing);
  const refresh = () => {
    focusAfterWrite(actionRef);
    startRefresh(() => router.refresh());
  };

  // A sheet belongs to the state it was opened in; it never comes back by itself.
  const [shownState, setShownState] = useState(state);
  if (shownState !== state) {
    setShownState(state);
    setConfirming(null);
    setRequesting(false);
  }

  async function confirmAction(kind: keyof typeof DONE) {
    const result = await attemptWrite(() =>
      // the participation on screen now, not the one from when the sheet opened
      kind === "cancelGame"
        ? bookingClient.cancelGame(game.id)
        : bookingClient.act(game.viewer.participationId!, "cancel"),
    );
    toast(result.error ? { message: result.error, variant: "error" } : DONE[kind]);
    setConfirming(null);
    if (result.refresh) refresh();
  }

  const requestButton = (
    <Button disabled={refreshing} onClick={() => setRequesting(true)}>
      {game.waitlist ? "Join waitlist" : "Request spot"}
    </Button>
  );
  let action: React.ReactNode;
  switch (state) {
    case "request":
      action = requestButton;
      break;
    case "pending":
      action = (
        <>
          <div id={statusId} className="v1-status">
            <StatusBadge kind="viewer" status="pending" />
            <span>
              Waiting for <b>{organizer}</b> to respond
            </span>
          </div>
          <Button
            disabled={refreshing}
            variant="outline"
            onClick={() => setConfirming("cancelRequest")}
          >
            Cancel request
          </Button>
        </>
      );
      break;
    case "waitlisted":
      action = (
        <>
          <div id={statusId} className="v1-status">
            <StatusBadge kind="viewer" status="waitlisted" />
            <span>
              {game.waitlist?.position && (
                <b>
                  Number {game.waitlist.position} of {game.waitlist.count}.
                </b>
              )}{" "}
              When a spot opens, {organizer} decides who gets it.
            </span>
          </div>
          <Button
            disabled={refreshing}
            variant="outline"
            onClick={() => setConfirming("leaveWaitlist")}
          >
            Leave waitlist
          </Button>
        </>
      );
      break;
    case "confirmed":
      action = (
        <>
          <div id={statusId} className="v1-status">
            <StatusBadge kind="viewer" status="confirmed" />
            <span>
              <b>You&apos;re in.</b> See you there.
            </span>
          </div>
          <Button disabled={refreshing} variant="outline" onClick={() => setConfirming("leave")}>
            Leave game
          </Button>
        </>
      );
      break;
    case "declined":
      action = (
        <div id={statusId} className="v1-status">
          <StatusBadge kind="viewer" status="declined" />
          <span>{organizer} declined your request.</span>
        </div>
      );
      break;
    case "cancelledByYou":
      action = (
        <>
          <div id={statusId} className="v1-status">
            <StatusBadge kind="viewer" status="cancelled" />
            <span>You cancelled your request.</span>
          </div>
          {requestButton}
        </>
      );
      break;
    case "removed":
      action = (
        <div id={statusId} className="v1-status">
          <StatusBadge kind="viewer" status="removed" />
          <span>{organizer} removed you from this game.</span>
        </div>
      );
      break;
    case "full":
      action = (
        <>
          {requestButton}
          <div id={statusId} className="v1-note">
            <Icon name="groups" size={16} />
            This game is full
            {!!game.waitlist?.count && ` · ${game.waitlist.count} on the waitlist`}
          </div>
        </>
      );
      break;
    case "gameCancelled":
      action = (
        <Banner
          id={statusId}
          tone="error"
          icon="event_busy"
          title="This game was cancelled"
          msg={`${organizer} cancelled it. Nothing more to do here.`}
        />
      );
      break;
    case "started":
      action = (
        <Banner
          id={statusId}
          tone="neutral"
          icon="schedule"
          title={startedTitle(game, now)}
          msg="Requests are closed."
        />
      );
      break;
    case "orgActive":
      action = (
        <>
          <ButtonLink href={`/app/games/${game.id}/edit`} variant="outline">
            <Icon name="edit" size={20} />
            Edit game
          </ButtonLink>
          <Button
            disabled={refreshing}
            variant="danger"
            onClick={() => setConfirming("cancelGame")}
          >
            Cancel game
          </Button>
        </>
      );
      break;
    case "orgCancelled":
      action = (
        <>
          <Banner
            id={statusId}
            tone="error"
            icon="event_busy"
            title="You cancelled this game"
            msg="Everyone sees it as cancelled."
          />
          <PlayAgainLink game={game} />
        </>
      );
      break;
    case "orgStarted":
      action = (
        <>
          <Banner
            id={statusId}
            tone="neutral"
            icon="schedule"
            title={startedTitle(game, now)}
            msg="Requests and changes are closed."
          />
          <PlayAgainLink game={game} />
        </>
      );
      break;
  }

  return (
    <div className="v1-scroll is-flush">
      <SportTint
        sport={game.sport}
        className={cn("v1-hero", game.status === "cancelled" && "is-muted")}
      >
        <div className="v1-hero-top">
          <BackToList fallback="/app/games" />
          <div className="v1-badges">
            {organizing && <StatusBadge kind="viewer" status="hosting" />}
            <StatusBadge kind="game" status={game.status} started={game.started} />
            {inviting && <ShareButton game={game} now={now} />}
          </div>
        </div>
        <div className="v1-hero-bottom">
          <SportGlyph sport={game.sport} className="v1-hero-glyph" />
          <span className="v1-hero-kicker">{sportLabel(game.sport)}</span>
        </div>
      </SportTint>

      <div className="v1-titleblock">
        <h1 className="v1-title">{game.title}</h1>
        <SkillTag level={game.skillLevel} />
      </div>

      {game.status === "cancelled" && (
        <div className="v1-pagebanner">
          <Banner
            tone="error"
            icon="event_busy"
            title="Cancelled"
            msg="This game is not happening."
          />
        </div>
      )}

      <GameChangeNotice game={game} now={now} disabled={refreshing} refresh={refresh} />

      <ReturnHere inItem className="v1-info">
        <div className="v1-infocard">
          <span className="v1-info-ic">
            <Icon name="event" size={24} />
          </span>
          <div className="v1-info-body">
            <div className="v1-info-title">{formatDayLong(game.startsAt, now)}</div>
            <div className="v1-info-sub">
              {formatTimeRange(game.startsAt, game.endsAt)}
              {game.endsAt ? "" : " · No end time"}
            </div>
          </div>
        </div>
        <Place game={game} />
      </ReturnHere>
      <GameMap game={game} />

      {organizing && <PendingRow game={game} names={pendingNames} />}
      {organizing && inviting && <InviteRow game={game} now={now} />}

      <div className="hm-sec">
        <h2 className="hm-sec-title">Who&apos;s going</h2>
      </div>
      <Roster game={game} canOpen={canOpen} onOpen={setPerson} />
      <ChatRow game={game} unread={unread} />

      {!organizing && (
        <>
          <div className="hm-sec">
            <h2 className="hm-sec-title">Organizer</h2>
          </div>
          <div className="v1-host">
            <Avatar picture={game.organizer.picture} className="v1-host-av" />
            <div>
              <div className="v1-host-name">{organizer}</div>
              <div className="v1-host-role">Organizer</div>
            </div>
            {canOpen(game.organizer) && (
              <IconButton
                icon="more_horiz"
                label={`Report or block ${organizer}`}
                ghost
                className="sf-more"
                aria-haspopup="dialog"
                onClick={() => setPerson(game.organizer)}
              />
            )}
          </div>
        </>
      )}

      {game.notes && (
        <>
          <div className="hm-sec">
            <h2 className="hm-sec-title">About this game</h2>
          </div>
          <div className="gd-about">
            <p>{game.notes}</p>
          </div>
        </>
      )}

      {/* named by the status text, so landing on it reads that and not the buttons */}
      <div
        ref={actionRef}
        role="group"
        aria-labelledby={hasStatus ? statusId : undefined}
        aria-label={hasStatus ? undefined : organizing ? "This game" : "Your spot"}
        tabIndex={-1}
        className="v1-action"
      >
        {action}
      </div>

      <RequestFlow
        game={game}
        now={now}
        open={requesting}
        onClose={() => setRequesting(false)}
        refresh={refresh}
      />
      {person && (
        <PersonSheet
          person={person}
          about={{ gameId: game.id }}
          open
          onClose={() => setPerson(null)}
          onBlocked={() => {
            // the game itself is gone for someone who isn't in it and blocks its organizer
            if (person.id === game.organizer.id && !isIn(game.viewer.status)) {
              router.replace("/app/games");
            } else refresh();
          }}
        />
      )}
      {confirmKind && (
        <ConfirmSheet
          kind={confirmKind}
          open={confirming === confirmKind}
          onClose={() => setConfirming(null)}
          onConfirm={() => confirmAction(confirmKind)}
          subject={organizer}
        />
      )}
    </div>
  );
}

// A listed venue links to its page; a typed or saved place is text, with its city.
function Place({ game: { venue, locationText, city } }: { game: GameDetail }) {
  if (venue) {
    return (
      <Link href={`/app/venues/${venue.id}`} className="v1-infocard">
        <span className="v1-info-ic">
          <Icon name="stadium" size={24} />
        </span>
        <span className="v1-info-body">
          <span className="v1-info-title block">{venue.name}</span>{" "}
          <span className="v1-info-sub block">{venuePlace(venue)}</span>
        </span>
        <span className="v1-row-go">
          <Icon name="chevron_right" size={24} />
        </span>
      </Link>
    );
  }
  return (
    <div className="v1-infocard">
      <span className="v1-info-ic">
        <Icon name="location_on" size={24} />
      </span>
      <div className="v1-info-body">
        <div className={cn("v1-info-title", !locationText && "is-unset")}>
          {locationText || "Location not set"}
        </div>
        {locationText && city && <div className="v1-info-sub">{city.name}</div>}
      </div>
    </div>
  );
}

// Where the place is, while there is a game to go to.
function GameMap({ game }: { game: GameDetail }) {
  const { venue, locationText, point, googlePlace, sport, status } = game;
  if (!locationText || status === "cancelled") return null;
  return (
    <PlaceMap
      className="is-page"
      name={venue?.name ?? locationText}
      address={venue ? `${venue.name}, ${venuePlace(venue)}` : (placeLine(game) ?? locationText)}
      point={point}
      sport={sport}
      googlePlace={googlePlace}
      askAddress={!venue}
    />
  );
}

// Seven faces, then "+N more", then dashed open spots up to eight tiles.
// Tapping a player opens what one can do about them; "+N more" shows everyone.
function Roster({
  game,
  canOpen,
  onOpen,
}: {
  game: GameDetail;
  canOpen: (p: Person) => boolean;
  onOpen: (p: Person) => void;
}) {
  const [all, setAll] = useState(false);
  const shown = all ? game.roster : game.roster.slice(0, 7);
  const extra = game.confirmedCount - shown.length;
  // nobody can take a spot in a game that is off or under way
  const joinable = game.status !== "cancelled" && !game.started;
  const free = joinable ? game.spotsLeft : 0;
  const open = Math.max(0, Math.min(8 - shown.length - (extra > 0 ? 1 : 0), free));
  return (
    <div className="v1-roster">
      <Spots
        taken={game.confirmedCount}
        capacity={game.capacity}
        cancelled={game.status === "cancelled"}
        past={game.started}
      />
      <div className="v1-people">
        {shown.map((p) => {
          const face = (
            <>
              <Avatar picture={p.picture} className="v1-person-av" />
              <span className={cn("v1-person-nm", p.id === game.organizer.id && "is-host")}>
                {p.name}
              </span>
            </>
          );
          return canOpen(p) ? (
            <button
              key={p.id}
              type="button"
              className="v1-person"
              aria-haspopup="dialog"
              onClick={() => onOpen(p)}
            >
              {face}
            </button>
          ) : (
            <div key={p.id} className="v1-person">
              {face}
            </div>
          );
        })}
        {extra > 0 && (
          <button type="button" className="v1-person is-more" onClick={() => setAll(true)}>
            <span className="v1-person-av">+{extra}</span>
            <span className="v1-person-nm">more</span>
          </button>
        )}
        {Array.from({ length: open }, (_, i) => (
          <div key={i} className="v1-person is-empty">
            <span className="v1-person-av" aria-hidden>
              <Icon name="add" size={20} />
            </span>
            <span className="v1-person-nm">Open</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// "Farid, Orxan and Leyla asked to play"; past three names, the rest are counted.
function whoAsked(count: number, names: string[] = []) {
  if (names.length === 0) return `${count} ${count === 1 ? "player" : "players"} asked to play`;
  const listed = names.slice(0, 3);
  const rest = count - listed.length;
  const tail = rest > 0 ? `${rest} more` : listed.pop();
  return `${listed.length ? `${listed.join(", ")} and ` : ""}${tail} asked to play`;
}

// The organizer's way into Manage requests (PendingRow in screens-detail.jsx). It
// stays a link with nothing pending while there is a player who can be removed.
function PendingRow({ game, names }: { game: GameDetail; names?: string[] }) {
  const closed = game.status === "cancelled" || game.started;
  const count = closed ? 0 : (game.pendingCount ?? 0);
  const others = game.confirmedCount > 1;
  const full = game.status === "full";
  const idle = nothingPending(game);
  let sub: string;
  if (closed) sub = "Requests are closed.";
  else if (count > 0) {
    sub = whoAsked(count, names);
    if (full) sub += ". You can approve them when a spot opens.";
  } else if (others) sub = `${idle}.`;
  else sub = `${idle}. Players who request a spot appear here.`;

  const body = (
    <>
      <span className="v1-info-ic">
        <Icon name="inbox" size={24} />
      </span>
      <div className="v1-row-body">
        <div className="v1-row-title">
          {full && count > 0 ? "Waitlist" : "Pending requests"}
          {count > 0 && <span className="v1-count">{count}</span>}
        </div>
        <div className="v1-row-sub">{sub}</div>
      </div>
    </>
  );
  if (closed || (count === 0 && !others)) {
    return <div className="v1-row v1-reqrow is-static">{body}</div>;
  }
  return (
    <Link href={`/app/games/${game.id}/requests`} className="v1-row v1-reqrow">
      {body}
      <span className="v1-row-go">
        <Icon name="chevron_right" size={24} />
      </span>
    </Link>
  );
}
