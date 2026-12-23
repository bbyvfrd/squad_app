"use client";

import { useSearchParams } from "next/navigation";
import { sportParamSchema } from "@/lib/booking/schemas";
import { oneParam } from "@/lib/ui/list-url";
import { SportChips } from "./sport-chips";

// SportChips for loading and error states, which get no searchParams prop. Reads the
// URL the way the page does: an unknown or repeated sport means All. The city and the day
// go along unchecked, as the page checks them anyway. The route is force-dynamic, so the
// params are there on the server render too.
export function UrlSportChips() {
  const params = useSearchParams();
  const active = sportParamSchema.safeParse(oneParam(params, "sport")).data;
  return (
    <SportChips
      active={active}
      keep={{ city: oneParam(params, "city"), day: oneParam(params, "day") }}
    />
  );
}
