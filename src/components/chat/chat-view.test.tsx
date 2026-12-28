// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { GameDetail, Viewer } from "@/lib/booking/types";
import { ApiClientError, chatClient } from "@/lib/chat/client";
import type { ChatMessage, ChatPage } from "@/lib/chat/types";
import { safetyClient } from "@/lib/safety/client";
import { ChatRow } from "./chat-row";
import { ChatView } from "./chat-view";
import { PACE } from "./use-chat";

const router = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router, usePathname: () => "/" }));
vi.mock("@/lib/chat/client", async (original) => ({
  ...(await original<typeof import("@/lib/chat/client")>()),
  chatClient: { read: vi.fn(), send: vi.fn(), remove: vi.fn(), markRead: vi.fn() },
}));
vi.mock("@/lib/safety/client", () => ({ safetyClient: { report: vi.fn(), block: vi.fn() } }));
const server = vi.mocked(chatClient);
const safety = vi.mocked(safetyClient);

beforeAll(() => {
  // jsdom has no modal dialogs, and no scrolling on elements
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
  Element.prototype.scrollTo = () => {};
});

const NOW = "2026-06-02T12:00:00.000Z";
const ME = "me";
const HOST = { id: "host", name: "Orxan", picture: "/avatars/any-1.svg" };
const TURAL = {
  id: "0198f1b2-7c3a-7d4e-8f00-123456789abc",
  name: "Tural",
  picture: "/avatars/any-1.svg",
};
const viewer = (role: Viewer["role"]): Viewer => ({
  role,
  participationId: "p1",
  status: "approved",
  cancelledBy: null,
  change: null,
});
const game = (over: Partial<GameDetail> = {}): GameDetail => ({
  id: "g1",
  sport: "football",
  title: "Tuesday Pickup",
  startsAt: "2026-06-02T15:30:00.000Z",
  endsAt: null,
  locationText: null,
  venue: null,
  city: null,
  point: null,
  googlePlace: null,
  skillLevel: null,
  capacity: 10,
  confirmedCount: 3,
  spotsLeft: 7,
  status: "open",
  started: false,
  organizer: HOST,
  going: [],
  viewer: viewer("player"),
  pendingCount: null,
  notes: null,
  roster: [],
  viewerLevel: null,
  waitlist: null,
  ...over,
});
const message = (seq: number, over: Partial<ChatMessage> = {}): ChatMessage => ({
  id: `m${seq}`,
  seq,
  author: HOST,
  body: `Text ${seq}`,
  sentAt: NOW,
  removedBy: null,
  ...over,
});
const page = (messages: ChatMessage[] = [], over: Partial<ChatPage> = {}): ChatPage => ({
  messages,
  cursor: messages.at(-1)?.seq ?? 0,
  more: false,
  closed: false,
  ...over,
});
const open = (initial = page(), over: Partial<GameDetail> = {}, unread = 0) =>
  render(<ChatView game={game(over)} me={ME} initial={initial} unread={unread} now={NOW} />);
const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const write = (text: string) => {
  fireEvent.change(screen.getByRole("textbox"), { target: { value: text } });
  fireEvent.click(button("Send"));
};
const DOWN = new TypeError("Failed to fetch");

let hidden = false;
beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers({ now: new Date(NOW) });
  hidden = false;
  vi.spyOn(document, "hidden", "get").mockImplementation(() => hidden);
  server.read.mockResolvedValue(page());
  server.markRead.mockResolvedValue(undefined);
});
afterEach(() => vi.useRealTimers());

