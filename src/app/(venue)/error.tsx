"use client";

import { GamesLoadError } from "@/components/booking/games-load-error";

// For every /venue screen without a boundary of its own, and for the guard layouts, whose
// account read throws when the database is down. The error itself is never shown.
export default function VenueSurfaceError({ retry }: { retry: () => void }) {
  return (
    <div className="v1-scroll">
      <div className="mt-s3">
        <GamesLoadError
          title="This screen didn't load"
          retry={retry}
          home={{ href: "/venue", label: "Your venues" }}
        />
      </div>
    </div>
  );
}
