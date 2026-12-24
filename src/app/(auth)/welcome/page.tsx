"use client";

import { useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { AuButton } from "@/components/auth/auth-button";
import { AuthScreen } from "@/components/auth/auth-screen";
import { Stage, type StageTag } from "@/components/auth/onboarding/stage";
import type { SceneKind } from "@/components/auth/onboarding/stage-renderer";
import { Pager } from "@/components/auth/pager";
import { cn } from "@/lib/ui/cn";

// Onboarding intro (artboards 02–04). Ports `B_Onb1..3` from the design's
// screens-onboarding.jsx as ONE carousel driven by client state (slide 0–2): an
// edge-to-edge 3D stage over the signage headline. The phone-frame wrapper is dropped —
// the `(auth)` layout owns the column. Non-final slides advance via the circular
// `.au-next` button; the final slide swaps it for the Get-started CTA → /signup and a
// "Log in" footer → /signin.

type Slide = {
  scene: SceneKind;
  /** one chip per scene phase */
  tags: StageTag[];
  eyebrow: string;
  title: ReactNode; // one accent phrase in <em> — the single terracotta spike
  sub: string;
};

const SLIDES: Slide[] = [
  {
    scene: "planet",
    tags: [
      { icon: "sports_soccer", text: "Football · Tue 20:00" },
      { icon: "sports_basketball", text: "Basketball · Wed 19:00" },
      { icon: "sports_tennis", text: "Tennis · Sat 10:00" },
      { icon: "sports_volleyball", text: "Volleyball · Sun 18:30" },
    ],
    eyebrow: "01 · Discover",
    title: (
      <>
        Find games <em>in your city</em>
      </>
    ),
    sub: "Open pickup games across Baku, with sport, time and skill level up front.",
  },
  {
    scene: "locker",
    tags: [
      { icon: "group", text: "9 / 10 spots filled" },
      { icon: "group", text: "10 / 10 spots filled" },
    ],
    eyebrow: "02 · Join",
    title: (
      <>
        Claim your spot in <em>one tap</em>
      </>
    ),
    sub: "Request a spot and see who else is playing. The organizer approves, and you are in.",
  },
  {
    scene: "weekly",
    tags: [
      { icon: "lock_open", text: "Filling · Tue 20:00" },
      { icon: "lock", text: "Full · Tue 20:00" },
    ],
    eyebrow: "03 · Organize",
    title: (
      <>
        Run a squad that <em>shows up</em>
      </>
    ),
    sub: "Create a game, choose who plays, and watch the spots fill up.",
  },
];

export default function WelcomePage() {
  const router = useRouter();
  const [slide, setSlide] = useState(0);
  const data = SLIDES[slide];
  const last = slide === SLIDES.length - 1;
  const touchStartX = useRef<number | null>(null);

  // Advance/retreat with clamping. The stage and the copy are keyed on the scene, so a
  // new slide mounts both: the stage plays its take, the copy replays `ob-enter`.
  function go(next: number) {
    if (next < 0 || next > SLIDES.length - 1 || next === slide) return;
    setSlide(next);
  }
  function onTouchStart(e: React.TouchEvent) {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  }
  function onTouchEnd(e: React.TouchEvent) {
    if (touchStartX.current === null) return;
    const dx = (e.changedTouches[0]?.clientX ?? 0) - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(dx) > 40) go(dx < 0 ? slide + 1 : slide - 1);
  }

  return (
    <AuthScreen padding="0 26px 36px">
      <div
        className={cn("ob-slide", `ob-is-${data.scene}`)}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      >
        <Stage key={data.scene} scene={data.scene} tags={data.tags} />
        <div className="ob-head">
          <img
            src={data.scene === "locker" ? "/auth/mark_jet.png" : "/auth/mark_linen.png"}
            width={30}
            alt="SQUAD"
          />
          {!last && (
            <button type="button" className="ob-skip" onClick={() => router.push("/signup")}>
              Skip
            </button>
          )}
        </div>
        <div key={slide} className="wl-copy">
          <div className="wl-eyebrow">{data.eyebrow}</div>
          <h1 className="wl-title">{data.title}</h1>
          <p className="wl-sub">{data.sub}</p>
        </div>
      </div>

      <div className="wl-spacer" />

      {last ? (
        <div className="wl-end">
          <Pager active={2} />
          <AuButton trailingArrow onClick={() => router.push("/signup")}>
            Get started
          </AuButton>
          <div className="au-foot au-foot-light">
            Already have an account?{" "}
            <Link className="au-link" href="/signin">
              Log in
            </Link>
          </div>
        </div>
      ) : (
        <div className="wl-nav">
          <Pager active={slide} />
          <button
            type="button"
            className="au-next is-clay"
            aria-label="Next"
            onClick={() => go(slide + 1)}
          >
            <Icon name="arrow_forward" size={20} />
          </button>
        </div>
      )}
    </AuthScreen>
  );
}
