import type { Transport } from "./changes";

// getCurrentUser takes a Bearer over the cookie, so a request that has one is native.
export const transportOf = (req: Request): Transport =>
  /^Bearer\s+\S+/i.test(req.headers.get("authorization") ?? "") ? "native" : "web";
