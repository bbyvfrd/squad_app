// src/components/invite/poster.tsx
// The match poster: the picture a chat app shows for an invite link. Drawn by next/og, which
// knows inline styles and flexbox only, so the colors are the SQUAD tokens written out.
// It carries what stays true about a game. A chat app keeps the picture, so a spot count or a
// player's name has no place on it.
import { formatDayLong, formatTimeRange } from "@/lib/booking/time";
import type { GameInvite, SportKey } from "@/lib/booking/types";
import { placeLine } from "@/lib/booking/view";
import { SKILL_LABEL, sportLabel } from "@/lib/ui/mappings";
import { POSTER_GLYPHS } from "./poster-glyphs";

export const POSTER_SIZE = { width: 1200, height: 630 };

const JET = "#13222c"; // --steel-700
const LINEN = "#f5f2e9"; // --linen-100
const TERRA = "#ee4721"; // --terra-500

// The sport's tile colors (globals.css .sqapp-sport-glyph, light): oklch(0.9 0.07 hue) and
// oklch(0.4 0.13 hue).
const TINT: Record<SportKey, { bg: string; fg: string }> = {
  football: { bg: "#beecc6", fg: "#005a1c" },
  basketball: { bg: "#ffd3b2", fg: "#792d00" },
  tennis: { bg: "#e0e3ad", fg: "#4d4c00" },
  volleyball: { bg: "#bfe1ff", fg: "#02468b" },
  padel: { bg: "#a7edec", fg: "#005b5d" },
  running: { bg: "#ffcded", fg: "#72235d" },
  gym: { bg: "#ddd7ff", fg: "#493687" },
  swimming: { bg: "#aaeafe", fg: "#005477" },
};

// What the poster's fonts can draw: Latin with Azerbaijani, Cyrillic, common punctuation. For
// anything else, an emoji for one, the renderer would download a font or a picture.
const DRAWN =
  /[^\u0020-\u007e\u00a0-\u024f\u0259\u0400-\u045f\u2013\u2014\u2018\u2019\u201c\u201d\u2022\u2026\u20bc]/gu;
export const drawable = (text: string): string =>
  text.normalize("NFC").replace(DRAWN, "").replace(/\s+/g, " ").trim();

const titleSize = (title: string) => (title.length <= 20 ? 92 : title.length <= 42 ? 72 : 56);

export function Poster({ game, mark, now }: { game: GameInvite; mark: string; now: string }) {
  const { bg, fg } = TINT[game.sport];
  const title = drawable(game.title) || sportLabel(game.sport);
  const place = drawable(placeLine(game) ?? "");
  const cancelled = game.status === "cancelled";
  const level = game.skillLevel ? SKILL_LABEL[game.skillLevel] : "All levels";
  const clamp = (lines: number) => ({
    display: "block",
    lineClamp: lines,
    overflow: "hidden",
    wordBreak: "break-word" as const,
  });

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        background: JET,
        color: LINEN,
        fontFamily: "Montserrat",
        fontWeight: 600,
      }}
    >
      <div
        style={{
          width: 800,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 48px 56px 64px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={mark} width={90} height={50} alt="" />
          <span style={{ fontSize: 34, fontWeight: 800, letterSpacing: 1 }}>SQUAD</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <span style={{ fontSize: 26, letterSpacing: 5, textTransform: "uppercase", color: bg }}>
            {cancelled ? "Cancelled" : `${sportLabel(game.sport)} · ${level}`}
          </span>
          <div
            style={{
              ...clamp(3),
              fontSize: titleSize(title),
              fontWeight: 800,
              lineHeight: 1.05,
              letterSpacing: -2,
            }}
          >
            {title}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 10, fontSize: 32 }}>
          <span>
            {`${formatDayLong(game.startsAt, now)}, ${formatTimeRange(game.startsAt, game.endsAt)}`}
          </span>
          {place && <div style={{ ...clamp(1), opacity: 0.75, fontSize: 28 }}>{place}</div>}
        </div>
      </div>

      <div
        style={{
          width: 400,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: bg,
          borderLeft: `12px solid ${TERRA}`,
          // the renderer fails on a style that is undefined
          ...(cancelled && { filter: "grayscale(1)" }),
        }}
      >
        <svg width={280} height={280} viewBox="0 0 960 960">
          <path d={POSTER_GLYPHS[game.sport]} fill={fg} />
        </svg>
      </div>
    </div>
  );
}
