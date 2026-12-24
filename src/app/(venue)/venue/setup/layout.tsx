import { Suspense } from "react";
import { requireUndecided } from "@/lib/auth/guards";
import "../../../(auth)/auth.css"; // setup has the sign-up look

// The guard for setup, beside the page and not before it, as in (client)/app/layout.tsx.
export default function SetupLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Suspense>
        <Guard />
      </Suspense>
      {children}
    </>
  );
}

async function Guard() {
  await requireUndecided();
  return null;
}
