import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page not found" };

// Any address that matches no page. Outside every layout but the root one, so it brings its
// own column. "/" sends each visitor to their own start: Home, the venue side or welcome.
export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center px-s6 py-s10 text-center">
      <p className="font-sans text-[88px] leading-none font-extrabold tracking-tight text-ink tabular-nums">
        404
      </p>
      <h1 className="mt-s4 text-balance font-sans text-[27px] leading-tight font-extrabold tracking-tight text-ink">
        This page is out of bounds
      </h1>
      <p className="mt-s2 max-w-[32ch] text-balance font-body text-[15px] leading-normal text-body">
        Nothing lives at this address. Check it for a typo, or start again from the home screen.
      </p>
      <ButtonLink href="/" className="mt-s6 w-full">
        Go to home
      </ButtonLink>
    </main>
  );
}
