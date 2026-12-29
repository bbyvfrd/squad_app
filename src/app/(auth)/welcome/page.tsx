"use client";

import { useRef, useState, type MouseEvent, type PointerEvent } from "react";
import { preload } from "react-dom";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AuButton } from "@/components/auth/auth-button";
import { STORY } from "@/components/auth/onboarding/story";
import { Icon } from "@/components/ui/icon";
import { withNext } from "@/lib/auth/routing";
import { readNext, useNext } from "@/lib/auth/use-next";
import { AVATAR_KEYS, avatarUrl } from "@/lib/profile/avatars";
import { cn } from "@/lib/ui/cn";
import "./film.css";

// The introduction (docs/engineering/specs/2026-12-28-onboarding-design.md): a short film that
// shows what SQUAD does. It is only watched, never used: nothing in it looks like something to
// answer. It plays by itself, like a story: the bar of a scene fills by a CSS animation, and its
// end brings the next scene, so pausing the animations pauses all of it. The two ways on, a new
// account and log in, are there all the time.

const HOLD_MS = 300; // a longer press only pauses

export default function WelcomePage() {
  const router = useRouter();
  const signIn = withNext("/signin", useNext());
  const [{ index, from }, setScene] = useState<{ index: number; from: number | null }>({
    index: 0,
    from: null, // the scene that this one covers
  });
  const [paused, setPaused] = useState(false);
  const [held, setHeld] = useState(false);
  const [byHand, setByHand] = useState(false);
  const press = useRef<{ x: number; at: number } | null>(null);
  const scene = STORY[index];

  for (const key of AVATAR_KEYS) preload(avatarUrl(key), { as: "image" });

  function go(to: number) {
    if (to < 0 || to >= STORY.length || to === index) return;
    setScene({ index: to, from: index });
  }
  function step(by: 1 | -1) {
    setByHand(true);
    go(index + by);
  }

  // Holding a finger on the film pauses it. A tap on the left goes back, one anywhere else goes
  // on, and so does a swipe. The two buttons under it are for a keyboard or a screen reader.
  function onDown(e: PointerEvent) {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId); // or a release outside would leave it held
    press.current = { x: e.clientX, at: e.timeStamp };
    setHeld(true);
  }
  function onUp(e: PointerEvent) {
    const start = press.current;
    letGo();
    if (!start) return;
    const { left, width } = e.currentTarget.getBoundingClientRect();
    const dx = e.clientX - start.x;
    if (Math.abs(dx) > 40) step(dx < 0 ? 1 : -1);
    else if (e.timeStamp - start.at < HOLD_MS) step(start.x - left < width / 3 ? -1 : 1);
  }
  function letGo() {
    press.current = null;
    setHeld(false);
  }
  // a press with a pointer was answered above
  const onKey = (by: 1 | -1) => (e: MouseEvent) => {
    if (e.detail === 0) step(by);
  };

  return (
    <div className={cn("film", `is-${scene.key}`, (paused || held) && "is-paused")}>
      {/* the scene before stays under the new one while it opens */}
      {[from, index].map((i) => {
        if (i === null) return null;
        const { key, title, Stage } = STORY[i];
        return (
          <div
            key={key}
            className={cn(
              "film-scene",
              `is-${key}`,
              i !== index && "is-left",
              from !== null && "is-opening",
            )}
            aria-hidden="true"
          >
            <div className="film-title">
              {title.map((line, n) => (
                <span key={line} className="film-line">
                  <span style={{ animationDelay: `${120 + n * 90}ms` }}>{line}</span>
                </span>
              ))}
            </div>
            <div className="film-area">
              <div className="film-stage">
                <Stage />
              </div>
            </div>
          </div>
        );
      })}

      <div className="film-words" aria-live={byHand ? "polite" : "off"}>
        <h1>{scene.title.join(" ")}</h1>
        <p>{scene.words}</p>
      </div>

      <div className="film-top">
        <div
          className="film-bars"
          role="progressbar"
          aria-label="Introduction"
          aria-valuemin={1}
          aria-valuemax={STORY.length}
          aria-valuenow={index + 1}
          aria-valuetext={`Scene ${index + 1} of ${STORY.length}`}
        >
          {STORY.map(({ key, ms }, i) => (
            <i key={key}>
              {i <= index && (
                <b
                  className={cn(i === index && "is-now")}
                  style={{ animationDuration: `${ms}ms` }}
                  onAnimationEnd={() => i === index && go(index + 1)}
                />
              )}
            </i>
          ))}
        </div>
      </div>

      <div
        className="film-halves"
        onPointerDown={onDown}
        onPointerUp={onUp}
        onPointerCancel={letGo}
      >
        <button
          type="button"
          aria-label="Previous scene"
          disabled={index === 0}
          onClick={onKey(-1)}
        />
        <button
          type="button"
          aria-label="Next scene"
          disabled={index === STORY.length - 1}
          onClick={onKey(1)}
        />
      </div>

      <div className="film-head">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/auth/mark_linen.png" width={34} alt="SQUAD" />
        <button
          type="button"
          className={cn("film-pause", paused && "is-on")}
          aria-label={paused ? "Play" : "Pause"}
          onClick={() => setPaused(!paused)}
        >
          <i aria-hidden="true" />
        </button>
        {/* with reduced motion nothing plays, so there is a way on instead of a pause */}
        <button
          type="button"
          className="film-next"
          aria-label="Next"
          disabled={index === STORY.length - 1}
          onClick={() => step(1)}
        >
          <Icon name="arrow_forward" size={24} />
        </button>
      </div>

      <div className="film-foot">
        <AuButton onClick={() => router.push(withNext("/signup", readNext()))}>
          Create account
        </AuButton>
        <div className="au-foot">
          Already have an account?{" "}
          <Link className="au-link" href={signIn}>
            Log in
          </Link>
        </div>
      </div>
    </div>
  );
}
