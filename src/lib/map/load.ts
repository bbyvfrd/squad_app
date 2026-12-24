// src/lib/map/load.ts
// Fetches the map library when a map is first shown. Browser only.
export const loadMap = () => import("./maplibre");
