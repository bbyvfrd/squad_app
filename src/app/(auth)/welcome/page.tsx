"use client";

import { useEffect, useRef, useState, type ReactNode, type TouchEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AuButton } from "@/components/auth/auth-button";
import {
  ApproveDemo,
  ChatDemo,
  CreateDemo,
  FindDemo,
  GamedayDemo,
  JoinDemo,
  ReadyDemo,
  SportsDemo,
  type JoinState,
} from "@/components/auth/onboarding/demos";
import { setPickedSports, usePickedSports } from "@/components/auth/onboarding/picked-sports";
import { ELVIN } from "@/components/auth/onboarding/sample";
import { useStep } from "@/components/auth/onboarding/use-step";
import { Icon } from "@/components/ui/icon";
import { withNext } from "@/lib/auth/routing";
import { readNext, useNext } from "@/lib/auth/use-next";
import type { SportKey } from "@/lib/booking/types";
import { cn } from "@/lib/ui/cn";
import "./onboarding.css";

// The introduction (docs/engineering/specs/2026-12-28-onboarding-design.md): what SQUAD
// solves, then the player's way through a game, then the organizer's, then sign-up. People try
// things instead of reading about them: they pick their sports, ask for a spot and answer
// requests. Nothing is sent, and no step waits for a try: every one can be passed or skipped.
// It replaces the 3D slides of artboards 02 to 04.

const STEPS = [
  "welcome",
  "sports",
  "find",
  "request",
  "game-day",
  "create",
  "approve",
  "account",
] as const;
type Step = (typeof STEPS)[number];

// One phrase in <em>: the title's terracotta.
const COPY: Record<Step, { eyebrow: string; title: ReactNode; sub: string }> = {
  welcome: {
    eyebrow: "Why SQUAD",
    title: (
      <>
        Fill your game <em>without the chase</em>
      </>
    ),
    sub: "Group chats lose count. SQUAD keeps the time, the place and every player on one card.",
  },
  sports: {
    eyebrow: "Your sports",
    title: (
      <>
        What do <em>you play?</em>
      </>
    ),
    sub: "Pick one or more. We show you their games first, and use them in the next steps.",
  },
  find: {
    eyebrow: "Find a game",
    title: (
      <>
        Find games <em>in your city</em>
      </>
    ),
    sub: "Filter by sport, day, level and spots left. Switch to the map to see where.",
  },
  request: {
    eyebrow: "Join",
    title: (
      <>
        Ask for a spot, <em>get an answer</em>
      </>
    ),
    sub: "Try it with the button below. This is an example, so nothing is sent.",
  },
  "game-day": {
    eyebrow: "Game day",
    title: (
      <>
        Everyone knows <em>when and where</em>
      </>
    ),
    sub: "Get a reminder before the start, talk in the game chat and open directions.",
  },
  create: {
    eyebrow: "Organize",
    title: (
      <>
        Set up <em>your own game</em>
      </>
    ),
    sub: "Choose the sport, time, place and number of players. Then share one link.",
  },
  approve: {
    eyebrow: "Organize",
    title: (
      <>
        You choose <em>who plays</em>
      </>
    ),
    sub: "Try it: approve two players. When the game is full, the rest join the waitlist.",
  },
  account: {
    eyebrow: "You are ready",
    title: (
      <>
        Take <em>your spot</em>
      </>
    ),
    sub: "All you need is a name, an email and a password.",
  },
};

const ANSWER_MS = 1600; // how long the example organizer takes

