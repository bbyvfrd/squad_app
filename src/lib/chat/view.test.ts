import { describe, expect, it } from "vitest";
import type { ChatMessage } from "./types";
import { dayLabel, mergeMessages, toLines } from "./view";

const NOW = "2026-06-02T12:00:00.000Z"; // 16:00 in Baku
const message = (seq: number, over: Partial<ChatMessage> = {}): ChatMessage => ({
  id: `m${seq}`,
  seq,
  author: { id: "a", name: "Aysel", picture: "/avatars/any-1.svg" },
  body: `Text ${seq}`,
  sentAt: NOW,
  removedBy: null,
  ...over,
});
const seqs = (list: ChatMessage[]) => list.map((m) => m.seq);

describe("mergeMessages", () => {
  const shown = [message(5), message(7)];
  it("puts new messages in their place, each once", () => {
    expect(seqs(mergeMessages(shown, [message(9), message(6), message(7)], false))).toEqual([
      5, 6, 7, 9,
    ]);
  });
  it("replaces a message that changed", () => {
    const gone = message(5, { body: null, removedBy: "author" });
    expect(mergeMessages(shown, [gone], true)[0]).toBe(gone);
  });
  it("leaves out a change to a message above the ones on screen", () => {
    const older = message(2, { body: null, removedBy: "author" });
    expect(seqs(mergeMessages(shown, [older], true))).toEqual([5, 7]);
    expect(seqs(mergeMessages(shown, [older], false))).toEqual([2, 5, 7]);
  });
  it("is the same list when nothing came", () => {
    expect(mergeMessages(shown, [], true)).toBe(shown);
  });
});

it("names a day by the clock in Baku", () => {
  expect(dayLabel("2026-06-01T20:00:00.000Z", NOW)).toBe("Today"); // midnight in Baku
  expect(dayLabel("2026-06-01T19:59:00.000Z", NOW)).toBe("Yesterday");
  expect(dayLabel("2026-05-30T12:00:00.000Z", NOW)).toBe("Saturday, 30 May");
});

it("names the day once, and the writer once for each run of messages", () => {
  const lines = toLines(
    [
      message(1, { sentAt: "2026-06-01T10:00:00.000Z" }),
      message(2, { sentAt: "2026-06-01T10:04:00.000Z" }),
      message(3, { sentAt: "2026-06-01T10:09:00.000Z" }), // five minutes later
      message(4, {
        sentAt: "2026-06-01T10:10:00.000Z",
        author: { id: "b", name: "Tural", picture: "/avatars/any-1.svg" },
      }),
      message(5, {
        sentAt: "2026-06-02T10:00:00.000Z",
        author: { id: "b", name: "Tural", picture: "/avatars/any-1.svg" },
      }),
    ],
    NOW,
  );
  expect(lines.map((l) => [l.day, l.named])).toEqual([
    ["Yesterday", true],
    [null, false],
    [null, true],
    [null, true],
    ["Today", true],
  ]);
});
