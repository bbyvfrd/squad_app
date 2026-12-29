"use client";

import { useState } from "react";
import { V1Box, V1Field } from "@/components/booking/v1-field";
import { Icon } from "@/components/ui/icon";

// A password in the v1 look, with the eye that shows it.
export function PasswordInput({
  name,
  label,
  hint,
  error,
  value,
  onChange,
  autoComplete,
}: {
  name: string;
  label: string;
  hint?: string;
  error?: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: "current-password" | "new-password";
}) {
  const [shown, setShown] = useState(false);
  return (
    <V1Field name={name} label={label} hint={hint} error={error} required>
      {(aria) => (
        <V1Box icon="lock" error={error}>
          <input
            {...aria}
            name={name}
            type={shown ? "text" : "password"}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            autoComplete={autoComplete}
            required
          />
          <button
            type="button"
            className="ac-eye"
            aria-label={`${shown ? "Hide" : "Show"} ${label.toLowerCase()}`}
            aria-pressed={shown}
            onClick={() => setShown((s) => !s)}
          >
            <Icon name="visibility" size={20} fill={shown} />
          </button>
        </V1Box>
      )}
    </V1Field>
  );
}
