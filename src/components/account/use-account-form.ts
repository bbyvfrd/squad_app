"use client";

import { useRef, useState } from "react";
import { ApiClientError } from "@/lib/api/client";

// One form of the account page, in an EditSheet. Unlike useEdit, closing the sheet forgets
// what was typed, because it is mostly passwords.
export function useAccountForm<T>(empty: T) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(empty);
  const [failure, setFailure] = useState<{ title: string; msg: string } | null>(null);
  const [busy, setBusy] = useState(false);
  // Set before React re-renders: a second tap sends nothing.
  const sending = useRef(false);

  function show() {
    setOpen(true);
  }
  // Closed while sending, it opens again if that fails: what it says has to be seen.
  function close() {
    setOpen(false);
    if (!sending.current) forget();
  }
  function reset() {
    setOpen(false);
    forget();
  }
  function forget() {
    setDraft(empty);
    setFailure(null);
  }

  // Runs the write, then `done`. `refused` is the title over the server's reason.
  async function submit(write: () => Promise<void>, refused: string, done: () => void) {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setFailure(null);
    try {
      await write();
      sending.current = false;
      done();
    } catch (err) {
      setOpen(true);
      setFailure(
        err instanceof ApiClientError && err.status < 500
          ? { title: refused, msg: err.message }
          : {
              title: "Something went wrong",
              msg: "We could not confirm that it worked. Check your connection and try again.",
            },
      );
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  return { open, show, close, reset, draft, setDraft, failure, setFailure, busy, submit };
}
