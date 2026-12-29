import type { Metadata } from "next";
import { DeleteRow } from "@/components/account/delete-row";
import { EmailRow } from "@/components/account/email-row";
import { PasswordRow } from "@/components/account/password-row";
import { PageTopbar } from "@/components/booking/page-topbar";
import { SectionHead } from "@/components/booking/section-head";
import { BlockedList } from "@/components/safety/blocked-list";
import { requirePlayer } from "@/lib/auth/guards";
import { listBlocked } from "@/lib/safety/writes";

export const metadata: Metadata = { title: "Account and security" };
export const dynamic = "force-dynamic";

// Not drawn (account safety spec). Opened from Profile's settings.
export default async function AccountPage() {
  const user = await requirePlayer();
  const blocked = await listBlocked(user.id);
  return (
    <div className="v1-scroll">
      <PageTopbar title="Account and security" backHref="/app/profile" />
      <SectionHead title="Sign-in" />
      <div className="v1-rows">
        <EmailRow email={user.email} />
        <PasswordRow email={user.email} />
      </div>
      <SectionHead title="Blocked players" />
      <BlockedList people={blocked} />
      <SectionHead title="Your account" />
      <DeleteRow type="player" />
    </div>
  );
}
