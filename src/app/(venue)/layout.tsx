import { Toaster } from "@/components/ui/toast";
import "../(client)/core-loop.css";
import "../(client)/venues.css";
import "../(client)/account.css";
import "../(client)/map.css";

// The venue surface: the same phone-width column as the client's, without tabs. Screens
// own their padding and their top bar.
export default function VenueLayout({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="mx-auto flex min-h-dvh w-full max-w-md flex-col"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <main className="flex flex-1 flex-col">{children}</main>
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[70] mx-auto max-w-md">
        <Toaster />
      </div>
    </div>
  );
}
