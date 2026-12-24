import "../(client)/core-loop.css";
import "./public.css";

// Pages anyone can open, signed in or not: the client surface's column without its tabs.
export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="mx-auto flex min-h-dvh w-full max-w-md flex-col"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <main className="flex min-w-0 flex-1 flex-col wrap-anywhere">{children}</main>
    </div>
  );
}
