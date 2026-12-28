import type { Metadata } from "next";

// Only for the tab's name: the page runs in the browser and can't give one.
export const metadata: Metadata = { title: "How will you use SQUAD?" };

export default function IntentLayout({ children }: { children: React.ReactNode }) {
  return children;
}