export default function WelcomePage() {
  const router = useRouter();
  const { index, next, back } = useStep(STEPS);
  const step = STEPS[index];
  const first = index === 0;
  const last = index === STEPS.length - 1;
  const picked = usePickedSports();
  const sport: SportKey = picked[0] ?? "football";
  const [join, setJoin] = useState<JoinState>("idle");
  const signIn = withNext("/signin", useNext());
  const signUp = () => router.push(withNext("/signup", readNext()));

  useEffect(() => {
    if (join !== "pending") return;
    const timer = setTimeout(() => setJoin("confirmed"), ANSWER_MS);
    return () => clearTimeout(timer);
  }, [join]);

  // A swipe goes to the next or previous step. One from the screen's edge is the phone's Back.
  const touch = useRef<{ x: number; y: number } | null>(null);
  function onTouchStart(e: TouchEvent) {
    const { clientX: x, clientY: y } = e.touches[0];
    touch.current = x < 24 || x > window.innerWidth - 24 ? null : { x, y };
  }
  function onTouchEnd(e: TouchEvent) {
    if (!touch.current) return;
    const dx = e.changedTouches[0].clientX - touch.current.x;
    const dy = e.changedTouches[0].clientY - touch.current.y;
    touch.current = null;
    if (Math.abs(dx) < 48 || Math.abs(dx) < 2 * Math.abs(dy)) return;
    if (dx < 0) next();
    else back();
  }

  const demos: Record<Step, () => ReactNode> = {
    welcome: () => <ChatDemo />,
    sports: () => (
      <SportsDemo
        picked={picked}
        onToggle={(s) =>
          setPickedSports(picked.includes(s) ? picked.filter((p) => p !== s) : [...picked, s])
        }
      />
    ),
    find: () => <FindDemo sport={sport} />,
    request: () => <JoinDemo sport={sport} state={join} />,
    "game-day": () => <GamedayDemo sport={sport} />,
    create: () => <CreateDemo sport={sport} />,
    approve: () => <ApproveDemo sport={sport} />,
    account: () => <ReadyDemo sport={sport} />,
  };

  const { eyebrow, title, sub } = COPY[step];
  const approved = step === "request" && join === "confirmed";

  return (
    <div className="ob" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      <div className="ob-stage">
        <svg
          className="ob-pitch"
          viewBox="0 0 480 480"
          preserveAspectRatio="xMidYMid slice"
          style={{ transform: `translateX(${(STEPS.length / 2 - index) * 14}px)` }}
          aria-hidden="true"
        >
          <path d="M-120 240H600M240-120V600M-60 40H20V200M540 280H460V440" />
          <circle cx="240" cy="240" r="112" />
        </svg>
        <div
          className="ob-progress"
          role="progressbar"
          aria-label="Introduction"
          aria-valuemin={1}
          aria-valuemax={STEPS.length}
          aria-valuenow={index + 1}
          aria-valuetext={`Step ${index + 1} of ${STEPS.length}`}
        >
          {STEPS.map((s, i) => (
            <i key={s} className={cn(i <= index && "is-done")} />
          ))}
        </div>
        <div className="ob-top">
          {first ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src="/auth/mark_linen.png" width={30} alt="SQUAD" />
          ) : (
            <button type="button" className="ob-back" onClick={back}>
              <Icon name="arrow_back" size={24} label="Back" />
            </button>
          )}
          {!last && (
            <button type="button" className="ob-skip" onClick={signUp}>
              Skip
            </button>
          )}
        </div>
        <div className="ob-area" key={step}>
          {demos[step]()}
        </div>
      </div>

      {/* read out as it changes: the button that was tapped keeps the focus */}
      <div aria-live="polite" className="ob-copy">
        <div key={step} className="ob-copy-in">
          <div className="ob-eyebrow">{eyebrow}</div>
          <h1 className="ob-title">{title}</h1>
          <p className="ob-sub">
            {approved
              ? "Your spot is confirmed. In the app a notification tells you when the organizer answers."
              : sub}
          </p>
        </div>
      </div>

      <div className="ob-foot">
        {step === "request" && join !== "confirmed" ? (
          <AuButton busy={join === "pending"} onClick={() => join === "idle" && setJoin("pending")}>
            {join === "idle" ? "Request spot" : `Waiting for ${ELVIN.name}`}
          </AuButton>
        ) : (
          <AuButton trailingArrow onClick={last ? signUp : next}>
            {first ? "See how it works" : last ? "Create account" : "Continue"}
          </AuButton>
        )}
        {(first || last) && (
          <div className="au-foot au-foot-light">
            Already have an account?{" "}
            <Link className="au-link" href={signIn}>
              Log in
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
