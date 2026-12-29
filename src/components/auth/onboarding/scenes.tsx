// The scenes of the film on /welcome. Each is drawn on a stage of 360 by 470 and moves by CSS
// alone (film.css): `d` is when something enters, in ms from the start of its scene. Nothing in
// them can be tapped, and they are hidden from assistive tech: story.ts says each in words.
import type { CSSProperties, ReactNode } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import { SPORT_KEYS, type SportKey } from "@/lib/booking/types";
import { avatarUrl, type AvatarKey } from "@/lib/profile/avatars";
import { cn } from "@/lib/ui/cn";
import type { IconName } from "@/lib/ui/icon-names";
import { sportIcon } from "@/lib/ui/mappings";

const vars = (v: Record<string, string | number>) => v as CSSProperties;
const ms = (d: number) => `${d}ms`;
const px = (n: number) => `${Math.round(n * 10) / 10}px`;
/** `i` of `n` places around a circle, the first at the top. */
function around(i: number, n: number, r: number) {
  const a = (i / n) * 2 * Math.PI - Math.PI / 2;
  return { x: Math.cos(a) * r, y: Math.sin(a) * r };
}

/** Centers its children on a point of the stage. */
function At({
  x,
  y,
  className,
  children,
}: {
  x: number;
  y: number;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("f-at", className)} style={{ left: px(x), top: px(y) }}>
      {children}
    </div>
  );
}

function Player({ who, className, d = 0 }: { who: AvatarKey; className?: string; d?: number }) {
  return (
    <span className={cn("f-player", className)} style={vars({ "--d": ms(d) })}>
      <Avatar picture={avatarUrl(who)} className="f-face" />
    </span>
  );
}

function Sport({ sport, className, d = 0 }: { sport: SportKey; className?: string; d?: number }) {
  return (
    <span className={cn("f-sport", `is-${sport}`, className)} style={vars({ "--d": ms(d) })}>
      <Icon name={sportIcon(sport)} size={32} />
    </span>
  );
}

function Pill({ icon, d, children }: { icon?: IconName; d: number; children: ReactNode }) {
  return (
    <span className="f-pill f-pop" style={vars({ "--d": ms(d) })}>
      {icon && <Icon name={icon} size={20} />}
      {children}
    </span>
  );
}

/** A circle that runs outward, when something lands. */
const Wave = ({ d }: { d: number }) => <i className="f-wave" style={vars({ "--d": ms(d) })} />;

/** Short strokes that shoot out of a point. */
const Burst = ({ d, n = 10, r = 56 }: { d: number; n?: number; r?: number }) => (
  <>
    {Array.from({ length: n }, (_, i) => (
      <i
        key={i}
        className="f-spark"
        style={vars({ "--d": ms(d), "--a": `${(i * 360) / n}deg`, "--r": px(r) })}
      />
    ))}
  </>
);

/** A strip of signs behind a window, which rolls and stops on the last one. */
function Reel({
  d,
  children,
  className,
}: {
  d: number;
  children: ReactNode[];
  className?: string;
}) {
  return (
    <span className={cn("f-reel", className)}>
      <span className="f-strip" style={vars({ "--d": ms(d), "--n": children.length - 1 })}>
        {children.map((sign, i) => (
          <span key={i}>{sign}</span>
        ))}
      </span>
    </span>
  );
}

const numbers = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => String(from + i));

// 1. A group chat, faster and faster, until nobody can count.
const CHAT: [text: string, x: number, y: number, turn: number, d: number, who?: AvatarKey][] = [
  ["Football on Tuesday?", 122, 32, -4, 100, "man-2"],
  ["Me", 300, 74, 6, 480],
  ["What time?", 104, 104, 4, 800, "woman-1"],
  ["Maybe", 270, 140, -6, 1070, "man-5"],
  ["Where is it?", 98, 178, -5, 1290],
  ["Is Murad coming?", 236, 214, 4, 1480, "woman-2"],
  ["I can't", 66, 254, 7, 1640, "man-1"],
  ["How many are we?", 226, 290, -5, 1780],
  ["Wait, who's in?", 118, 332, 5, 1900, "woman-4"],
  ["+1", 306, 352, -9, 2000],
  ["Hello?", 82, 402, -6, 2090],
  ["Anyone?", 236, 418, 6, 2170, "man-3"],
];

