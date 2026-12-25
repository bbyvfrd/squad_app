// src/lib/map/palette.ts
// The map's own colours, for both map libraries. A map can't read the design tokens, so the two
// palettes repeat them.
export type MapTheme = "light" | "dark";

export type Palette = {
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

export const PALETTES: Record<MapTheme, Palette> = {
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
