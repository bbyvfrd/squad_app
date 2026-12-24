// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { notificationsClient } from "@/lib/notifications/client";
import { DeviceRow } from "./device-row";

const toast = vi.hoisted(() => vi.fn());
vi.mock("@/components/ui/toast", () => ({ toast }));
vi.mock("@/lib/notifications/client", () => ({
  notificationsClient: { pushKey: vi.fn(), saveSubscription: vi.fn() },
}));
const { pushKey, saveSubscription } = vi.mocked(notificationsClient);

// The parts of the browser that device.ts uses. `subscribed` is the browser's own state.
let subscribed: boolean;
const json = { endpoint: "https://fcm.googleapis.com/fcm/send/abc", keys: {} };
const subscription = {
  toJSON: () => json,
  unsubscribe: vi.fn(async () => (subscribed = false)),
};
const pushManager = {
  getSubscription: async () => (subscribed ? subscription : null),
  subscribe: vi.fn(async (_: unknown) => ((subscribed = true), subscription)),
};
const registration = { pushManager };
const register = vi.fn(async () => registration);
const Permission = { permission: "default", requestPermission: vi.fn() };
const answer = (permission: string) =>
  Permission.requestPermission.mockImplementation(async () => (Permission.permission = permission));

beforeEach(() => {
  vi.clearAllMocks();
  subscribed = false;
  Permission.permission = "default";
  pushKey.mockReset().mockResolvedValue("the-key");
  saveSubscription.mockReset().mockResolvedValue();
  vi.stubGlobal("Notification", Permission);
  vi.stubGlobal("PushManager", class {});
  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: {
      register,
      ready: Promise.resolve(registration),
      getRegistration: async () => registration,
    },
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, "serviceWorker");
});

const toggle = () => screen.getByRole("switch", { name: "Notify this device" });
async function show() {
  render(<DeviceRow />);
  await waitFor(() => expect(toggle()).toBeEnabled());
}

describe("DeviceRow", () => {
  it("turns on: asks first, then subscribes with the server's key and saves it", async () => {
    answer("granted");
    await show();
    expect(toggle()).not.toBeChecked();
    expect(register).not.toHaveBeenCalled(); // nothing is installed before the tap
    fireEvent.click(toggle());
    await waitFor(() => expect(toggle()).toBeChecked());
    expect(register).toHaveBeenCalledWith("/sw.js", { scope: "/", updateViaCache: "none" });
    expect(pushManager.subscribe).toHaveBeenCalledWith({
      userVisibleOnly: true,
      applicationServerKey: "the-key",
    });
    expect(saveSubscription).toHaveBeenCalledExactlyOnceWith(json);
  });

  it("explains a no, which only the browser's settings can undo", async () => {
    answer("denied");
    await show();
    fireEvent.click(toggle());
    expect(await screen.findByText(/Notifications are blocked/)).toBeInTheDocument();
    expect(screen.queryByRole("switch")).toBeNull();
    expect(saveSubscription).not.toHaveBeenCalled();
  });

  it("stays off and says so when the server can't save it", async () => {
    answer("granted");
    saveSubscription.mockRejectedValue(new TypeError("Failed to fetch"));
    await show();
    fireEvent.click(toggle());
    await waitFor(() => expect(toast).toHaveBeenCalled());
    expect(toggle()).not.toBeChecked();
    expect(subscribed).toBe(false);
  });

  it("is on for a subscribed browser, sends it again, and turns off", async () => {
    Permission.permission = "granted";
    subscribed = true;
    await show();
    expect(toggle()).toBeChecked();
    expect(saveSubscription).toHaveBeenCalledExactlyOnceWith(json); // whoever is signed in now
    fireEvent.click(toggle());
    await waitFor(() => expect(toggle()).not.toBeChecked());
    expect(subscribed).toBe(false);
  });

  it("tells an iPhone to add the app first, and is not there on a browser without push", async () => {
    vi.stubGlobal("PushManager", undefined);
    Reflect.deleteProperty(window, "PushManager");
    const agent = vi.spyOn(navigator, "userAgent", "get");
    agent.mockReturnValue("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)");
    const { unmount } = render(<DeviceRow />);
    expect(await screen.findByText(/add SQUAD to your Home Screen/)).toBeInTheDocument();
    unmount();
    agent.mockReturnValue("Mozilla/5.0 (X11; Linux x86_64)");
    const { container } = render(<DeviceRow />);
    await waitFor(() => expect(container).toBeEmptyDOMElement());
    agent.mockRestore();
  });
});
