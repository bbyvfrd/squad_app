import { Suspense } from "react";
import { requirePlayer } from "@/lib/auth/guards";

// The guard for /app/*, behind the proxy (src/proxy.ts). It runs beside the page instead of
// before it: a loading.tsx shows nothing while a layout above it waits. So it sends the
// wrong visitor away, and each page keeps its content back by awaiting requirePlayer
// itself. layout.test.tsx checks that every page does.
export default function AppGuardLayout({ children }: { children: React.ReactNode }) {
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
  await requirePlayer();
  return null;
}
