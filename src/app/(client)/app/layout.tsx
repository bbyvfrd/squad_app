import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { ensureClientProfile } from "@/lib/auth/bootstrap";
import { isAuthError } from "@/lib/auth/errors";

// Server-component guard for /app/*. The proxy (src/proxy.ts) is the primary gate;
// this is defense-in-depth AND the single place the client-surface marker is lazily
// created, which also makes an undecided account a player — never in a GET probe (no side-effecting reads). user.id comes from the
// verified session, never request input (spec §5, §8).
export default async function AppGuardLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/signin");
  try {
    await ensureClientProfile(user.id);
  } catch (err) {
    if (isAuthError(err) && err.code === "WRONG_ACCOUNT_TYPE") redirect("/venue");
    throw err;
  }
  return <>{children}</>;
}
