"use client";

import { GamesLoadError } from "@/components/booking/games-load-error";

export default function VenuesError({ retry }: { retry: () => void }) {
  return <GamesLoadError title="Venues didn't load" retry={retry} />;
}
