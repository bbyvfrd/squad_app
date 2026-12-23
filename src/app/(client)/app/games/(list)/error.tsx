"use client";

import { EmptyBlock } from "@/components/booking/empty-block";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";

export default function GamesError({ retry }: { retry: () => void }) {
  return (
    <div className="v1-scroll">
      <div className="v1-head">
        <h1>Games</h1>
      </div>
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
