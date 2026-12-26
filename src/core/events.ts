/**
 * Connects Baileys socket events to our code.
 * (Connection open/close events live in connection.ts.)
 */
import type { WASocket } from '@whiskeysockets/baileys';

import { handleMessages } from './handler.js';
import { invalidateGroup } from './groups.js';
import { logger } from '../utils/logger.js';

export function registerEvents(socket: WASocket): void {
    // New messages. "notify" = freshly received (the other types are history sync).
    socket.ev.on('messages.upsert', ({ messages, type }) => {
        if (type !== 'notify') return;
        handleMessages(socket, messages).catch((error: unknown) => logger.error(`Unhandled: ${String(error)}`));
    });

    // Group changed (name, settings, members): drop the cached copy.
    socket.ev.on('groups.update', (updates) => {
        for (const update of updates) if (update.id) invalidateGroup(update.id);
    });
    socket.ev.on('group-participants.update', ({ id }) => invalidateGroup(id));
}
