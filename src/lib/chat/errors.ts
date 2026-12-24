// src/lib/chat/errors.ts
// The typed error lib/chat throws, mapped by src/lib/api/http.ts.

export const CHAT_ERRORS = {
  INVALID_INPUT: { status: 400, message: "Check your message and try again." },
  NOT_IN_GAME: { status: 403, message: "Only confirmed players can use this chat." },
  NOT_FOUND: { status: 404, message: "This message or chat is not available." },
  CHAT_CLOSED: { status: 409, message: "This chat is closed." },
  TOO_FAST: { status: 429, message: "Too many messages at once. Wait a moment." },
} as const;

export type ChatErrorCode = keyof typeof CHAT_ERRORS;

export class ChatError extends Error {
  readonly status: number;
  constructor(public readonly code: ChatErrorCode) {
    super(code);
    this.name = "ChatError";
    this.status = CHAT_ERRORS[code].status;
  }
}

export function isChatError(e: unknown): e is ChatError {
  return e instanceof ChatError;
}
