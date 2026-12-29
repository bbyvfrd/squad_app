"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Banner } from "@/components/booking/banner";
import { ConfirmSheet } from "@/components/booking/confirm-sheet";
import { PageTopbar } from "@/components/booking/page-topbar";
import { SportGrid, V1Box, V1Field } from "@/components/booking/v1-field";
import { SpotField } from "@/components/map/spot-field";
import { AddressSearch } from "@/components/places/address-search";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Segmented } from "@/components/ui/segmented";
import { toast } from "@/components/ui/toast";
import { ApiClientError, apiErrorMessage, newIdempotencyKey } from "@/lib/api/client";
import type { SportKey } from "@/lib/booking/types";
import type { Point } from "@/lib/map/point";
import type { GooglePlace } from "@/lib/places/types";
import { cn } from "@/lib/ui/cn";
import { goBack } from "@/lib/ui/go-back";
import { venuesClient } from "@/lib/venues/client";
import { formatPhone } from "@/lib/venues/format";
import { venueSchema, type VenueInput } from "@/lib/venues/schemas";
import {
  ADDRESS_MAX,
  DESCRIPTION_MAX,
  NAME_MAX,
  PRICE_MAX,
  type CityOnMap,
  type PriceUnit,
  type VenueDetail,
} from "@/lib/venues/types";
import { CityField } from "./city-field";
import { PhotoField } from "./photo-field";
import { VenueView } from "./venue-view";

// In screen order: the first invalid one takes the focus.
const MESSAGES = {
  name: "Name your venue",
  sports: "Choose at least one sport",
  city: "Choose a city",
  address: "Enter the address",
  phone: "Enter a phone number",
  price: "Enter a whole number, or leave it empty",
  description: "Shorten the description", // not reachable by typing: the box stops at the limit
};
type FieldName = keyof typeof MESSAGES;
const FIELDS = Object.keys(MESSAGES) as FieldName[];
type Errors = Partial<Record<FieldName, string>>;

const NOT_SAVED = "Your venue was not saved. Nothing you entered is lost.";
// No answer from our server, or a 5xx: the venue may have been saved. The retry is safe:
// a create reuses its key, an edit saves the same listing again.
const UNCONFIRMED = "We could not confirm it was saved. It is safe to try again.";
const PHOTO_NOT_SAVED = "Your venue is saved, but not its photo. It is safe to try again.";
const NOT_REMOVED = "Your venue was not removed.";
const REMOVAL_UNCONFIRMED = "We could not confirm it was removed. It is safe to try again.";

const PRICE_UNIT_OPTIONS: { value: PriceUnit; label: string }[] = [
  { value: "hour", label: "Per hour" },
  { value: "visit", label: "Per visit" },
];

const FORM_TITLE = "listing-form-title";
const PREVIEW_TITLE = "listing-preview-title";
const BANNER = "listing-banner";

// What the boxes hold. The price is text until it is checked.
type Values = {
  name: string;
  sports: SportKey[];
  city: string;
  address: string;
  point: Point | null;
  googlePlace: GooglePlace | null;
  phone: string;
  amount: string;
  unit: PriceUnit;
  description: string;
};

const initialValues = (phone: string, venue?: VenueDetail): Values => ({
  name: venue?.name ?? "",
  sports: venue?.sports ?? [],
  city: venue?.city.key ?? "",
  address: venue?.address ?? "",
  point: venue?.point ?? null,
  googlePlace: venue?.googlePlace ?? null,
  phone: formatPhone(phone),
  amount: venue?.price ? String(venue.price.amount) : "",
  unit: venue?.price?.unit ?? "hour",
  description: venue?.description ?? "",
});

function check({ amount, unit, ...rest }: Values): { input?: VenueInput; errors: Errors } {
  const digits = amount.trim();
  const whole = /^\d+$/.test(digits);
  const parsed = venueSchema.safeParse({
    ...rest,
    price: digits ? { amount: whole ? Number(digits) : NaN, unit } : null,
  });
  if (parsed.success) return { input: parsed.data, errors: {} };
  const errors: Errors = {};
  for (const { path } of parsed.error.issues) {
    const name = path[0] as FieldName;
    errors[name] =
      name === "price" && whole ? `Enter 1 to ${PRICE_MAX}, or leave it empty` : MESSAGES[name];
  }
  return { errors };
}

