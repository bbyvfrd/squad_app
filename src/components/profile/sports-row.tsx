"use client";

import { SportGrid } from "@/components/booking/v1-field";
import { Icon } from "@/components/ui/icon";
import { SPORT_KEYS, type SportKey } from "@/lib/booking/types";
import { profileClient } from "@/lib/profile/client";
import { sportLabel } from "@/lib/ui/mappings";
import { EditSheet, useEdit } from "./edit-sheet";

// The sports a player sees first on Home, and the sheet to change them.
export function SportsRow({ sports }: { sports: SportKey[] }) {
  const edit = useEdit({
    saved: sports,
    write: (draft) => profileClient.update({ sports: draft }),
    done: "Sports saved",
  });
  const { shown, draft, setDraft } = edit;
  return (
    <>
      <button type="button" className="v1-opt" aria-haspopup="dialog" onClick={edit.show}>
        <span className="v1-opt-ic">
          <Icon name="sports_soccer" size={20} />
        </span>
        <span className="v1-opt-title">
          Your sports
          <span className="pf-line block font-normal">
            {shown.length > 0 ? shown.map(sportLabel).join(", ") : "Not set"}
          </span>
        </span>
        <Icon name="chevron_right" size={20} className="v1-row-go" />
      </button>
      <EditSheet edit={edit} title="Your sports" sub="Home shows open games in these sports first.">
        <SportGrid
          multiple
          aria-label="Your sports"
          selected={draft}
          onToggle={(sport) =>
            setDraft(
              SPORT_KEYS.filter((k) => (k === sport ? !draft.includes(k) : draft.includes(k))),
            )
          }
        />
      </EditSheet>
    </>
  );
}
