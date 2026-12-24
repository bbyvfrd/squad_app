"use client";

import { GamesLoadError } from "@/components/booking/games-load-error";
import { PageTopbar } from "@/components/booking/page-topbar";

export default function NotificationsError({ retry }: { retry: () => void }) {
  return (
    <div className="v1-scroll">
      <PageTopbar title="Notifications" backHref="/app" />
      <GamesLoadError title="Notifications didn't load" retry={retry} />
    </div>
  );
}
