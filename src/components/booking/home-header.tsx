import { Bell } from "@/components/notifications/bell";
import { firstName } from "@/lib/account/types";

// Port of Header (design/screens/core-loop/screens-home.jsx): the greeting and today in
// Baku. The board's Account button is the Profile tab now, and the bell takes its place.
export function HomeHeader({
  name,
  today,
  unread,
}: {
  name: string;
  today: string;
  unread: number; // notifications
}) {
  const first = firstName(name);
  return (
    <div className="v1-head">
      <div>
        <h1>{first ? `Hi, ${first}` : "Hi"}</h1>
        <p className="hm-sub">{today}</p>
      </div>
      <Bell unread={unread} />
    </div>
  );
}
