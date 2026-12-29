"use client";

import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { Banner } from "@/components/booking/banner";
import { ConfirmSheet } from "@/components/booking/confirm-sheet";
import { EmptyBlock } from "@/components/booking/empty-block";
import { PageTopbar } from "@/components/booking/page-topbar";
import { MenuRow, PersonSheet } from "@/components/safety/person-sheet";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { IconButton } from "@/components/ui/icon-button";
import { toast } from "@/components/ui/toast";
import { formatDayShort, formatTime } from "@/lib/booking/time";
import type { GameDetail } from "@/lib/booking/types";
import { apiErrorMessage, chatClient } from "@/lib/chat/client";
import type { ChatMessage, ChatPage } from "@/lib/chat/types";
import { toLines, type Line } from "@/lib/chat/view";
import { cn } from "@/lib/ui/cn";
import { Composer } from "./composer";
import { useChat, type Outgoing } from "./use-chat";

// This close to the end, a reader is following the chat: new messages stay in view.
const AT_END = 80;

const isVisible = () => !document.hidden;
function onVisibility(changed: () => void) {
  document.addEventListener("visibilitychange", changed);
  return () => document.removeEventListener("visibilitychange", changed);
}

export function ChatView({
  game,
  me,
  initial,
  unread,
  now: renderedAt,
}: {
  game: GameDetail;
  me: string; // the viewer's id
  initial: ChatPage;
  unread: number; // when the page was opened
  now: string; // the server's render time, ISO 8601
}) {
  const router = useRouter();
  const chat = useChat(game.id, initial, () => router.refresh());
  const { messages, outbox } = chat;
  const now = chat.now ?? renderedAt;
  const organizing = game.viewer.role === "organizer";
  // Someone else's message. Closing keeps it, so that the focus goes back to its button.
  const [options, setOptions] = useState<{ message: ChatMessage; open: boolean } | null>(null);
  const closeOptions = () => setOptions((shown) => shown && { ...shown, open: false });
  const [removing, setRemoving] = useState<ChatMessage | null>(null);
  const [loading, setLoading] = useState(false);

  // The list hangs from its end (column-reverse), so it opens there without a jump, and older
  // messages put above it move nothing. Its scrollTop is 0 at the end and negative above.
  const list = useRef<HTMLDivElement>(null);
  const [atEnd, setAtEnd] = useState(true);
  const lastSeq = messages.at(-1)?.seq ?? 0;
  const height = useRef(0);
  const shownSeq = useRef(lastSeq);
  const [seenSeq, setSeenSeq] = useState(lastSeq); // the last one that was at the end
  if (atEnd && seenSeq !== lastSeq) setSeenSeq(lastSeq);

  useLayoutEffect(() => {
    const el = list.current;
    if (!el) return;
    const grown = el.scrollHeight - height.current;
    height.current = el.scrollHeight;
    if (shownSeq.current === lastSeq) return;
    shownSeq.current = lastSeq;
    // someone reading further up stays where they are
    if (!atEnd && grown > 0) el.scrollTop -= grown;
    else if (atEnd) el.scrollTop = 0;
  }, [messages, outbox, lastSeq, atEnd]);

  const toEnd = () => list.current?.scrollTo({ top: 0 });

  // What is at the end of the list on screen is read. In a hidden tab nothing is on screen.
  const visible = useSyncExternalStore(onVisibility, isVisible, () => false);
  const lastOfOthers = messages.findLast((m) => m.author.id !== me)?.seq ?? 0;
  const marked = useRef(0);
  const stale = useRef(unread > 0);
  useEffect(() => {
    if (!visible || !atEnd || lastOfOthers <= marked.current) return;
    const before = marked.current;
    marked.current = lastOfOthers;
    chatClient.markRead(game.id, lastOfOthers).then(
      () => {
        // the game page behind this one still counts them
        if (stale.current) router.refresh();
        stale.current = false;
      },
      () => {
        // the next message tries again
        if (marked.current === lastOfOthers) marked.current = before;
      },
    );
  }, [visible, atEnd, lastOfOthers, game.id, router]);

  async function loadAbove() {
    setLoading(true);
    await chat
      .loadAbove()
      .catch((err: unknown) => toast({ message: apiErrorMessage(err), variant: "error" }));
    setLoading(false);
  }

  async function remove(message: ChatMessage) {
    await chat
      .remove(message.id)
      .catch((err: unknown) => toast({ message: apiErrorMessage(err), variant: "error" }));
    setRemoving(null);
  }

  const people = `${game.confirmedCount} ${game.confirmedCount === 1 ? "player" : "players"}`;
  const empty = messages.length === 0 && outbox.length === 0;

  return (
    <div className="ch-screen">
      <div className="ch-head">
        <PageTopbar title="Game chat" backHref={`/app/games/${game.id}`} />
        <p className="v1-topbar-sub ch-sub">
          <span className="ch-game">{game.title}</span>
          <span>
            {formatDayShort(game.startsAt, now)} · {formatTime(game.startsAt)} · {people}
          </span>
        </p>
      </div>

      <div
        ref={list}
        className="ch-list"
        role="log"
        aria-label="Messages"
        aria-busy={loading}
        tabIndex={0}
        onScroll={(e) => setAtEnd(e.currentTarget.scrollTop > -AT_END)}
      >
        <div className={cn("ch-lines", empty && "is-empty")}>
          {empty && (
            <EmptyBlock
              icon="chat"
              title={chat.closed ? "No messages" : "No messages yet"}
              sub={
                chat.closed
                  ? "Nobody wrote here before the chat closed."
                  : "Sort out the details here. Everyone with a confirmed spot sees what you write."
              }
            />
          )}
          {chat.above && (
            <Button
              variant="outline"
              size="sm"
              className="ch-older"
              disabled={loading}
              onClick={loadAbove}
            >
              {loading ? "Loading" : "Show older messages"}
            </Button>
          )}
          {toLines(messages, now).map((line) => {
            const mine = line.message.author.id === me;
            return (
              <MessageLine
                key={line.message.id}
                line={line}
                mine={mine}
                host={line.message.author.id === game.organizer.id}
                onMore={() =>
                  mine
                    ? setRemoving(line.message)
                    : setOptions({ message: line.message, open: true })
                }
              />
            );
          })}
          {outbox.map((message) => (
            <OutgoingLine
              key={message.key}
              message={message}
              onRetry={() => chat.retry(message)}
              onDiscard={() => chat.discard(message.key)}
            />
          ))}
        </div>
      </div>

      <div className="ch-foot">
        {seenSeq < lastSeq && (
          <button type="button" className="ch-jump" onClick={toEnd}>
            New messages
            <Icon name="expand_more" size={20} />
          </button>
        )}
        {chat.offline && (
          <p className="ch-offline" role="status">
            <Icon name="cloud_off" size={16} />
            No connection. Trying again.
          </p>
        )}
        {chat.closed ? (
          <Banner
            tone="neutral"
            icon="lock"
            title="This chat is closed"
            msg="It closes a day after the game. You can still read it."
          />
        ) : (
          <Composer
            onSend={(body) => {
              chat.send(body);
              toEnd();
            }}
          />
        )}
      </div>

      {options && (
        <PersonSheet
          person={options.message.author}
          about={{ gameId: game.id, messageId: options.message.id }}
          open={options.open}
          onClose={closeOptions}
          onBlocked={() => {
            // the organizer still sees everything in their own game
            if (!organizing) chat.hide(options.message.author.id);
            router.refresh();
          }}
        >
          {organizing && (
            <MenuRow
              icon="delete"
              title="Remove message"
              onClick={() => {
                closeOptions();
                setRemoving(options.message);
              }}
            />
          )}
        </PersonSheet>
      )}
      <ConfirmSheet
        kind="removeMessage"
        open={removing !== null}
        onClose={() => setRemoving(null)}
        onConfirm={() => remove(removing!)}
      />
    </div>
  );
}

