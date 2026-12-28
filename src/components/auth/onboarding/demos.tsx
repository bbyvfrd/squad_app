"use client";

// The moving pictures of the introduction, one per step: the app's own parts, with made-up
// games. Each plays once and rests. They are drawn 338 by 384 and scaled to the stage
// (.ob-demo in onboarding.css). The ones that can't be tapped are hidden from assistive tech,
// because the text under them says the same.
import { useState, type CSSProperties, type ReactNode } from "react";
import { Avatar } from "@/components/ui/avatar";
import { AvatarStack } from "@/components/ui/avatar-stack";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Segmented } from "@/components/ui/segmented";
import { SkillTag } from "@/components/ui/skill-tag";
import { SportChip } from "@/components/ui/sport-chip";
import { Spots } from "@/components/ui/spots";
import { StatusBadge } from "@/components/ui/status-badge";
import { SPORT_KEYS, type Person, type SkillLevel, type SportKey } from "@/lib/booking/types";
import { cn } from "@/lib/ui/cn";
import type { IconName } from "@/lib/ui/icon-names";
import { sportIcon, sportLabel } from "@/lib/ui/mappings";
import {
  AYSEL,
  ELVIN,
  KAMRAN,
  LEYLA,
  MURAD,
  NIGAR,
  otherGames,
  RASHAD,
  sampleGame,
  SEVDA,
  YOU,
  type SampleGame,
} from "./sample";
import { useBeats } from "./use-beats";

const WHEN = "Tue 20:00";
const nth = (i: number) => ({ "--i": i }) as CSSProperties; // staggers an entrance

function GameHead({
  game,
  sub,
  children,
}: {
  game: SampleGame;
  sub: string;
  children?: ReactNode;
}) {
  return (
    <div className="ob-head-row">
      <SportChip sport={game.sport} />
      <div className="ob-grow">
        <div className="ob-name">{game.title}</div>
        <div className="ob-meta">{sub}</div>
      </div>
      {children}
    </div>
  );
}

function Fact({ icon, label, children }: { icon: IconName; label: string; children: ReactNode }) {
  return (
    <div className="ob-fact">
      <Icon name={icon} size={20} />
      <span className="ob-fact-label">{label}</span>
      <span className="ob-fact-value">{children}</span>
    </div>
  );
}

function Bubble({
  from,
  mine,
  i = 0,
  children,
}: {
  from: Person;
  mine?: boolean;
  i?: number;
  children: ReactNode;
}) {
  return (
    <div className={cn("ob-bubble", mine && "is-mine")} style={nth(i)}>
      {!mine && <Avatar picture={from.picture} className="ob-face-28" />}
      <div className="ob-bubble-text">
        {!mine && <b>{from.name}</b>}
        {children}
      </div>
    </div>
  );
}

// 1. A group chat that loses count turns into one card that answers it.
const CHAT = [
  { from: ELVIN, text: "Football on Tuesday. Who's in?" },
  { from: LEYLA, text: "Me. What time?" },
  { from: MURAD, text: "Maybe. Where is it?" },
  { from: NIGAR, text: "How many are we now?" },
  { from: ELVIN, text: "I lost count" },
];
const CHAT_WAITS = [350, 750, 750, 750, 750, 1300, 500, 450, 450, 450];

export function ChatDemo() {
  const beat = useBeats(CHAT_WAITS);
  const game = sampleGame("football");
  const settled = beat > CHAT.length;
  const taken = beat; // the card opens at the sixth beat with six players, and ends full at ten
  return (
    <div className="ob-demo ob-center" aria-hidden="true">
      <div className={cn("ob-chat", settled && "is-gone")}>
        {CHAT.slice(0, beat).map((m) => (
          <Bubble key={m.text} from={m.from}>
            {m.text}
          </Bubble>
        ))}
      </div>
      {settled && (
        <div className="ob-card ob-pop">
          <GameHead game={game} sub={`Hosted by ${ELVIN.name}`}>
            {taken === game.capacity && (
              <StatusBadge kind="game" status="full" className="ob-pop" />
            )}
          </GameHead>
          <div className="ob-facts">
            <Fact icon="schedule" label="What time?">
              {WHEN}
            </Fact>
            <Fact icon="location_on" label="Where?">
              {game.place}
            </Fact>
            <Fact icon="group" label="How many?">
              {taken} of {game.capacity}
            </Fact>
          </div>
          <Spots taken={taken} capacity={game.capacity} />
          <AvatarStack people={[ELVIN, LEYLA, MURAD, NIGAR, KAMRAN, AYSEL, RASHAD]} max={7} />
        </div>
      )}
    </div>
  );
}

