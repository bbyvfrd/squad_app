import { cn } from "@/lib/ui/cn";

// Someone's picture: their photo, or a SQUAD avatar. Decorative, because their name is always
// next to it. The caller's class sizes it; the round shape is .sqapp-avatar in globals.css.
export function Avatar({ picture, className }: { picture: string; className?: string }) {
  return (
    <span className={cn("sqapp-avatar", className)} aria-hidden>
      {/* next/image would fetch a photo without the session, and it is already the right size */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={picture} alt="" decoding="async" draggable={false} />
    </span>
  );
}