function MessageLine({
  line: { message, day, named },
  mine,
  host,
  onMore,
}: {
  line: Line;
  mine: boolean;
  host: boolean; // the organizer wrote it
  onMore: () => void;
}) {
  const { author, body, removedBy } = message;
  return (
    <>
      {day && <p className="ch-day">{day}</p>}
      <div className={cn("ch-msg", mine && "is-mine", named && "is-first")}>
        {named && (
          <p className={cn("ch-name", mine && "sr-only")}>
            {!mine && <Avatar picture={author.picture} className="ch-av" />}
            <span>{mine ? "You" : author.name}</span>
            {host && !mine && <span className="ch-host">Organizer</span>}
          </p>
        )}
        <div className="ch-line">
          <div className={cn("ch-bubble", removedBy && "is-removed")}>
            {removedBy ? (
              <p>{removedBy === "author" ? "Message removed" : "Removed by the organizer"}</p>
            ) : (
              <p dir="auto">{body}</p>
            )}
            <time dateTime={message.sentAt}>{formatTime(message.sentAt)}</time>
          </div>
          {!removedBy && (
            <IconButton
              ghost
              icon="more_vert"
              className="ch-more"
              label={mine ? "Remove your message" : `Options for a message from ${author.name}`}
              aria-haspopup="dialog"
              onClick={onMore}
            />
          )}
        </div>
      </div>
    </>
  );
}

function OutgoingLine({
  message: { body, error },
  onRetry,
  onDiscard,
}: {
  message: Outgoing;
  onRetry: () => void;
  onDiscard: () => void;
}) {
  return (
    <div className="ch-msg is-mine is-first">
      <div className="ch-line">
        <div className="ch-bubble is-sending">
          <p dir="auto">{body}</p>
          {!error && <span className="ch-state">Sending</span>}
        </div>
      </div>
      {error && (
        <div className="ch-failed" role="alert">
          <span>Not sent. {error}</span>
          <span className="ch-failed-do">
            <Button variant="outline" size="sm" onClick={onRetry}>
              Try again
            </Button>
            <Button variant="outline" size="sm" onClick={onDiscard}>
              Delete
            </Button>
          </span>
        </div>
      )}
    </div>
  );
}