// 2. Real buttons: the pick changes the steps after it, and waits for the profile.
export function SportsDemo({
  picked,
  onToggle,
}: {
  picked: SportKey[];
  onToggle: (s: SportKey) => void;
}) {
  return (
    <div className="ob-demo ob-sports" role="group" aria-label="Sports">
      {SPORT_KEYS.map((sport, i) => {
        const on = picked.includes(sport);
        return (
          <button
            key={sport}
            type="button"
            aria-pressed={on}
            className="ob-sport ob-rise"
            style={nth(i)}
            onClick={() => onToggle(sport)}
          >
            <Icon name={sportIcon(sport)} size={32} />
            {sportLabel(sport)}
            <span className="ob-tick" aria-hidden="true">
              <Icon name="check" size={16} />
            </span>
          </button>
        );
      })}
    </div>
  );
}

// 3. The list, narrowed by a filter, and the same games on the map.
type View = "list" | "map";
const FIND_WAITS = [1500, 2200];

export function FindDemo({ sport }: { sport: SportKey }) {
  const beat = useBeats(FIND_WAITS);
  const [chosen, setChosen] = useState<View | null>(null);
  const view = chosen ?? (beat === 2 ? "map" : "list");
  const filtered = beat > 0;
  const mine = sampleGame(sport);
  const others = otherGames(sport);
  return (
    <div className="ob-demo ob-find" role="group" aria-label="Example games">
      <div className="ob-find-bar">
        <span className={cn("ob-filter", filtered && "is-on")}>
          <Icon name={filtered ? "check" : sportIcon(sport)} size={16} />
          {sportLabel(sport)}
        </span>
        <Segmented<View>
          label="Show games as"
          options={[
            { value: "list", label: "List" },
            { value: "map", label: "Map" },
          ]}
          value={view}
          onChange={setChosen}
        />
      </div>
      {view === "list" ? (
        <div className="ob-list">
          <GameRow game={mine} when={WHEN} taken={mine.capacity - 2} i={0} />
          {others.map((game, i) => (
            <div
              key={game.sport}
              className={cn("ob-fold", filtered && "is-folded")}
              aria-hidden={filtered}
            >
              <GameRow
                game={game}
                when={i === 0 ? "Wed 19:00" : "Thu 18:30"}
                taken={game.capacity - 3}
                i={i + 1}
              />
            </div>
          ))}
          <GameRow
            game={{ ...mine, title: "Weekend game", level: "beginner" }}
            when="Sat 10:00"
            taken={Math.ceil(mine.capacity / 2)}
            i={3}
          />
        </div>
      ) : (
        <div className="ob-map">
          <svg viewBox="0 0 338 322" aria-hidden="true">
            <path className="ob-sea" d="M210 322C228 268 262 262 270 214S318 150 338 146V322Z" />
            <path
              className="ob-street"
              d="M-10 92L190 60L350 84M-10 210L120 186L262 236M84-10L112 180L92 332M206-10L188 62L214 218L184 332"
            />
            <path
              className="ob-street is-thin"
              d="M-10 28L96 44L202 24L350 20M-10 268L98 252L196 280M34-10L52 332M150-10L158 332M270-10L262 196"
            />
          </svg>
          {[
            [92, 86],
            [204, 58],
            [148, 176],
          ].map(([left, top], i) => (
            <span
              key={left}
              className={cn("ob-pin", i === 2 && "is-open")}
              style={{ left, top, ...nth(i) }}
            >
              <Icon name={sportIcon(sport)} size={20} />
            </span>
          ))}
          <div className="ob-map-card">
            <GameRow game={mine} when={WHEN} taken={mine.capacity - 2} i={3} />
          </div>
        </div>
      )}
    </div>
  );
}

function GameRow({
  game,
  when,
  taken,
  i,
}: {
  game: SampleGame;
  when: string;
  taken: number;
  i: number;
}) {
  return (
    <div className="ob-row ob-rise" style={nth(i)}>
      <GameHead game={game} sub={`${when} · ${game.place}`}>
        <span className="ob-left">
          <b>{game.capacity - taken}</b> left
        </span>
      </GameHead>
    </div>
  );
}

