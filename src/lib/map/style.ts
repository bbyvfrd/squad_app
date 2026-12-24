// src/lib/map/style.ts
// How the map looks: our own colours over OpenFreeMap's tiles, which are free and need no key
// (maps spec, M1). The layer names are those of the OpenMapTiles schema. A canvas can't read
// the design tokens, so the two palettes repeat them.
import type { ExpressionSpecification, LayerSpecification, StyleSpecification } from "maplibre-gl";

export type MapTheme = "light" | "dark";

export const TILE_HOST = "https://tiles.openfreemap.org";
const SOURCE = "tiles";

type Palette = {
  land: string;
  built: string; // residential areas
  building: string;
  water: string;
  grass: string;
  wood: string;
  sand: string;
  pitch: string; // where people play, so it stands out
  pitchLine: string;
  road: string;
  roadEdge: string;
  main: string;
  mainEdge: string;
  rail: string;
  border: string;
  text: string;
  textQuiet: string;
  textWater: string;
  halo: string;
};

const PALETTES: Record<MapTheme, Palette> = {
  light: {
    land: "#f0ece1",
    built: "#ebe7db",
    building: "#e0dacb",
    water: "#b9d0da",
    grass: "#dbe1c6",
    wood: "#cbd7b4",
    sand: "#ece2c6",
    pitch: "#b9d3a0",
    pitchLine: "#8fb173",
    road: "#fdfcf8",
    roadEdge: "#d8d4ca",
    main: "#fbe9c9",
    mainEdge: "#d9c59c",
    rail: "#b5b0a2",
    border: "#8c8775",
    text: "#13222c",
    textQuiet: "#3a4550",
    textWater: "#3b6275",
    halo: "#f5f2e9",
  },
  dark: {
    land: "#13222c",
    built: "#152631",
    building: "#1d3444",
    water: "#09131a",
    grass: "#17302d",
    wood: "#15302a",
    sand: "#26302f",
    pitch: "#23513f",
    pitchLine: "#3f7a60",
    road: "#2a4150",
    roadEdge: "#0c1820",
    main: "#48606f",
    mainEdge: "#0c1820",
    rail: "#3a4f5d",
    border: "#6b7480",
    text: "#f5f2e9",
    textQuiet: "#bec4ce",
    textWater: "#8fb0c0",
    halo: "#0c1820",
  },
};

// The app is in English, and streets have only their Azerbaijani name.
const NAME: ExpressionSpecification = [
  "coalesce",
  ["get", "name:en"],
  ["get", "name_en"],
  ["get", "name:latin"],
  ["get", "name"],
];
const REGULAR = ["Noto Sans Regular"];
const BOLD = ["Noto Sans Bold"];

const byZoom = (...stops: number[]): ExpressionSpecification =>
  ["interpolate", ["exponential", 1.5], ["zoom"], ...stops] as unknown as ExpressionSpecification;
const oneOf = (field: string, values: string[]): ExpressionSpecification => [
  "in",
  ["get", field],
  ["literal", values],
];

const MAIN = ["motorway", "trunk", "primary"];
const MIDDLE = ["secondary", "tertiary"];
const SMALL = ["minor", "service"];

