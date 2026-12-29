import { V1Field } from "@/components/booking/v1-field";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/ui/cn";
import { AMENITY_UI } from "@/lib/ui/mappings";
import { AMENITY_KEYS, type AmenityKey } from "@/lib/venues/types";

// What a venue has, on its page.
export function AmenityList({ amenities }: { amenities: AmenityKey[] }) {
  return (
    <ul className="vv-amenities">
      {amenities.map((key) => (
        <li key={key} className="vv-amenity">
          <Icon name={AMENITY_UI[key].icon} size={24} />
          {AMENITY_UI[key].label}
        </li>
      ))}
    </ul>
  );
}

// The same as tiles to tick, in its owner's form.
export function AmenityField({
  value,
  onChange,
}: {
  value: AmenityKey[];
  onChange: (value: AmenityKey[]) => void;
}) {
  return (
    <V1Field name="amenities" label="Amenities" group hint="Choose what your venue has.">
      {(aria) => (
        <div className="vv-amenities is-choice" role="group" {...aria}>
          {AMENITY_KEYS.map((key) => {
            const on = value.includes(key);
            return (
              <button
                key={key}
                type="button"
                className={cn("vv-amenity", on && "is-sel")}
                aria-pressed={on}
                onClick={() => onChange(on ? value.filter((k) => k !== key) : [...value, key])}
              >
                <Icon name={AMENITY_UI[key].icon} size={24} />
                {AMENITY_UI[key].label}
                {on && (
                  <span className="vv-tick">
                    <Icon name="check" size={16} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </V1Field>
  );
}
