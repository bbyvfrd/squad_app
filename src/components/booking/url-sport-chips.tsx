"use client";

import { useSearchParams } from "next/navigation";
import { sportParamSchema } from "@/lib/booking/schemas";
import { SportChips } from "./sport-chips";

// SportChips for loading and error states, which get no searchParams prop. Reads the
// URL the way the page does: an unknown or repeated sport means All. The route is
// force-dynamic, so the params are there on the server render too.
export function UrlSportChips() {
  const values = useSearchParams().getAll("sport");
  const active = sportParamSchema.safeParse(values.length === 1 ? values[0] : undefined).data;
  return <SportChips active={active} />;
}
