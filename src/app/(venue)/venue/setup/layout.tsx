import { redirect } from "next/navigation";
import { getAccountType } from "@/lib/auth/account";
import { getCurrentUser } from "@/lib/auth/session";
import { homeFor } from "@/lib/auth/routing";
import "../../../(auth)/auth.css"; // setup has the sign-up look

// Setup is only for an account that has not chosen yet. Opening it changes nothing: the
// account becomes a venue when setup is saved, so Back undoes an accidental tap.
export default async function SetupLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/signin");
  const type = await getAccountType(user.id);
  if (type !== null) redirect(homeFor(type));
  return <>{children}</>;
}
