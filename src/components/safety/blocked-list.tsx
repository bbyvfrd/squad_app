"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { attemptWrite } from "@/lib/api/client";
import { safetyClient } from "@/lib/safety/client";
import type { BlockedPerson } from "@/lib/safety/types";
import { initials } from "@/lib/ui/initials";

// The people this player blocked, on the account page.
export function BlockedList({ people }: { people: BlockedPerson[] }) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [refreshing, startRefresh] = useTransition();
  const held = busyId !== null || refreshing;

  async function unblock({ id, name }: BlockedPerson) {
    setBusyId(id);
    const { error, refresh } = await attemptWrite(() => safetyClient.unblock(id));
    toast(
      error
        ? { message: error, variant: "error" }
        : { message: `${name} is unblocked`, variant: "success" },
    );
    if (!refresh) return setBusyId(null);
    startRefresh(() => {
      router.refresh();
      setBusyId(null);
    });
  }

  if (people.length === 0) {
    return (
      <p className="ac-note">
        You have not blocked anyone. To block a player, tap their name in a game.
      </p>
    );
  }
  return (
    <ul className="v1-rows ac-blocked">
      {people.map((person) => (
        <li key={person.id} className="v1-conf">
          <span className="v1-req-av" aria-hidden>
            {initials(person.name)}
          </span>
          <div className="v1-req-body">
            <div className="v1-req-name">{person.name}</div>
          </div>
          <Button
            variant="outline"
            size="sm"
            disabled={held}
            aria-label={`Unblock ${person.name}`}
            onClick={() => unblock(person)}
          >
            {busyId === person.id && <span className="v1-spin" aria-hidden />}
            Unblock
          </Button>
        </li>
      ))}
    </ul>
  );
}
