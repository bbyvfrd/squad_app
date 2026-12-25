// scripts/schedule-reminders.mjs
// Has the database ask the app every ten minutes to send the reminders that are due.
// deploy.yml runs this after a deploy. Running it again replaces the job, so there is only
// ever one, and it always knows the current address.
//
//   DATABASE_URL=... APP_URL=https://... node scripts/schedule-reminders.mjs
//
// The database keeps time because GitHub doesn't: it started a ten minute schedule once in
// four hours (reminders.yml, kept as a spare). pg_cron keeps the time, pg_net sends the request.
import postgres from "postgres";

const { DATABASE_URL, APP_URL } = process.env;
if (!DATABASE_URL || !APP_URL || !URL.canParse(APP_URL)) {
  console.error("schedule-reminders: DATABASE_URL and APP_URL have to be set");
  process.exit(1);
}
const url = new URL("/api/jobs/reminders", APP_URL).href;

const sql = postgres(DATABASE_URL, { max: 1, prepare: false, onnotice: () => {} });
try {
  await sql`create extension if not exists pg_cron with schema pg_catalog`;
  await sql`create extension if not exists pg_net with schema extensions`;
  // pg_cron never deletes its own log, so each run also drops what is older than a week
  await sql`
    select cron.schedule('reminders', '*/10 * * * *', format(
      $$with old as (delete from cron.job_run_details where end_time < now() - interval '7 days')
        select net.http_post(url := %L, timeout_milliseconds := 60000)$$, ${url}::text))`;
  console.log(`schedule-reminders: every ten minutes, POST ${url}`);

  // One request now, to know that the database can reach the app at all.
  const [{ id }] = await sql`
    select net.http_post(url := ${url}, timeout_milliseconds := 25000) as id`;
  let answer;
  for (let i = 0; i < 30 && !answer; i++) {
    await new Promise((done) => setTimeout(done, 1000));
    [answer] = await sql`select status_code, error_msg from net._http_response where id = ${id}`;
  }
  if (answer?.status_code === 200) console.log("schedule-reminders: the app answered");
  else {
    const why = answer?.status_code ?? answer?.error_msg ?? "no answer in 30 seconds";
    console.log(`::warning::The database could not start the reminder job: ${why}`);
  }
} finally {
  await sql.end();
}
