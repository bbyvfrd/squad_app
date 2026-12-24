"use client";

import NextLink, { useLinkStatus } from "next/link";

// next/link for everything a player or an owner taps. It keeps the pressed look
// (globals.css section 18) until the next screen or its placeholder shows, for the times
// that takes a moment: a filter changes the same screen, which has no placeholder, and on a
// slow connection the placeholder may not have been fetched yet.
export function Link({ children, ...rest }: React.ComponentProps<typeof NextLink>) {
  return (
    <NextLink {...rest}>
      {children}
      <Pending />
    </NextLink>
  );
}

function Pending() {
  return useLinkStatus().pending ? <span hidden data-pending /> : null;
}
