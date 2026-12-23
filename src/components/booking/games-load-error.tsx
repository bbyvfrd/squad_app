"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { EmptyBlock } from "@/components/booking/empty-block";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";

// The body of an error screen: the game lists (Games, My games) and, with its own
// title, every other app screen.
export function GamesLoadError({
  retry,
  title = "Games didn't load",
}: {
  retry: () => void;
  title?: string;
}) {
  // Next resets an error boundary on a pathname change only, and the controls on
  // these lists change just the query: retry when it moves off the one that failed.
  // A retry that fails again mounts a new instance, so failedQuery is always the
  // latest failure.
  const query = useSearchParams().toString();
  const [failedQuery] = useState(query);
  useEffect(() => {
    if (query !== failedQuery) retry();
  }, [query, failedQuery, retry]);

  return (
    <EmptyBlock icon="cloud_off" title={title} sub="Check your connection, then try again.">
      <Button variant="outline" onClick={() => retry()}>
        <Icon name="refresh" size={20} />
        Try again
      </Button>
    </EmptyBlock>
  );
}
