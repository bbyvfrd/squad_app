import type { Metadata } from "next";
import { AccountSettings } from "@/components/booking/account-settings";
import { ReturnHere } from "@/components/booking/list-return";
import { SectionHead } from "@/components/booking/section-head";
import { DetailsCard } from "@/components/profile/details-card";
import { LevelRow } from "@/components/profile/level-row";
import { SportsRow } from "@/components/profile/sports-row";
import { Icon } from "@/components/ui/icon";
import { Link } from "@/components/ui/link";
import { SportGlyph } from "@/components/ui/sport-chip";
import { requirePlayer } from "@/lib/auth/guards";
import { SPORT_KEYS } from "@/lib/booking/types";
import { getProfile } from "@/lib/profile/reads";
import { sportLabel } from "@/lib/ui/mappings";
import { listCities } from "@/lib/venues/reads";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Profile" };

// Not drawn. Only its owner sees this screen: it reads the signed-in user and takes no id.
export default async function ProfilePage() {
  const user = await requirePlayer();
  const [{ picture, avatar, hasPhoto, name, email, city, sports, levels, stats }, cities] =
    await Promise.all([getProfile(user), listCities()]);

  return (
    <div className="v1-scroll">
      <div className="v1-head">
        <h1>Profile</h1>
      </div>

      <DetailsCard
        picture={{ picture, avatar, hasPhoto }}
        name={name}
        email={email}
        city={city}
        cities={cities}
      />
      <div className="mt-2.5">
        <SportsRow sports={sports} />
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
              <SportGlyph sport={stats.mostPlayed} size={24} className="pf-sport" />
            </dd>
          </div>
        )}
      </dl>
      <ReturnHere>
        <Link href="/app/my-games?role=playing&when=past" className="v1-opt">
          <span className="v1-opt-ic">
            <Icon name="event" size={20} />
          </span>
          <span className="v1-opt-title">Past games</span>
          <Icon name="chevron_right" size={20} className="v1-row-go" />
        </Link>
      </ReturnHere>

      <SectionHead title="Your levels" id="levels" />
      <ul className="pf-card pf-levels" aria-labelledby="levels">
        {SPORT_KEYS.map((sport) => (
          <LevelRow key={sport} sport={sport} level={levels[sport]} />
        ))}
      </ul>

      <SectionHead title="Settings" />
      <div className="v1-rows">
        <AccountSettings side="/app" />
      </div>
    </div>
  );
}
