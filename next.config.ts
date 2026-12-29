import type { NextConfig } from "next";

// On every answer. The policy names only what no page needs: other sites' frames around ours,
// plugins, forms and a base address that lead elsewhere. A list of allowed scripts is not in it,
// because the map and Next's own inline scripts would each need an exception first.
const SECURITY_HEADERS = [
  {
    key: "Content-Security-Policy",
    value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'",
  },
  { key: "X-Frame-Options", value: "DENY" }, // the same for older browsers
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Google's key for the browser is tied to our address, so the origin has to be sent
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
  // not for subdomains: other things than the app may live there
  { key: "Strict-Transport-Security", value: "max-age=63072000" },
];

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  headers: async () => [
    { source: "/:path*", headers: SECURITY_HEADERS },
    // What the API says is for one person at one moment. A photo sets its own (photoResponse).
    {
      source: "/api/v1/:path((?!.*/photo(?:s/[^/]+)?$).*)",
      headers: [{ key: "Cache-Control", value: "private, no-store" }],
    },
    // The avatars are on every list of people. Without this a browser asks for each one again on
    // every page. After a day it still shows the one it has, and looks for a newer one meanwhile.
    {
      source: "/avatars/:file*",
      headers: [
        { key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" },
      ],
    },
  ],
};

export default nextConfig;
