"use client";

import { useRef } from "react";
import { V1Box } from "@/components/booking/v1-field";
import { Icon } from "@/components/ui/icon";
import { SEARCH_MAX } from "@/lib/search/text";

// The search box over a list. useTypedSearch makes everything but the words.
export function SearchBox({
  label,
  placeholder,
  autoFocus,
  text,
  onType,
  onSubmit,
  onClear,
}: {
  label: string;
  placeholder: string;
  autoFocus?: boolean;
  text: string;
  onType: (text: string) => void;
  onSubmit: () => void;
  onClear: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <form
      role="search"
      className="vv-search"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      <V1Box icon="search">
        <input
          ref={input}
          type="text"
          aria-label={label}
          placeholder={placeholder}
          autoComplete="off"
          autoFocus={autoFocus}
          enterKeyHint="search"
          maxLength={SEARCH_MAX}
          value={text}
          onChange={(e) => onType(e.target.value)}
        />
        {text && (
          <button
            type="button"
            className="vv-clear"
            aria-label="Clear"
            onClick={() => {
              onClear();
              input.current?.focus(); // the button goes away
            }}
          >
            <Icon name="close" size={20} />
          </button>
        )}
      </V1Box>
    </form>
  );
}
