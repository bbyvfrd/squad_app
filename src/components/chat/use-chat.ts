import { useCallback, useEffect, useRef, useState } from "react";
import { ApiClientError, chatClient, newIdempotencyKey } from "@/lib/chat/client";
import type { ChatMessage, ChatPage } from "@/lib/chat/types";
import { mergeMessages } from "@/lib/chat/view";

// How often an open chat asks for changes. A chat where nothing happens is asked less often,
// and one in a hidden tab not at all. Each is well below QUIET_WAIT_MS of the notifications:
// what is read here in time does not go to the phone.
export const PACE = { live: 3_000, quiet: 5_000, quietAfter: 120_000, longest: 30_000 };
const PATIENCE = 15_000; // for one answer

// A message on its way. `error` is why it did not arrive.
export type Outgoing = { key: string; body: string; error: string | null };

// Signed out, no longer in the game, or the game is gone: the page itself has the answer.
const isShutOut = (err: unknown) =>
  err instanceof ApiClientError && [401, 403, 404].includes(err.status);

// The messages of one chat, kept up to date while it is on screen. `onShutOut` is called when
// the server no longer lets this person in.
export function useChat(gameId: string, initial: ChatPage, onShutOut: () => void) {
  const [messages, setMessages] = useState(initial.messages);
  const [above, setAbove] = useState(initial.more); // there are older ones
  const [closed, setClosed] = useState(initial.closed);
  const [outbox, setOutbox] = useState<Outgoing[]>([]);
  const [offline, setOffline] = useState(false);
  const [now, setNow] = useState<string | null>(null); // the last time something arrived
  const cursor = useRef(initial.cursor);
  const aboveRef = useRef(initial.more);
  const lastNews = useRef(0);
  const sending = useRef<Promise<void>>(Promise.resolve());
  const pollNow = useRef<() => void>(() => {});
  const shutOut = useRef(onShutOut);
  useEffect(() => {
    shutOut.current = onShutOut;
  });

  const add = useCallback((incoming: ChatMessage[]) => {
    if (incoming.length === 0) return;
    lastNews.current = Date.now();
    setNow(new Date().toISOString());
    setMessages((shown) => mergeMessages(shown, incoming, aboveRef.current));
    // sent after all: its answer got lost, or this one was faster
    const arrived = new Set(incoming.map((m) => m.id));
    setOutbox((out) =>
      out.some((o) => arrived.has(o.key)) ? out.filter((o) => !arrived.has(o.key)) : out,
    );
  }, []);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let current: AbortController | undefined;
    let failures = 0;
    let over = false;
    lastNews.current = Date.now();

    const later = (ms: number) => {
      clearTimeout(timer);
      timer = setTimeout(poll, ms);
    };
    async function poll() {
      clearTimeout(timer);
      if (over || document.hidden) return; // coming back starts it again
      current?.abort(); // a newer question replaces the one under way
      const mine = (current = new AbortController());
      const patience = setTimeout(() => mine.abort(), PATIENCE);
      try {
        const page = await chatClient.read(gameId, { since: cursor.current }, mine.signal);
        if (over || current !== mine) return;
        cursor.current = page.cursor;
        failures = 0;
        setOffline(false);
        setClosed(page.closed);
        add(page.messages);
        const quiet = Date.now() - lastNews.current > PACE.quietAfter;
        later(page.more ? 0 : quiet ? PACE.quiet : PACE.live);
      } catch (err) {
        if (over || current !== mine) return;
        if (isShutOut(err)) {
          over = true;
          shutOut.current();
          return;
        }
        failures += 1;
        // one lost answer is nothing to worry anyone with
        if (failures > 1 || !navigator.onLine) setOffline(true);
        later(Math.min(PACE.live * 2 ** (failures - 1), PACE.longest));
      } finally {
        clearTimeout(patience);
      }
    }
    pollNow.current = () => void poll();

    const wake = () => void poll();
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("online", wake);
    later(PACE.live);
    return () => {
      over = true;
      clearTimeout(timer);
      current?.abort();
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("online", wake);
    };
  }, [gameId, add]);

  const deliver = useCallback(
    async ({ key, body }: Outgoing) => {
      try {
        add([await chatClient.send(gameId, body, key)]);
      } catch (err) {
        // no answer at all, or one that has something to say
        const error = err instanceof ApiClientError ? err.message : "Check your connection.";
        setOutbox((out) => out.map((o) => (o.key === key ? { ...o, error } : o)));
        // the chat may have closed, or this person may be out of it
        if (err instanceof ApiClientError) pollNow.current();
      }
    },
    [gameId, add],
  );

  // One after another, so that they arrive in the order they were written.
  const queue = (message: Outgoing) => {
    sending.current = sending.current.then(() => deliver(message));
  };

  return {
    messages,
    above,
    closed,
    outbox,
    offline,
    now,
    send(body: string) {
      const message = { key: newIdempotencyKey(), body, error: null };
      setOutbox((out) => [...out, message]);
      queue(message);
    },
    // Under the same key: if it did arrive the first time, it is not there twice.
    retry(message: Outgoing) {
      setOutbox((out) => out.map((o) => (o.key === message.key ? { ...o, error: null } : o)));
      queue(message);
    },
    discard(key: string) {
      setOutbox((out) => out.filter((o) => o.key !== key));
    },
    // Throws when it fails: the caller says so.
    async loadAbove() {
      const first = messages[0]?.seq ?? cursor.current + 1; // or all of them were hidden
      const page = await chatClient.read(gameId, { before: first });
      // a change to one of these that came while they loaded was left out: ask for it again
      cursor.current = Math.min(cursor.current, page.cursor);
      aboveRef.current = page.more;
      setAbove(page.more);
      setMessages((shown) => mergeMessages(shown, page.messages, false));
    },
    async remove(messageId: string) {
      await chatClient.remove(messageId);
      pollNow.current();
    },
    // After blocking someone. From then on the server leaves them out too.
    hide(authorId: string) {
      setMessages((shown) => shown.filter((m) => m.author.id !== authorId));
    },
  };
}
