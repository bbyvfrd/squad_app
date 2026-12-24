// src/lib/notifications/device.ts
// Notifications on this phone or computer: whether it can get them, and turning them on and
// off. Browser only. public/sw.js shows what arrives.
import { notificationsClient } from "./client";
import type { SubscriptionBody } from "./schemas";

export type DeviceState =
  | "on"
  | "off"
  | "blocked" // the person said no in the browser, and only they can undo it there
  | "install" // an iPhone gets them only once the app is on the Home Screen
  | "unsupported";

const SCOPE = "/";

// An iPad says it is a Mac, but no Mac has a touch screen.
const isApplePhone = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

const currentSubscription = async () =>
  (await navigator.serviceWorker?.getRegistration(SCOPE))?.pushManager?.getSubscription() ?? null;

export async function deviceState(): Promise<DeviceState> {
  if (!("serviceWorker" in navigator && "PushManager" in window && "Notification" in window)) {
    return isApplePhone() ? "install" : "unsupported";
  }
  if (Notification.permission === "denied") return "blocked";
  if (Notification.permission !== "granted") return "off";
  return (await currentSubscription()) ? "on" : "off";
}

// Call it straight from a tap: browsers ask for permission only then.
export async function turnOn(): Promise<DeviceState> {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return permission === "denied" ? "blocked" : "off";
  await navigator.serviceWorker.register("/sw.js", { scope: SCOPE, updateViaCache: "none" });
  const { pushManager } = await navigator.serviceWorker.ready;
  // one left from another key would make subscribe() fail
  await (await pushManager.getSubscription())?.unsubscribe();
  const subscription = await pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: await notificationsClient.pushKey(),
  });
  try {
    await save(subscription);
  } catch (err) {
    await subscription.unsubscribe(); // or the switch would say on for a phone we can't reach
    throw err;
  }
  return "on";
}

// Also for sign out, so the next person on this phone doesn't read the last one's.
export async function turnOff(): Promise<void> {
  await (await currentSubscription())?.unsubscribe();
}

// Sends the subscription again: whoever is signed in now gets this phone, and a copy the
// server lost comes back.
export async function renew(): Promise<void> {
  const subscription = await currentSubscription();
  if (subscription) await save(subscription);
}

const save = (s: PushSubscription) =>
  notificationsClient.saveSubscription(s.toJSON() as SubscriptionBody);
