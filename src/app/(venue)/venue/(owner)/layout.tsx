import { redirect } from "next/navigation";
import { getAccountType } from "@/lib/auth/account";
import { getCurrentUser } from "@/lib/auth/session";
import { homeFor } from "@/lib/auth/routing";

// Guard for the owner's pages: venue accounts only. The proxy knows whether someone is
// signed in, not what their account is for. Reads and writes check ownership themselves.
export default async function OwnerLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/signin");
  const type = await getAccountType(user.id);
  if (type === null) redirect("/venue/setup");
  if (type !== "venue") redirect(homeFor(type));
  return <>{children}</>;
}
