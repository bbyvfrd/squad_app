"use client";

import { useTheme } from "next-themes";
import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { loadMap } from "@/lib/map/load";
import type { Point } from "@/lib/map/point";
import type { MapTheme } from "@/lib/map/palette";
import { MapUnsupportedError, type MapHandle, type View } from "@/lib/map/types";
import { useMapsSetup } from "./maps-setup";

// loading: pins and buttons work already, the map under them is on its way.
export type MapStatus = "loading" | "ready" | "failed" | "unsupported";

const TOO_LONG = 20_000; // ms without a map, after which the screen offers to try again

// A map in the element that gets `box`. It is made again by `retry`, and by itself when the
// connection comes back after a failure.
export function useMap(options: {
  view: () => View; // where it starts. Read each time the map is made
  label: string;
  still?: boolean;
  wait?: boolean; // not needed yet
  onMove?: (map: MapHandle) => void;
  onTap?: (point: Point, map: MapHandle) => void;
}) {
  const { wait = false } = options;
  const box = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<MapHandle | null>(null);
  const [status, setStatus] = useState<MapStatus>("loading");
  const [attempt, setAttempt] = useState(0);
  const { resolvedTheme } = useTheme();
  const { googleKey } = useMapsSetup();

  const retry = useCallback(() => {
    setStatus("loading");
    setAttempt((n) => n + 1);
  }, []);

  const moved = useEffectEvent((made: MapHandle) => options.onMove?.(made));
  const tapped = useEffectEvent((point: Point, made: MapHandle) => options.onTap?.(point, made));
  const make = useEffectEvent(
    (create: Awaited<ReturnType<typeof loadMap>>["createMap"], container: HTMLDivElement) => {
      const { view, label, still, onMove, onTap } = options;
      const made: MapHandle = create(container, {
        view: view(),
        theme: themeOnPage(),
        label,
        still,
        onReady: () => setStatus("ready"),
        onFail: () => setStatus("failed"),
        onMove: onMove && (() => moved(made)),
        onTap: onTap && ((point) => tapped(point, made)),
      });
      return made;
    },
  );

  useEffect(() => {
    if (wait) return;
    let gone = false;
    let made: MapHandle | undefined;
    const slow = setTimeout(
      () => setStatus((s) => (s === "loading" ? "failed" : s)), // may still come, see onReady
      TOO_LONG,
    );
    loadMap(googleKey)
      .then(({ createMap }) => {
        if (gone || !box.current) return;
        made = make(createMap, box.current);
        setMap(made);
      })
      .catch((error: unknown) => {
        if (!gone) setStatus(error instanceof MapUnsupportedError ? "unsupported" : "failed");
      });
    return () => {
      gone = true;
      clearTimeout(slow);
      made?.destroy();
      setMap(null);
    };
  }, [wait, attempt, googleKey]);

  useEffect(() => {
    if (status !== "failed") return;
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, [status, retry]);

  // the theme can be switched while the map shows
  useEffect(() => {
    if (map && resolvedTheme) map.setTheme(resolvedTheme === "dark" ? "dark" : "light");
  }, [map, resolvedTheme]);

  return { box, map, status, retry };
}

// What the page shows now. next-themes answers a moment later than the first map is made.
const themeOnPage = (): MapTheme =>
  document.documentElement.dataset.theme === "dark" ? "dark" : "light";
