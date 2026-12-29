import type { Metadata } from "next";
import { DeleteRow } from "@/components/account/delete-row";
import { EmailRow } from "@/components/account/email-row";
import { PasswordRow } from "@/components/account/password-row";
import { PageTopbar } from "@/components/booking/page-topbar";
import { SectionHead } from "@/components/booking/section-head";
import { requireOwner } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "Account and security" };
export const dynamic = "force-dynamic";

// Not drawn (account safety spec). Opened from the Account sheet.
export default async function OwnerAccountPage() {
  const user = await requireOwner();
  return (
    <div className="v1-scroll">
      <PageTopbar title="Account and security" backHref="/venue" />
      <SectionHead title="Sign-in" />
      <div className="v1-rows">
        <EmailRow email={user.email} />
        <PasswordRow email={user.email} />
      </div>
      <SectionHead title="Your account" />
      <DeleteRow type="venue" />
    </div>
  );
}