// 4. Asking for a spot. The button under the stage does it, where it is in the app.
export type JoinState = "idle" | "pending" | "confirmed";

export function JoinDemo({ sport, state }: { sport: SportKey; state: JoinState }) {
  const game = sampleGame(sport);
  const confirmed = state === "confirmed";
  const taken = game.capacity - 2;
  const going = [ELVIN, LEYLA, MURAD].slice(0, taken);
  return (
    <div className="ob-demo ob-center">
      <div className="ob-card ob-rise">
        <GameHead game={game} sub={`Hosted by ${ELVIN.name}`}>
          {state !== "idle" && (
            <StatusBadge key={state} kind="viewer" status={state} className="ob-pop" />
          )}
        </GameHead>
        <div className="ob-facts">
          <Fact icon="schedule" label="When">
            {WHEN}
          </Fact>
          <Fact icon="location_on" label="Where">
            {game.place}
          </Fact>
          <Fact icon="signal_cellular_alt" label="Level">
            <SkillTag level={game.level} />
          </Fact>
        </div>
        <Spots taken={confirmed ? taken + 1 : taken} capacity={game.capacity} />
        <div className={cn("ob-going", confirmed && "is-in")}>
          {/* the bar above says how many */}
          <span aria-hidden="true">
            <AvatarStack people={confirmed ? [...going, YOU] : going} />
          </span>
          <span className="ob-meta">{confirmed ? "You are in" : "Already going"}</span>
        </div>
      </div>
      <div role="status" className="ob-answer-slot">
        {state !== "idle" && (
          <div key={state} className={cn("ob-answer ob-pop", confirmed && "is-yes")}>
            <Icon name={confirmed ? "check" : "send"} size={20} />
            {confirmed ? `${ELVIN.name} approved your request` : `Request sent to ${ELVIN.name}`}
          </div>
        )}
      </div>
    </div>
  );
}

// 5. The day of the game: a reminder, the chat, and the way there.
const GAMEDAY_WAITS = [400, 1000, 800, 1000];

export function GamedayDemo({ sport }: { sport: SportKey }) {
  const beat = useBeats(GAMEDAY_WAITS);
  const game = sampleGame(sport);
  return (
    <div className="ob-demo ob-day" aria-hidden="true">
      <div className={cn("ob-card ob-note ob-late", beat > 0 && "is-in")}>
        <span className="ob-bell">
          <Icon name="notifications" size={24} />
        </span>
        <div className="ob-grow">
          <div className="ob-name">{game.title} starts at 20:00</div>
          <div className="ob-meta">
            {WHEN} · {game.place}
          </div>
        </div>
      </div>
      <div className={cn("ob-card ob-talk ob-late", beat > 1 && "is-in")}>
        <div className="ob-label">
          <Icon name="chat" size={16} />
          Game chat
        </div>
        {beat > 1 && <Bubble from={LEYLA}>I bring the water</Bubble>}
        {beat > 2 && (
          <Bubble from={YOU} mine>
            On my way
          </Bubble>
        )}
      </div>
      <div className={cn("ob-card ob-way ob-late", beat > 3 && "is-in")}>
        <svg viewBox="0 0 306 74">
          <path className="ob-street" d="M-10 54L90 42L170 62L320 34M60-10L78 84M214-10L226 84" />
          <path className="ob-route" pathLength={1} d="M26 50L90 42L170 62L272 43" />
          <circle className="ob-route-from" cx="26" cy="50" r="6" />
        </svg>
        <span className="ob-pin is-open">
          <Icon name={sportIcon(sport)} size={20} />
        </span>
        <div className="ob-label">
          <Icon name="directions" size={16} />
          Directions to {game.place}
        </div>
      </div>
    </div>
  );
}

// 6. Create game fills itself in, then there is a link to share.
const CREATE_WAITS = [500, 650, 650, 650, 900, 900];

