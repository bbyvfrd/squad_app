import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { Poster, POSTER_SIZE } from "@/components/invite/poster";
import { routeId, toApiErrorResponse } from "@/lib/api/http";
import { getGameInvite } from "@/lib/booking/reads";

export const dynamic = "force-dynamic";

// With process.cwd() and literal paths, so that `next build` traces the files into the
// standalone output.
const ASSETS = path.join(process.cwd(), "src/components/invite");
const loadAssets = () =>
  Promise.all([
    readFile(path.join(ASSETS, "fonts/montserrat-600.ttf")),
    readFile(path.join(ASSETS, "fonts/montserrat-800.ttf")),
    readFile(path.join(ASSETS, "mark.png"), "base64"),
  ]);
let assets: ReturnType<typeof loadAssets> | undefined;

// Public: the match poster of an invite link, for link previews.
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const game = await getGameInvite(await routeId(params));
    const [semibold, extrabold, mark] = await (assets ??= loadAssets());
    const image = new ImageResponse(
      <Poster game={game} mark={`data:image/png;base64,${mark}`} now={new Date().toISOString()} />,
      {
        ...POSTER_SIZE,
        fonts: [
          { name: "Montserrat", data: semibold, weight: 600, style: "normal" },
          { name: "Montserrat", data: extrabold, weight: 800, style: "normal" },
        ],
      },
    );
    // Drawn to the end before answering: an ImageResponse that fails halfway would cut the
    // connection instead of answering 500.
    return new Response(await image.arrayBuffer(), {
      headers: {
        "content-type": "image/png",
        // drawing costs far more than the read, so a shared cache answers a busy group chat
        "cache-control": "public, max-age=300, s-maxage=300",
      },
    });
  } catch (err) {
    return toApiErrorResponse(err, req);
  }
}
