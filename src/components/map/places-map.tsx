"use client";

import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { ReturnHere } from "@/components/booking/list-return";
import { FilterLink } from "@/components/ui/filter-scope";
import { buttonClass } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { toast } from "@/components/ui/toast";
import type { SportKey } from "@/lib/booking/types";
import { clusterSpots, groupBySpot, type OnMap as Placed, type Pin } from "@/lib/map/cluster";
import { locate } from "@/lib/map/locate";
import { distanceKm, formatDistance, type Point } from "@/lib/map/point";
import { MAX_ZOOM, WHOLE_COUNTRY, type MapHandle, type View } from "@/lib/map/types";
import { cn } from "@/lib/ui/cn";
import { MapButtons, MapFrame } from "./map-frame";
import { OnMap, PlaceMark } from "./marks";
import { useMap } from "./use-map";

const CLOSE = 15; // the zoom of one place alone: its streets are readable
const SAME_CITY = 30; // km around the centre of the player's city
const NEAREST = 3; // how many places "My location" brings into view

// What each map showed when it was left, so that Back returns to it, and where the person is,
// once they asked. Both last until the page is loaded again, and go nowhere else.
type Left = { href: string; view: View; chosen: string[] };
const left = new Map<string, Left>();
let lastMe: Point | null = null;

