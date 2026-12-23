"use client";

import { GamesLoadError } from "@/components/booking/games-load-error";

export default function SearchError({ retry }: { retry: () => void }) {
  return <GamesLoadError title="Results didn't load" retry={retry} />;
}
