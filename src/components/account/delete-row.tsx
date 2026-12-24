"use client";

import { useRouter } from "next/navigation";
import { EditSheet } from "@/components/profile/edit-sheet";
import { accountClient } from "@/lib/account/client";
import type { AccountType } from "@/lib/auth/types";
import { AccountRow } from "./account-row";
import { PasswordInput } from "./password-input";
import { useAccountForm } from "./use-account-form";

// What lib/account/delete.ts does, in the person's words.
const WHAT_HAPPENS: Record<AccountType, string[]> = {
  player: [
    "Upcoming games you organize are cancelled.",
    "You leave the games you have a spot in, and your requests are cancelled.",
    "Past games stay for the other players, without your name.",
    "Your name, email, city, sports and levels are deleted.",
  ],
  venue: [
    "Your venues are taken down.",
    "Games already planned there keep the venue's name and address.",
    "Your business name, phone and email are deleted.",
  ],
};

export function DeleteRow({ type }: { type: AccountType }) {
  const router = useRouter();
  const form = useAccountForm({ password: "" });
  const save = () =>
    form.submit(
      () => accountClient.deleteAccount(form.draft.password),
      "Account not deleted",
      () => {
        router.replace("/welcome"); // Back can't return to it
        router.refresh(); // drops the signed-in screens kept in memory
      },
    );
  return (
    <>
      <AccountRow icon="delete" title="Delete account" danger onClick={form.show} />
      <EditSheet
        edit={{ ...form, save }}
        title="Delete your account?"
        sub="This cannot be undone."
        action={["Delete account", "Deleting"]}
        danger
        incomplete={!form.draft.password}
      >
        <ul className="ac-list">
          {WHAT_HAPPENS[type].map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        <PasswordInput
          name="password"
          label="Your password"
          value={form.draft.password}
          onChange={(password) => form.setDraft({ password })}
          autoComplete="current-password"
        />
      </EditSheet>
    </>
  );
}