describe("while it is open", () => {
  it("asks for what changed and shows it", async () => {
    open(page([message(1), message(2)]));
    server.read.mockResolvedValueOnce(
      page([message(1, { body: null, removedBy: "organizer" }), message(4)], { cursor: 4 }),
    );
    await pass(PACE.live);
    expect(server.read).toHaveBeenLastCalledWith("g1", { since: 2 }, expect.anything());
    expect(screen.queryByText("Text 1")).toBeNull();
    expect(screen.getByText("Removed by the organizer")).toBeInTheDocument();
    expect(screen.getByText("Text 4")).toBeInTheDocument();
    await pass(PACE.live);
    expect(server.read).toHaveBeenLastCalledWith("g1", { since: 4 }, expect.anything());
  });

  it("asks less often when nothing happens, and at once for further changes", async () => {
    open();
    await pass(PACE.quietAfter + PACE.live);
    server.read.mockClear();
    await pass(PACE.quiet * 3);
    expect(server.read).toHaveBeenCalledTimes(3);
    server.read.mockClear();
    server.read.mockResolvedValueOnce(page([message(1)], { more: true }));
    server.read.mockResolvedValueOnce(page([message(2)]));
    await pass(PACE.quiet);
    await pass(1);
    expect(server.read).toHaveBeenCalledTimes(2);
  });

  it("rests in a hidden tab and catches up when it is back", async () => {
    open();
    hidden = true;
    await pass(60_000);
    expect(server.read).not.toHaveBeenCalled();
    hidden = false;
    act(() => void document.dispatchEvent(new Event("visibilitychange")));
    expect(server.read).toHaveBeenCalledTimes(1);
  });

  it("says when the connection is gone, tries less often, and says so no more once back", async () => {
    open();
    server.read.mockRejectedValue(DOWN);
    await pass(PACE.live);
    expect(screen.queryByText(/No connection/)).toBeNull(); // one lost answer
    await pass(PACE.live);
    expect(screen.getByText(/No connection/)).toBeInTheDocument();
    server.read.mockClear();
    await pass(PACE.live);
    expect(server.read).not.toHaveBeenCalled();
    server.read.mockResolvedValue(page());
    act(() => void window.dispatchEvent(new Event("online")));
    await pass(0);
    expect(screen.queryByText(/No connection/)).toBeNull();
  });

  it("gives up on an answer that never comes", async () => {
    open();
    server.read.mockImplementationOnce(
      (_, __, signal) =>
        new Promise((_ok, no) => signal!.addEventListener("abort", () => no(new Error("aborted")))),
    );
    await pass(PACE.live + 15_000 + PACE.live);
    expect(server.read).toHaveBeenCalledTimes(2);
  });

  it.each([401, 403, 404])("stops and reloads the page on a %d", async (status) => {
    open();
    server.read.mockRejectedValue(new ApiClientError("X", status, "No"));
    await pass(PACE.live);
    expect(router.refresh).toHaveBeenCalledTimes(1);
    await pass(60_000);
    expect(server.read).toHaveBeenCalledTimes(1);
  });

  it("stops asking when it is closed", async () => {
    const { unmount } = open();
    unmount();
    await pass(60_000);
    expect(server.read).not.toHaveBeenCalled();
  });
});

