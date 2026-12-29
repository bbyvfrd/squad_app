import localFont from "next/font/local";

// No italic faces: the design has no italics, and each one is downloaded by every page.
export const montserrat = localFont({
  src: [
    {
      path: "../styles/squad/fonts/Montserrat-VariableFont_wght.woff2",
      weight: "100 900",
      style: "normal",
    },
  ],
  variable: "--font-montserrat",
  display: "swap",
});

export const karla = localFont({
  src: [
    {
      path: "../styles/squad/fonts/Karla-VariableFont_wght.woff2",
      weight: "200 800",
      style: "normal",
    },
  ],
  variable: "--font-karla",
  display: "swap",
});

export const materialSymbols = localFont({
  src: [
    {
      path: "../styles/squad/fonts/material-symbols-subset.woff2",
      weight: "100 700",
      style: "normal",
    },
  ],
  variable: "--font-icons",
  display: "block", // hide raw ligature text rather than flash it
  adjustFontFallback: false, // metric fallback is meaningless for glyphs
  preload: true,
});
