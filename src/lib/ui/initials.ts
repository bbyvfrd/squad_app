// Two letter initials for the avatar discs.
export const initials = (name: string): string =>
  name
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
