"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useFilterGo, useFilterParams } from "@/components/ui/filter-scope";
import { searchText } from "@/lib/search/text";
import { oneParam } from "@/lib/ui/list-url";

const TYPING_PAUSE = 300; // ms

// A search box whose text lives in the URL as `q`, so Back and a shared link keep it. While
// someone types, the box runs ahead of the URL, and the code below keeps the two from undoing
// each other on a slow connection. `root` goes around the box and the list's other filters,
// `box` into SearchBox.
export function useTypedSearch({
  path,
  pages,
}: {
  path: string;
  pages: string[]; // what says how far the list was read: a new text starts it over
}) {
  const go = useFilterGo();
  const search = useSearchParams().toString();
  const inQuery = (query: string) => searchText(oneParam(new URLSearchParams(query), "q"));
  const q = inQuery(search) ?? "";

  const root = useRef<HTMLDivElement>(null);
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

  // The query last asked for, here or by another filter in the same FilterScope. The URL
  // shows it only once its page has loaded.
  const latest = useFilterParams().toString();
  const asked = useRef(latest);
  useEffect(() => {
    asked.current = latest;
  }, [latest]);

  function withSearch(from: string, value: string): string {
    const query = new URLSearchParams(from);
    const next = searchText(value);
    if (next) query.set("q", next);
    else query.delete("q");
    for (const name of pages) query.delete(name);
    setSent([...sent, next ?? ""]);
    asked.current = query.toString();
    return query.size ? `${path}?${query}` : path;
  }

  function apply(value: string) {
    clearTimeout(timer.current);
    if (searchText(value) === inQuery(asked.current)) return;
    go(withSearch(asked.current, value), true);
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

  // A link followed before the search is in the URL. An item or another screen wins: the
  // timer must not pull the player back here. A filter takes the search along. It listens on
  // the document because the tab bar and the list are outside `root`.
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
      go(withSearch(asked.current, text));
    }
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  });

  return {
    root,
    box: {
      text,
      onType: type,
      onSubmit: () => apply(text),
      onClear: () => {
        setText("");
        apply("");
      },
    },
  };
}
