"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { V1Box, V1Field } from "@/components/booking/v1-field";
import { EditSheet } from "@/components/profile/edit-sheet";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { accountClient } from "@/lib/account/client";
import { AccountRow } from "./account-row";
import { PasswordInput } from "./password-input";
import { useAccountForm } from "./use-account-form";

const EMPTY = { email: "", password: "", code: "" };

// The sign-in email. The new address gets a code first, so nobody can lose their account to
// a typing mistake.
export function EmailRow({ email }: { email: string }) {
  const router = useRouter();
  const form = useAccountForm(EMPTY);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const { draft, setDraft } = form;

  function close() {
    form.close();
    if (!form.busy) setSentTo(null);
  }

  function save() {
    if (sentTo === null) {
      const address = draft.email.trim();
      return form.submit(
        () => accountClient.startEmailChange(address, draft.password),
        "No code sent",
        () => {
          setSentTo(address);
          form.show(); // also if it was closed meanwhile
        },
      );
    }
    return form.submit(
      () => accountClient.finishEmailChange(sentTo, draft.code),
      "Email not changed",
      () => {
        form.reset();
        setSentTo(null);
        toast({ message: "Email changed", variant: "success" });
        router.refresh();
      },
    );
  }

  return (
    <>
      <AccountRow icon="mail" title="Email" value={email} onClick={form.show} />
      {sentTo === null ? (
        <EditSheet
          key="address"
          edit={{ ...form, close, save }}
          title="Change your email"
          sub={`You sign in with ${email} now.`}
          action={["Send code", "Sending"]}
          incomplete={!draft.email.trim() || !draft.password}
        >
          <V1Field
            name="email"
            label="New email"
            hint="We send it a code, to make sure it is yours."
            required
          >
            {(aria) => (
              <V1Box icon="mail">
                <input
                  {...aria}
                  name="email"
                  type="email"
                  value={draft.email}
                  onChange={(e) => setDraft({ ...draft, email: e.target.value })}
                  placeholder="you@email.com"
                  autoComplete="email"
                  required
                />
              </V1Box>
            )}
          </V1Field>
          <PasswordInput
            name="password"
            label="Your password"
            value={draft.password}
            onChange={(password) => setDraft({ ...draft, password })}
            autoComplete="current-password"
          />
        </EditSheet>
      ) : (
        <EditSheet
          key="code"
          edit={{ ...form, close, save }}
          title="Enter the code"
          sub={`We sent it to ${sentTo}. It works for one hour.`}
          action={["Change email", "Changing"]}
          incomplete={draft.code.length < 6}
        >
          <V1Field name="code" label="Six-digit code" required>
            {(aria) => (
              <V1Box>
                <input
                  {...aria}
                  ref={focusOnce}
                  className="ac-code"
                  name="code"
                  inputMode="numeric"
                  value={draft.code}
                  onChange={(e) =>
                    setDraft({ ...draft, code: e.target.value.replace(/\D/g, "").slice(0, 6) })
                  }
                  autoComplete="one-time-code"
                  required
                />
              </V1Box>
            )}
          </V1Field>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              form.setFailure(null);
              setDraft({ ...draft, code: "" });
              setSentTo(null);
            }}
          >
            No code? Check the address
          </Button>
        </EditSheet>
      )}
    </>
  );
}

// The step before it took the focus with it.
function focusOnce(input: HTMLInputElement | null) {
  input?.focus();
}