export function ChaosScene() {
  return (
    <>
      <div className="f-pile">
        {CHAT.map(([text, x, y, turn, d, who], i) => (
          <At key={text} x={x} y={y}>
            <span
              className={cn("f-say f-pop", i % 3 === 1 && "is-dim", i % 3 === 2 && "is-mid")}
              style={vars({ "--d": ms(d), "--turn": `${turn}deg` })}
            >
              {who && <Avatar picture={avatarUrl(who)} className="f-say-face" />}
              {text}
            </span>
          </At>
        ))}
      </div>
      <At x={180} y={236}>
        <span className="f-count f-pop" style={vars({ "--d": ms(2350) })}>
          <Reel d={2450}>{["7", "9", "6", "8", "?"]}</Reel>
        </span>
      </At>
    </>
  );
}

// 2. The same people, in their places on a pitch.
const PITCH: [x: number, y: number, who: AvatarKey][] = [
  [180, 40, "man-2"],
  [84, 92, "woman-1"],
  [276, 92, "man-5"],
  [52, 172, "man-1"],
  [308, 172, "woman-2"],
  [52, 252, "woman-4"],
  [308, 252, "man-3"],
  [84, 332, "man-6"],
  [276, 332, "woman-7"],
  [180, 384, "any-3"],
];

export function TogetherScene() {
  return (
    <>
      <svg className="f-lines" viewBox="0 0 360 470">
        <g className="f-draw">
          <path pathLength={1} d="M-300 212H660" />
          <circle pathLength={1} cx="180" cy="212" r="74" />
          <path pathLength={1} d="M92 -40V62H268V-40M92 464V362H268V464" />
        </g>
      </svg>
      <At x={180} y={212}>
        <Wave d={1250} />
        <span className="f-count is-big f-pop" style={vars({ "--d": ms(250) })}>
          <Reel d={420}>{numbers(0, 10)}</Reel>
        </span>
      </At>
      {PITCH.map(([x, y, who], i) => (
        <At key={who} x={x} y={y}>
          <span className="f-hop" style={vars({ "--d": ms(1250 + Math.abs(y - 212) * 1.2) })}>
            <span
              className="f-fly"
              style={vars({
                "--d": ms(300 + i * 75),
                "--fx": px((x - 180) * 2.6 + (i % 2 ? 90 : -90)),
                "--fy": px((y - 212) * 1.8),
              })}
            >
              <Player who={who} />
            </span>
          </span>
        </At>
      ))}
      <At x={180} y={450}>
        <span className="f-row">
          <Pill icon="schedule" d={1750}>
            20:00
          </Pill>
          <Pill icon="location_on" d={1900}>
            City pitch
          </Pill>
          <Pill icon="check" d={2050}>
            Full
          </Pill>
        </span>
      </At>
    </>
  );
}

// 3. The city. Games land all over it, then the map goes in on one.
const PINS: [x: number, y: number, sport: SportKey][] = [
  [92, 96, "football"],
  [236, 62, "tennis"],
  [316, 146, "volleyball"],
  [48, 214, "padel"],
  [150, 180, "running"],
  [282, 318, "swimming"],
  [88, 344, "gym"],
];

export function CityScene() {
  return (
    <>
      <div className="f-camera">
        <svg className="f-map" viewBox="-200 -200 760 870">
          <path className="f-sea" d="M210 670C220 560 330 500 310 420S420 300 560 270V670Z" />
          <path d="M-200 40L150 -10L560 60M-200 250L120 226L330 268L560 210M-200 440L60 420L340 470M40 -200L70 200L20 670M200 -200L176 130L236 330L196 670M400 -200L352 60L372 300" />
          <path
            className="is-thin"
            d="M-200 -90L190 -110L560 -60M-200 140L100 120L360 150L560 130M-200 340L200 330L380 380M-90 -200L-60 670M120 -200L130 670M290 -200L270 90L300 420"
          />
        </svg>
        <At x={206} y={236}>
          <Wave d={150} />
          <Wave d={450} />
        </At>
        {PINS.map(([x, y, sport], i) => (
          <At key={sport} x={x} y={y}>
            <span className="f-away" style={vars({ "--d": ms(2250) })}>
              <span className="f-pin f-drop" style={vars({ "--d": ms(350 + i * 110) })}>
                <Sport sport={sport} />
              </span>
            </span>
          </At>
        ))}
        <At x={206} y={236}>
          <Wave d={1500} />
          <span className="f-pin f-drop" style={vars({ "--d": ms(1150) })}>
            <Sport sport="basketball" />
          </span>
        </At>
      </div>
      <At x={180} y={366}>
        <span className="f-ticket f-rise" style={vars({ "--d": ms(2750) })}>
          <b>Tonight 19:00</b>
          <span className="f-dots">
            {Array.from({ length: 10 }, (_, i) => (
              <i
                key={i}
                className={cn(i > 7 && "is-free")}
                style={vars({ "--d": ms(2950 + i * 45) })}
              />
            ))}
          </span>
          2 spots left
        </span>
      </At>
    </>
  );
}

