"use client";

import { usePathname } from "next/navigation";
import { GamesLoadError } from "@/components/booking/games-load-error";

// For every /app screen without a boundary of its own, and for the guard layout in
// app/layout.tsx, whose profile write throws when the database is down. The error itself
// is never shown.
export default function ClientError({ retry }: { retry: () => void }) {
  const onHome = usePathname() === "/app";
  return (
    <div className="v1-scroll">
      <div className="mt-s3">
        <GamesLoadError
          title="This screen didn't load"
          retry={retry}
          home={onHome ? undefined : { href: "/app", label: "Go to Home" }}
        />
      </div>
    </div>
  );
}
