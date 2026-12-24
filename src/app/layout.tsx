import type { Metadata } from "next";
import { karla, materialSymbols, montserrat } from "@/lib/fonts";
import { Providers } from "@/components/providers";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "SQUAD", template: "%s · SQUAD" },
  applicationName: "SQUAD",
  appleWebApp: { title: "SQUAD" }, // the name under the icon on an iPhone
  description: "Find games. Run them. Get noticed.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${montserrat.variable} ${karla.variable} ${materialSymbols.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
