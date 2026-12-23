import type { CSSProperties } from "react";
import { cn } from "@/lib/ui/cn";

// One value on a scale. The browser's own slider, so touch and the keyboard come with it.
export function Range({
  label,
  value,
  valueText,
  min,
  max,
  step,
  disabled,
  onChange,
  className,
}: {
  label: string;
  value: number;
  valueText: string; // the value in words, for a screen reader
  min: number;
  max: number;
  step: number;
  disabled?: boolean;
  onChange: (value: number) => void;
  className?: string;
}) {
  return (
    <input
      type="range"
      className={cn("sq-range", className)}
      style={{ "--at": (value - min) / (max - min) } as CSSProperties}
      aria-label={label}
      aria-valuetext={valueText}
      min={min}
      max={max}
      step={step}
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(Number(e.target.value))}
    />
  );
}
