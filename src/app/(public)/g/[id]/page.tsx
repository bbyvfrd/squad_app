import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { InviteView } from "@/components/invite/invite-view";
import { POSTER_SIZE } from "@/components/invite/poster";
import { getAccountType } from "@/lib/auth/account";
import { isAuthError } from "@/lib/auth/errors";
import { getCurrentUser } from "@/lib/auth/session";
import type { AccountType } from "@/lib/auth/types";
import { isBookingError } from "@/lib/booking/errors";
import { invitePath, inviteSummary } from "@/lib/booking/invite";
import { getGameInvite } from "@/lib/booking/reads";
import { idSchema } from "@/lib/booking/schemas";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

// The metadata and the page of one request share one read. This route has no loading.tsx on
// purpose: a placeholder would send the 200 before a missing game can answer 404.
const readInvite = cache(async (id: string) => {
  if (!idSchema.safeParse(id).success) notFound();
  return getGameInvite(id).catch((e: unknown) => {
    if (isBookingError(e) && e.code === "NOT_FOUND") notFound();
    throw e;
  });
});

// A chat app needs the poster's full address. The host is the one it asked: this server
// serves the poster there too.
async function origin(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost";
  return `${h.get("x-forwarded-proto") ?? "http"}://${host}`;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const game = await readInvite(id);
  const title = game.status === "cancelled" ? `Cancelled: ${game.title}` : game.title;
  const description = inviteSummary(game, new Date().toISOString());
  const base = await origin();
  const poster = { url: `${base}${invitePath(id)}/poster`, ...POSTER_SIZE, type: "image/png" };
  return {
    title: { absolute: `${title} · SQUAD` },
    description,
    // for the people it is sent to, not for search engines
    robots: { index: false, follow: false },
    openGraph: {
      type: "website",
      siteName: "SQUAD",
      title,
      description,
      url: `${base}${invitePath(id)}`,
      images: [{ ...poster, alt: `${title}. ${description}` }],
    },
    twitter: { card: "summary_large_image", title, description, images: [poster.url] },
  };
}

// Where an invite link leads. A player goes on to the game itself; anyone else sees what
// getGameInvite lets a stranger see. Opening a link never settles an undecided account.
export default async function InvitePage({ params }: Props) {
  const { id } = await params;
  const [game, session] = await Promise.all([readInvite(id), getCurrentUser()]);
  let user = session;
  let type: AccountType | null = null;
  try {
    if (user) type = await getAccountType(user.id);
  } catch (err) {
    if (!isAuthError(err)) throw err;
    user = null; // the account was deleted, so this is a visitor
  }
  if (type === "player") redirect(`/app/games/${game.id}`);
  return (
    <InviteView
      game={game}
      viewer={!user ? "visitor" : type === "venue" ? "venue" : "undecided"}
      now={new Date().toISOString()}
    />
  );
}
