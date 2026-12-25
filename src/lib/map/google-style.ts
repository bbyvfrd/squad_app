// src/lib/map/google-style.ts
// Google's map in our colours: the same picture as the free map's (maplibre-style.ts), as far
// as Google lets it be drawn.
import { PALETTES, type MapTheme } from "./palette";

type Rule = google.maps.MapTypeStyle;

export const backgroundOf = (theme: MapTheme): string => PALETTES[theme].land;

export function googleStyle(theme: MapTheme): Rule[] {
  const c = PALETTES[theme];
  const area = (featureType: string, color: string): Rule => ({
    featureType,
    elementType: "geometry",
    stylers: [{ color }],
  });
  const road = (featureType: string, color: string, edge: string): Rule[] => [
    { featureType, elementType: "geometry.fill", stylers: [{ color }] },
    { featureType, elementType: "geometry.stroke", stylers: [{ color: edge }] },
  ];
  const text = (featureType: string, color: string): Rule => ({
    featureType,
    elementType: "labels.text.fill",
    stylers: [{ color }],
  });
  const hidden = (featureType: string, elementType = "labels"): Rule => ({
    featureType,
    elementType,
    stylers: [{ visibility: "off" }],
  });
  const shown = (featureType: string, elementType = "labels.text"): Rule => ({
    featureType,
    elementType,
    stylers: [{ visibility: "on" }],
  });

  return [
    // our pins are the only marks on the map
    hidden("all", "labels.icon"),
    { elementType: "labels.text.fill", stylers: [{ color: c.textQuiet }] },
    { elementType: "labels.text.stroke", stylers: [{ color: c.halo }] },

    area("landscape", c.land),
    area("landscape.man_made", c.built),
    {
      featureType: "landscape.man_made",
      elementType: "geometry.stroke",
      stylers: [{ color: c.building }],
    },
    area("water", c.water),
    text("water", c.textWater),
    area("poi", c.built),
    area("poi.park", c.grass),
    area("poi.sports_complex", c.pitch), // where people play, so it stands out

    ...road("road", c.road, c.roadEdge),
    ...road("road.highway", c.main, c.mainEdge),
    area("transit.line", c.rail),
    area("transit.station", c.built),

    {
      featureType: "administrative.country",
      elementType: "geometry.stroke",
      stylers: [{ color: c.border }],
    },
    text("administrative.locality", c.text),
    hidden("administrative.land_parcel"),

    // people find their way by these, and not by the shops beside them
    hidden("poi"),
    shown("poi.park"),
    shown("poi.sports_complex"),
    shown("poi.attraction"),
    shown("poi.school"),
    shown("poi.medical"),
    hidden("transit"),
    shown("transit.station.rail"),
    shown("transit.station.airport"),
  ];
}
