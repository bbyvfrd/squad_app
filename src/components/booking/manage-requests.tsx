"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { PersonSheet } from "@/components/safety/person-sheet";
import { Avatar } from "@/components/ui/avatar";
import { Button, ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { IconButton } from "@/components/ui/icon-button";
import { SkillTag } from "@/components/ui/skill-tag";
import { Spots } from "@/components/ui/spots";
import { StatusBadge } from "@/components/ui/status-badge";
import { toast } from "@/components/ui/toast";
import { DELETED_NAME } from "@/lib/account/types";
import { attemptWrite, bookingClient } from "@/lib/booking/client";
import { formatAsked, formatDayShort, formatTime } from "@/lib/booking/time";
import type { GameDetail, Person, RequestRow } from "@/lib/booking/types";
import { Banner } from "./banner";
import { ConfirmSheet } from "./confirm-sheet";
import { EmptyBlock } from "./empty-block";
import { nothingPending } from "@/lib/booking/view";
import { PageTopbar } from "./page-topbar";
import { useFocusAfterWrite } from "./use-focus-after-write";

const DONE = {
  approve: { message: "Player approved", variant: "success" },
  decline: { message: "Request declined", variant: "warning" },
  remove: { message: "Player removed", variant: "error" },
} as const;

type Action = keyof typeof DONE;

// Port of ManageRequests (design/screens/core-loop/screens-manage.jsx): the organizer
// decides on requests and removes players. Read only once cancelled or started.
export function ManageRequests({
  game,
  requests,
  now,
}: {
  game: GameDetail;
  requests: RequestRow[];
  now: string; // the server's render time, ISO 8601
}) {
  const router = useRouter();
  const [running, setRunning] = useState<{ id: string; action: Action } | null>(null);
  const [refreshing, startRefresh] = useTransition();
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [person, setPerson] = useState<Person | null>(null); // whose options are open
  // The old rows stay on screen until the refreshed data lands, so hold them all.
  const held = running !== null || refreshing;
  const pendingHeading = useRef<HTMLHeadingElement>(null);
  const confirmedHeading = useRef<HTMLHeadingElement>(null);
  const focusAfterWrite = useFocusAfterWrite(held);

  const cancelled = game.status === "cancelled";
  const readOnly = cancelled || game.started;
  const full = game.status === "full";
  const pending = requests.filter((r) => r.status === "requested");
  const confirmed = requests
    .filter((r) => r.status === "approved")
    .sort((a, b) => Number(b.isOrganizer) - Number(a.isOrganizer));
  // in the order they asked, which is how they are listed anyway
  const waitlist = !readOnly && full && pending.length > 0;
  const removing = readOnly ? undefined : confirmed.find((r) => r.id === removingId);

  async function act(id: string, action: Action) {
    focusAfterWrite(action === "remove" ? confirmedHeading : pendingHeading);
    setRunning({ id, action });
    const { error, refresh } = await attemptWrite(() => bookingClient.act(id, action));
    toast(error ? { message: error, variant: "error" } : DONE[action]);
    if (!refresh) return setRunning(null);
    // the spinner stays until the refreshed rows replace this one
    startRefresh(() => {
      router.refresh();
      setRunning(null);
    });
  }

  return (
    <div className="v1-scroll">
      <PageTopbar title="Manage requests" backHref={`/app/games/${game.id}`} />
      <p className="v1-topbar-sub">
        {game.title} · {formatDayShort(game.startsAt, now)} · {formatTime(game.startsAt)}
      </p>

      {readOnly && (
        <div className="mb-[14px]">
          <Banner
            tone="neutral"
            icon={cancelled ? "event_busy" : "schedule"}
            title={cancelled ? "You cancelled this game" : "This game has started"}
            msg="Requests are closed and the roster is final."
          />
        </div>
      )}

      <Summary game={game} />

      <div className="hm-sec">
        <h2 ref={pendingHeading} tabIndex={-1} className="hm-sec-title">
          {waitlist ? "Waitlist" : "Pending requests"} ({pending.length})
        </h2>
      </div>
      {waitlist && (
        <div className="v1-waitnote">
          <p>The game is full. You can approve players when someone leaves or you add spots.</p>
          <ButtonLink href={`/app/games/${game.id}/edit`} variant="outline" size="sm">
            Add spots
          </ButtonLink>
        </div>
      )}
      {pending.length === 0 ? (
        <EmptyBlock
          icon="inbox"
          title={nothingPending(game)}
          sub="Players who request a spot appear here."
        />
      ) : (
        <div className="v1-rows">
          {pending.map((r, i) => {
            const mine = running?.id === r.id ? running.action : null;
            return (
              <div key={r.id} className="v1-req">
                <div className="v1-req-head">
                  <Avatar picture={r.player.picture} className="v1-req-av" />
                  <div className="v1-req-body">
                    <div className="v1-req-name">{r.player.name}</div>
                    <div className="v1-req-sub">
                      {waitlist && (
                        <>
                          <b>Number {i + 1}</b>
                          <span className="sep" aria-hidden />
                        </>
                      )}
                      <Level row={r} />
                      <span className="sep" aria-hidden />
                      {formatAsked(r.requestedAt, now)}
                    </div>
                    {!readOnly && <Unseen row={r} />}
                  </div>
                  {readOnly && <StatusBadge kind="participation" status="requested" />}
                  <PersonOptions person={r.player} onOpen={setPerson} />
                </div>
                <Note row={r} />
                {!readOnly && (
                  <div className="v1-req-actions">
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={held || full}
                      aria-label={`${mine === "approve" ? "Approving" : "Approve"} ${r.player.name}`}
                      onClick={() => act(r.id, "approve")}
                    >
                      {mine === "approve" ? (
                        <>
                          <span className="v1-spin" aria-hidden />
                          Approving
                        </>
                      ) : (
                        <>
                          <Icon name="check" size={20} />
                          Approve
                        </>
                      )}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={held}
                      aria-label={`${mine === "decline" ? "Declining" : "Decline"} ${r.player.name}`}
                      onClick={() => act(r.id, "decline")}
                    >
                      {mine === "decline" && <span className="v1-spin" aria-hidden />}
                      {mine === "decline" ? "Declining" : "Decline"}
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="hm-sec">
        <h2 ref={confirmedHeading} tabIndex={-1} className="hm-sec-title">
          Confirmed ({game.confirmedCount})
        </h2>
      </div>
      <div className="v1-rows">
        {confirmed.map((r) => (
          <div key={r.id} className="v1-conf">
            <Avatar picture={r.player.picture} className="v1-req-av" />
            <div className="v1-req-body">
              <div className="v1-req-name">{r.player.name}</div>
              <div className="v1-req-sub">
                {r.isOrganizer ? (
                  <span className="v1-host-role">Organizer</span>
                ) : (
                  <Level row={r} />
                )}
              </div>
              {!readOnly && <Unseen row={r} />}
              <Note row={r} />
            </div>
            {!r.isOrganizer && !readOnly && (
              <Button
                variant="ghost"
                size="sm"
                className="v1-remove"
                disabled={held}
                aria-label={`${running?.id === r.id ? "Removing" : "Remove"} ${r.player.name}`}
                onClick={() => setRemovingId(r.id)}
              >
                {running?.id === r.id && <span className="v1-spin" aria-hidden />}
                {running?.id === r.id ? "Removing" : "Remove"}
              </Button>
            )}
            {!r.isOrganizer && <PersonOptions person={r.player} onOpen={setPerson} />}
          </div>
        ))}
      </div>

      {person && (
        <PersonSheet
          person={person}
          about={{ gameId: game.id }}
          open
          onClose={() => setPerson(null)}
          onBlocked={() => startRefresh(() => router.refresh())}
        />
      )}
      {/* stays mounted so closing it hands focus back to Remove */}
      <ConfirmSheet
        kind="remove"
        open={!!removing}
        subject={removing?.player.name}
        onClose={() => setRemovingId(null)}
        onConfirm={async () => {
          if (!removing) return;
          await act(removing.id, "remove");
          setRemovingId(null);
        }}
      />
    </div>
  );
}

function Summary({ game }: { game: GameDetail }) {
  const cancelled = game.status === "cancelled";
  const left = game.spotsLeft;
  return (
    <div className="v1-sumcard">
      <div className="v1-sumcard-top">
        <div>
          <div className="v1-sumcard-big">
            {game.confirmedCount} of {game.capacity}
            <small>confirmed</small>
          </div>
          {/* a cancelled or started game has no spots to offer */}
          {!cancelled && !game.started && (
            <div className="v1-sumcard-sub">
              {left === 0 ? "No spots left" : `${left} ${left === 1 ? "spot" : "spots"} left`}
            </div>
          )}
        </div>
        {!(game.started && game.status === "open") && (
          <StatusBadge kind="game" status={game.status} />
        )}
      </div>
      <Spots
        taken={game.confirmedCount}
        capacity={game.capacity}
        cancelled={cancelled}
        past={game.started}
      />
    </div>
  );
}

function PersonOptions({ person, onOpen }: { person: Person; onOpen: (p: Person) => void }) {
  if (person.name === DELETED_NAME) return null;
  return (
    <IconButton
      icon="more_horiz"
      label={`Report or block ${person.name}`}
      ghost
      className="sf-more"
      aria-haspopup="dialog"
      onClick={() => onOpen(person)}
    />
  );
}

// What the player wrote with the request. It stays with a confirmed player: it can say when
// they arrive.
const Note = ({ row }: { row: RequestRow }) =>
  row.note && (
    <p className="v1-req-note">
      <span className="sr-only">Note: </span>
      {row.note}
    </p>
  );

// After a new time or place, so that the organizer knows whom to call.
const Unseen = ({ row }: { row: RequestRow }) =>
  row.changeUnseen && (
    <div className="v1-req-unseen">
      <Icon name="visibility" size={16} />
      Hasn&apos;t seen the change
    </div>
  );

const Level = ({ row }: { row: RequestRow }) =>
  row.level ? <SkillTag level={row.level} /> : <span>No level set</span>;
