// Browser-safe chat client: the only way the chat screen reaches the server. Never imports
// lib/db.
import { get, send, sendDelete } from "@/lib/api/client";
import type { ChatMessage, ChatPage } from "./types";

export { ApiClientError, apiErrorMessage, newIdempotencyKey } from "@/lib/api/client";

const messagesOf = (gameId: string) => `/api/v1/games/${gameId}/messages`;

export const chatClient = {
  async read(
    gameId: string,
    where: { since: number } | { before: number },
    signal?: AbortSignal,
  ): Promise<ChatPage> {
    const [[name, at]] = Object.entries(where);
    const page = await get(`${messagesOf(gameId)}?${name}=${at}`, signal);
    // a 2xx without messages did not come from our server (a captive portal's page, say)
    if (!Array.isArray(page?.messages)) throw new Error("Unexpected response");
    return page as ChatPage;
  },
  // `key` is kept across the retries of one message.
  async send(gameId: string, body: string, key: string): Promise<ChatMessage> {
    const headers = { "idempotency-key": key };
    return (await send<ChatMessage>("POST", messagesOf(gameId), { body }, "message", headers))
      .result;
  },
  async remove(messageId: string): Promise<void> {
    await sendDelete(`/api/v1/messages/${messageId}`);
  },
  async markRead(gameId: string, seq: number): Promise<void> {
    await send("PUT", `${messagesOf(gameId)}/read`, { seq }, "read");
  },
};
