import { afterAll, describe } from "vitest";
import { config } from "@/lib/config";
import { client } from "@/lib/db/client";
import { SupabaseAuthProvider } from "./supabase";
import { runContract } from "./auth-contract";

// Real Auth/Postgres run of the shared contract (§11.1). Needs the integration env
// (real SUPABASE_URL + publishable/anon key, email confirmations OFF per §9). A
// unique email BASE per run keeps reruns from colliding; runContract sub-addresses
// it per case (a@… → contract-<ts>+meta@…) so the cases don't collide either.
//
// `runContract` is the single source of truth, authored + exported in ./auth-contract
// (NOT the .test.ts) — this file only ADDS the real-adapter run; the in-memory unit run
// lives in ./auth.contract.test.ts. Run via:
//   pnpm dotenv -e .env.local -- pnpm test:integration \
//     src/lib/auth/supabase.contract.integration.test.ts
const run = `contract-${Date.now()}`;
const emailBase = `${run}@example.com`;

afterAll(async () => {
  await client`delete from auth.users where email like ${`${run}+%`}`;
  await client.end();
});

describe("SupabaseAuthProvider (integration)", () => {
  runContract(
    "SupabaseAuthProvider",
    () =>
      SupabaseAuthProvider.fromConfig(config.supabaseUrl, {
        key: config.supabasePublishableKey,
        headers: {},
      }),
    emailBase,
  );
});
