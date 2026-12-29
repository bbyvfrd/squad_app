"use client";

import { longPasswordError } from "@/components/auth/form-error";
import { EditSheet } from "@/components/profile/edit-sheet";
import { Link } from "@/components/ui/link";
import { toast } from "@/components/ui/toast";
import { accountClient } from "@/lib/account/client";
import { PASSWORD_MIN } from "@/lib/auth/schemas";
import { renew } from "@/lib/notifications/device";
import { AccountRow } from "./account-row";
import { PasswordInput } from "./password-input";
import { useAccountForm } from "./use-account-form";

export function PasswordRow({ email }: { email: string }) {
  const form = useAccountForm({ current: "", next: "" });
  const { draft, setDraft } = form;
  const tooLong = longPasswordError(draft.next)?.title;
  const save = () =>
    form.submit(
      () => accountClient.changePassword(draft.current, draft.next),
      "Password not changed",
      () => {
        form.reset();
        renew().catch(() => {}); // only this device still gets notifications
        toast({ message: "Password changed", variant: "success" });
      },
    );
  return (
    <>
      <AccountRow icon="lock" title="Password" value="Change it" onClick={form.show} />
      <EditSheet
        edit={{ ...form, save }}
        title="Change your password"
        sub="Your other devices are signed out."
        action={["Change password", "Changing"]}
        incomplete={!draft.current || draft.next.length < PASSWORD_MIN || !!tooLong}
      >
        {/* tells a password manager whose password this is */}
        <input type="email" autoComplete="username" value={email} readOnly hidden />
        <div>
          <PasswordInput
            name="current-password"
            label="Current password"
            value={draft.current}
            onChange={(current) => setDraft({ ...draft, current })}
            autoComplete="current-password"
          />
          <Link href="/forgot" className="ac-link">
            Forgot password?
          </Link>
        </div>
        <PasswordInput
          name="new-password"
          label="New password"
          hint={`At least ${PASSWORD_MIN} characters.`}
          error={tooLong}
          value={draft.next}
          onChange={(next) => setDraft({ ...draft, next })}
          autoComplete="new-password"
        />
      </EditSheet>
    </>
  );
}
