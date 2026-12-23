"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { EmptyBlock } from "@/components/booking/empty-block";
import { PageTopbar } from "@/components/booking/page-topbar";
import { UrlMyGamesTabs } from "@/components/booking/url-my-games-tabs";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";

export default function MyGamesError({ retry }: { retry: () => void }) {
  // Next resets an error boundary on a pathname change only, and the controls change
  // just the query: retry when it moves off the one that failed.
  const query = useSearchParams().toString();
  const [failedQuery] = useState(query);
  useEffect(() => {
    if (query !== failedQuery) retry();
  }, [query, failedQuery, retry]);

  return (
    <div className="v1-scroll">
      <PageTopbar title="My games" backHref="/app" />
      <UrlMyGamesTabs />
      <EmptyBlock
        icon="cloud_off"
        title="Games didn't load"
        sub="Check your connection, then try again."
      >
        <Button variant="outline" onClick={() => retry()}>
          <Icon name="refresh" size={20} />
          Try again
        </Button>
      </EmptyBlock>
    </div>
  );
}
