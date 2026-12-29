"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AuButton } from "@/components/auth/auth-button";
import { BackButton } from "@/components/auth/back-button";
import { expectOwner } from "@/components/auth/owner-goes-home";
import { Pager } from "@/components/auth/pager";
import { Banner } from "@/components/booking/banner";
import { V1Box, V1Field } from "@/components/booking/v1-field";
import { Icon } from "@/components/ui/icon";
import { ApiClientError, apiErrorMessage } from "@/lib/api/client";
import { intentPath } from "@/lib/auth/routing";
import { readNext } from "@/lib/auth/use-next";
import { cn } from "@/lib/ui/cn";
import { venuesClient } from "@/lib/venues/client";
import { venueProfileSchema } from "@/lib/venues/schemas";
import { BUSINESS_MAX } from "@/lib/venues/types";

// In screen order: the first invalid one takes the focus.
const MESSAGES = {
  businessName: "Enter your business name",
  contactPhone: "Enter a phone number",
};
type FieldName = keyof typeof MESSAGES;
const FIELDS = Object.keys(MESSAGES) as FieldName[];

const NOT_SAVED = "Your details were not saved. Nothing you entered is lost.";
// No answer from our server, or a 5xx: setup may be done. Repeating it is a success.
const UNCONFIRMED = "We could not confirm it was saved. It is safe to try again.";

// Port of Setup (design/screens/venues/screens-venues-v1.jsx, board 61): the sign-up
// look around the v1 fields. The account becomes a venue only when this is saved, so Back
// undoes an accidental tap on "Own or run a venue?" (venues spec V15).
export function VenueSetupForm() {
  const router = useRouter();
  const [values, setValues] = useState({ businessName: "", contactPhone: "" });
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [banner, setBanner] = useState<{ title: string; msg: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [focus, setFocus] = useState<{ id: string } | null>(null);
  // Set before React re-renders, and released only on failure: a second tap, also during
  // the navigation after success, sends nothing.
  const sent = useRef(false);

  // After the render that shows the error, with the form enabled again.
  useEffect(() => {
    if (focus) document.getElementById(focus.id)?.focus();
  }, [focus]);

  const control = (name: FieldName) => ({
    name,
    value: values[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      setValues((v) => ({ ...v, [name]: e.target.value }));
      setErrors((all) => ({ ...all, [name]: undefined }));
    },
    required: true,
  });

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (sent.current) return;
    setBanner(null);
    const parsed = venueProfileSchema.safeParse(values);
    if (!parsed.success) {
      const invalid = FIELDS.filter((f) => parsed.error.issues.some((i) => i.path[0] === f));
      setErrors(Object.fromEntries(invalid.map((f) => [f, MESSAGES[f]])));
      setFocus({ id: `field-${invalid[0]}` });
      return;
    }

    sent.current = true;
    setBusy(true);
    try {
      await venuesClient.createProfile(parsed.data);
      expectOwner(); // from now on Back leads to "Your venues", not to the choice of sports
      router.replace("/venue/listings/new");
    } catch (err) {
      const answered = err instanceof ApiClientError;
      // chosen on another device meanwhile: setup is not for this account
      if (answered && err.code === "WRONG_ACCOUNT_TYPE") return router.replace("/app");
      // no router.refresh(): offline it would navigate away and lose the input
      sent.current = false;
      setBusy(false);
      setBanner({
        title: apiErrorMessage(err),
        msg: answered && err.status < 500 ? NOT_SAVED : UNCONFIRMED,
      });
      setFocus({ id: "venue-setup-banner" });
    }
  }

  return (
    <form className="vv-setup" onSubmit={onSubmit} noValidate>
      <div className="vv-setup-head">
        <BackButton onClick={() => router.push(intentPath(readNext()))} />
        <Pager active={0} count={2} />
      </div>
      <h1>Set up your venue account</h1>
      <p className="vv-setup-sub">Two details, then you add your first venue.</p>

      {banner && (
        <div id="venue-setup-banner" role="alert" tabIndex={-1} className="v1-alert">
          <Banner tone="error" icon="error" title={banner.title} msg={banner.msg} />
        </div>
      )}
      <fieldset disabled={busy} className={cn("v1-form min-w-0", busy && "is-disabled")}>
        <V1Field name="businessName" label="Business name" required error={errors.businessName}>
          {(aria) => (
            <V1Box icon="storefront" error={errors.businessName}>
              <input
                {...aria}
                {...control("businessName")}
                placeholder="Your business"
                maxLength={BUSINESS_MAX}
                autoComplete="organization"
              />
            </V1Box>
          )}
        </V1Field>
        <V1Field
          name="contactPhone"
          label="Phone"
          required
          hint="We fill it in on your listings. You can change it on each one."
          error={errors.contactPhone}
        >
          {(aria) => (
            <V1Box icon="call" error={errors.contactPhone}>
              <input
                {...aria}
                {...control("contactPhone")}
                type="tel"
                placeholder="+994"
                autoComplete="tel"
              />
            </V1Box>
          )}
        </V1Field>
      </fieldset>

      <div className="min-h-s2 flex-1" />
      <p className="vv-note">
        <Icon name="info" size={20} />
        <span>
          This account manages venues only. To play or organize games, sign up with another email.
        </span>
      </p>
      <AuButton type="submit" busy={busy} trailingArrow={!busy}>
        {busy && <span className="v1-spin" aria-hidden />}
        {busy ? "Saving" : "Continue"}
      </AuButton>
    </form>
  );
}
