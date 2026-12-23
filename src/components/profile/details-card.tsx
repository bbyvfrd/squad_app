"use client";

import { useState } from "react";
import { V1Box, V1Field } from "@/components/booking/v1-field";
import { Icon } from "@/components/ui/icon";
import { IconButton } from "@/components/ui/icon-button";
import { profileClient } from "@/lib/profile/client";
import { profileChangeSchema } from "@/lib/profile/schemas";
import { cn } from "@/lib/ui/cn";
import { initials } from "@/lib/ui/initials";
import type { City } from "@/lib/venues/types";
import { EditSheet, useEdit } from "./edit-sheet";

// Who the player is, and the sheet to change their name and city. The email can't be changed.
export function DetailsCard({
  name,
  email,
  city,
  cities,
}: {
  name: string;
  email: string;
  city: City | null;
  cities: City[];
}) {
  const edit = useEdit({
    saved: { name, city: city?.key ?? "" },
    // Both, always: after a lost answer the page can't tell what is saved already.
    write: (draft) => profileClient.update({ ...draft, name: draft.name.trim() }),
    done: "Details saved",
  });
  const { shown, draft, setDraft } = edit;
  const [nameError, setNameError] = useState<string>();

  function submit() {
    if (profileChangeSchema.safeParse(draft).success) return void edit.save();
    setNameError("Enter your name"); // the city comes from a list
    document.getElementById("field-name")?.focus();
  }

  return (
    <>
      <div className="pf-card pf-who">
        <span className="pf-av" aria-hidden>
          {initials(shown.name)}
        </span>
        <div>
          <p className="pf-name">{shown.name}</p>
          <p className="pf-line">{email}</p>
          <p className="pf-line pf-city">
            <Icon name="location_on" size={16} />
            {cities.find((c) => c.key === shown.city)?.name ?? "City not set"}
          </p>
        </div>
        <IconButton
          icon="edit"
          label="Edit your details"
          className="pf-edit"
          aria-haspopup="dialog"
          onClick={() => {
            setNameError(undefined);
            edit.show();
          }}
        />
      </div>
      <EditSheet edit={edit} title="Your details" onSubmit={submit}>
        <V1Field
          name="name"
          label="Name"
          required
          hint="Organizers and players see this name."
          error={nameError}
        >
          {(aria) => (
            <V1Box icon="person" error={nameError}>
              <input
                {...aria}
                name="name"
                value={draft.name}
                onChange={(e) => {
                  setDraft({ ...draft, name: e.target.value });
                  setNameError(undefined);
                }}
                autoComplete="name"
                required
              />
            </V1Box>
          )}
        </V1Field>
        <V1Field name="city" label="City">
          {(aria) => (
            <V1Box icon="location_city">
              <select
                {...aria}
                name="city"
                className={cn(!draft.city && "is-unset")}
                value={draft.city}
                onChange={(e) => setDraft({ ...draft, city: e.target.value })}
              >
                <option value="">Not set</option>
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
      </EditSheet>
    </>
  );
}
