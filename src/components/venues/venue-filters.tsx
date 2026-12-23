// src/components/venues/venue-filters.tsx
"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, use, useEffect, useRef, useState } from "react";
import { SportChips } from "@/components/booking/sport-chips";
import { V1Box } from "@/components/booking/v1-field";
import { Icon } from "@/components/ui/icon";
import { Skeleton } from "@/components/ui/skeleton";
import { readVenueFilters, searchText, venuesHref } from "@/lib/venues/filters";
import { SEARCH_MAX, type City } from "@/lib/venues/types";
import { CityFilter } from "./city-filter";

const TYPING_PAUSE = 300; // ms

// The top of the Venues tab (VenuesTab in design/screens/venues, board 50): the city, the
// search and the sports. All three live in the URL, so Back and a shared link keep them.
// The search box is the exception while someone types: it runs ahead of the URL, and the
// code below keeps the two from undoing each other on a slow connection.
// Only the city button waits for the cities, so the rest never starts over when they come.
export function VenueFilters({ cities }: { cities: Promise<City[]> }) {
  const router = useRouter();
  const search = useSearchParams().toString();
  const params = new URLSearchParams(search);
  const filters = readVenueFilters(params, []); // sport and search; a city needs the list
  const cityKeys = params.getAll("city");
  const q = filters.q ?? "";

  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [text, setText] = useState(q);
  const [seen, setSeen] = useState(q);
  const [sent, setSent] = useState<string[]>([]); // searches on their way to the URL

  // The URL's search changed. One of ours arriving leaves the box alone, as more may have
  // been typed since. Any other change (Back, Clear filters) is one to follow.
  if (q !== seen) {
    setSeen(q);
    const arrived = sent.indexOf(q);
    if (arrived < 0) setText(q);
    setSent(arrived < 0 ? [] : sent.slice(arrived + 1));
  }

  // The query last asked for, which the URL shows only once its page has loaded.
  const asked = useRef(search);
  useEffect(() => {
    asked.current = search;
  }, [search]);

  function withSearch(from: string, value: string): string {
    const query = new URLSearchParams(from);
    const next = searchText(value);
    if (next) query.set("q", next);
    else query.delete("q");
    query.delete("cursor"); // a page of the old list
    setSent([...sent, next ?? ""]);
    asked.current = query.toString();
    return query.size ? `/app/venues?${query}` : "/app/venues";
  }

  function apply(value: string) {
    clearTimeout(timer.current);
    const current = searchText(new URLSearchParams(asked.current).get("q") ?? undefined);
    if (searchText(value) === current) return;
    router.replace(withSearch(asked.current, value), { scroll: false });
  }

  function type(value: string) {
    setText(value);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => applyLatest.current(value), TYPING_PAUSE);
  }

  // The timer outlives the render that set it.
  const applyLatest = useRef(apply);
  useEffect(() => {
    applyLatest.current = apply;
  });
  useEffect(() => () => clearTimeout(timer.current), []);

  // A link followed before the search is in the URL. A venue or another tab wins: the timer
  // must not pull the player back here. A filter takes the search along. It listens on the
  // document because the tab bar and the list are outside this component.
  useEffect(() => {
    function onClick(e: MouseEvent) {
      const link = e.target instanceof Element ? e.target.closest("a") : null;
      if (!link || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      clearTimeout(timer.current);
      if (!root.current?.contains(link)) {
        setText(q);
        setSent([]);
        return;
      }
      const target = new URL(link.href).searchParams;
      asked.current = target.toString();
      if ((searchText(text) ?? "") === (target.get("q") ?? "")) return;
      e.preventDefault(); // next/link leaves the click to us
      router.push(withSearch(asked.current, text));
    }
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  });

  return (
    <div ref={root}>
      <div className="v1-head">
        <h1>Venues</h1>
        <Suspense fallback={<Skeleton style={{ width: 128, height: 44, borderRadius: 99 }} />}>
          <LoadedCityFilter cities={cities} search={search} />
        </Suspense>
      </div>
      <form
        role="search"
        className="vv-search"
        onSubmit={(e) => {
          e.preventDefault();
          apply(text);
        }}
      >
        <V1Box icon="search">
          <input
            ref={input}
            type="text"
            aria-label="Search venues"
            placeholder="Search by name or address"
            autoComplete="off"
            enterKeyHint="search"
            maxLength={SEARCH_MAX}
            value={text}
            onChange={(e) => type(e.target.value)}
          />
          {text && (
            <button
              type="button"
              className="vv-clear"
              aria-label="Clear"
              onClick={() => {
                setText("");
                apply("");
                input.current?.focus(); // the button goes away
              }}
            >
              <Icon name="close" size={20} />
            </button>
          )}
        </V1Box>
      </form>
      <SportChips
        active={filters.sport}
        basePath="/app/venues"
        keep={{ city: cityKeys.length === 1 ? cityKeys[0] : undefined, q: filters.q }}
      />
    </div>
  );
}

function LoadedCityFilter({ cities, search }: { cities: Promise<City[]>; search: string }) {
  const list = use(cities);
  if (list.length === 0) return null; // they could not be read
  const filters = readVenueFilters(new URLSearchParams(search), list);
  return (
    <CityFilter
      cities={list}
      current={filters.city}
      hrefFor={(city) => venuesHref({ ...filters, city })}
    />
  );
}
