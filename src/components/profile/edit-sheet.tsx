"use client";

import { useEffect, useId, useOptimistic, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import { ApiClientError } from "@/lib/api/client";
import { cn } from "@/lib/ui/cn";

const NOT_SAVED = { title: "Not saved", msg: "Nothing you entered is lost." };
// No answer from our server, or a 5xx: it may be saved. Saving the same again is harmless.
const UNCONFIRMED = {
  title: "Something went wrong",
  msg: "We could not confirm it was saved. It is safe to try again.",
};

// One thing a player edits on Profile, in a sheet. What they entered stays until it is saved:
// a failed save keeps it, also when the sheet is closed and opened again. Closing the sheet
// without trying to save drops it.
export function useEdit<T>({
  saved,
  write,
  done,
}: {
  saved: T;
  write: (draft: T) => Promise<unknown>;
  done: string; // the toast once it is saved
}) {
  const router = useRouter();
  // the new value shows at once, until the refreshed page brings it
  const [shown, showNew] = useOptimistic(saved);
  const [, startRefresh] = useTransition();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(saved);
  const [failure, setFailure] = useState<{ title: string; msg: string } | null>(null);
  const [busy, setBusy] = useState(false);
  // Set before React re-renders: a second tap sends nothing.
  const sending = useRef(false);
  const isOpen = useRef(false); // now, for a save that ends later
  // Sticks once an attempt may have saved: a later refusal answers for that retry only.
  const uncertain = useRef(false);

  function show() {
    if (!failure && !busy) setDraft(shown);
    isOpen.current = true;
    setOpen(true);
  }
  function close() {
    isOpen.current = false;
    setOpen(false);
  }

  // `next`: for a sheet that knows what to save only when Save is pressed.
  async function save(next: T = draft) {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setFailure(null);
    try {
      await write(next);
      uncertain.current = false;
      close();
      toast({ message: done, variant: "success" });
      // drops every cached screen with the old value: Home's greeting, names on games
      startRefresh(() => {
        showNew(() => next);
        router.refresh();
      });
    } catch (err) {
      // no router.refresh(): offline it would navigate away and lose the input
      const refused = err instanceof ApiClientError && err.status < 500;
      uncertain.current ||= !refused;
      const { title, msg } = uncertain.current ? UNCONFIRMED : NOT_SAVED;
      setFailure({ title, msg: refused ? `${err.message} ${msg}` : msg });
      if (!isOpen.current) {
        const message = uncertain.current
          ? "We could not confirm your change was saved"
          : "Your change was not saved";
        toast({ message, variant: "error" });
      }
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  return { shown, open, show, close, draft, setDraft, failure, busy, save };
}

export function EditSheet({
  edit,
  title,
  sub,
  onSubmit = () => void edit.save(),
  incomplete,
  action = ["Save", "Saving"],
  danger,
  children,
}: {
  edit: Pick<ReturnType<typeof useEdit>, "open" | "close" | "failure" | "busy"> & {
    save: () => unknown;
  };
  title: string;
  sub?: string;
  onSubmit?: () => void; // to check the fields before saving
  incomplete?: boolean; // nothing to save yet
  action?: [idle: string, busy: string]; // the button
  danger?: boolean;
  children: React.ReactNode;
}) {
  const { open, close, failure, busy } = edit;
  const formId = useId();
  const alert = useRef<HTMLDivElement>(null);
  // the fields and the button that had the focus were disabled while saving
  useEffect(() => {
    if (failure) alert.current?.focus();
  }, [failure]);

  return (
    <Sheet
      open={open}
      onClose={close}
      title={title}
      sub={sub}
      foot={
        <Button
          type="submit"
          form={formId}
          variant={danger ? "danger" : undefined}
          disabled={busy || incomplete}
        >
          {busy && <span className="v1-spin" aria-hidden />}
          {action[busy ? 1 : 0]}
        </Button>
      }
    >
      {failure && (
        <div ref={alert} tabIndex={-1}>
          <Alert variant="error" title={failure.title}>
            {failure.msg}
          </Alert>
        </div>
      )}
      <form
        id={formId}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
      >
        <fieldset disabled={busy} className={cn("v1-form min-w-0", busy && "is-disabled")}>
          {children}
        </fieldset>
      </form>
    </Sheet>
  );
}
