"use client";

import { useEffect } from "react";
import { IconLink } from "@/components/ui/icon-button";

// Home's way to the notifications, with how many are unread. Not drawn. The count is in ink:
// terracotta is Create game's on this screen, and a color would read as a status.
// The placeholder has no count yet.
export function Bell({ unread }: { unread?: number }) {
  // The number on the app's icon, where the app is on the Home Screen. The service worker sets
  // it as things arrive; here it catches up with what was read since.
  useEffect(() => {
    if (unread === undefined) return;
    const done = unread > 0 ? navigator.setAppBadge?.(unread) : navigator.clearAppBadge?.();
    done?.catch(() => {});
  }, [unread]);
  const some = unread !== undefined && unread > 0;
  return (
    <div className="nt-bell">
      <IconLink
        href="/app/notifications"
        icon="notifications"
        label={some ? `Notifications, ${unread} new` : "Notifications"}
        className="nt-bell-link"
      />
      {some && (
        <span className="nt-bell-n" aria-hidden>
          {unread > 9 ? "9+" : unread}
        </span>
      )}
    </div>
  );
}
