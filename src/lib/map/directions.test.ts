import { expect, it } from "vitest";
import { directionLinks, searchLinks } from "./directions";

it("sends an exact spot to each map app", () => {
  expect(directionLinks({ lat: 40.4093, lng: 49.8671 })).toEqual([
    {
      app: "Google Maps",
      href: "https://www.google.com/maps/dir/?api=1&destination=40.4093%2C49.8671",
    },
    { app: "Waze", href: "https://waze.com/ul?ll=40.4093%2C49.8671&navigate=yes" },
    { app: "Apple Maps", href: "https://maps.apple.com/?daddr=40.4093%2C49.8671" },
  ]);
});

it("searches for the words of a place without one, whatever is in them", () => {
  const place = "Şəhər Parkı & co, 12 Səməd Vurğun küç.";
  for (const { href } of searchLinks(place)) {
    const query = new URL(href).searchParams;
    expect(query.get("query") ?? query.get("q")).toBe(place);
  }
});

it("names the place to Google Maps when it is one there", () => {
  const google = (links: { app: string; href: string }[]) => new URL(links[0]!.href).searchParams;
  const way = google(directionLinks({ lat: 40.4, lng: 49.8 }, "ChIJ_abc"));
  expect(way.get("destination_place_id")).toBe("ChIJ_abc");
  expect(google(searchLinks("Yard", "ChIJ_abc")).get("query_place_id")).toBe("ChIJ_abc");
});
