// scripts/schedule-jobs.mjs
// Has the database start the app's jobs every ten minutes. deploy.yml runs this after a
// deploy. Running it again replaces the schedule, so there is only ever one, and it always
// knows the current address.
//
//   DATABASE_URL=... APP_URL=https://... node scripts/schedule-jobs.mjs
//
// The database keeps time because GitHub doesn't: it started a ten minute schedule once in
// nine hours (reminders.yml, kept as a spare). pg_cron keeps the time, pg_net sends the requests.
import postgres from "postgres";
import { withTls } from "../src/lib/config/database-url.mjs";

// The routes in src/app/api/jobs/. Keep the list in .github/workflows/reminders.yml the same.
const JOBS = ["reminders", "places"];

const { DATABASE_URL, APP_URL } = process.env;
if (!DATABASE_URL || !APP_URL || !URL.canParse(APP_URL)) {
  console.error("schedule-jobs: DATABASE_URL and APP_URL have to be set");
  process.exit(1);
}
const urls = JOBS.map((job) => new URL(`/api/jobs/${job}`, APP_URL).href);

const sql = postgres(withTls(DATABASE_URL), { max: 1, prepare: false, onnotice: () => {} });
try {
  await sql`create extension if not exists pg_cron with schema pg_catalog`;
  await sql`create extension if not exists pg_net with schema extensions`;
  // pg_cron never deletes its own log, so each run also drops what is older than a week
  await sql`
    select cron.schedule('app-jobs', '*/10 * * * *', format(
      $$with old as (delete from cron.job_run_details where end_time < now() - interval '7 days')
        select net.http_post(url := url, timeout_milliseconds := 60000)
        from unnest(%L::text[]) as url$$, ${urls}::text[]))`;
  console.log(`schedule-jobs: every ten minutes, POST ${urls.join(" and ")}`);

  // One request each now, to know that the database can reach the app at all.
  const sent = await sql`
    select url, net.http_post(url := url, timeout_milliseconds := 25000) as id
    from unnest(${urls}::text[]) as url`;
  let answers = [];
  for (let i = 0; i < 30 && answers.length < sent.length; i++) {
    await new Promise((done) => setTimeout(done, 1000));
    answers = await sql`
      select id, status_code, error_msg from net._http_response
      where id = any(${sent.map((s) => s.id)}::bigint[])`;
  }
  for (const { url, id } of sent) {
    const answer = answers.find((a) => a.id === id);
    const why = answer?.status_code ?? answer?.error_msg ?? "no answer in 30 seconds";
    if (why === 200) console.log(`schedule-jobs: ${url} answered`);
    else console.log(`::warning::The database could not start ${url}: ${why}`);
  }
} finally {
  await sql.end();
}
