"use client";

import { useEffect, useId, useRef } from "react";
import { Icon } from "@/components/ui/icon";
import type { IconName } from "@/lib/ui/icon-names";
import { cn } from "@/lib/ui/cn";

type AuFieldProps = {
  label: string;
  icon?: IconName;
  type?: React.HTMLInputTypeAttribute;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  autoComplete?: string;
  maxLength?: number;
  /** the form was refused because of this field */
  invalid?: boolean;
  /** what is expected, said before anything goes wrong */
  hint?: string;
  /** trailing control (e.g. the password reveal button) */
  trailing?: React.ReactNode;
};

// Light-variant field from the handoff `Field`. The static mockup faked the input
// with a caret <span>; here it's a real <input>, and the design's `.is-focus`
// becomes a genuine `:focus-within` ring (defined in (auth)/auth.css).
// Leading-icon size: design IconMail/IconUser/IconLock are 21px → nearest Icon size 20.
export function AuField({
  label,
  icon,
  type = "text",
  value,
  onChange,
  placeholder,
  autoComplete,
  maxLength,
  invalid = false,
  hint,
  trailing,
}: AuFieldProps) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);

  // These screens come as ready HTML, so a browser can fill in a saved password, or someone can
  // type, before React runs. React keeps that on screen but doesn't know of it, and the next
  // render would wipe it. So take it over once.
  useEffect(() => {
    const early = input.current?.value;
    if (early && early !== value) onChange(early);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only what was there at the start
  }, []);

  return (
    <div className="au-field-light">
      <label className="au-field-label" htmlFor={id}>
        {label}
      </label>
      <div className={cn("au-input-row", invalid && "is-error")}>
        {icon && (
          <span className="au-input-icon">
            <Icon name={icon} size={20} />
          </span>
        )}
        <input
          ref={input}
          id={id}
          type={type}
          value={value}
          placeholder={placeholder}
          autoComplete={autoComplete}
          maxLength={maxLength}
          aria-invalid={invalid || undefined}
          aria-describedby={hint && `${id}-hint`}
          onChange={(e) => onChange(e.target.value)}
        />
        {trailing && <span className={cn("au-input-icon")}>{trailing}</span>}
      </div>
      {hint && (
        <p className="au-field-hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
    </div>
  );
}
