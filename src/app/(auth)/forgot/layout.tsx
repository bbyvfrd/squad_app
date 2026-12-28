import type { Metadata } from "next";

// Only for the tab's name: the page runs in the browser and can't give one.
export const metadata: Metadata = { title: "Reset your password" };

export default function ForgotLayout({ children }: { children: React.ReactNode }) {
  return children;
}