// 4. A request goes to the organizer, a yes comes back, and the free place is taken.
const RING: AvatarKey[] = ["man-5", "woman-2", "man-1", "woman-4", "man-3"];

export function JoinScene() {
  return (
    <>
      <svg className="f-lines" viewBox="0 0 360 470">
        <g className="f-draw">
          <circle pathLength={1} cx="180" cy="176" r="132" />
          <circle pathLength={1} cx="180" cy="176" r="250" />
        </g>
        <path className="f-trail" d="M212 412C330 380 316 210 222 184" />
      </svg>
      {/* the free place is the fourth of six, at the bottom */}
      {[0, 1, 2, 4, 5].map((place, i) => {
        const { x, y } = around(place, 6, 132);
        return (
          <At key={place} x={180 + x} y={176 + y}>
            <span className="f-hop" style={vars({ "--d": ms(2950 + i * 50) })}>
              <Player who={RING[i]} className="f-pop" d={200 + i * 70} />
            </span>
          </At>
        );
      })}
      <At x={180} y={308}>
        <span className="f-seat f-pop" style={vars({ "--d": ms(550) })} />
      </At>
      <At x={180} y={176}>
        <Wave d={2050} />
        <span className="f-hop" style={vars({ "--d": ms(1780) })}>
          <Player who="man-2" className="is-large f-pop" d={100} />
        </span>
      </At>
      <At x={180} y={228}>
        <span className="f-tag f-pop" style={vars({ "--d": ms(350) })}>
          Organizer
        </span>
      </At>
      <At x={216} y={140}>
        <span className="f-yes f-pop" style={vars({ "--d": ms(1950) })}>
          <Icon name="check" size={24} />
        </span>
      </At>
      <At x={180} y={308}>
        <Burst d={2820} r={62} />
      </At>
      <At x={180} y={424}>
        <span className="f-jump" style={vars({ "--d": ms(2380) })}>
          <Player who="any-3" className="is-you f-rise" d={650} />
        </span>
      </At>
      <span className="f-plane" style={vars({ "--d": ms(1150) })}>
        <Icon name="send" size={24} />
      </span>
      <At x={180} y={424}>
        <Pill icon="check" d={3050}>
          You&apos;re in
        </Pill>
      </At>
    </>
  );
}

// 5. Sport, time, place and players become one game, and the game goes to friends.
const FRIENDS: AvatarKey[] = ["woman-1", "man-5", "woman-7", "man-6", "woman-2", "man-3"];

export function HostScene() {
  const tile = (x: number, y: number, d: number, name: string, children: ReactNode) => (
    <At x={x} y={y}>
      <span
        className="f-merge"
        style={vars({ "--d": ms(2450), "--mx": px(180 - x), "--my": px(216 - y) })}
      >
        <span className={cn("f-tile f-pop", name)} style={vars({ "--d": ms(d) })}>
          {children}
        </span>
      </span>
    </At>
  );
  return (
    <>
      {tile(
        98,
        134,
        150,
        "is-sport",
        <Reel d={300}>
          {(["football", "tennis", "running", "basketball", "swimming", "volleyball"] as const).map(
            (sport) => (
              <Icon key={sport} name={sportIcon(sport)} size={48} />
            ),
          )}
        </Reel>,
      )}
      {tile(
        262,
        134,
        400,
        "is-time",
        <svg viewBox="0 0 100 100">
          <circle cx="50" cy="50" r="40" />
          <path className="f-hour" style={vars({ "--d": ms(550) })} d="M50 50V28" />
          <path className="f-minute" style={vars({ "--d": ms(550) })} d="M50 50V18" />
        </svg>,
      )}
      {tile(
        98,
        298,
        650,
        "is-place",
        <>
          <i className="f-wave is-small" style={vars({ "--d": ms(1150) })} />
          <span className="f-drop" style={vars({ "--d": ms(850) })}>
            <Icon name="location_on" size={48} />
          </span>
        </>,
      )}
      {tile(262, 298, 900, "is-size", <Reel d={1050}>{numbers(5, 12)}</Reel>)}

      <svg className="f-lines" viewBox="0 0 360 470">
        <g className="f-rays">
          {FRIENDS.map((who, i) => {
            const { x, y } = around(i, 6, 146);
            return (
              <path
                key={who}
                pathLength={1}
                style={vars({ "--d": ms(3050 + i * 50) })}
                d={`M180 216L${180 + x} ${216 + y}`}
              />
            );
          })}
        </g>
      </svg>
      {FRIENDS.map((who, i) => {
        const { x, y } = around(i, 6, 146);
        return (
          <At key={who} x={180 + x} y={216 + y}>
            <Player who={who} className="f-pop" d={3250 + i * 60} />
          </At>
        );
      })}
      <At x={180} y={216}>
        <Wave d={2850} />
        <Sport sport="volleyball" className="is-huge f-pop" d={2780} />
      </At>
    </>
  );
}

