"use client";

import { LevelChoice } from "@/components/booking/level-choice";
import { Icon } from "@/components/ui/icon";
import { SkillTag } from "@/components/ui/skill-tag";
import { SportGlyph } from "@/components/ui/sport-chip";
import { bookingClient } from "@/lib/booking/client";
import type { SkillLevel, SportKey } from "@/lib/booking/types";
import { sportInSentence, sportLabel } from "@/lib/ui/mappings";
import { EditSheet, useEdit } from "./edit-sheet";

// One sport on Profile with the player's level, and the sheet to set or change it. There is
// no way back to "Not set": a level never blocks anyone.
export function LevelRow({ sport, level }: { sport: SportKey; level: SkillLevel | null }) {
  const edit = useEdit({
    saved: level,
    write: async (draft) => draft && bookingClient.setSportSkill(sport, draft),
    done: "Level saved",
  });
  return (
    <li>
      <button type="button" className="pf-level" aria-haspopup="dialog" onClick={edit.show}>
        <SportGlyph sport={sport} size={24} className="pf-sport" />
        <span className="pf-level-name">{sportLabel(sport)}</span>
        {edit.shown ? (
          <SkillTag level={edit.shown} />
        ) : (
          <span className="pf-level-none">Not set</span>
        )}
        <Icon name="chevron_right" size={20} className="v1-row-go" />
      </button>
      <EditSheet
        edit={edit}
        title={`Your ${sportInSentence(sport)} level`}
        sub="Organizers see it when you request a spot. It never blocks a request."
        incomplete={!edit.draft}
      >
        <LevelChoice value={edit.draft} onChange={edit.setDraft} />
      </EditSheet>
    </li>
  );
}
