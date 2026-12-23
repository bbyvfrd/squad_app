"use client";

import { GamesLoadError } from "@/components/booking/games-load-error";
import { PageTopbar } from "@/components/booking/page-topbar";
import { UrlMyGamesTabs } from "@/components/booking/url-my-games-tabs";

export default function MyGamesError({ retry }: { retry: () => void }) {
  return (
    <div className="v1-scroll">
      <PageTopbar title="My games" backHref="/app" returns />
      <UrlMyGamesTabs />
      <GamesLoadError retry={retry} />
    </div>
  );
}
