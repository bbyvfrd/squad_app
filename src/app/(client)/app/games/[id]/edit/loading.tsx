"use client";

import { useParams } from "next/navigation";
import { GameFormSkeleton } from "@/components/booking/game-form-skeleton";
import { PageTopbar } from "@/components/booking/page-topbar";

// In the browser, because a loading screen gets no params and Back needs the game's id.
export default function Loading() {
  const { id } = useParams<{ id: string }>();
  return (
    <div className="v1-scroll">
      <PageTopbar title="Edit game" backHref={`/app/games/${id}`} />
      <GameFormSkeleton editing />
    </div>
  );
}