// 6. The organizer goes along the players who asked. Three get in and the game is full.
const ASKED: [who: AvatarKey, pick: number | null][] = [
  ["woman-1", 0],
  ["man-7", null],
  ["man-6", 1],
  ["woman-7", 2],
  ["man-4", null],
];

export function ChooseScene() {
  const lands = (pick: number) => 900 + pick * 700;
  let waiting = 0;
  return (
    <>
      <svg className="f-lines f-gauge" viewBox="0 0 360 470">
        {(["", "is-lit"] as const).map((lit) =>
          Array.from({ length: 10 }, (_, i) => (
            <circle
              key={`${lit}${i}`}
              className={cn(lit, lit && i > 6 && "is-new")}
              pathLength={100}
              cx="180"
              cy="146"
              r="108"
              style={vars({
                "--d": ms(i > 6 ? lands(i - 7) + 700 : 150 + i * 60),
                "--a": `${i * 36 - 90 + 2.5}deg`,
              })}
            />
          )),
        )}
      </svg>
      <At x={180} y={146}>
        <Wave d={3050} />
        <span className="f-number">
          <Reel d={0} className="is-stepped">
            {numbers(7, 10)}
          </Reel>
          <small>of 10</small>
        </span>
      </At>
      {ASKED.map(([who, pick], i) => {
        const x = 40 + i * 70;
        const moves =
          pick === null
            ? { "--d": ms(3150), "--mx": px((waiting++ ? 216 : 144) - x), "--my": "0px" }
            : { "--d": ms(lands(pick) + 430), "--mx": px(180 - x), "--my": px(146 - 356) };
        return (
          <At key={who} x={x} y={356}>
            <span className={pick === null ? "f-slide" : "f-merge"} style={vars(moves)}>
              <Player who={who} className="f-rise" d={200 + i * 70} />
              {pick !== null && (
                <span
                  className="f-yes is-corner f-pop"
                  style={vars({ "--d": ms(lands(pick) + 170) })}
                >
                  <Icon name="check" size={20} />
                </span>
              )}
            </span>
          </At>
        );
      })}
      <At x={40} y={356}>
        <span className="f-selector" />
      </At>
      <At x={180} y={146}>
        <Burst d={3050} n={14} r={138} />
      </At>
      <At x={180} y={420}>
        <Pill icon="schedule" d={3350}>
          Waitlist
        </Pill>
      </At>
    </>
  );
}

// 7. A reminder, everyone on the way, and a goal.
const RUNS: [who: AvatarKey, path: string, d: number][] = [
  ["woman-2", "M-60 470C-20 380 20 330 74 262", 1650],
  ["man-5", "M430 440C390 350 330 320 288 262", 1750],
  ["any-3", "M60 462C130 474 190 440 180 372", 1850],
];
const CONFETTI = SPORT_KEYS.concat(SPORT_KEYS);

