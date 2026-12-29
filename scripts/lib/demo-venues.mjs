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

// Sports are in the app's order (SPORT_KEYS). The spots are as made up as the addresses, and
// one venue has none, as a real one may. Amenities are keys of AMENITY_KEYS in src/lib/venues/types.ts.
export const DEMO_VENUES = [
  {
    owner: SAHIL_SPORTS,
    name: "Sahil Park",
    sports: ["football", "volleyball", "running"],
    city: "baku",
    address: "12 Shore Street, Sabail",
    point: { lat: 40.3557, lng: 49.8352 },
    price: perHour(80),
    amenities: ["parking", "changing_rooms", "lights"],
    description:
      "Two outdoor turf pitches with lights, changing rooms and free parking. Bring your own ball. The gate is on the park side.",
  },
  {
    owner: SAHIL_SPORTS,
    name: "Stonebridge Pitch",
    sports: ["football"],
    city: "khirdalan",
    address: "7 Bridge Street",
    point: { lat: 40.4506, lng: 49.7487 },
    price: perHour(50),
    amenities: ["lights", "gear_rental"],
    description: "One fenced five a side pitch with lights. Bibs are available at the desk.",
  },
  {
    owner: SQUAD_DEMO,
    name: "Breeze Padel Club",
    sports: ["tennis", "padel"],
    city: "baku",
    address: "4 Seaview Lane, Sabail",
    point: { lat: 40.3442, lng: 49.8391 },
    price: perHour(60),
    amenities: ["parking", "changing_rooms", "showers", "toilets", "lights", "gear_rental"],
    description: "Three padel courts and one tennis court. Rackets can be rented.",
  },
  {
    owner: SQUAD_DEMO,
    name: "Caspian Sports Hall",
    sports: ["basketball", "volleyball", "gym"],
    city: "baku",
    address: "21 Harbour Street, Nizami",
    point: { lat: 40.4042, lng: 49.9445 },
    price: perHour(55),
    amenities: ["changing_rooms", "showers", "toilets", "indoor"],
    description: "Indoor hall with a wooden floor, showers and a small gym upstairs.",
  },
  {
    owner: SQUAD_DEMO,
    name: "Gənclik Court",
    sports: ["basketball"],
    city: "baku",
    address: "8 Garden Road, Nərimanov",
    point: { lat: 40.4005, lng: 49.8517 },
    price: perHour(40),
    amenities: ["lights"],
    description: "Outdoor court with two hoops and lights until late.",
  },
  {
    owner: SQUAD_DEMO,
    name: "Harbour Pool",
    sports: ["swimming"],
    city: "sumqayit",
    address: "2 Pier Street",
    point: { lat: 40.5982, lng: 49.6817 },
    price: perVisit(12),
    amenities: ["parking", "changing_rooms", "showers", "toilets", "indoor"],
    description: "Indoor 25 metre pool with six lanes. Bring a cap and slippers.",
  },
  {
    owner: SQUAD_DEMO,
    name: "Riverside Track",
    sports: ["running"],
    city: "ganja",
    address: "1 River Walk",
    point: null,
    price: null,
    amenities: [],
    description: null,
  },
  {
    owner: SQUAD_DEMO,
    name: "Hilltop Tennis",
    sports: ["tennis"],
    city: "ganja",
    address: "15 Orchard Street",
    point: { lat: 40.6709, lng: 46.3512 },
    price: perHour(30),
    amenities: ["parking", "toilets"],
    description: "Two clay courts. Closed when it rains.",
  },
  {
    owner: SQUAD_DEMO,
    name: "Northside Gym",
    sports: ["gym"],
    city: "baku",
    address: "33 Station Road, Binəqədi",
    point: { lat: 40.4657, lng: 49.826 },
    price: perVisit(10),
    amenities: ["changing_rooms", "showers", "toilets", "indoor"],
    description: "Weights, machines and a stretching room.",
  },
  {
    owner: SQUAD_DEMO,
    name: "Union Sports Centre",
    sports: ["football", "basketball", "tennis", "volleyball"],
    city: "baku",
    address: "90 Union Avenue, Xətai",
    point: { lat: 40.3843, lng: 49.9517 },
    price: perHour(70),
    amenities: ["parking", "changing_rooms", "showers", "toilets", "lights", "indoor", "cafe"],
    description: "A large centre with an indoor hall, outdoor pitches and a cafe.",
  },
  {
    owner: SQUAD_DEMO,
    name: "Çinar Court",
    sports: ["padel"],
    city: "baku",
    address: "5 Plane Tree Street, Yasamal",
    point: { lat: 40.3869, lng: 49.8109 },
    price: perHour(45),
    amenities: ["lights", "indoor", "gear_rental"],
    description: "Two covered padel courts under old plane trees.",
  },
  {
    owner: SQUAD_DEMO,
    name: "Xəzər Hall",
    sports: ["volleyball", "gym"],
    city: "lankaran",
    address: "18 Lighthouse Street",
    point: { lat: 38.7591, lng: 48.8571 },
    price: perHour(35),
    amenities: ["changing_rooms", "toilets", "indoor"],
    description: "Indoor volleyball hall with a gym next door.",
  },
].map((venue, i) => ({ id: id(i + 1), phone: phone(i + 1), ...venue }));
