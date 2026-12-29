import "server-only";
import { headers } from "next/headers";
import { unstable_rethrow } from "next/navigation";
import { config } from "@/lib/config";

/**
 * How a request reaches Supabase Auth. It limits sign-ups, logins, codes and session renewals by
 * address, and all of ours come from this server. Unless it hears whose request it is, everyone
 * shares one allowance, and one person can use it up. It takes our word for the address only
 * with a secret key, so without one the publishable key goes alone, as it does outside a request.
 */
export type Connection = { key: string; headers: Record<string, string> };

const alone: Connection = { key: config.supabasePublishableKey, headers: {} };

export function connectionFor(request: Pick<Headers, "get">): Connection {
  const secret = secretKey();
  const address = addressOf(request);
  return secret && address ? { key: secret, headers: { "sb-forwarded-for": address } } : alone;
}

// The host has to overwrite this header, as Vercel does. If it only adds to it, the first
// address is whatever the browser claims.
export const addressOf = (request: Pick<Headers, "get">): string | undefined =>
  request.get("x-forwarded-for")?.split(",")[0].trim() || undefined;

export async function connection(): Promise<Connection> {
  if (!secretKey()) return alone;
  try {
    return connectionFor(await headers());
  } catch (err) {
    unstable_rethrow(err); // Next's own signals, such as "render this page on request"
    return alone;
  }
}

// The older service_role key is a JWT, and Supabase takes no address with it.
const secretKey = () =>
  config.supabaseServiceRoleKey?.startsWith("sb_secret_")
    ? config.supabaseServiceRoleKey
    : undefined;