function layers(c: Palette): LayerSpecification[] {
  const area = (
    id: string,
    layer: string,
    filter: ExpressionSpecification | undefined,
    color: string,
  ): LayerSpecification => ({
    id,
    type: "fill",
    source: SOURCE,
    "source-layer": layer,
    ...(filter && { filter }),
    paint: { "fill-color": color },
  });
  const road = (
    id: string,
    classes: string[],
    color: string,
    width: ExpressionSpecification,
    minzoom: number,
  ): LayerSpecification => ({
    id,
    type: "line",
    source: SOURCE,
    "source-layer": "transportation",
    minzoom,
    filter: oneOf("class", classes),
    layout: { "line-cap": "round", "line-join": "round" },
    paint: { "line-color": color, "line-width": width },
  });
  const label = (
    id: string,
    layer: string,
    color: string,
    more: {
      filter?: ExpressionSpecification;
      minzoom?: number;
      maxzoom?: number;
      size: ExpressionSpecification;
      font?: string[];
      along?: boolean;
    },
  ): LayerSpecification => ({
    id,
    type: "symbol",
    source: SOURCE,
    "source-layer": layer,
    ...(more.filter && { filter: more.filter }),
    ...(more.minzoom && { minzoom: more.minzoom }),
    ...(more.maxzoom && { maxzoom: more.maxzoom }),
    layout: {
      "text-field": NAME,
      "text-font": more.font ?? REGULAR,
      "text-size": more.size,
      "text-max-width": 8,
      ...(more.along && { "symbol-placement": "line" as const }),
    },
    paint: { "text-color": color, "text-halo-color": c.halo, "text-halo-width": 1.4 },
  });

  return [
    { id: "land", type: "background", paint: { "background-color": c.land } },
    area("built", "landuse", oneOf("class", ["residential", "commercial", "retail"]), c.built),
    area("sand", "landcover", oneOf("class", ["sand"]), c.sand),
    area("grass", "landcover", oneOf("class", ["grass", "farmland", "wetland"]), c.grass),
    area("wood", "landcover", oneOf("class", ["wood"]), c.wood),
    area("park", "park", undefined, c.grass),
    area("water", "water", ["!=", ["get", "brunnel"], "tunnel"], c.water),
    {
      id: "river",
      type: "line",
      source: SOURCE,
      "source-layer": "waterway",
      filter: ["!=", ["get", "brunnel"], "tunnel"],
      paint: { "line-color": c.water, "line-width": byZoom(8, 0.6, 14, 2.5, 18, 10) },
    },
    area("pitch", "landuse", oneOf("class", ["pitch", "stadium", "track", "playground"]), c.pitch),
    {
      id: "pitch-line",
      type: "line",
      source: SOURCE,
      "source-layer": "landuse",
      minzoom: 14,
      filter: oneOf("class", ["pitch", "stadium", "track"]),
      paint: { "line-color": c.pitchLine, "line-width": 1 },
    },
    {
      id: "building",
      type: "fill",
      source: SOURCE,
      "source-layer": "building",
      minzoom: 13.5,
      paint: { "fill-color": c.building },
    },
    {
      id: "path",
      type: "line",
      source: SOURCE,
      "source-layer": "transportation",
      minzoom: 14.5,
      filter: oneOf("class", ["path", "track"]),
      paint: { "line-color": c.rail, "line-width": 1, "line-dasharray": [3, 2] },
    },
    {
      id: "rail",
      type: "line",
      source: SOURCE,
      "source-layer": "transportation",
      minzoom: 11,
      filter: ["all", oneOf("class", ["rail"]), ["!=", ["get", "brunnel"], "tunnel"]],
      paint: { "line-color": c.rail, "line-width": 1 },
    },
    road("small-edge", SMALL, c.roadEdge, byZoom(13, 1.2, 15, 5, 18, 21), 13),
    road("middle-edge", MIDDLE, c.roadEdge, byZoom(10, 1.2, 14, 6, 18, 28), 10),
    road("main-edge", MAIN, c.mainEdge, byZoom(6, 0.8, 11, 3.6, 14, 8.5, 18, 34), 6),
    road("small", SMALL, c.road, byZoom(13, 0.7, 15, 3.8, 18, 18), 13),
    road("middle", MIDDLE, c.road, byZoom(10, 0.7, 14, 4.6, 18, 25), 10),
    road("main", MAIN, c.main, byZoom(6, 0.5, 11, 2.4, 14, 6.8, 18, 30), 6),
    {
      id: "border",
      type: "line",
      source: SOURCE,
      "source-layer": "boundary",
      filter: ["all", ["==", ["get", "admin_level"], 2], ["!=", ["get", "maritime"], 1]],
      paint: { "line-color": c.border, "line-width": byZoom(4, 0.8, 12, 2) },
    },
    label("water-name", "water_name", c.textWater, { size: byZoom(5, 11, 14, 14) }),
    label("street-main", "transportation_name", c.textQuiet, {
      filter: oneOf("class", [...MAIN, ...MIDDLE]),
      minzoom: 13,
      size: byZoom(13, 10.5, 18, 14),
      along: true,
    }),
    label("street", "transportation_name", c.textQuiet, {
      filter: oneOf("class", SMALL),
      minzoom: 15,
      size: byZoom(15, 10.5, 18, 13),
      along: true,
    }),
    // stadiums, parks and stations are what people find their way by
    label("landmark", "poi", c.textQuiet, {
      filter: [
        "all",
        oneOf("class", [
          "stadium",
          "sports_centre",
          "swimming",
          "pitch",
          "park",
          "railway",
          "school",
          "college",
          "hospital",
          "shop",
          "museum",
        ]),
        ["<=", ["coalesce", ["get", "rank"], 99], 20],
      ],
      minzoom: 15.5,
      size: byZoom(15, 10.5, 18, 12.5),
    }),
    label("district", "place", c.textQuiet, {
      filter: oneOf("class", ["suburb", "quarter", "neighbourhood", "hamlet"]),
      minzoom: 11,
      maxzoom: 16,
      size: byZoom(11, 10.5, 15, 13),
    }),
    label("village", "place", c.textQuiet, {
      filter: oneOf("class", ["village"]),
      minzoom: 9.5,
      maxzoom: 16,
      size: byZoom(9, 10.5, 15, 15),
    }),
    label("town", "place", c.text, {
      filter: oneOf("class", ["town"]),
      minzoom: 7,
      maxzoom: 15,
      size: byZoom(7, 11, 14, 17),
      font: BOLD,
    }),
    label("city", "place", c.text, {
      filter: oneOf("class", ["city"]),
      minzoom: 4,
      maxzoom: 14,
      size: byZoom(5, 12, 13, 21),
      font: BOLD,
    }),
    label("country", "place", c.textQuiet, {
      filter: oneOf("class", ["country"]),
      maxzoom: 7,
      size: byZoom(3, 11, 7, 17),
      font: BOLD,
    }),
  ];
}

export function mapStyle(theme: MapTheme): StyleSpecification {
  return {
    version: 8,
    glyphs: `${TILE_HOST}/fonts/{fontstack}/{range}.pbf`,
    sources: {
      // its description also carries the credit that the map shows
      [SOURCE]: { type: "vector", url: `${TILE_HOST}/planet` },
    },
    layers: layers(PALETTES[theme]),
  };
}
