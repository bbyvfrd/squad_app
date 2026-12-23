// scripts/lib/demo-venues.mjs
// Made-up venues for local and staging, never production (venues spec, V14). Two owners,
// because one can list at most 10. +994 00 is not a real prefix, so nobody gets called.

const SAHIL_SPORTS = "demo-owner@example.com"; // two venues, so Add venue still works
const SQUAD_DEMO = "demo-venues@example.com";

export const DEMO_OWNERS = [
  { email: SAHIL_SPORTS, businessName: "Sahil Sports", contactPhone: "+994005550100" },
  { email: SQUAD_DEMO, businessName: "SQUAD Demo", contactPhone: "+994005550120" },
];

// Fixed ids, so seeding again updates these rows instead of adding more.
const id = (n) => `019b4a00-0000-7000-8000-${String(n).padStart(12, "0")}`;
const phone = (n) => `+9940055501${String(n).padStart(2, "0")}`;
const perHour = (amount) => ({ amount, unit: "hour" });
const perVisit = (amount) => ({ amount, unit: "visit" });

// Sports are in the app's order (SPORT_KEYS).
export const DEMO_VENUES = [
  {
    owner: SAHIL_SPORTS,
    name: "Sahil Park",
    sports: ["football", "volleyball", "running"],
    city: "baku",
    address: "12 Shore Street, Sabail",
    price: perHour(80),
    description:
      "Two outdoor turf pitches with lights, changing rooms and free parking. Bring your own ball. The gate is on the park side.",
  },
  {
    owner: SAHIL_SPORTS,
    name: "Stonebridge Pitch",
    sports: ["football"],
    city: "khirdalan",
    address: "7 Bridge Street",
    price: perHour(50),
    description: "One fenced five a side pitch with lights. Bibs are available at the desk.",
  },
  {
    owner: SQUAD_DEMO,
    name: "Breeze Padel Club",
    sports: ["tennis", "padel"],
    city: "baku",
    address: "4 Seaview Lane, Sabail",
    price: perHour(60),
    description: "Three padel courts and one tennis court. Rackets can be rented.",
  },
  {
    owner: SQUAD_DEMO,
    name: "Caspian Sports Hall",
    sports: ["basketball", "volleyball", "gym"],
    city: "baku",
    address: "21 Harbour Street, Nizami",
    price: perHour(55),
    description: "Indoor hall with a wooden floor, showers and a small gym upstairs.",
  },
  {
    owner: SQUAD_DEMO,
    name: "Gənclik Court",
    sports: ["basketball"],
    city: "baku",
    address: "8 Garden Road, Nərimanov",
    price: perHour(40),
    description: "Outdoor court with two hoops and lights until late.",
  },
  {
    owner: SQUAD_DEMO,
    name: "Harbour Pool",
    sports: ["swimming"],
    city: "sumqayit",
    address: "2 Pier Street",
    price: perVisit(12),
    description: "Indoor 25 metre pool with six lanes. Bring a cap and slippers.",
  },
  {
    owner: SQUAD_DEMO,
    name: "Riverside Track",
    sports: ["running"],
    city: "ganja",
    address: "1 River Walk",
    price: null,
    description: null,
  },
  {
    owner: SQUAD_DEMO,
    name: "Hilltop Tennis",
    sports: ["tennis"],
    city: "ganja",
    address: "15 Orchard Street",
    price: perHour(30),
    description: "Two clay courts. Closed when it rains.",
  },
  {
    owner: SQUAD_DEMO,
    name: "Northside Gym",
    sports: ["gym"],
    city: "baku",
    address: "33 Station Road, Binəqədi",
    price: perVisit(10),
    description: "Weights, machines and a stretching room.",
  },
  {
    owner: SQUAD_DEMO,
    name: "Union Sports Centre",
    sports: ["football", "basketball", "tennis", "volleyball"],
    city: "baku",
    address: "90 Union Avenue, Xətai",
    price: perHour(70),
    description: "A large centre with an indoor hall, outdoor pitches and a cafe.",
  },
  {
    owner: SQUAD_DEMO,
    name: "Çinar Court",
    sports: ["padel"],
    city: "baku",
    address: "5 Plane Tree Street, Yasamal",
    price: perHour(45),
    description: "Two covered padel courts under old plane trees.",
  },
  {
    owner: SQUAD_DEMO,
    name: "Xəzər Hall",
    sports: ["volleyball", "gym"],
    city: "lankaran",
    address: "18 Lighthouse Street",
    price: perHour(35),
    description: "Indoor volleyball hall with a gym next door.",
  },
].map((venue, i) => ({ id: id(i + 1), phone: phone(i + 1), ...venue }));
