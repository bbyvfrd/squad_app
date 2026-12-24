"use client";

import { useSearchParams } from "next/navigation";
import { MyGamesTabs, parseMyGamesQuery } from "./my-games-tabs";
import { SkeletonPlayAgainCard } from "./play-again";
import { SkeletonCard } from "./skeleton-card";

// Loading and error states get no searchParams prop.
function useMyGamesQuery() {
  const params = useSearchParams();
  const one = (key: string) => {
    const values = params.getAll(key);
    return values.length === 1 ? values[0] : undefined;
  };
  return parseMyGamesQuery(one("role"), one("when"));
}

export function UrlMyGamesTabs() {
  return <MyGamesTabs {...useMyGamesQuery()} />;
}

// The list's placeholder: the past games one hosted have a button under each.
export function UrlMyGamesSkeleton() {
  const { role, when } = useMyGamesQuery();
  const Item = role === "hosting" && when === "past" ? SkeletonPlayAgainCard : SkeletonCard;
  return (
    <div className="v1-list">
      <Item />
      <Item />
      <Item />
    </div>
  );
}
