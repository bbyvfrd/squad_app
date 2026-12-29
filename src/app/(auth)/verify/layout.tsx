import type { Metadata } from "next";

// Only for the tab's name: the page runs in the browser and can't give one.
export const metadata: Metadata = { title: "Enter the code" };

export default function VerifyLayout({ children }: { children: React.ReactNode }) {
  return children;
}
