"use client";

import { useState, type CSSProperties } from "react";
import { Icon } from "@/components/ui/icon";
import { AuField } from "./auth-field";

// Bare reveal control sitting in AuField's trailing `.au-input-icon` slot.
const revealBtnStyle: CSSProperties = {
  display: "flex",
  background: "none",
  border: "none",
  padding: 0,
  cursor: "pointer",
  color: "inherit",
};

// The password of the sign-in, sign-up and reset screens, with its eye.
export function PasswordField({
  label = "Password",
  value,
  onChange,
  autoComplete,
  invalid,
  hint,
}: {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: "current-password" | "new-password";
  invalid?: boolean;
  hint?: string;
}) {
  const [shown, setShown] = useState(false);
  return (
    <AuField
      label={label}
      icon="lock"
      type={shown ? "text" : "password"}
      value={value}
      onChange={onChange}
      autoComplete={autoComplete}
      invalid={invalid}
      hint={hint}
      trailing={
        <button
          type="button"
          className="au-reveal"
          style={revealBtnStyle}
          aria-label={shown ? "Hide password" : "Show password"}
          aria-pressed={shown}
          onClick={() => setShown((s) => !s)}
        >
          <Icon name="visibility" size={20} fill={shown} />
        </button>
      }
    />
  );
}
