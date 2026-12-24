"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { MESSAGE_MAX } from "@/lib/chat/types";

const COUNT_FROM = MESSAGE_MAX - 100;

// The message box. On a keyboard Enter sends and Shift+Enter starts a new line; on a touch
// screen Enter is the only way to a new line, so there only the button sends.
export function Composer({ onSend }: { onSend: (body: string) => void }) {
  const [draft, setDraft] = useState("");
  const box = useRef<HTMLTextAreaElement>(null);
  const body = draft.trim();

  // as tall as what is in it, up to the limit in chat.css
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [draft]);

  function send() {
    if (!body) return;
    onSend(body);
    setDraft("");
  }

  return (
    <form
      className="ch-composer"
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
    >
      <div className="ch-box">
        <textarea
          ref={box}
          rows={1}
          value={draft}
          maxLength={MESSAGE_MAX}
          placeholder="Message"
          aria-label="Message"
          dir="auto"
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
            if (!window.matchMedia("(pointer: fine)").matches) return;
            e.preventDefault();
            send();
          }}
        />
        {draft.length >= COUNT_FROM && (
          <span className="ch-left" role="status">
            {MESSAGE_MAX - draft.length} left
          </span>
        )}
      </div>
      <Button
        type="submit"
        className="ch-send"
        aria-label="Send"
        disabled={!body}
        // the phone's keyboard stays open for the next message
        onMouseDown={(e) => e.preventDefault()}
      >
        <Icon name="send" size={24} />
      </Button>
    </form>
  );
}
