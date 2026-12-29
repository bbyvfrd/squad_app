import Link from "next/link";
import { Icon } from "@/components/ui/icon";

// The one way to become a venue owner (venues spec V2). A launch row, not a selectable
// role: an account is a player or a venue. Opening setup changes nothing by itself.
export function VendorLaunch({ href }: { href: string }) {
  return (
    <Link className="role-vendor" href={href}>
      <span className="rv-ic">
        <Icon name="stadium" size={24} />
      </span>
      <span className="rv-txt">
        <span className="rv-name" style={{ display: "block" }}>
          Own or run a venue?
        </span>
        <span className="rv-sub" style={{ display: "block" }}>
          Set up a venue account and list it
        </span>
      </span>
      <span className="rv-go">
        <Icon name="chevron_right" size={24} />
      </span>
    </Link>
  );
}
