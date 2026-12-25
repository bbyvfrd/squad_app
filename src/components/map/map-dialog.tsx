"use client";

import { useEffect, useRef } from "react";
import { IconButton } from "@/components/ui/icon-button";
import { cn } from "@/lib/ui/cn";

// A map over the whole phone. The native dialog keeps the focus inside, closes on Escape and
// gives the focus back.
export function MapDialog({
  open,
  onClose,
  onBack,
  title,
  sub,
  children,
}: {
  open: boolean;
  onClose: () => void;
  // A screen with steps instead: Back takes the place of Close, and the title names the step.
  onBack?: () => void;
  title: string;
  sub?: string;
  children: React.ReactNode; // the map, and a MapDialogFoot
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    if (open && ref.current) return keepAboveKeyboard(ref.current);
  }, [open]);

  // A new step starts at its title, for a keyboard and a screen reader.
  const heading = useRef<HTMLHeadingElement>(null);
  const read = useRef<string>(null); // the title that was read last
  useEffect(() => {
    if (open && read.current && read.current !== title) heading.current?.focus();
    read.current = open ? title : null;
  }, [open, title]);
  return (
    <dialog
      ref={ref}
      className="mp-dialog"
      // React also passes on the close of a sheet inside it
      onClose={(e) => e.target === e.currentTarget && onClose()}
      // Escape, or the phone's own Back, goes one step back like the button
      onCancel={(e) => {
        if (!onBack || e.target !== e.currentTarget) return;
        e.preventDefault();
        onBack();
      }}
      aria-label={title}
    >
      {open && (
        <div className="mp-dialog-in">
          <div className={cn("mp-dialog-head", onBack && "has-back")}>
            {onBack && <IconButton icon="arrow_back" label="Back" ghost onClick={onBack} />}
            <div className="mp-panel-names">
              <h2 ref={heading} tabIndex={-1} className="mp-dialog-title">
                {title}
              </h2>
              {sub && <p className="mp-dialog-sub">{sub}</p>}
            </div>
            {!onBack && <IconButton icon="close" label="Close" ghost onClick={onClose} />}
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}

// The keyboard of a phone lies over the page. The dialog leaves that room empty, so that what
// someone searches for and the button under a field stay in sight above it. Returns how to stop.
function keepAboveKeyboard(dialog: HTMLElement): (() => void) | undefined {
  const seen = window.visualViewport;
  if (!seen) return;
  const fit = () => {
    // zoomed in with two fingers, less of the page is seen without any keyboard
    const covered = seen.scale === 1 ? window.innerHeight - seen.height : 0;
    const above = covered > 1 ? seen.offsetTop : 0;
    dialog.style.paddingTop = `${above}px`;
    dialog.style.paddingBottom = `${Math.max(covered - above, 0)}px`;
  };
  fit();
  seen.addEventListener("resize", fit);
  seen.addEventListener("scroll", fit);
  return () => {
    seen.removeEventListener("resize", fit);
    seen.removeEventListener("scroll", fit);
  };
}

export function MapDialogFoot({ children }: { children: React.ReactNode }) {
  return <div className="mp-dialog-foot">{children}</div>;
}
