"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { EmptyBlock } from "@/components/booking/empty-block";
import { ReturnHere } from "@/components/booking/list-return";
import { attemptWrite } from "@/lib/api/client";
import { notificationsClient } from "@/lib/notifications/client";
import { LIST_SIZE, type NotificationItem } from "@/lib/notifications/types";
import { NotificationRow } from "./notification-row";

// Opening the list is reading it. The new ones keep their mark until the person leaves.
export function NotificationList({ items, now }: { items: NotificationItem[]; now: string }) {
  const router = useRouter();
  const newest = items.find((i) => i.unread)?.createdAt;
  const [fresh, setFresh] = useState<ReadonlySet<string>>(new Set());
  const unread = items.filter((i) => i.unread && !fresh.has(i.id));
  if (unread.length > 0) setFresh(new Set([...fresh, ...unread.map((i) => i.id)]));

  useEffect(() => {
    if (!newest) return;
    navigator.clearAppBadge?.().catch(() => {});
    // The refresh also drops the Home kept for the browser's Back, with its old count.
    attemptWrite(() => notificationsClient.markSeen({ upTo: newest })).then(({ error }) => {
      if (!error) router.refresh();
    });
  }, [newest, router]);

  if (items.length === 0) {
    return (
      <EmptyBlock
        icon="notifications"
        title="Nothing yet"
        sub="Requests, answers and changes to your games show up here."
      />
    );
  }
  return (
    <>
      <ReturnHere className="v1-rows">
        {items.map((item) => (
          <NotificationRow key={item.id} item={item} fresh={fresh.has(item.id)} now={now} />
        ))}
      </ReturnHere>
      {items.length === LIST_SIZE && (
        <p className="nt-end">Showing the latest {LIST_SIZE} notifications.</p>
      )}
    </>
  );
}
