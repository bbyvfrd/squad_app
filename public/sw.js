// SQUAD's service worker. It only shows notifications: it caches nothing and never stands
// between the app and the network. The messages come from src/lib/notifications/deliver.ts.

const badge = (n) => (n > 0 ? self.navigator.setAppBadge?.(n) : self.navigator.clearAppBadge?.());

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  // Browsers want something shown for every push, even one that can't be read.
  let message = { title: "SQUAD", body: "You have a new notification.", url: "/app/notifications" };
  try {
    message = event.data?.json() ?? message;
  } catch {}
  event.waitUntil(
    Promise.all([
      self.registration.showNotification(message.title, {
        body: message.body,
        icon: "/icons/icon-192.png",
        tag: message.id, // the same line again takes the place of the one on screen
        data: { id: message.id, url: message.url },
      }),
      Promise.resolve(badge(message.unread ?? 1)).catch(() => {}),
    ]),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const { id, url } = event.notification.data ?? {};
  event.waitUntil(Promise.all([open(url ?? "/app/notifications"), id && seen(id)]));
});

// In the window that is already open, or a new one.
async function open(path) {
  const { href, origin } = new URL(path, self.location.origin);
  if (origin !== self.location.origin) return;
  const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  const [app] = windows;
  if (!app) return self.clients.openWindow(href);
  await app.focus().catch(() => {}); // a browser may refuse, and the page still changes
  // Only a window this worker controls can be sent somewhere.
  await app.navigate(href).catch(() => self.clients.openWindow(href));
}

async function seen(id) {
  try {
    const res = await fetch("/api/v1/me/notifications", {
      method: "PATCH",
      credentials: "same-origin",
      headers: { "content-type": "application/json", "x-squad-csrf": "1" },
      body: JSON.stringify({ id }),
    });
    const { notifications } = await res.json();
    await badge(notifications.unread);
  } catch {}
}
