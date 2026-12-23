// scripts/set-account-type.mjs
// Switches an account between player and venue, which the app never does (venues spec V3).
// It writes to whatever database DATABASE_URL names. How to run it:
// docs/engineering/architecture.md
import { connect, parseArgs, venueProfile } from "./lib/db-script.mjs";

const plural = (n, noun) => `${n} ${noun}${n === 1 ? "" : "s"}`;

// Everything is checked and written in one transaction. Locking the profile makes a game,
// request or listing being saved at that moment finish first, so it is counted.
// Returns true when it wrote something.
async function switchType(tx, { email, type, details, yes }) {
  const [account] = await tx`
    select p.id, p.account_type from profiles p join auth.users u on u.id = p.id
    where u.email = ${email.trim().toLowerCase()} for update of p`;
  if (!account) throw new Error("No account has this email. Nothing was done.");
  if (account.account_type === type) {
    console.log(`This is already a ${type} account. Nothing to do.`);
    return false;
  }

  const [has] = await tx`
    select
      (select count(*)::int from games where organizer_id = ${account.id}) as games,
      (select count(*)::int from participations where player_id = ${account.id}) as requests,
      (select count(*)::int from venues
        where owner_id = ${account.id} and deleted_at is null) as venues`;
  const found = [
    has.games && plural(has.games, "game"),
    has.requests && plural(has.requests, "request"),
    has.venues && plural(has.venues, "live venue"),
  ].filter(Boolean);
  if (found.length > 0) {
    throw new Error(`This account has ${found.join(", ")}, so it can't be switched.`);
  }

  console.log(`Switch ${email} from ${account.account_type ?? "undecided"} to ${type}`);
  if (type === "venue") {
    console.log(`Add its details: ${details.businessName}, ${details.contactPhone}`);
    console.log("Delete its player profile and skill levels, if it has them");
  } else {
    console.log("Delete its business name and phone, if it has them");
  }
  if (!yes) {
    console.log("Nothing was written. Add --yes to do this.");
    return false;
  }

  await tx`update profiles set account_type = ${type} where id = ${account.id}`;
  if (type === "venue") {
    await tx`delete from client_profiles where profile_id = ${account.id}`;
    await tx`
      insert into venue_owner_profiles (profile_id, business_name, contact_phone)
      values (${account.id}, ${details.businessName}, ${details.contactPhone})`;
  } else {
    // the first visit to /app adds the player profile
    await tx`delete from venue_owner_profiles where profile_id = ${account.id}`;
  }
  return true;
}

async function main() {
  const { email, type, yes, ...rest } = parseArgs(process.argv.slice(2), {
    names: ["email", "type"],
    options: { "business-name": { type: "string" }, phone: { type: "string" } },
  });
  if (type !== "player" && type !== "venue") throw new Error("The type is player or venue");
  const details = type === "venue" ? venueProfile(rest["business-name"], rest.phone) : null;

  const sql = connect();
  try {
    const switched = await sql.begin((tx) => switchType(tx, { email, type, details, yes }));
    if (switched) console.log("Done. They see it the next time they open the app.");
  } finally {
    await sql.end();
  }
}

main().catch((err) => {
  console.error(`set-account-type: ${err.message}`);
  process.exit(1);
});
