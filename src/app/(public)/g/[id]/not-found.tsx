import type { Metadata } from "next";
import { InviteBrand } from "@/components/invite/invite-view";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = { title: "Game not found" };

export default function InviteNotFound() {
  return (
    <div className="iv-gone flex flex-1 flex-col gap-6">
      <InviteBrand />
      <div className="flex flex-1 flex-col justify-center gap-3">
        <h1 className="v1-title">This game is not available</h1>
        <p className="iv-invited">The link may be incomplete, or the game was removed.</p>
      </div>
      <ButtonLink href="/app/games" prefetch={false}>
        Find another game
      </ButtonLink>
    </div>
  );
}