describe("writing", () => {
  it("shows the message at once, and once", async () => {
    let answer!: (m: ChatMessage) => void;
    server.send.mockReturnValue(new Promise((done) => (answer = done)));
    open();
    expect(button("Send")).toBeDisabled();
    write("  On my way ");
    expect(screen.getByText("On my way")).toBeInTheDocument();
    expect(screen.getByText("Sending")).toBeInTheDocument();
    expect(screen.getByRole("textbox")).toHaveValue("");
    await pass(0);
    const [, body, key] = server.send.mock.calls[0];
    expect(body).toBe("On my way");
    const mine = message(1, {
      id: key,
      author: { id: ME, name: "Leyla", picture: "/avatars/any-1.svg" },
      body,
    });
    // the open chat hears of it before the answer to the write is there
    server.read.mockResolvedValueOnce(page([mine]));
    await pass(PACE.live);
    expect(screen.queryByText("Sending")).toBeNull();
    answer(mine);
    await pass(0);
    expect(screen.getAllByText("On my way")).toHaveLength(1);
  });

  it("keeps the order in which messages were written", async () => {
    let first!: (m: ChatMessage) => void;
    server.send.mockReturnValueOnce(new Promise((done) => (first = done)));
    server.send.mockResolvedValueOnce(message(2));
    open();
    write("One");
    write("Two");
    await pass(0);
    expect(server.send).toHaveBeenCalledTimes(1);
    first(message(1));
    await pass(0);
    expect(server.send.mock.calls.map((c) => c[1])).toEqual(["One", "Two"]);
  });

  it("keeps a message that failed, and sends it again under the same key", async () => {
    server.send.mockRejectedValueOnce(DOWN);
    open();
    write("Hi");
    await pass(0);
    expect(screen.getByRole("alert")).toHaveTextContent("Not sent. Check your connection.");
    server.send.mockRejectedValueOnce(new ApiClientError("TOO_FAST", 429, "Wait a moment."));
    fireEvent.click(button("Try again"));
    expect(screen.getByText("Sending")).toBeInTheDocument();
    await pass(0);
    expect(screen.getByRole("alert")).toHaveTextContent("Not sent. Wait a moment.");
    expect(server.send.mock.calls[1][2]).toBe(server.send.mock.calls[0][2]);
    fireEvent.click(button("Delete"));
    expect(screen.queryByText("Hi")).toBeNull();
  });

  it("sends on Enter with a mouse, and never in the middle of a word being composed", async () => {
    server.send.mockResolvedValue(message(1));
    const pointer = vi.fn().mockReturnValue({ matches: true });
    vi.stubGlobal("matchMedia", pointer);
    open();
    const box = screen.getByRole("textbox");
    fireEvent.change(box, { target: { value: "Hi" } });
    fireEvent.keyDown(box, { key: "Enter", shiftKey: true });
    fireEvent.keyDown(box, { key: "Enter", isComposing: true });
    pointer.mockReturnValue({ matches: false }); // a touch screen
    fireEvent.keyDown(box, { key: "Enter" });
    await pass(0);
    expect(server.send).not.toHaveBeenCalled();
    pointer.mockReturnValue({ matches: true });
    fireEvent.keyDown(box, { key: "Enter" });
    await pass(0);
    expect(server.send).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });

  it("is over once the chat is closed", async () => {
    open();
    server.read.mockResolvedValueOnce(page([], { closed: true }));
    await pass(PACE.live);
    expect(screen.getByText("This chat is closed")).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).toBeNull();
    // nobody can write any more, so it asks for nothing
    expect(screen.getByRole("heading", { name: "No messages" })).toBeInTheDocument();
    expect(screen.queryByText(/Sort out the details here/)).toBeNull();
  });
});

describe("reading", () => {
  it("marks what others wrote as read, and refreshes the game that counted it", async () => {
    open(
      page([
        message(1),
        message(2),
        message(3, { author: { id: ME, name: "Leyla", picture: "/avatars/any-1.svg" } }),
      ]),
      {},
      2,
    );
    await pass(0);
    expect(server.markRead.mock.calls).toEqual([["g1", 2]]);
    expect(router.refresh).toHaveBeenCalledTimes(1);
    server.read.mockResolvedValueOnce(page([message(4)]));
    await pass(PACE.live);
    expect(server.markRead).toHaveBeenLastCalledWith("g1", 4);
    expect(router.refresh).toHaveBeenCalledTimes(1);
  });
  it("marks nothing in a hidden tab until it is looked at", async () => {
    hidden = true;
    open(page([message(1)]), {}, 1);
    await pass(0);
    expect(server.markRead).not.toHaveBeenCalled();
    hidden = false;
    act(() => void document.dispatchEvent(new Event("visibilitychange")));
    expect(server.markRead).toHaveBeenCalledWith("g1", 1);
  });
  it("marks nothing in a chat without messages from others", async () => {
    open(page([message(1, { author: { id: ME, name: "Leyla", picture: "/avatars/any-1.svg" } })]));
    await pass(0);
    expect(server.markRead).not.toHaveBeenCalled();
  });
  it("loads older messages above", async () => {
    open(page([message(60)], { more: true }));
    server.read.mockResolvedValueOnce(page([message(9), message(10)]));
    fireEvent.click(button("Show older messages"));
    await pass(0);
    expect(server.read).toHaveBeenCalledWith("g1", { before: 60 });
    const texts = screen.getAllByText(/^Text/).map((el) => el.textContent);
    expect(texts).toEqual(["Text 9", "Text 10", "Text 60"]);
    expect(screen.queryByRole("button", { name: "Show older messages" })).toBeNull();
  });
});

