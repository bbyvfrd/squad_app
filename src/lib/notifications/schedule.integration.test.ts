// src/lib/notifications/schedule.integration.test.ts
// Runs scripts/schedule-reminders.mjs as deploy.yml does, against the local database.
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { sql } from "drizzle-orm";
import { afterAll, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { client, db } from "@/lib/db/client";

const run = promisify(execFile);
const schedule = (APP_URL: string) =>
  run("node", ["scripts/schedule-reminders.mjs"], { env: { ...process.env, APP_URL } });

afterAll(async () => {
  await db.execute(sql`select cron.unschedule('reminders')`);
  await client.end();
});

it("leaves one job with the latest address, and says when the app can't be reached", async () => {
  await schedule("http://127.0.0.1:8");
  const { stdout } = await schedule("http://127.0.0.1:9");
  expect(stdout).toContain("::warning::The database could not start the reminder job");
  const jobs = await db.execute(
    sql`select schedule, command from cron.job where jobname = 'reminders'`,
  );
  expect(jobs).toHaveLength(1);
  expect(jobs[0]).toMatchObject({
    schedule: "*/10 * * * *",
    command: expect.stringContaining("'http://127.0.0.1:9/api/jobs/reminders'"),
  });
}, 90_000);
