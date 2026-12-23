import { cn } from "@/lib/ui/cn";
import { SKILL_LABEL, SKILL_UI, type SkillLevel } from "@/lib/ui/mappings";

// level null = the game is open to all levels (lv-0: bridge rule in globals.css).
export function SkillTag({ level, className }: { level: SkillLevel | null; className?: string }) {
  return (
    <span className={cn("sq-skill", level ? SKILL_UI[level] : "lv-0", className)}>
      <span className="dot" aria-hidden />
      {level ? SKILL_LABEL[level] : "All levels"}
    </span>
  );
}
