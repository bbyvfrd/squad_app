"use client";

import { useEffect, useRef } from "react";
import { IconButton } from "@/components/ui/icon-button";

// A map over the whole phone. The native dialog keeps the focus inside, closes on Escape and
// gives the focus back.
export function MapDialog({
  open,
  onClose,
  title,
  sub,
  children,
}: {
  open: boolean;
  onClose: () => void;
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
  return (
    <dialog
      ref={ref}
      className="mp-dialog"
      // React also passes on the close of a sheet inside it
      onClose={(e) => e.target === e.currentTarget && onClose()}
      aria-label={title}
    >
      {open && (
        <div className="mp-dialog-in">
          <div className="mp-dialog-head">
            <div className="mp-panel-names">
              <h2 className="mp-dialog-title">{title}</h2>
              {sub && <p className="mp-dialog-sub">{sub}</p>}
            </div>
            <IconButton icon="close" label="Close" ghost onClick={onClose} />
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}

export function MapDialogFoot({ children }: { children: React.ReactNode }) {
  return <div className="mp-dialog-foot">{children}</div>;
}