export function CreateDemo({ sport }: { sport: SportKey }) {
  const beat = useBeats(CREATE_WAITS);
  const game = sampleGame(sport);
  const fields: [IconName, string, string][] = [
    [sportIcon(sport), "Sport", sportLabel(sport)],
    ["event", "When", WHEN],
    ["location_on", "Where", game.place],
    ["group", "Players", String(game.capacity)],
  ];
  const created = beat > fields.length;
  return (
    <div className="ob-demo ob-center" aria-hidden="true">
      <div className="ob-card ob-rise">
        <div className="ob-head-row">
          <div className="ob-name ob-grow">{created ? game.title : "New game"}</div>
          {created && <StatusBadge kind="game" status="open" className="ob-pop" />}
        </div>
        <div className="ob-form">
          {fields.map(([icon, label, value], i) => (
            <div key={label} className={cn("ob-field", beat > i && "is-set")}>
              <Icon name={icon} size={20} />
              <span className="ob-fact-label">{label}</span>
              {beat > i && <span className="ob-fact-value ob-pop">{value}</span>}
            </div>
          ))}
        </div>
      </div>
      <div className={cn("ob-card ob-share ob-late", beat === CREATE_WAITS.length && "is-in")}>
        <Icon name="share" size={24} />
        <div className="ob-grow">
          <div className="ob-name">Invite players</div>
          <div className="ob-meta">Send the link to any chat</div>
        </div>
        <AvatarStack people={[KAMRAN, SEVDA, RASHAD]} />
      </div>
    </div>
  );
}

// 7. Three requests for two spots, answered with real buttons.
const ASKING: { player: Person; level: SkillLevel }[] = [
  { player: LEYLA, level: "advanced" },
  { player: KAMRAN, level: "amateur" },
  { player: AYSEL, level: "intermediate" },
];

export function ApproveDemo({ sport }: { sport: SportKey }) {
  const [answers, setAnswers] = useState<Record<string, "approved" | "declined">>({});
  const { title, capacity } = sampleGame(sport);
  const taken = capacity - 2 + Object.values(answers).filter((a) => a === "approved").length;
  const full = taken === capacity;
  return (
    <div className="ob-demo ob-center" role="group" aria-label="Example requests">
      <div className="ob-card ob-rise">
        <div className="ob-head-row">
          <SportChip sport={sport} />
          <div className="ob-grow">
            <div className="ob-name">{title}</div>
            <div className="ob-meta" role="status">
              {taken} of {capacity} confirmed
            </div>
          </div>
          <StatusBadge kind="game" status={full ? "full" : "open"} />
        </div>
        <Spots taken={taken} capacity={capacity} />
      </div>
      <div className="ob-asks">
        {ASKING.map(({ player, level }, i) => {
          const answer = answers[player.id];
          const decide = (to: "approved" | "declined") =>
            setAnswers((was) => ({ ...was, [player.id]: to }));
          return (
            <div key={player.id} className="ob-row ob-ask ob-rise" style={nth(i + 1)}>
              <Avatar picture={player.picture} className="ob-face-40" />
              <div className="ob-grow">
                <div className="ob-name">{player.name}</div>
                <SkillTag level={level} className="ob-level" />
              </div>
              {answer ? (
                <StatusBadge kind="participation" status={answer} className="ob-pop" />
              ) : full ? (
                <StatusBadge kind="viewer" status="waitlisted" className="ob-pop" />
              ) : (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    className="ob-no"
                    aria-label={`Decline ${player.name}`}
                    onClick={() => decide("declined")}
                  >
                    <Icon name="close" size={20} />
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    aria-label={`Approve ${player.name}`}
                    onClick={() => decide("approved")}
                  >
                    Approve
                  </Button>
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// 8. Everyone is there, and one place in the circle is still free.
const CIRCLE = [ELVIN, LEYLA, KAMRAN, NIGAR, MURAD, AYSEL, RASHAD, SEVDA];

export function ReadyDemo({ sport }: { sport: SportKey }) {
  return (
    <div className="ob-demo ob-circle" aria-hidden="true">
      <span className="ob-circle-mid ob-pop">
        <Icon name={sportIcon(sport)} size={48} />
      </span>
      {CIRCLE.map((p, i) => (
        <span key={p.id} className="ob-seat" style={nth(i + 1)}>
          <Avatar picture={p.picture} className="ob-face-64" />
        </span>
      ))}
      <span className="ob-seat is-you" style={nth(0)}>
        <span className="ob-you">You</span>
      </span>
    </div>
  );
}
