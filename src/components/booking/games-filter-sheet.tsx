"use client";

import { useState } from "react";
import { Chip } from "@/components/ui/chip";
import { FilterButton, FilterGroup, FilterSheet } from "@/components/ui/filter-sheet";
import {
  gameCountsPath,
  gamesHref,
  sheetFilters,
  sheetFiltersOn,
  type GameFilterValues,
  type SheetFilterValues,
} from "@/lib/booking/filters";
import { TIME_HOURS } from "@/lib/booking/time";
import { SKILL_LEVELS, TIMES_OF_DAY, type TimeOfDay } from "@/lib/booking/types";
import { SKILL_LABEL } from "@/lib/ui/mappings";

const TIME_LABEL: Record<TimeOfDay, string> = {
  morning: "Morning",
  afternoon: "Afternoon",
  evening: "Evening",
  night: "Night",
};
const clock = (hour: number) => `${String(hour).padStart(2, "0")}:00`;

// Every filter of Games that has no place above the list: the button and its sheet.
export function GamesFilterSheet({ filters }: { filters: GameFilterValues }) {
  const [open, setOpen] = useState(false);
  const [choices, setChoices] = useState<SheetFilterValues>({});
  const { time = [], level = [], spots } = choices;
  const asked = { ...filters, ...sheetFilters(choices) };

  return (
    <>
      <FilterButton
        on={sheetFiltersOn(filters)}
        onClick={() => {
          setChoices(sheetFilters(filters));
          setOpen(true);
        }}
      />
      <FilterSheet
        open={open}
        onClose={() => setOpen(false)}
        onReset={() => setChoices({})}
        href={gamesHref(asked)}
        countPath={gameCountsPath(asked)}
        noun={{ one: "game", many: "games" }}
      >
        <FilterGroup title="Time of day" className="gm-times">
          {TIMES_OF_DAY.map((t) => (
            <Chip
              key={t}
              active={time.includes(t)}
              onClick={() => setChoices({ ...choices, time: toggle(TIMES_OF_DAY, time, t) })}
            >
              <span>{TIME_LABEL[t]}</span>
              <span className="gm-time-hours">
                {clock(TIME_HOURS[t].from)} to {clock(TIME_HOURS[t].to)}
              </span>
            </Chip>
          ))}
        </FilterGroup>
        <FilterGroup title="Skill level" hint="Games for all levels always show.">
          {SKILL_LEVELS.map((l) => (
            <Chip
              key={l}
              active={level.includes(l)}
              onClick={() => setChoices({ ...choices, level: toggle(SKILL_LEVELS, level, l) })}
            >
              {SKILL_LABEL[l]}
            </Chip>
          ))}
        </FilterGroup>
        <FilterGroup title="Spots">
          <Chip
            active={!!spots}
            onClick={() => setChoices({ ...choices, spots: spots ? undefined : true })}
          >
            Has spots left
          </Chip>
        </FilterGroup>
      </FilterSheet>
    </>
  );
}

// `chosen` with `value` put in or taken out, in the order of `all`.
const toggle = <T,>(all: readonly T[], chosen: T[], value: T): T[] =>
  all.filter((v) => (v === value ? !chosen.includes(v) : chosen.includes(v)));
