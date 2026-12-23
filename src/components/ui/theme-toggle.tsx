"use client";

import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";
import { IconButton } from "./icon-button";
import { Segmented } from "./segmented";

// false during SSR + hydration, true once mounted on the client — without a
// setState-in-effect (next-themes' resolvedTheme is undefined until hydrated).
export function useHydrated() {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useHydrated();
  if (!mounted) return <IconButton icon="dark_mode" label="Toggle theme" ghost disabled />;
  const dark = resolvedTheme === "dark";
  return (
    <IconButton
      icon={dark ? "light_mode" : "dark_mode"}
      label={dark ? "Switch to light mode" : "Switch to dark mode"}
      ghost
      onClick={() => setTheme(dark ? "light" : "dark")}
    />
  );
}

type ThemeName = "light" | "dark";
const THEME_OPTIONS: { value: ThemeName; label: string }[] = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

// The explicit Light / Dark choice (Profile, and the owner's Account sheet). Until hydrated resolvedTheme is
// undefined, so the same control renders inside a disabled fieldset: Segmented has
// no disabled prop, and a disabled fieldset disables every radio in it natively.
export function ThemeChoice() {
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useHydrated();
  const choice = (
    <Segmented
      options={THEME_OPTIONS}
      value={resolvedTheme === "dark" ? "dark" : "light"}
      onChange={setTheme}
      label="Theme"
    />
  );
  return mounted ? choice : <fieldset disabled>{choice}</fieldset>;
}
