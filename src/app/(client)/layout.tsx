import { ClientChrome } from "@/components/booking/client-chrome";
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
export default function ClientLayout({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="mx-auto flex min-h-dvh w-full max-w-md flex-col"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <ClientChrome>
        <main className="flex-1">{children}</main>
      </ClientChrome>
    </div>
  );
}
