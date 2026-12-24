import type { Metadata } from "next";
import { PageTopbar } from "@/components/booking/page-topbar";
import { DeviceRow } from "@/components/notifications/device-row";
import { NotificationList } from "@/components/notifications/notification-list";
import { requirePlayer } from "@/lib/auth/guards";
import { listNotifications } from "@/lib/notifications/reads";
import { remind } from "@/lib/notifications/reminders";

export const metadata: Metadata = { title: "Notifications" };
export const dynamic = "force-dynamic";

// Not drawn. What happened in the player's games, newest first.
export default async function NotificationsPage() {
  const user = await requirePlayer();
  const now = new Date();
  await remind(user.id, now);
  const items = await listNotifications(user.id, now);
  return (
    <div className="v1-scroll">
      <PageTopbar title="Notifications" backHref="/app" />
      <DeviceRow />
      <NotificationList items={items} now={now.toISOString()} />
    </div>
  );
}