// The map view of a list: a pin for every place, and the cards of the one that was tapped. The
// list's filters stay above it.
export function PlacesMap<T extends Placed>({
  screen,
  href,
  listHref,
  items,
  home,
  label,
  look,
  describe,
  placeName,
  card,
}: {
  screen: string; // which list this is the map of
  href: string; // the address of what is shown: other filters, other address
  listHref: string; // the same as a list
  items: T[];
  home: Point | null; // the centre of the player's city
  label: string;
  look: (item: T) => SportKey;
  describe: (items: T[]) => string; // "3 games", or the name of the only one
  placeName: (item: T) => string;
  card: (item: T) => React.ReactNode;
}) {
  const [before] = useState(() => {
    const saved = left.get(screen);
    return saved?.href === href ? saved : null;
  });
  const [me, setMe] = useState(() => lastMe);
  const [chosen, setChosen] = useState<string[]>(before?.chosen ?? []); // keys of spots
  const [locating, setLocating] = useState(false);
  // Counts the movements: pins are grouped by zoom, and only those in view are drawn.
  const [camera, setCamera] = useState<{ zoom: number } | null>(null);
  const frame = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
  const tapped = useRef(false); // a pin, so its cards take the focus. Back on the map nothing does

  const spots = useMemo(() => groupBySpot(items), [items]);
  const { box, map, status, retry } = useMap({
    label,
    view: () => left.get(screen)?.view ?? WHOLE_COUNTRY,
    onMove: (moved) => {
      const view = moved.view();
      setCamera({ zoom: Math.round(view.zoom * 2) / 2 });
      remember({ view });
    },
    onTap: () => setChosen([]),
  });
  const remember = (change: Partial<Left>) => {
    const last = left.get(screen);
    left.set(screen, { view: WHOLE_COUNTRY, ...last, href, chosen, ...change });
  };

  // Other filters: nothing is chosen any more, and the map goes to what they found.
  const [shown, setShown] = useState(href);
  if (shown !== href) {
    setShown(href);
    setChosen([]);
  }
  const goToResults = useEffectEvent((on: MapHandle, first: boolean) => {
    if (first && before && left.get(screen)?.href === href) return; // back from a card
    on.fit(whereToStart(spots, home), CLOSE, first);
  });
  const placed = useRef<MapHandle | null>(null);
  useEffect(() => {
    if (!map) return;
    goToResults(map, placed.current !== map);
    placed.current = map;
  }, [map, href]);

  const pins = useMemo(() => (camera ? clusterSpots(spots, camera.zoom) : []), [spots, camera]);
  const open = spots.filter((s) => chosen.includes(s.key));
  const openKey = open.map((s) => s.key).join(" ");

  // The cards cover the bottom of the map: move the pin clear of them, and hand them the focus.
  const keepInSight = useEffectEvent((on: MapHandle) => {
    remember({ chosen });
    on.cover(panel.current?.offsetHeight ?? 0);
    if (!open.length || !panel.current) return;
    on.reveal(open[0].point);
    if (tapped.current) panel.current.focus({ preventScroll: true });
    tapped.current = false;
  });
  useEffect(() => {
    if (map) keepInSight(map);
  }, [map, openKey]);

  function tap(pin: Pin<T>) {
    const points = pin.spots.map((s) => s.point);
    // come closer, unless even the closest view can't tell them apart
    if (clusterSpots(pin.spots, MAX_ZOOM).length > 1) {
      map?.fit(points, MAX_ZOOM);
      frame.current?.focus({ preventScroll: true }); // the pin gives way to the ones in it
    } else {
      tapped.current = true;
      setChosen(pin.spots.map((s) => s.key));
    }
  }

  function close() {
    setChosen([]);
    frame.current?.focus({ preventScroll: true });
  }

  async function findMe() {
    setLocating(true);
    const { point, problem } = await locate();
    setLocating(false);
    if (!point) return toast({ message: problem, variant: "warning" });
    setMe(point);
    lastMe = point;
    const near = spots
      .map((s) => s.point)
      .sort((a, b) => distanceKm(point, a) - distanceKm(point, b))
      .slice(0, NEAREST);
    map?.fit([point, ...near], CLOSE);
  }

  return (
    <ReturnHere className="mp-stage">
      <div ref={frame} tabIndex={-1} className="mp-focus">
        <MapFrame
          box={box}
          status={status}
          retry={retry}
          instead={
            <FilterLink href={listHref} className={buttonClass({ variant: "outline" })}>
              Show list
            </FilterLink>
          }
        >
          {map &&
            pins
              .filter((pin) => map.sees(pin.point))
              .map((pin) => {
                const all = pin.spots.flatMap((s) => s.items);
                const single = pin.spots.length === 1;
                const isOpen = pin.spots.some((s) => chosen.includes(s.key));
                const where = single && all.length > 1 ? ` at ${placeName(all[0])}` : "";
                return (
                  <OnMap
                    key={pin.key}
                    map={map}
                    point={pin.point}
                    anchor={single ? "bottom" : "center"}
                  >
                    <button
                      type="button"
                      className="mp-pin"
                      aria-label={describe(all) + where}
                      aria-expanded={isOpen}
                      onClick={() => tap(pin)}
                    >
                      {single ? (
                        <PlaceMark sport={look(all[0])} count={all.length} chosen={isOpen} />
                      ) : (
                        <span className={cn("mp-group", isOpen && "is-chosen")}>{pin.count}</span>
                      )}
                    </button>
                  </OnMap>
                );
              })}
          {map && me && (
            <OnMap map={map} point={me} anchor="center">
              <span className="mp-me" role="img" aria-label="You are here" />
            </OnMap>
          )}
          <MapButtons map={map} onLocate={findMe} locating={locating} />
        </MapFrame>
      </div>
      {open.length > 0 && (
        <section
          ref={panel}
          tabIndex={-1}
          className="mp-panel"
          aria-label={describe(open.flatMap((s) => s.items))}
          onKeyDown={(e) => e.key === "Escape" && close()}
        >
          <div className="mp-panel-head">
            <div className="mp-panel-names">
              <h3 className="mp-panel-title">
                {open.length === 1
                  ? placeName(open[0].items[0])
                  : describe(open.flatMap((s) => s.items))}
              </h3>
              {me && (
                <p className="mp-panel-sub">
                  {formatDistance(distanceKm(me, open[0].point))} from you
                </p>
              )}
            </div>
            <IconButton icon="close" label="Close" ghost onClick={close} />
          </div>
          <div className="mp-panel-list">
            {open.flatMap((s) => s.items).map((item) => card(item))}
          </div>
        </section>
      )}
    </ReturnHere>
  );
}

// The player's own city when something is there, or else everything.
function whereToStart(spots: { point: Point }[], home: Point | null): Point[] {
  const all = spots.map((s) => s.point);
  const near = home ? all.filter((p) => distanceKm(home, p) <= SAME_CITY) : [];
  return near.length ? near : all;
}
