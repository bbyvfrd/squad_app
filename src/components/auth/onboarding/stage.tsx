"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/ui/cn";
import { type IconName } from "@/lib/ui/icon-names";
import type { SceneKind, StageState } from "./stage-renderer";

export type StageTag = { icon: IconName; text: string };

// The edge-to-edge 3D stage of an onboarding slide, with a chip that follows the scene:
// one tag per scene phase. It is an illustration (the chip's games are samples), so all of
// it is hidden from assistive tech and the headline carries the message.
//
// Mount it with `key={scene}`: a scene never changes on a mounted stage.
export function Stage({ scene, tags }: { scene: SceneKind; tags: StageTag[] }) {
  const host = useRef<HTMLDivElement>(null);
  const chip = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<StageState | "loading">("loading");
  const [phase, setPhase] = useState(0);
  const active = phase < tags.length ? phase : 0;

  useEffect(() => {
    let gone = false;
    let unmount: (() => void) | undefined;
    import("./stage-renderer")
      .then(({ mountStage }) => {
        if (gone || !host.current) return;
        unmount = mountStage(host.current, scene, { onPhase: setPhase, onState: setState });
      })
      .catch(() => {
        if (!gone) setState("flat");
      });
    return () => {
      gone = true;
      unmount?.();
    };
  }, [scene]);

  // The chip resizes to its label. Width cannot transition to `auto`, so it is measured.
  useLayoutEffect(() => {
    const fit = () => {
      const row = chip.current;
      const label = row?.children[active] as HTMLElement | undefined;
      if (row && label) row.style.width = `${label.offsetWidth}px`;
    };
    fit();
    void document.fonts?.ready.then(fit);
  }, [active]);

  return (
    <div
      ref={host}
      className={cn("ob-stage", `ob-${scene}`, state !== "loading" && `is-${state}`)}
      data-phase={active}
      aria-hidden="true"
    >
      <div className="ob-tag" ref={chip}>
        {tags.map(({ icon, text }, i) => (
          <span key={text} className={cn("ob-tag-item", i === active && "is-on")}>
            <Icon name={icon} size={16} />
            {text}
          </span>
        ))}
      </div>
    </div>
  );
}
