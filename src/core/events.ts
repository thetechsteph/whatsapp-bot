/**
 * Connects Baileys socket events to our code.
 * (Connection open/close events live in connection.ts.)
 */
import type { WASocket } from "@whiskeysockets/baileys";

import { trackMessages } from "./activity.js";
import { handleMessages } from "./handler.js";
import { invalidateGroup } from "./groups.js";
import { inspectMessages, markDeletedMessages } from "./moderation/inspect.js";
import { logger } from "../utils/logger.js";
import { sendWelcome } from "./welcomeHandler.js";

export function registerEvents(socket: WASocket): void {
  // New messages. "notify" = freshly received (the other types are history sync).
  socket.ev.on("messages.upsert", ({ messages, type }) => {
    if (type !== "notify") return;
    handleMessages(socket, messages).catch((error: unknown) =>
      logger.error(`Unhandled: ${String(error)}`),
    );
    // Count the messages (numbers only) for the activity leaderboards.
    trackMessages(socket, messages).catch((error: unknown) =>
      logger.error(`Activity tracking failed: ${String(error)}`),
    );
    // Moderation detection runs separately from commands (and only where an admin enabled it).
    inspectMessages(socket, messages).catch((error: unknown) =>
      logger.error(`Moderation failed: ${String(error)}`),
    );
  });

  // A message was deleted: wipe any stored excerpt of it from the review queue.
  socket.ev.on("messages.delete", (item) => {
    if ("keys" in item) markDeletedMessages(item.keys);
  });

  // Group changed (name, settings, members): drop the cached copy.
  socket.ev.on("groups.update", (updates) => {
    for (const update of updates) if (update.id) invalidateGroup(update.id);
  });
  socket.ev.on("group-participants.update", ({ id, participants, action }) => {
    invalidateGroup(id);

    if (action === "add") {
      sendWelcome(socket, id, participants).catch((error: unknown) =>
        logger.error(`Welcome handler failed: ${String(error)}`),
      );
    }
  });
}
