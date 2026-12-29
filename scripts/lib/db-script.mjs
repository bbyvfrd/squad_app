// scripts/lib/db-script.mjs
// Shared by the scripts the founder runs by hand against a database. They read their own
// environment, print what they will change, and write only with --yes.
import { parseArgs as parse } from "node:util";
import postgres from "postgres";
import { withTls } from "../../src/lib/config/database-url.mjs";

// The staging Supabase project. Not a secret: it is part of the project's public address.
export const STAGING_REF = "dvhehmjttbvznvpxjmwj";

const LOCAL_HOSTS = ["127.0.0.1", "localhost"];

/**
 * `names` are the values given without a flag, in order. All of them are required.
 * @param {string[]} argv
 * @param {{ names?: string[], options?: Record<string, { type: "string" | "boolean" }> }} [accepts]
 */
export function parseArgs(argv, { names = [], options = { target: { type: "string" } } } = {}) {
  const { values, positionals } = parse({
    args: argv,
    options: { ...options, yes: { type: "boolean", default: false } },
    allowPositionals: names.length > 0,
  });
  if (positionals.length !== names.length) {
    throw new Error(`Expected ${names.map((n) => `<${n}>`).join(" ")}`);
  }
  return { ...values, ...Object.fromEntries(names.map((n, i) => [n, positionals[i]])) };
}

// A venue account's details, as venueProfileSchema in src/lib/venues/schemas.ts stores them.
// A test keeps the two the same.
export function venueProfile(businessName, phone) {
  const name = (businessName ?? "").normalize("NFC").trim();
  if (name.length < 1 || name.length > 80) {
    throw new Error("A venue needs --business-name, up to 80 characters");
  }
  const contactPhone = (phone ?? "").replace(/[\s()[\]\p{Pd}]/gu, "");
  if (!/^\+?\d{4,15}$/.test(contactPhone)) {
    throw new Error("A venue needs --phone, 4 to 15 digits");
  }
  return { businessName: name, contactPhone };
}

// Never puts the address in the message: it holds the password.
function parseUrl(value, name) {
  if (!value || !URL.canParse(value)) throw new Error(`${name} is not set to an address`);
  return new URL(value);
}

// The Supabase project a database address belongs to, or null. The pooler carries it in
// the user name, a direct connection in the host.
function databaseRef(url) {
  if (url.hostname.endsWith(".pooler.supabase.com")) {
    return url.username.match(/^postgres\.([a-z]+)$/)?.[1] ?? null;
  }
  return url.hostname.match(/^db\.([a-z]+)\.supabase\.co$/)?.[1] ?? null;
}

// Throws unless both addresses are the target's. There is no production target.
export function checkTarget({ target, databaseUrl, supabaseUrl, stagingRef }) {
  if (target !== "local" && target !== "staging") {
    throw new Error("Say where to write: --target local or --target staging");
  }
  const database = parseUrl(databaseUrl, "DATABASE_URL");
  const api = parseUrl(supabaseUrl, "NEXT_PUBLIC_SUPABASE_URL");
  const matches =
    target === "local"
      ? LOCAL_HOSTS.includes(database.hostname) && LOCAL_HOSTS.includes(api.hostname)
      : databaseRef(database) === stagingRef && api.hostname === `${stagingRef}.supabase.co`;
  if (!matches) throw new Error(`These addresses are not the ${target} project. Nothing was done.`);
}

export function connect() {
  const url = parseUrl(process.env.DATABASE_URL, "DATABASE_URL");
  console.log(`Database: ${url.hostname}`);
  return postgres(withTls(url.href), { max: 1, prepare: false });
}
