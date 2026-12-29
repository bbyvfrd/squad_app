import postgres from "postgres";
import { describe, expect, it } from "vitest";
import { withTls } from "./database-url.mjs";
import { parseEnv } from "./index";

const HOSTED =
  "postgresql://postgres.ref:p%40ss@aws-1-eu-central-1.pooler.supabase.com:6543/postgres";
const LOCAL = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";

describe("withTls", () => {
  it("asks a hosted database for an encrypted connection, and the driver does", () => {
    expect(withTls(HOSTED)).toBe(`${HOSTED}?sslmode=require`);
    expect(withTls(`${HOSTED}?pgbouncer=true`)).toBe(`${HOSTED}?pgbouncer=true&sslmode=require`);
    // the driver connects only with the first query
    expect(postgres(withTls(HOSTED)).options.ssl).toBe("require");
    expect(postgres(HOSTED).options.ssl).toBe(false); // why this is needed
  });
  it.each([
    LOCAL,
    LOCAL.replace("127.0.0.1", "localhost"),
    LOCAL.replace("127.0.0.1", "[::1]"),
    `${HOSTED}?sslmode=verify-full`,
    `${HOSTED}?sslmode=disable`,
    "", // drizzle-kit generate needs no database
    "not an address",
  ])("leaves %j as it is", (url) => {
    expect(withTls(url)).toBe(url);
  });
  it("is what the app connects with", () => {
    const env = {
      NODE_ENV: "test",
      NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key",
    };
    expect(parseEnv({ ...env, DATABASE_URL: HOSTED }).databaseUrl).toBe(withTls(HOSTED));
  });
});
