"use client";

import { useState } from "react";
import { V1Box, V1Field } from "@/components/booking/v1-field";
import { Icon } from "@/components/ui/icon";
import { IconButton } from "@/components/ui/icon-button";
import { CityField } from "@/components/venues/city-field";
import { PERSON_NAME_MAX } from "@/lib/auth/schemas";
import { profileClient } from "@/lib/profile/client";
import { profileChangeSchema } from "@/lib/profile/schemas";
import type { Profile } from "@/lib/profile/types";
import type { City } from "@/lib/venues/types";
import { EditSheet, useEdit } from "./edit-sheet";
import { PictureEdit } from "./picture-edit";

// Who the player is, and the sheets to change their picture, name and city. The email can't be changed.
export function DetailsCard({
  picture,
  name,
  email,
  city,
  cities,
}: {
  picture: Pick<Profile, "picture" | "avatar" | "hasPhoto">;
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
    // the city comes from a list
    setNameError(draft.name.trim() ? "Use a shorter or simpler name" : "Enter your name");
    document.getElementById("field-name")?.focus();
  }

  return (
    <>
      <div className="pf-card pf-who">
        <PictureEdit {...picture} />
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
                maxLength={PERSON_NAME_MAX}
                required
              />
            </V1Box>
          )}
        </V1Field>
        <CityField
          cities={cities}
          value={draft.city}
          onChange={(key) => setDraft({ ...draft, city: key })}
        />
      </EditSheet>
    </>
  );
}
