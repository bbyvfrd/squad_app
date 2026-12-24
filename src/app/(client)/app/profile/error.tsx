"use client";

import { AccountSettings } from "@/components/booking/account-settings";
import { GamesLoadError } from "@/components/booking/games-load-error";

// The settings need no profile, and this is a player's only way to sign out.
export default function ProfileError({ retry }: { retry: () => void }) {
  return (
    <div className="v1-scroll">
      <div className="v1-head">
        <h1>Profile</h1>
      </div>
      <GamesLoadError title="Your profile didn't load" retry={retry} />
      <div className="v1-rows mt-s5">
        <AccountSettings side="/app" />
      </div>
    </div>
  );
}
