// src/lib/db/schedule-jobs.integration.test.ts
// Runs scripts/schedule-jobs.mjs as deploy.yml does, against the local database.
import { execFile } from "node:child_process";
import { readdirSync } from "node:fs";
import { promisify } from "node:util";
import { sql } from "drizzle-orm";
import { afterAll, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { client, db } from "./client";

const run = promisify(execFile);
const schedule = (APP_URL: string) =>
  run("node", ["scripts/schedule-jobs.mjs"], { env: { ...process.env, APP_URL } });

afterAll(async () => {
  await db.execute(sql`select cron.unschedule('app-jobs')`);
  await client.end();
});

it("leaves one schedule for every job, and says when the app can't be reached", async () => {
  await schedule("http://127.0.0.1:8");
  const { stdout } = await schedule("http://127.0.0.1:9");
  const rows = await db.execute(
    sql`select schedule, command from cron.job where jobname = 'app-jobs'`,
  );
  expect(rows).toHaveLength(1);
  expect(rows[0].schedule).toBe("*/10 * * * *");
  expect(rows[0].command).not.toContain("127.0.0.1:8");
  for (const job of readdirSync("src/app/api/jobs")) {
    const url = `http://127.0.0.1:9/api/jobs/${job}`;
    expect(rows[0].command).toContain(url);
    expect(stdout).toContain(`::warning::The database could not start ${url}: `);
  }
}, 90_000);
