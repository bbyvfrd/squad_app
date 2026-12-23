// src/components/venues/venue-filters.test.tsx
// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import Link from "next/link";
import { use, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FilterScope } from "@/components/ui/filter-scope";
import { VenueFilters } from "./venue-filters";

let query = "";
const router = { replace: vi.fn(), push: vi.fn() };
vi.mock("next/navigation", () => ({
  useRouter: () => router,
  useSearchParams: () => new URLSearchParams(query),
}));

const CITIES = Promise.resolve([
  { key: "baku", name: "Baku" },
  { key: "ganja", name: "Ganja" },
]);
const screenAt = (q: string) => {
  query = q;
  return (
    <>
      <VenueFilters cities={CITIES} />
      <Link href="/app/venues/v1">A venue</Link>
    </>
  );
};
const box = () => screen.getByRole<HTMLInputElement>("textbox", { name: "Search venues" });
const type = (value: string) => fireEvent.change(box(), { target: { value } });
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));
// jsdom can't follow a link, and next/link needs an app router to; the clicks still count.
const follow = (link: HTMLElement) => {
  const stop = (e: Event) => e.preventDefault();
  window.addEventListener("click", stop);
  fireEvent.click(link);
  window.removeEventListener("click", stop);
};

beforeEach(() => {
  vi.useFakeTimers();
  router.replace.mockReset();
  router.push.mockReset();
  // jsdom has no showModal
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("venue search", () => {
  it("changes the URL once, 300 ms after the last key, and keeps the other filters", () => {
    render(screenAt("sport=padel&city=baku&cursor=abc"));
    type("s");
    wait(200);
    type("a&b ");
    wait(299);
    expect(router.replace).not.toHaveBeenCalled();
    wait(1);
    expect(router.replace).toHaveBeenCalledExactlyOnceWith(
      "/app/venues?sport=padel&city=baku&q=a%26b",
      { scroll: false },
    );
  });
  it("applies at once on Enter, and not again later", () => {
    render(screenAt(""));
    type("sahil");
    fireEvent.submit(box());
    expect(router.replace).toHaveBeenCalledTimes(1);
    wait(1000);
    expect(router.replace).toHaveBeenCalledTimes(1);
  });
  it("does nothing when the search itself has not changed", () => {
    render(screenAt("q=union"));
    type("union ");
    wait(300);
    expect(router.replace).not.toHaveBeenCalled();
    expect(box()).toHaveValue("union ");
  });
  it("clears with the button, which removes q and keeps the box focused", () => {
    render(screenAt("city=baku&q=sahil"));
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(router.replace).toHaveBeenCalledExactlyOnceWith("/app/venues?city=baku", {
      scroll: false,
    });
    expect(box()).toHaveValue("");
    expect(box()).toHaveFocus();
    expect(screen.queryByRole("button", { name: "Clear" })).toBeNull();
  });
  it("follows the URL when Back changes it", () => {
    const { rerender } = render(screenAt("q=sahil"));
    expect(box()).toHaveValue("sahil");
    rerender(screenAt("q=union"));
    expect(box()).toHaveValue("union");
    rerender(screenAt(""));
    expect(box()).toHaveValue("");
  });
  it("keeps what is being typed when an earlier search arrives late", () => {
    const { rerender } = render(screenAt(""));
    type("s");
    wait(300);
    type("sa");
    wait(300);
    type("sah");
    rerender(screenAt("q=s"));
    expect(box()).toHaveValue("sah");
    rerender(screenAt("q=sa"));
    expect(box()).toHaveValue("sah");
  });
});

describe("a link followed while the search is not in the URL yet", () => {
  it("does not come back to the list from a venue", () => {
    render(screenAt(""));
    type("sah");
    follow(screen.getByRole("link", { name: "A venue" }));
    wait(1000);
    expect(router.replace).not.toHaveBeenCalled();
  });
  it("takes the search along when it is a filter", () => {
    render(screenAt("city=baku"));
    type("sah");
    fireEvent.click(screen.getByRole("link", { name: "Padel" }));
    wait(1000);
    expect(router.replace).not.toHaveBeenCalled();
    expect(router.push).toHaveBeenCalledExactlyOnceWith("/app/venues?sport=padel&city=baku&q=sah");
  });
  it("keeps a filter that is still loading when a search follows it", () => {
    render(screenAt("city=baku"));
    follow(screen.getByRole("link", { name: "Padel" }));
    type("sah");
    wait(300);
    expect(router.replace).toHaveBeenCalledExactlyOnceWith(
      "/app/venues?sport=padel&city=baku&q=sah",
      { scroll: false },
    );
  });
});

// On the Venues page the filters share a scope with the list, so a change shows before its
// list has arrived.
describe("while a changed list is on its way", () => {
  // The list, which never arrives once someone goes anywhere.
  function SlowList() {
    const [coming, setComing] = useState<Promise<void> | null>(null);
    router.push.mockImplementation(() => setComing(new Promise(() => {})));
    router.replace.mockImplementation(() => setComing(new Promise(() => {})));
    if (coming) use(coming);
    return null;
  }
  // awaited, because a component is suspended meanwhile
  const run = (does: () => void) => act(async () => does());
  const scoped = (q: string) => {
    query = q;
    return run(() => {
      render(
        <FilterScope>
          <VenueFilters cities={CITIES} />
          <SlowList />
        </FilterScope>,
      );
    });
  };
  const tap = (name: string) => run(() => screen.getByRole("button", { name }).click());
  beforeEach(() => {
    vi.stubGlobal("fetch", () => new Promise(() => {})); // the count
  });

  it("adds a search to what the sheet has just applied, and keeps the text and focus", async () => {
    await scoped("city=baku");
    await tap("Filters");
    await tap("Per hour");
    await tap("Lowest price");
    await tap("Show venues");
    expect(screen.getByRole("button", { name: "Filters, 1 on" })).toBeInTheDocument();
    box().focus();
    await run(() => type("sah"));
    await run(() => vi.advanceTimersByTime(300));
    expect(router.replace).toHaveBeenCalledExactlyOnceWith(
      "/app/venues?city=baku&unit=hour&sort=price&q=sah",
      { scroll: false },
    );
    expect(box()).toHaveValue("sah");
    expect(box()).toHaveFocus();
  });
  it("keeps a search that is still loading when the sheet is applied", async () => {
    await scoped("");
    await run(() => type("sah"));
    await run(() => vi.advanceTimersByTime(300));
    await tap("Filters");
    await tap("Has upcoming games");
    await tap("Show venues");
    expect(router.push).toHaveBeenCalledExactlyOnceWith("/app/venues?q=sah&games=1");
    expect(box()).toHaveValue("sah");
  });
});

describe("sport chips", () => {
  it("mark the URL's sport and keep the city and the search", () => {
    render(screenAt("sport=padel&city=baku&q=sah&cursor=abc"));
    const chips = within(screen.getByRole("navigation", { name: "Filter by sport" }));
    expect(chips.getByRole("link", { name: "Padel" })).toHaveAttribute("aria-current", "page");
    expect(chips.getByRole("link", { name: "Tennis" })).toHaveAttribute(
      "href",
      "/app/venues?sport=tennis&city=baku&q=sah",
    );
  });
});

describe("city filter", () => {
  const open = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

  it("holds its place, like the filter button, while the cities load, and leaves what is typed alone", async () => {
    query = "";
    let arrive = (_: { key: string; name: string }[]) => {};
    render(<VenueFilters cities={new Promise((done) => (arrive = done))} />);
    expect(screen.queryByRole("button", { name: /City|Filters/ })).toBeNull();
    type("sah");
    await act(async () => arrive(await CITIES));
    expect(screen.getByRole("button", { name: "City: All cities" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Filters" })).toBeInTheDocument();
    expect(box()).toHaveValue("sah");
  });
  it("opens a sheet with every city, marks the current one, and keeps the sport and search", async () => {
    await act(async () => render(screenAt("sport=padel&city=baku&q=sah&cursor=abc")));
    open("City: Baku");
    const sheet = within(screen.getByRole("dialog", { name: "City" }));
    expect(sheet.getAllByRole("link").map((a) => [a.textContent, a.getAttribute("href")])).toEqual([
      ["All cities", "/app/venues?sport=padel&q=sah"],
      ["Bakucheck", "/app/venues?sport=padel&city=baku&q=sah"],
      ["Ganja", "/app/venues?sport=padel&city=ganja&q=sah"],
    ]);
    expect(sheet.getByRole("link", { current: "page" })).toHaveTextContent("Baku");
  });
  it("says All cities for none, and closes once a city is chosen", async () => {
    await act(async () => render(screenAt("")));
    open("City: All cities");
    follow(screen.getByRole("link", { name: "Ganja" }));
    expect(screen.queryByRole("link", { name: "Ganja" })).toBeNull();
  });
  it("is left out when the cities could not be read", async () => {
    await act(async () => render(<VenueFilters cities={Promise.resolve([])} />));
    expect(screen.queryByRole("button", { name: /City/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Filters" })).toBeInTheDocument();
    expect(box()).toBeInTheDocument();
  });
});
