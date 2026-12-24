// scripts/list-reports.mjs
// Prints the 50 newest reports about players. The app has no screen for them. It only reads
// the database DATABASE_URL names. How to run it: docs/engineering/architecture.md
import { connect, parseArgs } from "./lib/db-script.mjs";

// Quoted, so that what a person typed can't be taken for the script's own words.
const quoted = (text) => (text ? JSON.stringify(text) : "none");

async function main() {
  parseArgs(process.argv.slice(2), { options: {} });
  const sql = connect();
  try {
    const reports = await sql`
      select r.created_at, r.reason, r.details, r.message_text, r.reported_id, r.reporter_id,
        reported.full_name as reported, reporter.full_name as reporter, g.title as game,
        (select count(*)::int from reports o where o.reported_id = r.reported_id) as total
      from reports r
      join profiles reported on reported.id = r.reported_id
      join profiles reporter on reporter.id = r.reporter_id
      left join games g on g.id = r.game_id
      order by r.created_at desc, r.id desc
      limit 50`;
    if (reports.length === 0) console.log("There are no reports.");
    for (const r of reports) {
      console.log(`
${r.created_at.toISOString()}  ${r.reason}
  About:   ${quoted(r.reported)} (${r.reported_id}), reported ${r.total} time(s) in all
  By:      ${quoted(r.reporter)} (${r.reporter_id})
  Game:    ${quoted(r.game)}
  Message: ${quoted(r.message_text)}
  Details: ${quoted(r.details)}`);
    }
  } finally {
    await sql.end();
  }
}

main().catch((err) => {
  console.error(`list-reports: ${err.message}`);
  process.exit(1);
});
