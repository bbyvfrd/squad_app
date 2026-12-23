"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { EmptyBlock } from "@/components/booking/empty-block";
import { UrlSportChips } from "@/components/booking/url-sport-chips";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";

export default function GamesError({ retry }: { retry: () => void }) {
  // Next resets an error boundary on a pathname change only, and the sport chips
  // change just the query: retry when it moves off the one that failed.
  // A retry that fails again mounts a new instance, so failedQuery is always the
  // latest failure.
  const query = useSearchParams().toString();
  const [failedQuery] = useState(query);
  useEffect(() => {
    if (query !== failedQuery) retry();
  }, [query, failedQuery, retry]);

  return (
    <div className="v1-scroll">
      <div className="v1-head">
        <h1>Games</h1>
      </div>
      <UrlSportChips />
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
