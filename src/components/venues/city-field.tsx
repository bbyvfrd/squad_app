// src/components/venues/city-field.tsx
import { V1Box, V1Field } from "@/components/booking/v1-field";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/ui/cn";
import type { City } from "@/lib/venues/types";

// A city from the fixed list, in the forms. A required one starts on a line that can't be
// chosen; an optional one can go back to "Not set".
export function CityField({
  cities,
  value,
  onChange,
  required,
  hint,
  error,
}: {
  cities: City[];
  value: string; // a city key, or "" for none
  onChange: (city: string) => void;
  required?: boolean;
  hint?: string;
  error?: string;
}) {
  return (
    <V1Field name="city" label="City" required={required} hint={hint} error={error}>
      {(aria) => (
        <V1Box icon="location_city" error={error}>
          <select
            {...aria}
            name="city"
            className={cn(!value && "is-unset")}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            required={required}
          >
            <option value="" disabled={required}>
              {required ? "Choose a city" : "Not set"}
            </option>
            {cities.map((c) => (
              <option key={c.key} value={c.key}>
                {c.name}
              </option>
            ))}
          </select>
          <Icon name="expand_more" size={20} className="v1-input-ic" />
        </V1Box>
      )}
    </V1Field>
  );
}