// Port of ListingForm and the preview of VenuePage (design/screens/venues/
// screens-venues-v1.jsx, boards 63 to 65). Both views live here, so the preview shows what
// is in the form, saved or not, and Edit returns to it as it was.
export function ListingForm({
  cities,
  phone,
  venue,
  initialView = "form",
}: {
  cities: CityOnMap[];
  phone: string;
  venue?: VenueDetail; // the listing to edit
  initialView?: "form" | "preview";
}) {
  const router = useRouter();
  const [initial] = useState(() => initialValues(phone, venue));
  const [values, setValues] = useState(initial);
  // The photo to show, and the file while it is not saved yet.
  const savedPhoto = venue?.photo?.page ?? null;
  const [photo, setPhoto] = useState<{ url: string | null; file?: Blob }>({ url: savedPhoto });
  const [readingPhoto, setReadingPhoto] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [view, setView] = useState(initialView);
  // false until the form was shown: Back in a preview opened from the list leads there
  const [formSeen, setFormSeen] = useState(initialView === "form");
  const [banner, setBanner] = useState<{ title: string; msg: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState(false); // the sheet is open
  const [focus, setFocus] = useState<{ id: string; top?: boolean } | null>(null);
  // Set before React re-renders, and released only on failure: a second tap, also during
  // the navigation after success, sends nothing.
  const sent = useRef(false);
  // One per mounted form, reused by every retry: if the server saved the venue and the
  // answer got lost, the retry returns that venue.
  const idempotencyKey = useRef<string | null>(null);
  // Every version a create was tried with, to notice a replay of an older one.
  const tried = useRef(new Set<string>());
  // Sticks once an attempt may have saved: a later refusal answers for that retry only.
  const uncertain = useRef(false);

  // Set once a photo was sent: the server may have it even if the answer got lost.
  const photoTried = useRef(false);

  useEffect(() => {
    const { url, file } = photo;
    if (url && file) return () => URL.revokeObjectURL(url);
  }, [photo]);

  // After the render that shows the target, with the form enabled again.
  useEffect(() => {
    if (!focus) return;
    if (focus.top) window.scrollTo(0, 0);
    const target = document.getElementById(focus.id);
    const control = target?.matches("[role=group]") ? target.querySelector("button") : target;
    control?.focus({ preventScroll: focus.top });
  }, [focus]);

  const set = (change: Partial<Values>, name: FieldName) => {
    setValues((v) => ({ ...v, ...change }));
    setErrors((e) => ({ ...e, [name]: undefined }));
  };

  // The checked input, or null after showing what is wrong.
  function validate(): VenueInput | null {
    const { input, errors: found } = check(values);
    setErrors(found);
    const first = FIELDS.find((f) => found[f]);
    if (first) setFocus({ id: `field-${first}` });
    return input ?? null;
  }

  function show(next: "form" | "preview") {
    setBanner(null);
    setView(next);
    if (next === "form") setFormSeen(true);
    setFocus({ id: next === "form" ? FORM_TITLE : PREVIEW_TITLE, top: true });
  }

  // A preview opened from the form gets its own place in the history, so that the phone's Back
  // returns to the form too and doesn't leave with everything that was typed.
  const previewing = useRef(false);
  const showForm = useEffectEvent(() => {
    if (!previewing.current) return;
    previewing.current = false;
    if (view === "preview") show("form");
  });
  useEffect(() => {
    const onBack = () => showForm();
    window.addEventListener("popstate", onBack);
    return () => window.removeEventListener("popstate", onBack);
  }, []);
  function preview() {
    previewing.current = true;
    window.history.pushState(null, "");
    show("preview");
  }
  function backToForm() {
    if (previewing.current) void goBack();
    else show("form");
  }

  async function leave(message: string) {
    if (previewing.current) {
      previewing.current = false;
      await goBack(); // to the form's place, which the list takes
    }
    toast({ message, variant: "success" });
    // the list takes this screen's place in history, so Back does not return to a filled
    // form, and the refresh drops the cached list
    router.replace("/venue");
    router.refresh();
  }

  async function create(input: VenueInput): Promise<string> {
    idempotencyKey.current ??= newIdempotencyKey();
    tried.current.add(JSON.stringify(input));
    const { id, replayed } = await venuesClient.create(input, idempotencyKey.current);
    // An earlier try had saved it after all. If the form changed since, save that too.
    if (replayed && tried.current.size > 1) await venuesClient.update(id, input);
    return id;
  }

  // After the listing itself, because a photo needs a venue to belong to.
  async function savePhoto(id: string) {
    if (photo.file) {
      photoTried.current = true;
      await venuesClient.setPhoto(id, photo.file);
    } else if (!photo.url && (savedPhoto || photoTried.current)) {
      await venuesClient.removePhoto(id);
    }
  }

  async function save() {
    if (sent.current || readingPhoto) return;
    setBanner(null);
    const input = validate();
    if (!input) return;

    sent.current = true;
    setBusy(true);
    let listed = false;
    try {
      const id = venue?.id ?? (await create(input));
      if (venue) await venuesClient.update(id, input);
      listed = true;
      await savePhoto(id);
      await leave(venue ? "Changes saved" : "Venue published");
    } catch (err) {
      if (listed) return fail(err, PHOTO_NOT_SAVED);
      const refused = err instanceof ApiClientError && err.status < 500;
      uncertain.current ||= !refused;
      fail(err, uncertain.current ? UNCONFIRMED : NOT_SAVED);
    }
  }

  async function removeVenue() {
    if (!venue || sent.current) return;
    sent.current = true;
    setBanner(null);
    try {
      await venuesClient.remove(venue.id).catch((err: unknown) => {
        // already gone: an earlier try whose answer got lost, or another device
        if (!(err instanceof ApiClientError && err.code === "NOT_FOUND")) throw err;
      });
      await leave("Venue removed");
    } catch (err) {
      setRemoving(false);
      const refused = err instanceof ApiClientError && err.status < 500;
      fail(err, refused ? NOT_REMOVED : REMOVAL_UNCONFIRMED);
    }
  }

  function fail(err: unknown, msg: string) {
    // no router.refresh(): offline it would navigate away and lose the input
    sent.current = false;
    setBusy(false);
    setBanner({ title: apiErrorMessage(err), msg });
    setFocus({ id: BANNER });
  }

  const cityCenter = cities.find((c) => c.key === values.city)?.center ?? null;
  const alert = banner && (
    <div id={BANNER} role="alert" tabIndex={-1} className="v1-alert">
      <Banner tone="error" icon="error" title={banner.title} msg={banner.msg} />
    </div>
  );
  if (view === "preview") {
    const changed =
      !venue || photo.url !== savedPhoto || JSON.stringify(values) !== JSON.stringify(initial);
    // opened only with valid fields, and they can't change while it shows
    const input = changed ? check(values).input : undefined;
    const city = cities.find((c) => c.key === input?.city);
    const { url } = photo;
    const shown =
      input && city
        ? {
            ...input,
            id: venue?.id ?? "",
            city,
            photo: url ? { card: url, page: url } : null,
            updatedAt: null,
          }
        : venue;
    if (shown) {
      const edit = (
        <Button variant="outline" disabled={busy} onClick={backToForm}>
          Edit
        </Button>
      );
      return (
        <VenueView
          venue={shown}
          preview
          titleId={PREVIEW_TITLE}
          backHref={formSeen ? undefined : "/venue"}
          onBack={() => !busy && backToForm()}
          actions={
            <>
              {alert}
              {changed ? (
                <div className="vv-two">
                  {edit}
                  <SaveButton editing={!!venue} busy={busy} onClick={save} />
                </div>
              ) : (
                edit
              )}
            </>
          }
        />
      );
    }
  }

  return (
    <div className="v1-scroll">
      <PageTopbar
        title={venue ? "Edit venue" : "Add venue"}
        titleId={FORM_TITLE}
        backHref="/venue"
      />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
        noValidate
      >
        {alert}
        <fieldset disabled={busy} className={cn("v1-form min-w-0", busy && "is-disabled")}>
          <AddressSearch
            near={cityCenter}
            onFound={({ name, address, city, point, googlePlace }) => {
              setValues((v) => ({
                ...v,
                name: v.name.trim() ? v.name : name.slice(0, NAME_MAX).trim(),
                // a place without a street has only its name to go by
                address: (address ?? name).slice(0, ADDRESS_MAX).trim(),
                city: city ?? v.city,
                point,
                googlePlace,
              }));
              setErrors((e) => ({ ...e, name: undefined, address: undefined, city: undefined }));
            }}
          />

          <V1Field name="name" label="Name" required error={errors.name}>
            {(aria) => (
              <V1Box error={errors.name}>
                <input
                  {...aria}
                  name="name"
                  value={values.name}
                  onChange={(e) => set({ name: e.target.value }, "name")}
                  placeholder="As players know it"
                  maxLength={NAME_MAX}
                  autoComplete="off"
                  required
                />
              </V1Box>
            )}
          </V1Field>

          <V1Field
            name="sports"
            label="Sports"
            required
            group
            hint="Choose every sport people can play here."
            error={errors.sports}
          >
            {({ "aria-describedby": describedBy, ...aria }) => (
              <SportGrid
                {...aria}
                multiple
                describedBy={describedBy}
                selected={values.sports}
                onToggle={(k) => {
                  const { sports } = values;
                  const next = sports.includes(k) ? sports.filter((s) => s !== k) : [...sports, k];
                  set({ sports: next }, "sports");
                }}
              />
            )}
          </V1Field>

          <CityField
            cities={cities}
            value={values.city}
            onChange={(city) => set({ city }, "city")}
            required
            error={errors.city}
          />

          <V1Field
            name="address"
            label="Address"
            required
            hint="Street, number and area."
            error={errors.address}
          >
            {(aria) => (
              <V1Box icon="location_on" error={errors.address}>
                <input
                  {...aria}
                  name="address"
                  value={values.address}
                  onChange={(e) => set({ address: e.target.value }, "address")}
                  placeholder="Where is it"
                  maxLength={ADDRESS_MAX}
                  autoComplete="off"
                  required
                />
              </V1Box>
            )}
          </V1Field>

          <SpotField
            value={values.point}
            onChange={(point) =>
              setValues(({ googlePlace, ...v }) => ({
                ...v,
                point,
                // the owner's own spot now, or no spot at all
                googlePlace: point && googlePlace && { ...googlePlace, ownSpot: true },
              }))
            }
            near={cityCenter}
            hint="Players see your venue on the map and get directions to it."
          />

          <V1Field
            name="phone"
            label="Phone"
            required
            hint="Players see this number and call it."
            error={errors.phone}
          >
            {(aria) => (
              <V1Box icon="call" error={errors.phone}>
                <input
                  {...aria}
                  name="phone"
                  type="tel"
                  value={values.phone}
                  onChange={(e) => set({ phone: e.target.value }, "phone")}
                  placeholder="+994"
                  autoComplete="tel"
                  required
                />
              </V1Box>
            )}
          </V1Field>

          <V1Field
            name="price"
            label="Price from"
            group
            hint="Your lowest price. Players check the exact price with you."
            error={errors.price}
          >
            {({ "aria-labelledby": labelledBy, ...aria }) => (
              <div className="vv-price-row" role="group" aria-labelledby={labelledBy}>
                <V1Box error={errors.price}>
                  <input
                    {...aria}
                    name="price"
                    aria-label="Price in manat"
                    inputMode="numeric"
                    value={values.amount}
                    onChange={(e) => set({ amount: e.target.value }, "price")}
                    placeholder="0"
                    autoComplete="off"
                  />
                  <span className="vv-unit" aria-hidden>
                    ₼
                  </span>
                </V1Box>
                <Segmented
                  label="Price unit"
                  className="vv-price-unit"
                  options={PRICE_UNIT_OPTIONS}
                  value={values.unit}
                  onChange={(unit) => setValues((v) => ({ ...v, unit }))}
                />
              </div>
            )}
          </V1Field>

          <V1Field
            name="description"
            label="Description"
            count={`${values.description.length} / ${DESCRIPTION_MAX}`}
            error={errors.description}
          >
            {(aria) => (
              <V1Box area error={errors.description}>
                <textarea
                  {...aria}
                  name="description"
                  rows={4}
                  value={values.description}
                  onChange={(e) => set({ description: e.target.value }, "description")}
                  placeholder="Surface, changing rooms, parking, how to get in"
                  maxLength={DESCRIPTION_MAX}
                />
              </V1Box>
            )}
          </V1Field>

          <PhotoField
            url={photo.url}
            reading={readingPhoto}
            onReading={setReadingPhoto}
            onChange={(file) =>
              setPhoto(file ? { url: URL.createObjectURL(file), file } : { url: null })
            }
          />
        </fieldset>

        <div className="vv-formfoot">
          <SaveButton editing={!!venue} busy={busy} type="submit" disabled={readingPhoto} />
          <Button
            variant="outline"
            disabled={busy || readingPhoto}
            onClick={() => {
              if (validate()) preview();
            }}
          >
            <Icon name="visibility" size={20} />
            Preview
          </Button>
          {venue && (
            <Button
              variant="ghost"
              className="vv-remove"
              disabled={busy}
              onClick={() => setRemoving(true)}
            >
              <Icon name="delete" size={20} />
              Remove venue
            </Button>
          )}
        </div>
      </form>
      {venue && (
        <ConfirmSheet
          kind="removeVenue"
          subject={venue.name}
          open={removing}
          onClose={() => setRemoving(false)}
          onConfirm={removeVenue}
        />
      )}
    </div>
  );
}

// aria-disabled, so it keeps the primary look and the focus while busy. select-none: a
// double tap must not select the label.
function SaveButton({
  editing,
  busy,
  ...rest
}: { editing: boolean; busy: boolean } & Pick<
  React.ComponentProps<typeof Button>,
  "type" | "onClick" | "disabled"
>) {
  const [idle, active] = editing ? ["Save changes", "Saving"] : ["Publish venue", "Publishing"];
  return (
    <Button
      {...rest}
      className="select-none aria-disabled:cursor-progress"
      aria-disabled={busy || undefined}
    >
      {busy && <span className="v1-spin" aria-hidden />}
      {busy ? active : idle}
    </Button>
  );
}
