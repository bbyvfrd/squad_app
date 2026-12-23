"use client";

import { GamesLoadError } from "@/components/booking/games-load-error";
import { UrlSportChips } from "@/components/booking/url-sport-chips";

export default function GamesError({ retry }: { retry: () => void }) {
  return (
    <div className="v1-scroll">
      <div className="v1-head">
        <h1>Games</h1>
      </div>
      <UrlSportChips />
      <GamesLoadError retry={retry} />
    </div>
  );
}