export function PlayScene() {
  return (
    <>
      <svg className="f-lines" viewBox="0 0 360 470">
        <g className="f-draw">
          <path pathLength={1} d="M-300 128H660" />
          <path pathLength={1} d="M20 128V268H340V128" />
          <path pathLength={1} d="M120 268A62 62 0 0 0 240 268" />
        </g>
        {RUNS.map(([who, path, d]) => (
          <path key={who} className="f-steps" style={vars({ "--d": ms(d) })} d={path} />
        ))}
        <g className="f-net">
          <path
            className="is-mesh"
            d="M90 56H270M90 80H270M90 104H270M108 32V128M132 32V128M156 32V128M180 32V128M204 32V128M228 32V128M252 32V128"
          />
          <path className="is-post" d="M84 128V32H276V128" />
        </g>
      </svg>
      <At x={180} y={208}>
        <span className="f-away" style={vars({ "--d": ms(1500) })}>
          <span className="f-bell f-pop" style={vars({ "--d": ms(150) })}>
            <Icon name="notifications" size={48} />
          </span>
        </span>
      </At>
      <At x={180} y={296}>
        <span className="f-away" style={vars({ "--d": ms(1560) })}>
          <Pill d={400}>Starts at 20:00</Pill>
        </span>
      </At>
      <At x={210} y={356}>
        <span className="f-away" style={vars({ "--d": ms(1620) })}>
          <span className="f-say f-pop" style={vars({ "--d": ms(800), "--turn": "-3deg" })}>
            <Avatar picture={avatarUrl("woman-2")} className="f-say-face" />
            On my way
          </span>
        </span>
      </At>
      {RUNS.map(([who, path, d], i) => (
        <span
          key={who}
          className="f-run"
          style={{ ...vars({ "--d": ms(d) }), offsetPath: `path("${path}")` }}
        >
          <span className="f-hop is-twice" style={vars({ "--d": ms(3250 + i * 80) })}>
            <Player who={who} className={cn(who === "any-3" && "is-you")} />
          </span>
        </span>
      ))}
      <At x={228} y={74}>
        <Burst d={3080} n={12} r={70} />
        {CONFETTI.map((sport, i) => (
          <i
            key={i}
            className={cn("f-bit", `is-${sport}`)}
            style={vars({
              "--d": ms(3080 + (i % 4) * 30),
              "--bx": px(Math.cos(i * 2.4) * (60 + (i % 5) * 26)),
              "--by": px(Math.sin(i * 2.4) * 60 - 30),
              "--turn": `${i * 97}deg`,
            })}
          />
        ))}
      </At>
      <span className="f-ball">
        <Football />
      </span>
    </>
  );
}

const Football = () => (
  <svg viewBox="-50 -50 100 100">
    <circle r="48" />
    <path d="M0 -19L18 -6L11 15H-11L-18 -6Z" />
    <path d="M0 -48L15 -40L0 -30L-15 -40ZM45.600 -14.800L43 2L28.500 -9.300L33.400 -26.600ZM28.200 38.800L11.600 41.500L17.600 24.300L35.600 23.500ZM-28.200 38.800L-35.600 23.500L-17.600 24.300L-11.600 41.500ZM-45.600 -14.800L-33.400 -26.600L-28.500 -9.300L-43 2Z" />
    <path
      className="is-seam"
      d="M0 -19V-30M18 -6L28.500 -9.300M11 15L17.600 24.300M-11 15L-17.600 24.300M-18 -6L-28.500 -9.300"
    />
  </svg>
);

// 8. Every sport and its players, around the mark. It keeps turning.
const CROWD: AvatarKey[] = [
  "man-2",
  "woman-1",
  "man-5",
  "woman-4",
  "man-1",
  "woman-2",
  "man-3",
  "woman-7",
];

export function SquadScene() {
  return (
    <>
      <At x={180} y={222}>
        <Wave d={500} />
        <Wave d={750} />
        <span className="f-orbit">
          {SPORT_KEYS.flatMap((sport, i) => [
            { key: sport, at: around(2 * i, 16, 152), node: <Sport sport={sport} /> },
            { key: CROWD[i], at: around(2 * i + 1, 16, 152), node: <Player who={CROWD[i]} /> },
          ]).map(({ key, at, node }, i) => (
            <span key={key} className="f-at" style={{ left: px(at.x), top: px(at.y) }}>
              <span className="f-upright">
                <span className="f-small f-pop" style={vars({ "--d": ms(150 + i * 45) })}>
                  {node}
                </span>
              </span>
            </span>
          ))}
        </span>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          className="f-mark f-pop"
          style={vars({ "--d": ms(350) })}
          src="/auth/mark_linen.png"
          alt=""
        />
      </At>
    </>
  );
}
