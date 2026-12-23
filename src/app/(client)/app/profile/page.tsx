import Link from "next/link";
import { redirect } from "next/navigation";
import { AccountSettings } from "@/components/booking/account-settings";
import { Icon } from "@/components/ui/icon";
import { SkillTag } from "@/components/ui/skill-tag";
import { SportChip } from "@/components/ui/sport-chip";
import { isAuthError } from "@/lib/auth/errors";
import { requireUser } from "@/lib/auth/session";
import { SPORT_KEYS, type SportKey } from "@/lib/booking/types";
import { getProfile } from "@/lib/profile/reads";
import { initials } from "@/lib/ui/initials";
import { sportLabel } from "@/lib/ui/mappings";

export const dynamic = "force-dynamic";

// Not drawn. Only its owner sees this screen: it reads the signed-in user and takes no id.
export default async function ProfilePage() {
  const { name, email, city, levels, stats } = await ownProfile();

  return (
    <div className="v1-scroll">
      <div className="v1-head">
        <h1>Profile</h1>
      </div>

      <div className="pf-card pf-who">
        <span className="pf-av" aria-hidden>
          {initials(name)}
        </span>
        <div>
          <p className="pf-name">{name}</p>
          <p className="pf-line">{email}</p>
          <p className="pf-line pf-city">
            <Icon name="location_on" size={16} />
            {city?.name ?? "City not set"}
          </p>
        </div>
      </div>

      <SectionHead title="Your games" />
      <dl className="pf-stats">
        <div className="pf-card pf-stat">
          <dt>Played</dt>
          <dd>{stats.played}</dd>
        </div>
        <div className="pf-card pf-stat">
          <dt>Hosted</dt>
          <dd>{stats.hosted}</dd>
        </div>
        {stats.mostPlayed && (
          <div className="pf-card pf-stat is-wide">
            <dt>Most played</dt>
            <dd>
              {sportLabel(stats.mostPlayed)}
              <Chip sport={stats.mostPlayed} />
            </dd>
          </div>
        )}
      </dl>
      <Link href="/app/my-games?role=playing&when=past" className="v1-opt">
        <span className="v1-opt-ic">
          <Icon name="event" size={20} />
        </span>
        <span className="v1-opt-title">Past games</span>
        <Icon name="chevron_right" size={20} className="v1-row-go" />
      </Link>

      <SectionHead title="Your levels" id="levels" />
      <ul className="pf-card pf-levels" aria-labelledby="levels">
        {SPORT_KEYS.map((sport) => {
          const level = levels[sport];
          return (
            <li key={sport} className="pf-level">
              <Chip sport={sport} />
              <span className="pf-level-name">{sportLabel(sport)}</span>
              {level ? <SkillTag level={level} /> : <span className="pf-level-none">Not set</span>}
            </li>
          );
        })}
      </ul>

      <SectionHead title="Settings" />
      <div className="v1-rows">
        <AccountSettings />
      </div>
    </div>
  );
}

async function ownProfile() {
  try {
    return await getProfile(await requireUser());
  } catch (err) {
    // the guard layout's answer to a venue account: this page renders alongside it
    if (isAuthError(err) && err.code === "WRONG_ACCOUNT_TYPE") redirect("/venue");
    throw err;
  }
}

function SectionHead({ title, id }: { title: string; id?: string }) {
  return (
    <div className="hm-sec">
      <h2 className="hm-sec-title" id={id}>
        {title}
      </h2>
    </div>
  );
}

// Decorative: the sport is named next to it.
function Chip({ sport }: { sport: SportKey }) {
  return (
    <span aria-hidden>
      <SportChip sport={sport} />
    </span>
  );
}
