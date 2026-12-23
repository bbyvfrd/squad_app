"use client";

import { GamesLoadError } from "@/components/booking/games-load-error";

export default function OwnerHomeError({ retry }: { retry: () => void }) {
  return (
    <div className="v1-scroll">
      <div className="v1-head">
        <h1>Your venues</h1>
      </div>
      <GamesLoadError title="Venues didn't load" retry={retry} />
    </div>
  );
}
