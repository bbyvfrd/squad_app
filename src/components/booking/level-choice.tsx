import { SKILL_LEVELS, type SkillLevel } from "@/lib/booking/types";
import { cn } from "@/lib/ui/cn";
import { SKILL_LABEL } from "@/lib/ui/mappings";

// LEVEL_DESC in design/screens/core-loop/v1-shared.jsx.
const LEVEL_DESC: Record<SkillLevel, string> = {
  beginner: "New to the sport, or just starting out.",
  intermediate: "Play now and then, know the basics.",
  amateur: "Play regularly, comfortable in a game.",
  advanced: "Strong, competitive level.",
  professional: "Semi-pro or pro experience.",
};

// The player's own level in one sport: asked once when requesting a spot, changed on Profile.
export function LevelChoice({
  value,
  onChange,
}: {
  value: SkillLevel | null;
  onChange: (level: SkillLevel) => void;
}) {
  return (
    <div className="gd-skill-list m-0" role="radiogroup" aria-label="Your level">
      {SKILL_LEVELS.map((l, i) => (
        <label key={l} className={cn("gd-skill-opt", value === l && "is-sel")}>
          <input
            type="radio"
            name="level"
            className="sr-only"
            checked={value === l}
            onChange={() => onChange(l)}
          />
          <span className="gd-lvl" aria-hidden>
            {SKILL_LEVELS.map((bar, j) => (
              <i key={bar} className={j <= i ? "on" : undefined} />
            ))}
          </span>
          <span className="gd-skill-meta">
            <span className="gd-skill-name">{SKILL_LABEL[l]}</span>
            <span className="gd-skill-desc">{LEVEL_DESC[l]}</span>
          </span>
          <span className="gd-radio" aria-hidden />
        </label>
      ))}
    </div>
  );
}
