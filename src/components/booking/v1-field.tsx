// src/components/booking/v1-field.tsx
// Form parts in the ported v1 look, shared by Create game and the venue forms.
import { Icon } from "@/components/ui/icon";
import { SportChip } from "@/components/ui/sport-chip";
import { SPORT_KEYS, type SportKey } from "@/lib/booking/types";
import { cn } from "@/lib/ui/cn";
import type { IconName } from "@/lib/ui/icon-names";
import { sportLabel } from "@/lib/ui/mappings";

type Control = {
  id: string;
  "aria-labelledby"?: string;
  "aria-invalid"?: true;
  "aria-describedby"?: string;
};

// Field (components/ui/field.tsx) in the v1 look: the same ids and aria wiring. A
// `group` is several buttons, so its label names it instead of pointing at one input.
export function V1Field({
  name,
  label,
  required,
  group,
  hint,
  count,
  error,
  children,
}: {
  name: string;
  label: string;
  required?: boolean;
  group?: boolean;
  hint?: string; // help under the input; an error takes its place
  count?: string; // "12 / 1000", next to the label
  error?: string;
  children: (control: Control) => React.ReactNode;
}) {
  const id = `field-${name}`;
  const errorId = error ? `${id}-error` : undefined;
  const hintId = hint && !error ? `${id}-hint` : undefined;
  const LabelTag = group ? "div" : "label";
  const labelled = (
    <LabelTag
      className="v1-label"
      id={group ? `${id}-label` : undefined}
      htmlFor={group ? undefined : id}
    >
      {label}
      {required ? (
        <>
          <span className="req" aria-hidden>
            *
          </span>
          {/* an input says it with `required`; a group of buttons has no such state */}
          {group && <span className="sr-only"> required</span>}
        </>
      ) : (
        <>
          {" "}
          <span className="opt">· Optional</span>
        </>
      )}
    </LabelTag>
  );
  return (
    <div className="v1-field">
      {count ? (
        <div className="vv-labelrow">
          {labelled}
          <span className="v1-hint">{count}</span>
        </div>
      ) : (
        labelled
      )}
      {children({
        id,
        "aria-labelledby": group ? `${id}-label` : undefined,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": errorId ?? hintId,
      })}
      {error && (
        <div className="v1-hint is-error" id={errorId}>
          <Icon name="error" size={16} />
          {error}
        </div>
      )}
      {hintId && (
        <div className="v1-hint" id={hintId}>
          {hint}
        </div>
      )}
    </div>
  );
}

export function V1Box({
  icon,
  area,
  error,
  children,
}: {
  icon?: IconName;
  area?: boolean;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("v1-input", area && "is-area", error && "is-error")}>
      {icon && <Icon name={icon} size={20} className="v1-input-ic" />}
      {children}
    </div>
  );
}

// The eight sports as tiles. The caller decides what a tap means: replace the choice, or
// with `multiple` add to it, which also ticks the chosen tiles.
export function SportGrid({
  selected,
  onToggle,
  multiple,
  describedBy,
  ...control
}: {
  selected: readonly SportKey[];
  onToggle: (sport: SportKey) => void;
  multiple?: boolean;
  describedBy?: string; // on each tile: an error moves the focus to one
} & Partial<Omit<Control, "aria-describedby">>) {
  return (
    <div className="v1-sportgrid" role="group" {...control}>
      {SPORT_KEYS.map((k) => {
        const on = selected.includes(k);
        return (
          <button
            key={k}
            type="button"
            className={cn("v1-sporttile", on && "is-sel")}
            aria-pressed={on}
            aria-label={sportLabel(k)}
            aria-describedby={describedBy}
            onClick={() => onToggle(k)}
          >
            {multiple && on && (
              <span className="vv-tick">
                <Icon name="check" size={16} />
              </span>
            )}
            <SportChip sport={k} className="v1-sporttile-ic" />
            <span className="v1-sporttile-nm">{sportLabel(k)}</span>
          </button>
        );
      })}
    </div>
  );
}
