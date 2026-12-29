// scripts/seed-demo-venues.mjs
// Puts the demo venues on local or staging. Running it again resets them, which also
// brings back one that was removed. How to run it: docs/engineering/architecture.md
import { checkTarget, connect, parseArgs, STAGING_REF } from "./lib/db-script.mjs";
import { DEMO_OWNERS, DEMO_VENUES } from "./lib/demo-venues.mjs";

const API = process.env.NEXT_PUBLIC_SUPABASE_URL;

async function accountId(sql, email) {
  const [row] = await sql`select id from auth.users where email = ${email}`;
  return row?.id ?? null;
}

// Through Supabase Auth, so the account can sign in. A trigger adds its profiles row.
async function signUp({ email, businessName }) {
  const password = process.env.DEMO_VENUE_PASSWORD;
  if (!password) throw new Error("DEMO_VENUE_PASSWORD is not set");
  const res = await fetch(new URL("/auth/v1/signup", API), {
    method: "POST",
    headers: {
      "content-type": "application/json",
      apikey:
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
        "",
    },
    body: JSON.stringify({ email, password, data: { full_name: businessName } }),
  });
  if (!res.ok) throw new Error(`Could not create ${email}: sign up answered ${res.status}`);
}

async function setUpOwner(tx, owner) {
  const id = await accountId(tx, owner.email);
  if (!id) throw new Error(`${owner.email} was not created`);
  const [profile] = await tx`
    update profiles set account_type = 'venue'
    where id = ${id} and (account_type is null or account_type = 'venue')
      and not exists (select 1 from client_profiles c where c.profile_id = ${id})
    returning id`;
  if (!profile) throw new Error(`${owner.email} is a player account`);
  await tx`
    insert into venue_owner_profiles (profile_id, business_name, contact_phone)
    values (${id}, ${owner.businessName}, ${owner.contactPhone})
    on conflict (profile_id) do update
      set business_name = excluded.business_name, contact_phone = excluded.contact_phone`;
  return id;
}

async function saveVenue(tx, ownerId, v) {
  await tx`
    insert into venues
      (id, owner_id, name, city_id, address, phone, description, price_amount, price_unit,
       lat, lng, amenities)
    values (${v.id}, ${ownerId}, ${v.name}, (select id from cities where key = ${v.city}),
            ${v.address}, ${v.phone}, ${v.description}, ${v.price?.amount ?? null},
            ${v.price?.unit ?? null}, ${v.point?.lat ?? null}, ${v.point?.lng ?? null},
            ${v.amenities})
    on conflict (id) do update set
      owner_id = excluded.owner_id, name = excluded.name, city_id = excluded.city_id,
      address = excluded.address, phone = excluded.phone, description = excluded.description,
      price_amount = excluded.price_amount, price_unit = excluded.price_unit,
      lat = excluded.lat, lng = excluded.lng, google_place_id = null, google_spot_at = null,
      amenities = excluded.amenities, photo_ids = '{}', updated_at = now(), deleted_at = null`;
  await tx`delete from venue_sports where venue_id = ${v.id}`;
  await tx`
    insert into venue_sports (venue_id, sport_id)
    select ${v.id}, id from sports where key in ${tx(v.sports)}`;
}

async function main() {
  const { target, yes } = parseArgs(process.argv.slice(2));
  checkTarget({
    target,
    databaseUrl: process.env.DATABASE_URL,
    supabaseUrl: API,
    stagingRef: STAGING_REF,
  });

  const sql = connect();
  try {
    const missing = [];
    for (const owner of DEMO_OWNERS) {
      if (!(await accountId(sql, owner.email))) missing.push(owner);
    }
    const ids = DEMO_VENUES.map((v) => v.id);
    const present = await sql`select id from venues where id in ${sql(ids)}`;
    const there = new Set(present.map((v) => v.id));
    for (const o of missing) console.log(`Create account ${o.email} (${o.businessName})`);
    for (const v of DEMO_VENUES) console.log(`${there.has(v.id) ? "Reset" : "Add"} ${v.name}`);

    if (!yes) {
      console.log("Nothing was written. Add --yes to do this.");
      return;
    }
    for (const owner of missing) await signUp(owner);
    await sql.begin(async (tx) => {
      for (const owner of DEMO_OWNERS) {
        const ownerId = await setUpOwner(tx, owner);
        for (const v of DEMO_VENUES.filter((d) => d.owner === owner.email)) {
          await saveVenue(tx, ownerId, v);
        }
      }
    });
    console.log(`Done: ${DEMO_VENUES.length} demo venues on ${target}.`);
  } finally {
    await sql.end();
  }
}

main().catch((err) => {
  console.error(`seed-demo-venues: ${err.message}`);
  process.exit(1);
});
