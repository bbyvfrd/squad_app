"use client";

import { useSearchParams } from "next/navigation";
import { gameParams } from "@/lib/booking/filters";
import { sportParamSchema } from "@/lib/booking/schemas";
import { oneParam } from "@/lib/ui/list-url";
import { SportChips } from "./sport-chips";

const NAMES = Object.keys(gameParams({}));

// SportChips for loading and error states, which get no searchParams prop. Reads the
// URL the way the page does: an unknown or repeated sport means All. The other filters go
// along unchecked, as the page checks them anyway. The route is force-dynamic, so the
// params are there on the server render too.
export function UrlSportChips() {
  const params = useSearchParams();
  const keep = Object.fromEntries(NAMES.map((name) => [name, oneParam(params, name)]));
  return <SportChips active={sportParamSchema.safeParse(keep.sport).data} keep={keep} />;
}
