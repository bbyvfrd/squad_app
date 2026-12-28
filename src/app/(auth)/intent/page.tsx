"use client";

import { useRouter } from "next/navigation";
import { type CSSProperties, useState } from "react";
import { AuButton } from "@/components/auth/auth-button";
import { AuthScreen } from "@/components/auth/auth-screen";
import { BackButton } from "@/components/auth/back-button";
import { AvatarChip, IntentChip, ChipGroup } from "@/components/auth/intent-chip";
import { newPage, useLeave } from "@/components/auth/use-leave";
import { usePickedSports } from "@/components/auth/onboarding/picked-sports";
import { VendorLaunch } from "@/components/auth/vendor-launch";
import { Alert } from "@/components/ui/alert";
import { ApiClientError } from "@/lib/api/client";
import { afterIntent, withNext } from "@/lib/auth/routing";
import { readNext, useNext } from "@/lib/auth/use-next";
import { SPORT_KEYS, type SportKey } from "@/lib/booking/types";
import { AVATAR_SETS, type AvatarKey } from "@/lib/profile/avatars";
import { profileClient } from "@/lib/profile/client";
import { sportIcon, sportLabel } from "@/lib/ui/mappings";

// Intent / personalization (artboard 08). Ports `B_Intent`: back affordance + a bare "Skip"
// pill, a title with the terracotta spike on "SQUAD?", the sports, the venue launch row and
// a Continue CTA. The phone-frame wrapper is dropped; the `(auth)` layout owns the centered
// mobile column.
//
// The sports are saved on the profile (invite link and sports spec) and can be changed there.
// So is the avatar (profile pictures spec), which is not on the artboard: it is asked here, as
// the app must not guess from a name whether to draw a man or a woman.
// The design's other two groups ("What you're here for", "Your pace") are left out: nothing in
// the app would use the answers. The step never blocks anyone: Skip saves nothing, and works
// when saving fails.

// From the prototype's `titleStyle()`, overridden to fontSize 29 per `B_Intent`.
const titleStyle: CSSProperties = {
  margin: 0,
  marginBottom: 5,
  fontFamily: "var(--font-sans)",
  fontWeight: 800,
  fontSize: 29,
  lineHeight: 1.04,
  letterSpacing: "-0.02em",
  color: "var(--steel-700)",
};

// The single terracotta word — the one accent spike on this surface.
const terra: CSSProperties = { color: "var(--terra-500)" };

const subStyle: CSSProperties = {
  margin: "0 0 20px",
  fontFamily: "var(--font-body)",
  fontSize: 14,
  color: "var(--steel-500)",
};

export default function IntentPage() {
  const router = useRouter();
  const next = useNext();
  // starts with the sports picked in the introduction, until a chip is tapped here
  const carried = usePickedSports();
  const [changed, setChanged] = useState<SportKey[] | null>(null);
  const picked = changed ?? carried;
  const [avatar, setAvatar] = useState<AvatarKey | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // the game of an invite link, or Home
  const [leaving, open] = useLeave(newPage.open);
  const leave = () => open(afterIntent(readNext()));

  async function submit() {
    if (picked.length === 0 && !avatar) return leave(); // nothing to save
    setError(null);
    setSaving(true);
    try {
      await profileClient.update({
        ...(picked.length > 0 && { sports: picked }),
        ...(avatar && { avatar }),
      });
      leave();
    } catch (e) {
      const refused = e instanceof ApiClientError && e.status < 500;
      setError(refused ? e.message : "Your choices were not saved. Try again, or skip for now.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AuthScreen padding="62px 24px 28px">
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 18,
        }}
      >
        <BackButton onClick={() => router.push(withNext("/signup", next))} />
        <button type="button" className="chip-skip" onClick={leave}>
          Skip
        </button>
      </div>

      <div className="au-eyebrow" style={{ color: "var(--steel-500)", marginBottom: 10 }}>
        You&apos;re in
      </div>
      <h1 style={titleStyle}>
        How will you use <span style={terra}>SQUAD?</span>
      </h1>
      <p style={subStyle}>
        Pick your sports to see their games first. You can change them, or add a photo, in your
        profile.
      </p>

      <ChipGroup label="Sports">
        {SPORT_KEYS.map((sport) => (
          <IntentChip
            key={sport}
            label={sportLabel(sport)}
            icon={sportIcon(sport)}
            on={picked.includes(sport)}
            onToggle={() =>
              setChanged(
                picked.includes(sport) ? picked.filter((s) => s !== sport) : [...picked, sport],
              )
            }
          />
        ))}
      </ChipGroup>

      <ChipGroup label="Your avatar">
        <AvatarChip label="Man" from={AVATAR_SETS.men} picked={avatar} onPick={setAvatar} />
        <AvatarChip label="Woman" from={AVATAR_SETS.women} picked={avatar} onPick={setAvatar} />
      </ChipGroup>

      <div style={{ flex: 1, minHeight: 10 }} />

      <div style={{ marginBottom: 14 }}>
        <VendorLaunch href={withNext("/venue/setup", next)} />
      </div>

      {error && (
        <Alert variant="error" title="Not saved" className="au-alert">
          {error}
        </Alert>
      )}

      <AuButton trailingArrow onClick={submit} disabled={saving || leaving}>
        Continue
      </AuButton>
    </AuthScreen>
  );
}
