import { FilterLink } from "@/components/ui/filter-scope";
import { formatDayHeading, formatWeekday } from "@/lib/booking/time";
import type { GameCounts } from "@/lib/booking/types";
import { cn } from "@/lib/ui/cn";

// The next 14 days over the Games list. A day without games is faded, but still a link.
export function DaySlider({
  days,
  chosen,
  now,
  hrefFor,
}: {
  days: GameCounts["days"];
  chosen?: string;
  now: string; // the server's render time, ISO 8601
  hrefFor: (day?: string) => string; // the list on that day, its other filters kept
}) {
  return (
    <nav className="gm-days" aria-label="Filter by day">
      {days.map(({ date, count }, i) => {
        const current = date === chosen;
        return (
          <FilterLink
            key={date}
            href={hrefFor(current ? undefined : date)} // again = all days
            className={cn("gm-day", current && "is-active", count === 0 && "is-faded")}
            aria-current={current ? "page" : undefined}
            aria-label={`${formatDayHeading(date, now)}${count === 0 ? ", no games" : ""}`}
          >
            <span className="gm-day-name">{i === 0 ? "Today" : formatWeekday(date)}</span>
            <span className="gm-day-n">{Number(date.slice(8))}</span>
          </FilterLink>
        );
      })}
    </nav>
  );
}
