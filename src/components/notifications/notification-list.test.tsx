// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { notificationsClient } from "@/lib/notifications/client";
import { NOTIFICATION_KINDS, type NotificationItem } from "@/lib/notifications/types";
import { NotificationList } from "./notification-list";

const router = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("@/lib/notifications/client", () => ({ notificationsClient: { markSeen: vi.fn() } }));

const NOW = "2026-12-24T12:00:00.000Z";
const item = (over: Partial<NotificationItem> = {}): NotificationItem => ({
  id: "n1",
  kind: "spot_approved",
  title: "Your spot is confirmed",
  body: "Friday five · Sat 26 Dec · 19:30",
  href: "/app/games/g1",
  sport: "football",
  createdAt: "2026-12-24T11:55:00.000Z",
  unread: true,
  ...over,
});
const older = item({ id: "n0", title: "Game cancelled", createdAt: "2026-12-23T09:00:00.000Z" });
const link = (name: RegExp) => screen.getByRole("link", { name });

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(notificationsClient.markSeen).mockResolvedValue();
});

describe("NotificationList", () => {
  it("reads what it shows, up to the newest, and keeps the new ones marked", async () => {
    const seen = { ...older, unread: false };
    const { rerender } = render(<NotificationList items={[item(), seen]} now={NOW} />);
    expect(link(/New: ?Your spot is confirmed.*5 min ago/)).toHaveAttribute(
      "href",
      "/app/games/g1",
    );
    expect(link(/^Game cancelled.*Yesterday/)).toBeInTheDocument();
    await waitFor(() => expect(router.refresh).toHaveBeenCalledTimes(1));
    expect(notificationsClient.markSeen).toHaveBeenCalledExactlyOnceWith({
      upTo: item().createdAt,
    });

    // the refreshed page says read; the mark stays for this visit
    rerender(<NotificationList items={[item({ unread: false }), seen]} now={NOW} />);
    expect(link(/New: ?Your spot is confirmed/)).toBeInTheDocument();
    expect(notificationsClient.markSeen).toHaveBeenCalledTimes(1);
  });

  it("writes nothing when all was seen, and does not refresh after a failure", async () => {
    const { unmount } = render(
      <NotificationList items={[{ ...older, unread: false }]} now={NOW} />,
    );
    expect(notificationsClient.markSeen).not.toHaveBeenCalled();
    unmount();
    vi.mocked(notificationsClient.markSeen).mockRejectedValue(new TypeError("Failed to fetch"));
    render(<NotificationList items={[item()]} now={NOW} />);
    await waitFor(() => expect(notificationsClient.markSeen).toHaveBeenCalled());
    await Promise.resolve();
    expect(router.refresh).not.toHaveBeenCalled();
  });

  it("says so when there is nothing", () => {
    render(<NotificationList items={[]} now={NOW} />);
    expect(screen.getByRole("heading", { name: "Nothing yet" })).toBeInTheDocument();
  });

  it("has a look for every kind", () => {
    const all = NOTIFICATION_KINDS.map((kind) => item({ id: kind, kind }));
    render(<NotificationList items={all} now={NOW} />);
    expect(screen.getAllByRole("link")).toHaveLength(NOTIFICATION_KINDS.length);
  });
});
