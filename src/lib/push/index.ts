import "server-only";
import { webPushSender } from "./web-push";
import type { PushSender } from "./types";

export type { PushKeys, PushMessage, PushSender, PushTarget } from "./types";
export const push: PushSender = webPushSender;