describe("removing", () => {
  const mine = message(1, {
    author: { id: ME, name: "Leyla", picture: "/avatars/any-1.svg" },
    body: "Mine",
  });
  it("is for every message in one's own game", async () => {
    server.remove.mockResolvedValue(undefined);
    open(page([message(3, { author: TURAL })]), { viewer: viewer("organizer") });
    fireEvent.click(button("Options for a message from Tural"));
    fireEvent.click(button("Remove message"));
    const sheet = within(screen.getByRole("dialog", { name: "Remove this message?" }));
    fireEvent.click(sheet.getByRole("button", { name: "Remove message" }));
    await pass(0);
    expect(server.remove).toHaveBeenCalledWith("m3");
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  it("asks first, then shows the message as removed", async () => {
    server.remove.mockResolvedValue(undefined);
    open(page([mine]));
    fireEvent.click(button("Remove your message"));
    server.read.mockResolvedValueOnce(
      page([{ ...mine, body: null, removedBy: "author" }], { cursor: 2 }),
    );
    const sheet = within(screen.getByRole("dialog"));
    fireEvent.click(sheet.getByRole("button", { name: "Remove message" }));
    await pass(0);
    expect(server.remove).toHaveBeenCalledWith("m1");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("Message removed")).toBeInTheDocument();
    expect(screen.queryByText("Mine")).toBeNull();
  });
});

describe("someone else's message", () => {
  const menu = () => {
    fireEvent.click(button("Options for a message from Tural"));
    return within(screen.getByRole("dialog", { name: "Tural" }));
  };
  const chat = page([message(1), message(2, { author: TURAL, body: "Rude" })]);

  it("can be reported, with the message in the report", async () => {
    safety.report.mockResolvedValue(undefined);
    open(chat);
    expect(menu().queryByRole("button", { name: "Remove message" })).toBeNull();
    fireEvent.click(button("Report message"));
    fireEvent.click(screen.getByRole("radio", { name: "Rude or threatening" }));
    fireEvent.click(button("Send report"));
    await pass(0);
    expect(safety.report).toHaveBeenCalledWith({
      playerId: TURAL.id,
      gameId: "g1",
      messageId: "m2",
      reason: "harassment",
      details: "",
    });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("Rude")).toBeInTheDocument();
  });

  it.each([
    ["player", false],
    ["organizer", true], // only they can take it down
  ] as const)("is hidden from a %s who blocks its author: not %s", async (role, stays) => {
    safety.block.mockResolvedValue(undefined);
    open(chat, { viewer: viewer(role) });
    fireEvent.click(menu().getByRole("button", { name: "Block" }));
    fireEvent.click(button("Block"));
    await pass(0);
    expect(safety.block).toHaveBeenCalledWith(TURAL.id);
    expect(screen.queryAllByText("Rude")).toHaveLength(stays ? 1 : 0);
    expect(screen.getByText("Text 1")).toBeInTheDocument();
    expect(router.refresh).toHaveBeenCalled();
  });
});

describe("ChatRow", () => {
  it("is there for those in the chat only, with what is new", () => {
    const { container, rerender } = render(
      <ChatRow game={game({ viewer: { ...viewer("player"), status: "requested" } })} />,
    );
    expect(container).toBeEmptyDOMElement();
    rerender(<ChatRow game={game()} unread={120} />);
    const link = screen.getByRole("link");
    expect(link).toHaveAttribute("href", "/app/games/g1/chat");
    expect(link).toHaveTextContent("99+");
    expect(link).toHaveTextContent("120 new messages");
    rerender(<ChatRow game={game()} />);
    expect(link).toHaveTextContent("For the organizer and confirmed players");
  });
});
