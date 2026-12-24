import { connection } from "next/server";
import { ClientChrome } from "@/components/booking/client-chrome";
import { hasLiveVenues } from "@/lib/venues/reads";
import "./core-loop.css";
import "./venues.css";
import "./profile.css";
import "./search.css";
import "./account.css";
import "./chat.css";
import "./map.css";
import "./notifications.css";

// The client surface: one centered phone-width column. Screens own their padding
// (tab roots pad, detail screens run flush; see core-loop.css .v1-scroll), and
// ClientChrome adds the tab bar on the tab roots plus the toast lane.
export default async function ClientLayout({ children }: { children: React.ReactNode }) {
  await connection(); // the tabs depend on the database now, not at build time
  // Not awaited: nothing under a layout shows while it waits. A failed check must not take
  // the whole app down with it either: this layout sits above every error screen of the
  // surface. Without an answer the app opens without the Venues tab.
  const showVenues = hasLiveVenues().catch(() => false);
  return (
    <div
      className="mx-auto flex min-h-dvh w-full max-w-md flex-col"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <ClientChrome showVenues={showVenues}>
        <main className="flex-1">{children}</main>
      </ClientChrome>
    </div>
  );
}
