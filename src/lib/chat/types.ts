// The vocabulary of a game's chat. Pure: safe in server and browser code.
import type { Person } from "@/lib/booking/types";

export const MESSAGE_MAX = 1000;
export const CHAT_PAGE = 50; // messages, or changes to them, in one answer
export const CLOSES_AFTER_HOURS = 24; // after the game

export type MessageRemover = "author" | "organizer";

export type ChatMessage = {
  id: string;
  seq: number; // its place in the chat, always rising
  author: Person;
  body: string | null; // null once it is removed
  sentAt: string; // ISO 8601 UTC
  removedBy: MessageRemover | null;
};

export type ChatPage = {
  messages: ChatMessage[]; // oldest first; after `since`, in the order they changed
  cursor: number; // give it back as `since` to get what changed after this answer
  more: boolean; // there are older messages or, after `since`, further changes
  closed: boolean; // nobody can write any more
};
