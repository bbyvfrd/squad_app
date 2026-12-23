import { useEffect, useRef, type RefObject } from "react";

type Request = { fallback: RefObject<HTMLElement | null>; trigger: Element | null };

// A booking write disables or removes the button that had focus, which drops keyboard
// and screen reader users at the top of the page. Call the returned function when the
// write starts; once `busy` is over, focus goes back to where it was if that still
// works, and to `fallback` (give it tabIndex -1) if not.
export function useFocusAfterWrite(busy: boolean) {
  const request = useRef<Request | null>(null);

  // every render: an open sheet or a pending refresh can hold the request for a while
  useEffect(() => {
    // nothing outside a modal dialog can take focus
    if (!request.current || busy || document.querySelector("dialog[open]")) return;
    const { fallback, trigger } = request.current;
    request.current = null;
    const active = document.activeElement;
    // focus is somewhere that works: leave it alone
    if (active && active !== document.body && !active.matches(":disabled")) return;
    const back = trigger instanceof HTMLElement && trigger.isConnected;
    const target = back && !trigger.matches(":disabled") ? trigger : fallback.current;
    if (!target) return;
    // no jump after a tap or click; a keyboard user (focus ring showing) is taken there
    target.focus({ preventScroll: true });
    if (target.matches(":focus-visible")) target.scrollIntoView?.({ block: "nearest" });
  });

  return (fallback: RefObject<HTMLElement | null>) => {
    // body means the button was already disabled: there is nothing to go back to
    const active = document.activeElement;
    request.current = { fallback, trigger: active === document.body ? null : active };
  };
}
