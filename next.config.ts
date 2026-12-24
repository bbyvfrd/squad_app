import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // The avatars are on every list of people. Without this a browser asks for each one again on
  // every page. After a day it still shows the one it has, and looks for a newer one meanwhile.
  headers: async () => [
    {
      source: "/avatars/:file*",
      headers: [
        { key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" },
      ],
    },
  ],
};

export default nextConfig;
