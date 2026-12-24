// scripts/draw-avatars.mjs
// Draws the SQUAD avatars into public/avatars, one SVG each:
//   node scripts/draw-avatars.mjs
// Everyone without a photo is shown as one of these. The keys, the sets and what each looks
// like are in src/lib/profile/avatars.ts; a new one goes there too.
//
// The look is the design system's: flat shapes, no gradients, the sport tints as backgrounds
// (oklch, one hue each) with a deeper step of a hue for the kit, Jet, Navy and Bone, and the
// slant of the SQUAD mark on shirts and caps. No terracotta: that is the one accent of a
// screen, and a list of players would use it up. The background is part of the file, so an
// avatar looks the same in light and dark, and in a native app.
import { mkdirSync, writeFileSync } from "node:fs";

const OUT = "public/avatars";

// SVG viewers don't all know oklch, so the colors are written as sRGB hex.
function oklch(L, C, h) {
  const a = C * Math.cos((h * Math.PI) / 180);
  const b = C * Math.sin((h * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const rgb = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  const hex = rgb.map((v) => {
    const c = Math.min(1, Math.max(0, v));
    const g = c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
    return Math.round(g * 255)
      .toString(16)
      .padStart(2, "0");
  });
  return `#${hex.join("")}`;
}

const JET = "#13222C";
const NAVY = "#1D3444";
const BONE = "#F5F2E9";
const SLATE = "#8E96A1";

// [skin, its shadow]
const SKIN = {
  a: ["#F3CDB0", "#E2B08F"],
  b: ["#E9B78F", "#D39A70"],
  c: ["#D79C70", "#BC7F55"],
  d: ["#B87A50", "#9C6240"],
  e: ["#8A5637", "#6F4228"],
};

const HAIR = {
  jet: "#1B1D22",
  brown: "#3B2A22",
  chest: "#5E3B28",
  auburn: "#7E3F26",
  sand: "#B98A53",
  grey: "#A7A9A8",
};

const tint = (hue) => oklch(0.87, 0.068, hue);
const kit = (hue) => oklch(0.52, 0.12, hue);
const kitDeep = (hue) => oklch(0.44, 0.11, hue);

const FACE_MAN = "M30 38C30 25 37 18 48 18S66 25 66 38V46C66 56 58.5 64 48 64S30 56 30 46Z";
const FACE_WOMAN = "M31 38C31 25 38 18 48 18S65 25 65 38V45C65 55 56 64.5 48 64.5S31 55 31 45Z";

// `style` is the pattern. `base` and `trim` stand in for the kit color of the hue and Bone.
function shirt({ hue, style = "plain", collar = "v", base = kit(hue), trim: t = BONE }) {
  const body = "M6 108C6 85 18 78 37 73.5C40 79 44 81.5 48 81.5S56 79 59 73.5C78 78 90 85 90 108Z";
  // The bands lean like the SQUAD mark.
  const deco = {
    sash: `<path d="M53 106L80 77L91 84L69 106Z" fill="${t}"/>`,
    twin: `<path d="M13 106L38 79L45 82.5L23 106Z" fill="${t}"/><path d="M30 106L51 84.5L60 84.5L39 106Z" fill="${t}"/>`,
    sleeves: `<path d="M4 108V84L22 76L27 108Z" fill="${t}"/><path d="M92 108V84L74 76L69 108Z" fill="${t}"/>`,
    plain: "",
  }[style];
  const neck =
    collar === "v"
      ? `<path d="M36 73.8L48 87L60 73.8" fill="none" stroke="${t}" stroke-width="3.5" stroke-linejoin="round"/>`
      : `<path d="M36.5 74C39 80.5 43.5 83 48 83S57 80.5 59.5 74" fill="none" stroke="${t}" stroke-width="3.5"/>`;
  return `<clipPath id="shirt"><path d="${body}"/></clipPath><path d="${body}" fill="${base}"/><g clip-path="url(#shirt)">${deco}</g>${neck}`;
}

// From the back to the front: `back`, neck and shirt, `middle`, ears and face, `under` the eyes,
// eyes to mouth, `front`.
function draw(who, { back = "", middle = "", under = "", front = "", ears = true }) {
  const [skin, shade] = SKIN[who.skin];
  const [left, right] = who.woman ? [31, 65] : [30, 66];
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="4 4 88 88">`,
    `<rect x="4" y="4" width="88" height="88" fill="${tint(who.tint)}"/>`,
    back,
    `<path d="M40 56H56V73C56 78 52 81 48 81S40 78 40 73Z" fill="${skin}"/>`,
    `<g transform="translate(0 -4.5)">${shirt(who.shirt)}`,
    who.shirt.collar === "round" ? "" : `<path d="M37 72L48 86L59 72Z" fill="${skin}"/>`,
    `</g>`,
    `<path d="M40 60C42.5 65.5 53.5 65.5 56 60V66C52 71.5 44 71.5 40 66Z" fill="${shade}"/>`,
    middle,
    ears
      ? `<circle cx="${left}" cy="43" r="4.3" fill="${shade}"/><circle cx="${right}" cy="43" r="4.3" fill="${shade}"/>`
      : "",
    `<path d="${who.woman ? FACE_WOMAN : FACE_MAN}" fill="${skin}"/>`,
    under,
    face(who, shade),
    front,
    `</svg>\n`,
  ].join("");
}

function face(who, shade) {
  const ink = who.skin === "e" ? "#1A1210" : "#2A1D18";
  const brow = who.brow ?? ink;
  const eye = (x) => `<circle cx="${x}" cy="43" r="2.3" fill="${ink}"/>`;
  const lash =
    who.woman && !who.glasses
      ? `<path d="M37.6 42L35.4 40.3M58.4 42L60.6 40.3" stroke="${ink}" stroke-width="1.6" stroke-linecap="round"/>`
      : "";
  const brows =
    who.woman || who.anyone
      ? `<path d="M36.5 36.8C38.5 35.2 41 35.2 43 36.3M53 36.3C55 35.2 57.5 35.2 59.5 36.8" fill="none" stroke="${brow}" stroke-width="1.7" stroke-linecap="round"/>`
      : `<path d="M35.5 37C38 35.5 41 35.6 43.2 36.6M52.8 36.6C55 35.6 58 35.5 60.5 37" fill="none" stroke="${brow}" stroke-width="2.6" stroke-linecap="round"/>`;
  const mouth = who.laughs
    ? `<path d="M42 53H54C54 57 51.5 59.2 48 59.2S42 57 42 53Z" fill="#7A2E22"/><path d="M42.8 53H53.2V54.8H42.8Z" fill="${BONE}"/>`
    : `<path d="M42.5 54.5C45 57.3 51 57.3 53.5 54.5" fill="none" stroke="${who.woman ? "#A8493A" : ink}" stroke-width="2.2" stroke-linecap="round"/>`;
  return `${eye(40.5)}${eye(55.5)}${lash}${brows}<path d="M48 44V49.5H46" fill="none" stroke="${shade}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>${mouth}`;
}

const GLASSES = `<g fill="none" stroke="${JET}" stroke-width="2.2"><rect x="33.5" y="37.5" width="13" height="11" rx="4.5"/><rect x="49.5" y="37.5" width="13" height="11" rx="4.5"/><path d="M46.5 41.5H49.5M33.5 41.5L30 40.5M62.5 41.5L66 40.5"/></g>`;
const beard = (color, full) =>
  full
    ? `<path d="M30 42C31.5 48 34.5 50 38 50C42 48.5 45 49.5 48 50.5C51 49.5 54 48.5 58 50C61.5 50 64.5 48 66 42V48C66 60 58.5 68 48 68S30 60 30 48Z" fill="${color}"/>`
    : `<path d="M30 44C31.5 51 35 53 39 52C43 49.8 53 49.8 57 52C61 53 64.5 51 66 44V47C66 57 58.5 64.8 48 64.8S30 57 30 47Z" fill="${color}"/>`;

const avatars = {};

// ── Men ──
avatars["man-1"] = draw(
  { skin: "b", tint: 150, shirt: { hue: 150, style: "sash" } },
  {
    front: `<path d="M29.5 38C27.5 24 34 13 48 13C53 10.5 66 12 67.5 24C68.2 29.5 67.5 34 66.5 38C65 33.5 63.5 31 62 29.5C54 31.5 42 31 35.5 27.5C32.5 30 31 33.5 29.5 38Z" fill="${HAIR.jet}"/>`,
  },
);
avatars["man-2"] = draw(
  {
    skin: "a",
    tint: 55,
    brow: HAIR.chest,
    shirt: { hue: 255, style: "twin", collar: "round", base: NAVY },
  },
  {
    under: beard(HAIR.chest, true),
    front: `<path d="M29.5 40C27 25 34 13 48 13S69 25 66.5 40C65.5 35 64.5 32 63 29.5C58 25.5 38 25.5 33 29.5C31.5 32 30.5 35 29.5 40Z" fill="${HAIR.chest}"/>`,
  },
);
avatars["man-3"] = draw(
  { skin: "c", tint: 255, laughs: true, shirt: { hue: 255, style: "sleeves" } },
  {
    front: `<g fill="${HAIR.jet}"><circle cx="33" cy="26" r="6.5"/><circle cx="38.5" cy="18.5" r="7.5"/><circle cx="48" cy="15.5" r="8"/><circle cx="57.5" cy="18.5" r="7.5"/><circle cx="63" cy="26" r="6.5"/><path d="M29.5 38C29 30 32 24 48 22C64 24 67 30 66.5 38C65.5 33 64 31 61 30C55 32 41 32 35 30C32 31 30.5 33 29.5 38Z"/></g>`,
  },
);
avatars["man-4"] = draw(
  { skin: "e", tint: 110, shirt: { hue: 340, style: "sash", collar: "round" } },
  {
    front: `<path d="M30 37C29 24 36 16 48 16S67 24 66 37C64.5 32 63 28 60.5 26C54 23.5 42 23.5 35.5 26C33 28 31.5 32 30 37Z" fill="#241A16"/>`,
  },
);
avatars["man-5"] = draw(
  {
    skin: "a",
    tint: 220,
    brow: HAIR.brown,
    shirt: { base: BONE, hue: 220, trim: kit(220), style: "sash" },
  },
  {
    front:
      `<path d="M29.5 39C27 24 33 12.5 47 12.5C61 11 69.5 21 66.5 39C65.5 33 64 30 62 28C54 29 44 27 40 21.5C38.5 26 35 28 33 30C31 33 30.5 35 29.5 39Z" fill="${HAIR.brown}"/>` +
      GLASSES,
  },
);
avatars["man-6"] = draw(
  { skin: "b", tint: 340, brow: HAIR.chest, shirt: { hue: 195, style: "twin" } },
  {
    ears: false,
    back: `<path d="M27 36C25 19 34 10 48 10S71 19 69 36C70 41 73 44 72 49C71 53 68 55 64 55H32C28 55 25 53 24 49C23 44 26 41 27 36Z" fill="${HAIR.chest}"/>`,
    under: `<path d="M30 45C31.5 51 35 53.5 39 52.5C43 50.5 53 50.5 57 52.5C61 53.5 64.5 51 66 45V47C66 57 58.5 64.8 48 64.8S30 57 30 47Z" fill="${HAIR.chest}" opacity="0.38"/>`,
    front: `<path d="M28 37C26 20 36 11 48 11S70 20 68 37C66.5 40 66 38 65.5 36C62 28.5 55 25.5 48 25.5S34 28.5 30.5 36C30 38 29.5 40 28 37Z" fill="${HAIR.chest}"/><path d="M29 34.5C33 27.5 40 24.8 48 24.8S63 27.5 67 34.5L68 28.5C63 22 56 19.3 48 19.3S33 22 28 28.5Z" fill="${BONE}"/>`,
  },
);
avatars["man-7"] = draw(
  { skin: "b", tint: 195, brow: HAIR.grey, shirt: { hue: 290, base: JET } },
  {
    front: `<path d="M29.5 42C27 27 32 15 48 14C64 15 69 27 66.5 42C65.5 36 65 32 62.5 28.5C58 22.5 54 21.5 48 21.5S38 22.5 33.5 28.5C31 32 30.5 36 29.5 42Z" fill="${HAIR.grey}"/><path d="M48 50.5C44 48.8 39.5 50.5 38.5 55C42 54.5 45.5 54.8 48 53C50.5 54.8 54 54.5 57.5 55C56.5 50.5 52 48.8 48 50.5Z" fill="${HAIR.grey}"/>`,
  },
);
avatars["man-8"] = draw(
  { skin: "d", tint: 290, shirt: { hue: 290, style: "sash", collar: "round" } },
  {
    back: `<circle cx="48" cy="11" r="7.5" fill="${HAIR.jet}"/>`,
    under: beard(HAIR.jet, false),
    front: `<path d="M29.5 40C27.5 25 35 14 48 14S68.5 25 66.5 40C65 33 60 24.5 48 24.5S31 33 29.5 40Z" fill="${HAIR.jet}"/>`,
  },
);

// ── Women ──
avatars["woman-1"] = draw(
  { woman: true, skin: "b", tint: 340, brow: HAIR.brown, shirt: { hue: 340, style: "sash" } },
  {
    back: `<path d="M62 14C76 12 82 24 79 38C77.5 46 79 52 83 56C74 58 66 52 66 42C66 34 68 28 60 22Z" fill="${HAIR.brown}"/>`,
    front: `<path d="M30.5 40C28 24 35 13 48 13S68 24 65.5 40C64 32 59 25.5 48 25C37 25.5 32 32 30.5 40Z" fill="${HAIR.brown}"/><path d="M60.5 14.5L66.5 20.5" stroke="${BONE}" stroke-width="3.5" stroke-linecap="round"/>`,
  },
);
avatars["woman-2"] = draw(
  { woman: true, skin: "a", tint: 195, shirt: { hue: 195, style: "twin", collar: "round" } },
  {
    ears: false,
    back: `<path d="M25 40C23 21 33 11 48 11S73 21 71 40V70C71 76 66 79 60 79H36C30 79 25 76 25 70Z" fill="${HAIR.jet}"/>`,
    front: `<path d="M48 13C35 13 26 22 27 42V60C31 56 32 50 32 44C36 40 45 32 48 22C51 32 60 40 64 44C64 50 65 56 69 60V42C70 22 61 13 48 13Z" fill="${HAIR.jet}"/>`,
  },
);
avatars["woman-3"] = draw(
  {
    woman: true,
    skin: "a",
    tint: 110,
    brow: HAIR.auburn,
    laughs: true,
    shirt: { hue: 255, style: "sleeves", base: NAVY },
  },
  {
    ears: false,
    back: `<path d="M25 40C24 22 33 12 48 12S72 22 71 40V56C71 61 67 63 62 63H34C29 63 25 61 25 56Z" fill="${HAIR.auburn}"/>`,
    front: `<path d="M26 44C24 24 33 12 48 12S72 24 70 44V56C67 57 65 54 65 50V36C60 33 54 32.5 48 32.5S36 33 31 36V50C31 54 29 57 26 56Z" fill="${HAIR.auburn}"/>`,
  },
);
avatars["woman-4"] = draw(
  { woman: true, skin: "b", tint: 255, shirt: { hue: 255, style: "twin", base: NAVY } },
  {
    ears: false,
    middle: `<path d="M26 44C23 22 33 11 48 11S73 22 70 44C70 58 73 66 77 74C68 84 28 84 19 74C23 66 26 58 26 44Z" fill="${kitDeep(255)}"/>`,
    front: `<path fill-rule="evenodd" d="M26 44C23 22 33 11 48 11S73 22 70 44C70 57 74 69 82 82C74 104 22 104 14 82C22 69 26 57 26 44ZM32.5 40C32 51 38 63.5 48 63.5S64 51 63.5 40C63 30 57 25.5 48 25.5S33 30 32.5 40Z" fill="${kitDeep(255)}"/><path d="M33.5 60C40 70 58 73 69 66" fill="none" stroke="${kit(255)}" stroke-width="2.4" stroke-linecap="round"/>`,
  },
);
avatars["woman-5"] = draw(
  { woman: true, skin: "d", tint: 55, laughs: true, shirt: { hue: 150, style: "twin" } },
  {
    ears: false,
    back: `<g fill="${HAIR.jet}"><circle cx="48" cy="18" r="14"/><circle cx="33" cy="23" r="12"/><circle cx="63" cy="23" r="12"/><circle cx="25" cy="36" r="11.5"/><circle cx="71" cy="36" r="11.5"/><circle cx="25" cy="50" r="11"/><circle cx="71" cy="50" r="11"/><circle cx="31" cy="61" r="9"/><circle cx="65" cy="61" r="9"/></g>`,
    front: `<g fill="${HAIR.jet}"><circle cx="37" cy="24" r="7"/><circle cx="45" cy="21.5" r="7"/><circle cx="53" cy="21.5" r="7"/><circle cx="60" cy="25" r="7"/><circle cx="31.5" cy="31" r="5.5"/><circle cx="65" cy="32" r="5.5"/></g>`,
  },
);
avatars["woman-6"] = draw(
  {
    woman: true,
    skin: "c",
    tint: 150,
    brow: HAIR.chest,
    shirt: { base: BONE, hue: 150, trim: kit(150), style: "sash" },
  },
  {
    front: `<path d="M30.5 41C28 24 35 13 48 13S68 24 65.5 41C64 33 58 27 45 26C37 28 32 33 30.5 41Z" fill="${HAIR.chest}"/><path d="M30.3 33.5C34 26.5 40 23.8 48 23.8S62 26.5 65.7 33.5L66 28C62 21.5 56 18.8 48 18.8S34 21.5 30 28Z" fill="${kit(150)}"/><g fill="${HAIR.chest}"><ellipse cx="66.5" cy="52" rx="5" ry="6"/><ellipse cx="68" cy="61.5" rx="5" ry="6"/><ellipse cx="68" cy="71" rx="5" ry="6"/><path d="M64 78H72L70.5 88H65.5Z"/></g><path d="M64 77.5H72" stroke="${kit(150)}" stroke-width="3" stroke-linecap="round"/>`,
  },
);
avatars["woman-7"] = draw(
  {
    woman: true,
    skin: "a",
    tint: 290,
    brow: HAIR.sand,
    shirt: { hue: 290, style: "sleeves", collar: "round" },
  },
  {
    back: `<circle cx="48" cy="10.5" r="8.5" fill="${HAIR.sand}"/>`,
    front: `<path d="M30.5 41C28 25 35 14 48 14S68 25 65.5 41C64.5 34 61 27.5 56 25C50 31 38 32 32.5 34C31.5 36 31 38 30.5 41Z" fill="${HAIR.sand}"/><path d="M42 16.5C45.5 18 50.5 18 54 16.5" fill="none" stroke="${kit(290)}" stroke-width="3" stroke-linecap="round"/>`,
  },
);
avatars["woman-8"] = draw(
  {
    woman: true,
    glasses: true,
    skin: "b",
    tint: 220,
    brow: HAIR.grey,
    shirt: { hue: 220, base: JET },
  },
  {
    ears: false,
    back: `<path d="M26 42C24 23 33 12 48 12S72 23 70 42C73 50 70 60 62 61H34C26 60 23 50 26 42Z" fill="${HAIR.grey}"/>`,
    front:
      `<path d="M27 46C23 25 32 12 47 12C63 11 73 25 69 46C68 50 66 50 65 47C65.5 36 60 29 53 24.5C50 29.5 40 33 34 34.5C31.5 38 31.5 43 31 47C30 50 28 50 27 46Z" fill="${HAIR.grey}"/>` +
      GLASSES,
  },
);

// ── Anyone: what they wear hides the hair ──
avatars["any-1"] = draw(
  { anyone: true, skin: "b", tint: 220, shirt: { hue: 220, base: JET, collar: "round" } },
  {
    front: `<path d="M28.5 37C27 21 35 12 48 12S69 21 67.5 37C62 33 55 31.5 48 31.5S34 33 28.5 37Z" fill="${kit(220)}"/><path d="M52 12.3C61 13.5 67 20 67.6 30L60 32.8C60 24 57.5 17 52 12.3Z" fill="${BONE}"/><path d="M29 41H67" stroke="${JET}" stroke-width="3"/><rect x="33" y="36.5" width="13.5" height="10.5" rx="5" fill="${JET}"/><rect x="49.5" y="36.5" width="13.5" height="10.5" rx="5" fill="${JET}"/><path d="M36.5 40.5L39.5 38.8M53 40.5L56 38.8" stroke="${tint(220)}" stroke-width="1.8" stroke-linecap="round"/>`,
  },
);
avatars["any-2"] = draw(
  { anyone: true, skin: "c", tint: 55, shirt: { base: SLATE, hue: 55, collar: "round" } },
  {
    ears: false,
    middle: `<path d="M21 50C17 24 30 7 48 7S79 24 75 50C74 62 76 68 78 76C68 88 28 88 18 76C20 68 22 62 21 50Z" fill="#5A636E"/>`,
    front: `<path fill-rule="evenodd" d="M21 50C17 24 30 7 48 7S79 24 75 50C74 62 77 68 80 77C68 91 28 91 16 77C19 68 22 62 21 50ZM29 42C28 54 35 69 48 69S68 54 67 42C67 27 59 18.5 48 18.5S29 27 29 42Z" fill="${SLATE}"/><path fill-rule="evenodd" d="M29 42C28 54 35 69 48 69S68 54 67 42C67 27 59 18.5 48 18.5S29 27 29 42ZM32 42C31.5 53 38 65 48 65S64.5 53 64 42C64 30 57 25 48 25S32 30 32 42Z" fill="#4C5561"/><path d="M42 72V84M54 72V84" stroke="${BONE}" stroke-width="2.6" stroke-linecap="round"/>`,
  },
);
avatars["any-3"] = draw(
  { anyone: true, skin: "a", tint: 150, shirt: { hue: 150, style: "twin", base: NAVY } },
  {
    front: `<path d="M29 35C27 20 36 12 48 12S69 20 67 35Z" fill="${kit(150)}"/><path d="M26 35.5C33 30.5 63 30.5 70 35.5C72 38 70 40 67 39.5C56 36.8 40 36.8 29 39.5C26 40 24 38 26 35.5Z" fill="${kitDeep(150)}"/><path d="M44 27L49 20.5H55L50 27Z" fill="${BONE}"/>`,
  },
);
avatars["any-4"] = draw(
  { anyone: true, skin: "d", tint: 290, laughs: true, shirt: { hue: 290, style: "sash" } },
  {
    front: `<path d="M29 32C28 18 36 10 48 10S68 18 67 32Z" fill="${kit(290)}"/><rect x="27.5" y="27" width="41" height="8.5" rx="4" fill="${kitDeep(290)}"/><circle cx="48" cy="9" r="5" fill="${BONE}"/>`,
  },
);

mkdirSync(OUT, { recursive: true });
for (const [key, svg] of Object.entries(avatars)) writeFileSync(`${OUT}/${key}.svg`, svg);
console.log(`${Object.keys(avatars).length} avatars in ${OUT}`);
