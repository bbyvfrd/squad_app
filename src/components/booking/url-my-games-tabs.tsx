"use client";

import { useSearchParams } from "next/navigation";
import { MyGamesTabs, parseMyGamesQuery } from "./my-games-tabs";

// MyGamesTabs for loading and error states, which get no searchParams prop.
export function UrlMyGamesTabs() {
  const params = useSearchParams();
  const one = (key: string) => {
    const values = params.getAll(key);
    return values.length === 1 ? values[0] : undefined;
  };
  return <MyGamesTabs {...parseMyGamesQuery(one("role"), one("when"))} />;
}
