import { Suspense } from "react";
import { requireOwner } from "@/lib/auth/guards";

// The guard for the owner's pages, beside the page and not before it, as in
// (client)/app/layout.tsx. Each page keeps its content back by awaiting requireOwner
// itself. ../layouts.test.tsx checks that every page does.
export default function OwnerLayout({ children }: { children: React.ReactNode }) {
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
  await requireOwner();
  return null;
}
