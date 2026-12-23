import { Link } from "@/components/ui/link";
import { SegmentLinks } from "@/components/ui/segmented";
import { myGamesQuerySchema } from "@/lib/booking/schemas";

export type MyGamesQuery = {
  role: "hosting" | "playing";
  when: "upcoming" | "past";
};

// An unknown or repeated value (not a string) falls back to the default.
export function parseMyGamesQuery(role: unknown, when: unknown): MyGamesQuery {
  const { shape } = myGamesQuerySchema;
  return {
    role: shape.role.safeParse(role).data ?? "hosting",
    when: shape.when.safeParse(when).data ?? "upcoming",
  };
}

const href = (q: MyGamesQuery) => `/app/my-games?${new URLSearchParams(q)}`;

// Port of Seg and SubTabs (design/screens/core-loop/screens-mygames.jsx). Both choices
// live in the URL, so they are links, and each keeps the other choice.
export function MyGamesTabs({ role, when }: MyGamesQuery) {
  return (
    <>
      <SegmentLinks
        label="Hosting or playing"
        value={role}
        options={[
          { value: "hosting", label: "Hosting", href: href({ role: "hosting", when }) },
          { value: "playing", label: "Playing", href: href({ role: "playing", when }) },
        ]}
      />
      <nav className="v1-subtabs" aria-label="Upcoming or past">
        {(["upcoming", "past"] as const).map((w) => (
          <Link
            key={w}
            href={href({ role, when: w })}
            aria-current={w === when ? "page" : undefined}
            className={w === when ? "v1-subtab is-active" : "v1-subtab"}
          >
            {w === "upcoming" ? "Upcoming" : "Past"}
          </Link>
        ))}
      </nav>
    </>
  );
}
