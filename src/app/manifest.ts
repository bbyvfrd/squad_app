import type { MetadataRoute } from "next";

// What a phone uses when SQUAD is added to the home screen. A manifest takes plain colors,
// not tokens: these are --linen-200 (the page) and --steel-700 (the icon's ground).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "SQUAD",
    short_name: "SQUAD",
    description: "Find games. Run them. Get noticed.",
    start_url: "/",
    display: "standalone",
    background_color: "#EBE7DB",
    theme_color: "#EBE7DB",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
