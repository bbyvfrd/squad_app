"use client";

import { useEffect, useState } from "react";
import { Switch } from "@/components/ui/choice";
import { Icon } from "@/components/ui/icon";
import { toast } from "@/components/ui/toast";
import { deviceState, renew, turnOff, turnOn, type DeviceState } from "@/lib/notifications/device";

const SUB: Record<Exclude<DeviceState, "unsupported">, string> = {
  on: "You hear about your games even when SQUAD is closed.",
  off: "Hear about your games even when SQUAD is closed.",
  blocked: "Notifications are blocked. Allow them for SQUAD in your browser's settings.",
  install: "First add SQUAD to your Home Screen: tap Share, then Add to Home Screen.",
};

// Turns notifications on and off for the phone or computer in hand. Not there on one that
// can't get them.
export function DeviceRow() {
  const [state, setState] = useState<DeviceState | null>(null); // null until the browser says
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let left = false;
    deviceState()
      .catch(() => "unsupported" as const)
      .then((s) => {
        if (left) return;
        setState(s);
        if (s === "on") renew().catch(() => {}); // the next visit tries again
      });
    return () => {
      left = true;
    };
  }, []);

  async function change(on: boolean) {
    setBusy(true);
    try {
      if (on) setState(await turnOn());
      else {
        await turnOff();
        setState("off");
      }
    } catch {
      toast({ message: "That didn't work. Try again.", variant: "error" });
    }
    setBusy(false);
  }

  if (state === "unsupported") return null;
  return (
    <div className="v1-opt nt-device">
      <span className="v1-opt-ic">
        <Icon name="smartphone" size={20} />
      </span>
      <div className="nt-device-body">
        <div className="v1-opt-title" id="nt-device">
          Notify this device
        </div>
        <p className="v1-row-sub" id="nt-device-sub">
          {SUB[state ?? "off"]}
        </p>
      </div>
      {state !== "blocked" && state !== "install" && (
        <Switch
          label=""
          className="nt-switch"
          aria-labelledby="nt-device"
          aria-describedby="nt-device-sub"
          checked={state === "on"}
          disabled={state === null || busy}
          onChange={(e) => change(e.target.checked)}
        />
      )}
    </div>
  );
}
