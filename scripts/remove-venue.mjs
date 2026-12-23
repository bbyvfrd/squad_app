// scripts/remove-venue.mjs
// Takes a listing down, as its owner's "Remove venue" does. It writes to whatever database
// DATABASE_URL names. How to run it: docs/engineering/architecture.md
import { connect, parseArgs } from "./lib/db-script.mjs";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

async function main() {
  const { id, yes } = parseArgs(process.argv.slice(2), { names: ["id"], options: {} });
  const none = new Error("There is no live venue with this id. Nothing was done.");
  if (!UUID.test(id)) throw none;

  const sql = connect();
  try {
    const [venue] = await sql`
      select v.name, v.address, o.business_name
      from venues v left join venue_owner_profiles o on o.profile_id = v.owner_id
      where v.id = ${id} and v.deleted_at is null`;
    if (!venue) throw none;
    console.log(`Remove ${venue.name}, ${venue.address} (${venue.business_name})`);
    if (!yes) {
      console.log("Nothing was written. Add --yes to do this.");
      return;
    }
    // The row stays: games planned there still point to it, and keep their saved place.
    const removed = await sql`
      update venues set deleted_at = now(), updated_at = now()
      where id = ${id} and deleted_at is null returning id`;
    if (removed.length === 0) throw none;
    console.log("Done.");
  } finally {
    await sql.end();
  }
}

main().catch((err) => {
  console.error(`remove-venue: ${err.message}`);
  process.exit(1);
});
